import { runSea, type SeaOrder } from './sea';

// Puts the sea into a box of the page (a file of its own: sea.worker.ts and sea.ts must not lead back to each other)
export function openSea(box: HTMLElement): { order: (o: SeaOrder) => void; close: () => void } {
  const density = window.devicePixelRatio || 1;
  let canvas = document.createElement('canvas');
  let now: SeaOrder = {}; // the latest of everything, in case the background process does not start
  let closed = false;
  let send: ((o: SeaOrder) => void) | null = null;
  let worker: Worker | null = null;
  box.append(canvas);

  const here = () => {
    worker?.terminate();
    worker = null;
    if (closed) return;
    canvas.remove(); // a canvas that was given away cannot come back
    canvas = document.createElement('canvas');
    box.append(canvas);
    send = runSea(canvas, density);
    send?.(now);
  };
  try {
    // Safari (and every browser on an iPhone) is quicker when the page draws it: there each picture has to travel back first
    if (/Apple/.test(navigator.vendor) || !('transferControlToOffscreen' in canvas) || typeof Worker === 'undefined') throw new Error('draw it here');
    worker = new Worker(new URL('./sea.worker.ts', import.meta.url), { type: 'module' });
    const off = canvas.transferControlToOffscreen();
    worker.onerror = here;
    worker.onmessage = here; // the only message is "I cannot draw"
    worker.postMessage({ canvas: off, density }, [off]);
    send = (o) => worker?.postMessage(o);
  } catch {
    here();
  }
  return {
    order(o) {
      now = { ...now, ...o };
      send?.(o);
    },
    close() {
      closed = true;
      send?.({ play: false });
      worker?.terminate();
      canvas.remove();
    },
  };
}
