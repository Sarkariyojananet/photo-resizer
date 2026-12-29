# Photo Resizer — independent development preview

A new static Astro + Tailwind CSS project. No relationship to the existing AI Free Calculator checkout. No domain, tracking, advertising, server upload service or deployment configured. All six Resize & Enlarge tools, six Crop, Rotate & Flip tools, four Compress tools, Background Remover, Color Picker and Collage Maker process files locally in the browser. Background Remover downloads pinned same-origin model/runtime assets only after processing is started.

## Run on Windows
```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run preview
```

The dev command prints the localhost URL. The production build is static in `dist/`.

## Route plan
- `/` home; `/tools/image-tools/`, `/tools/convert/`, `/tools/pdf-tools/`, `/tools/photo-presets/` are real category hubs.
- `/guides/` starter educational content.
- `/about/`, `/contact/`, `/privacy/`, `/terms/`, `/disclaimer/`, `/editorial-guidelines/` draft informational pages.
- Future verified tools: `/tools/<category>/<tool-slug>/`. Working tools: resize-image, bulk-resize, image-enlarger, resize-jpg, resize-png, resize-webp, crop-image, crop-jpg, crop-png, crop-webp, rotate-image, flip-image, compress-image, compress-jpeg, png-compressor, gif-compressor, background-removal, color-picker and collage-maker under /tools/image-tools/. All 19 Image Tools routes are working. Image Convert has eleven browser-tested converters: Image Converter, JPG, PNG, GIF, WebP, WebP to PNG, WebP to JPG, PNG to JPG, PNG to SVG, SVG Converter and AVIF Converter. HEIC to JPG was removed per owner direction without a redirect. AVIF conversion is from AVIF to JPG, PNG or WebP only. See docs/AVIF-FEASIBILITY.md. All five Photo Presets tools work locally: exam-photo-resizer, signature-resizer, passport-style-photo, resize-to-fixed-kb and resize-to-fixed-pixels under /tools/photo-presets/. PDF Tools contains five working routes under /tools/pdf-tools/: compress-pdf, pdf-to-images, images-to-pdf, jpg-to-pdf and png-to-pdf. Read the PDF-specific mode limitations, especially when rasterizing a document. See docs/IMAGE-TOOLS-ROADMAP.md.

## Launch gates
Every page has noindex,follow. The crawler is allowed to see noindex; robots.txt is not a substitute for noindex. No canonical pointing to a fake domain and no sitemap yet. Set the real approved public URL and monitored contact address in src/config/site.ts, configure Astro's site URL, add self-referencing canonicals and a sitemap of only complete indexable pages, then explicitly review and remove noindex solely for approved pages. Never index fake or incomplete tools. Update privacy/terms/disclaimer and actual processor disclosures, verify hosting/consent requirements, test all routes and mobile accessibility. Add ads only after actual policy compliance and approval; no AdSense account or approval implied.

Follow the owner-approved roadmap in docs/OWNER-TOOL-SCOPE.md. Follow DESIGN.md, CONTENT-GUIDE.md, AGENTS.md. No automatic deployment.

## Worldwide localization plan
English first: US, UK, Canada, Australia and international users. Then add Hindi, Urdu, Bangla and Spanish when complete translations of the working tool, messages, examples and guidance are tested. Localize measurements and date conventions where relevant. Country-specific exam and application photo presets for India, Pakistan and Bangladesh must cite current official portal requirements, never assume one universal rule. Do not create thin pages for every possible KB or pixel number; consolidate into configurable tools with genuinely useful content. PDF-to-image has one future canonical route /tools/pdf-tools/pdf-to-images/; the conversion hub can refer to that same tool without creating another route.
