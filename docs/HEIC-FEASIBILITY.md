# HEIC to JPG feasibility (development-only)

Status: Removed per owner direction (29 December 2026). The `/tools/convert/heic-to-jpg/` route, controller, parser, tests and internal references were deleted with no redirect or alias. This historical note is kept solely to document the Windows decoding test and HEVC/LGPL distribution gate.

## Native browser check

Tested the official [libheif v1.23.7 example](https://raw.githubusercontent.com/strukturag/libheif/v1.23.7/examples/example.heic) (718,114 bytes; ISO BMFF major brand mif1, compatible brands mif1/heic/hevc) in fresh isolated browser profiles on the owner's Windows PC. Image data remained local to the test; the fixture is not included in this project.

| Native API | Chrome 159 | Edge 159 |
|---|---|---|
| createImageBitmap(HEIC Blob) | InvalidStateError: source image could not be decoded | InvalidStateError |
| HTMLImageElement.decode() | EncodingError: source image cannot be decoded | EncodingError |
| ImageDecoder.isTypeSupported('image/heic') | false | false |

Native HEIC support on Apple devices must be measured on actual Safari/macOS and Safari/iOS, not inferred from HEVC video playback. The implemented native-only converter tries the actual selected, validated HEIC file using createImageBitmap and HTMLImageElement decoding. Its top-of-page notice and file-specific error disclose native support limitations. No universal HEIC compatibility is advertised.

## Decoder distribution and budget gate

- [libheif-js](https://github.com/catdad-experiments/libheif-js) version 1.23.7 is available from the official npm registry (9,056,942 bytes unpacked, LGPL-3.0). [Upstream libheif 1.23.7](https://github.com/strukturag/libheif/releases/tag/v1.23.7) is a security release. Its open-source license and those of decoder dependencies do not independently resolve third-party HEVC patent rights.
- LGPL distribution requires appropriate notices, GPL/LGPL license texts and corresponding source/replacement or relinking arrangements according to the actual compiled artifact and integration. See [libheif-js license](https://github.com/catdad-experiments/libheif-js/blob/master/LICENSE), [libheif upstream](https://github.com/strukturag/libheif), [libde265 license](https://github.com/strukturag/libde265/blob/master/COPYING).
- HEVC patent pool [Access Advance FAQ](https://accessadvance.com/faq/) states that free downloadable HEVC software generally requires licensing; its [scope](https://accessadvance.com/topic-what-do-we-license/) includes HEVC decoder software and some cloud services. See also [MDN codec selection](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection) on HEVC royalties. Application-specific obligations depend on the actual use and jurisdictions; this is a release-risk finding, not a legal determination. An open-source license does not establish a universally zero-cost HEVC distribution arrangement.

Given the owner's zero-budget requirement, do not distribute an HEVC WASM decoder or promise a fully working public tool until applicable patent and open-source distribution requirements have been reviewed. No package files or third-party runtime assets were changed. The native-only route uses browser APIs, with no separately distributed HEVC decoder.

## Required future tests before activation

On actual supported Safari devices, decode rights-safe synthetic or official HEIC fixtures with known oriented dimensions, including a portrait iPhone-style file, normal landscape, malformed/truncated input, multiframe/sequence rejection, oversized dimensions and memory guards. Verify actual JPEG signature, decoded dimensions and representative pixels; verify quality setting, accurate size, cancellation, stale-result invalidation, clear unsupported-browser errors, mobile keyboard/accessibility and local-only processing. Distinguish original metadata and auxiliary images from the rasterized JPEG output. Confirm no external file upload, no per-use fee, and maintain draft noindex until owner launch approval. Do not add a redirect or fake available route.


## Native-only implementation and test record

- New files: src/pages/tools/convert/heic-to-jpg.astro, src/lib/heic-to-jpg.mjs, src/lib/heic-to-jpg-controller.ts, tests/heic-to-jpg.test.mjs.
- Input limit 20 MB, 8,192 px per side and 24 megapixels. Validate bounded HEIF box lengths, still HEVC compatible brands, primary image declaration, HEVC configuration and all declared spatial dimensions before decoding. Reject AVIF, recognized sequence brands and movie tracks. The native decoder determines the displayed image.
- Once decoded, show a reduced preview, preserve browser-decoded dimensions, flatten transparency against selected color, encode JPEG using canvas, verify JPEG signature and decoded dimensions, and enable the actual JPG download. Quality 10-100%. Release object URLs and discard cancelled or superseded operations.
- Eight focused Node tests passed, including malformed/incomplete and oversized containers, sequence rejection, extended box length, JPEG structural validation and safe filename.
- Real Chrome dev page checks at 360 and 1280 pixels passed: genuine official HEIC fixture reached native decoder and returned a clear unsupported-file/browser error; bogus HEIC rejected; no download enabled, no unhandled runtime exception, no horizontal overflow in light/dark themes, one H1 and noindex retained.
- A successful real HEIC-to-JPEG run has not been demonstrated on this Windows machine; the actual supported Safari/device flow requires the owner's manual positive test. Node tests do not establish successful native decoding. Do not represent unsupported-browser behavior as an all-browser working converter.
