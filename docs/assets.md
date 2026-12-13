# Asset inspection and provenance

Inspected by the orchestrator on 2026-12-10 before visual implementation. Source files remain unchanged. The published prototype has not been inspected in this execution; planning's failed access remains historical.

Re-inspected by the resumed orchestrator on 2026-12-11 before T10 dispatch: the complete PDF was rendered with available macOS `sips` (Poppler was unavailable) to `/private/tmp/alva-layout-reference.png` and visually opened. The campaign concept, both product/contact sheets and official logo raster were visually opened; the approved SVG was checked for its viewBox and self-contained vector structure. Local fixture derivatives/system fallback are reversible preparation only; the pending owner question concerns final visual/fallback acceptance, not an assertion of licensed launch media. No published-prototype inspection, new image generation or external asset sourcing is claimed.

The complete one-page `ALVA_Loja_Online.pdf` was rendered with macOS `sips -s format png` to a scratch PNG and visually inspected from header to footer. It shows the centered official logo, olive top strip, full-width coastal hero with model on the right/text left, yellow category strip, three-column nine-product collection, teal institutional block, newsletter and four-column footer. It is the desktop composition reference, not evidence of implemented interaction or a mobile layout.

| Source | Inspection and permitted preparation | Production limitation |
| --- | --- | --- |
| `ALVA_Logotipo_Vetorial.svg` | Read SVG structure; self-contained vector paths, official five-ray sun/ALVA lettering. Use without changing proportions. | Preserve approved identity; no redesign. |
| `ALVA_Logotipo_6000px_Areia.png` / `ALVA_Logotipo_6000px_Transparente.png` | Same 6000×4740 raster logo family; areia preview visually inspected. Prefer SVG for the site. | Large raster originals should not be downloaded as header assets. |
| `ALVA_Logotipo_Vetorial.pdf` | Official vector logo companion; use SVG as web source. | No need to reinterpret/reconstruct logo. |
| `Golden-hour tropical fashion on Praia do Rosa.png` | Visually inspected 1536×1024 campaign concept: model right, ocean/vegetation left. Matches the supplied layout hero. | Concept media; no claim that it depicts current merchandise. |
| `Brazilian resortwear and jewelry collection.png` | Visually inspected 1536×1024 contact sheet, 3 columns × 2 rows: Solar, Maré, Onda, Mata, Aurora, Lua concepts. Independent fixture derivatives can crop its six 512×512 cells. | Illustrative media/prices/materials only. Real product media and licensed launch rights remain O07/O10. |
| `Brazilian Coastal Boutique Summer Collection.png` | Visually inspected 1254×1254 contact sheet, 2×2 cells: bag, scarf, hat, store concept. Fixture derivatives can crop four 627×627 cells. | Store concept must be labeled illustrative and cannot imply a real photograph of ALVA property. |
| `ALVA’s sunny coastal brand identity.png` | Visually inspected 1536×1024 moodboard: palette, campaign, jewelry, packaging/store/beach concepts. | Reference only; retain specification's exact semantic tokens, not sampled approximate colors. |
| `ALVA Praia do Rosa beach logo.png` | Visually inspected 1536×1024 concept logo treatment. | Use the official vector logo, not this decorative rendering. |

`serif.otf` is absent. The specification's Georgia/Palatino system fallback needs owner acceptance for the fixture visual milestone; final font/media rights remain O10. No new images were generated or sourced externally. Cropping/format compression of supplied sheets must retain provenance and stay fixture-only until real assets are approved.

T10 prepared twelve optimized fixture WebP derivatives and a byte-identical official SVG copy. `scripts/prepare-fixture-assets.mjs` reproduces them; `apps/web/public/fixtures/provenance.json` maps each derivative to its supplied concept source/crop. Root inspected the complete source/diff and current 390/1440 home pixels after the worker's terminal result. Concept provenance is visible on hero and store image; these do not establish licensed launch merchandise or a real property photograph. A fresh web fetch of the published prototype failed again on 2026-12-11; no prototype inspection is claimed.
