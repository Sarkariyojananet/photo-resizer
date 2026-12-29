---
name: photo-seo-audit
description: Audit Photo Resizer page metadata, keyword intent, internal links, crawl directives, and launch readiness in the Astro source and built HTML.
---

# Photo Resizer SEO review

- Read docs/KEYWORD-MAP.md and docs/OWNER-TOOL-SCOPE.md. Use evidence-backed query intent; distinguish search volume, CPC, and estimated visits. Label unknown data as unknown.
- Each working tool must have a unique human-readable title and meta description accurately reflecting the workflow, one primary H1, meaningful explanatory headings, useful related links and no fabricated schema.
- Before publishing, crawl the built pages and detect broken internal links, duplicate metadata, misleading headings, unexpected redirect/404, and thin near-duplicate pages. Check mobile and desktop entrypoints.
- Draft routes remain noindex,follow until the owner explicitly approves launch and confirms the real domain. Never remove noindex, publish a sitemap/canonical for an invented domain, or submit URLs automatically.
- Do not make pages solely for keyword variants and size presets where one usable tool can serve them. For similar format-specific tools, differentiate intent and genuinely useful instructions.
- Compare observed implementation and rendered HTML; distinguish verified problems from hypotheses, prioritize fixes, and report limitations. No ranking, AdSense or index guarantees.

References: https://github.com/coreyhaines31/marketingskills/blob/main/skills/seo-audit/SKILL.md ; https://developers.google.com/search/docs/fundamentals/creating-helpful-content ; https://developers.google.com/search/docs/essentials/spam-policies. Project-specific checklist; not upstream code.
