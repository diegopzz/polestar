# City of Dalaran pick-up: co-accept attunement quests at one NPC (#7307)

**Issue:** [#7307](https://github.com/Polestar-Guides/polestar/issues/7307)

The Horde sewer-key chain takes Prison Break In (544) and Key to the City (93680) from Magus Wordeen Voidglare in Tarren Mill. In-game you can accept both on the same visit. The pick-up guide folded attunement steps in as whole quest rows, so each accept looked like a separate early step and the route could send you to Tarren Mill once per quest before the Grimy Key run.

**Change:** When key steps are folded into the pick-up guide, peel leading `accept` goals off each row so the existing same-stop merge can put every accept at one NPC on one step, then leave objectives and turn-ins on the following steps.

**Checks:** With the built Codex, `node --test tests/dungeon-pickup-stops.test.js` (Horde City of Dalaran no longer splits consecutive accepts at Magus Wordeen when the previous step ends at his spot).