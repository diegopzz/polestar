'use strict';
// #7163: Ironforge's Tram via (78.0, 51.4) + Elwynn Forest via (65.8, 74.0) before Guard Parker (Redridge).
// When the direct route from Ironforge flies to Lakeshire, ViaFaster evaluates the remaining via chain without
// backtracking from Tinker Town to Ironforge's flight master, so both vias drop right beside the flight master;
// a via on the way from Thelsamar to Ironforge's flight master stays kept.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

const MAPS = [
	'w.addMap(1426, { name = "Dun Morogh", c = 0, top = -3877.083, bottom = -7160.417, left = 1802.083, right = -3122.917 })',
	'w.addMap(1429, { name = "Elwynn Forest", c = 0, top = -7939.583, bottom = -10254.166, left = 1535.417, right = -1935.417 })',
	'w.addMap(1432, { name = "Loch Modan", c = 0, top = -4487.5, bottom = -6327.083, left = -1993.75, right = -4752.083 })',
	'w.addMap(1433, { name = "Redridge Mountains", c = 0, top = -8575, bottom = -10022.916, left = -1681.25, right = -3852.084 })',
	'w.addMap(1455, { name = "Ironforge", c = 0, top = -4569.241, bottom = -5096.846, left = -713.591, right = -1504.216 })',
].join('\n');

function runPick(script) {
	return runAddon({
		stubs: ['stub_world.lua'],
		before: [
			'local w = stub.world',
			MAPS,
			'w.race, w.raceName, w.faction = "Human", "Human", "Alliance"',
			'w.class, w.className = "MAGE", "Mage"',
			'w.level = 16',
			'w.moveTo(1455, 58.9, 41.8)',
			'w.setZone("Ironforge", "The Great Forge")',
		].join('\n'),
		addons: ['Polestar'],
		login: true,
		script: `
			local C, N = Polestar.Compat, Polestar.Nav
			local T, est = N.travel, N.EstimateTravel
			local calls, worst = 0, 0
			N.EstimateTravel = function(...) calls = calls + 1; return est(...) end
			local function pt(map, x, y, s)
				local c, wx, wy = C.MapToWorld(map, x, y)
				return { c = c, wx = wx, wy = wy, map = map, x = x, y = y, f = "e", s = s }
			end
			local function settle(vias, work)
				T.viaVerdicts = {}
				local v, done, pending
				for _ = 1, 8 do
					local pc, px, py = C.GetPlayerWorldPosition()
					local before = calls
					v, done, pending = N.ViaPick(vias, work, pc, px, py)
					worst = math.max(worst, calls - before)
					if not pending then break end
				end
				return v, done, pending, worst
			end
			local function known(...)
				local f = Polestar.CharState().flags
				f.taxi, f.taxiSeen = {}, { [0] = true, [1] = true }
				for _, id in ipairs({ ... }) do f.taxi[id] = true end
			end
			${script}`,
	}).emitted[0];
}

test('Ironforge Tram + Elwynn vias drop beside Ironforge FM when Lakeshire is known, stay without it, and keep gates from Thelsamar', () => {
	const drop = runPick(`
		local tram = pt(1455, 78.0, 51.4, 2)
		local elwynn = pt(1429, 65.8, 74.0, 3)
		local parker = pt(1433, 10.32, 71.38)
		known(2, 5, 6)
		local v, done, pending, worst = settle({ tram, elwynn }, parker)
		emit({ step = v and v.s or false, done = done, pending = pending or false, worst = worst })`);

	const keep = runPick(`
		local tram = pt(1455, 78.0, 51.4, 2)
		local elwynn = pt(1429, 65.8, 74.0, 3)
		local parker = pt(1433, 10.32, 71.38)
		known(6)
		local v, done, pending = settle({ tram, elwynn }, parker)
		emit({ step = v and v.s or false, done = done, pending = pending or false })`);

	// From western Dun Morogh, Ironforge's gates lie on the way to Ironforge's flight master: keep them.
	const gates = runPick(`
		local parker = pt(1433, 10.32, 71.38)
		local gate = pt(1426, 53.5, 34.6, 2)
		known(2, 5, 6)
		stub.world.moveTo(1426, 35.0, 35.0)
		local v, done, pending = settle({ gate }, parker)
		emit({ step = v and v.s or false, done = done, pending = pending or false })`);

	assert.equal(drop.step, false, 'drops Tram + Elwynn beside Ironforge FM when Lakeshire FP is known');
	assert.equal(drop.done, 2);
	assert.equal(drop.pending, false);
	assert.ok(drop.worst <= 1, `at most one estimate per ViaPick call (${drop.worst})`);
	assert.equal(keep.step, 2, 'keeps Tram when Lakeshire FP is not known');
	assert.equal(keep.pending, false);
	assert.equal(gates.step, 2, 'keeps Ironforge gates on the walk from Thelsamar to Ironforge FM');
});
