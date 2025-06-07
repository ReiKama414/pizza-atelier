import { useMemo, useState } from 'react';
import { priceRecipe } from '../engine/pricing';
import { encodeRecipe, shareUrl } from '../engine/share';
import { LANGS, type Lang } from '../i18n';
import { getActiveStage } from '../render/registry';
import { assetCount } from '../render/assets';
import * as db from '../store/db';
import { cartTotal, currentRecipe, useStore, type Theme } from '../store/useStore';
import { Icon, Modal, Seg, money } from './common';
import { download, useT } from './hooks';
import type { ToppingId } from '../engine/types';

const newOrderId = () => Math.floor(1000 + Math.random() * 9000).toString();

export function CartModal() {
  const t = useT();
  const cart = useStore((s) => s.cart);
  const setModal = useStore((s) => s.setModal);
  const { changeQty, removeFromCart, clearCart } = useStore.getState();
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [orderId, setOrderId] = useState('');
  const total = cartTotal(cart);

  const place = () => {
    setOrderId(newOrderId());
    clearCart();
    setStep('done');
  };

  return (
    <Modal title={t('cart.title')} onClose={() => setModal(null)} testId="cart-modal">
      {step === 'done' ? (
        <div data-testid="order-done">
          <div className="sim-banner">{t('cart.simBanner')}</div>
          <p>{t('cart.orderDone', { id: orderId })}</p>
          <button type="button" className="btn btn--primary" onClick={() => setModal(null)}>{t('common.close')}</button>
        </div>
      ) : cart.length === 0 ? (
        <p className="hint" data-testid="cart-empty">{t('cart.empty')}</p>
      ) : (
        <>
          {step === 'checkout' ? <div className="sim-banner" data-testid="sim-banner">{t('cart.simBanner')}</div> : null}
          <ul className="cart" data-testid="cart-list">
            {cart.map((c, i) => {
              const p = priceRecipe(c.recipe);
              return (
                <li key={c.id} className="cart__item" data-testid="cart-item">
                  <div className="cart__top">
                    <b>{t('cart.item', { n: i + 1 })}</b>
                    <span data-testid="cart-line-total">{money(p.total * c.qty)}</span>
                  </div>
                  <details>
                    <summary>{t('cart.details')} · {money(p.total)} {t('cart.each')}</summary>
                    <ul className="lines">
                      {p.lines.map((l, k) => (
                        <li key={k}>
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
                  {step === 'cart' ? (
                    <div className="cart__ctl">
                      <button type="button" className="icon-btn" aria-label={t('cart.decrease')} data-testid="cart-dec" onClick={() => changeQty(c.id, -1)}><Icon name="minus" /></button>
                      <b data-testid="cart-qty" aria-live="polite">{c.qty}</b>
                      <button type="button" className="icon-btn" aria-label={t('cart.increase')} data-testid="cart-inc" onClick={() => changeQty(c.id, 1)}><Icon name="plus" /></button>
                      <button type="button" className="link-btn" data-testid="cart-remove" onClick={() => removeFromCart(c.id)}><Icon name="trash" size={16} /> {t('cart.remove')}</button>
                    </div>
                  ) : (
                    <span className="muted">× {c.qty}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="cart__total"><span>{t('cart.total')}</span><b data-testid="cart-total">{money(total)}</b></div>
          <div className="btnrow">
            {step === 'cart' ? (
              <>
                <button type="button" className="btn btn--primary" onClick={() => setStep('checkout')} data-testid="cart-checkout">{t('cart.checkout')}</button>
                <button type="button" className="btn" onClick={clearCart} data-testid="cart-clear">{t('cart.clear')}</button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn--primary" onClick={place} data-testid="cart-place">{t('cart.confirm')}</button>
                <button type="button" className="btn" onClick={() => setStep('cart')}>{t('cart.back')}</button>
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

export function ShareModal() {
  const t = useT();
  const setModal = useStore((s) => s.setModal);
  const notify = useStore((s) => s.notify);
  const recipe = useStore((s) => s.recipe);
  const bake = useStore((s) => s.bake.progress);
  const snap = useMemo(() => currentRecipe({ recipe, bake: { progress: bake, status: 'idle' } }), [recipe, bake]);
  const url = useMemo(() => shareUrl(snap), [snap]);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify(t('share.copied'));
    } catch {
      const el = document.getElementById('share-url') as HTMLInputElement | null;
      el?.select();
      notify(t('share.failed'), 'error');
    }
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ title: t('app.name'), text: t('share.text'), url });
    } catch {
      /* user cancelled */
    }
  };
  const png = async () => {
    const blob = await getActiveStage()?.toBlob();
    if (blob) download(blob, 'pizza-atelier.png', 'image/png');
    else notify(t('share.pngFailed'), 'error');
  };
  const json = () =>
    download(db.buildExport([{ name: t('app.name'), recipe: snap }]), `pizza-${encodeRecipe(snap).slice(0, 8)}.json`);

  return (
    <Modal title={t('share.title')} onClose={() => setModal(null)} testId="share-modal">
      <label className="field">
        <span>{t('share.url')}</span>
        <input id="share-url" className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} data-testid="share-url" />
      </label>
      <div className="btnrow">
        <button type="button" className="btn btn--primary" onClick={() => void copy()} data-testid="share-copy"><Icon name="copy" /> {t('share.copy')}</button>
        {canShare ? <button type="button" className="btn" onClick={() => void nativeShare()} data-testid="share-native"><Icon name="share" /> {t('share.native')}</button> : null}
        <button type="button" className="btn" onClick={() => void png()} data-testid="share-png"><Icon name="download" /> {t('share.png')}</button>
        <button type="button" className="btn" onClick={json} data-testid="share-json"><Icon name="download" /> {t('share.json')}</button>
      </div>
    </Modal>
  );
}

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}
let deferred: InstallEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
  });
}

export function SettingsModal() {
  const t = useT();
  const setModal = useStore((s) => s.setModal);
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.theme);
  const offlineReady = useStore((s) => s.offlineReady);
  const { setLang, setTheme } = useStore.getState();
  const a = assetCount();
  const hasSW = typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  return (
    <Modal title={t('set.title')} onClose={() => setModal(null)} testId="settings-modal">
      <section className="field">
        <span>{t('set.language')}</span>
        <Seg<Lang> label={t('set.language')} testId="lang" value={lang} onChange={setLang} options={LANGS.map((l) => ({ value: l.id, label: l.label }))} />
      </section>
      <section className="field">
        <span>{t('set.theme')}</span>
        <Seg<Theme> label={t('set.theme')} testId="theme" value={theme} onChange={setTheme} options={(['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`theme.${v}`) }))} />
      </section>
      <section className="field">
        <span>{t('set.install')}</span>
        {deferred ? (
          <button type="button" className="btn btn--primary" onClick={() => void deferred?.prompt()}>{t('set.installBtn')}</button>
        ) : (
          <p className="hint">{t('set.installHint')}</p>
        )}
      </section>
      <section className="field">
        <span>{t('set.offline')}</span>
        <p className="hint" data-testid="offline-status">{offlineReady || hasSW ? t('set.offlineReady') : t('set.offlineNone')}</p>
      </section>
      {a.total > 0 ? (
        <section className="field">
          <span>{t('set.assets')}</span>
          <p className="hint">{t('set.assetsInfo', { loaded: a.loaded, total: a.total })}</p>
        </section>
      ) : null}
    </Modal>
  );
}
