import { clamp, nodeSpring } from "./spring";

interface Sample {
  x: number;
  y: number;
  t: number;
}

function velocityOf(samples: readonly Sample[]): [number, number] {
  const a = samples[0];
  const b = samples[samples.length - 1];
  if (!a || !b || b.t <= a.t) return [0, 0];
  return [((b.x - a.x) / (b.t - a.t)) * 1000, ((b.y - a.y) / (b.t - a.t)) * 1000];
}

const INTERACTIVE = "button, input, select, textarea, a, label";

export interface DropZone {
  id: string;
  el: HTMLElement;
}

/** Keeps drop-zone elements by id; `ref(id)` is a stable callback ref, `list()` is read while dragging. */
export class ZoneRegistry {
  private els = new Map<string, HTMLElement>();
  private refs = new Map<string, (el: HTMLElement | null) => void>();

  ref(id: string): (el: HTMLElement | null) => void {
    let cb = this.refs.get(id);
    if (!cb) {
      cb = (el) => {
        if (el) this.els.set(id, el);
        else this.els.delete(id);
      };
      this.refs.set(id, cb);
    }
    return cb;
  }

  list = (): DropZone[] => [...this.els].map(([id, el]) => ({ id, el }));
}

export interface DragOptions {
  zones: () => DropZone[];
  /** Pull toward a zone once the pointer is this close to it (px). */
  magnet?: number;
  /** On touch, only this selector starts a drag so the page can still scroll. */
  touchHandle?: string;
  /** Selector inside the node that must not start a drag (form controls). */
  ignore?: string;
  onStart?: () => void;
  /**
   * Called with the zone the item was dropped on. Snapshot FLIP positions before changing state.
   * Return false to refuse the drop (e.g. same zone) and spring the item back.
   */
  onDrop: (zoneId: string, velocity: [number, number]) => boolean;
}

/**
 * Pointer drag with velocity tracking, a magnetic pull toward nearby drop zones and a springy
 * return when dropped outside one. Returns a cleanup function.
 */
export function attachDrag(node: HTMLElement, opts: DragOptions): () => void {
  const magnet = opts.magnet ?? 56;
  const spring = nodeSpring(node);
  let id: number | null = null;
  let sx = 0;
  let sy = 0;
  let dragging = false;
  let hot: DropZone | null = null;
  let samples: Sample[] = [];

  const suppressClick = (ev: Event) => {
    ev.stopPropagation();
    ev.preventDefault();
  };

  const setHot = (zone: DropZone | null) => {
    hot = zone;
    for (const z of opts.zones()) z.el.classList.toggle("is-hot", z === zone);
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as Element;
    if (opts.touchHandle && e.pointerType !== "mouse" && !target.closest(opts.touchHandle)) return;
    if (opts.ignore && target.closest(opts.ignore)) return;
    id = e.pointerId;
    const [x = 0, y = 0] = spring.value;
    sx = e.clientX - x;
    sy = e.clientY - y;
    dragging = false;
    samples = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - sx;
    let dy = e.clientY - sy;
    if (!dragging) {
      if (Math.hypot(dx, dy) < 5) return;
      dragging = true;
      node.setPointerCapture(e.pointerId);
      node.classList.add("is-dragging");
      opts.onStart?.();
    }
    samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
    const zones = opts.zones();
    const within = (z: DropZone, pad: number) => {
      const r = z.el.getBoundingClientRect();
      return e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad;
    };
    const near = zones.find((z) => within(z, 0)) ?? zones.find((z) => within(z, magnet));
    setHot(near ?? null);
    if (near) {
      const r = near.el.getBoundingClientRect();
      const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      if (!inside) {
        dx += (clamp(e.clientX, r.left, r.right) - e.clientX) * 0.35;
        dy += (clamp(e.clientY, r.top, r.bottom) - e.clientY) * 0.35;
      }
    }
    const [vx] = velocityOf(samples);
    spring.jump([dx, dy, clamp(vx / 120, -7, 7)]);
  };

  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (!dragging) return;
    dragging = false;
    node.classList.remove("is-dragging");
    const zone = hot;
    setHot(null);
    const v = velocityOf(samples);
    node.addEventListener("click", suppressClick, { capture: true, once: true });
    // The click that follows a drag is swallowed above; drop it if none comes.
    setTimeout(() => node.removeEventListener("click", suppressClick, { capture: true }), 0);
    if (!zone || !opts.onDrop(zone.id, v)) spring.to([0, 0, 0], { velocity: [v[0], v[1], 0] });
  };

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", end);
  node.addEventListener("pointercancel", end);
  return () => {
    node.removeEventListener("pointerdown", down);
    node.removeEventListener("pointermove", move);
    node.removeEventListener("pointerup", end);
    node.removeEventListener("pointercancel", end);
  };
}

export interface FlickOptions {
  onMove: (dx: number) => void;
  onRelease: (dx: number, vx: number) => void;
  ignore?: string;
}

/** Horizontal flick with velocity; vertical movement is left to the page scroll. */
export function attachFlick(node: HTMLElement, opts: FlickOptions): () => void {
  const ignore = opts.ignore ?? INTERACTIVE;
  let id: number | null = null;
  let sx = 0;
  let sy = 0;
  let dx = 0;
  let locked: "x" | "y" | null = null;
  let samples: Sample[] = [];

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest(ignore)) return;
    id = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0;
    locked = null;
    samples = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - sx;
    const my = e.clientY - sy;
    if (!locked) {
      if (Math.hypot(mx, my) < 6) return;
      locked = Math.abs(mx) > Math.abs(my) ? "x" : "y";
      if (locked === "y") {
        id = null;
        return;
      }
      node.setPointerCapture(e.pointerId);
    }
    dx = mx;
    samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
    opts.onMove(dx);
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (locked !== "x") return;
    opts.onRelease(dx, velocityOf(samples)[0]);
  };

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", end);
  node.addEventListener("pointercancel", end);
  return () => {
    node.removeEventListener("pointerdown", down);
    node.removeEventListener("pointermove", move);
    node.removeEventListener("pointerup", end);
    node.removeEventListener("pointercancel", end);
  };
}
