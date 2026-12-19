# Full SEO Audit Report — `https://predator.raunakm.xyz`

**Audit Date:** 2026-12-20  
**Scope:** `full-site` — Crawled and analyzed the live production site `https://predator.raunakm.xyz` across its sitemap-declared routes (`/`, `/compare`, `/insights` → `/login`), `/robots.txt`, `/sitemap.xml`, `/llms.txt` (resolved by `[playlistId]`), and `/preview.png`.  
**Business Type Detected:** SaaS / Web Application (**Playlist Predator** — YouTube playlist analyzer, side-by-side playlist comparison, and progress tracker).

---

## A) Audit Summary

- **Overall SEO Health Score:** **17 / 100** *(Critical band: 0–29; Score confidence: **Low** — Performance/CWV excluded due to Google PageSpeed Insights API rate limiting)*
- **Top 3 Critical Issues:**
  1. **Soft 404 / Index Bloat on `[playlistId]` (`Critical`, `Confirmed`):** Non-existent paths (such as `/llms.txt`) are caught by the dynamic `[playlistId]` route and return `HTTP 200` with `<meta name="robots" content="index, follow"/>` and a self-referencing canonical while rendering `"Unable to load playlist — Video not found"`.
  2. **Sitemap Redirect Mismatch (`Critical`, `Confirmed`):** `sitemap.xml` lists `https://predator.raunakm.xyz/insights`, which redirects to `https://predator.raunakm.xyz/login` (a path explicitly disallowed in `robots.txt`).
  3. **Severe Thin Content & Missing H1 on `/compare` (`Critical`, `Confirmed`):** Homepage has **17 words** and zero `<h2>–<h6>` tags; `/compare` has **61 words** and zero `<h1>–<h6>` tags.
- **Top 3 Opportunities:**
  1. **Fix `[playlistId]` 404/noindex handling & clean `sitemap.xml`:** Immediately eliminates Soft 404s and mixed crawl signals (`Quick win`).
  2. **Add `public/llms.txt` & explicit AI crawler rules:** Prevents `/llms.txt` from returning an error page to AI agents and improves GEO readiness (`Quick win`).
  3. **Expand on-page copy, headings, and route-specific metadata:** Adding structured `<h1>`/`<h2>` sections, 300+ words of helpful copy, and per-route Open Graph / JSON-LD unlocks non-branded search traffic (`Strategic`).

---

## Category Score Breakdown

| Category | Weight | Score | Confidence | Key Drivers |
| --- | --- | --- | --- | --- |
| Technical SEO | 25% | 5 / 100 | Confirmed | Strong HTTPS/headers (+), penalized by Soft 404 on `[playlistId]` (−15), sitemap `/insights`→`/login` redirect (−15), `/login` `index, follow` (−5), missing CSP/HSTS `includeSubDomains` (−5), unmanaged AI crawlers (−5) |
| Content Quality | 20% | 15 / 100 | Confirmed | Clear H1 value prop & clean readability (+), penalized by severe thin content of 17–61 words (−15) and missing E-E-A-T/feature copy (−10) |
| On-Page SEO | 15% | 9 / 100 | Confirmed | Unique titles/descriptions (+), penalized by missing `<h1>` on `/compare` (−15), no `<h2>–<h6>` (−5), short 17-char homepage title (−5), duplicate OG tags (−5), shallow internal linking (−5) |
| Schema / Structured Data | 15% | 40 / 100 | Confirmed | Valid `SoftwareApplication` JSON-LD (+), penalized by identical schema across all routes (−5) and missing `author`/`featureList`/`BreadcrumbList` (−5) |
| Performance (CWV) | 10% | Insufficient data | Hypothesis | `157ms` TTFB and font preload observed, but `pagespeed.py` hit Google API rate limit |
| Image Optimization | 10% | 40 / 100 | Confirmed | `next/image` with explicit `width`/`height` and `200 OK` `/preview.png` (+), penalized by empty `alt=""` & `loading="lazy"` on logo (−5) and missing `og:image:width`/`height` (−5) |
| AI Search Readiness (GEO) | 5% | 0 / 100 | Confirmed | Concise `SoftwareApplication` description (+), penalized by `/llms.txt` returning Soft 404 HTML (−15), unmanaged AI crawlers (−5), and thin citable copy (−5) |

