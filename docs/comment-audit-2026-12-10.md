# Comment audit, 2026-12-10

Branch `chore/comment-bloat-pruner-skill` (from `feature/clothesline` at `5e52551`). Report only: **no code or comments were changed.**

## Summary

Files scanned: 416 | Bloat: 359 | Debt: 45 (fix 3 / correct 13 / flag 29) | Kept: 1787 (comment blocks not listed as bloat, debt included)

Things worth reading first:

- **CI would fail on this branch.** `PixiHub.test.tsx` cannot load without Supabase env vars (details under Verification).
- **MediaPipe version mismatch** (row 1): the lockfile installs 0.10.34, the WASM URLs load 0.10.32.
- **A comment says profile photos survive an image purge. They don't** (rows 2 and 3).

## Debt & Lazy-Shortcut Comments

| # | Location | Comment | Problem | Remediation |
|---|---|---|---|---|
| 1 | `src/core/cv/mediapipe-loader.ts:81,126,169,217,268` | "Current package version: 0.10.32" | `package-lock.json` resolves 0.10.34, so the JS bundle and the CDN WASM (also in `cursor/handLandmarkerLoader.ts`) differ | fix: pin the package and the six URLs to one version |
| 2 | `profile-editor/services/profileService.ts:491` | "Leaves the user account and profile photo (gesture_image table) intact" | `delete-user-images` deletes every `gesture_image` row for the user, and profile photos live there | correct |
| 3 | `supabase/functions/delete-user-images/index.ts:5,17` | "profile photo (image table) remain intact" | Migration 019 merged `image` into `gesture_image`, which this function wipes | correct |
| 4 | `supabase/functions/delete-user-account/index.ts:8,304` | "cascades to ... public.image" | Table dropped by migration 019 | correct |
| 5 | `core/supabase/userRegistrationAuth.ts:489` | "Legacy fields remain null: chin_point, ..." | Migration 019 dropped those columns | correct |
| 6 | `supabase/functions/mint-kiosk-session/index.ts:50` | "validated by Supabase if verify_jwt = true" | The file header says to deploy with `--no-verify-jwt` | correct |
| 7 | `supabase/functions/mint-kiosk-session/index.ts:257` | "8. Return kiosk tokens to client" | It is step 10 | correct |
| 8 | `mint-kiosk-session/index.ts:18,193`, `core/supabase/kioskAuth.ts:51` | "brief race condition window (~100-400ms)" | Shared kiosk user's `app_metadata` can be overwritten by a concurrent mint. Auth and concurrency | flag |
| 9 | `hub/services/hubService.ts:114` and `hubService.test.ts:91` | "keep first image found" / "KNOWN BUG" | The check runs before an `await`, so the last image wins. Concurrency | flag |
| 10 | `games/hooks/usePoseDetection.ts:29,81` | "~13 FPS" and "~15 FPS" | Contradict each other; 75 ms is about 13 | correct line 81 |
| 11 | `games/hooks/usePixiApp.ts:64` | "FlapFlap uses MediaPipe for all input" | The hook also serves Gumball Slice | correct |
| 12 | `discovery/hooks/useProfileTimer.ts:10` | "Duration in milliseconds (default: 5000)" | Default is 3000 | correct |
| 13 | `discovery/components/DiscoveryView.tsx:113-114,178` | "Removed imageData from dependencies", "hasPopgedImageRef" | Edit history around a real reason; misspelled ref name | correct |
| 14 | `shared/utils/accessoryLayout.ts:85` | "Usage in PixiHub: ..." | `PixiHub` does not use these constants | correct |
| 15 | `clothesline/types.ts:11,19` | "or the garment id (local store)", "or object URL" | The local backend was removed in `5e52551` | correct |
| 16 | `clothesline/components/HungUp.tsx:3` | "when the Supabase backend is on" | There is no other backend now | correct |
| 17 | `src/vite-env.d.ts:5` | "TODO: Define types for all VITE_* environment variables" | Types are defined, though the Supabase ones are missing | fix: add the missing keys, drop the TODO |
| 18 | `shared/hooks/useDebounce.ts:5`, `useInterval.ts:5`, `useKeyboardShortcut.ts:5`, `useSessionStorage.ts:5` | "TODO: Implement ..." | All four are implemented, and none has a consumer | flag: delete as dead exports, or keep and correct |
| 19 | `shared/components/Button.tsx:13,27`, `Modal.tsx:12,20`, `ConfirmDialog.tsx:15`, `ErrorMessage.tsx:10,16`, `LoadingSpinner.tsx:9,21,30`, `CharacterCounter.tsx:10` | "TODO: Implement ..." | Unstyled placeholders with no screen using them; the spinner never spins | flag: likely delete |
| 20 | `discovery/components/CooldownIndicator.tsx:10,20`, `MatchOverlay.tsx:5,10,17`, `NextButton.tsx:10,15` | "TODO: Implement ..." | Placeholder UI, exported but never rendered | flag: likely delete |
| 21 | `core/cv/cameraManager.ts:3,11,14,19,27,30` | "TODO: Implement ..." | `initialize()` is empty; nothing calls the class (`SharedCameraProvider` does the job) | flag: likely delete |
| 22 | `discovery/hooks/useCamera.tsx:17,35-40` | "now shares a single stream" vs "Direct getUserMedia call for now" | The docstring is false: it opens its own stream. Three components use it. Cross-module | flag (the docstring needs correcting either way) |
| 23 | `discovery/components/CameraView.tsx:29,48,67,104` | "TODO: Initialize MediaPipe" with commented-out code | Dead scaffolding; detection now lives in `useGestureRecognition` | flag |
| 24 | `discovery/services/discoveryService.ts:18,21` | "TODO: Implement gesture matching" | Stub returns null; public service API | flag |
| 25 | `core/state-machine/appStateMachine.ts:3,25,37,42,45`, `stateContext.tsx:17,23,36` | "TODO: Implement transition validation" | `canTransition` always returns true and `transitionTo` never calls it. Cross-module design | flag |
| 26 | `core/monitoring/errorBoundary.tsx:16,29,38` | "TODO: crash recovery UI / log to monitoring" | The kiosk boundary (`AppContainer.tsx`) still uses the bare default; no logging service | flag |
| 27 | `core/cv/mediapipe-config.ts:3,18` | "TODO: Configure ..." | Unfinished config; `faceMeshConfig` has no consumer | flag |
| 28 | `core/{cv,monitoring,state-machine}/index.ts:2`, `discovery/index.ts:2`, `shared/{components,hooks,utils}/index.ts:2` | "TODO: Export all ..." | Boilerplate on barrels; whether each is complete is a public API call | flag |
| 29 | `shared/utils/constants.ts:3,23` | "TODO: Define application constants" | Hardcoded values nothing imports, duplicating the `VITE_` settings | flag |
| 30 | `shared/utils/gestureConstants.ts:3,43` | "TODO: pose keypoint indices / thresholds" | Indices exist; thresholds do not | flag |
| 31 | `core/supabase/client.ts:28` | "TODO: Consider adding additional configuration" | Session storage choice is a security decision | flag |
| 32 | `core/supabase/userRegistrationAuth.ts:103` | "For MVP, we're not requiring email confirmation" | Auth shortcut | flag |
| 33 | `kiosk/components/RegistrationQRDisplay.tsx:46` | "For dev: Click to navigate to registration URL" | Dev affordance ships to the kiosk | flag |
| 34 | `registration/services/registrationService.ts:188` | "Step 1: Sign up ..." inside `completeRegistration` | No caller; `useRegistration` runs its own flow | flag: likely delete with `uploadPhotoAndCreateRecord` |
| 35 | `hub/components/ProfileCard.tsx:3` | "Displays a user card ... in the Hub Network" | Component has no consumer since the Pixi hub | flag: likely delete |
| 36 | `admin/hooks/useAdminLogin.ts:3-4` | "Optional hook ... Login logic is currently in AdminLoginPage" | Unused | flag: likely delete |
| 37 | `discovery/config/chamberConfig.ts:28` | "Currently not used, but reserved for future URL refresh" | Dead constant | flag |
| 38 | `discovery/types/chamber.ts:28` with `useImageChambers.ts:338` | "isRefilling tracked via ref, not state" | The state field `isRefilling` is only ever set to false | flag: remove the field |
| 39 | `features/claim/components/ClaimScanner.tsx:24`, `hooks/useClaimQR.ts:62,94` | `eslint-disable-line react-hooks/exhaustive-deps` | No reason given; each hides one warning. Claim flow is auth-adjacent | flag |
| 40 | `games/drawit/components/DrawingCanvas.tsx:54` | `eslint-disable-next-line react-hooks/exhaustive-deps` | Hides a missing `controller` dependency | fix: add it, after checking `controller` is stable |
| 41 | `eslint.config.js:30-36` | React Compiler rules set to `warn` | 38 warnings accumulate unfixed | flag |
| 42 | `shared/sound/playClaimSound.ts:1` | "wire a real audio file later" | Placeholder; only logs | flag |
| 43 | `hub/interactions/registry.ts:11` | "TODO: replace with real paired animations" | Waiting on art; accurate | flag |
| 44 | `scripts/generate-embeddings.ts:3,9-11`, `scripts/test-camera.ts:3,9-12` | "TODO: Implement ..." | Scripts that only print a TODO | flag: likely delete |
| 45 | `supabase/seed.sql:2-11`, `supabase/config.toml:2,21` | "TODO: Add demo data / production config" | Not done | flag |

