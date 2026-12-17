# `InitModule` — test notes (written with DeepSeek)

**File under test:** `src/modules/InitModule.ts`
**Tests:** `src/modules/InitModule.test.ts`
**Run:** `npm test` / `npm run test:run`

## Test type

**Unit tests with a mock-heavy setup.** 15 collaborators are mocked via `vi.mock`, including `Engine`, `MainMenuScene`, `CampaignState`, `AudioState`, both `SceneModule` and `GameStateModule`, `AssetModule`, and the token constants. `container.resolve` is backed by a `Map<token, instance>` so any unexpected resolve fails fast.

**White-box.** Assertions target internal orderings (`initAudioState` → `runRenderLoop`; `stopRenderLoop` → `dispose` → `initGameScene` → `runRenderLoop`), internal state (`mainMenu.audioState`, `container.register` arguments), and the captured render-loop callback (via `Engine.runRenderLoop.mock.calls`). Internal helpers `runScene`, `updateSystems`, `createCampaignState`, `preloadCampaignAssets`, `createStartingScene`, `stopEngineRenderLoop` are not exported, so they are exercised end-to-end through `startGame`'s public surface.

**DOM-stubbed.** `environment: 'node'` has no `document`/`window`/`fetch`, so `vi.stubGlobal` is used to fake them locally and cleaned up with `vi.unstubAllGlobals()` in `afterEach`.

## Coverage summary

