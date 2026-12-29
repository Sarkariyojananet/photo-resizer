---
name: photo-frontend-design
description: Construct or refine Photo Resizer Astro pages and browser tools using the existing responsive layout and light/dark theme.
---

# Photo Resizer interface design

Read DESIGN.md, existing global.css, BaseLayout and the nearest working category/tool page before editing.

- Preserve the approved header, footer, palette and layout. Prefer the established teal accents, surface tokens and existing typography under light, dark and system settings.
- Start with a clear task: file selection, real controls, visible preview/result, a distinct download action, and factual help. Use restrained whitespace and consistent headings; avoid generic decorations or unnecessary animations.
- Use responsive grid layouts with min-width:0 on children, accessible labels and buttons, usable touch targets, error/status regions, and meaningful disabled states.
- Do not color-transform a user's actual preview or exported image when switching interface theme. Checkerboards are display backgrounds only.
- Keep tool work local on the browser, without paid APIs, upload backend, unnecessary dependencies, third-party trackers or fake controls.
- Test actual visual output in both light and dark, at 360/390/768/1280px and document any narrow-screen adjustment. Review screenshots, verify text contrast and preserve long filenames.

References: https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md and project DESIGN.md. Original project-specific design checklist; do not fetch third-party scripts.