---

## B) Findings Table

| Area | Severity | Confidence | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- | --- |
| Technical SEO | 🔴 Critical | Confirmed | Dynamic `[playlistId]` route returns HTTP 200 with `index, follow` and self-canonical on non-existent paths (Soft 404). | `GET /llms.txt` returned HTTP 200 HTML with `"Unable to load playlist — Video not found"`, `<meta name="robots" content="index, follow"/>`, and `<link rel="canonical" href="https://predator.raunakm.xyz/llms.txt"/>`. | Return HTTP 404 via Next.js `notFound()` when a playlist/video is not found, or set `robots: { index: false, follow: false }` on error/invalid `[playlistId]` states. |
| Technical SEO | 🔴 Critical | Confirmed | `sitemap.xml` includes `/insights` which redirects to `/login` (disallowed in `robots.txt`). | `sitemap.xml` lists `https://predator.raunakm.xyz/insights`; `fetch_page.py` recorded redirect to `/login`; `robots.txt` has `Disallow: /login`. | Remove `/insights` from `sitemap.xml` if auth-gated, or serve a public indexable preview/landing page at `/insights`. |
| On-Page SEO | 🔴 Critical | Confirmed | `/compare` page has no `<h1>` heading or subheadings. | `parse_html.py` on `/compare` returned `h1: []`, `h2: []` through `h6: []`. | Add a keyword-rich `<h1>` (e.g., `"Compare YouTube Playlists Side by Side"`) and structured `<h2>` sections on `/compare`. |
| Content Quality | 🔴 Critical | Confirmed | Indexable pages have severe thin content (17 words on `/`, 61 words on `/compare`). | `parse_html.py` and `readability.py` measured `word_count: 17` on `/` and `61` on `/compare`. | Add concise feature explanations, supported URL formats, use cases, and an FAQ/how-it-works section (300+ words). |
| AI Search Readiness (GEO) | 🔴 Critical | Confirmed | Missing `/llms.txt` and `/llms-full.txt`; requests fall through to `[playlistId]` error HTML. | `llms_txt_checker.py` scored `5/100`; `curl /llms.txt` returned Next.js HTML with `"Video not found"`. | Add static `public/llms.txt` (and optionally `public/llms-full.txt`) following the `llms.txt` Markdown spec. |
| Technical SEO | ⚠️ Warning | Confirmed | `/login` page sets `meta robots` to `index, follow` despite being disallowed in `robots.txt`. | `parse_html.py` on `/login` returned `meta_robots: "index, follow"`. | Set `robots: { index: false, follow: false }` in Next.js metadata for `/login`. |
| Technical SEO | ⚠️ Warning | Confirmed | Missing `Content-Security-Policy` (CSP) header and HSTS `includeSubDomains` directive. | `security_headers.py` scored `85/100`, reporting missing CSP and `Strict-Transport-Security: max-age=63072000` without `includeSubDomains`. | Add a `Content-Security-Policy` header and append `includeSubDomains` to `Strict-Transport-Security`. |
| AI Search Readiness (GEO) | ⚠️ Warning | Confirmed | `robots.txt` does not explicitly manage AI crawlers. | `robots_checker.py` flagged 11 AI crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, etc.) inheriting `*`. | Explicitly declare `Allow`/`Disallow` rules for AI search and training bots in `robots.ts` / `robots.txt`. |
| On-Page SEO | ⚠️ Warning | Confirmed | Homepage `<title>` is very short (17 chars) and lacks target keywords; no `<h2>–<h6>` subheadings. | `parse_html.py` on `/` returned `title: "Playlist Predator"`, `h2: []` through `h6: []`. | Update homepage title to `"Playlist Predator — YouTube Playlist Analyzer & Progress Tracker"` and add `<h2>` sections. |
| On-Page SEO | ⚠️ Warning | Confirmed | Open Graph and Twitter tags are duplicated identically across `/compare` and `/login`. | `parse_html.py` on `/compare` and `/login` showed `og:title="Playlist Predator"` and `og:url="https://predator.raunakm.xyz"`. | Override `openGraph.title`, `openGraph.description`, and `openGraph.url` per route in Next.js metadata. |
| On-Page SEO | ⚠️ Warning | Confirmed | Shallow internal linking (average `2.0` internal links per page; `/compare` only links to `/`). | `internal_links.py` reported 4 pages crawled, `min=1`, `max=3`, `avg=2.0` links per page. | Add contextual cross-links between `/`, `/compare`, and public feature/help sections. |
| Schema / Structured Data | ⚠️ Warning | Confirmed | `SoftwareApplication` JSON-LD is identical on all routes and omits `author`, `featureList`, and `WebPage`/`BreadcrumbList`. | `parse_html.py` showed identical `SoftwareApplication` JSON-LD on `/`, `/compare`, and `/login`. | Enrich `SoftwareApplication` with `author` and `featureList`, and add route-specific `WebPage`/`BreadcrumbList` JSON-LD. |
| Image Optimization | ⚠️ Warning | Confirmed | Brand icon image has empty `alt=""` and `loading="lazy"`; missing `og:image` dimensions. | `parse_html.py` showed `apple-touch-icon.png` with `alt=""`, `loading="lazy"`; `social_meta.py` (`77/100`) flagged missing `og:image:width`/`height`. | Set `alt="Playlist Predator"` on the brand logo, remove `loading="lazy"` above the fold, and add `og:image:width`/`height` (`1200×630`). |
| Performance (CWV) | ℹ️ Info | Hypothesis | Core Web Vitals (LCP, INP, CLS) could not be measured due to PageSpeed Insights API rate limiting. | `pagespeed.py` exited with `"Error: Rate limited by Google API. Wait a few minutes or add an API key."` | Run PageSpeed Insights manually or with `GOOGLE_PAGESPEED_API_KEY` to verify LCP (`≤2.5s`), INP (`≤200ms`), and CLS (`≤0.1`). |

