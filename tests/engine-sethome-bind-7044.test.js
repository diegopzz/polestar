'use strict';
// A stale flags.inn mapping must not mark `sethome` done while the Hearthstone is bound elsewhere (#7044).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');
const { TEST_PACK, TEST_SOURCE } = require('./helpers/packs');

const GUIDE = `
Polestar.RegisterGuide({ id = "test/bind-og", pack = "test", title = "Bind", minLevel = 1, maxLevel = 60, steps = {
	{ goals = { { t = "sethome", location = "Orgrimmar", npc = 6929, npcName = "Innkeeper Gryshka", area = 1637 } } },
	{ goals = { { t = "level", level = 99 } } },
} })
`;

test('sethome stays open when flags.inn names the goal inn but the bind is elsewhere (#7044)', () => {
	const [out] = runAddon({
		stubs: ['stub_world.lua'],
		addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }],
		before: `${TEST_PACK}\n${TEST_SOURCE}\n${GUIDE}`,
		login: true,
		script: `
E = Polestar.Engine
local w = stub.world
local og = { map = 1454, x = 54.1, y = 68.7, area = 1637, npc = 6929 }
Polestar.Nav = Polestar.Nav or {}
Polestar.Nav.FindInn = function(npc, name)
	if name == "Orgrimmar" or npc == 6929 then return og end
end
Polestar.Nav.BoundInn = function() return og end
PolestarCharDB.flags = PolestarCharDB.flags or {}
PolestarCharDB.flags.inn = { gadgetzan = 6929 }
w.bind("Gadgetzan")
E.SetGuide("test/bind-og")
stub.advance(0.2)
local g = E.GetStepView(1).goals[1]
emit({ status = g.status, step = E.GetStepIndex() })`,
	}).emitted;
	assert.equal(out.status, 'open');
	assert.equal(out.step, 1);
});

test('sethome completes when the bind location matches the goal', () => {
	const [out] = runAddon({
		stubs: ['stub_world.lua'],
		addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }],
		before: `${TEST_PACK}\n${TEST_SOURCE}\n${GUIDE}`,
		login: true,
		script: `
E = Polestar.Engine
local w = stub.world
local og = { map = 1454, x = 54.1, y = 68.7, area = 1637, npc = 6929 }
Polestar.Nav = Polestar.Nav or {}
Polestar.Nav.FindInn = function(npc, name)
	if name == "Orgrimmar" or npc == 6929 then return og end
end
Polestar.Nav.BoundInn = function() return og end
w.bind("Orgrimmar")
E.SetGuide("test/bind-og")
stub.advance(0.2)
emit({ status = E.GetStepView(1).goals[1].status })`,
	}).emitted;
	assert.equal(out.status, 'done');
});