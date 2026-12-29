# Photo Resizer — independent development preview

A new static Astro + Tailwind CSS project. No relationship to the existing AI Free Calculator checkout. No domain, tracking, advertising, real upload service or deployment configured.

## Run on Windows
```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run preview
```

The dev command prints the localhost URL. The production build is static in `dist/`.

## Route plan
- `/` home; `/tools/image-tools/`, `/tools/convert/`, `/tools/pdf-tools/`, `/tools/photo-presets/`, `/tools/ai-editing/` are real category hubs.
- `/guides/` starter educational content.
- `/about/`, `/contact/`, `/privacy/`, `/terms/`, `/disclaimer/`, `/editorial-guidelines/` draft informational pages.
- Future verified tools: `/tools/<category>/<tool-slug>/`. Roadmap list only until implemented; no links to nonexistent tool pages.

## Launch gates
Every page has noindex,follow. The crawler is allowed to see noindex; robots.txt is not a substitute for noindex. No canonical pointing to a fake domain and no sitemap yet. Set the real approved public URL and monitored contact address in src/config/site.ts, configure Astro's site URL, add self-referencing canonicals and a sitemap of only complete indexable pages, then explicitly review and remove noindex solely for approved pages. Never index fake or incomplete tools. Update privacy/terms/disclaimer and actual processor disclosures, verify hosting/consent requirements, test all routes and mobile accessibility. Add ads only after actual policy compliance and approval; no AdSense account or approval implied.

Plan: implement Resize Image first, then Compress/Crop, then conversion and PDF utilities, presets, and finally optional AI only with verified technology and licensing. Follow DESIGN.md, CONTENT-GUIDE.md, AGENTS.md. No automatic deployment.

## Worldwide localization plan
English first: US, UK, Canada, Australia and international users. Then add Hindi, Urdu, Bangla and Spanish when complete translations of the working tool, messages, examples and guidance are tested. Localize measurements and date conventions where relevant. Country-specific exam and application photo presets for India, Pakistan and Bangladesh must cite current official portal requirements, never assume one universal rule. Do not create thin pages for every possible KB or pixel number; consolidate into configurable tools with genuinely useful content. PDF-to-image has one future canonical route /tools/pdf-tools/pdf-to-images/; the conversion hub can refer to that same tool without creating another route.