---

## C) Prioritized Action Plan

1. **Immediate Blockers (Fix Immediately):**
   - Return `notFound()` (HTTP 404) or `noindex, nofollow` in `[playlistId]` when no valid playlist/video is found.
   - Remove `/insights` from `sitemap.xml` (or make `/insights` publicly renderable without redirecting to `/login`).
   - Add `public/llms.txt` so `/llms.txt` serves structured Markdown instead of `[playlistId]` error HTML.
2. **Quick Wins (< 1 Day):**
   - Add `<h1>` and `<h2>` structure to `/compare`, and `<h2>` sections to `/`.
   - Set `robots: { index: false, follow: false }` on `/login`.
   - Expand homepage `<title>`, set route-specific `openGraph` metadata + `og:image:width`/`height`, and fix logo `alt` + `loading`.
   - Add explicit AI crawler rules to `robots.ts` / `robots.txt`.
3. **Strategic Improvements (1–2 Weeks):**
   - Expand `/` and `/compare` copy to 300+ words (features, supported YouTube URL formats, use cases, E-E-A-T signals).
   - Enrich `SoftwareApplication` JSON-LD with `author` and `featureList`, plus `BreadcrumbList` / `WebPage` per route.
   - Add `Content-Security-Policy` and HSTS `includeSubDomains`.

*(See [ACTION-PLAN.md](file:///Users/raunakmanna/Documents/Programming/NextJS/Playlist-Predator/ACTION-PLAN.md) for the full execution checklist.)*

---

## D) Unknowns and Follow-ups

- **Core Web Vitals (LCP, INP, CLS):** Unverified due to PageSpeed Insights API rate limiting. Re-run `pagespeed.py` with `GOOGLE_PAGESPEED_API_KEY` or check Chrome DevTools / PageSpeed Insights UI.
- **Public `[playlistId]` URLs:** No live public playlist IDs were tested in this crawl; verify how valid `/PL...` URLs render metadata (`<title>`, canonical, and JSON-LD) once indexed.
- **Visual / Mobile Layout:** Playwright visual capture was not executed; verify above-the-fold layout and mobile tap targets in a browser.

---

## Environment Limitations

- `pagespeed.py https://predator.raunakm.xyz --strategy mobile` failed after retries with: `Error: Rate limited by Google API. Wait a few minutes or add an API key.` Consequently, Performance (CWV) is marked `Insufficient data` (`Confidence: Hypothesis`) rather than estimated.
