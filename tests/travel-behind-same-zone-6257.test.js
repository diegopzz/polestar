'use strict';
// #6257: when the player and the target share a uiMap, flight masters on that map left behind for this target
// (Travel.Behind after a taxi away) must count again when Travel plans a route.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

const NAV_ADDONS = [
	{ name: 'Polestar', files: ['Core/Init.lua', 'Nav/Nav.xml'] },
	'Polestar_Nav',
	'Polestar_Nav_EK',
];

test('#6257: same-zone targets restore on-map flight masters left behind for the plan', () => {
	const [out] = runAddon({
		addons: NAV_ADDONS,
		login: true,
		script: `
local N = Polestar.Nav
local T = N.travel
stub.world.faction = "Alliance"
stub.world.setLevel(59)
Polestar.Set("nav.travel", true)
for _, id in ipairs({ 2, 4, 5, 6, 7, 8, 12, 14, 16, 19, 43, 45, 66, 67, 68, 71 }) do
  Polestar.CharState().flags.taxi[id] = true
end
Polestar.CharState().flags.taxiSeen = { [0] = true }
stub.world.moveTo(1423, 20.17, 52.94)
local lhc = N.GetTaxiNode(67)
N.SetTarget(1423, 5.00, 35.50, "Turn in", "l")
T.Behind(lhc)
local legs = {}
T.Replan(true)
for _ = 1, 200 do stub.advance(0.05) end
T.Replan(true)
for _ = 1, 200 do stub.advance(0.05) end
local route, ci = N.GetRoute()
for i = ci or 1, #(route or {}) do
  legs[#legs + 1] = route[i].kind .. "|" .. tostring(route[i].label or "")
end
local bad = false
for _, l in ipairs(legs) do
  if l:find("Aerie Peak", 1, true) or l:find("Hinterlands", 1, true) then bad = true end
end
emit({ legs = legs, bad = bad })
`,
	}).emitted;
	assert.equal(out.bad, false, `route must not use Aerie Peak / Hinterlands: ${JSON.stringify(out.legs)}`);
});