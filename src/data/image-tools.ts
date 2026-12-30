// Source inventory and original page-specific drafts. See docs/IMAGE-TOOLS-ROADMAP.md.
type ImageTool = {
  slug: string;
  title: string;
  reference: string;
  status: 'available' | 'planned';
  description: string;
  intro: string;
  steps: readonly string[];
  checks: readonly string[];
};
export const imageTools: readonly ImageTool[] = [
  {
    "slug": "resize-image",
    "title": "Resize Image",
    "reference": "/",
    "status": "available",
    "description": "Resize a still image by exact pixel dimensions or percentage.",
    "intro": "",
    "steps": [],
    "checks": []
  },
  {
    "slug": "bulk-resize",
    "title": "Bulk Image Resizer",
    "reference": "/bulk-resize",
    "status": "available",
    "description": "Resize multiple images to consistent dimensions while keeping each original intact.",
    "intro": "A folder of product photos often needs the same maximum width, even when the originals have different shapes. A batch tool should let you choose whether to preserve those individual proportions or apply an exact size.",
    "steps": [
      "Select multiple supported files and review their individual sizes.",
      "Choose a shared size or percentage and an aspect-ratio policy.",
      "Review the output list, identify failures and download the successful files together."
    ],
    "checks": [
      "Mixed landscape and portrait images; duplicate filenames; invalid and oversized files in a batch.",
      "A maximum batch count, decoded-pixel budget and recoverable partial failures."
    ]
  },
  {
    "slug": "compress-image",
    "title": "Compress Image",
    "reference": "/image-compressor",
    "status": "available",
    "description": "Reduce an image's file size with quality or a target KB setting.",
    "intro": "",
    "steps": [],
    "checks": []
  },
  {
    "slug": "crop-image",
    "title": "Image Cropper",
    "reference": "/crop-image",
    "status": "available",
    "description": "Crop an image by selecting a rectangular area and removing unwanted edges.",
    "intro": "Cropping differs from resizing: it discards the part outside the chosen rectangle rather than scaling all of the original pixels. For a profile photo, a square crop can keep the main subject without stretching the face.",
    "steps": [
      "Choose a still image and see the full original.",
      "Select or enter crop coordinates, optionally constrain the aspect ratio.",
      "Preview the retained area and download an image with the resulting dimensions."
    ],
    "checks": [
      "Clamp crop coordinates to image bounds; reject zero-size selections.",
      "Provide keyboard-operable precision controls, orientation handling and transparency checks."
    ]
  },
  {
    "slug": "flip-image",
    "title": "Flip Image",
    "reference": "/flip-image",
    "status": "available",
    "description": "Mirror an image left to right or top to bottom.",
    "intro": "A horizontal flip swaps the left and right sides, while a vertical flip swaps the top and bottom. Text and directional symbols also become mirrored, so check the result before using it.",
    "steps": [
      "Choose an image.",
      "Select horizontal or vertical flip, with reset and preview.",
      "Review orientation and download the new copy."
    ],
    "checks": [
      "Asymmetric pixel fixture for both directions and double-flip restoration.",
      "Preserve dimensions and transparency where the format supports it."
    ]
  },
  {
    "slug": "rotate-image",
    "title": "Rotate Image",
    "reference": "/rotate-image",
    "status": "available",
    "description": "Turn an image through 90°, 180° or 270° to correct its orientation.",
    "intro": "A quarter-turn changes a landscape photo to portrait by swapping width and height. A half-turn keeps the dimensions but reverses top and bottom.",
    "steps": [
      "Choose an image and review the decoded orientation.",
      "Select clockwise or counterclockwise quarter-turns or a half-turn.",
      "Review the resulting dimensions and download."
    ],
    "checks": [
      "Test asymmetric images at all three angles and EXIF orientation.",
      "Verify swapped dimensions and transparent backgrounds."
    ]
  },
  {
    "slug": "image-enlarger",
    "title": "Image Enlarger",
    "reference": "/image-enlarger",
    "status": "available",
    "description": "Enlarge a photo by increasing pixel dimensions, without claiming to restore lost detail.",
    "intro": "A 300 × 200 image enlarged to 600 × 400 has four times as many pixels, but the new pixels are estimated from the source. Fine detail that was absent cannot be recovered by ordinary resampling.",
    "steps": [
      "Choose the original still image.",
      "Enter scale or target dimensions, preserving aspect ratio by default.",
      "Compare original and enlarged image, then download."
    ],
    "checks": [
      "Reject excessive output dimensions; compare interpolation on text and photos.",
      "Do not claim AI reconstruction or lossless enlargement."
    ]
  },
  {
    "slug": "color-picker",
    "title": "Image Color Picker",
    "reference": "/color-picker",
    "status": "available",
    "description": "Inspect the color of a specific pixel in an image.",
    "intro": "A sampled pixel can help you match a photo's background to a graphic. A color near a shadow or anti-aliased edge may differ from a neighboring pixel, so the exact position matters.",
    "steps": [
      "Choose an image and inspect it in a zoomable preview.",
      "Select a pixel with pointer or keyboard-accessible coordinates.",
      "Read HEX, RGB and alpha values, and copy the chosen color."
    ],
    "checks": [
      "Known-color fixture, zoom and scaled coordinate mapping; transparent pixels.",
      "Keyboard sampling and accessible status without relying on color alone."
    ]
  },
  {
    "slug": "collage-maker",
    "title": "Photo Collage Maker",
    "reference": "https://www.photojoiner.net/",
    "status": "available",
    "description": "Arrange multiple photographs into one composed image.",
    "intro": "A simple two- or four-photo grid can be useful for before-and-after pictures. The output canvas needs a deliberate size, spacing, and background; cropping each photo into a slot may hide part of its subject.",
    "steps": [
      "Select several images and a grid layout.",
      "Set layout size, spacing, background and image fit.",
      "Preview all slots and export the combined image."
    ],
    "checks": [
      "Test mixed image shapes, ordering, slot fit and transparent backgrounds.",
      "Cap total decoded pixels and canvas size; preserve source files."
    ]
  },
  {
    "slug": "resize-jpg",
    "title": "Resize JPG",
    "reference": "/resize-jpg",
    "status": "available",
    "description": "Change the pixel dimensions of a JPEG photograph.",
    "intro": "JPEG is a common format for camera photos and application uploads. Resizing creates a newly encoded JPEG; the original file's compression history matters, and the output will not necessarily be smaller.",
    "steps": [
      "Choose a JPEG file verified by its header.",
      "Enter width and height or a percentage, with aspect lock.",
      "Set JPEG quality and review the resulting dimensions and bytes."
    ],
    "checks": [
      "JPEG-only input validation; EXIF orientation; progressive JPEG fixture.",
      "Test actual JPEG output, quality setting and aspect-ratio rounding."
    ]
  },
  {
    "slug": "resize-png",
    "title": "Resize PNG",
    "reference": "/resize-png",
    "status": "available",
    "description": "Change the dimensions of a still PNG image while retaining transparency.",
    "intro": "PNG is often used for screenshots, icons and graphics with transparent areas. Scaling a sharp graphic can soften edges. Keep the original when small text or pixel-perfect artwork matters.",
    "steps": [
      "Choose a still PNG.",
      "Set new pixel dimensions or a percentage.",
      "Preview edges and transparency, then export PNG."
    ],
    "checks": [
      "Reject animated PNG; verify alpha values in decoded output.",
      "Use valid dimensions and handle tiny, high-resolution and transparent images."
    ]
  },
  {
    "slug": "resize-webp",
    "title": "Resize WebP",
    "reference": "/resize-webp",
    "status": "available",
    "description": "Change the dimensions of a still WebP image.",
    "intro": "A WebP image may be lossy or lossless and can include transparency. Browser encoding capabilities differ, so the actual output type should be checked instead of trusting a filename.",
    "steps": [
      "Choose a still WebP image.",
      "Set target dimensions with optional aspect lock.",
      "Preview and encode a new WebP if the browser supports it."
    ],
    "checks": [
      "Reject animated WebP; test VP8, VP8L and extended headers.",
      "Verify output MIME, transparency and unsupported-encoder errors."
    ]
  },
  {
    "slug": "crop-jpg",
    "title": "Crop JPG",
    "reference": "/crop-jpg",
    "status": "available",
    "description": "Remove the edges of a JPEG photograph without stretching it.",
    "intro": "A crop can remove a distracting object from the frame or select a portrait area. A 1,200 × 800 photo cropped to 800 × 800 retains a square section; it does not squeeze the entire picture into a square.",
    "steps": [
      "Select the JPEG and confirm its orientation.",
      "Choose crop bounds or an aspect ratio.",
      "Review the rectangular result and export a JPEG."
    ],
    "checks": [
      "JPEG validation, EXIF orientation and crop-coordinate mapping.",
      "Check pixel bounds, quality and actual exported dimensions."
    ]
  },
  {
    "slug": "crop-png",
    "title": "Crop PNG",
    "reference": "/crop-png",
    "status": "available",
    "description": "Select a specific rectangular part of a still PNG graphic.",
    "intro": "For screenshots or logos, cropping can remove a blank border without scaling the retained pixels. Transparent edges should remain transparent, rather than being replaced with a background color.",
    "steps": [
      "Choose a still PNG and inspect its full dimensions.",
      "Set crop bounds using precise coordinates or a drag selection.",
      "Preview retained transparency and download PNG."
    ],
    "checks": [
      "Reject APNG; verify alpha preservation and exact retained pixels.",
      "Keyboard controls, clamped crop bounds and no zero-size output."
    ]
  },
  {
    "slug": "crop-webp",
    "title": "Crop WebP",
    "reference": "/crop-webp",
    "status": "available",
    "description": "Crop an individual still WebP image to a smaller rectangle.",
    "intro": "A crop changes framing and reduces the number of pixels, but its encoded size depends on the retained content and compression. Do not assume a smaller crop will meet a particular KB limit.",
    "steps": [
      "Select a still WebP.",
      "Define the crop region and review the retained image.",
      "Export WebP at a supported quality level."
    ],
    "checks": [
      "Animated input rejection, crop-coordinate accuracy, alpha and MIME checks.",
      "Handle missing WebP output encoder without misleading extension."
    ]
  },
  {
    "slug": "compress-jpeg",
    "title": "JPEG Compressor",
    "reference": "/compress-jpeg",
    "status": "available",
    "description": "Compress a JPG or JPEG by adjusting encoding quality or an optional KB goal.",
    "intro": "For photographs, lower JPEG quality can reduce bytes at the cost of detail and compression artifacts. A photo already compressed at low quality may not get smaller when re-encoded at a higher setting.",
    "steps": [
      "Choose a JPEG and inspect its original byte size.",
      "Select quality or an approximate target; keep dimensions unless explicitly allowed.",
      "Compare actual bytes and detail, then save the JPEG."
    ],
    "checks": [
      "Test already optimized JPEG, impossible targets, EXIF orientation and quality bounds.",
      "Verify actual JPEG output bytes and truthful target success message."
    ]
  },
  {
    "slug": "png-compressor",
    "title": "Compress PNG",
    "reference": "/png-compressor",
    "status": "available",
    "description": "Compress PNG losslessly or aim for a target KB by reducing colors, with dimensions retained by default.",
    "intro": "PNG stores image pixels losslessly. Browser re-encoding may not shrink an optimized original, and lowering a generic quality slider will not compress PNG. Reducing dimensions changes the pixels and needs explicit permission.",
    "steps": [
      "Choose a still PNG and compare its original file size.",
      "Choose exact lossless optimization or Target KB with optional color reduction, and allow smaller dimensions only if needed.",
      "Inspect transparency and actual bytes before saving."
    ],
    "checks": [
      "Reject APNG, preserve transparent pixels and report larger outputs honestly.",
      "No guarantee of smaller size; test target miss and opted-in resize."
    ]
  },
  {
    "slug": "gif-compressor",
    "title": "Compress GIF",
    "reference": "/gif-compressor",
    "status": "available",
    "description": "Losslessly optimize static and animated GIF files while keeping frames, timing, transparency and looping intact.",
    "intro": "A GIF stores frame pixels, timing, transparency and loop settings. This tool recompresses LZW frame data losslessly in a local browser worker, with optional comment removal, and keeps the original if no smaller output is found.",
    "steps": [
      "Choose a static or animated GIF (up to 12 MB, 4 MP canvas and 120 frames).",
      "Optionally enable GIF comment removal if you do not need embedded notes.",
      "Compress, compare the original and output playback and bytes, and download."
    ],
    "checks": [
      "Preserves frame count, delays, disposal methods, transparency, palettes and loop extensions.",
      "Rejects damaged, oversized or unsupported plain-text GIF blocks; never flattens animation."
    ]
  },
  {
    "slug": "background-removal",
    "title": "Background Remover",
    "reference": "Owner-approved local background remover",
    "status": "available",
    "description": "Remove backgrounds from clearly visible people, pets or objects using local models, then inspect and download a transparent PNG.",
    "intro": "",
    "steps": [],
    "checks": []
  }
] as const;
