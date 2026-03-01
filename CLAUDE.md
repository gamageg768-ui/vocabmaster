# CLAUDE.md — VocabMaster

This document describes the codebase structure, architecture, and conventions for AI assistants working on this project.

---

## Project Overview

**VocabMaster** is a client-side Progressive Web App (PWA) for learning 730+ advanced English vocabulary words. It requires no backend, no build system, and no package manager — everything runs directly in the browser.

Key capabilities:
- Daily 10-word practice with progress tracking
- Full word browser with category filtering and search
- Interactive flashcards (flip animation, shuffle, navigation)
- Star ratings (0–5) per word for prioritized revision
- Completion checkboxes persisted to `localStorage`
- Offline-first via a service worker
- Installable on mobile and desktop (PWA)

---

## File Structure

```
vocabmaster/
├── index.html       # Single-page app shell + all CSS
├── app.js           # Application logic (VocabApp class)
├── data.js          # Vocabulary dataset (window.VOCABULARY)
├── sw.js            # Service worker (cache-first strategy)
├── manifest.json    # PWA manifest (icons, shortcuts, display)
├── vercel.json      # Deployment config (headers, rewrites)
├── icon-192.png     # PWA icon (192×192)
├── icon-512.png     # PWA icon (512×512)
└── README.md        # Quick-start guide
```

There is no `node_modules`, no bundler, no transpilation step, and no test framework.

---

## Architecture

### No Build Step

This project is intentionally zero-build. HTML, CSS, and JavaScript are served as-is. Do not introduce npm, webpack, Vite, TypeScript, or any build tooling unless explicitly requested.

### Script Loading Order

`index.html` loads scripts at the bottom of `<body>` in this order:

```html
<script src="data.js"></script>   <!-- must come first -->
<script src="app.js"></script>
```

`data.js` assigns the vocabulary array to `window.VOCABULARY`. `app.js` polls for its existence before initializing (see `VocabApp.init()`).

### Entry Point

`app.js` exports a single class `VocabApp` and instantiates it on `DOMContentLoaded`:

```js
document.addEventListener('DOMContentLoaded', () => {
    window.vocabApp = new VocabApp();
});
```

The instance is stored on `window.vocabApp` for debugging.

---

## Data Layer

### Vocabulary Schema (`data.js`)

Each word object has exactly three fields:

```js
{ word: "Corroborate", meaning: "To confirm or give support to.", category: "Verbs of Analysis" }
```

The array is assigned to `window.VOCABULARY`. Do not rename this global.

### Word Categories

There are four categories (exact strings used as data attributes and filter keys):

| Category | Description |
|---|---|
| `Verbs of Analysis` | Analytical and inquiry verbs |
| `Verbs of Debate` | Argumentation and rhetoric verbs |
| `Adjectives of Quality` | Descriptive quality adjectives |
| `Abstract Nouns` | Conceptual and abstract nouns |

When adding a new word, use one of these four exact category strings. Adding a new category requires no code change — the app derives categories dynamically via `getCategories()`.

---

## State Management

All user state is persisted to `localStorage` under two keys:

| Key | Type | Contents |
|---|---|---|
| `vocabmaster_pro_data` | JSON | `completed[]`, `ratings{}`, `dailyCompleted[]`, `lastVisit` |
| `vocabmaster_daily_words` | JSON | Array of 10 word strings for the current day |

State is loaded in `loadUserData()` and saved in `saveUserData()`. Sets are serialized to arrays for JSON compatibility.

### Daily Reset Logic

On app load, `checkDailyReset()` compares `lastVisit` (stored as `Date.toDateString()`) to today. If they differ, `dailyCompleted` is cleared and new daily words are generated. Daily words persist for the calendar day even across page reloads.

---

## UI & Views

The app uses a tab-based single-page layout with four views:

| Tab | View ID | Renders |
|---|---|---|
| Daily 10 | `dailyView` | Today's 10 words with daily completion tracking |
| All Words | `allView` | Full word list with search + category filter |
| Flashcards | `flashcardView` | Flip cards with navigation, shuffle, search |
| Revision | `revisionView` | All words filterable by star rating |

Views are shown/hidden via `.view.active` CSS class. Active tab button uses `.tab-btn.active`.

### Word Cards

