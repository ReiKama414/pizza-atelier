import { useEffect, useRef, type CSSProperties } from 'react';
import { bakeStateOf } from '../engine/recipe';
import { setActiveStage } from '../render/registry';
import { Stage, type StageState } from '../render/stage';
import { missingAssets } from '../render/assets';
import { toppingIcon } from '../render/sprites';
import { AMOUNTS, TOPPING_IDS } from '../engine/types';
import { useStore } from '../store/useStore';
import { useReducedMotion, useResolvedTheme, useT } from './hooks';

// x%, size, duration, delay, drift, opacity
const MOTES: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [8, 5, 9, 0, 24, 0.5], [18, 3, 11, 2.4, -18, 0.4], [27, 6, 8, 5, 30, 0.55], [38, 4, 12, 1.2, -26, 0.45],
  [49, 5, 10, 3.6, 16, 0.5], [58, 3, 9, 6, -22, 0.4], [67, 6, 13, 0.8, 28, 0.5], [76, 4, 10, 4.2, -14, 0.45],
  [85, 5, 11, 2, 20, 0.5], [93, 3, 8, 5.6, -30, 0.4], [44, 4, 12, 7.2, 12, 0.35], [13, 4, 10, 8.4, -10, 0.4],
];

function snapshot(theme: 'dark' | 'light', reducedMotion: boolean): StageState {
  const s = useStore.getState();
  return {
    recipe: { ...s.recipe, bake: s.bake.progress },
    bake: s.bake.progress,
    sliced: s.sliced,
    theme,
    baking: s.bake.status === 'running',
    reducedMotion,
  };
}

export function StageView() {
  const t = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const theme = useResolvedTheme();
  const reduced = useReducedMotion();
  const env = useRef({ theme, reduced });
  useEffect(() => {
    env.current = { theme, reduced };
  });
  const progress = useStore((s) => s.bake.progress);
  const status = useStore((s) => s.bake.status);
  const sliced = useStore((s) => s.sliced);

  useEffect(() => {
    const el = canvas.current;
    const box = wrap.current;
    if (!el || !box) return;
    const st = new Stage(el, snapshot(env.current.theme, env.current.reduced));
    stage.current = st;
    setActiveStage(st);
    const fit = () => st.resize(box.clientWidth, window.devicePixelRatio || 1);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    const onMove = (e: PointerEvent) => {
      const r = box.parentElement!.getBoundingClientRect();
      box.parentElement!.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
      box.parentElement!.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
    };
    box.parentElement!.addEventListener('pointermove', onMove, { passive: true });
    const push = () => st.update(snapshot(env.current.theme, env.current.reduced));
    let prev = useStore.getState();
    const unsub = useStore.subscribe((s) => {
      if (s.burstTick !== prev.burstTick) st.burst();
      if (s.recipe.toppings !== prev.recipe.toppings) {
        for (const id of TOPPING_IDS) {
          const a = s.recipe.toppings[id];
          const b = prev.recipe.toppings[id];
          if (a && (!b || AMOUNTS.indexOf(a.amount) > AMOUNTS.indexOf(b.amount))) {
            if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
            st.dropToppings(id, toppingIcon(id), a.amount as 'light', a.side);
          }
        }
      }
      if (s.recipe !== prev.recipe || s.bake !== prev.bake || s.sliced !== prev.sliced) push();
      prev = s;
    });
    return () => {
      unsub();
      box.parentElement?.removeEventListener('pointermove', onMove);
      ro.disconnect();
      setActiveStage(null);
      st.destroy();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    stage.current?.update(snapshot(theme, reduced));
  }, [theme, reduced]);

  const label = t(`bake.${bakeStateOf(progress)}`);
  const missing = import.meta.env.DEV ? missingAssets().length : 0;

  return (
    <div className={`stage${status === 'running' ? ' stage--baking' : ''}`} data-testid="stage">
      <div className="stage__glow" aria-hidden="true" />
      <div className="motes" aria-hidden="true">
        {MOTES.map((m, i) => (
          <span key={i} style={{ '--x': `${m[0]}%`, '--s': `${m[1]}px`, '--d': `${m[2]}s`, '--delay': `${m[3]}s`, '--dx': `${m[4]}px`, '--o': m[5] } as CSSProperties} />
        ))}
      </div>
      <div className="stage__square" ref={wrap}>
        <canvas ref={canvas} className="stage__canvas" role="img" aria-label={t('stage.label')} data-testid="pizza-canvas" />
      </div>
      <div className="stage__chip" data-testid="bake-chip" data-state={bakeStateOf(progress)} aria-live="polite">
        <span className={`dot dot--${bakeStateOf(progress)}`} />
        {label}
        {status === 'running' ? ` · ${Math.round(progress * 100)}%` : ''}
      </div>
      {sliced ? (
        <button type="button" className="stage__reset" onClick={() => stage.current?.returnAll()} data-testid="stage-return-all">
          {t('slice.reset')}
        </button>
      ) : null}
      {missing > 0 ? (
        <div className="stage__dev" data-testid="missing-assets">
          DEV · {missing} assets missing (procedural fallback)
        </div>
      ) : null}
    </div>
  );
}
