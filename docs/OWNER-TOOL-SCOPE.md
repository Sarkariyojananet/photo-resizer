# Owner-selected tool scope (29 December 2026)

Owner's reference menu screenshots specify 26 image tools. Existing Background Remover is additionally requested as a separate Image Tools route. Keep these in the implementation queue. Do not create extra routes, add services, or spend money without owner direction. Removed pages must return 404, not redirect.

## Implementation order
1. Resize and enlarge: Image Resizer, Bulk Resize, Resize PNG, Resize JPG, Resize WebP, Image Enlarger.
2. Crop: Crop Image, Crop PNG, Crop WebP, Crop JPG.
3. Compress: Image Compressor, Compress JPEG, PNG Compressor, GIF Compressor.
4. Convert: Image Converter, SVG Converter, PNG Converter, JPG Converter, GIF Converter, HEIC to JPG, WebP to PNG, WebP to JPG, PNG to JPG, PNG to SVG.
5. More image tools: Rotate Image, Flip Image, and previously approved Background Remover.

All tools must process locally with no paid API or server-side processing. Verify actual outputs, browser support, unsupported inputs and memory limits. In particular, GIF animation must not be silently flattened; HEIC requires a verified browser decoder; genuine SVG conversion/rasterization/vectorization must clearly distinguish the operations and sanitize untrusted content. Format-specific routes are distinct jobs, not keyword-duplicated generic pages. Keep noindex until explicit launch review, humanize by practical editing guidance, and put keywords naturally in tool-specific titles, headings and copy.

PDF tools remain planned only, per owner decision on 29 December 2026. Do not implement them until specifically requested. Existing additional planned cards require owner direction before implementation.


29 December follow-up: owner approved the three Creative Image Tools (including Color Picker and Collage Maker) and the dedicated Image Convert category hub, using name "Image Convert" while retaining /tools/convert/. The twelve converter cards are explicitly plans only (the ten originally requested conversions, plus previously existing WebP and AVIF converter roadmap cards). Implement the individual tools only after the owner directs the next page; no PDF tool implementation or duplicate PDF route.

29 December 20:23 follow-up: owner approved the first five Image Convert tools (general Image Converter, JPG Converter, PNG Converter, GIF Converter, WebP Converter) as actual working pages. JPG/PNG/WebP converters accept verified still JPG, PNG or WebP when converting to a different supported format; GIF Converter accepts verified still images and creates a genuine single-frame GIF with palette/transparency limits, explicitly rejecting animation. The other seven entries remain planned, including HEIC and SVG-related tools, PNG to SVG, and AVIF. No PDF work.
29 December 20:31 follow-up: owner directed the five popular format-pair conversions: HEIC to JPG, WebP to PNG, WebP to JPG, PNG to JPG and PNG to SVG. The HEIC gate remains unresolved (see HEIC-FEASIBILITY.md); no public route or paid decoder should be added. SVG Converter (SVG rasterization) and AVIF Converter are separate planned tools, not part of this batch. PDF remains planned.
WebP to PNG, WebP to JPG, PNG to JPG and PNG to SVG are now implemented and verified with real browser downloads. Nine Image Convert tools are available, three remain planned.

29 December 20:37 follow-up: owner approved SVG Converter and AVIF Converter, and specifically requested the HEIC to JPG page for manual testing. HEIC uses only native browser decoding, marked Browser-limited pending positive test; no paid API or licensed HEVC redistribution. SVG Converter rasterizes supported static vector artwork and must reject active/external content. AVIF Converter must verify actual image output; do not ship an unreviewed/outdated codec or pretend a PNG is AVIF.

The SVG Converter and AVIF Converter are now operational with browser-verified outputs: SVG to PNG/JPG/WebP; AVIF to PNG/JPG/WebP. HEIC is the twelfth accessible conversion page but remains browser-limited pending successful manual test. No PDF or unrelated tool changes.

29 December 21:01 follow-up: owner directed complete removal of `/tools/convert/heic-to-jpg/` without any redirect or alias. Route, controller, parser, tests and internal links/cards were removed; remaining tools truthfully state HEIC is not supported.

29 December 21:09 follow-up: owner approved all five Exam & Photo Presets tools as complete working pages, with original useful content and SEO; no low-value or duplicate size-specific pages. Requirements are user-entered, not presented as universal official rules. All tools run locally without paid APIs. PDF remains planned only.

29 December 21:28: owner approved design and SEO of PDF Tools category only; retain all five PDF workflows as planned, no tool routes or PDF dependencies yet.

29 December 21:33: owner explicitly approved all five PDF tools as actual working browser-local pages. Implement real PDF compression, PDF page export, general and format-specific image-to-PDF conversions, with measured outputs, honest limitations, original useful SEO content, and no paid API. Earlier planned-only restriction is superseded for these five routes only.