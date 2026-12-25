'use strict';
// Narrow guide rows with wide localized action buttons (e.g. deDE "Überspringen" + Finder + Check)
// drop the action buttons below r.Text when keeping them beside it would squeeze a multi-line goal below
// 140 px, and let r.Sub take the full row width below the top-right controls (#7138).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

test('narrow optional row drops Skip/Finder below wrapped text and expands subline width (#7138)', () => {
	const [out] = runAddon({
		stubs: ['stub_world.lua', 'stub_party.lua', 'stub_groupfinder.lua'],
		addons: ['Polestar'],
		login: true,
		script: `
Polestar.L["Skip"] = "Überspringen"
local w = stub.world
w.addMap(1429, { name = "Elwynn Forest", c = 0, left = 1500, right = -1500, top = 500, bottom = -1500 })
w.moveTo(1429, 48.5, 42.5)
w.accept(7, { { text = "Wastewander Bandit slain: 0/5", required = 5 } }, "Wastewander Justice")
w.accept(841, { { text = "Wastewander Water Pouch: 0/10", required = 10 } }, "Watering Hole")
stub.advance(1)
Polestar.RegisterPack({ addon = "Polestar_Test", id = "test", format = 1, title = "Test", author = "Test", version = "1", license = "MIT" })
Polestar.RegisterGuide({ id = "test/wrap", pack = "test", title = "Wrap Test", minLevel = 1, maxLevel = 60, steps = {
	{ title = "Optional Gather", goals = {
		{ t = "kill", quest = 7, oi = 1, target = "Wastewander Bandit", count = 5, map = 1429, x = 47, y = 35 },
		{ t = "collect", quest = 841, oi = 1, item = 8483, itemName = "Wastewander-Wasserbeutel", count = 10, optional = true,
			from = "Schattenmagier der Wastewander", fromAlso = "Streuner der Wastewander", fromMore = 2,
			note = "Überall in diesem Bereich: Wastewander-Wasserbeutel aus den Lagern",
			group = { kind = "group", size = 3 }, map = 1429, x = 47, y = 35 },
	} },
} })
Polestar.Engine.SetGuide("test/wrap")
Polestar.Set("groupFinder.enabled", true)
Polestar.Set("ui.shown", true)
stub.advance(8)
local GF = Polestar.UI.GuideFrame
GF.frame:SetWidth(280)
GF.Layout(); stub.advance(1)
for _, r in ipairs(Polestar.Theme.GuideParts().rows or {}) do
	if r:IsShown() and r.psGoal and r.psGoal.optional then
		GF.MeasureRow(r, 256)
		local _, _, _, _, skipY = r.Skip:GetPoint(1)
		local _, _, _, _, checkY = r.Check:GetPoint(1)
		emit({
			textW = r.Text:GetWidth(),
			subW = r.Sub:GetWidth(),
			subShown = r.Sub:IsShown(),
			skipShown = r.Skip:IsShown(),
			finderShown = r.psFinder ~= nil and r.psFinder:IsShown(),
			skipY = skipY,
			checkY = checkY,
		})
	end
end`,
	}).emitted;
	assert.ok(out, 'expected optional goal row to be shown and measured');
	assert.equal(out.subShown, true, 'subline should be shown');
	assert.equal(out.skipShown, true, 'Skip button should be shown');
	assert.equal(out.finderShown, true, 'Group Finder button should be shown');
	assert.ok(out.textW >= 180, `r.Text expands past wrapped buttons (got ${out.textW})`);
	assert.ok(out.subW >= 180, `r.Sub expands past wrapped buttons (got ${out.subW})`);
	assert.ok(out.skipY < out.checkY - 10, `Skip wraps below Check (skipY=${out.skipY}, checkY=${out.checkY})`);
});
