# White-Box Testing

`CharacterModule.test.ts` covers:

**Statement testing**: Each exported function (`loadStartingPlayerParty`, `resetPlayerActorState`, `disposeEnemyEntities`, `setSelectedCharacter`) was executed so every statement ran at least once.

**Branch testing**: Covered both sides of every decision — invalid vs. valid entity in `setSelectedCharacter`, `isCombatMode` true vs. undefined, and selected vs. unselected GUI flags.

**Loop testing**: Exercised loops with zero iterations (empty party/enemy lists) and multiple iterations (two party members, two enemies), plus the GUI forEach over a sparse array indexed by entity ID.

**Automated test cases**: Eight Vitest tests across four describe blocks, using `vi.mock` for `bitecs`, `ComponentModule`, `FactoryModule`, `GameStateModule`, and `ControlModule` to isolate the unit.

**Test results**: All 8 tests pass. Three initial failures were test-code issues (wrong argument count, unpopulated GUI array, inverted assertions), not source defects.

**Coverage**: The suite targets 100% statement and branch coverage of the file; the one unexported helper (`loadPlayerCharacter`) is covered indirectly through `loadStartingPlayerParty`.

