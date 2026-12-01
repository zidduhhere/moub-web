# moub web

**moub** is a mobile-first marketing workspace for a business of one. A small cast of AI teammates helps a founder describe their brand, build a practical brand kit, and turn approved creative briefs into poster and social-media artwork.

This repository is the web port of the native moub app. It is intentionally a prototype: user projects, chats, brand data, and learned preferences are stored locally in the browser rather than in a hosted database.

> **Project deadline:** hackathon round two, 2 December 2026. The required production smoke test is `docker compose up`.

## Table of contents

- [What moub does](#what-moub-does)
- [Feature tour](#feature-tour)
- [Prototype learning memory](#prototype-learning-memory)
- [Privacy and data storage](#privacy-and-data-storage)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [API routes](#api-routes)
- [Environment variables](#environment-variables)
- [Quick start with Docker](#quick-start-with-docker)
- [Local development](#local-development)
- [Auth0 email-code setup](#auth0-email-code-setup)
- [AI provider setup](#ai-provider-setup)
- [Testing and verification](#testing-and-verification)
- [Project structure](#project-structure)
- [Design and implementation rules](#design-and-implementation-rules)
- [Troubleshooting](#troubleshooting)
- [Roadmap and current limits](#roadmap-and-current-limits)

## What moub does

moub compresses the first useful part of a marketing team into one guided product:

1. **Learn the business** through typed answers or a short spoken description.
2. **Shape the brand** with voice, color, typography, logo, and tagline decisions.
3. **Create marketing assets** through a chat with Wispr, the lead brand director.
4. **Remember explicit preferences and corrections** so later conversations and image prompts are shaped by what the user has already taught the system.
5. **Keep control with the user**: plans must be approved before generation, image edits are revision-based, and memory can be inspected or forgotten.

The lead agent is **Wispr**. The wider team is:

| Agent | Role | Current availability |
| --- | --- | --- |
| Wispr | Brand Director and lead | Available |
| Milo | Campaign Strategist | Available: multi-post campaign plans that spawn Iris creatives |
| Iris | Visual Designer | Available for poster and social creatives |
| Rhea | Video Producer | Available: scripted 8-second videos through Veo |
| Nora | SEO Analyst | Introduced; SEO workflow planned |
| Axel | Ads Specialist | Introduced; ad workflow planned |

## Feature tour

### 1. Sign-in and prototype access

- Uses an email-first sign-in screen that matches the native app's visual language.
- When Auth0 is configured, sign-in uses a six-digit passwordless email code.
- When Auth0 is not configured, the app can run in prototype mode: an email address is accepted locally and no code is sent or checked.
- After sign-in, people are warned that prototype data lives only in the browser and that signing out clears it.

### 2. Guided onboarding

The onboarding flow introduces Wispr, offers talking as the main way in (typing is the alternative), then gathers the minimum useful brand facts:

- Brand or business name
- Type of brand: product, service, personal, place, community, or undecided
- What the brand offers
- Intended audience
- Geographic or online reach
- Why people choose it
- Preferred communication voice

Questions adapt to the brand type. For example, services and places are asked about reach, while an undecided user is not forced into premature positioning.

### 3. Typed and spoken brand intake

Brand descriptions can be entered by typing or by recording short speech in Malayalam, English, or mixed language.

The speech path is:

1. Browser records one short utterance as 16 kHz mono WAV.
2. `/api/transcribe` sends it to Sarvam, which detects the language and returns English text.
3. `/api/intake` asks the language model to extract only stated facts.
4. Extraction returns structured fields plus short evidence quotes.
5. Unsupported or missing facts remain empty; the model is instructed not to invent claims.

The same extraction system can focus on one field at a time, so a short answer such as “Sunday Studio” can fill only the name field without overwriting other answers.

### 4. Brand voice creation

The user chooses up to two voice traits:

- Friendly
- Clear
- Playful
- Confident
- Thoughtful
- Refined

moub generates a short brand introduction using only confirmed facts. The preview helps the user hear how those traits affect phrasing before the voice becomes part of the brand kit.

### 5. Color palette generation and editing

The palette step supports:

- Three AI-generated palette directions based on the brand facts and voice
- Palette names and short reasons for each suggestion
- Four or five colors per palette
- Manual hex editing and normalized color values
- Accessible text color selection using WCAG contrast ratios
- Conversion of hex colors into descriptive color words for image prompts

Color words matter because image models can accidentally render literal hex strings as text. moub therefore describes colors as “deep blue” or “soft cream” where possible instead of pasting raw hex codes into visual prompts.

### 6. Typography selection

The typography system includes:

- Brand font-pairing recommendations
- A Google Fonts-backed font browser
- Type specimens so users can evaluate fonts visually
- Palette-aware previews
- Font metadata served through `/api/fonts`

Brand fonts are loaded from Google Fonts and do not require a separate API key.

### 7. Logo generation and refinement

Users can generate logo concepts in several directions:

- Symbol
- Wordmark
- Monogram
- Emblem

Logo prompts are assembled on the server from confirmed brand facts, voice traits, and palette colors. They include strict craft rules: flat vector-style artwork, transparent background, no mockups, no watermarks, no fake awards, no extra claims, and exact spelling when text is part of the logo.

The user can request refinements. A refinement keeps what the person liked and changes only the requested part.

### 8. Tagline generation

moub generates five distinct taglines, each with a short explanation of which fact or voice trait it draws on. The prompt explicitly avoids:

- Unsupported superlatives
- Awards or invented proof
- Prices, guarantees, or result claims
- Well-known slogans
- Generic filler such as “quality you can trust”

### 9. The living brand board

The brand board is designed like a designer laying artifacts on a table, not a grid of form tiles:

- **Specimen cover hero**: the brand name set oversized in its own display font on its primary color, with a ghost repetition bleeding off the edge like a type specimen cover. A GSAP-orchestrated entrance wipes the cover open and staggers the letters in word by word.
- **Swatch deck**: the palette deals in like a hand of ink cards. Hovering spreads a swatch wider for inspection; tapping copies its hex with elastic feedback. Role and contrast ratio are labeled on each.
- **Interactive type proof**: the measured type specimen (ascender, x-height, baseline, descender guides drawn from the real font) accepts your own words — type anything and watch it set on the grid.
- **Logo placements**: light, dark, and on-brand-color placements flip live, mirroring the PDF's logo page.
- **Voice pull-quote**: the brand's sample introduction set large in its own body face.

All motion is GSAP-driven, gated on `prefers-reduced-motion`, and everything renders fully without JavaScript animation. Scroll-triggered reveals use ScrollTrigger; nothing animates until it enters the viewport.

### 10. Brand board and PDF handoff

The completed kit is presented as a brand board containing:

- Brand name and positioning facts
- Voice sample
- Palette
- Typography
- Logo
- Tagline
- Suggestion rationale, where available

For handoff or printing, use **Download PDF** in the app and then the browser's **Save as PDF** flow.

### 11. Home workspace

After onboarding, the app becomes a responsive workspace:

- Mobile below 768 px, following the iPhone app structure with a bottom tab bar
- Desktop from 768 px, following the Mac app structure with a floating sidebar
- Tabs for creating work and reviewing saved projects
- Settings page for API keys; Account area for memory controls, notices, and sign-out

### 12. Wispr chat and plan approval

The home chat is not a direct image-generation box. Wispr behaves like a brand director:

- Understands what the user wants to make
- Asks at most one focused question when essential information is missing
- Offers tap-to-answer suggestions when useful
- Builds a complete creative brief
- Shows a plan card before anything is generated
- Never spends image-generation quota until the user presses Generate

The plan includes:

- Project name
- Full creative brief
- Output type: poster or social creative
- Canvas preset
- Number of variations, from one to four

Poster presets include A4, 18×24, 9×16, 4×5, square, landscape, and banner formats. Social presets include portrait, square, 3×4, story, wide, and 16×9 formats.

### 13. Iris image generation and revision

After approval, Iris generates poster or social images through the server-side OpenRouter image route.

Generated projects support:

- Multiple variations
- Revision instructions in plain language
- Reference-aware image editing where supported by the image model
- Downloading or reviewing completed images
- Keeping projects in browser-local storage

Revisions are important to the memory system: if the user says an image is too crowded, too dark, too playful, or otherwise not right, that feedback can become a learned correction.

### 14. Milo's campaign plans

Asking for a campaign (or choosing the idea chip) makes Wispr propose a campaign plan. Approving it starts Milo's pipeline:

1. `/api/campaign` asks the model for a structured plan: a summary plus 2–4 posts, each with a day, channel, title, visual brief, and publication-ready caption.
2. Malformed plans are validated away and retried once; posts with impossible days or unknown channels fall back to safe values.
3. The campaign project shows the arc as a calendar. Each post has a **Make this creative** button.
4. Making a post spawns a child Iris project — brief and caption prefilled — that generates like any other creative. Pipelines compose: Milo plans, Iris draws.

Milo reads copy-scoped memory, so lessons about tone and wording shape campaigns while visual lessons stay with Iris.

### 15. Rhea's short videos

Asking for a video makes Wispr propose a video plan. Approving it starts Rhea's two-phase pipeline:

1. **Script**: `/api/video` first asks the chat model for a storyboard — title, duration, voiceover, 3–5 timed frames, and one visual look tying them together.
2. **Production**: the storyboard becomes one continuous prompt for Veo 3 Fast (the stable GA model in the Gemini API), which renders an 8-second 720p video with native audio, in vertical or landscape orientation.

Video generation is a long-running operation: the server starts it, polls every few seconds, downloads the MP4, and the browser stores it in IndexedDB like any other artifact. The project view shows the playable video, Rhea's script, and a download button.

Videos need a Google Gemini API key in addition to OpenRouter. It can be entered in the app like the other keys. Each video costs about $1.20 of the key holder's quota (8 seconds at $0.15/second), and nothing is spent until the person approves the plan.

### 16. Manual plan correction

The user can edit an approved or proposed plan directly. moub compares the plan before and after the edit:

- Output, preset, or quantity changes are captured as practical preferences
- Brief edits are treated as direct corrections because they usually express what Wispr misunderstood

This gives the prototype useful learning signals without requiring another paid model call.

## Prototype learning memory

The memory feature is a deliberately small, inspectable prototype. It does **not** train a model, fine-tune a provider, or send memory to a hosted database. It is browser-local context engineering.

### What is captured

A memory lesson may be created from:

- Explicit user statements such as “remember that…”, “I prefer…”, or “avoid…”
- Chat instructions phrased as durable preferences
- Revision feedback on generated images
- Manual corrections to a proposed plan
- Approved plans, as lightweight examples of work the user accepted

Lessons are categorized as either:

- **Preference** — how the user generally likes work done
- **Correction** — something the system got wrong and should avoid repeating

Lessons can also carry a **scope**. Revision feedback is visual-scoped and reaches Iris and Rhea; copy lessons reach Milo; unscoped lessons reach everyone. Tone no longer leaks into image prompts and visual feedback no longer leaks into campaign copy.

### What is not captured

The system is designed not to treat every message as a durable preference. It avoids storing:

- Ordinary one-off creative requests
- Brand facts already represented in the brand kit
- Secrets or API keys
- Whole chat transcripts
- Sensitive account credentials

Memory capture is heuristic and conservative. If a message does not look like a preference, correction, or approval signal, it is not remembered.

### How memory is stored

Memory is merged into a bounded list rather than growing forever:

- Duplicate or near-duplicate lessons are merged
- Corrections are placed ahead of ordinary preferences when building context
- The stored list is capped so old browser storage cannot grow without bound
- The prompt context is clipped again before being sent to a model

The memory object is stored in the browser's IndexedDB workspace record under the current local user. It is part of the same browser-local workspace as the brand, chat, and projects.

### How memory is used

For chat:

- The workspace sends a compact memory summary to `/api/chat`.
- Wispr is instructed to use the lessons quietly as preferences and corrections.
- A direct instruction in the current conversation wins over older memory.

For image generation:

- The workspace sends only visual preferences and corrections relevant to the creative process.
- Past project-specific details are intentionally not mixed into a new image prompt.
- The current creative brief wins if it conflicts with memory.

### How users control memory

The Account section exposes **Learning memory** controls where users can:

- Review what the system has learned
- Forget an individual lesson
- Forget all learned lessons

Signing out or resetting the browser-local workspace clears the memory along with the rest of the local prototype data.

### Why this design

This first version is intentionally deterministic and inspectable. It avoids an extra paid “memory extraction” model call and makes behavior easy to test during the hackathon. A production system could replace the heuristics with a policy-driven memory service, stronger retention rules, and server-side per-user storage.

## Privacy and data storage

### Browser-local application data

The following prototype data is saved in the browser:

- Brand profile and brand kit
- Onboarding progress
- Workspace chat
- Creative projects and generated image references
- Prototype learning memory

Clearing browser site data removes it. Signing out in prototype mode also clears the browser-local workspace.

### API keys

AI provider keys can be entered on the **Settings** page or supplied through `.env`.

Keys entered in Settings:

- Are checked with the provider, then saved in the browser's local storage
- Are sent to moub's server routes only with the requests that need them
- Are never stored or logged by the server
- Take precedence over `.env` values
- Are removed on sign-out

Local storage can be read by any script running on the page, so use keys with spending limits. Keys from `.env` never reach the browser; Settings shows only their last four characters.

### Server request protections

Paid or provider-backed routes share a guard that:

- Requires the expected content type
- Rejects cross-site fetches
- Requires an Auth0 session when Auth0 is configured
- Clips and validates browser-supplied input
- Returns user-safe error messages without exposing provider responses or keys

### Important prototype boundary

This repository does not currently provide multi-user cloud data synchronization. There is no application database for brand data. If the same person opens the app in another browser or on another machine, they start with a fresh local workspace.

## Tech stack

- **Framework:** Next.js 16 App Router
- **Language:** TypeScript
- **Runtime:** Node.js 24 in Docker
- **UI:** React, mobile-first CSS, dark-only design tokens, GSAP for orchestrated motion
- **Storage:** Browser IndexedDB for prototype application data
- **Authentication:** Auth0 passwordless email when configured; local prototype sign-in otherwise
- **LLM provider:** OpenRouter
- **Speech-to-text:** Sarvam
- **Image generation:** OpenRouter image models
- **Fonts:** Google Fonts for brand fonts; local Sinteca files for the product UI
- **Tests:** Node's built-in test runner with TypeScript compilation
- **Deployment target:** Self-contained Docker Compose deployment

## Architecture

```mermaid
flowchart TD
    Browser[Browser workspace] -->|JSON / audio| API[Next.js server routes]
    Browser -->|IndexedDB| Local[(Browser-local brand, chat, projects, memory)]
    API --> Guard[Request guard and input validation]
    Guard --> OpenRouter[OpenRouter chat and image models]
    Guard --> Sarvam[Sarvam speech-to-text]
    Browser -->|Own keys, per request| API
    Auth0[Auth0 passwordless email] -. configured .-> API
```

### Main layers

| Layer | Responsibility |
| --- | --- |
| `src/components` | Client UI, onboarding, workspace, account controls, browser persistence |
| `src/app` | App Router pages, global styles, server actions, route handlers |
| `src/lib` | Pure domain logic shared by client and server |
| `src/lib/server` | Server-only provider access, prompts, key storage, request guard |
| `public` | Static public assets |
| `Dockerfile` / `docker-compose.yml` | Reproducible production container |

### Browser/server boundary

The browser can ask the server to run AI work, but it never receives provider keys. Shared pure modules such as brand types, memory rules, palette utilities, and prompt preparation live outside server-only modules so they can be tested and reused safely.

## API routes

| Route | Purpose | Provider |
| --- | --- | --- |
| `POST /api/intake` | Extract brand facts from typed or transcribed text | OpenRouter |
| `POST /api/transcribe` | Turn one short Malayalam or English WAV utterance into English text | Sarvam |
| `POST /api/suggest` | Generate voice preview, palettes, or taglines | OpenRouter |
| `POST /api/fonts` | Return or support brand-font selection data | Google Fonts/local logic |
| `POST /api/logo` | Generate or refine logo concepts | OpenRouter images |
| `POST /api/chat` | Wispr chat, tool use, plan creation and revision | OpenRouter |
| `POST /api/creative` | Generate poster/social variations and revisions | OpenRouter images |
| `POST /api/campaign` | Milo's structured multi-post campaign plans | OpenRouter |
| `POST /api/video` | Rhea's scripts plus Veo video production | OpenRouter + Gemini |
| `POST /api/keys` | Check a provider key before the browser saves it | OpenRouter/Sarvam/Gemini |

Route implementations live under `src/app/api/*/route.ts`.

## Environment variables

Copy `.env.example` to `.env` and fill in only what you need. These variables are server-side; none should be prefixed with `NEXT_PUBLIC_`.

| Variable | Required? | Purpose |
| --- | --- | --- |
| `AUTH0_DOMAIN` | Optional | Auth0 tenant domain for passwordless email sign-in |
| `AUTH0_CLIENT_ID` | Optional | Auth0 Regular Web Application client ID |
| `AUTH0_CLIENT_SECRET` | Optional | Auth0 Regular Web Application client secret |
| `AUTH0_SECRET` | Optional | Session encryption secret; generate with `openssl rand -hex 32` |
| `APP_BASE_URL` | Optional | Override when the app is not at `http://localhost:3000` |
| `OPENROUTER_API_KEY` | Optional but needed for AI | Chat, extraction, logo, palette, tagline, and image generation |
| `SARVAM_API_KEY` | Optional but needed for voice | Malayalam/English speech transcription |
| `GEMINI_API_KEY` | Optional but needed for video | Rhea's Veo video generation |

The app starts without these values. AI features then ask the user to add keys inside the app.

## Quick start with Docker

### 1. Clone

```bash
git clone https://github.com/zidduhhere/moub-web.git
cd moub-web
```

### 2. Configure optional environment

```bash
cp .env.example .env
```

You can leave the values blank and add AI keys inside the running app.

### 3. Build and run

```bash
docker compose up --build
```

Open <http://localhost:3000>.

For subsequent runs after dependencies have not changed:

```bash
docker compose up
```

### 4. Stop or reset

Stop containers:

```bash
docker compose down
```

Stop containers **and delete their volume**:

```bash
docker compose down -v
```

Browser-local brand, project, chat, and memory data must be cleared separately from the browser or through the app's sign-out/reset behavior.

## Local development

### Prerequisites

- Node.js 24 or a compatible current LTS
- npm
- Docker, if you want to verify the required hackathon deployment path

### Install

```bash
npm install
```

### Run the dev server

```bash
npm run dev
```

Open <http://localhost:3000>.

### Develop in Docker with watch

The production path remains `docker compose up`. For a hot-reloading development container instead:

```bash
docker compose --profile dev watch web-dev
```

Open <http://localhost:3001>. Changes in `src/` and `public/` sync into the container; dependency, TypeScript, Next config, or Dockerfile changes rebuild the dev image. Stop with Ctrl+C, then:

```bash
docker compose --profile dev stop web-dev
```

### Useful commands

```bash
npm test          # Run unit tests
npm run lint      # Run ESLint
npm run build     # Create the production build
docker compose up --build  # Verify the deployment path
```

## Auth0 email-code setup

Auth0 is optional for the prototype. When configured, it replaces prototype entry with passwordless email codes.

1. Create an Auth0 application of type **Regular Web Application**.
2. Under **Settings → Advanced → Grant Types**, enable **Passwordless OTP**.
3. Under **Authentication → Passwordless**, enable **Email** and turn it on for this application.
4. Add `http://localhost:3000` to **Allowed Logout URLs**.
5. Add `http://localhost:3000/auth/callback` to **Allowed Callback URLs**.
6. Put the domain, client ID, and client secret in `.env`.
7. Generate `AUTH0_SECRET`:

```bash
openssl rand -hex 32
```

8. Restart the app.

A native-app Auth0 client ID is not suitable for this web application.

## AI provider setup

### OpenRouter

OpenRouter powers:

- Brand intake extraction
- Voice previews
- Palette suggestions
- Taglines
- Logo prompt generation and images
- Wispr chat
- Poster and social image generation

Add `OPENROUTER_API_KEY` in `.env` or enter it on the **Settings** page.

### Sarvam

Sarvam powers spoken intake transcription for Malayalam and English.

Add `SARVAM_API_KEY` in `.env` or enter it on the **Settings** page. Voice transcription also needs OpenRouter configured because the transcript is interpreted into structured brand facts.

## Testing and verification

Current verification commands:

```bash
npm test
npm run lint
npm run build
```

The test suite covers core pure logic, including:

- Onboarding progression and answer handling
- Creative prompt construction and validation
- Memory capture, merging, ordering, bounding, and forgetting

Before sharing a build, also run:

```bash
docker compose up --build
```

Then manually verify the main golden path:

1. Enter the app in prototype mode or through Auth0.
2. Complete onboarding.
3. Create a brand kit.
4. Save or enter AI keys.
5. Ask Wispr for a poster.
6. Edit or approve the plan.
7. Generate and revise an image.
8. Add or trigger a memorable preference.
9. Confirm it appears in Account → Learning memory.
10. Forget it and confirm it disappears.

## Project structure

```text
.
├── Dockerfile
├── docker-compose.yml
├── package.json
├── public/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts
│   │   │   ├── creative/route.ts
│   │   │   ├── fonts/route.ts
│   │   │   ├── intake/route.ts
│   │   │   ├── keys/route.ts
│   │   │   ├── logo/route.ts
│   │   │   ├── suggest/route.ts
│   │   │   └── transcribe/route.ts
│   │   ├── fonts/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── onboarding.tsx
│   │   ├── brand-kit.tsx
│   │   ├── workspace.tsx
│   │   ├── workspace-store.ts
│   │   └── …
│   └── lib/
│       ├── brand.ts
│       ├── creative.ts
│       ├── memory.ts
│       ├── onboarding.ts
│       ├── server/
│       └── …
├── AGENTS.md
└── CLAUDE.md
```

## Design and implementation rules

These rules are part of the product's identity and should not be removed casually:

- “moub” is always lowercase.
- The product is dark-only.
- Colors come from design tokens in `src/app/globals.css`.
- The UI is mobile-first.
- Motion must respect `prefers-reduced-motion`.
- Text fields use the neutral grey `.field` treatment.
- The sign-in email field is the allowed exception: it floods orange with dark text once valid.
- The lead agent is always Wispr; never expose the retired “tressa” name to users or prompts.
- AI calls go through server routes.
- Keys from `.env` never reach the browser; no key goes into the image or generated images.
- The Docker build must remain self-contained.
- Character art is not final yet; badge-based representations stand in until artwork arrives.

## Troubleshooting

### The app starts but AI features say a key is missing

Add the key in **Settings** or put it in `.env`, then restart the container if you changed `.env`.

### A key entered in the app is rejected

moub makes a minimal validation request before saving. Check that:

- The key was copied completely
- The provider account is active
- The key has permission for the relevant API
- The machine can reach the provider

### Voice input does nothing

Confirm that:

- `SARVAM_API_KEY` is configured
- `OPENROUTER_API_KEY` is configured
- The browser has microphone permission
- The recording is short and audible

### Generated images contain unwanted text or misspellings

Image models still make mistakes. Use revision instructions such as “remove all text except the event title” or “fix the spelling to …”. Logo prompts already include exact-spelling and no-extra-text rules, but they are not a guarantee.

### Browser data disappeared

Prototype data is local to the browser profile. It can be removed by sign-out, clearing site data, private browsing behavior, browser storage eviction, or using another browser/device.

### Docker is stale after code changes

Rebuild:

```bash
docker compose up --build
```

## How the whole system is wired

The one-sentence version: moub is a **single conversational agent (Wispr) in front of deterministic specialist pipelines** (Iris, Milo, Rhea), with browser-local state, server-mediated AI access, human approval gates before any money is spent, and an inspectable learning memory feeding back into every prompt.

### The five planes

```text
┌────────────────────────────────────────────────────────────┐
│ CONVERSATION  Wispr: one LLM, two tools (ask, create)      │
│               browser-orchestrated retry loop, ≤3 attempts │
└──────────────┬─────────────────────────────────────────────┘
               │ create tool → plan card → human approves
               ▼
┌────────────────────────────────────────────────────────────┐
│ PIPELINES     deterministic control flow, probabilistic     │
│  iris: brief → prompt builder → image models → versions    │
│  milo: goal → validated JSON plan → spawns iris jobs       │
│  rhea: brief → storyboard JSON → Veo long-op → mp4         │
└──────────────┬─────────────────────────────────────────────┘
               ▲
│ MEMORY        heuristic capture (browser) → scoped context │
│  visual──▶iris/rhea   copy──▶milo   unscoped──▶everyone    │
└────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────┐
│ STATE         IndexedDB: brand, chat, projects, memory     │
│               browser: own API keys (local storage)        │
│               server itself: stateless                     │
└────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────┐
│ PROVIDERS     OpenRouter (chat+images) · Sarvam (speech)   │
│               Gemini/Veo (video) — server makes the calls  │
└────────────────────────────────────────────────────────────┘
```

### The journey, end to end

1. **Sign-in** — Auth0 passwordless when configured, prototype email entry otherwise. The `guarded()` wrapper on every paid route enforces a session once Auth0 exists, plus content-type and cross-site checks.
2. **Onboarding** — typed or spoken (Sarvam → transcript). `/api/intake` extracts strictly typed brand facts with verbatim evidence quotes; invented values are dropped at the boundary. Voice, palette, typography, logo and tagline generation are single-shot structured completions, each validated before reaching state.
3. **The brand board** — both the showcase and the data source: palette-as-words, voice traits, fonts, tagline and logo flow from it into every downstream prompt.
4. **The workspace** — `workspace-store.ts` funnels every state change through one `change()` function that updates a ref, React state and IndexedDB together. Generation jobs run with AbortControllers: work survives navigation, and Stop actually stops.
5. **Chat orchestration** — the browser holds conversation state; the server makes one stateless model call per turn. Tool calls execute client-side: `ask` renders chips, `create` renders or rewrites a plan card. Malformed calls go back to the model as tool errors, three attempts at most. The model learns about user actions through invisible bracketed notes in history — it never sees the UI.
6. **The approval gate** — the `create` tool never generates anything. The plan card shows the exact cost. Hand edits diff into memory lessons. Pressing Generate is the only path to spending money: it mints a project, records the approval in memory, and dispatches to the pipeline matching the output kind.
7. **Memory closing the loop** — deterministic capture (no paid extraction call), bounded storage, corrections ranked first, scoped delivery per pipeline, and user review/forget controls in Account. Every receiving prompt is instructed: preferences, not facts; the newest direct instruction wins.

### Three discipline rules

- **Deterministic control flow, probabilistic content** — no agent-to-agent chatter anywhere in the system.
- **Validate everything the model returns at the server boundary** — `readBrand`, `parseCampaign`, `parseScript` and `parseExtraction` all drop invented data.
- **Nothing spends money without an explicit human click** — plans are free; generation is gated.

## The pipeline architecture

Behind Wispr's single conversational interface, each capability is a declared pipeline rather than an autonomous agent (`src/lib/pipelines.ts`):

| Pipeline | Agent persona | Kind | Memory scope |
| --- | --- | --- | --- |
| poster / social | Iris | image variations + revisions | visual |
| campaign | Milo | structured plan, composes into Iris jobs | copy |
| video | Rhea | script then Veo production | visual |

The design rule: control flow is deterministic (plan → approve → generate → revise), only content is probabilistic. There is no agent-to-agent chatter — Wispr is the only conversational agent, specialists are prompt-engineering pipelines with validated structured output, and pipelines compose (Milo's posts spawn Iris jobs). Adding Nora or Axel means adding a spec and a specialist module, not rewriting the orchestrator.

## Roadmap and current limits

Committed for the hackathon scope:

- Stage 1: Docker setup, moub look and onboarding
- Stage 2: Typed/spoken brand description, voice, fonts, colors, logo, tagline, brand board and PDF handoff
- Stage 3: Workspace tabs, Wispr chat, plan approval, poster/social generation, revisions and projects

Extra or planned:

- SEO review with Nora
- Ad drafting with Axel
- Longer and revisable videos; real multi-scene editing with Rhea
- Campaign scheduling and publishing integrations
- Real multi-user cloud persistence
- Server-side memory policies and richer memory review
- Final character artwork

Current limits:

- Prototype application data is browser-local only
- Learning memory is heuristic, not a trained or fine-tuned model
- Generated image quality depends on the provider model
- Videos are fixed at 8 seconds and can't be revised yet; campaigns can't schedule or publish yet
- There is no automated end-to-end browser test suite yet
