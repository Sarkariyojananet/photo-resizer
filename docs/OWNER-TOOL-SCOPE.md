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
