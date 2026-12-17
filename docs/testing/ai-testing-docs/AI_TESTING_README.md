# AI-Assisted Testing

LLM used: DeepSeek
note that I had permission from the code owner to share the code artifacts in these prompts

## Explanation:
The assignment models AI use as a single prompt with front-loaded context. My actual workflow was iterative: I supplied project files across several turns, ran the generated tests, and fed failures back for diagnosis. Below, each "use" lists the opening prompt verbatim, followed by the follow-up turns that shaped the result. "Context provided" lists every artifact supplied across the thread, not just the first message.

## Use 1 — Test-environment audit (static config review)

1. **Complete prompt (opening)**: 
"Can you help me make sure I've got vitest set up right in my friends' project? I am trying to add a thin layer on the top, not make changes to his repo. I am only trying to help out with testing. I'll share the config files:
I Was able to run my test scripts and have a smoke test pass, so I am just trying to go over everything and make sure I put it right"

2. **Testing activity**: Configuration validation and environment-risk assessment before authoring tests — checking that the runner, TypeScript settings, module resolution, and dependency injection setup would actually work, and identifying latent failure modes (e.g., `emitDecoratorMetadata` unsupported by `esbuild` → `tsyringe` injection would silently break).

3. **Context provided**: Five config files in full; project constraints stated in prose (friend's repo, no modifications, tests-only contribution); existing smoke test already passing.

4. **How used**: As a pre-flight checklist. Flagged risks were carried forward as constraints on later test authoring — e.g., tests explicitly import `describe/it/expect` rather than relying on globals, so the friend's tsconfig never needs editing.

5. **Accepted / revised / rejected**:

**Accepted**: the emitDecoratorMetadata/esbuild warning, the "tests under src/ get type-checked by tsc during npm run build" observation.

**Deferred (not rejected)**: the SWC swap — unnecessary while no tested module uses decorated classes.

**Rejected**: any recommendation touching the friend's tsconfig.json, adding vitest/globals, or moving tests out of src/. The "thin layer" constraint overrode the technically cleaner advice.

## Use 2 — Unit-test authoring with defect discovery

1. **Complete prompt (opening)**: 
"Can you help me write tests for this file `src/modules/AudioModule.ts`? Here it is:"
(pasted `defiance-engine/src/modules/AudioModule.ts`)

Followed up this prompt with: "Thanks! Can you explain what kinds of testing we did here, any branch tests? What kinds of white box tests did we do? Also, can you make me a markdown document adding your coverage summary and the quirks you mentioned?"

I saved these summaries, colocating the original file testd with its test file and summary.

"Thanks, this looks comprehensive. I was wondering if you could also make a vitest file for the CombatModule.ts? I also liked the markdown doc you made for our last test file, which included a coverage summary, test types, quirks and bugs, etc. Can you make me a similar document for the test file we make on CombatModule.ts? Here's that module:"
(pasted `defiance-engine/src/modules/CombatModule.ts`)

(skipped a prompt about some bugs here, see Use 3)

"Can we do a third test file + md explainer file for InitModule.ts:"
(pasted `defiance-engine/src/modules/InitModule.ts`)

2. **Testing activity**: Test design and authoring — mock strategy, branch/path coverage planning, table-driven cases, and characterization tests for suspected bugs (concurrent playSFX race, dead getCampaignState call, ally/enemy targeting returning [], unclamped negative delta time). Coverage summaries and defect docs produced alongside.

3. **Context provided**: Full module source each turn; prior turns' conventions (explicit imports, environment: 'node', vi.mock at module level); the repo constraints from Use 1; later, actual terminal output.

4. **How used**: Files copied into src/modules/, run, then revised based on execution results (see Use 3). Coverage tables used to justify which branches needed cases; quirk docs used as a defect list to raise with the repo owner.

5. **Accepted / revised / rejected**:

**Accepted**: mock strategy, table-driven branch cases, the characterization-test pattern (naming them "documents the…" so they're clearly pinning current behavior, not endorsing it).

**Revised**: two test files were wrong on first run (see Use 3); the "test hygiene" notes were updated after the failures.

**Rejected**: suggestions requiring repo changes (moving tests to tests/, vitest/globals, SWC). Also rejected framing the SUT as buggy in Use 3 — the failing assertions were test bugs, not product bugs.
        
## Use 3 — Failure diagnosis from execution output

1. **Complete prompt (opening)**: 
"Thanks! Looks like a couple of the tests are not passing. Here are the error messages, what do you think?"
(pasted content of `terminal_output1.txt`)

also, 
"Great work, thank you. Looks like some of the tests are failing, can you help me identify why? Here's the terminal output:"
(pasted content of `terminal_output2.txt`)

2. **Testing activity**: Debugging a failing suite — distinguishing test-harness defects from product defects, and producing minimal fixes.

3. **Context provided**: Terminal output with stack traces and line numbers; the test files from the prior turn; the SUT source from earlier in the thread.

4. **How used**: Root-caused both failure classes. 
CombatModule: the test reached through controlState.actionManager after the SUT intentionally nulled it - snapshot the leaf spy before the call. 
InitModule: vi.resetAllMocks() wipes mockImplementation, so new Engine() / new MainMenuScene() returned {} - clearAllMocks() or re-apply implementations. Fixes applied and re-run to green.

5. **Accepted / revised / rejected**:

**Accepted**: both root-cause diagnoses; the clearAllMocks fix; the "constructor mocks + resetAllMocks don't mix" hygiene note.

**Revised**: revised original test code from AI output that was caught in test run

**Rejected**: the implicit hypothesis that production code needed changing. No SUT edits were made; the SUT was correct in both cases.