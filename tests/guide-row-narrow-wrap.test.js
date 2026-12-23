'use strict';
// Narrow guide rows with wide localized action buttons (e.g. deDE "Überspringen" + Finder + Alt + Check)
// drop the action buttons below r.Text when keeping them beside it would squeeze a multi-line goal below
// 140 px, and let r.Sub take the full row width below the top-right controls (#7138).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

const FILES = ['Core/Core.xml', 'Theme/Theme.xml', 'GroupFinder/GroupFinder.xml', 'UI/UI.xml'];

test('narrow optional row drops Skip/Finder below wrapped text and expands subline width (#7138)', () => {
	const [out] = runAddon({
		stubs: ['stub_ui.lua'],
		addons: [{ name: 'Polestar', files: FILES }],
		script: `
uistub.install()
stub.login()
Polestar.L["Skip"] = "Überspringen"
Polestar.Engine.SkipGoal = function() end
Polestar.Engine.CycleCandidate = function() end
Polestar.GroupFinder.RowWanted = function(g) return g and g.optional end
local step = uistub.guides[uistub.elwynn].steps[3]
step.goals = {
	{ t = "kill", verb = "Kill", subject = "Kobold Vermin", subjectKind = "npc", npc = 6, quest = 7,
		text = "Kobold Vermin", progress = { cur = 0, max = 10 }, map = 1429, x = 47.6, y = 35.1, status = "active" },
	{ t = "collect", verb = "Collect", subject = "Wastewander Water Pouch", subjectKind = "item", item = 8483, quest = 841, optional = true,
		alternatives = 2,
		text = "Töte Schattenmagier der Wastewander, Streuner der Wastewander oder 2 andere für Wastewander-Wasserbeutel",
		detail = "Überall in diesem Bereich: 19 Punkte · Droprate 49-53% · Wastewander-Wasserbeutel aus den Lagern",
		progress = { cur = 0, max = 10 }, map = 1429, x = 47.6, y = 35.1, status = "active" },
}
local GF = Polestar.UI.GuideFrame
GF.frame:SetWidth(280)
uistub.setGuide(uistub.elwynn, 3)
GF.Show()
GF.Render()
for _, r in ipairs(GF.rows or {}) do
	if r:IsShown() and r.psGoal and r.psGoal.optional then
		local h = GF.MeasureRow(r, 280)
		local _, _, _, _, skipY = r.Skip:GetPoint(1)
		local _, _, _, _, checkY = r.Check:GetPoint(1)
		emit({
			h = h,
			textW = r.Text:GetWidth(),
			subW = r.Sub:GetWidth(),
			skipShown = r.Skip:IsShown(),
			finderShown = r.psFinder ~= nil and r.psFinder:IsShown(),
			skipY = skipY,
			checkY = checkY,
		})
	end
end`,
	}).emitted;
	assert.ok(out, 'expected optional goal row to be shown and measured');
	assert.equal(out.skipShown, true, 'Skip button should be shown');
	assert.equal(out.finderShown, true, 'Group Finder button should be shown');
	assert.ok(out.textW >= 180, `r.Text expands past wrapped buttons (got ${out.textW})`);
	assert.ok(out.subW >= 180, `r.Sub expands past wrapped buttons (got ${out.subW})`);
	assert.ok(out.skipY < out.checkY - 10, `Skip wraps below Check (skipY=${out.skipY}, checkY=${out.checkY})`);
});
