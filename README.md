# Pizza Atelier

**English** · [繁體中文](./README.zh-TW.md)

> A **browser pizza atelier**: build, bake, slice, and share.

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default. Full text: [LICENSE](./LICENSE).

<p align="center">
  <a href="https://reikama414.github.io/pizza-atelier/">Live demo</a>
  ·
  <a href="https://github.com/ReiKama414/pizza-atelier">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license--rights">License</a>
</p>

---

## Why

The pizza should change while you are still looking at it: size, crust, sauce, cheese, and toppings, then the oven, the slices, and a link you can send.

---

## Highlights

- **Build** — Size S, M, or L, then crust, sauce, cheese, and toppings
- **Oven, orders, saved** — Bake, review orders, and keep recipes
- **Cart and share** — Add the current pizza, or open a shared recipe
- **Languages** — Traditional Chinese, English, and Japanese
- **On this device** — IndexedDB through Dexie, and a PWA shell

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 · TypeScript · Vite · PWA |
| Motion | Motion |
| State | Zustand |
| Storage | Dexie (IndexedDB) |

---

## Quick start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Preview the build on port 4173 |
| `npm run typecheck` | Typecheck only |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run e2e` | Playwright |
| `npm run icons` | Regenerate PWA icons |
| `npm run assets` | Regenerate image assets |

---

## Usage

| Action | Behavior |
| --- | --- |
| Build | Choose size, crust, sauce, cheese, and toppings |
| Oven | Bake the current pizza, then cut it into slices |
| Orders | Open the orders list |
| Saved | Open recipes stored in IndexedDB |
| Cart | Add the current pizza and review the cart |
| Share | Copy a link that reloads this recipe |
| Heart | Save the current recipe locally |
| Settings | Language and theme |

A shared link uses a hash on this page. Recipes are not sent to a server.

---

## Project structure

```
pizza-atelier/
├── scripts/               # Icon and asset generators
├── src/
│   ├── data/              # Catalog and prices
│   ├── engine/            # Recipe, slices, share, pricing
│   ├── i18n/              # zh, en, ja
│   ├── render/
│   ├── store/             # Zustand and Dexie
│   ├── ui/                # Build, oven, orders, saved, modals
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| Path | Role |
| --- | --- |
| `src/ui/BuildPanel.tsx` | Size, crust, sauce, cheese, toppings |
| `src/ui/OvenPanel.tsx` | Bake |
| `src/ui/OrdersPanel.tsx` | Orders |
| `src/ui/SavedPanel.tsx` | Saved recipes |
| `src/engine/share.ts` | Share hash |
| `src/store/db.ts` | Dexie |

---

## Links

| | |
| --- | --- |
| Live demo | [GitHub Pages](https://reikama414.github.io/pizza-atelier/) |
| Repository | [pizza-atelier](https://github.com/ReiKama414/pizza-atelier) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License / Rights

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default.

Copyright (c) 2026 ReiKama414.

- [GitHub](https://github.com/ReiKama414/pizza-atelier)
- [Portfolio](https://reikama414.vercel.app/)
- [Full license text](./LICENSE)

---

<sub>Pizza Atelier · browser pizza atelier · ReiKama414 · MIT License</sub>
