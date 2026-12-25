'use strict';
// Review bag upgrades (#6851): on-demand scan offers wearable upgrades already in the bags
// while leaving the login/loot baseline and auto-offer exclusions (Kept, junk, declined, threshold) intact.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAddon } = require('./helpers/lua');

function setupWear(script) {
	return runAddon({
		stubs: ['stub_qol.lua'],
		addons: [{ name: 'Polestar', files: ['Core/Init.lua', 'Core/Compat.lua', 'Core/Hooks.lua', 'Theme/Theme.xml', 'QoL/QoL.xml'] }],
		login: true,
		script: `
			local Q, q = Polestar.QoL, stub.qol
			local W = Q.Wear
			q.items[14] = { name = "Helm of Wit", quality = 2, equipLoc = "INVTYPE_HEAD" }
			q.items[15] = { name = "Boots of Speed", quality = 2, equipLoc = "INVTYPE_FEET" }
			q.items[16] = { name = "Junk Belt", quality = 2, equipLoc = "INVTYPE_WAIST" }
			q.items[17] = { name = "Quest Cloak", quality = 2, equipLoc = "INVTYPE_CLOAK" }
			q.items[18] = { name = "Declined Bracers", quality = 2, equipLoc = "INVTYPE_WRIST" }
			q.items[19] = { name = "Small Ring", quality = 2, equipLoc = "INVTYPE_FINGER" }
			q.items[20] = { name = "New Loot Chest", quality = 2, equipLoc = "INVTYPE_CHEST" }
			local links = {
				[14] = "item:14:0:0:0:0:0:0",
				[15] = "item:15:0:0:0:0:0:0",
				[16] = "item:16:0:0:0:0:0:0",
				[17] = "item:17:0:0:0:0:0:0",
				[18] = "item:18:0:0:0:0:0:0",
				[19] = "item:19:0:0:0:0:0:0",
				[20] = "item:20:0:0:0:0:0:0",
			}
			local info = Q.Client.SlotInfo
			Q.Client.SlotInfo = function(b, s)
				local v = info(b, s)
				if v then v.hyperlink = links[v.itemID] end
				return v
			end
			Polestar.Gear = {
				IsEnabled = function() return true end,
				CanScore = function() return true end,
				IsUpgrade = function() return true end,
			}
			Q.Equip.Placement = function(_, link)
				local id = tonumber(link:match("item:(%d+)"))
				if id == 14 then return 1, 10 end
				if id == 15 then return 8, 25 end
				if id == 16 then return 6, 30 end
				if id == 17 then return 15, 20 end
				if id == 18 then return 9, 15 end
				if id == 20 then return 5, 40 end
				-- id == 19 fails threshold/upgrade check
				return nil
			end
			${script}`,
	}).emitted;
}

test('Review finds login bag upgrades respecting exclusions and keeps automatic arrivals working (#6851)', () => {
	const out = setupWear(`
		-- Baseline items in bags at login are ignored by Scan().
		q.addItem(0, 1, 14, 1)
		q.addItem(0, 2, 15, 1)
		q.addItem(0, 3, 16, 1) -- junk
		q.addItem(0, 4, 17, 1) -- kept for step
		q.addItem(0, 5, 18, 1) -- declined
		q.addItem(0, 6, 19, 1) -- below threshold
		Polestar.QoL.Marks.Set(16, "junk")
		Polestar.QoL.Kept = function(id) return id == 17 end
		Polestar.QoL.State().wearDeclined = { [18] = true }
		W.Scan()
		emit({ afterLogin = W.Offer() ~= nil })

		-- Manual review offers best upgrade first (+25% Boots, then +10% Helm).
		local added = W.Review()
		local first = W.Offer()
		W.Take()
		local second = W.Offer()
		W.Dismiss()
		emit({
			added = added,
			first = first and { id = first.id, slot = first.slot, pct = first.pct } or false,
			second = second and { id = second.id, slot = second.slot, pct = second.pct } or false,
			afterDismiss = W.Offer() ~= nil,
		})

		-- Automatic loot arrival still works normally afterward.
		q.addItem(0, 7, 20, 1)
		W.Scan()
		local loot = W.Offer()
		emit({ loot = loot and { id = loot.id, slot = loot.slot, pct = loot.pct } or false })
	`);
	assert.deepEqual(out[0], { afterLogin: false });
	assert.deepEqual(out[1], {
		added: 2,
		first: { id: 15, slot: 8, pct: 25 },
		second: { id: 14, slot: 1, pct: 10 },
		afterDismiss: false,
	});
	assert.deepEqual(out[2], { loot: { id: 20, slot: 5, pct: 40 } });
});

test('Review works when qol.wearOffer auto-prompts are disabled without turning auto-prompts on (#6851)', () => {
	const out = setupWear(`
		Polestar.Set("qol.wearOffer", false)
		q.addItem(0, 1, 14, 1)
		W.Scan()
		local before = W.Offer() ~= nil
		local added = W.Review()
		local manual = W.Offer()
		W.Decline()
		q.addItem(0, 2, 20, 1)
		W.Scan()
		emit({
			before = before,
			added = added,
			manualId = manual and manual.id or false,
			declinedSaved = Polestar.QoL.State().wearDeclined[14] == true,
			autoAfterOff = W.Offer() ~= nil,
		})
	`);
	assert.deepEqual(out[0], {
		before: false,
		added: 1,
		manualId: 14,
		declinedSaved: true,
		autoAfterOff: false,
	});
});

test('guide menu shows Review bag upgrades when gear scoring is active and prints notice when none found (#6851)', () => {
	const [out] = runAddon({
		stubs: ['stub_ui.lua'],
		addons: [{ name: 'Polestar', files: ['Core/Core.xml', 'Theme/Theme.xml', 'Gear/Gear.xml', 'QoL/QoL.xml', 'UI/UI.xml'] }],
		script: `
			uistub.install()
			stub.login()
			uistub.setGuide(uistub.elwynn, 3)
			local printed = {}
			Polestar.Notice = function(msg) printed[#printed + 1] = msg end
			local GF = Polestar.UI.GuideFrame
			local menuItems
			local origShowMenu = Polestar.Widgets.ShowMenu
			Polestar.Widgets.ShowMenu = function(btn, items, opts)
				menuItems = items
				return origShowMenu(btn, items, opts)
			end
			local function findReview(items)
				for _, it in ipairs(items or {}) do
					if it.text == "Review bag upgrades" then return it end
				end
			end
			-- Hidden when gear scoring is unavailable
			GF.OpenMenu(GF.menuButton)
			local withoutScoring = findReview(menuItems) ~= nil
			Polestar.Widgets.HideMenu()

			-- Shown when gear scoring is active; clicking with no upgrades notices cleanly
			Polestar.Gear.IsEnabled = function() return true end
			Polestar.Gear.CanScore = function() return true end
			GF.OpenMenu(GF.menuButton)
			local item = findReview(menuItems)
			Polestar.Widgets.HideMenu()
			if item then item.onClick() end
			emit({
				withoutScoring = withoutScoring,
				withScoring = item ~= nil,
				noticeCount = #printed,
				noticeText = printed[1] or false,
			})
		`,
	}).emitted;
	assert.equal(out.withoutScoring, false);
	assert.equal(out.withScoring, true);
	assert.equal(out.noticeCount, 1);
	assert.equal(out.noticeText, 'No wearable upgrades found in your bags.');
});
