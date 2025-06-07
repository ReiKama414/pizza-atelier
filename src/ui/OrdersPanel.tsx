import { useEffect, useState } from 'react';
import { CUSTOMER_COUNT, type Order, type ScoreDetail } from '../engine/challenge';
import { TOPPING_IDS, type ToppingId } from '../engine/types';
import type { Key } from '../i18n';
import { clearRuns } from '../store/db';
import { useStore } from '../store/useStore';
import { Confetti, Icon } from './common';
import { useT } from './hooks';

type T = ReturnType<typeof useT>;

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function optionLabel(t: T, kind: string, v?: string): string {
  if (!v) return '';
  const map: Record<string, string> = {
    size: 'size', crust: 'crust', sauce: 'sauce', cheese: 'cheese', amount: 'amt', side: 'side',
  };
  return t(`${map[kind]}.${v}` as Key);
}

export function describeDetail(t: T, d: ScoreDetail): string {
  const name = d.subject ? t(`tp.${d.subject as ToppingId}`) : '';
  switch (d.kind) {
    case 'size': case 'crust': case 'sauce': case 'cheese':
      return t(`d.${d.kind}`, { exp: optionLabel(t, d.kind, d.expected), act: optionLabel(t, d.kind, d.actual) });
    case 'toppingMissing':
      return t('d.toppingMissing', { name, exp: optionLabel(t, 'amount', d.expected) });
    case 'toppingExtra':
      return t('d.toppingExtra', { name });
    case 'toppingAmount':
      return t('d.toppingAmount', { name, exp: optionLabel(t, 'amount', d.expected), act: optionLabel(t, 'amount', d.actual) });
    case 'toppingSide':
      return t('d.toppingSide', { name, exp: optionLabel(t, 'side', d.expected), act: optionLabel(t, 'side', d.actual) });
    case 'bake':
      return t('d.bake', { exp: t(`ch.bakeTarget.${d.expected as 'perfect'}`), act: d.actual ?? '0' });
    case 'burnt':
      return t('d.burnt');
    case 'time':
      return t('d.time', { act: d.actual ?? '0', exp: d.expected ?? '0' });
  }
}

export function Ticket({ order, compact = false }: { order: Order; compact?: boolean }) {
  const t = useT();
  const tops = TOPPING_IDS.filter((id) => order.toppings[id]);
  return (
    <div className={`ticket${compact ? ' ticket--compact' : ''}`} data-testid="ticket">
      <div className="ticket__head">
        <b>{t(`ch.customer.${order.customer % CUSTOMER_COUNT}` as Key)}</b>
        <span className="muted">{t('ch.ticket')}</span>
      </div>
      <ul className="ticket__list">
        <li data-testid="ticket-size">{t('sec.size')}: <b>{t(`size.${order.size}`)}</b></li>
        <li data-testid="ticket-crust">{t('sec.crust')}: <b>{t(`crust.${order.crust}`)}</b></li>
        <li data-testid="ticket-sauce">{t('sec.sauce')}: <b>{t(`sauce.${order.sauce}`)}</b></li>
        <li data-testid="ticket-cheese">{t('sec.cheese')}: <b>{t(`cheese.${order.cheese}`)}</b></li>
        {tops.map((id) => (
          <li key={id} data-testid={`ticket-topping-${id}`}>
            {t(`tp.${id}`)}: <b>{t(`amt.${order.toppings[id]!.amount}`)}</b> · {t(`side.${order.toppings[id]!.side}`)}
          </li>
        ))}
        <li data-testid="ticket-bake">{t('ch.bakeTarget')}: <b>{t(`ch.bakeTarget.${order.bake}`)}</b></li>
      </ul>
    </div>
  );
}

/** Sticky reminder shown on the Build/Oven tabs while an order is in progress. */
export function ChallengeBar() {
  const t = useT();
  const ch = useStore((s) => s.challenge);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (ch.phase !== 'active') return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [ch.phase]);
  if (ch.phase !== 'active' || !ch.order) return null;
  const elapsed = Math.max(0, (now - ch.startedAt) / 1000);
  return (
    <div className="cbar" data-testid="challenge-bar">
      <div className="timer" data-testid="challenge-timer">
        <span>{t('ch.timeLeft')} {fmt(elapsed)}</span>
        <span className="muted">{t('ch.limit', { n: ch.order.limitSec })}</span>
      </div>
      <Ticket order={ch.order} compact />
      <button type="button" className="btn btn--primary" onClick={() => void useStore.getState().submitChallenge()} data-testid="challenge-submit">
        {t('ch.submit')}
      </button>
    </div>
  );
}

