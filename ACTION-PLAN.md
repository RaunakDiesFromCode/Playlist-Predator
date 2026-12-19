# SEO Action Plan — `https://predator.raunakm.xyz`

**Generated:** 2026-12-20  
**Target Site:** `https://predator.raunakm.xyz` (Playlist Predator)  
**Reference Report:** [FULL-AUDIT-REPORT.md](file:///Users/raunakmanna/Documents/Programming/NextJS/Playlist-Predator/FULL-AUDIT-REPORT.md)

---

## Priority 1 — Critical (Fix Immediately)

- [ ] **Fix Soft 404 on `[playlistId]` dynamic route** (`Quick win` | `Confirmed`)
  - **Issue:** Invalid paths (e.g., `/llms.txt`) resolve to `[playlistId]` and return `HTTP 200` with `index, follow` and a self-canonical while displaying `"Unable to load playlist — Video not found"`.
  - **Action:** Call Next.js `notFound()` when a playlist/video lookup fails, or return `robots: { index: false, follow: false }` in `generateMetadata` when `initialError` is present.
- [ ] **Fix `sitemap.xml` redirect mismatch on `/insights`** (`Quick win` | `Confirmed`)
  - **Issue:** `sitemap.xml` lists `/insights`, which redirects to `/login` (disallowed in `robots.txt`).
  - **Action:** Remove `/insights` from `sitemap.ts` / `sitemap.xml` if it requires authentication, or render a public indexable overview at `/insights`.
- [ ] **Add `public/llms.txt` (and optional `public/llms-full.txt`)** (`Quick win` | `Confirmed`)
  - **Issue:** `/llms.txt` currently falls through to `[playlistId]` and serves error HTML (`5/100` quality score).
  - **Action:** Create `public/llms.txt` starting with `# Playlist Predator`, a `> ` summary blockquote, and `##` sections linking to `/` and `/compare`.
- [ ] **Add `<h1>` and heading hierarchy to `/compare`** (`Quick win` | `Confirmed`)
  - **Issue:** `/compare` has zero `<h1>–<h6>` tags.
  - **Action:** Add a primary `<h1>` (e.g., `Compare YouTube Playlists Side by Side`) and supporting `<h2>` sections.
- [ ] **Resolve severe thin content on `/` (17 words) and `/compare` (61 words)** (`Strategic` | `Confirmed`)
  - **Issue:** Search engines lack sufficient textual context to rank `/` and `/compare` for non-branded queries.
  - **Action:** Add concise, scannable copy (300+ words) covering key features, supported YouTube URL formats, how progress tracking works, and comparison metrics.

---

## Priority 2 — High / Quick Wins (Fix Within 1 Week)

- [ ] **Set `noindex, nofollow` on `/login`** (`Quick win` | `Confirmed`)
  - **Action:** Update `/login` route metadata to `robots: { index: false, follow: false }`.
- [ ] **Optimize homepage `<title>` and add `<h2>` subheadings** (`Quick win` | `Confirmed`)
  - **Action:** Expand `<title>` from `"Playlist Predator"` (17 chars) to `"Playlist Predator — YouTube Playlist Analyzer & Progress Tracker"` (or similar 50–60 char title) and structure homepage sections with `<h2>`.
- [ ] **Make Open Graph & Twitter metadata route-specific** (`Quick win` | `Confirmed`)
  - **Action:** Override `openGraph.title`, `openGraph.description`, and `openGraph.url` in `/compare` metadata instead of inheriting homepage values.
- [ ] **Fix logo `alt` text, `loading`, and `og:image` dimensions** (`Quick win` | `Confirmed`)
  - **Action:** Set `alt="Playlist Predator"` on the brand icon, remove `loading="lazy"` on above-the-fold logo, and add `og:image:width` (`1200`) and `og:image:height` (`630`) for `/preview.png`.
- [ ] **Manage AI crawlers explicitly in `robots.txt`** (`Quick win` | `Confirmed`)
  - **Action:** Add explicit rules for `GPTBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`, `Bytespider`, and `CCBot` in `robots.ts` / `robots.txt`.

---

## Priority 3 — Medium / Strategic (Fix Within 1 Month)

- [ ] **Strengthen internal linking** (`Strategic` | `Confirmed`)
  - **Action:** Add contextual links between `/`, `/compare`, and any public feature/guide sections so every indexable page has 3+ relevant internal links.
- [ ] **Enrich JSON-LD structured data** (`Strategic` | `Confirmed`)
  - **Action:** Add `author` (`Person` linking to GitHub/site), `featureList`, and `screenshot` to `SoftwareApplication`, and emit route-specific `WebPage` / `BreadcrumbList` schema.
- [ ] **Harden HTTP security headers** (`Maintenance` | `Confirmed`)
  - **Action:** Add a `Content-Security-Policy` (CSP) header and append `includeSubDomains` to `Strict-Transport-Security`.

---

## Priority 4 — Verification & Follow-up

- [ ] **Measure Core Web Vitals (LCP, INP, CLS)** (`Hypothesis`)
  - **Action:** Re-run `pagespeed.py https://predator.raunakm.xyz --strategy mobile` with a `GOOGLE_PAGESPEED_API_KEY` (or test via PageSpeed Insights web UI) once rate limits clear.
- [ ] **Validate a live public `[playlistId]` URL**
  - **Action:** Test a real YouTube playlist ID route to confirm dynamic `<title>`, canonical, and `noindex`/indexation behavior.
