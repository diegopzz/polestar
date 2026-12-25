'use strict';
// A deferred guide's steps can be dropped (Guides.Release) while the Engine tab
// still points at the guide table (#7053: latchPassed indexed guide.steps nil).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

test('#7053: bag events do not error when the active guide has no steps table', () => {
	const { emitted } = runAddon({
		stubs: ['stub_world.lua'],
		before: `local w = stub.world
w.race, w.raceName, w.faction, w.class, w.className = "Scourge", "Scourge", "Horde", "PALADIN", "Paladin"
w.level = 23`,
		addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }],
		script: `
local P, E, G = Polestar, Polestar.Engine, Polestar.Guides
P.RegisterPack({ addon = "Polestar_Test", id = "test", format = 1, title = "Test", author = "Test", version = "1", license = "MIT" })
P.RegisterGuide({
	id = "test/deferred", pack = "test", title = "Deferred", minLevel = 1, maxLevel = 60, stepCount = 2,
	stepsSrc = [[return {
		{ goals = { { t = "accept", quest = 97246, title = "Meal Appeal" } } },
		{ goals = { { t = "level", level = 60 } } },
	}]],
})
stub.login()
E.SetGuide("test/deferred")
stub.advance(0.5)
local g = E.GetGuide()
assert(g and g.steps, "steps are loaded in the tab")
rawset(g, "steps", nil)
w.titles[97246] = "Meal Appeal"
stub.fire("BAG_UPDATE_DELAYED")
stub.advance(0.5)
stub.fire("BAG_UPDATE")
stub.advance(0.5)
local errs = P.Errors()
emit({ count = #errs, first = errs[1] and errs[1].msg or false, live = E.GetLiveStep() })
`,
	});
	const out = emitted[0];
	assert.equal(out.count, 0, out.first || 'no Lua errors');
	assert.equal(out.live, 0, 'evaluation stops until steps are back');
});