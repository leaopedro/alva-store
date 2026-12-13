# Store brand configuration

The storefront's editable identity lives in [`apps/web/config/storefront-brand.ts`](../apps/web/config/storefront-brand.ts). Change the identity there to rebrand the shop:

- `name`, `location`, and `tagline` supply the shared header/footer, information pages, contact copy, metadata, and accessible logo labels.
- `logo.src`, `logo.width`, and `logo.height` select the replacement logo in `apps/web/public/brand/`; update `logo.alt` only if the computed name/location is not an accurate description. `assets.favicon` selects the browser-tab mark. `assets.campaign` and `assets.storefront` hold the editorial image paths, descriptions, and dimensions.
- `theme.colors` and `theme.typography` feed the CSS custom properties used by the storefront components, including campaign/editorial overlays. Keep text/brand contrast readable when changing the palette.
- `copy` holds the campaign, about, newsletter, and shared demo notices and disabled-action labels. Update brand-specific wording here when the store, locale, or tone changes. Product names and descriptions remain catalog data.

`apps/web/app/globals.css` and component CSS consume these properties rather than carrying their own palette/font choices. Replace the logo asset when changing identity; the current `alva.svg` is a fixed ALVA wordmark, so changing only the text value does not redraw the logo.

Product taxonomy, fixture product names/prices/images, and `ALVA_*` service environment variables are separate concerns. A storefront rebrand does not rename the private API/security configuration or imply that illustrative product data/media is approved for production.

The currently approved concept sheets and Palatino/Georgia fallback are for local fixture and Phase 1 visual acceptance only. They do not grant real merchandise-media rights or a font redistribution license.
