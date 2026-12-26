import { useEffect, useRef, useState } from 'react';
import { calm } from './motion';

/** CSS na pole muna para mabilis ang bukas; papalitan ng 3D kapag kaya ng phone at hindi naka-data saver. */
export function Pole() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (calm() || saver) return;
    let stop: (() => void) | undefined, gone = false;
    const start = setTimeout(() => import('./pole3d').then(({ mountPole }) => {
      const el = canvas.current;
      if (gone || !el) return;
      stop = mountPole(el.parentElement!, el); setReady(true);
    }).catch(() => { /* walang WebGL: maiiwan ang CSS na pole */ }), 150);
    return () => { gone = true; clearTimeout(start); stop?.(); };
  }, []);
  return (
    <>
      {!ready && <div className="pole" aria-hidden="true"><i className="cap" /><div className="tube"><div className="stripes" /></div><i className="cap" /></div>}
      <canvas ref={canvas} className={ready ? 'pole3d on' : 'pole3d'} aria-hidden="true" />
    </>
  );
}