`scripts/download-models.ts:63` `@ts-expect-error` is **kept**: removing it exposes a real `TS2345` error.

## Bloat (to delete)

359 comments in 69 files. By category: section label 82, narration 245, banner 24, edit history 8.

| File | Count | Category and lines |
|---|---|---|
| `src/features/registration/hooks/useRegistration.ts` | 24 | section label: 41, 50, 57, 61, 105, 135, 147, 409, 418, 425, 429; narration: 96, 156, 175, 202, 226, 229, 307, 316, 321, 325, 339, 362, 377 |
| `src/core/auth/AuthProvider.tsx` | 20 | narration: 74, 85, 99, 103, 125, 144, 168, 184, 196, 221, 231, 245, 297, 306, 311, 325, 336, 351, 376, 379 |
| `src/features/discovery/components/DiscoveryView.tsx` | 17 | narration: 46, 60, 79, 85, 91, 94, 105, 116, 125, 136, 142, 159, 220, 234, 235; section label: 256, 261 |
| `src/features/kiosk/components/IdleScreen.tsx` | 15 | section label: 109, 112, 119, 131, 138, 147, 156, 165, 179, 269, 272; banner: 128, 175, 263, 279 |
| `src/features/registration/services/faceCropService.ts` | 15 | narration: 142, 146, 156, 327, 335, 341, 344, 399, 410, 414, 430, 447, 454, 458, 500 |
| `src/core/cv/mediapipe-loader.ts` | 11 | narration: 91, 96, 136, 141, 179, 184, 227, 232, 278, 283, 298 |
| `src/core/supabase/adminAuth.ts` | 11 | narration: 42, 48, 57, 68, 73, 82, 104, 108, 121, 128, 141 |
| `src/features/discovery/hooks/useImageChambers.ts` | 10 | narration: 65, 112, 138, 142, 173, 191, 214, 293, 313, 416 |
| `src/features/registration/services/registrationService.ts` | 10 | narration: 92, 95, 123, 126, 154, 157, 165, 192, 195, 207 |
| `src/features/user/components/CustomizeAvatarView.tsx` | 10 | banner: 82, 166; narration: 118, 129, 145; section label: 207, 228, 252, 257, 273 |
| `src/features/discovery/components/ProfileCardView.tsx` | 9 | banner: 81, 85, 113, 171, 176, 181, 188; section label: 116, 128 |
| `src/features/games/flapflap/game/PipeManager.ts` | 9 | narration: 31, 37, 41, 46, 55, 86, 95, 127, 132 |
| `scripts/download-models.ts` | 8 | narration: 22, 28, 34, 40, 95, 105, 128, 136 |
| `src/features/discovery/services/discoveryService.ts` | 8 | edit history: 35, 97, 113, 144, 182, 201, 260, 268 |
| `supabase/functions/generate-registration-qr/index.ts` | 8 | narration: 34, 42, 51, 64, 84, 117, 140, 146 |
| `supabase/functions/mint-kiosk-session/index.ts` | 8 | narration: 42, 59, 66, 156, 159, 174, 177, 230 |
| `src/features/discovery/components/RandomImageCard.tsx` | 7 | narration: 42; section label: 48, 53, 64, 93, 109, 135 |
| `src/features/games/components/GamesHub.tsx` | 7 | section label: 63, 66, 69, 84, 86, 97, 117 |
| `src/features/games/flapflap/game/FlapFlapEngine.ts` | 7 | narration: 37, 109, 112, 120, 123, 132, 138 |
| `supabase/functions/verify-registration-token/index.ts` | 7 | narration: 33, 41, 61, 79, 108, 128, 165 |
| `src/features/discovery/components/CameraView.tsx` | 6 | narration: 43, 72, 82, 88, 99, 131 |
| `src/features/discovery/hooks/useProfileTimer.ts` | 6 | narration: 73, 78, 93, 99, 107, 113 |
| `src/features/hub/services/hubService.ts` | 6 | narration: 119, 158, 172, 178, 181, 203 |
| `src/App.tsx` | 5 | section label: 41, 44, 47, 133, 136 |
| `src/core/badges/badgeService.ts` | 5 | narration: 27, 33, 38, 43, 48 |
| `src/features/discovery/hooks/useGestureRecognition.ts` | 5 | narration: 38, 76, 97, 101, 103 |
| `src/features/games/gumballslice/game/GumballSliceEngine.ts` | 5 | banner: 195, 250, 421, 554, 743 |
| `src/features/hub/HubView.tsx` | 5 | narration: 31, 40, 46, 52, 85 |
| `src/features/profile-editor/components/PoseCapture.tsx` | 5 | section label: 113, 130, 142, 189, 220 |
| `src/features/profile-editor/services/profileService.ts` | 5 | narration: 356, 382, 389, 470, 477 |
| `scripts/candy-desk-sheet/Code.gs` | 4 | banner: 48, 153, 203, 288 |
| `src/core/supabase/kioskAuth.ts` | 4 | narration: 62, 77, 86, 103 |
| `src/features/admin/components/LoginForm.tsx` | 4 | section label: 28, 42, 56, 61 |
| `src/features/games/flapflap/game/Bird.ts` | 4 | narration: 64, 67, 70, 73 |
| `src/features/kiosk/components/InfoOverlay.tsx` | 4 | section label: 35, 46, 61, 86 |
| `src/features/registration/components/BobbleheadPreviewStep.tsx` | 4 | section label: 45, 59, 66, 89 |
| `src/features/registration/components/RegistrationPage.tsx` | 4 | narration: 48, 184, 198, 203 |
| `src/features/admin/components/OrgSelectorPage.tsx` | 3 | section label: 74, 79, 105 |
| `src/features/clothesline/components/PhotoBooth.tsx` | 3 | section label: 113, 130, 164 |
| `src/features/games/flapflap/components/FlapFlapGame.tsx` | 3 | narration: 68, 149, 156 |
| `src/features/profile-editor/hooks/usePhotoCapture.ts` | 3 | narration: 114, 164, 171 |
| `src/features/profile-editor/index.ts` | 3 | section label: 3, 6, 9 |
| `src/features/registration/hooks/useFaceCrop.ts` | 3 | narration: 73, 92, 118 |
| `src/features/registration/index.ts` | 3 | section label: 6, 16, 20 |
| `src/core/auth/AdminOnlyRoute.tsx` | 2 | narration: 30, 58 |
| `src/core/auth/ProtectedRoute.tsx` | 2 | narration: 27, 57 |
| `src/core/auth/UserProtectedRoute.tsx` | 2 | narration: 29, 45 |
| `src/core/cv/cursor/CvCursorOverlay.tsx` | 2 | narration: 48, 116 |
| `src/core/cv/cursor/useCvCursor.ts` | 2 | narration: 154, 162 |
| `src/core/cv/mediapipe-config.ts` | 2 | narration: 7, 25 |
| `src/core/supabase/client.ts` | 2 | narration: 9, 13 |
| `src/core/supabase/userRegistrationAuth.ts` | 2 | narration: 179, 481 |
| `src/features/claim/hooks/useClaimQR.ts` | 2 | narration: 64, 81 |
| `src/features/profile-editor/components/ProfileCreator.tsx` | 2 | section label: 65, 94 |
| `src/styles/theme.css` | 2 | banner: 15, 87 |
| `src/core/supabase/storage.ts` | 1 | narration: 60 |
| `src/features/admin/components/AdminLoginPage.tsx` | 1 | section label: 42 |
| `src/features/discovery/hooks/useCamera.tsx` | 1 | narration: 69 |
| `src/features/games/components/GamesView.tsx` | 1 | narration: 26 |
| `src/features/games/flapflap/hooks/useArmFlap.ts` | 1 | narration: 127 |
| `src/features/games/flapflap/types/flapflap.ts` | 1 | narration: 8 |
| `src/features/games/flapflap2p/components/FlapFlap2PGame.tsx` | 1 | narration: 129 |
| `src/features/games/hooks/usePixiApp.ts` | 1 | narration: 39 |
| `src/features/games/hooks/usePoseDetection.ts` | 1 | narration: 87 |
| `src/features/hub/components/PixiHub.tsx` | 1 | narration: 1091 |
| `src/features/registration/components/RegistrationError.tsx` | 1 | narration: 16 |
| `src/features/user/components/UserLandingPage.tsx` | 1 | section label: 54 |
| `src/shared/components/BadgeDisplay.tsx` | 1 | narration: 46 |
| `src/shared/hooks/useSessionStorage.ts` | 1 | narration: 22 |

