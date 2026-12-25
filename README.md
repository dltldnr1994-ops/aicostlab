# AICostLab

Free, static calculators about AI subscription costs and free-plan limits, published at
<https://dltldnr1994-ops.github.io/aicostlab/>.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | AI Subscription Waste & API Break-Even Calculator, December 2026 price table, method, FAQ |
| `free-ai-limits.html` | Free AI file / PDF / audio limits cheat sheet plus a "where should I upload this" picker |
| `about.html` | Who runs the site, how the estimates are made, how to report a wrong price |
| `privacy.html` | Privacy policy, including advertising cookie disclosure |
| `terms.html` | Terms of use and estimate disclaimer |
| `404.html` | Not-found page |
| `sitemap.xml`, `robots.txt` | SEO files for the `dltldnr1994-ops.github.io/aicostlab` site |

Assets live in `assets/`: one stylesheet, a theme toggle, the calculator and the limits picker.
No frameworks, no external fonts, no analytics — the whole site is a handful of static files.

## Updating prices

1. Re-read each vendor's own pricing page (links are in the Sources section of each page).
2. Edit the `data-price` attribute of the matching plan checkbox in `index.html`, and the same
   figure in the price table on that page.
3. Update the API rates in `assets/calculator.js` (`RATES`) if per-token prices change.
4. Change the "Last checked" date on both tool pages, and `lastmod` in `sitemap.xml`.

## Local preview

Any static server works, for example:

    python3 -m http.server 8000

Then open <http://localhost:8000/>.

## Deployment

GitHub Pages serves the `main` branch root of this repository.