export function OrdersPanel() {
  const t = useT();
  const ch = useStore((s) => s.challenge);
  const runs = useStore((s) => s.runs);
  const best = useStore((s) => s.best);
  const refreshRuns = useStore((s) => s.refreshRuns);
  const { startChallenge, submitChallenge, leaveChallenge } = useStore.getState();
  const [now, setNow] = useState(0);

  useEffect(() => {
    void refreshRuns();
  }, [refreshRuns]);
  useEffect(() => {
    if (ch.phase !== 'active') return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [ch.phase]);

  const elapsed = Math.max(0, (now - ch.startedAt) / 1000);

  return (
    <div className="panel__section" data-testid="orders-panel">
      <section>
        <div className="row">
          <h3>{t('ch.title')}</h3>
          <span className="muted" data-testid="best-score">{t('ch.best')}: <b>{best}</b></span>
        </div>
        {ch.phase === 'idle' ? (
          <>
            <p className="hint">{t('ch.idle')}</p>
            <p className="hint">{t('ch.resetNote')}</p>
            <button type="button" className="btn btn--primary" onClick={() => startChallenge()} data-testid="challenge-new">
              {t('ch.new')}
            </button>
          </>
        ) : null}
        {ch.phase === 'active' && ch.order ? (
          <>
            <div className="timer" data-testid="challenge-timer">
              <span>{t('ch.timeLeft')} {fmt(elapsed)}</span>
              <span className="muted">{t('ch.limit', { n: ch.order.limitSec })}</span>
            </div>
            <Ticket order={ch.order} />
            <p className="hint">{t('ch.workbench')}</p>
            <div className="btnrow">
              <button type="button" className="btn btn--primary" onClick={() => void submitChallenge()} data-testid="challenge-submit">
                {t('ch.submit')}
              </button>
              <button type="button" className="btn" onClick={leaveChallenge} data-testid="challenge-leave">
                {t('common.cancel')}
              </button>
            </div>
          </>
        ) : null}
        {ch.phase === 'result' && ch.result && ch.order ? (
          <div data-testid="challenge-result">
            {ch.result.total >= 80 ? <Confetti /> : null}
            <div className="score" data-testid="score-total">{ch.result.total}</div>
            {ch.result.newBest ? <div className="done">{t('ch.newBest')}</div> : null}
            <ul className="lines">
              <li><span>{t('ch.recipePart')}</span><b data-testid="score-recipe">{ch.result.recipePoints}/60</b></li>
              <li><span>{t('ch.bakePart')}</span><b data-testid="score-bake">{ch.result.bakePoints}/25</b></li>
              <li><span>{t('ch.timePart')}</span><b data-testid="score-time">{ch.result.timePoints}/15</b></li>
            </ul>
            <h4>{t('ch.breakdown')}</h4>
            {ch.result.details.length ? (
              <ul className="lines lines--issues" data-testid="score-details">
                {ch.result.details.map((d, i) => (
                  <li key={i} data-kind={d.kind}>
                    <span>{describeDetail(t, d)}</span>
                    <b>{t('ch.lost', { n: Math.max(1, Math.round(d.lost)) })}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="done">{t('ch.flawless')}</p>
            )}
            <div className="btnrow">
              <button type="button" className="btn btn--primary" onClick={() => startChallenge(ch.order!.seed)} data-testid="challenge-retry">
                {t('ch.retry')}
              </button>
              <button type="button" className="btn" onClick={() => startChallenge()} data-testid="challenge-next">
                {t('ch.next')}
              </button>
              <button type="button" className="btn" onClick={leaveChallenge}>{t('common.close')}</button>
            </div>
          </div>
        ) : null}
      </section>
      <section>
        <div className="row">
          <h3>{t('ch.history')}</h3>
          {runs.length ? (
            <button type="button" className="link-btn" data-testid="history-clear" onClick={() => void clearRuns().then(refreshRuns)}>
              <Icon name="trash" size={16} /> {t('ch.clearHistory')}
            </button>
          ) : null}
        </div>
        {runs.length === 0 ? <p className="hint">{t('ch.noHistory')}</p> : (
          <ul className="lines" data-testid="history-list">
            {runs.map((r) => (
              <li key={r.id}>
                <span>{new Date(r.at).toLocaleString()} · {fmt(r.timeSec)}</span>
                <b>{r.score}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
