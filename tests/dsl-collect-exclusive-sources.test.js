'use strict';
// #6519: collect items dropped exclusively by up to MAX_NAMED_SOURCES located NPCs
// on a shared map still name their top two droppers and count the rest into `fromMore`
// when every dropper sits below 50%, without counting minor droppers beside a 50%+ source.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Data } = require('../tools/lib/dsl/data');
const { fixtureData, guideText, compile, plain } = require('./helpers/dsl');

function itemData(dropsByItem, extraNpcs = {}) {
	const base = fixtureData();
	const npcs = { ...base.npcs, ...extraNpcs };
	const items = { ...base.items };
	for (const [itemId, specs] of Object.entries(dropsByItem)) {
		items[itemId] = {
			id: Number(itemId),
			name: `Item ${itemId}`,
			vendors: [],
			drops: { npc: specs, object: {} },
		};
	}
	return new Data({
		quests: base.quests,
		npcs,
		objects: base.objects,
		items,
		zones: base.zones,
		'map-frames': base.mapFrames,
		meta: base.meta,
	}, { dir: base.dir });
}

test('eight exclusive NPC droppers under 50% name the top two and count the rest (#6519)', () => {
	const npcs = {};
	const eight = {};
	for (let i = 0; i < 8; i++) {
		const id = 95080 + i;
		npcs[id] = {
			id,
			name: `Slitherblade Mob ${i + 1}`,
			level: 35,
			faction: null,
			spawns: { 1429: { f: 'e', pts: [[40 + i, 40]] } },
		};
		eight[id] = 25 - i * 2;
	}
	const nine = { ...eight, 95088: 9 };
	npcs[95088] = {
		id: 95088,
		name: 'Slitherblade Ninth',
		level: 35,
		faction: null,
		spawns: { 1429: { f: 'e', pts: [[49, 40]] } },
	};
	npcs[95089] = {
		id: 95089,
		name: 'Accursed Slitherblade',
		level: 36,
		rank: 4,
		faction: null,
		spawns: { 1429: { f: 'e', pts: [[50, 40]] } },
	};
	npcs[95090] = {
		id: 95090,
		name: 'Ghost Slitherblade',
		level: 35,
		faction: null,
		spawns: {},
	};
	npcs[95091] = {
		id: 95091,
		name: 'Distant Slitherblade',
		level: 35,
		faction: null,
		spawns: { 1411: { f: 'e', pts: [[50, 40]] } },
	};
	const keyWithRare = { ...eight, 95089: 100, 95090: null };
	const nineSpread = {
		95080: 60,
		95081: 58,
		95082: 56,
		95083: 55,
		95084: 54,
		95085: 52,
		95086: 51,
		95087: 50,
		95091: 51,
	};
	const scarf = { 95080: 52, 95081: 51, 95082: 10 };

	const data = itemData({
		95140: eight,
		95141: nine,
		95142: scarf,
		95143: keyWithRare,
		95144: nineSpread,
	}, npcs);
	const compileGoal = (itemId) => {
		const r = compile(guideText(['step One', `  collect ${itemId}`]), data);
		assert.deepEqual(r.errors, [], r.text);
		return plain(r.guides[0].steps)[0].goals[0];
	};

	const key = compileGoal(95140);
	assert.equal(key.from, 'Slitherblade Mob 1');
	assert.equal(key.fromId, 95080);
	assert.equal(key.fromAlso, 'Slitherblade Mob 2');
	assert.equal(key.fromAlsoId, 95081);
	assert.equal(key.fromMore, 6);

	const keyRare = compileGoal(95143);
	assert.equal(keyRare.from, 'Slitherblade Mob 1');
	assert.equal(keyRare.fromId, 95080);
	assert.equal(keyRare.fromAlso, 'Slitherblade Mob 2');
	assert.equal(keyRare.fromAlsoId, 95081);
	assert.equal(keyRare.fromMore, 6);

	const tooMany = compileGoal(95141);
	assert.equal(tooMany.from, undefined, 'more than eight droppers remains widespread');

	const spread = compileGoal(95144);
	assert.equal(spread.from, undefined, 'nine non-exclusive droppers above MAX_NAMED_SOURCES stay widespread');

	const mixed = compileGoal(95142);
	assert.equal(mixed.from, 'Slitherblade Mob 1');
	assert.equal(mixed.fromAlso, 'Slitherblade Mob 2');
	assert.equal(mixed.fromMore, undefined, 'a 10% dropper beside 50%+ sources is not counted');
});
