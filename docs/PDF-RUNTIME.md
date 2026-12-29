# PDF runtime and release notes
The owner approved these five working PDF routes on 29 December 2026. They run on the client; no document upload, paid API, external CDN or backend conversion.

## Dependencies
- pdf-lib 1.17.1 (MIT): local PDF creation and structural rewriting, pinned in package.json and package-lock.json. Official source: https://github.com/Hopding/pdf-lib/releases/tag/v1.17.1
- pdfjs-dist 6.5.438 (Apache-2.0): official stable npm version, page renderer and reader. Official source: https://github.com/mozilla/pdf.js/releases/tag/v6.5.438
- PDF.js modern build requires current browser features; do not promise compatibility with outdated browsers. Official compatibility guidance: https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions
- Both package versions verified from npm. npm audit reported five pre-existing advisories in Astro's SVGO/css-select/css-what/domutils dependency chain; no PDF package advisory was reported in that audit. The suggested force fix would downgrade Astro to an incompatible major version; no unrelated downgrade applied. Recheck before launch.
- PDF.js worker is bundled as a same-origin module. The CMap, standard font, ICC and selected image decoder runtime assets under public/pdfjs-assets are verbatim copies of the pinned npm package, including licenses. No QuickJS scripting binaries are shipped. PDF-lib and bundled PDF dependency licenses are in the same public asset folder. Browser processing loads only required same-origin software assets.
- PDF tools are noindex during development; no invented canonical domain or sitemap. Do not deploy or index without owner release review.

## User-data handling
PDF to Images sends a selected byte buffer directly to a worker, not a URL. No viewer scripting or XFA, interactive annotation or form execution. Bounded file/page/pixel budgets, explicit cancellation, password-protected inputs rejected. Image-to-PDF tools validate the genuine input type and page geometry, make new files, maintain source order unless the user changes it, and report actual bytes and count. Compression has a non-raster structural mode and explicit image-only mode; the latter does not retain selectable text or advanced features. Signed, encrypted, active or form documents are outside compression scope. Never claim exact compression target, universal PDF compatibility or digital-signature preservation.

## Prelaunch checks
Recheck current package advisories, verify same-origin worker .mjs and .wasm MIME on hosting, verify standard font/CMap/ICC/decoder requests remain local, and check real mixed-language PDF samples on current desktop and mobile browsers. Preserve original documents and inspect exported pages. Keep the project zero-budget, without claims of guaranteed portal acceptance.
