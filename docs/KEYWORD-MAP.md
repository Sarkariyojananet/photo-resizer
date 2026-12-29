# Keyword research and route map — December 2026
Research supplied from independently observed public competitor estimates; not first-party analytics. Scores, visits, searches, CPC and ranking are different metrics. Search volumes are modeled monthly estimates, vary by provider/market/date, and close variants may represent overlapping clusters. Never add them or promise traffic/rank. CPC is not publisher revenue.

## Evidence and priority
- [Vaneform competitor estimate](https://vaneform.com/e/imageresizer-com), November 2026. Screenshot values 855.2K image resizer, 342.5K resize image, 255.9K photo resizer, 105.2K crop image, 100.3K compress image match estimated **visits**, not search volume. Provider-modeled monthly searches: respectively 648K, 467K, 160K, 187K, 443K. Market not independently confirmed. The screenshot CPC figures ($0.60, $0.44, $0.45, $0.54, $0.24 respectively) cannot be compared reliably without its source and geography.
- [Semrush website overview](https://www.semrush.com/website/imageresizer.com/overview/), November 2026, India. Reported 1.22M monthly searches each for image resizer, photo resizer, resize image (rank 1; CPC $0, $0.11, $0.09 respectively); photo compressor 823K (#5, $0.07); compress image 450K (#3, $0.07). These close variants overlap; treat as single intent groups.
- [Ahrefs-top competitor estimates](https://ahrefstop.com/websites/imageresizer.com), US, observed December 2026, modeled searches / competitor rank / visits: resize image 69K / #1 / 44.8K; image resizer 126K / #1 / 34.8K; image compressor 33K / #2 / 10.9K; image cropper 25K / #2 / 8.2K. Provider country shares of estimated search visits: India 64.4%, US 9.7%, Bangladesh 4.2%, Pakistan 3%. Not directly comparable with Vaneform.
- [KWS Trends India compress image](https://www.kwstrends.com/keywords/in/compress-image), observed December 2026: 50KB 82K/KD30/CPC $0.10, 100KB 67K/KD23/$0.16, 20KB 55K/KD21/$0.08, 200KB 33K/KD29/$0.06, 500KB 5.4K/KD27 (CPC unknown). Related compress jpeg 450K and jpg compress 250K. These estimates are overlapping, not additive. Target 500KB is supported by existing custom field, not a new route or preset.
- [KWS Trends India photo resizer](https://www.kwstrends.com/keywords/in/photo-resizer), observed December 2026: photo kb resizer 550K, pixel resizer 50K, resize image to 20kb 110K, photo resizer 50kb 18K, 100kb 15K. Size-in-KB belongs to Compress Image, not pixel-only Resize Image.
- [KWS Trends US image resizer](https://www.kwstrends.com/keywords/us/image-resizer), observed December 2026: bulk image resizer 2.4K/KD45/CPC $2.39, resize image online 9.9K, resize image dimensions 4K. 
- The Resize & Enlarge group is implemented; the Crop group is implemented; compression formats are implemented; next prioritize conversion per the owner scope. Exact KB presets are one feature of the compression page rather than separate pages. Unverified volumes are explicitly unknown.

## Route ownership
Root home represents the Photo Resizer brand and collection; Image Tools hub provides navigation, not a second generic resizer. Both are noindex during development. Only the general Resize Image page targets the resizing/pixels group; only Compress Image targets general byte-size reduction or KB queries. No meta keywords, doorway pages, duplicate size-specific pages or keyword stuffing. Format-specific pages require distinct tested functionality and useful content; if not, keep noindex or consolidate. Do not index any route until launch approval.

| Route beneath /tools/image-tools/ | Primary intent | Natural related phrasing (not mandatory words) | Priority/evidence |
|---|---|---|---|
| resize-image/ | Image resizer / resize image | photo resizer; resize image online; pixel resizer; resize image dimensions | Core; high reported demand; primary working page |
| bulk-resize/ | Bulk image resizer | resize multiple images; batch resize images | High intent; US 2.4K modeled |
| compress-image/ | Compress image / image compressor | photo compressor; photo KB resizer; compress image to 20KB, 50KB, 100KB or 200KB | Core plus target-size cluster; existing working page |
| crop-image/ | Crop image / image cropper | crop a photo; crop image online | Core; US image cropper 25K modeled |
| flip-image/ | Flip image | mirror image; horizontal flip; vertical flip | Specific intent; volume unknown |
| rotate-image/ | Rotate image | rotate photo; rotate image 90 degrees | Specific intent; volume unknown |
| image-enlarger/ | Image enlarger | enlarge image; increase image dimensions | Specific intent; volume unknown |
| color-picker/ | Image color picker | pick color from image; HEX RGB color | Specific intent; volume unknown |
| collage-maker/ | Photo collage maker | photo collage; image grid | Specific intent; volume unknown |
| resize-jpg/ | Resize JPG | JPEG resizer; change JPG dimensions | Format-specific; volume unknown |
| resize-png/ | Resize PNG | PNG resizer; PNG dimensions; resize with transparency | Format-specific; volume unknown |
| resize-webp/ | Resize WebP | WebP resizer; change WebP dimensions | Format-specific; volume unknown |
| crop-jpg/ | Crop JPG | JPEG cropper; crop JPEG | Format-specific; volume unknown |
| crop-png/ | Crop PNG | PNG cropper; crop transparent PNG | Format-specific; volume unknown |
| crop-webp/ | Crop WebP | WebP cropper; crop still WebP | Format-specific; volume unknown |
| compress-jpeg/ | Compress JPEG | compress JPG; JPG compress | High modeled India format cluster; working tool with distinct JPEG format workflow |
| png-compressor/ | PNG compressor | compress PNG; lossless PNG compression | Format-specific; volume unknown |
| gif-compressor/ | GIF compressor | compress animated GIF; reduce GIF file size | Distinct animation intent; volume unknown; verified animation-preserving lossless codec |
| background-removal/ | Image background remover | remove image background; transparent PNG; remove portrait background | Owner-approved working local tool; volume unknown, clear prominent subjects only |

## Editorial checks
Intent-first title and H1, user-friendly description, naturally written text with useful examples and limitations. Existing capabilities only; draft labels remain visible and metadata truthful. Avoid synonym repetition, fake promises, unsupported privacy claims or human-authorship assertions. No content written to hit an arbitrary keyword count. Verify all 31 pages and complete actual tool behavior before any launch.


## Image Convert category keyword intent (planned only)
- Category /tools/convert/: image converter / image convert / convert image format. Match the owner-facing category name "Image Convert". No claim that conversion is already available.
- Individual tasks: JPG converter / convert image to JPG, PNG converter / convert image to PNG, WebP converter, GIF converter, SVG converter, HEIC to JPG, WebP to PNG, WebP to JPG, PNG to JPG, PNG to SVG, AVIF converter. Search volumes and CPC for these tasks are unverified; don't invent metrics or publish placeholder pages for rankings.
- Keep raster-to-vector (PNG to SVG) distinct from SVG rasterization. HEIC/AVIF implementation must be gated by verified browser-supported output and licensing. PDF-to-image remains a link to the separate planned PDF category.

### First five working Image Convert routes
| Route | Primary intent | Related natural search terms | Scope |
|---|---|---|---|
| /tools/convert/image-converter/ | Image converter | convert image online; change image format | Working still JPG/PNG/WebP, different output format |
| /tools/convert/jpg-converter/ | JPG converter | convert image to JPG; JPEG converter | PNG/WebP to JPG, transparency compositing |
| /tools/convert/png-converter/ | PNG converter | convert image to PNG; preserve transparency | JPG/WebP to PNG |
| /tools/convert/gif-converter/ | GIF converter | convert image to GIF; single-frame GIF | Still JPG/PNG/WebP input; no video or animation creation |
| /tools/convert/webp-converter/ | WebP converter | convert image to WebP; web image format | JPG/PNG to WebP quality/alpha |
Volumes for these exact queries remain unverified. Use the corresponding real intent rather than repeating broad conversion phrases or video-to-GIF keywords.
### Dedicated format-pair converter intent (29 December)
| Route | Primary intent | Related natural search terms | Scope |
|---|---|---|---|
| /tools/convert/webp-to-png/ | WebP to PNG | convert WebP to PNG; keep transparent background | Strict still WebP input, PNG output; no animated input |
| /tools/convert/webp-to-jpg/ | WebP to JPG | convert WebP to JPEG; save WebP as JPG | Strict still WebP input, JPEG quality and background |
| /tools/convert/png-to-jpg/ | PNG to JPG | convert PNG to JPEG; PNG photograph to JPG | Strict still PNG input, JPEG quality and background |
| /tools/convert/png-to-svg/ | PNG to SVG | convert PNG to SVG vector; trace PNG logo | Genuine vector paths for suitable flat graphics, not embedded raster; limited exact or reduced palette |

Removed per owner direction (29 December 2026): `/tools/convert/heic-to-jpg/` (no redirect or alias).

Volumes and CPC are unverified. These are distinct source-to-target tasks, not ranking promises. Generic output-format pages cover flexible input; pair pages enforce the exact input and offer workflow-specific guidance. Keep noindex pending launch and review overlap before allowing indexing.
### Specialized conversion keyword intent
| Route | Primary intent | Related natural search terms | Scope |
|---|---|---|---|
| /tools/convert/svg-converter/ | SVG converter | SVG to PNG; SVG to JPG; rasterize SVG | Static, validated SVG geometry to raster output at chosen dimensions; no scripts or external assets |
| /tools/convert/avif-converter/ | AVIF converter | AVIF to JPG; AVIF to PNG; AVIF to WebP | Still AVIF decoded natively into verified common output formats; no output-to-AVIF claim |

Exact search volumes are unknown; maintain truthful task-specific language and noindex during development.
## Exam & photo presets category (29 December)
- /tools/photo-presets/: exam photo resizer, application photo preparation and signature resizer discovery. Five dedicated workflows are available, with links to existing Resize Image, Image Cropper, Compress Image and JPG Converter as supporting tools. Natural supporting terms: passport-style photo, photo dimensions, pixel size, target KB. Existing general resize and compression pages retain their core keyword ownership. No size-specific doorway pages; exact exam requirements must come from the official current notice. Search volumes and CPC for preset terms are unverified. Noindex remains until release review.

| Preset route under /tools/photo-presets/ | Primary intent | Related natural wording |
|---|---|---|
| exam-photo-resizer/ | Exam photo resizer | application photo dimensions; exam photo KB limit |
| signature-resizer/ | Signature resizer | resize scanned signature; signature crop |
| passport-style-photo/ | Passport-style photo crop | passport photo dimensions; passport-style framing |
| resize-to-fixed-kb/ | Resize image to a file-size range | photo size range; KB limit; minimum and maximum bytes |
| resize-to-fixed-pixels/ | Resize image to exact pixels | specified width and height; fit photo dimensions |

These are owner-selected, distinctly functional workflows. Exact search volume and CPC remain unverified. Do not create doorway pages for individual pixel/KB numbers, assert universal official rules, or allow indexing before launch review. The general resizing/compression pages retain broad keyword ownership.

## PDF Tools category (29 December)
- /tools/pdf-tools/: PDF tools discovery, PDF compression and PDF-to-image / image-to-PDF workflows. All five PDF workflows are now implemented and verified. Primary intents: compress PDF, PDF to images, images to PDF, JPG to PDF, PNG to PDF. Describe only tested PDF capabilities; do not invent keyword volumes/CPC. Cards link to the real corresponding PDF routes; no placeholder tools, noindex remains.

| Route under /tools/pdf-tools/ | Primary intent | Distinct user task |
|---|---|---|
| compress-pdf/ | Compress PDF | PDF file-size reduction, compare actual bytes and mode limitations |
| pdf-to-images/ | PDF to images | Export chosen PDF pages as still images |
| images-to-pdf/ | Images to PDF | Assemble mixed supported images in ordered PDF pages |
| jpg-to-pdf/ | JPG to PDF | Assemble genuine JPEG photos into a PDF |
| png-to-pdf/ | PNG to PDF | Assemble genuine PNG graphics and scans into a PDF |

Search volumes and CPC remain unverified. No broad ranking or universal document compatibility promises. Indexability stays off until launch review.