import { create } from 'zustand';
import { generateOrder, scoreOrder, type Order, type ScoreResult } from '../engine/challenge';
import { priceRecipe } from '../engine/pricing';
import { BAKE_DURATION_S, makeRecipe, normalizeRecipe } from '../engine/recipe';
import { randomSeed } from '../engine/prng';
import { encodeRecipe } from '../engine/share';
import type {
  ActiveAmount, AmountId, CheeseId, CrustId, Recipe, SauceId, SavedRecipe, SideId, SizeId, SliceCount, ToppingId,
} from '../engine/types';
import { detectLang, translate, type Key, type Lang } from '../i18n';
import * as db from './db';
import type { ChallengeRun } from './db';

export type Theme = 'system' | 'light' | 'dark';
export type Tab = 'build' | 'oven' | 'orders' | 'saved';
export type Modal = null | 'cart' | 'settings' | 'share';
export type BakeStatus = 'idle' | 'running' | 'paused' | 'done';

export interface CartItem {
  id: string;
  recipe: Recipe;
  qty: number;
}

export interface Challenge {
  phase: 'idle' | 'active' | 'result';
  order: Order | null;
  startedAt: number;
  result: (ScoreResult & { timeSec: number; newBest: boolean }) | null;
}

interface Toast {
  id: number;
  msg: string;
  kind: 'info' | 'error';
}

export interface State {
  recipe: Recipe;
  bake: { progress: number; status: BakeStatus };
  burstTick: number;
  sliced: boolean;
  lang: Lang;
  theme: Theme;
  tab: Tab;
  modal: Modal;
  selected: ToppingId | null;
  cart: CartItem[];
  toast: Toast | null;
  saved: SavedRecipe[];
  runs: ChallengeRun[];
  best: number;
  challenge: Challenge;
  needRefresh: boolean;
  offlineReady: boolean;

  setSize(s: SizeId): void;
  setCrust(c: CrustId): void;
  setSauce(s: SauceId): void;
  setCheese(c: CheeseId): void;
  setTopping(id: ToppingId, amount: AmountId, side?: SideId): void;
  setToppingSide(id: ToppingId, side: SideId): void;
  select(id: ToppingId | null): void;
  clearToppings(): void;
  setSlices(n: SliceCount): void;
  setSliced(v: boolean): void;
  newPizza(): void;
  loadRecipe(r: Recipe): void;
  startBake(): void;
  pauseBake(): void;
  finishBake(): void;
  resetBake(): void;
  advanceBake(dt: number): void;

  addToCart(): void;
  changeQty(id: string, delta: number): void;
  removeFromCart(id: string): void;
  clearCart(): void;

  setLang(l: Lang): void;
  setTheme(t: Theme): void;
  setTab(t: Tab): void;
  setModal(m: Modal): void;
  notify(msg: string, kind?: 'info' | 'error'): void;
  t(key: Key, params?: Record<string, string | number>): string;

  refreshSaved(): Promise<void>;
  refreshRuns(): Promise<void>;
  startChallenge(seed?: number): void;
  submitChallenge(): Promise<void>;
  leaveChallenge(): void;
}

const LS_KEY = 'pizza-atelier:v1';

interface Persisted {
  recipe?: unknown;
  bake?: number;
  sliced?: boolean;
  lang?: string;
  theme?: string;
  cart?: { id: string; recipe: unknown; qty: number }[];
}

function readPersisted(): Persisted {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') as Persisted;
  } catch {
    return {};
  }
}

function initial(): Pick<State, 'recipe' | 'bake' | 'sliced' | 'lang' | 'theme' | 'cart'> {
  const p = readPersisted();
  const recipe = normalizeRecipe(p.recipe) ?? makeRecipe();
  const prog = typeof p.bake === 'number' ? Math.min(1, Math.max(0, p.bake)) : 0;
  const cart: CartItem[] = [];
  for (const c of p.cart ?? []) {
    const r = normalizeRecipe(c?.recipe);
    if (r && typeof c.id === 'string' && Number.isInteger(c.qty) && c.qty > 0) cart.push({ id: c.id, recipe: r, qty: Math.min(99, c.qty) });
  }
  return {
    recipe,
    bake: { progress: prog, status: prog >= 1 ? 'done' : prog > 0 ? 'paused' : 'idle' },
    sliced: p.sliced === true,
    lang: p.lang === 'zh-TW' || p.lang === 'en' || p.lang === 'ja' ? p.lang : detectLang(),
    theme: p.theme === 'light' || p.theme === 'dark' || p.theme === 'system' ? p.theme : 'system',
    cart,
  };
}

