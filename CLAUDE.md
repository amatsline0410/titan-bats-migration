# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Shopify theme migrating the Titan Bats storefront (titanbats.com) onto Shopify's **Horizon 4.5.0** theme
(see `theme_info` in `config/settings_schema.json`). Horizon core files are kept intact and extended with a
custom Titan layer. There is no build step, no `package.json`, no `schemas/` source directory and no git
repo: the Liquid files, including their embedded `{% schema %}` JSON, are the source of truth.

**`AGENTS.md` is the authoritative authoring guide** (Liquid composition, schema ownership, CSS ownership and
subsetting, the `Component` framework, section rendering/hydration, accessibility, performance, verification).
Read it before editing; it is not repeated here.

## Commands

Shopify CLI is installed globally (`shopify`). Run from the repo root:

```sh
shopify theme check                      # lint the whole theme (Theme Check); no per-file mode, filter output by path
shopify theme dev --store <store>        # local preview with hot reload against a dev theme
shopify theme push --unpublished         # upload as a new unpublished theme
```

There is no test suite; verification is Theme Check plus previewing affected templates (see AGENTS.md
"Verification").

## Custom Titan layer (on top of Horizon)

Everything below is project-specific; anything not listed is stock Horizon.

**Custom sections** fall into families that share conventions:
- `titan-*` (page content ported from titanbats.com: FAQ, terms, privacy, coaches, team, cages, contact, media...).
- `collab-*` (the Titan × American Legion collaboration product page, used by
  `templates/product.brand-collaboration.json` and `templates/page.tbcxal-page.json`).
- Homepage/marketing sections: `hero-cinematic`, `category-tiles`, `about-collage`, `build-steps`, `process-steps`,
  `numbers-band`, `ticker-strip`, `testimonials`, `wood-species`, `product-favorites`, `header-nav`, `c-footer`,
  `announcement-marquee`, `page-hero`, `partner-form`, `partners-grid`, etc.

**Shared custom-section pattern** (follow it when adding or editing one):
1. Top `{% comment %} Section contract ... {% endcomment %}` that names the source page/mockup.
2. `{% liquid assign s = section.settings %}` and a unique color id, then
   `{% render 'contrast-override', ..., section_id: color_id, preset: 'content' %}` with the matching
   `color-custom-<id>` class on the root.
3. A `{% style %}` block scoped to `#shopify-section-{{ section.id }}` for per-instance custom properties and
   merchant fonts (`font_face`); static rules live in the section's single `{% stylesheet %}`.
4. Merchant-editable media with a bundled fallback: a setting-picked image first, else (often behind a
   `use_default_media` setting) an `asset_url` image such as `titan-*.webp` / `collab-*.webp` in `assets/`.
5. Optional decorative gutters via `{% render 'titan-side-mesh' %}` on a `titan-side-mesh-host` element.

`collab-*` sections additionally load bundled fonts (`collab-font-0..8.ttf`, `collab-playfair-*.ttf`) per
section instance unless `use_theme_fonts` is set, exposed as `--tc-heading-font` / `--tc-body-font` on `.tc-root`.

**Shared custom snippets** (style owners and helpers): `titan-native-section-styles`, `titan-section-heading`,
`titan-native-heading`, `titan-side-mesh`, `titan-collection-styles`, `titan-search-styles`,
`titan-not-found-styles`, `titan-certification-badge`, `titan-cages-image`, `collab-number`, `scroll-reveal`.
Consumers render the style-owner snippet themselves so section-rendering responses and deferred content carry its CSS.

**Custom JavaScript** is not in the `snippets/scripts.liquid` import map. Each feature module is loaded by its
owning section/snippet with `<script type="module" src="{{ 'x.js' | asset_url }}" fetchpriority="low">`
(`tb-header.js` ← `header-nav`, `tb-favorites.js` ← `product-favorites`, `titan-contact.js` ← `titan-contact`,
`cinematic-hero.js` ← `hero-cinematic`, `scroll-reveal.js` ← `snippets/scroll-reveal`). They import Horizon
modules via `@theme/*` (e.g. `@theme/component`, `@theme/scroll-container`) and each other via relative paths.

**Motion**: GSAP and ScrollTrigger ship as UMD bundles (`assets/collab-gsap.min.js`,
`assets/collab-ScrollTrigger.min.js`). Load them only through `assets/motion-library.js`
(`loadGsap()` / `loadMotion()`), which dedupes script injection across sections. Do not add other runtime
dependencies.

## Templates and config

- `templates/*.json`, `sections/*-group.json` and `config/settings_data.json` carry the "auto-generated"
  header: the Shopify theme editor may overwrite them. Keep section/block IDs stable, since saved merchant
  configuration is keyed on them.
- Alternate page templates (`page.<handle>-page.json`) map one-to-one to ported titanbats.com pages
  (FAQ, terms, privacy, team, coaches, media, affiliate, partners, wood-matters, the-beginning, etc.).
- `templates/search.bss.po.liquid` is a `{% layout none %}` JSON endpoint used by a third-party app (BSS);
  leave its output shape unchanged.
