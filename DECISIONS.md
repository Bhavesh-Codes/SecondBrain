# Decisions

Ambiguities resolved while building. Newest entries at the bottom.

1. **Convex Auth version.** `@convex-dev/auth` is pinned to the 0.0.x line
   (0.0.98) because the 2.x line removed the `Password` provider described in
   `SPEC.md` §7 and replaced it with an email-verification flow that requires
   an email sender (Resend). The spec names the `Password` provider and allows
   any email to sign up without verification, so the matching version is used.
2. **Theme storage.** Until Settings exists (Phase 7), the chosen theme lives in
   `localStorage` under `brain-theme` (`light` default, `dark`, `system`). The
   inline anti-flash script in `index.html` reads the same key.
3. **Shell chrome that depends on later phases.** The wake-up chip (settings,
   Phase 7), the weekly score card (day scores, Phase 2+), the When You Mess Up
   button (Phase 6) and the Settings entry (Phase 7) are added in those phases.
   Phase 1 ships the responsive navigation shell, connection indicator and
   account/sign-out control.
4. **Phase 1 views.** Today, Weekly, Goals and Mind render small scaffold pages
   so routing and route-level code splitting can be verified. No sample data is
   created anywhere.
5. **Icons.** The PWA icons are generated geometric brand marks by
   `scripts/generate-icons.mjs` (no image dependency). Final artwork can replace
   them later without touching the manifest.
6. **Deploy script.** `npx convex deploy` gained `--yes` because this CLI
   version asks "push your code to your prod deployment now?" when
   `CONVEX_DEPLOYMENT` points at the dev deployment, which would otherwise block
   unattended deploys. The script is still the single `npm run deploy` command
   from §13.
7. **Password rule.** The user asked for weak passwords to be accepted: the
   minimum is 6 characters on both the client and the server (the library default
   was 8). Email verification stays off; a new account can sign in immediately.
8. **Theme source until Settings (Phase 7).** `localStorage` remains the source of
   truth for the anti-flash script, and `settings.ensure` stores the default
   light theme for new accounts. The server-stored theme becomes authoritative
   when the Settings screen ships in Phase 7.
