# WasteMatch image provenance

The bundled industrial photos and hero artwork are AI-generated illustrations for WasteMatch. They do not depict actual offers, suppliers, premises, or transactions.

## Frontend assets

All ten assets under `frontend/public/images/` were generated from text prompts with OpenAI ImageGen for the public release. The prior design exports and image files were not used as generation inputs. Each output was cropped or resized to the existing dimensions and encoded as WebP.

| File                            | Generated subject                                             |
| ------------------------------- | ------------------------------------------------------------- |
| `hero-landscape.webp`           | Misty evergreen forest valley at dawn                         |
| `hero-circular-globe.webp`      | Moss-covered Earth with a translucent orbital ring            |
| `lifecycle-ring.webp`           | Circular arrow sculpture in moss and jade                     |
| `warehouse-surplus.webp`        | Industrial aisle with reclaimed pallets and surplus materials |
| `category-metals-steel.webp`    | Stacked sheet-metal offcuts                                   |
| `category-plastics-hdpe.webp`   | Pellets and clean plastic regrind                             |
| `category-wood-pallets.webp`    | Reclaimed wooden pallets                                      |
| `category-paper-cardboard.webp` | Stacked kraft cardboard                                       |
| `category-textiles-fabric.webp` | Fabric remnants and textile rolls                             |
| `category-other-glass.webp`     | Glass offcuts in a rack                                       |

## Demo material images

Images 01–36 in `backend/demo/assets/` retain the original ImageGen contact-sheet output described below. Images 37–42 are WebP derivatives of this release's six frontend category photos, in order of metals, plastics, wood, paper, textiles, and glass. Existing filenames and delivery paths are preserved.

## Redistribution and attribution

The project distributes these WasteMatch-generated assets in this repository under the project owner's publication authorization. The applicable OpenAI terms assign rights in output as between the user and OpenAI, subject to applicable law. This is a provenance record and does not designate the assets as public domain or grant a separate downstream license. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/)

The WasteMatch marks are project artwork. Inter and Manrope load from Google Fonts, with no bundled font binaries. The bundled Lucide notice is in [frontend/THIRD-PARTY-LUCIDE.txt](../../frontend/THIRD-PARTY-LUCIDE.txt). [Inter OFL](https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt) · [Manrope OFL](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt) · [Lucide license](https://lucide.dev/license)

## ImageGen prompt

> Photorealistic industrial inventory contact sheet for WasteMatch, exactly 6 columns by 6 rows of equal-sized independent rectangular 4:3 photographs, edge to edge, aligned to an exact uniform grid with NO text, NO separators, NO borders. Each tile has a centered main product, all clean dry nonhazardous surplus indoors with natural workshop lighting. Landscape 4:3 overall. Row 1 left to right: short stainless-steel sheet offcuts; aluminum extrusion offcuts; clean copper wire loops; mild steel plate strips; brass machining turnings; galvanized steel blanks. Row 2: HDPE granules in sacks; clean PVC pipe offcuts; LDPE packaging rolls; PP injection molding sprues; PET sheet offcuts; clean HDPE crates. Row 3: stacked heat-treated wood pallets; pine timber offcuts; plywood strips; dismantled wooden crate panels; hardwood blocks; clean sawdust in sack. Row 4: bundled cardboard boxes; kraft paper roll ends; carton board sheets; baled corrugated cardboard; corrugated divider pads; rolls of clean paper wrapping. Row 5: cotton fabric remnants; rolled canvas offcuts; denim fabric pieces; polyester trims; woven jute rolls; linen swatch pieces. Row 6: safe glass panel offcuts in rack; ceramic tile surplus boxes; rubber gasket rings; cork blocks; clean ceramic pavers; reusable packaging foam offcuts. No people, brands, labels, lettering, or watermark. Distinct composition and surfaces per tile, realistic commercial materials photography.
