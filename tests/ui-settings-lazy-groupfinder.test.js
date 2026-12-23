'use strict';
// The Group Finder settings page (Polestar_Options/Quests/GroupFinder.lua,
// #5658) stays unbuilt while never visited, searched by its own words,
// jumped to or inspected for changed settings, and builds on first visit.
// Against the real addon's modules and the fakes of tests/lua/stub_ui.lua.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

const ALL = ['Core/Core.xml', 'Theme/Theme.xml', 'Nav/Nav.xml', 'Quests/Quests.xml', 'GroupFinder/GroupFinder.xml', 'Gear/Gear.xml', 'Maps/Maps.xml',
	'QoL/QoL.xml', 'Lookup/Lookup.xml', 'Dungeons/Dungeons.xml', 'UI/UI.xml', 'Rares/Rares.xml', 'Alts/Alts.xml'];

function run(script, saved) {
	return runAddon({
		stubs: ['stub_world.lua', 'stub_ui.lua'],
		saved: { Polestar: saved || 'PolestarDB = { schema = 1, migrations = { groupFinderOn = true, skipGreyOn = true, suggestFromList = true, handinRowGone = true, materialsAskGone = true }, settings = {} }' },
		addons: [{ name: 'Polestar', files: ALL }],
		script: `Polestar.UI.LoadOptions()
			uistub.install()
			stub.login()
			local O = Polestar.UI.Options
			local K = O.Kit
			local function gfPage()
				for _, p in ipairs(K.pages) do
					if p.key == "groupfinder" then return p end
				end
			end
			${script}`,
	}).emitted[0];
}

test('opening Settings and unrelated searches keep Group Finder unbuilt until visited (#5658)', () => {
	const out = run(`
		PolestarDB.optionsLayout = "grouped"
		Polestar.UI.ShowOptions()
		O.Select("guide")
		local p = gfPage()
		local lazyAtOpen = rawget(p, "psLazy") ~= nil
		O.SetQuery("trans")
		O.SetQuery("arrow")
		O.SetQuery("")
		local lazyAfterSearch = rawget(p, "psLazy") ~= nil
		O.Grouped.Filter("changed")
		local lazyAfterChanged = rawget(p, "psLazy") ~= nil
		O.Grouped.Back()
		-- Clicking the Group Finder group materializes the page and opens its General tab.
		O.Select("b:groupfinder")
		local lazyAfterVisit = rawget(p, "psLazy") ~= nil
		local tabs = {}
		for _, t in ipairs(p.tabs) do tabs[#tabs + 1] = { name = t.name, sections = #t.sections } end
		local row = O.JumpTo("groupFinder.helloMsg")
		emit({
			lazyAtOpen = lazyAtOpen,
			lazyAfterSearch = lazyAfterSearch,
			lazyAfterChanged = lazyAfterChanged,
			lazyAfterVisit = lazyAfterVisit,
			tabs = tabs,
			helloShown = row ~= nil and row:IsShown(),
		})`);
	assert.equal(out.lazyAtOpen, true);
	assert.equal(out.lazyAfterSearch, true);
	assert.equal(out.lazyAfterChanged, true);
	assert.equal(out.lazyAfterVisit, false);
	assert.equal(out.tabs.length, 2);
	assert.ok(out.tabs[0].sections >= 2 && out.tabs[1].sections >= 6);
	assert.equal(out.helloShown, true);
});

test('JumpTo, keyword search and Changed with non-default Group Finder settings materialize on demand (#5658)', () => {
	const jumpOut = run(`
		Polestar.UI.ShowOptions()
		local p = gfPage()
		local before = rawget(p, "psLazy") ~= nil
		local w = O.JumpTo("groupFinder.autoGroup")
		emit({ before = before, after = rawget(p, "psLazy") ~= nil, shown = w ~= nil and w:IsShown() })`);
	assert.equal(jumpOut.before, true);
	assert.equal(jumpOut.after, false);
	assert.equal(jumpOut.shown, true);

	const searchOut = run(`
		Polestar.UI.ShowOptions()
		local p = gfPage()
		local before = rawget(p, "psLazy") ~= nil
		local _, count = O.Search("lfg")
		emit({ before = before, after = rawget(p, "psLazy") ~= nil, count = count })`);
	assert.equal(searchOut.before, true);
	assert.equal(searchOut.after, false);
	assert.ok(searchOut.count > 0);

	const dirtyOut = run(`
		PolestarDB.optionsLayout = "grouped"
		Polestar.Set("groupFinder.enabled", false)
		Polestar.UI.ShowOptions("guide")
		local p = gfPage()
		local pages = {}
		for _, e in ipairs(O.Grouped.ChangedPages()) do pages[#pages + 1] = e.page.key end
		emit({ lazyAfterChanged = rawget(p, "psLazy") ~= nil, pages = pages })`);
	assert.equal(dirtyOut.lazyAfterChanged, false);
	assert.deepEqual(dirtyOut.pages, ['groupfinder']);

	const homeOut = run(`
		local p = gfPage()
		local other = O.HomeControl("ui.shown")
		local stillLazy = rawget(p, "psLazy") ~= nil
		local gf = O.HomeControl("groupFinder.enabled")
		emit({ other = other ~= nil, stillLazy = stillLazy, gf = gf ~= nil, after = rawget(p, "psLazy") ~= nil })`);
	assert.equal(homeOut.other, true);
	assert.equal(homeOut.stillLazy, true);
	assert.equal(homeOut.gf, true);
	assert.equal(homeOut.after, false);

	const cacheOut = run(`
		PolestarDB.optionsLayout = "grouped"
		Polestar.UI.ShowOptions("guide")
		local guideView = O.view
		O.Select("b:groupfinder")
		O.Select("guide")
		emit({ reused = O.view == guideView, lazy = rawget(gfPage(), "psLazy") ~= nil })`);
	assert.equal(cacheOut.reused, true);
	assert.equal(cacheOut.lazy, false);
});
