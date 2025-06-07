# Pizza Atelier asset guide

No artwork is bundled yet. The renderer draws every layer procedurally until real files are added.
`ASSET_MANIFEST.json` lists all 116 slots with their exact prompt and negative prompt.

## Rules shared by every asset
- **Camera:** strictly overhead (90 degrees), no perspective.
- **Light:** key light from the upper left (10 o'clock), shadow to the lower right. Keep it identical across all files so layers composite believably.
- **Format:** WebP with alpha (lossless or quality >= 90). Square canvas, 1:1.
- **Pizza-sized layers (crusts, sauces, cheeses, baking):** the circle must touch all four edges of the square. The engine scales it to the chosen size (S/M/L), so author at the large size.
- **Sauce:** circular, inset so it ends where the crust rim begins (about 88% of the crust radius for the classic rim).
- **Cheese:** `_shred` is the raw look, `_melted` the baked look. The engine cross-fades them while baking.
- **Crust:** `_raw` is pale dough, `_baked` is golden. The engine cross-fades and adds `baking/char_overlay.webp` near the burnt end.
- **Toppings:** one item per file, centered, filling about 80% of the 512px frame, 4 variants each (`name_1.webp` to `name_4.webp`). Items are rotated and scaled by the engine, so do not bake in a drop shadow beyond a very soft contact shadow.
- **Plates:** diameter equals 1.12 x the large pizza, centered.

## Workflow
1. Generate with the prompts from `ASSET_MANIFEST.json` (fixed seed per category keeps style consistent). Remove the background to get alpha.
2. Save to `public/assets/<category>/<file>`.
3. Set `"delivered": true` for that entry in `ASSET_MANIFEST.json` (re-running `node scripts/gen-assets.mjs` keeps the flags).
4. Reload. In dev mode the stage shows how many assets are still missing.

## Slots
| File | Purpose | Resolution | Alpha | View | Ratio |
|---|---|---|---|---|---|
| `crusts/classic_raw.webp` | classic crust, unbaked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `crusts/classic_baked.webp` | classic crust, perfectly baked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `crusts/thin_raw.webp` | thin crust, unbaked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `crusts/thin_baked.webp` | thin crust, perfectly baked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `crusts/thick_raw.webp` | thick crust, unbaked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `crusts/thick_baked.webp` | thick crust, perfectly baked | 2048x2048 | yes | top-down 90deg | 1:1 |
| `sauces/tomato.webp` | tomato sauce layer; circular, sized to sit inside the crust rim | 2048x2048 | yes | top-down 90deg | 1:1 |
| `sauces/bbq.webp` | bbq sauce layer; circular, sized to sit inside the crust rim | 2048x2048 | yes | top-down 90deg | 1:1 |
| `sauces/pesto.webp` | pesto sauce layer; circular, sized to sit inside the crust rim | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/mozzarella_shred.webp` | mozzarella raw shredded layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/mozzarella_melted.webp` | mozzarella melted layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/cheddar_shred.webp` | cheddar raw shredded layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/cheddar_melted.webp` | cheddar melted layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/parmesan_shred.webp` | parmesan raw shredded layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/parmesan_melted.webp` | parmesan melted layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/fourCheese_shred.webp` | fourCheese raw shredded layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `cheeses/fourCheese_melted.webp` | fourCheese melted layer | 2048x2048 | yes | top-down 90deg | 1:1 |
| `toppings/pepperoni_1.webp` | pepperoni sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/bacon_1.webp` | bacon sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/ham_1.webp` | ham sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/chicken_1.webp` | chicken sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/beef_1.webp` | beef sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/sausage_1.webp` | sausage sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/shrimp_1.webp` | shrimp sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/mushroom_1.webp` | mushroom sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/onion_1.webp` | onion sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/redOnion_1.webp` | redOnion sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/bellPepper_1.webp` | bellPepper sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/olive_1.webp` | olive sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/corn_1.webp` | corn sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/pineapple_1.webp` | pineapple sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/tomato_1.webp` | tomato sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/basil_1.webp` | basil sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/spinach_1.webp` | spinach sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/jalapeno_1.webp` | jalapeno sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/garlic_1.webp` | garlic sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/broccoli_1.webp` | broccoli sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/arugula_1.webp` | arugula sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/sunDriedTomato_1.webp` | sunDriedTomato sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/feta_1.webp` | feta sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `toppings/extraMozzarella_1.webp` | extraMozzarella sprite, variant 1 of 4 (rotate/shape differently per variant) | 512x512 | yes | top-down 90deg | 1:1 |
| `baking/char_overlay.webp` | Burn overlay for a full pizza: charred edge ring and dark leopard spots, transparent elsewhere. Faded in during overbake/burnt. | 2048x2048 | yes | top-down 90deg | 1:1 |
| `backgrounds/plate_dark.webp` | Plate seen from above for the dark theme. Pizza sits centered on it; plate diameter = 1.12 x the large pizza diameter. | 2048x2048 | yes | top-down 90deg | 1:1 |
| `backgrounds/plate_light.webp` | Plate seen from above for the light theme. Same geometry as the dark plate. | 2048x2048 | yes | top-down 90deg | 1:1 |

Every topping listed above has 4 variants (`_1` to `_4`); see the manifest for all 96 files.
