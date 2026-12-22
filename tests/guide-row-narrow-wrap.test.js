'use strict';
// Narrow guide rows with wide localized action buttons (e.g. deDE "Überspringen" + Finder + Alt + Check)
// drop the action buttons below r.Text when keeping them beside it would squeeze a multi-line goal below
// 140 px, and let r.Sub take the full row width below the top-right controls (#7138).
const test = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

test('narrow optional row drops Skip/Finder below wrapped text and expands subline width (#7138)', () => {
	const [out] = runAddon({
		stubs: ['stub_world.lua', 'stub_party.lua', 'stub_groupfinder.lua'],
		addons: ['Polestar'],
		login: true,
		script: `
local w = stub.world
w.addMap(1446, { name = "Tanaris", c = 1, left = 1500, right = -1500, top = 500, bottom = -1500 })
w.moveTo(1446, 59.9, 24.6)
w.accept(841, {
	{ text = "Wastewander Bandit slain: 0/10", required = 10 },
	{ text = "Wastewander Water Pouch: 0/10", required = 10 },
}, "Another Power Source?")
stub.advance(1)
Polestar.L["Skip"] = "Überspringen"
Polestar.RegisterPack({ addon = "Polestar_Test", id = "test", format = 1, title = "Test", author = "Test", version = "1", license = "MIT" })
Polestar.RegisterGuide({ id = "test/tanaris", pack = "test", title = "Tanaris", minLevel = 46, maxLevel = 47, steps = {
	{ title = "Tanaris Field Sampling", goals = {
		{ t = "kill", quest = 841, oi = 1, target = "Wastewander Bandit", count = 10, map = 1446, x = 59.9, y = 24.6 },
		{ t = "collect", quest = 841, oi = 2, item = 8483, count = 10, optional = true,
			text = "Töte Schattenmagier der Wastewander, Streuner der Wastewander oder 2 andere für Wastewander-Wasserbeutel",
			note = "Überall in diesem Bereich: 19 Punkte · Droprate 49-53% · Wastewander-Wasserbeutel aus den Lagern",
			map = 1446, x = 59.9, y = 24.6, area = 40 },
	} },
} })
Polestar.Engine.SetGuide("test/tanaris")
Polestar.Set("groupFinder.enabled", true)
Polestar.Set("ui.shown", true)
stub.advance(8)
local GF = Polestar.UI.GuideFrame
GF.Layout(); stub.advance(1)
for _, r in ipairs(Polestar.Theme.GuideParts().rows or {}) do
	if r:IsShown() and r.psGoal and r.psGoal.optional then
		local h = GF.MeasureRow(r, 280)
		local _, _, _, _, skipY = r.Skip:GetPoint(1)
		local _, _, _, _, checkY = r.Check:GetPoint(1)
		emit({
			h = h,
			textW = r.Text:GetWidth(),
			subW = r.Sub:GetWidth(),
			skipY = skipY,
			checkY = checkY,
		})
	end
end`,
	}).emitted;
	assert.ok(out, 'expected optional goal row to be shown and measured');
	assert.ok(out.textW >= 180, `r.Text expands past wrapped buttons (got ${out.textW})`);
	assert.ok(out.subW >= 200, `r.Sub expands to full row width (got ${out.subW})`);
	assert.ok(out.skipY < out.checkY - 10, `Skip wraps below Check (skipY=${out.skipY}, checkY=${out.checkY})`);
});
