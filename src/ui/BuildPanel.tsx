import { Fragment, useMemo } from 'react';
import { SIZE_RADIUS, TOPPINGS } from '../data/catalog';
import { priceRecipe } from '../engine/pricing';
import { AMOUNTS, CHEESES, CRUSTS, SAUCES, SIDES, SIZES, type AmountId, type ToppingId } from '../engine/types';
import { toppingIcon } from '../render/sprites';
import { currentRecipe, useStore } from '../store/useStore';
import { Icon, Seg, money } from './common';
import { useT } from './hooks';

function ToppingChip({ id }: { id: ToppingId }) {
  const t = useT();
  const sel = useStore((s) => s.recipe.toppings[id]);
  const selected = useStore((s) => s.selected === id);
  const setTopping = useStore((s) => s.setTopping);
  const select = useStore((s) => s.select);
  const icon = useMemo(() => toppingIcon(id), [id]);
  return (
    <button
      type="button"
      className={`tchip${sel ? ' tchip--on' : ''}${selected ? ' tchip--sel' : ''}`}
      aria-pressed={!!sel}
      data-testid={`topping-${id}`}
      data-amount={sel?.amount ?? 'none'}
      data-side={sel?.side ?? ''}
      onClick={() => (sel ? select(selected ? null : id) : setTopping(id, 'normal'))}
    >
      <img src={icon} alt="" width={44} height={44} draggable={false} />
      <span className="tchip__name">{t(`tp.${id}`)}</span>
      {sel ? (
        <span className="tchip__badge" aria-hidden="true">
          {sel.amount === 'light' ? '•' : sel.amount === 'normal' ? '••' : '•••'}
          {sel.side === 'left' ? ' L' : sel.side === 'right' ? ' R' : ''}
        </span>
      ) : null}
    </button>
  );
}

function ToppingEditor({ id }: { id: ToppingId }) {
  const t = useT();
  const sel = useStore((s) => s.recipe.toppings[id]);
  const setTopping = useStore((s) => s.setTopping);
  const setSide = useStore((s) => s.setToppingSide);
  return (
    <div className="editor" data-testid="topping-editor">
      <div className="editor__title">{t('tp.editing', { name: t(`tp.${id}`) })}</div>
      <Seg<AmountId>
        label={t('tp.editing', { name: t(`tp.${id}`) })}
        testId="amount"
        value={sel?.amount ?? 'none'}
        onChange={(a) => setTopping(id, a)}
        options={AMOUNTS.map((a) => ({ value: a, label: t(`amt.${a}`) }))}
      />
      <Seg
        label={t('tp.side')}
        testId="side"
        value={sel?.side ?? null}
        onChange={(sd) => setSide(id, sd)}
        options={SIDES.map((sd) => ({ value: sd, label: t(`side.${sd}`) }))}
      />
    </div>
  );
}

export function BuildPanel() {
  const t = useT();
  const recipe = useStore((s) => s.recipe);
  const bake = useStore((s) => s.bake.progress);
  const selected = useStore((s) => s.selected);
  const count = Object.keys(recipe.toppings).length;
  const price = useMemo(() => priceRecipe(currentRecipe({ recipe, bake: { progress: bake, status: 'idle' } })), [recipe, bake]);
  const { setSize, setCrust, setSauce, setCheese, clearToppings, newPizza } = useStore.getState();
  return (
    <div className="panel__section" data-testid="build-panel">
      <section>
        <h3>{t('sec.size')}</h3>
        <Seg
          label={t('sec.size')}
          testId="size"
          value={recipe.size}
          onChange={setSize}
          options={SIZES.map((s) => ({ value: s, label: <>{t(`size.${s}`)}<small>{SIZE_RADIUS[s] * 2} cm</small></> }))}
        />
      </section>
      <section>
        <h3>{t('sec.crust')}</h3>
        <Seg label={t('sec.crust')} testId="crust" value={recipe.crust} onChange={setCrust} options={CRUSTS.map((c) => ({ value: c, label: t(`crust.${c}`) }))} />
      </section>
      <section>
        <h3>{t('sec.sauce')}</h3>
        <Seg label={t('sec.sauce')} testId="sauce" value={recipe.sauce} onChange={setSauce} options={SAUCES.map((c) => ({ value: c, label: t(`sauce.${c}`) }))} />
      </section>
      <section>
        <h3>{t('sec.cheese')}</h3>
        <Seg label={t('sec.cheese')} testId="cheese" value={recipe.cheese} onChange={setCheese} options={CHEESES.map((c) => ({ value: c, label: t(`cheese.${c}`) }))} />
      </section>
      <section>
        <div className="row">
          <h3>
            {t('sec.toppings')} <span className="muted" data-testid="topping-count">{t('tp.count', { n: count })}</span>
          </h3>
          <button type="button" className="link-btn" onClick={clearToppings} disabled={!count} data-testid="clear-toppings">
            <Icon name="trash" size={16} /> {t('tp.clearAll')}
          </button>
        </div>
        {selected ? null : <p className="hint">{t('tp.hint')}</p>}
        <div className="tgrid" data-testid="topping-grid">
          {TOPPINGS.map((d) => (
            <Fragment key={d.id}>
              <ToppingChip id={d.id} />
              {selected === d.id ? <ToppingEditor id={d.id} /> : null}
            </Fragment>
          ))}
        </div>
      </section>
      <details className="details" data-testid="price-details">
        <summary>{t('cart.details')} · {money(price.total)}</summary>
        <ul className="lines">
          {price.lines.map((l, i) => (
            <li key={`${l.kind}-${l.id}-${i}`}>
              <span>
                {l.kind === 'base' ? t('price.base', { size: t(`size.${l.id as 'S'}`) })
                  : l.kind === 'topping' ? `${t(`tp.${l.id as ToppingId}`)} · ${t(`amt.${l.amount as 'light'}`)} · ${t(`side.${l.side as 'whole'}`)}`
                  : l.kind === 'crust' ? t(`crust.${l.id as 'thick'}`)
                  : l.kind === 'sauce' ? t(`sauce.${l.id as 'bbq'}`)
                  : t(`cheese.${l.id as 'cheddar'}`)}
              </span>
              <b>{money(l.price)}</b>
            </li>
          ))}
        </ul>
      </details>
      <button type="button" className="link-btn" onClick={newPizza} data-testid="new-pizza">
        <Icon name="undo" size={16} /> {t('common.newPizza')}
      </button>
    </div>
  );
}
