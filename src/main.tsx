import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { initAssets } from './render/assets';
import { startPersistence, useStore } from './store/useStore';
import './styles/base.css';
import './styles/app.css';
import './styles/fx.css';

document.addEventListener(
  'pointerdown',
  (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('.btn, .seg__btn, .tchip, .icon-btn');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--rx', `${e.clientX - r.left}px`);
    el.style.setProperty('--ry', `${e.clientY - r.top}px`);
    el.classList.remove('rip');
    void el.offsetWidth;
    el.classList.add('rip');
    setTimeout(() => el.classList.remove('rip'), 520);
  },
  { passive: true },
);

startPersistence();
void initAssets();

window.__updateSW = registerSW({
  onNeedRefresh: () => useStore.setState({ needRefresh: true }),
  onOfflineReady: () => useStore.setState({ offlineReady: true }),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