/** Stopped progress is kept to 1/1000 so share links and saved recipes reproduce it exactly. */
const settleProgress = (p: number) => Math.round(p * 1000) / 1000;

let raf = 0;
let lastTs = 0;
const uid = () => Math.random().toString(36).slice(2, 10);
let toastId = 0;

export const useStore = create<State>()((set, get) => {
  const edit = (fn: (r: Recipe) => Recipe) => set((s) => ({ recipe: fn(s.recipe) }));

  const stopLoop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    lastTs = 0;
  };
  const loop = (ts: number) => {
    const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    get().advanceBake(dt);
    raf = get().bake.status === 'running' ? requestAnimationFrame(loop) : 0;
  };

  return {
    ...initial(),
    burstTick: 0,
    tab: 'build',
    modal: null,
    selected: null,
    toast: null,
    saved: [],
    runs: [],
    best: 0,
    challenge: { phase: 'idle', order: null, startedAt: 0, result: null },
    needRefresh: false,
    offlineReady: false,

    setSize: (size) => edit((r) => ({ ...r, size })),
    setCrust: (crust) => edit((r) => ({ ...r, crust })),
    setSauce: (sauce) => edit((r) => ({ ...r, sauce })),
    setCheese: (cheese) => edit((r) => ({ ...r, cheese })),
    setTopping: (id, amount, side) => {
      edit((r) => {
        const toppings = { ...r.toppings };
        if (amount === 'none') delete toppings[id];
        else toppings[id] = { amount: amount as ActiveAmount, side: side ?? toppings[id]?.side ?? 'whole' };
        return { ...r, toppings };
      });
      set((s) => ({ selected: amount === 'none' ? (s.selected === id ? null : s.selected) : id }));
    },
    setToppingSide: (id, side) =>
      edit((r) => (r.toppings[id] ? { ...r, toppings: { ...r.toppings, [id]: { ...r.toppings[id]!, side } } } : r)),
    select: (selected) => set({ selected }),
    clearToppings: () => {
      edit((r) => ({ ...r, toppings: {} }));
      set({ selected: null });
    },
    setSlices: (slices) => edit((r) => ({ ...r, slices })),
    setSliced: (sliced) => set({ sliced }),
    newPizza: () => {
      stopLoop();
      set({ recipe: makeRecipe(), bake: { progress: 0, status: 'idle' }, sliced: false, selected: null });
    },
    loadRecipe: (r) => {
      stopLoop();
      set({
        recipe: { ...r, bake: 0 },
        bake: { progress: r.bake, status: r.bake >= 1 ? 'done' : r.bake > 0 ? 'paused' : 'idle' },
        sliced: false,
        selected: null,
      });
    },

    startBake: () => {
      const { bake } = get();
      if (bake.status === 'running' || bake.progress >= 1) return;
      set({ bake: { ...bake, status: 'running' } });
      lastTs = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    pauseBake: () => {
      stopLoop();
      const { bake } = get();
      if (bake.status === 'running') set({ bake: { progress: settleProgress(bake.progress), status: 'paused' } });
    },
    finishBake: () => {
      stopLoop();
      const { bake } = get();
      if (bake.progress > 0) set((s) => ({ bake: { progress: settleProgress(bake.progress), status: 'done' }, burstTick: s.burstTick + 1 }));
    },
    resetBake: () => {
      stopLoop();
      set({ bake: { progress: 0, status: 'idle' } });
    },
    advanceBake: (dt) => {
      const { bake } = get();
      if (bake.status !== 'running') return;
      const progress = Math.min(1, bake.progress + dt / BAKE_DURATION_S);
      if (progress >= 1) {
        stopLoop();
        set((s) => ({ bake: { progress: 1, status: 'done' }, burstTick: s.burstTick + 1 }));
      } else set({ bake: { progress, status: 'running' } });
    },

    addToCart: () => {
      const s = get();
      const snap: Recipe = { ...s.recipe, bake: s.bake.progress };
      const key = encodeRecipe(snap);
      const existing = s.cart.find((c) => encodeRecipe(c.recipe) === key);
      set({
        cart: existing
          ? s.cart.map((c) => (c === existing ? { ...c, qty: Math.min(99, c.qty + 1) } : c))
          : [...s.cart, { id: uid(), recipe: snap, qty: 1 }],
      });
      get().notify(get().t('bar.added'));
    },
    changeQty: (id, delta) =>
      set((s) => ({
        cart: s.cart.flatMap((c) => {
          if (c.id !== id) return [c];
          const qty = Math.min(99, c.qty + delta);
          return qty <= 0 ? [] : [{ ...c, qty }];
        }),
      })),
    removeFromCart: (id) => set((s) => ({ cart: s.cart.filter((c) => c.id !== id) })),
    clearCart: () => set({ cart: [] }),

    setLang: (lang) => set({ lang }),
    setTheme: (theme) => set({ theme }),
    setTab: (tab) => set({ tab }),
    setModal: (modal) => set({ modal }),
    notify: (msg, kind = 'info') => set({ toast: { id: ++toastId, msg, kind } }),
    t: (key, params) => translate(get().lang, key, params),

    refreshSaved: async () => {
      try {
        set({ saved: await db.listRecipes() });
      } catch {
        get().notify(get().t('saved.storageError'), 'error');
      }
    },
    refreshRuns: async () => {
      try {
        const [runs, best] = await Promise.all([db.listRuns(), db.bestScore()]);
        set({ runs, best });
      } catch {
        get().notify(get().t('saved.storageError'), 'error');
      }
    },

    startChallenge: (seed) => {
      stopLoop();
      const order = generateOrder(seed ?? randomSeed());
      set({
        recipe: makeRecipe(), bake: { progress: 0, status: 'idle' }, sliced: false, selected: null, tab: 'build',
        challenge: { phase: 'active', order, startedAt: Date.now(), result: null },
      });
    },
    submitChallenge: async () => {
      const s = get();
      const { order, startedAt, phase } = s.challenge;
      if (phase !== 'active' || !order) return;
      stopLoop();
      const timeSec = (Date.now() - startedAt) / 1000;
      const bakeP = s.bake.progress;
      const res = scoreOrder(order, s.recipe, bakeP, timeSec);
      const newBest = res.total > s.best;
      set({
        bake: { progress: bakeP, status: bakeP > 0 ? 'done' : 'idle' },
        best: Math.max(s.best, res.total),
        tab: 'orders',
        challenge: { phase: 'result', order, startedAt, result: { ...res, timeSec, newBest } },
      });
      try {
        await db.addRun({
          orderSeed: order.seed, score: res.total, recipePoints: res.recipePoints, bakePoints: res.bakePoints,
          timePoints: res.timePoints, timeSec: Math.round(timeSec), burnt: res.burnt,
        });
        await get().refreshRuns();
      } catch {
        get().notify(get().t('saved.storageError'), 'error');
      }
    },
    leaveChallenge: () => set({ challenge: { phase: 'idle', order: null, startedAt: 0, result: null } }),
  };
});

/** The recipe including its live bake progress. */
export function currentRecipe(s: Pick<State, 'recipe' | 'bake'>): Recipe {
  return { ...s.recipe, bake: s.bake.progress };
}

export function cartTotal(cart: CartItem[]): number {
  return cart.reduce((a, c) => a + priceRecipe(c.recipe).total * c.qty, 0);
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function persistNow(): void {
  const s = useStore.getState();
  const p: Persisted = { recipe: s.recipe, bake: s.bake.progress, sliced: s.sliced, lang: s.lang, theme: s.theme, cart: s.cart };
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(p));
  } catch {
    /* storage may be blocked; the app keeps working in memory */
  }
}

/** Saves state at most every 250 ms while it changes, and always on page hide. */
export function startPersistence(): () => void {
  const unsub = useStore.subscribe(() => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = undefined;
      persistNow();
    }, 250);
  });
  const flush = () => persistNow();
  window.addEventListener('pagehide', flush);
  return () => {
    unsub();
    window.removeEventListener('pagehide', flush);
  };
}
