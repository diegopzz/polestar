'use strict';
// #6859: Lookup zone guides (e.g. Undercity map 1458) carry multi-floor
// taxi/inn heights onto their goto goals, and completed Walk.Measure refusals
// release held flight transfers instead of trapping UnpricedTransfer forever.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runAddon } = require('./helpers/lua');
const { writeCodexPack } = require('./helpers/codex');
const { luaValue } = require('../tools/lib/playtest');

test('Lookup.Sources and Guide preserve taxi floor height z on zone waypoints (#6859)', () => {
	const codex = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/codex/lookup.json'), 'utf8'));
	codex.frames['1418'] = { c: 0, left: -1000, right: -4000, top: -5500, bottom: -8000 };
	codex.frames['1458'] = { c: 0, left: 873.193, right: -86.182, top: 1877.945, bottom: 1237.841 };
	codex.zones['1418'] = { id: 1418, name: 'Badlands' };
	codex.zones['1458'] = { id: 1458, name: 'Undercity' };
	const pack = writeCodexPack(codex);
	const maps = Object.entries(codex.frames)
		.map(([id, frame]) => `w.addMap(${id}, ${luaValue({ name: codex.zones[id].name, ...frame })})`)
		.join('\n');
	try {
		const [out] = runAddon({
			stubs: ['stub_world.lua'],
			before: `${pack.stubLua}\nlocal w = stub.world\n${maps}\nw.level = 52\nw.race, w.raceName, w.faction = "Orc", "Orc", "Horde"\nw.class, w.className = "WARLOCK", "Warlock"\nw.moveTo(1418, 9.25, 43.29)`,
			addons: [{ name: 'Polestar', files: ['Core/Core.xml', 'Nav/Nav.xml', 'Lookup/Lookup.xml', 'Dungeons/Dungeons.xml'] }],
			login: true,
			script: `assert(Polestar.Codex.Load())
local N, Lk, E = Polestar.Nav, Polestar.Lookup, Polestar.Engine
N.RegisterTravelData({
	build = "test",
	taxi = {
		{ 11, 0, 1568.6, 268, 1458, 63.09, 48.32, 2, "Undercity, Tirisfal" },
		{ 21, 0, -6634, -2180.1, 1418, 4.06, 44.89, 2, "Kargath, Badlands" },
	},
	taxiZ = { [11] = -43.1 },
	flights = { 21, 11, 14918, 11, 21, 14630 },
})
local rows = Lk.Sources("zone", 1458)
local id, reason = Lk.Guide("zone", 1458, rows[1])
assert(id, "not opened: " .. tostring(reason))
local goal = E.GetGuide().steps[1].goals[1]
emit({
	rowZ = rows[1] and rows[1].z,
	goalZ = goal and goal.z,
	map = goal and goal.map,
})`,
		}).emitted;
		assert.deepEqual(out, { rowZ: -43.1, goalZ: -43.1, map: 1458 });
	} finally {
		pack.cleanup();
	}
});

test('Walk.UnpricedTransfer stops holding once a finished batch explicitly refuses a landing (#6859)', () => {
	const [out] = runAddon({
		stubs: ['stub_nav.lua'],
		addons: [{ name: 'Polestar', files: ['Core/Init.lua', 'Nav/Nav.xml'] }],
		login: true,
		script: `
local N, W = Polestar.Nav, Polestar.Nav.walk
local pendingCb
N.Path = {
	IsNav3D = function() return true end,
	TrailFloor = function() return -43.1 end,
	FindMany = function(_, _, pts, cb)
		pendingCb = function(costs, answer) cb(costs, "no safe walking route", answer) end
		pendingPts = pts
		return {}
	end,
	Cancel = function() end,
	SurfacesLoaded = function() return 0 end,
}
stub.nav.place(0, 0)
local landing = { wx = 1568.6, wy = 268, z = -43.1, chosen = true }
W.Measure(0, 1568.6, 268, false, { { wx = 0, wy = 0, start = true }, landing }, -43.1)
local whileRunning = W.UnpricedTransfer(0, 1568.6, 268, false, -43.1, landing)
local li
for idx, p in ipairs(pendingPts or {}) do
	if p.x == landing.wx and p.y == landing.wy then li = idx end
end
pendingCb({ [assert(li)] = false }, { walkChecked = true })
local afterRefused = W.UnpricedTransfer(0, 1568.6, 268, false, -43.1, landing)
emit({ whileRunning = whileRunning, afterRefused = afterRefused })`,
	}).emitted;
	assert.deepEqual(out, { whileRunning: true, afterRefused: false });
});
