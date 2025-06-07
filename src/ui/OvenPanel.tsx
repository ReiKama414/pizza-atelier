import { BAKE_BANDS, bakeStateOf } from '../engine/recipe';
import { SLICE_COUNTS } from '../engine/types';
import { getActiveStage } from '../render/registry';
import { useStore } from '../store/useStore';
import { Icon, Pop, Seg } from './common';
import { useT } from './hooks';

const SEGMENTS = [
  { key: 'raw', from: 0, to: BAKE_BANDS.underbaked },
  { key: 'underbaked', from: BAKE_BANDS.underbaked, to: BAKE_BANDS.perfect },
  { key: 'perfect', from: BAKE_BANDS.perfect, to: BAKE_BANDS.overbaked },
  { key: 'overbaked', from: BAKE_BANDS.overbaked, to: BAKE_BANDS.burnt },
  { key: 'burnt', from: BAKE_BANDS.burnt, to: 1 },
] as const;

export function OvenPanel() {
  const t = useT();
  const bake = useStore((s) => s.bake);
  const slices = useStore((s) => s.recipe.slices);
  const sliced = useStore((s) => s.sliced);
  const { startBake, pauseBake, finishBake, resetBake, setSlices, setSliced } = useStore.getState();
  const state = bakeStateOf(bake.progress);
  const pct = Math.round(bake.progress * 100);
  return (
    <div className="panel__section" data-testid="oven-panel">
      <section>
        <h3>{t('oven.title')}</h3>
        <div className="bake">
          <div className="bake__state" data-testid="bake-state" data-state={state}>
            <span className={`flame${bake.status === 'running' ? ' flame--on' : ''}`}><Icon name="flame" size={22} /></span>
            <span className={`dot dot--${state}`} /> <Pop value={state}>{t(`bake.${state}`)}</Pop>
          </div>
          <div
            className={`bake__track${bake.status === 'running' ? ' bake__track--running' : ''}`}
            role="progressbar"
            aria-label={t('common.bakeProgress')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            data-testid="bake-progress"
            data-progress={bake.progress.toFixed(3)}
          >
            {SEGMENTS.map((s) => (
              <span key={s.key} className={`bake__seg bake__seg--${s.key}`} style={{ flexGrow: s.to - s.from }} title={t(`bake.${s.key}`)} />
            ))}
            <span className="bake__needle" style={{ left: `${bake.progress * 100}%` }} />
          </div>
          <div className="bake__labels" aria-hidden="true">
            {SEGMENTS.map((s) => (
              <span key={s.key} style={{ flexGrow: s.to - s.from }}>{t(`bake.${s.key}`)}</span>
            ))}
          </div>
          <div className="muted" data-testid="bake-pct">{t('bake.progress', { pct })}</div>
          <div className="btnrow">
            {bake.status === 'running' ? (
              <button type="button" className="btn" onClick={pauseBake} data-testid="bake-pause">
                <Icon name="pause" /> {t('bake.pause')}
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={startBake} disabled={bake.progress >= 1} data-testid="bake-start">
                <Icon name="flame" /> {bake.progress > 0 ? t('bake.resume') : t('bake.start')}
              </button>
            )}
            <button type="button" className="btn" onClick={finishBake} disabled={bake.progress <= 0 || bake.status === 'done'} data-testid="bake-finish">
              <Icon name="check" /> {t('bake.finish')}
            </button>
            <button type="button" className="btn" onClick={resetBake} disabled={bake.progress <= 0 && bake.status === 'idle'} data-testid="bake-reset">
              <Icon name="undo" /> {t('bake.reset')}
            </button>
          </div>
          {bake.status === 'done' ? <p className="done" data-testid="bake-done">{t('bake.done')}</p> : null}
        </div>
      </section>
      <section>
        <h3>{t('slice.title')}</h3>
        <Seg
          label={t('slice.count')}
          testId="slices"
          value={slices}
          onChange={setSlices}
          options={SLICE_COUNTS.map((n) => ({ value: n, label: t('slice.pieces', { n }) }))}
        />
        <div className="btnrow">
          <button type="button" className="btn btn--primary" onClick={() => setSliced(!sliced)} data-testid="slice-toggle">
            <Icon name="scissors" /> {sliced ? t('slice.whole') : t('slice.cut')}
          </button>
          <button type="button" className="btn" onClick={() => getActiveStage()?.returnAll()} disabled={!sliced} data-testid="slice-reset">
            <Icon name="undo" /> {t('slice.reset')}
          </button>
        </div>
        <p className="hint">{t('slice.hint')}</p>
      </section>
    </div>
  );
}
