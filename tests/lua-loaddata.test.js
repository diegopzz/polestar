'use strict';
// tools/lib/lua.js loading data files under each Lua 5.1 interpreter the tools
// accept: lua5.1 and LuaJIT. LuaJIT allows one function 65536 constants, fewer
// than pfQuest's db/units.lua holds in its one table constructor.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { tmpdir } = require('./helpers/tmp');

const LUA_JS = path.join(__dirname, '..', 'tools', 'lib', 'lua.js');

// What an interpreter says of itself, "Lua 5.1" and for a LuaJIT " jit" after it; nothing when it does not run.
function describe(bin) {
	const r = spawnSync(bin, ['-e', 'io.write(_VERSION, jit and " jit" or "")'], { encoding: 'utf8' });
	return r.status === 0 ? r.stdout : '';
}

// findLua (tools/lib/lua.js) tries LUA first, then lua5.1, luajit and lua from the PATH: the interpreter LUA names
// is the one of its kind the tools run, wherever it is installed. So it is the one tested, else the PATH's.
function interpreter(name) {
	const jit = name === 'luajit';
	const named = process.env.LUA ? describe(process.env.LUA) : '';
	if (/5\.1/.test(named) && / jit$/.test(named) === jit) return process.env.LUA;
	return /5\.1/.test(describe(name)) ? name : null;
}

const LUA51 = interpreter('lua5.1');
const LUAJIT = interpreter('luajit');

// luaToJson in a child, since findLua keeps the first interpreter it finds.
function load(bin, file, expr) {
	const script = `const { luaToJson } = require(${JSON.stringify(LUA_JS)});
try {
	process.stdout.write(JSON.stringify({ value: luaToJson({ files: [${JSON.stringify(file)}], prelude: 'pfDB = { units = {} }', expr: ${JSON.stringify(expr)} }) }));
} catch (e) {
	process.stdout.write(JSON.stringify({ error: e.message }));
}`;
	const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', env: { ...process.env, LUA: bin } });
	assert.equal(r.status, 0, r.stderr);
	return JSON.parse(r.stdout);
}

// A database file the way pfQuest writes one, with more constants than
// LuaJIT allows one function.
function bigDatabase(n = 70000) {
	const lines = ['pfDB["units"]["data"] = {'];
	for (let i = 1; i <= n; i++) lines.push(`  [${i}] = {`, `    ["lvl"] = "${i}",`, '  },');
	lines.push('}', '');
	const file = path.join(tmpdir(), 'units.lua');
	fs.writeFileSync(file, lines.join('\n'));
	return file;
}

for (const [name, bin] of [['lua5.1', LUA51], ['luajit', LUAJIT]]) {
	test(`${name}: a pfQuest database file with more than 65536 constants loads whole`, { skip: !bin && `${name} is not installed` }, () => {
		const { value, error } = load(bin, bigDatabase(), 'local n = 0 for _ in pairs(pfDB.units.data) do n = n + 1 end return { n = n, first = pfDB.units.data[1].lvl, last = pfDB.units.data[70000].lvl }');
		assert.equal(error, undefined);
		assert.deepEqual(value, { n: 70000, first: '1', last: '70000' });
	});
}

test('luajit: a file too big for it in any other shape names the way out', { skip: !LUAJIT && 'luajit is not installed' }, () => {
	const file = bigDatabase();
	fs.appendFileSync(file, 'pfDB.units.extra = true\n');
	const { error } = load(LUAJIT, file, 'return true');
	assert.match(error, /more than 65536 constants \(LuaJIT cannot load this file; set LUA to a Lua 5\.1 interpreter\)/);
});

for (const [shape, value] of [
	// 12000 lines inside one value, so a 10000-line cut falls in it.
	['a long string', (i) => (i === 1 ? `[[${'\n  x'.repeat(12000)}]]` : `"${i}"`)],
	['a backslash line continuation', (i) => (i === 1 ? `"${'\\\n  x'.repeat(12000)}"` : `"${i}"`)],
]) {
	test(`luajit: a file it would have to cut inside ${shape} is refused, not loaded wrong`, { skip: !LUAJIT && 'luajit is not installed' }, () => {
		const lines = ['pfDB["units"]["data"] = {'];
		for (let i = 1; i <= 70000; i++) lines.push(`  [${i}] = {`, `    ["lvl"] = ${value(i)},`, '  },');
		lines.push('}', '');
		const file = path.join(tmpdir(), 'units.lua');
		fs.writeFileSync(file, lines.join('\n'));
		const { error } = load(LUAJIT, file, 'return true');
		assert.match(error, /LuaJIT cannot load this file; set LUA to a Lua 5\.1 interpreter/);
	});
}
