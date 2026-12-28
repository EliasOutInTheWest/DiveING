import { runSea, type SeaOrder } from './sea';

// The background process of the sea (see sea.ts): first it gets the canvas, then orders.
type First = { canvas: OffscreenCanvas; density: number };

let sea: ((o: SeaOrder) => void) | null = null;
self.onmessage = (e: MessageEvent<First | SeaOrder>) => {
  if ('canvas' in e.data) {
    try {
      sea = runSea(e.data.canvas, e.data.density);
    } catch {
      sea = null;
    }
    if (!sea) self.postMessage('no');
    return;
  }
  sea?.(e.data);
};