### Not proposed for deletion

- **Docstrings** that are accurate, even if they restate the name (the skill only puts stale ones in scope).
- **Comments in `supabase/migrations/`**, including their banners. Those files are already applied; leave them as written.
- **Test files.** Their comments are mostly timing notes and regression context.
- **Edge-function step comments** that map to a documented security order (`claim-*`, `delete-user-*`, `mint-kiosk-session` steps 3 to 10).
- `AuthProvider.tsx` and the rest: anything explaining a reason, a unit, a token mapping or an ordering constraint.

## Method and limits

- Comments were extracted with the TypeScript parser (TS, JS, GS) and a string-aware scanner (CSS, SQL, YAML and others), 2146 blocks in 416 files. All were read.
- Excluded: lockfile, generated `database.types.ts`, images, JSON, Markdown. `tsconfig*.json` was checked separately; its four section comments stay.
- Bloat was only picked from short comments in non-test TS, JS, GS and CSS files. Longer ones were kept, so the count leans low.
- A debt row can cover several comment blocks, so the Debt and Kept counts are not in the same unit.

## Verification

Baseline (no code was changed, so there is no "After"):

| Command | Result |
|---|---|
| `npm ci` | passed |
| `npm run lint` | passed, 0 errors, 38 warnings |
| `npm run typecheck` | passed |
| `npm test` | **failed**: 1 of 78 files (`PixiHub.test.tsx`, "Missing Supabase environment variables"); 598 tests passed, 1 expected fail |
| `PixiHub.test.tsx` with placeholder env vars | passed, 25 of 25 |
| `npm run build` | not run |

