// Generates public/assets/ASSET_MANIFEST.json and ASSET_GUIDE.md.
// Run: node scripts/gen-assets.mjs
// Existing "delivered" flags are preserved so re-running never marks missing art as delivered.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const OUT = 'public/assets';
const STYLE =
  'photorealistic food photography, strictly top-down 90 degree overhead view, soft key light from upper left (10 o\'clock), gentle shadow falling to lower right, neutral studio color grading, sharp focus, high detail, isolated on transparent background';
const NEG =
  'perspective, tilted angle, side view, 3d render, cartoon, illustration, text, watermark, logo, hands, plate, table, background, blurry, oversaturated, multiple pizzas, cropped, deformed';

const entries = [];
const add = (category, file, purpose, size, prompt, extra = {}) =>
  entries.push({
    file: `${category}/${file}`,
    category,
    purpose,
    width: size,
    height: size,
    alpha: true,
    view: 'top-down 90deg',
    aspect: '1:1',
    prompt: `${prompt}, ${STYLE}`,
    negative: NEG,
    delivered: false,
    ...extra,
  });

const crusts = {
  classic: 'classic neapolitan style pizza dough disc with a soft puffy rim, no sauce no toppings',
  thin: 'thin crispy pizza dough disc with a narrow flat rim, no sauce no toppings',
  thick: 'thick pan style pizza dough disc with a tall fluffy rim, no sauce no toppings',
};
for (const [id, d] of Object.entries(crusts)) {
  add('crusts', `${id}_raw.webp`, `${id} crust, unbaked`, 2048, `${d}, pale raw dough, floury surface, perfectly circular filling the whole frame edge to edge`);
  add('crusts', `${id}_baked.webp`, `${id} crust, perfectly baked`, 2048, `${d}, golden brown baked crust with light leopard spots, perfectly circular filling the whole frame edge to edge`);
}
const sauces = {
  tomato: 'ladled red tomato pizza sauce spread in a spiral',
  bbq: 'glossy dark brown barbecue sauce spread on pizza dough in a spiral',
  pesto: 'bright green basil pesto spread on pizza dough with pine nut flecks',
};
for (const [id, d] of Object.entries(sauces)) add('sauces', `${id}.webp`, `${id} sauce layer; circular, sized to sit inside the crust rim`, 2048, `${d}, circular layer only, no crust, no toppings`);
const cheeses = {
  mozzarella: ['shredded fresh mozzarella strands', 'fully melted mozzarella with golden blisters'],
  cheddar: ['shredded orange cheddar strands', 'fully melted orange cheddar with small blisters'],
  parmesan: ['fine grated parmesan flakes', 'melted parmesan with golden crisp spots'],
  fourCheese: ['mixed shredded mozzarella cheddar parmesan and gorgonzola crumbles', 'melted four cheese blend with golden blisters and blue cheese veins'],
};
for (const [id, [shred, melt]] of Object.entries(cheeses)) {
  add('cheeses', `${id}_shred.webp`, `${id} raw shredded layer`, 2048, `${shred} evenly scattered in a circle, no crust, no sauce visible underneath`);
  add('cheeses', `${id}_melted.webp`, `${id} melted layer`, 2048, `${melt} in a circle with a few gaps showing nothing beneath, no crust`);
}
const toppings = {
  pepperoni: 'single round slice of pepperoni with glistening oil spots',
  bacon: 'single wavy cooked bacon strip',
  ham: 'single folded slice of pink ham',
  chicken: 'single grilled chicken chunk with grill marks',
  beef: 'small cluster of cooked ground beef crumbles',
  sausage: 'single slice of italian sausage with fennel seeds',
  shrimp: 'single peeled cooked curled shrimp',
  mushroom: 'single sliced button mushroom showing cap and stem',
  onion: 'few thin white onion ring pieces',
  redOnion: 'few thin red onion ring pieces',
  bellPepper: 'single curved bell pepper strip',
  olive: 'single sliced black olive ring',
  corn: 'single sweet corn kernel',
  pineapple: 'single pineapple chunk',
  tomato: 'single sliced fresh tomato round with seeds',
  basil: 'single fresh basil leaf',
  spinach: 'single baby spinach leaf',
  jalapeno: 'single sliced jalapeno ring with seeds',
  garlic: 'single thin slice of garlic',
  broccoli: 'single small broccoli floret',
  arugula: 'single arugula leaf',
  sunDriedTomato: 'single strip of sun-dried tomato',
  feta: 'single crumbled cube of feta cheese',
  extraMozzarella: 'single soft torn piece of fresh mozzarella',
};
for (const [id, d] of Object.entries(toppings))
  for (let v = 1; v <= 4; v++) add('toppings', `${id}_${v}.webp`, `${id} sprite, variant ${v} of 4 (rotate/shape differently per variant)`, 512, `${d}, centered, occupies about 80 percent of the frame, variation ${v}`, { subject: id });
