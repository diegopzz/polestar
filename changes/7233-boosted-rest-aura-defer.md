## Fixed

- Boosted Rest no longer reads the player's aura on the same UNIT_AURA stack as the client's PrivateAurasUI parser, avoiding AuraUtil taint errors (#7233).