| Function                      | Branches exercised                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gotoMainMenu`                | happy path; `initAudioState` ordering; initAudio rejection; double-call stacking                                                                     |
| `closeMainMenu`               | dispose called                                                                                                                                       |
| `createNewEngine`             | canvas lookup; window resize listener; document fullscreen listener; both listener handlers invoke `engine.resize`; does not register with container |
| `startGame`                   | loading-before-fetch; campaign fetch URL + registration; manifest + preload + progress callback; full cleanup ordering; starting scene id            |
| render loop (via `startGame`) | normal delta; capped delta; NaN → 0; negative delta passthrough (bug); render called each tick; every system updated; unregistered system throws     |
| `registerFactories`           | every factory token instantiated + registered by name                                                                                                |
| `registerSystems`             | every system token instantiated with scene + registered by name                                                                                      |
| `registerStates`              | AudioState first, then tokens; `initGameplayState` called after                                                                                      |
| `registerComponentArrays`     | every component token registered by name                                                                                                             |
| `registerProcessorArrays`     | every processor token instantiated + registered                                                                                                      |
| `startFactories`              | start called with campaign id; `getCampaignState` re-read each iteration                                                                             |

**Not covered:** `createNewEngine`'s `getElementById` non-null assertion can't throw with a mocked document — documented as Q8 instead of tested. `updateSystems`'s `|| 0` NaN fallback is tested, but its `Math.min` upper clamp is verified only for large inputs (a `-Infinity` input is not tested but is implied by the negative-delta test).

## Quirks and bugs

### Q1 — `createNewEngine` does not register the engine with the container

**Severity: medium (silent failure).** `createNewEngine` calls `new Engine(canvas)` and returns it, but never `container.register(Engine, { useValue: newEngine })`. Every other function that needs the engine (`gotoMainMenu`, `runScene`, `stopEngineRenderLoop`) uses `container.resolve(Engine)`, so whichever bootstrap function calls `createNewEngine` **must remember** to register it. If someone later refactors the bootstrap to skip registration, `container.resolve(Engine)` returns `undefined` and the failure surfaces far from the cause.
**Fix:** register inside `createNewEngine`, or rename to `createAndRegisterEngine`.
**Pinned by:** _"does not register the engine with the container (caller responsibility)"_

### Q2 — `gotoMainMenu` can stack render loops

**Severity: medium.** No `stopRenderLoop()` before `runRenderLoop()`. Calling `gotoMainMenu` twice (e.g. after returning from a game) leaves two render loops running, doubling render cost and any side effects.
**Fix:** `container.resolve(Engine).stopRenderLoop()` at the top.
**Pinned by:** _"does not stop an existing render loop (bug: multiple calls stack loops)"_

### Q3 — `gotoMainMenu` has no failure path if `initAudioState` rejects

**Severity: medium.** `audioState = await initAudioState()` — if it rejects, the render loop never starts, so the user sees a blank / frozen main menu with no error indicator.
**Fix:** wrap in try/catch and either fall back to a silent audio state or show an error.
**Pinned by:** _"leaves the menu without audio and no render loop if initAudioState rejects"_

### Q4 — `startGame` disposes the main menu before the new scene is ready

**Severity: medium.** Order is `stopRenderLoop → closeMainMenu → createStartingScene → runScene`. If `initGameScene` rejects (or hangs), the user is left with no render loop, no menu, and no game scene — a frozen black screen.
**Fix:** initialize the starting scene _before_ disposing the menu, or add a fallback that returns to the menu on failure.
**Pinned by:** _"stops the render loop, disposes the menu, inits the starting scene, then starts the loop"_

### Q5 — `runScene` does not clamp negative delta times

**Severity: medium.** `Math.min(rawDeltaTime, MAX_DELTA_TIME_SECONDS)` has no lower bound. A negative `gameScene.deltaTime` (from a clock desync, replay, or test harness) flows through to every system's `update`, inverting animations, healing instead of damaging, etc.
**Fix:** `Math.max(Math.min(rawDeltaTime, MAX_DELTA_TIME_SECONDS), 0)`.
**Pinned by:** _"passes negative delta time through unchanged (bug: no lower clamp)"_

### Q6 — `updateSystems` has no null guard on `getGameSystemBySystemId`

**Severity: medium.** If a system token is in `SYSTEM_TOKENS` but not in the registry, `system.update()` throws with a cryptic `Cannot read properties of undefined`. One missing registration takes down the render loop silently (Babylon catches loop exceptions and continues, but rendering stalls).
**Fix:** `if (!system) continue;` — or throw a descriptive error at registration time.
**Pinned by:** _"throws if a system is not registered (no null guard)"_

### Q7 — `createNewEngine` leaks event listeners

**Severity: low (single-call assumed).** Adds a `resize` listener to `window` and a `fullscreenchange` listener to `document`, but there is no cleanup. If an engine is ever recreated (e.g. a "restart" button), the old listeners keep firing and call `engine.resize()` on a possibly-disposed engine.
**Fix:** return a cleanup function, or attach listeners inside a dedicated `EngineHolder` that disposes them alongside the engine.

### Q8 — `createNewEngine` non-null asserts `getElementById`

**Severity: low.** `document.getElementById("gameCanvas")!` — the `!` silences TS, but at runtime `new Engine(null)` throws with a Babylon-internal error. Anyone who renders the game before the canvas exists (SSR, slow DOM) gets a hard crash.
**Fix:** explicit null check with a descriptive error.
**Pinned by:** _cannot be tested with a mocked `document`; documented only._

### Q9 — `startFactories` re-reads `getCampaignState().campaignId` on every iteration

**Severity: low (perf / consistency).** Each factory's `start()` receives a freshly-read campaign id. If `getCampaignState()` is expensive or its return value can mutate mid-loop (it can — `createCampaignState` swaps the registered instance), different factories can start with different campaign ids.
**Fix:** hoist `const campaignId = getCampaignState().campaignId;` before the loop.
**Pinned by:** _"re-reads getCampaignState on every iteration (quirk)"_

### Q10 — `runScene` is `async` but does no async work

**Severity: cosmetic.** No `await` in the body; returns a resolved promise synchronously. `startGame` calls `runScene()` without `await`, which is correct but invites future readers to assume something is deferred. `startGame` itself awaits `preloadCampaignAssets` and `createStartingScene`, so the misleading `async` on `runScene` is the only wart.

### Q11 — `createCampaignState` has no error handling

**Severity: low (but visible to the user).** If `fetch` fails (network, 404) or `response.json()` fails (invalid JSON), the whole `startGame` rejects and `loadingScreen.show()` has already hidden any prior UI. The user sees a black screen. Same problem as Q4 but at a different failure point.
**Fix:** catch, hide the loading screen, show an error state, and return to the menu.
**Pinned by:** _not directly — but the *"shows the loading screen before fetching the campaign"* test would need updating if error handling is added._

## Test hygiene notes

- `vi.resetAllMocks()` in the outer `beforeEach` wipes constructor call records, so `vi.mocked(Engine).toHaveBeenCalledWith(...)` in `createNewEngine` tests is safe only after `createNewEngine()` is invoked inside the same test. Each `createNewEngine` test calls it once for clarity.
- `resolveMap` is a `Map`, not an object, because classes are used as keys — an object would collapse `Engine` and `MainMenuScene` to `"[object Object]"`.
- The `Engine` mock uses `vi.fn().mockImplementation(function (this) { ... })` rather than a `class`, because tests need both `new Engine(...)` (in `createNewEngine`) **and** `vi.mocked(Engine)` (for call assertions), and a plain `class` isn't a mock function.
- `MainMenuScene` is mocked as a constructor function (same reasoning) and instantiated fresh in `beforeEach` so `dispose`/`render` spies are per-test.
- The render-loop tests use `startGame()` as the entry point since `runScene` is not exported; the callback is captured from `mockEngine.runRenderLoop.mock.calls[0][0]` and invoked synchronously. This exercises the real `updateSystems` closure, the real `Math.min` / `|| 0` logic, and the real `gameScene.render()` / `userInterfaceScene.render()` calls.
- `vi.unstubAllGlobals()` in `afterEach` removes `fetch`; `document`/`window` are stubbed inside `describe('createNewEngine')` and removed by the same `afterEach` because `vi.unstubAllGlobals` is global.
- Tests live under `src/`, so `npm run build` (`tsc && vite build`) will type-check them. They use no `node:` globals, so they pass today; moving them to `tests/` avoids coupling (see prior notes on `AudioModule` and `CombatModule`).