Word cards are rendered by three separate methods (`renderDailyWords`, `renderAllWords`, `renderRevisionWords`) and re-rendered on every state change. Event listeners are re-attached after each render via `attachWordCardListeners()`.

Clicking a word card (not a star or checkbox) switches to the Flashcard view and sets that word as the sole card in the queue.

### Flashcard Queue

`this.flashcardQueue` holds the active set of `word` objects. It is populated from:
- All words (default)
- A category filter
- A search query
- A single word (from clicking a word card)

Navigation wraps around using modular arithmetic in `showFlashcard(index)`.

---

## CSS Conventions

All styles are inline in `index.html` inside `<style>`. There are no external stylesheets.

### Design Tokens (CSS Variables)

Defined on `:root`:

```css
--primary: #007AFF       /* Blue — buttons, word titles, gradients */
--secondary: #34C759     /* Green — completed states, secondary buttons */
--bg: #f5f8ff            /* Page background */
--card-bg: rgba(255,255,255,0.85)  /* Glassmorphism card background */
--text: #1d1d1f          /* Primary text */
--text-light: #86868b    /* Muted labels */
--ease: cubic-bezier(0.22, 1, 0.36, 1)  /* All transitions */
```

### Style Conventions

- Use `var(--primary)` and `var(--secondary)` for all brand colors — never hardcode hex values.
- All cards use `backdrop-filter: blur(40px) saturate(180%)` for glassmorphism.
- Hover effects use `transform: translateY(-Npx) scale(1.0N)` — keep subtle.
- All border-radius values are multiples of 4px (24px, 28px, etc.).
- Transition durations: `0.4s` for buttons/interactions, `0.5–0.6s` for cards.
- Mobile breakpoint: `@media (max-width: 768px)`.

---

## PWA & Service Worker

### Service Worker (`sw.js`)

- Cache name: `vocabmaster-pro-v1.0.0`
- Strategy: **cache-first** with network fallback
- On cache miss, the network response is cloned and stored
- Offline fallback: serves `/index.html` on fetch failure
- **When updating cached assets**, increment `CACHE_NAME` in `sw.js` so old caches are evicted on `activate`.

### Manifest (`manifest.json`)

- Display mode: `standalone`
- Two shortcuts: Daily 10 (`/?view=daily`) and Flashcards (`/?view=flashcard`)
- Icons: `icon-192.png` and `icon-512.png` (both `any maskable`)

### Install Prompt

Handled in `setupPWA()`. The `beforeinstallprompt` event is captured and deferred; the install banner (`#installBanner`) is shown when it fires.

---

## Deployment

The app is deployed via **Vercel** (static hosting).

`vercel.json` configures:
- `cleanUrls: true` — removes `.html` extensions
- `trailingSlash: false`
- Security headers on all routes (`X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`)
- `Cache-Control: no-cache` + `Service-Worker-Allowed: /` specifically for `sw.js`
- A catch-all rewrite to `/index.html` (enables SPA routing)

### Local Development

No install needed. Serve the directory with any static server:

```bash
python -m http.server 8000
# or use VS Code Live Server extension
```

Service workers require a secure origin (HTTPS or localhost). `localhost` works without HTTPS.

### Deploy

```bash
npm i -g vercel   # one-time
vercel            # deploy from repo root
```

---

## Key Conventions for AI Assistants

1. **No build tools** — Do not add `package.json`, bundlers, or transpilers unless explicitly asked.
2. **Single file for styles** — Keep all CSS in `index.html`. Do not create separate `.css` files.
3. **Global data** — The vocabulary array must remain on `window.VOCABULARY`. Do not refactor it to ES modules or imports.
4. **Re-render pattern** — After any state change, call the relevant `render*()` method followed by `renderStats()`. Do not attempt partial DOM updates.
5. **localStorage only** — There is no backend. All persistence uses `localStorage`. Do not introduce fetch calls to external APIs.
6. **Category strings** — Use the four exact category strings when adding or filtering words.
7. **Service worker versioning** — Bump `CACHE_NAME` in `sw.js` whenever any cached asset changes, otherwise users may see stale content.
8. **CSS variables** — Always use `var(--primary)`, `var(--secondary)`, etc. for brand colors.
9. **No test suite** — There are no automated tests. Verify changes by opening the app in a browser.
10. **word object shape** — Every entry in `window.VOCABULARY` must have exactly `{ word, meaning, category }`.
