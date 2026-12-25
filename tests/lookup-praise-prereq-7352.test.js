'use strict';
// #7352 (pdusen): BiS Path's Praise step sent players to accept quest 92102 before Anywhere But Here (92100)
// and the Embroidered Scabbard chain. Lookup's quest builder walks unfinished prerequisites first
// (addon/Polestar/Lookup/Guide.lua, questChain / questSteps).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { writeCodexPack } = require('./helpers/codex');
const { runAddon } = require('./helpers/lua');
const { luaValue } = require('../tools/lib/playtest');

const ANYWHERE = 92100;
const BATTLE = 96550;
const LEGACY = 92101;
const PRAISE = 92102;
const VETERAN_A = 255009;
const VETERAN_B = 255191;
const SCABBARD = 654121;

function veteranChainCodex() {
	const codex = structuredClone(require('./fixtures/codex/lookup.json'));
	const quest = (id, title, pre, startNpc, endKind, endId, objectives) => ({
		id,
		title,
		level: 58,
		minLevel: 54,
		faction: null,
		races: null,
		classes: null,
		start: { npc: startNpc ? [startNpc] : [], object: [], item: [] },
		end: endKind === 'object' ? { npc: [], object: [endId] } : { npc: [endId], object: [] },
		pre,
		preAny: [],
		objectives,
		zone: 9001,
		rewards: [],
		choices: [],
	});
	codex.npcs[VETERAN_A] = { ...codex.npcs[5008], id: VETERAN_A, name: 'Veteran of the Third War' };
	codex.npcs[VETERAN_B] = { ...codex.npcs[5008], id: VETERAN_B, name: 'Veteran of the Third War' };
	codex.objects[SCABBARD] = { id: SCABBARD, name: 'Embroidered Scabbard', treasure: false, spawns: [{ map: 9001, x: 9, y: 46, f: 'e' }] };
	codex.quests[ANYWHERE] = quest(ANYWHERE, 'Anywhere But Here', [], VETERAN_A, 'object', SCABBARD, [
		{ type: 'event', id: null, count: 1, text: 'Find the scabbard', map: 9001, x: 9, y: 46, f: 'e' },
	]);
	codex.quests[BATTLE] = quest(BATTLE, 'Battle Recall', [ANYWHERE], null, 'npc', VETERAN_A, [
		{ type: 'kill', id: 5012, count: 1, text: 'Memory' },
	]);
	codex.quests[LEGACY] = quest(LEGACY, 'Lifted by Legacy', [BATTLE], VETERAN_A, 'npc', VETERAN_A, [
		{ type: 'event', id: null, count: 1, text: 'Remember', map: 9001, x: 32, y: 24, f: 'e' },
	]);
	codex.quests[PRAISE] = quest(PRAISE, 'Praise', [LEGACY], VETERAN_B, 'npc', VETERAN_B, [
		{ type: 'kill', id: 5012, count: 1, text: 'Echo' },
	]);
	return codex;
}

function index(goals, t, quest) {
	return goals.findIndex((g) => g.t === t && g.quest === quest);
}

test('#7352: Lookup quest guide for Praise walks Anywhere But Here before accept Praise', () => {
	const codex = veteranChainCodex();
	const pack = writeCodexPack(codex);
	try {
		const [r] = runAddon({
			stubs: ['stub_world.lua'],
			before: `${pack.stubLua}
local w = stub.world
w.addMap(9001, ${luaValue({ name: codex.zones[9001].name, ...codex.frames[9001] })})
w.level = 60
w.race, w.raceName, w.faction = "Troll", "Troll", "Horde"
w.class, w.className = "WARLOCK", "Warlock"
w.moveTo(9001, 50, 50)
`,
			addons: [{ name: 'Polestar', files: ['Core/Core.xml', 'Lookup/Lookup.xml', 'Dungeons/Dungeons.xml'] }],
			login: true,
			script: `
assert(Polestar.Codex.Load())
local def, err = Polestar.Lookup.BuildGuide("quest", ${PRAISE})
assert(def, err)
local goals = {}
for i, s in ipairs(def.steps) do
  for _, g in ipairs(s.goals or {}) do
    if g.quest then goals[#goals + 1] = { t = g.t, quest = g.quest } end
  end
end
emit({ goals = goals })
`,
		}).emitted;
		const g = r.goals;
		const acceptAnywhere = index(g, 'accept', ANYWHERE);
		const acceptPraise = index(g, 'accept', PRAISE);
		assert.ok(acceptAnywhere >= 0, `missing accept ${ANYWHERE}: ${JSON.stringify(g)}`);
		assert.ok(acceptPraise > acceptAnywhere, `Praise accept must follow the chain: ${JSON.stringify(g)}`);
		assert.ok(index(g, 'accept', BATTLE) >= 0 && index(g, 'accept', LEGACY) >= 0, `full chain: ${JSON.stringify(g)}`);
	} finally {
		pack.cleanup();
	}
});

test('#7352: with Lifted by Legacy done, Lookup starts at Praise only', () => {
	const codex = veteranChainCodex();
	const pack = writeCodexPack(codex);
	try {
		const [r] = runAddon({
			stubs: ['stub_world.lua'],
			before: `${pack.stubLua}
local w = stub.world
w.addMap(9001, ${luaValue({ name: codex.zones[9001].name, ...codex.frames[9001] })})
w.level = 60
w.complete({ ${ANYWHERE}, ${BATTLE}, ${LEGACY} })
w.moveTo(9001, 50, 50)
`,
			addons: [{ name: 'Polestar', files: ['Core/Core.xml', 'Lookup/Lookup.xml', 'Dungeons/Dungeons.xml'] }],
			login: true,
			script: `
assert(Polestar.Codex.Load())
local def = Polestar.Lookup.BuildGuide("quest", ${PRAISE})
local goals = {}
for _, s in ipairs(def.steps) do
  for _, g in ipairs(s.goals or {}) do
    if g.quest then goals[#goals + 1] = g.quest end
  end
end
emit({ goals = goals })
`,
		}).emitted;
		assert.deepEqual(r.goals.filter((id) => id === ANYWHERE || id === BATTLE || id === LEGACY), []);
		assert.ok(r.goals.includes(PRAISE), JSON.stringify(r.goals));
	} finally {
		pack.cleanup();
	}
});