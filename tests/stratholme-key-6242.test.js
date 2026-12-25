'use strict';
// #6242: Key to the City (item 12382) drops from Magistrate Barthilas (npc 10435,
// tagged to Stratholme's undead wing), but Key to the City is the key that opens
// the undead/service entrance (Eastwall Gate, @41.60, 16.00). Collecting the key
// must direct players to the live Main Gate (@26.60, 10.60), even when standing
// right next to the Eastwall Gate.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

function stratholmeKeyStep(otherItemId) {
	const [out] = runAddon({
		stubs: ['stub_world.lua'],
		addons: ['Polestar'],
		login: true,
		script: `
local w = stub.world
w.level, w.race, w.raceName, w.faction = 59, "Gnome", "Gnome", "Alliance"
w.class, w.className = "WARRIOR", "WARRIOR"
-- Stand directly outside Eastwall Gate so nearest-door distance would pick undead without wing filtering.
w.moveTo(1423, 41.47, 17.99)

Polestar.Compat.MapToWorld = function(m, px, py)
	if m ~= 1423 then return nil end
	return 0, (px or 0) * 10, (py or 0) * 10
end

local PAGE = {
	key = "stratholme",
	name = "Stratholme",
	kind = "dungeon",
	map = 329,
	minLevel = 56,
	maxLevel = 60,
	entrance = {
		map = 1423, x = 26.6, y = 10.6,
		doors = {
			{ map = 1423, x = 26.6, y = 10.6, wing = "live" },
			{ map = 1423, x = 41.6, y = 16.0, wing = "undead" },
		},
	},
	quests = {},
	bosses = {},
	chain = {},
}

local NPCS = {
	[10435] = { id = 10435, name = "Magistrate Barthilas", instance = "stratholme", wing = "undead" },
}
local ITEMS = {
	[12382] = { id = 12382, name = "Key to the City" },
	[99999] = { id = 99999, name = "Undead Drop" },
}

local D = Polestar.Dungeons
D.IsEnabled = function() return true end
D.Load = function() return true end
D.Get = function(key)
	if key == "stratholme" then
		return { key = "stratholme", name = "Stratholme", kind = "dungeon", map = 329, entrance = PAGE.entrance }
	end
end
D.Attunements = function(key)
	if key ~= "stratholme" then return {} end
	return {
		{
			id = "key-to-the-city",
			name = "Key to the City",
			kind = "key",
			need = "one",
			item = ITEMS[${otherItemId || 12382}],
			steps = {
				{
					kind = "drop",
					item = ITEMS[${otherItemId || 12382}],
					npc = NPCS[10435],
					instance = "stratholme",
				},
			},
		},
	}
end
D.AttunementState = function(a)
	return {
		done = false,
		steps = { { step = a.steps[1], state = "todo" } },
	}
end

Polestar.Codex = Polestar.Codex or {}
local C = Polestar.Codex
C.Load = function() return true end
C.Npc = function(id) return NPCS[id] end
C.Object = function() return nil end
C.Quest = function() return nil end
C.Item = function(id) return ITEMS[id] end
C.Name = function(kind, id) return kind == "npc" and NPCS[id] and NPCS[id].name or nil end
Polestar.Guides.Index = function() end

local def = assert(D.AttuneGuide("stratholme", "key-to-the-city"))
local g = def.steps[1].goals[1]
emit({ map = g.map, x = g.x, y = g.y, item = g.item })
`,
	});
	return out;
}

test('Stratholme Key to the City points to the live Main Gate rather than the locked Eastwall Gate (#6242)', () => {
	const keyStep = stratholmeKeyStep(12382);
	assert.deepEqual(keyStep, { map: 1423, x: 26.6, y: 10.6, item: 12382 });

	const otherUndeadDrop = stratholmeKeyStep(99999);
	assert.deepEqual(otherUndeadDrop, { map: 1423, x: 41.6, y: 16.0, item: 99999 });
});
