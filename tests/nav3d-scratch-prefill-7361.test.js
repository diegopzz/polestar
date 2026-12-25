'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

test('Nav3D arena prefill skips Path.Checkpoint on the main thread when coroutine.running reports isMain (#7361)', () => {
	const out = runAddon({
		script: `
local ns = {}
local cpCalls = 0
ns.Path = { Checkpoint = function() cpCalls = cpCalls + 1 end }
assert(loadfile("addon/Polestar_Nav/Nav3D/Scratch.lua"))("Polestar_Nav", ns)
local origRunning = coroutine.running
-- LuaJIT with LUAJIT_ENABLE_LUA52COMPAT: coroutine.running() on the main thread returns the thread and true.
coroutine.running = function() return coroutine.create(function() end), true end
ns.Nav3DScratch.New()
coroutine.running = origRunning
emit({ cpCalls })`,
	}).emitted[0];
	assert.equal(out.cpCalls, 0);
});

test('Nav3D arena prefill still checkpoints inside a worker coroutine', () => {
	const out = runAddon({
		script: `
local ns = {}
local cpCalls = 0
ns.Path = { Checkpoint = function() cpCalls = cpCalls + 1 end }
assert(loadfile("addon/Polestar_Nav/Nav3D/Scratch.lua"))("Polestar_Nav", ns)
local co = coroutine.create(function() ns.Nav3DScratch.New() end)
coroutine.resume(co)
emit({ cpCalls })`,
	}).emitted[0];
	assert.ok(out.cpCalls > 0, 'large arena prefill should yield through Path.Checkpoint inside a coroutine');
});