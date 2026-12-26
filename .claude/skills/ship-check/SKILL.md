---
name: ship-check
description: Senior-developer review and test gate for babi-game. Use before every commit that will be pushed, before merging to main, at the end of a milestone, and whenever the user asks to review, ship, push, merge or optimise.
---

# Ship check

Pushing to `main` publishes the game at once. Nothing is pushed until every step below has passed **on the exact code being pushed**. If something is edited afterwards, run the affected steps again.

## 1. Review the diff as a senior developer
Read `git diff main...HEAD` in full, then run the `code-review` skill (medium). Fix what is real; write down in `docs/REVIEW.md` what was found and how it was settled. Look for:
- **Player's view:** what happens on the second visit, with an old save, offline, after switching apps, mid-stroke, on failure? Every failure needs a message the player can see.
- **Scope:** decoration only. No customers, serving or shop management.
- **Frozen data:** rooms generated from ids must not change (fingerprint tests). New save fields are optional or come with a migration.
- **Layers:** `src/core` imports no three.js, DOM or UI.
- **Resources:** every texture, geometry, material, audio node and timer has an owner that releases it. A second view of a room borrows textures.
- **Honest tests:** a new test must fail without the fix. Do not loosen an assertion without knowing why it failed.

## 2. Performance: measure, do not guess
Compare before and after with a 4x slowed CPU (`Emulation.setCPUThrottlingRate`), and profile before changing anything.
- No work at first touch or first use that blocks a frame for over about 100 ms: shaders are built ahead (`Stage.prepare`), files are fetched and decoded asynchronously.
- The game stops drawing when nothing moves; every effect must die out.
- No `getImageData`, `toDataURL` or shader logs on the way to the first frame unless measured cheap.
- When optimising drawing code, prove the pixels are unchanged.
- Budgets: JS 300 KB gzip, total 15 MB, 150 draw calls, 200k triangles.

## 3. Sound
- Music is composed in `src/core/melody.ts`, never random notes. Long notes belong to their chord; tests forbid clashes.
- Render offline and check peak below 0.9 and an even level. Say plainly that nobody has listened yet: the user judges by ear.
- Only CC0 or original material, listed in `docs/ASSETS.md`.

## 4. Tests: all green, in this order
Unit tests and e2e overload the laptop when run together, so run them one after the other.
1. `npm run lint` and `npx tsc --noEmit`
2. `npm test`
3. `E2E_CHANNEL=chrome npx playwright test --workers=4` (builds first; Git Bash syntax)
4. Look at screenshots of anything visual that changed, on an iPad (1180x820) and on phones both ways up (393x720, 844x390). A new button or panel must pass `tests/e2e/phone.spec.ts`.

A failure is explained before it is rerun. Run the whole suite once more after the last fix.

## 5. Push
1. Commit on a branch, merge into `main` with `--no-ff`. Push only when the user has asked for it.
2. Wait for GitHub's Pages **and** CI runs, open the live site, and report failures even if the site works. CI errors can be read without signing in through the check-run annotations API.
3. Report in Vietnamese: what changed, what was measured, what could not be checked (real iPad, sound).