add('baking', 'char_overlay.webp', 'Burn overlay for a full pizza: charred edge ring and dark leopard spots, transparent elsewhere. Faded in during overbake/burnt.', 2048, 'charred black burn spots and dark scorched ring on the outer edge of a circle, transparent in the middle, pizza oven char pattern');
add('backgrounds', 'plate_dark.webp', 'Plate seen from above for the dark theme. Pizza sits centered on it; plate diameter = 1.12 x the large pizza diameter.', 2048, 'matte charcoal ceramic plate with a subtle rim highlight, centered, empty');
add('backgrounds', 'plate_light.webp', 'Plate seen from above for the light theme. Same geometry as the dark plate.', 2048, 'white glazed ceramic plate with a soft rim, centered, empty');

// Preserve delivered flags that were set by hand
const manifestPath = `${OUT}/ASSET_MANIFEST.json`;
if (existsSync(manifestPath)) {
  const prev = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const flags = new Map((prev.assets ?? []).map((a) => [a.file, a.delivered]));
  for (const e of entries) if (flags.get(e.file)) e.delivered = true;
}

mkdirSync(OUT, { recursive: true });
writeFileSync(manifestPath, JSON.stringify({ version: 1, note: 'Set "delivered": true once the file exists under public/assets. Missing files use the procedural fallback.', assets: entries }, null, 2));

const rows = entries
  .filter((e) => e.category !== 'toppings' || e.file.endsWith('_1.webp'))
  .map((e) => `| \`${e.file}\` | ${e.purpose} | ${e.width}x${e.height} | ${e.alpha ? 'yes' : 'no'} | ${e.view} | ${e.aspect} |`)
  .join('\n');

writeFileSync(
  `${OUT}/ASSET_GUIDE.md`,
  `# Pizza Atelier asset guide

No artwork is bundled yet. The renderer draws every layer procedurally until real files are added.
\`ASSET_MANIFEST.json\` lists all ${entries.length} slots with their exact prompt and negative prompt.

## Rules shared by every asset
- **Camera:** strictly overhead (90 degrees), no perspective.
- **Light:** key light from the upper left (10 o'clock), shadow to the lower right. Keep it identical across all files so layers composite believably.
- **Format:** WebP with alpha (lossless or quality >= 90). Square canvas, 1:1.
- **Pizza-sized layers (crusts, sauces, cheeses, baking):** the circle must touch all four edges of the square. The engine scales it to the chosen size (S/M/L), so author at the large size.
- **Sauce:** circular, inset so it ends where the crust rim begins (about 88% of the crust radius for the classic rim).
- **Cheese:** \`_shred\` is the raw look, \`_melted\` the baked look. The engine cross-fades them while baking.
- **Crust:** \`_raw\` is pale dough, \`_baked\` is golden. The engine cross-fades and adds \`baking/char_overlay.webp\` near the burnt end.
- **Toppings:** one item per file, centered, filling about 80% of the 512px frame, 4 variants each (\`name_1.webp\` to \`name_4.webp\`). Items are rotated and scaled by the engine, so do not bake in a drop shadow beyond a very soft contact shadow.
- **Plates:** diameter equals 1.12 x the large pizza, centered.

## Workflow
1. Generate with the prompts from \`ASSET_MANIFEST.json\` (fixed seed per category keeps style consistent). Remove the background to get alpha.
2. Save to \`public/assets/<category>/<file>\`.
3. Set \`"delivered": true\` for that entry in \`ASSET_MANIFEST.json\` (re-running \`node scripts/gen-assets.mjs\` keeps the flags).
4. Reload. In dev mode the stage shows how many assets are still missing.

## Slots
| File | Purpose | Resolution | Alpha | View | Ratio |
|---|---|---|---|---|---|
${rows}

Every topping listed above has 4 variants (\`_1\` to \`_4\`); see the manifest for all 96 files.
`,
);
console.log(`wrote ${entries.length} assets`);
