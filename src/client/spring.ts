/**
 * Damped harmonic oscillator, semi-implicit Euler at a fixed 240 Hz substep.
 * Values are arrays so one spring can drive x / y / rotation together.
 */

export interface SpringConfig {
  /** stiffness */
  readonly k: number;
  /** damping */
  readonly c: number;
}

export const SPRINGS = {
  press: { k: 700, c: 30 },
  snap: { k: 420, c: 30 },
  needle: { k: 170, c: 19 },
  toss: { k: 260, c: 18 },
  ui: { k: 520, c: 40 },
  tilt: { k: 160, c: 18 },
  shake: { k: 900, c: 14 },
} as const satisfies Record<string, SpringConfig>;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Values = readonly number[];

interface ToOptions {
  velocity?: Values;
  onRest?: () => void;
}

const STEP = 1 / 240;

export class Spring {
  private x: number[];
  private v: number[];
  private t: number[];
  private raf = 0;
  private last = 0;
  private restCb: (() => void) | null = null;

  constructor(
    initial: number | Values,
    private readonly cfg: SpringConfig,
    private readonly onUpdate: (x: Values) => void,
  ) {
    this.x = typeof initial === "number" ? [initial] : [...initial];
    this.v = this.x.map(() => 0);
    this.t = [...this.x];
  }

  get value(): Values {
    return this.x;
  }

  get moving(): boolean {
    return this.raf !== 0;
  }

  to(target: number | Values, opts: ToOptions = {}): this {
    this.t = typeof target === "number" ? [target] : [...target];
    if (opts.velocity) this.v = this.t.map((_, i) => opts.velocity?.[i] ?? 0);
    if (opts.onRest) this.restCb = opts.onRest;
    if (prefersReducedMotion()) {
      this.jump(this.t);
      return this;
    }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
    return this;
  }

  jump(value: number | Values): this {
    this.stop();
    this.x = typeof value === "number" ? [value] : [...value];
    this.t = [...this.x];
    this.v = this.x.map(() => 0);
    this.onUpdate(this.x);
    this.rest();
    return this;
  }

  stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private rest(): void {
    const cb = this.restCb;
    this.restCb = null;
    cb?.();
  }

  private tick = (now: number): void => {
    let dt = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    while (dt > 0) {
      const h = Math.min(STEP, dt);
      dt -= h;
      for (let i = 0; i < this.x.length; i++) {
        const a = -this.cfg.k * (this.x[i]! - this.t[i]!) - this.cfg.c * this.v[i]!;
        this.v[i]! += a * h;
        this.x[i]! += this.v[i]! * h;
      }
    }
    const settled = this.x.every((x, i) => Math.abs(x - this.t[i]!) < 0.02 && Math.abs(this.v[i]!) < 0.05);
    if (settled) {
      this.x = [...this.t];
      this.v = this.v.map(() => 0);
      this.raf = 0;
      this.onUpdate(this.x);
      this.rest();
      return;
    }
    this.onUpdate(this.x);
    this.raf = requestAnimationFrame(this.tick);
  };
}

/** One translate/rotate spring per element, shared by drag and FLIP so they never fight. */
const nodeSprings = new WeakMap<HTMLElement, Spring>();

export function nodeSpring(el: HTMLElement): Spring {
  let s = nodeSprings.get(el);
  if (!s) {
    s = new Spring([0, 0, 0], SPRINGS.toss, ([x = 0, y = 0, r = 0]) => {
      el.style.transform = x || y || r ? `translate(${x}px, ${y}px) rotate(${r}deg)` : "";
    });
    nodeSprings.set(el, s);
  }
  return s;
}

const scaleSprings = new WeakMap<HTMLElement, Spring>();

/** Scale spring for press feedback and "pop" confirmations. */
export function scaleSpring(el: HTMLElement): Spring {
  let s = scaleSprings.get(el);
  if (!s) {
    s = new Spring(1, SPRINGS.press, ([v = 1]) => {
      el.style.scale = v === 1 ? "" : String(v);
    });
    scaleSprings.set(el, s);
  }
  return s;
}

/** A quick press-and-release pop, e.g. when a file lands or a card is chosen. */
export function pop(el: HTMLElement, from = 0.96): void {
  scaleSpring(el).jump(from).to(1, { velocity: [2] });
}

const shakeSprings = new WeakMap<HTMLElement, Spring>();

/** Horizontal "no" shake for invalid forms. */
export function shake(el: HTMLElement): void {
  let s = shakeSprings.get(el);
  if (!s) {
    s = new Spring(0, SPRINGS.shake, ([x = 0]) => {
      el.style.translate = x ? `${x}px 0` : "";
    });
    shakeSprings.set(el, s);
  }
  s.jump(0).to(0, { velocity: [-520] });
}
