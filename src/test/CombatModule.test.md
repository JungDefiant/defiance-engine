# `CombatModule` — test notes (written with DeepSeek)

**File under test:** `src/modules/CombatModule.ts`
**Tests:** `src/modules/CombatModule.test.ts`
**Run:** `npm test` / `npm run test:run`

## Test type

**Unit tests, fully mocked.** All 15 collaborators (`@babylonjs/core`, `tsyringe`, `bitecs`, `GameStateModule`, `EffectModule`, `RenderModule`, `CharacterModule`, `ComponentModule`, `SceneModule`, `ControlModule`, `EventModule`, `ActorBehaviorModule`, `UserInterfaceModule`, `FactoryModule`, `ComponentRegistry`) are replaced with `vi.mock` factories. Runtime is `environment: 'node'`.

**White-box.** Tests assert on internal ordering (the `await setCombatGameMode()` gate at the top of `startCombat`), internal state (`actor.attributes.recoveryTimer.*`, `actor.queuedCostAttributeName`, `actor.queuedAction`, `gameplayState.combatState`), and internal call counts (`registry.getComponentByEntityId` called twice in `queuePlayerAction`).

## Coverage summary

| Function                               | Branches exercised                                                                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `startCombat`                          | setCombatGameMode awaits before combatState; Math.random seeding; empty entity list; pause → `setTacticalPause(true)`                                                   |
| `endCombat`                            | full cleanup; actionManager null; pause flags cleared                                                                                                                   |
| `combatActionManager`                  | actionManager present / already null                                                                                                                                    |
| `setTacticalPause`                     | pause / resume; idempotent re-pause                                                                                                                                     |
| `getTargetBasedOnCondition`            | random / lowestLife / fallback -1                                                                                                                                       |
| `getValidatedPlayerAction`             | Inactive / Gameover / missing actor / missing ability / wrong trigger / cost 0 / missing cost attr / insufficient / sufficient / side-effect mutation                   |
| `getCostAttributeName`                 | all 4 charges mappings + passthrough + empty + undefined                                                                                                                |
| `queuePlayerAction`                    | missing actor / validation fails / queues / double fetch                                                                                                                |
| `queueNPCAction`                       | missing actor / zero cost / insufficient / sufficient / no combatState check                                                                                            |
| `createNewAbilityContext`              | full mapping / defaults / recovery=0 preserved                                                                                                                          |
| `applyActionEffects`                   | missing source / missing target / defeated target / no attack / attack+ranged / attack+melee / attack-only / ranged-only / melee-only / defeated source / context shape |
| `startActionRecovery`                  | not Active / undefined recovery / 0 recovery / haste subtraction / haste > recovery clamp / currentValue reset                                                          |
| `defeatActor`                          | player defeated alone / all players down / last enemy down / other enemy alive / player removal not called                                                              |
| `getRandomTarget`                      | self / ally (bug)                                                                                                                                                       |
| `getLowestLifeTarget`                  | self / ally (bug)                                                                                                                                                       |
| `getTargetEntityIdsByActionTargetType` | self / ally / enemy / unknown                                                                                                                                           |

**Untestable branches without a fix:** the `else` branches in the `case AbilityTarget.ally` and `case AbilityTarget.enemy` blocks (returning `playerEntityIds` / `enemyEntityIds`) are dead code — see Q1.

**Not covered:** `Math.random` distribution bias in `startCombat` (would require statistical tests); `getEnemyFactory`, `Vector3`, `BASE_SPAWN_POSITION`, `COMBAT_ENEMY_SPAWN_Z_OFFSET`, `SPAWN_OFFSET` are imported but never used (see Q8).

## Quirks and bugs

### Q1 — **Ally / enemy targeting is completely broken** (`getTargetEntityIdsByActionTargetType`)

**Severity: critical.** Inside `case AbilityTarget.ally:`, the guard `if (abilityTarget === AbilityTarget.ally)` is trivially true — TypeScript narrows `abilityTarget` to that exact literal in the case block, so the check can never be false. The function **always returns `[]`** for ally and enemy targets; the `else` branch that would return `playerEntityIds` / `enemyEntityIds` is dead code. Consequences: `getRandomTarget` returns `undefined` for any non-self ability, `getLowestLifeTarget` returns `-1`. Only `self`-targeted abilities work.

**Fix:** delete the redundant inner `if`, use the player/enemy list directly. Also add `break` after each case to avoid unintentional fall-through.
**Pinned by:** _"returns [] for ally-target…"_ and _"returns [] for enemy-target…"_

### Q2 — `getRandomTarget` doesn't handle an empty target list

**Severity: high (masked by Q1).** `RandomRange(0, list.length - 1)` with `length === 0` gives `RandomRange(0, -1)`; `list[Math.round(...)]` is `undefined`. Returns `undefined` typed as `EntityId`. Once Q1 is fixed, this can still happen if combat has no valid targets.
**Fix:** early-return `-1` when the list is empty.
**Pinned by:** _"returns undefined for ally-target…"_

