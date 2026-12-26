'use strict';
// A reversed batch (Path.FindMany from a target to the places a walk to it can start from: each cost the walk from
// that place) walks the maps' edges backwards. Read out of each entrance, it walked a one-way edge back up its drop:
// from Mulgore to a goal in Shen'dralas (Feralas) it priced 1,812 yd, up the cliff of Shen'dralas's east way out
// that its people only jump down, while the walk (and the same batch forward) is 5,479 yd round by Desolace. Now it
// reads the edges into each entrance (Routing/PathGrid.lua's inbound) and prices each walk as the forward batch does.
//
// Needs a Lua 5.1 (LUA, luajit or lua5.1); skips without one.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
// The harness's Lua as its runner takes it (tools/lib/nav/eval/run.js): LUA_EVAL, else LUA (the addon tests' pick),
// else luajit, lua5.1 from the PATH.
const lua = [process.env.LUA_EVAL, process.env.LUA, 'luajit', 'lua5.1'].filter(Boolean).find((b) => /5\.1/.test(spawnSync(b, ['-e', 'io.write(_VERSION)'], { encoding: 'utf8' }).stdout || ''));

test('a reversed batch never walks up a drop: Mulgore to a goal in Shen\'dralas costs what the forward batch does', { skip: lua ? false : 'no luajit or lua5.1 on the PATH and no LUA or LUA_EVAL naming one' }, () => {
	const { runQueries } = require('../tools/lib/nav/eval/run');
	const goal = [-2365.8, 1134.5, null]; // Shen'dralas
	const place = [-2112.5, -382.5, null]; // Mulgore, west of Bloodhoof Village
	const common = { type: 'many', map: 1, profile: 'Alliance', style: 'balanced', sync: true };
	const { results } = runQueries({ navDir: path.join(ROOT, 'addon', 'Polestar_Nav'), lua, queries: [
		{ ...common, id: 'into', from: goal, targets: [place], reverse: true },
		{ ...common, id: 'out', from: place, targets: [goal], reverse: false },
	] });
	const [into, out] = results;
	assert.equal(typeof out.costs[0], 'number', `the forward batch walks it (${out.reason})`);
	assert.ok(out.yards[0] > 4000, `the walk goes round the cliff: ${out.yards[0]} yd`);
	assert.ok(Math.abs(into.costs[0] - out.costs[0]) < 0.5, `reversed ${into.costs[0]} (${into.yards[0]} yd), forward ${out.costs[0]} (${out.yards[0]} yd)`);
});
