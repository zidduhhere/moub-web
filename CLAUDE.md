@AGENTS.md

# moub web

Web version of the native moub app, for hackathon round two.
**Deadline: 2 December 2026.** The organiser requires a web version that starts with
`docker compose up`. Keep that command working after every change.

Source app (read it for behaviour, copy and design; do not edit it from here):
`/Users/aleenajaison/Documents/moub` (SwiftUI). Its `CLAUDE.md`, `DESIGN.md` and
`ONBOARDING.md` describe every feature.

## Goal

Same design, aesthetics and functionality as the app, in Next.js. Mobile first.

## Stages (agreed order; each must leave a working build)

1. Docker setup, moub look, onboarding (the team pages were later removed, user's call)
2. Describe the brand (typed or Malayalam voice) → logo, colors, fonts, tagline → brand kit + PDF
3. Home chat and poster creation
4. Video, campaign, SEO and ad agents

Commitment for the deadline is stages 1–3; stage 4 is extra.
Done so far: stage 1, stage 2 (typed or spoken brand description, voice, fonts, colors, logo, tagline, brand board, PDF),
stage 3 (workspace tabs, Wispr chat, plan approval, poster and social images, revisions, projects).
Home follows the Mac app from 768 px (sidebar: docked and collapsible, user's call) and the iPhone app below it (tab bar).
AI keys are entered on the Settings page (kept in the browser's local storage) or set in `.env`.

## Sign-in (confirmed)

- Wiring Auth0 comes later (user's call). With the AUTH0 keys blank, the sign-in page takes an email and lets people in without a code, and says so.
  After sign-in a notice says data lives only in this browser; signing out deletes it.
- When set up: email one-time code through `@auth0/nextjs-auth0` (passwordless), matching the app's screen.
- Needs a Regular Web Application; the app's native client ID won't work.
- Onboarding asks name and role, not birthday.

## Rules

- Video studio uses Remotion in the browser under its free licence (user accepted the terms). Keep compositions to the CSS
  the web renderer supports (no filters on Safari, no line-clamp, no z-index mixing).
- AI calls go through server routes. Keys typed in Settings live in the browser's local storage and are sent
  with only the requests that need them (user's call); the server never stores or logs them. `.env` keys never
  reach the browser, and no key goes into the image.
- The Docker build must be self-contained: copy anything needed from the source app into this repo.
- Colors come from the tokens in `src/app/globals.css`; dark only. "moub" is always lowercase.
- Gate motion on `prefers-reduced-motion`.
- Text fields use the neutral grey `.field` class, never brand color fills (user's call).
  Exception: the sign-in email floods orange, with dark text, once the address is valid.
- The lead agent is **Wispr** (she replaces "tressa" and the "moub" chat persona). Team: Milo,
  Iris, Rhea, Nora, Axel. Never show "tressa" to people or models.

## Where things are in the source app

| Need | Path under the source repo |
|---|---|
| Team pages (copy, behaviour) | `moub/Onboarding/TeamShowcase.swift`, `OnboardingTeam.swift` |
| Wispr design | `docs/superpowers/specs/2026-11-30-wispr-orchestrator-design.md` |
| Onboarding flow and state | `moub/Onboarding/`, `moub/Core/BrandDraftStore.swift`, `Core/BrandIntake.swift` |
| Agent instructions and tools | `Agents/tressa/`, `Agents/moub-agent-team/` |
| Home chat agent | `moub/Agents/Team/ChatOrchestrator.swift` |
| Voice (Sarvam) | `moub/Agents/Tressa/VoiceServices.swift`, `TressaVoiceConfig.swift` |
| Images, logo, mockups | `moub/Agents/Iris/` |
| Screens as images | `docs/screenshots/` |

Character art (`AgentWispr`, `AgentMilo`, …) is coming from the user later; use badges until then.
