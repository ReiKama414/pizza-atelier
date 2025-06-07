# Pizza Atelier

[English](./README.md) · **繁體中文**

> **瀏覽器披薩工坊**：製作、烘烤、切片、分享

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外，全文見 [LICENSE](./LICENSE)

<p align="center">
  <a href="https://reikama414.github.io/pizza-atelier/">線上演示</a>
  ·
  <a href="https://github.com/ReiKama414/pizza-atelier">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license--權限">授權</a>
</p>

---

## 為什麼做

披薩要在你看著的時候就改得動：尺寸、餅皮、醬、起司與配料，接著是烤箱、切片，以及一條能送出去的連結

---

## 亮點

- **製作** — 尺寸 S、M、L，再選餅皮、醬、起司與配料
- **烤箱、訂單、已存** — 烘烤、看訂單、留下配方
- **購物車與分享** — 加入目前這份，或打開別人傳來的配方
- **語言** — 繁體中文、英文、日文
- **留在這台裝置** — 以 Dexie 寫入 IndexedDB，並可安裝為 PWA

---

## 技術棧

| 層級 | 選用 |
| --- | --- |
| UI | React 19 · TypeScript · Vite · PWA |
| 動態 | Motion |
| 狀態 | Zustand |
| 儲存 | Dexie（IndexedDB） |

---

## 快速開始

```bash
npm install
npm run dev
```

開啟終端印出的本機網址

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器 |
| `npm run build` | 型別檢查並產出正式建置 |
| `npm run preview` | 在連接埠 4173 預覽建置結果 |
| `npm run typecheck` | 只做型別檢查 |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run e2e` | Playwright |
| `npm run icons` | 重新產生 PWA 圖示 |
| `npm run assets` | 重新產生圖片素材 |

---

## 操作

| 操作 | 行為 |
| --- | --- |
| 製作 | 選尺寸、餅皮、醬、起司與配料 |
| 烤箱 | 烘烤目前這份披薩，再切片 |
| 訂單 | 打開訂單清單 |
| 已存 | 打開存在 IndexedDB 的配方 |
| 購物車 | 加入目前這份，並查看購物車 |
| 分享 | 複製能重新載入此配方的連結 |
| 愛心 | 把目前配方存到本機 |
| 設定 | 語言與主題 |

分享連結用的是這個頁面的 hash。配方不會送到伺服器

---

## 專案結構

```
pizza-atelier/
├── scripts/               # 圖示與素材產生
├── src/
│   ├── data/              # 目錄與價格
│   ├── engine/            # 配方、切片、分享、計價
│   ├── i18n/              # zh、en、ja
│   ├── render/
│   ├── store/             # Zustand 與 Dexie
│   ├── ui/                # 製作、烤箱、訂單、已存、對話框
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| 路徑 | 用途 |
| --- | --- |
| `src/ui/BuildPanel.tsx` | 尺寸、餅皮、醬、起司、配料 |
| `src/ui/OvenPanel.tsx` | 烘烤 |
| `src/ui/OrdersPanel.tsx` | 訂單 |
| `src/ui/SavedPanel.tsx` | 已存配方 |
| `src/engine/share.ts` | 分享用 hash |
| `src/store/db.ts` | Dexie |

---

## 連結

| | |
| --- | --- |
| 線上演示 | [GitHub Pages](https://reikama414.github.io/pizza-atelier/) |
| 倉庫 | [pizza-atelier](https://github.com/ReiKama414/pizza-atelier) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License / 權限

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外

Copyright (c) 2026 ReiKama414

- [GitHub](https://github.com/ReiKama414/pizza-atelier)
- [個人網站](https://reikama414.vercel.app/)
- [授權全文](./LICENSE)

---

<sub>Pizza Atelier · 瀏覽器披薩工坊 · ReiKama414 · MIT License</sub>