### Q3 — `getValidatedPlayerAction` mutates actor state despite the name

**Severity: medium (design).** A `get*` function setting `actor.queuedCostAttributeName` is a surprising side effect. If the caller later decides _not_ to queue (e.g. because another check failed), the cost attribute is left set for the next attempt.
**Fix:** return `{ ability, costAttributeName }` from the validator and let `queuePlayerAction` do the mutation.
**Pinned by:** _"mutates queuedCostAttributeName even before the caller decides to queue…"_

### Q4 — `queueNPCAction` does not check `combatState`

**Severity: medium.** `getValidatedPlayerAction` refuses to act when `combatState` is `Inactive` or `Gameover`; `queueNPCAction` has no such check. NPCs can queue actions during game-over.
**Fix:** share the combat-state guard between both entry points.
**Pinned by:** _"does not check combatState (asymmetric with queuePlayerAction)"_

### Q5 — `startActionRecovery` treats `recovery = 0` as "unspecified" (`||` bug)

**Severity: medium.** `(actionData.recovery || MINIMUM_RECOVERY) - haste` collapses `recovery: 0` (instant action) to `MINIMUM_RECOVERY`. Use `??` instead.
**Pinned by:** _"uses MINIMUM_RECOVERY when recovery is 0 (falsy || bug)"_

### Q6 — `createNewAbilityContext` and `startActionRecovery` disagree on `recovery: 0`

**Severity: low.** `createNewAbilityContext` uses `recovery || 0` (keeps 0 as 0); `startActionRecovery` uses `recovery || MINIMUM_RECOVERY` (treats 0 as 10). The context records a recovery that the code won't actually apply.
**Pinned by:** _"keeps recovery=0 as 0 (does NOT apply MINIMUM_RECOVERY here)"_

### Q7 — `defeatActor` never calls `removeEntity` on defeated players

**Severity: low (probably intentional).** Enemies are `removeEntity`d from the bitecs world on death; players are not. Players presumably remain for a death animation or respawn. But `playerEntityIds` is also never pruned, so the "all players defeated" loop re-scans defeated players every time.
**Pinned by:** _"does not call removeEntity for a defeated player…"_

### Q8 — Dead imports

**Severity: cosmetic.** `Vector3`, `BASE_SPAWN_POSITION`, `COMBAT_ENEMY_SPAWN_Z_OFFSET`, `SPAWN_OFFSET` from constants, and `getEnemyFactory` are imported but never used. Also, `getCampaignState`-style dead calls aside, `queuePlayerAction` fetches `actorState` twice (once itself, once inside `getValidatedPlayerAction`).
**Pinned by:** _"fetches the actor twice (redundant lookup)"_

### Q9 — `applyActionEffects` doesn't check `sourceActorState.isDefeated`

**Severity: low–medium.** Targets are rejected when defeated, but sources can still fire abilities. Whether this is a bug depends on turn order; if `defeatActor` runs between queue and execution, a dead actor can still hit.
**Fix:** mirror the target check on the source, or document why sources are allowed to act.
**Pinned by:** _"does not check source.isDefeated (defeated actors can still act)"_

### Q10 — Inconsistent registry access

**Severity: low.** `getValidatedPlayerAction` / `queuePlayerAction` / `queueNPCAction` call `getComponentRegistry()`; `defeatActor` / `getLowestLifeTarget` call `container.resolve(ComponentRegistry)` directly. Same underlying instance? Fine today, but tests must mock both paths, and swapping the registry implementation becomes a two-site change.

### Q11 — `startCombat` recovery randomization is biased toward low values

**Severity: cosmetic.** `Math.round(Math.random() * START_RECOVERY_RANGE)` reaches `START_RECOVERY_RANGE` only when `random === 1.0` (impossible for `Math.random`), so the max is ~half as likely as other values. Also `Math.random` is not injected, so the seeding can't be made deterministic in production.
**Fix:** `Math.floor(Math.random() * (START_RECOVERY_RANGE + 1))`.

## Test hygiene notes

- `vi.resetAllMocks()` in the global `beforeEach` gives each test a clean slate; per-test overrides then set up specific collaborators. `setCombatGameMode` is re-stubbed to `mockResolvedValue(undefined)` after the reset so `await` still works.
- `makeRegistry()` mutates both `getComponentRegistry` and `container.resolve` to return the same mock `ComponentRegistry`. This is required because the module reaches the registry two different ways (Q10).
- `Math.random` is spied on and restored inline in the `startCombat` test rather than globally, to keep the restoration explicit.
- These tests live under `src/`, so `npm run build` (`tsc && vite build`) will type-check them against the project's `tsconfig.json`. They don't use any `node:` globals, so they pass today; moving them to `tests/` (and updating `include` in `vitest.config.js`) avoids the coupling going forward.
- `getTargetEntityIdsByActionTargetType`'s "ally" and "enemy" `else` branches are structurally unreachable, so they will show as uncovered in coverage reports until Q1 is fixed. That's the correct signal, not a test gap.