CI sets no env vars, so it should fail the same way. The fix is to mock the Supabase client in that test with `src/test/supabaseMockModule`.

## Next step

Decide the open rows listed under After.

## After (branch `chore/comment-audit-fixes`)

The sections above describe the code before this branch; their line numbers refer to it.

| Rows | Outcome |
|---|---|
| Bloat table | 356 comments removed, 3 banners cut to one line. Compiled output and stripped CSS were identical before and after |
| 2-7, 10-16, 22 (docstring only) | comments corrected; a dead commented-out import in `useCamera.tsx` also removed |
| 1 | MediaPipe pinned to 0.10.34, WASM URLs match, `mediapipeVersion.test.ts` guards it |
| 9 | flagged for concurrency, then fixed: the first image per user is now kept |
| 17, 40 | fixed |
| CI | `PixiHub.test.tsx` mocks the Supabase client |
| 8, 18-21, 23-39, 41-45, 22 (code) | **open**, each needs a decision |

| Command (no env vars) | Result |
|---|---|
| `npm run lint` | passed, 0 errors, 38 warnings |
| `npm run build` (includes typecheck) | passed |
| `npm test` | passed, 79 files, 627 tests |

Not checked: camera features in a real browser with MediaPipe 0.10.34. The edge function changes are comments only.
