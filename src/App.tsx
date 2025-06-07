import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { priceRecipe } from './engine/pricing';
import { encodeRecipe, recipeFromHash } from './engine/share';
import * as db from './store/db';
import { currentRecipe, useStore, type Tab } from './store/useStore';
import { BuildPanel } from './ui/BuildPanel';
import { Icon, Pop, money } from './ui/common';
import { FlyLayer, flyToCart } from './ui/Fly';
import { useResolvedTheme, useT } from './ui/hooks';
import { CartModal, SettingsModal, ShareModal } from './ui/Modals';
import { ChallengeBar, OrdersPanel } from './ui/OrdersPanel';
import { OvenPanel } from './ui/OvenPanel';
import { SavedPanel } from './ui/SavedPanel';
import { StageView } from './ui/StageView';

const TABS: Tab[] = ['build', 'oven', 'orders', 'saved'];

function Header() {
  const t = useT();
  const count = useStore((s) => s.cart.reduce((a, c) => a + c.qty, 0));
  const setModal = useStore((s) => s.setModal);
  return (
    <header className="header">
      <div className="brand">
        <img src="./icons/icon.svg" alt="" width={28} height={28} />
        <div className="brand__text">
          <h1>{t('app.name')}</h1>
          <span className="muted">{t('app.tagline')}</span>
        </div>
      </div>
      <div className="header__actions">
        <button type="button" className="icon-btn" aria-label={t('hdr.share')} onClick={() => setModal('share')} data-testid="open-share">
          <Icon name="share" />
        </button>
        <button type="button" className="icon-btn" aria-label={t('hdr.cart')} onClick={() => setModal('cart')} data-testid="open-cart">
          <motion.span key={count} style={{ display: 'inline-flex' }} initial={{ rotate: count ? -18 : 0, scale: count ? 1.25 : 1 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 11 }}>
            <Icon name="cart" />
          </motion.span>
          {count > 0 ? <span key={count} className="badge" data-testid="cart-badge">{count}</span> : null}
        </button>
        <button type="button" className="icon-btn" aria-label={t('hdr.settings')} onClick={() => setModal('settings')} data-testid="open-settings">
          <Icon name="gear" />
        </button>
      </div>
    </header>
  );
}

function ActionBar() {
  const t = useT();
  const recipe = useStore((s) => s.recipe);
  const bake = useStore((s) => s.bake.progress);
  const notify = useStore((s) => s.notify);
  const refreshSaved = useStore((s) => s.refreshSaved);
  const total = priceRecipe({ ...recipe, bake }).total;
  const saved = useStore((s) => s.saved);
  const snap = currentRecipe({ recipe, bake: { progress: bake, status: 'idle' } });
  const code = encodeRecipe(snap);
  const match = saved.find((x) => encodeRecipe(x.recipe) === code);
  const toggleSave = async () => {
    const st = useStore.getState();
    try {
      if (match) {
        await db.deleteRecipe(match.id);
        await refreshSaved();
        notify(t('saved.removed', { name: match.name }));
      } else {
        const name = t('saved.defaultName', { n: st.saved.length + 1 });
        await db.saveRecipe(name, currentRecipe(st));
        await refreshSaved();
        notify(t('saved.saved', { name }));
      }
    } catch {
      notify(t('saved.storageError'), 'error');
    }
  };
  return (
    <div className="actionbar">
      <div className="actionbar__price">
        <span className="muted">{t('bar.total')}</span>
        <b data-testid="price-total"><Pop value={total}>{money(total)}</Pop></b>
      </div>
      <button type="button" className={`icon-btn icon-btn--lg heart-btn${match ? ' heart-btn--on' : ''}`} aria-label={match ? t('bar.unsave') : t('bar.save')} aria-pressed={!!match} onClick={() => void toggleSave()} data-testid="quick-save">
        <motion.span key={match ? 'on' : 'off'} style={{ display: 'inline-flex' }} initial={match ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 12 }}>
          <Icon name="heart" />
        </motion.span>
      </button>
      <button type="button" className="btn btn--primary btn--cta" onClick={() => { flyToCart(); useStore.getState().addToCart(); }} data-testid="add-to-cart">
        <Icon name="cart" /> {t('bar.addCart')}
      </button>
    </div>
  );
}

function Toast() {
  const toast = useStore((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  return (
    <div className="toast-zone" aria-live="polite">
      <AnimatePresence>
        {toast ? (
          <motion.div key={toast.id} className={`toast toast--${toast.kind}`} role="status" data-testid="toast" initial={{ y: 28, scale: 0.85, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 10, scale: 0.95, opacity: 0 }} transition={{ type: 'spring', stiffness: 460, damping: 24 }}>
            {toast.msg}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function UpdatePrompt() {
  const t = useT();
  const needRefresh = useStore((s) => s.needRefresh);
  if (!needRefresh) return null;
  return (
    <div className="update" role="alert" data-testid="update-prompt">
      <span>{t('set.update')}</span>
      <button type="button" className="btn btn--sm btn--primary" data-testid="update-now" onClick={() => void window.__updateSW?.(true)}>{t('set.reload')}</button>
      <button type="button" className="btn btn--sm" onClick={() => useStore.setState({ needRefresh: false })}>{t('set.later')}</button>
    </div>
  );
}

declare global {
  interface Window {
    __updateSW?: (reload?: boolean) => Promise<void>;
  }
}

export default function App() {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const tab = useStore((s) => s.tab);
  const modal = useStore((s) => s.modal);
  const setTab = useStore((s) => s.setTab);
  const theme = useResolvedTheme();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#171717' : '#F6F0E6');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh-TW' ? 'zh-Hant' : lang;
    document.title = t('app.name');
  }, [lang, t]);

  useEffect(() => {
    const load = () => {
      if (!/[#&]r=/.test(location.hash)) return;
      const r = recipeFromHash(location.hash);
      const st = useStore.getState();
      if (r) {
        st.loadRecipe(r);
        st.setTab('build');
        st.notify(st.t('toast.sharedLoaded'));
      } else st.notify(st.t('toast.shareBad'), 'error');
      history.replaceState(null, '', location.pathname + location.search);
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  useEffect(() => {
    void useStore.getState().refreshSaved();
    void useStore.getState().refreshRuns();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        <Header />
        <main className="main">
          <StageView />
          <aside className="panel">
            <div className="tabs" role="tablist" aria-label={t('app.name')}>
              {TABS.map((k) => (
                <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="panel-body" className="tabs__btn" onClick={() => setTab(k)} data-testid={`tab-${k}`}>
                  {tab === k ? <motion.span className="tabs__line" layoutId="tabs-line" transition={{ type: 'spring', stiffness: 500, damping: 36 }} /> : null}
                  {t(`nav.${k}`)}
                </button>
              ))}
            </div>
            <div className="panel__body" id="panel-body" role="tabpanel" aria-labelledby={`tab-${tab}`}>
              <div className="tabpane" key={tab}>
                {tab !== 'orders' ? <ChallengeBar /> : null}
                {tab === 'build' ? <BuildPanel /> : tab === 'oven' ? <OvenPanel /> : tab === 'orders' ? <OrdersPanel /> : <SavedPanel />}
              </div>
            </div>
            <ActionBar />
          </aside>
        </main>
        <AnimatePresence>
          {modal === 'cart' ? <CartModal key="cart" /> : null}
          {modal === 'settings' ? <SettingsModal key="settings" /> : null}
          {modal === 'share' ? <ShareModal key="share" /> : null}
        </AnimatePresence>
        <Toast />
        <FlyLayer />
        <UpdatePrompt />
      </div>
    </MotionConfig>
  );
}
