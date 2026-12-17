# `AudioModule` — test notes (written with DeepSeek)

**File under test:** `src/modules/AudioModule.ts`
**Tests:** `src/modules/AudioModule.test.ts`
**Run:** `npm test` / `npm run test:run`

Unit tests with `@babylonjs/core` and `./GameStateModule` fully mocked. White-box: assertions target internal ordering (`unlockAsync` → `play`) and internal state (`sfxMap`, `musicMap`, `currentMusic`). Runtime is `environment: 'node'`; no real WebAudio is exercised.

## Coverage summary

| Concern                                 | `playSFX`                | `playMusic`              |
| --------------------------------------- | ------------------------ | ------------------------ |
| cache hit (no re-create)                | ✅                       | ✅                       |
| cache miss (create + store)             | ✅                       | ✅                       |
| `audioState` missing                    | ✅                       | n/a                      |
| prior `currentMusic` stopped            | n/a                      | ✅                       |
| no prior `currentMusic`                 | n/a                      | ✅                       |
| loader rejects                          | ✅ propagates            | ✅ propagates            |
| `unlockAsync` rejects                   | ✅ propagates, no `play` | ✅ swallowed, no `play`  |
| `unlock` → `play` ordering              | ✅                       | ✅ (via microtask flush) |
| failure leaves internal state unchanged | ✅ / ⚠️ (see Q5)         | ✅ / ⚠️ (see Q3)         |
| concurrency (same id, parallel)         | ⚠️ documented bug        | not tested               |

**Branch coverage:** every conditional and both sides of every `&&` short-circuit are exercised. **Path coverage:** not exhaustive (no cross-product of failure modes). **Statement coverage:** effectively total.

### Known weak spot

Deleting the `if (!audioState.sfxMap.has(sfxId))` guard would **not** fail any current test — the cache-hit test only proves the map still returns the cached sound, which is equally true after a redundant `.set()`. Add a `Map.prototype.set` spy assertion to make that guard load-bearing.

## Quirks and bugs

Ordered by how much they matter. Each notes the test that pins the behavior — if the quirk is fixed, that test is the one to update or remove.

### Q1 — `getCampaignState()` is called and discarded (dead call) [**RESOLVED BY SOURCE CHANGE**]

**Function:** `playMusic` · **Severity:** low (wasted work / hidden side effects)
`const campaignState = getCampaignState();` is never read. If that function is expensive or has side effects, it's a cost paid for nothing.
**Pinned by:** _"calls getCampaignState even though the result is never used (dead call)"_ — delete this test if the line is removed.

### Q2 — Concurrent `playSFX` for one id creates two sounds and plays both

**Function:** `playSFX` · **Severity:** medium
Both calls miss the cache, both await `CreateSoundAsync`, only the first result is stored. The losing sound is orphaned but still `play()`ed — audible double-trigger.
**Fix:** cache the _promise_, not the resolved sound (`Map<string, Promise<Sound>>`), or re-check the map after the `await` before playing.
**Pinned by:** _"documents the concurrent-call race…"_

### Q3 — `currentMusic` is set before `unlockAsync` resolves

**Function:** `playMusic` · **Severity:** low–medium
`audioState.currentMusic = music` happens before the unlock chain. If unlock rejects, state claims a track is current that never played. Next call will `stop()` a track that was never started (harmless) but the state lies in the meantime.
**Fix:** assign inside the `.then()`.
**Pinned by:** _"swallows unlockAsync rejection: no play, but currentMusic is still swapped"_

### Q4 — Trailing slash in `baseUrl` produces a double slash [**RESOLVED BY SOURCE CHANGE**]

**Function:** `playSFX` · **Severity:** low (cosmetic; may 404 on strict servers)
`${baseUrl}/${sfxId}` with `baseUrl = "assets/sfx/"` → `"assets/sfx//laser"`.
**Fix:** `baseUrl.replace(/\/$/, '')`.
**Pinned by:** _"documents the double-slash when baseUrl ends with '/'"_

### Q5 — SFX is cached before the engine unlocks

**Function:** `playSFX` · **Severity:** low (self-heals on retry)
A rejected `unlockAsync` throws _after_ `sfxMap.set(...)`, so the sound is cached but never played. The next call hits the cache and plays without re-caching. Arguably fine; worth knowing.
**Pinned by:** _"propagates unlockAsync rejection, skips play, but keeps the cached sound"_

### Q6 — Inconsistent error contract between the two functions

**Severity:** low (design), but surprising
`playSFX` lets `unlockAsync` rejections propagate to the caller. `playMusic` swallows them with `.catch(() => {})` and logs nothing. Same underlying failure, two opposite contracts, zero observability on the music side.
**Suggestion:** pick one; if swallowing is intentional for music, at least `console.warn` or route through a logger.
**Pinned by:** the two rejection tests together.

### RESOLVED BY SOURCE CHANGE NOTES

Resolved (source changes since original authoring): Q1 (dead getCampaignState call) and Q4 (double-slash URL) no longer apply — playMusic no longer reads campaign state, and playSFX lost its baseUrl parameter in favor of a hardcoded ./audio/sfx/ prefix.

## Test hygiene notes

- `flush()` (`setTimeout(…, 0)`) is a deliberate artifact of the fire-and-forget `void …then()` in `playMusic`. `vi.waitFor` would be less timing-dependent.
- Several `as any` casts around the mock return values — a typed `AudioState` fake would remove them if the interface is exported.
- Characterization tests (Q2, Q4, Q6) are labeled "documents the…" in their names on purpose. They encode _current_ behavior, not desired behavior.
- These tests live under `src/`, so the project's `npm run build` (`tsc && vite build`) type-checks them. They use no `node:` globals today, but adding one will break the build; moving tests to `tests/` avoids that.
