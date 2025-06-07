import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { getActiveStage } from '../render/registry';
import { useReducedMotion } from './hooks';

interface Flight {
  id: number;
  src: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

let seq = 0;
const EVT = 'pizza:fly-to-cart';

/** Launch a mini pizza from the stage into the cart button. */
export function flyToCart(): void {
  const stage = getActiveStage();
  const cart = document.querySelector('[data-testid="open-cart"]');
  const canvas = document.querySelector('[data-testid="pizza-canvas"]');
  if (!stage || !cart || !canvas) return;
  const a = canvas.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  const detail: Flight = {
    id: ++seq,
    src: stage.thumb(96),
    from: { x: a.left + a.width / 2, y: a.top + a.height / 2 },
    to: { x: b.left + b.width / 2, y: b.top + b.height / 2 },
  };
  window.dispatchEvent(new CustomEvent(EVT, { detail }));
}

export function FlyLayer() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const reduced = useReducedMotion();
  useEffect(() => {
    const on = (e: Event) => {
      if (reduced) return;
      setFlights((f) => [...f, (e as CustomEvent<Flight>).detail]);
    };
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, [reduced]);
  return (
    <>
      {flights.map((f) => (
        <motion.img
          key={f.id}
          className="fly"
          src={f.src}
          alt=""
          width={72}
          height={72}
          initial={{ x: f.from.x - 36, y: f.from.y - 36, scale: 1, opacity: 1, rotate: 0 }}
          animate={{
            x: [f.from.x - 36, (f.from.x + f.to.x) / 2 - 36, f.to.x - 36],
            y: [f.from.y - 36, Math.min(f.from.y, f.to.y) - 90, f.to.y - 36],
            scale: [1, 1.15, 0.2],
            rotate: [0, 120, 300],
            opacity: [1, 1, 0.2],
          }}
          transition={{ duration: 0.85, ease: 'easeInOut', times: [0, 0.45, 1] }}
          onAnimationComplete={() => setFlights((l) => l.filter((x) => x.id !== f.id))}
        />
      ))}
    </>
  );
}
