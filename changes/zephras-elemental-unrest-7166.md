# Alliance Zephras Isle: Elemental Unrest after class tower hand-ins (#7166)

**Issue:** [#7166](https://github.com/Polestar-Guides/polestar/issues/7166)

A German Skyborne rogue at Rorian saw the arrow on *Unruhige Elemente* (92464) while the rogue class quest (92483) was still in the log waiting for its tower hand-in to Akeri. Rorian did not offer the quest until after that hand-in (maintainer follow-up on Discord).

**Change:** On Alliance `01-zephras-isle`, accept 92464 moves to after the watchtower class turn-ins on the same step, so the guide does not ask for it while a class note quest is still open.

**Checks:** `node --test --test-name-pattern "#7166" tests/guides-reported-forever-zones.test.js`. Maintainer: `forge guide compile` and i18n sync when guides ship.