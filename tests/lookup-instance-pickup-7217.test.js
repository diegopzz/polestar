'use strict';
// Lookup's instance guide is only the entrance; Guide me should open the dungeon pick-up plan (#7217).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

const INSIDE = 'ruins-of-lordaeron';

const WORLD = `
local w = stub.world
w.level, w.race, w.raceName, w.faction = 15, "Scourge", "Undead", "Horde"
w.class, w.className = "WARRIOR", "WARRIOR"
w.addMap(1420, { name = "Tirisfal Glades", c = 0, left = 1000, right = -1000, top = 1000, bottom = -1000 })
w.addMap(1458, { name = "Undercity", c = 0, left = 1000, right = -1000, top = 1000, bottom = -1000 })
w.moveTo(1420, 65, 61)
local Z = { [1420] = "tir", [1458] = "uc" }
Polestar.TravelCost = function(a, b)
	local za, zb = Z[a.map], Z[b.map]
	if not (za and zb) then return nil end
	if za == zb then return 5 + 4 * (math.abs(a.x - b.x) + math.abs(a.y - b.y)) end
	return 120
end
local function npc(id, name, map, x, y) return { id = id, name = name, faction = map and "H" or nil, spawns = map and { { map = map, x = x, y = y } } or {} } end
local function mob(id, name, map, x, y) return { id = id, name = name, spawns = { { map = map, x = x, y = y } } } end
NPCS = {
	[1495] = npc(1495, "Deathguard Linnea", 1420, 65.4, 60.2),
	[251001] = npc(251001, "Deathguard Kristof", 1420, 65.1, 60.2),
	[250657] = { id = 250657, name = "Rath'mael", instance = "${INSIDE}", spawns = {} },
}
local function quest(id, title, giver, objectives, pre)
	return { id = id, title = title, level = 22, minLevel = 6, faction = "H",
		start = { npc = { giver }, object = {}, item = {} }, ["end"] = { npc = { giver }, object = {} },
		objectives = objectives or {}, pre = pre or {}, preAny = {} }
end
QUESTS = {
	[356] = quest(356, "Rear Guard Patrol", 1495, { { type = "kill", id = 1529, count = 8, text = "Bleeding Horror" } }),
	[99156] = quest(99156, "Rear Guard Patrol", 1495, {}, { 356 }),
	[92422] = quest(92422, "The Wrath of Rath'mael", 251001, { { type = "kill", id = 250657, count = 1, text = "Rath'mael" } }, { 99156 }),
}
local function pq(id, title, chain) return { id = id, title = title, faction = "Horde", level = 22, minLevel = 15, chain = chain or {} } end
PAGE = {
	key = "${INSIDE}", name = "Ruins of Lordaeron", map = 2999, minLevel = 15, maxLevel = 22, floor = 18, players = 5,
	zone = 1458, zoneName = "Undercity", entrance = { map = 1458, x = 72.8, y = 11.5 },
	quests = { pq(92422, "The Wrath of Rath'mael", { 356, 99156 }) },
}
local C = Polestar.Codex
C.Ready = function() return true end
C.Load = function() return true end
C.Quest = function(id) return QUESTS[id] end
C.Npc = function(id) return NPCS[id] end
C.Object = function() return nil end
C.Item = function() return nil end
C.Instance = function(key)
	if key ~= "${INSIDE}" then return nil end
	return { key = key, name = PAGE.name, kind = "dungeon", map = PAGE.map, entrance = PAGE.entrance, levels = { 15, 22 } }
end
local BY_ID = {}
for _, q in ipairs(PAGE.quests) do BY_ID[q.id] = q end
local D = Polestar.Dungeons
D.Load = function() return true end
D.Get = function(key) return key == PAGE.key and PAGE or nil end
D.List = function() return { PAGE } end
D.ForMap = function(map) return map == PAGE.map and PAGE.key or nil end
D.Find = function(t) return (t == PAGE.name or t == PAGE.key) and PAGE.key or nil end
D.Quests = function(key) return key == PAGE.key and PAGE.quests or {} end
D.Quest = function(key, id) return key == PAGE.key and BY_ID[id] or nil end
D.Bosses = function() return {} end
D.BestAt = function() return 20 end
D.Entrance = function() local e = PAGE.entrance; return e.map, e.x, e.y end
D.Attunements = function() return {} end
D.AttunementState = function(a) return { done = a.done } end
`;

test('Lookup.Guide on a dungeon opens the pick-up guide, not entrance-only (#7217)', () => {
	const [out] = runAddon({
		stubs: ['stub_world.lua'],
		addons: ['Polestar'],
		login: true,
		script: `${WORLD}
local Lk = Polestar.Lookup
local entrance = assert(Lk.BuildGuide("instance", "${INSIDE}"))
local gid = assert(Lk.Guide("instance", "${INSIDE}"))
local g = assert(Polestar.Guides.Get(gid))
emit({ entranceId = entrance.id, entranceSteps = #entrance.steps, gid = gid, pickupSteps = #g.steps, kind = g.kind })`,
	}).emitted;
	assert.equal(out.entranceId, `lookup/instance/${INSIDE}`);
	assert.equal(out.entranceSteps, 1);
	assert.equal(out.gid, `lookup/pickup/${INSIDE}`);
	assert.ok(out.pickupSteps > 1, 'pick-up guide has quest work before the way in');
	assert.equal(out.kind, 'dungeon');
});