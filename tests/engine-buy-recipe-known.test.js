'use strict';
// Recipe `buy` and `auction` goals (#7036): buying a single recipe item is already
// satisfied once the character knows the spell it teaches, whether learned from the
// guide's `learn` goal, stored on the Codex recipe record, or learned before starting.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');
const { TEST_PACK, TEST_SOURCE } = require('./helpers/packs');

const GUIDE = `
Polestar.RegisterGuide({ id = "test/recipes", pack = "test", title = "Enchanting", category = "Professions", minLevel = 1, maxLevel = 60, steps = {
	{ title = "Vendor recipe with learn", goals = {
		{ t = "buy", npc = 1318, npcName = "Jessara Cordell", item = 6349, itemName = "Formula: Enchant 2H Weapon - Lesser Intellect", count = 1, map = 1453, x = 42.8, y = 74.2 },
		{ t = "learn", spell = 7793, spellName = "Enchant 2H Weapon - Lesser Intellect", item = 6349, itemName = "Formula: Enchant 2H Weapon - Lesser Intellect", skillLine = 333 },
	} },
	{ title = "Codex recipe auction", goals = {
		{ t = "auction", item = 16214, itemName = "Formula: Enchant Bracer - Greater Intellect", count = 1 },
	} },
	{ title = "Multi-copy buy still checks bag count", goals = {
		{ t = "buy", npc = 1318, npcName = "Jessara Cordell", item = 6349, itemName = "Formula: Enchant 2H Weapon - Lesser Intellect", count = 2, map = 1453, x = 42.8, y = 74.2 },
	} },
	{ title = "Non-recipe item stays bound to bags", goals = {
		{ t = "buy", npc = 1318, npcName = "Jessara Cordell", item = 4470, itemName = "Simple Wood", count = 1, map = 1453, x = 42.8, y = 74.2 },
	} },
	{ goals = { { t = "level", level = 60 } } },
} })
`;

function run(script) {
	const { emitted } = runAddon({
		stubs: ['stub_world.lua'],
		before: `
			local w = stub.world
			w.addMap(1453, { name = "Stormwind City", c = 0, top = -7995.8, left = 1722.9, bottom = -9154.2, right = -14.6 })
			w.race, w.raceName, w.faction, w.class, w.className = "Human", "Human", "Alliance", "MAGE", "Mage"
			w.level = 20
			w.moveTo(1453, 43, 74)
			w.zone, w.subzone = "Stormwind City", "Mage Quarter"
		`,
		addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }],
		script: `${TEST_PACK}
${TEST_SOURCE}
${GUIDE}
local ns = Polestar
local E = ns.Engine
local w = stub.world
ns.Codex = {
	IsLoaded = function() return true end,
	Item = function(id)
		if id == 16214 then return { id = 16214, kind = "recipe", spell = 20008 } end
		if id == 4470 then return { id = 4470, kind = "item", spell = 7793 } end
		return nil
	end,
}
stub.login()
E.SetGuide("test/recipes")
stub.advance(0.6)
${script}`,
	});
	return emitted[0];
}

test('a recipe buy goal paired with a learn goal finishes once the taught spell is known', () => {
	const out = run(`
		local before = E.GoalDone(1, 1)
		w.learnRecipe(7793)
		stub.advance(0.6)
		emit({ before = before, after = E.GoalDone(1, 1), learnDone = E.GoalDone(1, 2) })
	`);
	assert.equal(out.before, false);
	assert.equal(out.after, true);
	assert.equal(out.learnDone, true);
});

test('a standalone recipe auction goal finishes via Codex once the spell is known, while non-recipe and count > 1 buys still need the items', () => {
	const out = run(`
		w.learnRecipe(7793)
		w.learnSpell(20008)
		stub.advance(0.6)
		emit({
			auctionKnown = E.GoalDone(2, 1),
			multiKnown = E.GoalDone(3, 1),
			nonRecipeKnown = E.GoalDone(4, 1),
		})
	`);
	assert.equal(out.auctionKnown, true);
	assert.equal(out.multiKnown, false);
	assert.equal(out.nonRecipeKnown, false);
});
