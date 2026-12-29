# Photo Resizer design system
## Direction
A calm, useful desktop-and-mobile utility, not a replica of another website. Warm off-white canvas, white surfaces, deep teal ink, teal accent, muted green highlights; sensible whitespace, clear hierarchy. No promotional clutter or pretend controls. Original inline SVG illustrations only.
## Foundations
- Colors: ink #102c32, muted #53676b, accent #12685e, accent-dark #0e5249, paper #f7f8f4, line #d9e2df, mint #dff4e9. Focus #bd5b1c. Use text and icon together for states; never rely on color alone.
- Type: Segoe UI/system sans, sizes 12–16 body/support, 24–32 section, 36–60 hero; clear H1 then H2/H3. Paragraphs 65–75ch maximum.
- Layout: max width 1120px, 16px mobile gutters, 16px grid gaps, 8px spacing rhythm; card 16px radius, buttons 10px. Mobile-first grids from one to 2/3 columns, controls large enough to touch (aim 44px).
- Components: BaseLayout owns document metadata and site chrome; Header/Footer own links; CategoryCard and Icon provide consistent category visuals; shared theme in global.css. Tool page order: breadcrumb > H1 and specific purpose > real accessible tool > instructions > examples and limitations > relevant guides and FAQ.
- Interaction: keyboard-accessible native inputs/labels, visible focus, text error and live status, disabled download until a valid output, preserve original, clear loading/progress and retry. No drag/drop-only input, fake functional UI, coercive consent, advertisement disguises, or layout jumping. Respect reduced motion.
- Future ad slots only after actual review: do not place ads against upload/download buttons or confusingly similar controls. Reserve deliberate layout space if enabled.
- Verify at 360/390/768/1280 widths, keyboard and screen-reader names, contrast, zoom, no overflow. Test successful and invalid file workflows, downloads and memory bounds.

Inspired by the format of Google Stitch design-md guidance (not installed): https://github.com/google-labs-code/stitch-skills/blob/main/plugins/stitch-utilities/skills/design-md/SKILL.md
