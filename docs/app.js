/* FitCheck design preview — "Margin Notes". Vanilla JS, no build step. */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => reduceMQ.matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

  /* ================= Spring physics =================
     Damped harmonic oscillator, semi-implicit Euler at a fixed 240Hz substep.
     Values are arrays so one spring can drive x/y together. */
  const SPRINGS = {
    press:  { k: 700, c: 30 },   // button press / release
    snap:   { k: 420, c: 30 },   // chips & cards settling into a slot
    needle: { k: 170, c: 19 },   // score needle: a little overshoot, then settles
    toss:   { k: 260, c: 18 },   // thrown items returning home (bouncier)
    ui:     { k: 520, c: 40 }    // tab ink, segmented thumbs (critically-ish damped)
  };

  class Spring {
    constructor(initial, cfg, onUpdate) {
      this.x = [].concat(initial);
      this.v = this.x.map(() => 0);
      this.t = this.x.slice();
      this.k = cfg.k; this.c = cfg.c;
      this.onUpdate = onUpdate; this.onRest = null;
      this.raf = 0; this.last = 0;
    }
    to(target, opts = {}) {
      this.t = [].concat(target);
      if (opts.velocity) this.v = [].concat(opts.velocity);
      if (opts.onRest) this.onRest = opts.onRest;
      if (reduced()) { this.jump(this.t); return this; }
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
      return this;
    }
    jump(value) {
      cancelAnimationFrame(this.raf); this.raf = 0;
      this.x = [].concat(value); this.t = this.x.slice(); this.v = this.x.map(() => 0);
      this.onUpdate(this.x); this.rest();
    }
    rest() { const cb = this.onRest; this.onRest = null; if (cb) cb(); }
    tick = (now) => {
      let dt = Math.min((now - this.last) / 1000, 1 / 20); this.last = now;
      const h = 1 / 240;
      while (dt > 0) {
        const step = Math.min(h, dt); dt -= step;
        for (let i = 0; i < this.x.length; i++) {
          const a = -this.k * (this.x[i] - this.t[i]) - this.c * this.v[i];
          this.v[i] += a * step; this.x[i] += this.v[i] * step;
        }
      }
      const settled = this.x.every((x, i) => Math.abs(x - this.t[i]) < 0.02 && Math.abs(this.v[i]) < 0.05);
      if (settled) { this.x = this.t.slice(); this.v = this.v.map(() => 0); this.onUpdate(this.x); this.raf = 0; this.rest(); return; }
      this.onUpdate(this.x);
      this.raf = requestAnimationFrame(this.tick);
    };
  }

  /* ================= Toasts (spring in, flick to dismiss) ================= */
  const ICONS = {
    success: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>',
    error: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M10 6v5M10 14v.5"/></svg>',
    info: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 15 14 4l2 2L5 17H3z"/></svg>'
  };
  function toast(message, { type = "success", action, timeout = 4800 } = {}) {
    const box = $("#toasts");
    const t = el("div", `toast ${type}`);
    t.setAttribute("role", type === "error" ? "alert" : "status");
    t.innerHTML = `${ICONS[type]}<div class="t-msg"></div><button class="toast-x" type="button" aria-label="Dismiss">✕</button>`;
    $(".t-msg", t).textContent = message;
    if (action) {
      const b = el("button", "t-act"); b.type = "button"; b.textContent = action.label;
      b.addEventListener("click", () => { action.run(); close(0); });
      $(".t-msg", t).append(b);
    }
    box.append(t);
    const open = $$(".toast", box).filter((n) => n._close && !n._closed);
    if (open.length >= 3) open[0]._close(0);
    const s =new Spring([0, 40, 0], SPRINGS.snap, ([x, y, o]) => {
      t.style.transform = `translate(${x}px, ${y}px)`; t.style.opacity = String(clamp(1 - y / 40, 0, 1) * (1 - Math.min(Math.abs(x) / 260, 1)));
    });
    s.to([0, 0, 0]);
    let timer = setTimeout(() => close(0), timeout);
    let closed = false;
    function close(dir) {
      if (closed) return; closed = true; t._closed = true; clearTimeout(timer);
      if (dir) s.to([dir * 320, 0, 0], { onRest: () => t.remove() });
      else s.to([0, 40, 0], { onRest: () => t.remove() });
    }
    t._close = close;
    $(".toast-x", t).addEventListener("click", () => close(0));
    t.addEventListener("pointerenter", () => clearTimeout(timer));
    t.addEventListener("pointerleave", () => { if (!closed) timer = setTimeout(() => close(0), 2400); });
    flickable(t, {
      onMove: (dx) => s.jump([dx, 0, 0]),
      onRelease: (dx, vx) => { if (Math.abs(dx) > 90 || Math.abs(vx) > 700) close(Math.sign(dx || vx)); else s.to([0, 0, 0], { velocity: [vx, 0, 0] }); }
    });
    return t;
  }

  /* Horizontal flick helper with velocity tracking (used by toasts and bullet cards). */
  function flickable(node, { onMove, onRelease, onStart, ignore = "button, input, select, textarea, a" }) {
    let id = null, sx = 0, sy = 0, dx = 0, locked = null, samples = [];
    node.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(ignore)) return;
      id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; locked = null; samples = [{ x: e.clientX, t: e.timeStamp }];
    });
    node.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const mx = e.clientX - sx, my = e.clientY - sy;
      if (!locked) {
        if (Math.hypot(mx, my) < 6) return;
        locked = Math.abs(mx) > Math.abs(my) ? "x" : "y";
        if (locked === "y") { id = null; return; }
        node.setPointerCapture(id); if (onStart) onStart();
      }
      dx = mx; samples.push({ x: e.clientX, t: e.timeStamp }); if (samples.length > 6) samples.shift();
      onMove(dx);
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null;
      if (locked !== "x") return;
      const a = samples[0], b = samples[samples.length - 1];
      const vx = b && a && b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
      onRelease(dx, vx);
    };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
  }

  /* ================= Drag with inertia, magnetic drop zones, FLIP settle =================
     Used for skill chips and tracker cards. */
  function draggable(node, { zones, onDrop, magnet = 56, handle, onPress }) {
    let id = null, sx = 0, sy = 0, dragging = false, hot = null, samples = [];
    let offset = [0, 0];
    const spring = new Spring([0, 0, 0], SPRINGS.toss, ([x, y, r]) => {
      node.style.transform = x || y || r ? `translate(${x}px, ${y}px) rotate(${r}deg)` : "";
    });
    node.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      node.removeEventListener("click", stop, { capture: true });
      if (handle && e.pointerType !== "mouse" && !e.target.closest(handle)) return;
      if (e.target.closest("select")) return;
      id = e.pointerId; sx = e.clientX - spring.x[0]; sy = e.clientY - spring.x[1]; dragging = false;
      samples = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    });
    node.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - sx, dy = e.clientY - sy;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 5) return;
        dragging = true; node.setPointerCapture(id); node.classList.add("is-dragging");
        if (onPress) onPress();
      }
      samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); if (samples.length > 6) samples.shift();
      const vx = velocity()[0];
      // magnetic pull toward the nearest zone the pointer is close to
      hot = null;
      for (const z of zones()) {
        const r = z.getBoundingClientRect();
        if (e.clientX > r.left - magnet && e.clientX < r.right + magnet && e.clientY > r.top - magnet && e.clientY < r.bottom + magnet) { hot = z; break; }
      }
      zones().forEach((z) => z.classList.toggle("is-hot", z === hot));
      if (hot) {
        const r = hot.getBoundingClientRect();
        const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
        if (!inside) {
          const cx = clamp(e.clientX, r.left, r.right), cy = clamp(e.clientY, r.top, r.bottom);
          dx += (cx - e.clientX) * 0.35; dy += (cy - e.clientY) * 0.35;
        }
      }
      offset = [dx, dy];
      spring.jump([dx, dy, clamp(vx / 120, -7, 7)]);
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null;
      if (!dragging) return;
      node.classList.remove("is-dragging");
      zones().forEach((z) => z.classList.remove("is-hot"));
      const v = velocity();
      // suppress the click that follows a drag
      node.addEventListener("click", stop, { capture: true, once: true });
      if (hot && onDrop) {
        const target = hot; hot = null;
        flipMove(node, () => onDrop(node, target), spring, v);
      } else {
        spring.to([0, 0, 0], { velocity: [v[0], v[1], 0] });
      }
      dragging = false;
    };
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
    function velocity() {
      const a = samples[0], b = samples[samples.length - 1];
      if (!a || !b || b.t <= a.t) return [0, 0];
      return [((b.x - a.x) / (b.t - a.t)) * 1000, ((b.y - a.y) / (b.t - a.t)) * 1000];
    }
    node._spring = spring;
    return spring;
  }

  /* Move a node in the DOM, then spring it from where it was on screen to its new home. */
  function flipMove(node, mutate, spring, velocity = [0, 0]) {
    const before = node.getBoundingClientRect();
    const sp = spring || node._spring;
    mutate();
    if (sp) sp.jump([0, 0, 0]); else node.style.transform = "";
    const after = node.getBoundingClientRect();
    const dx = before.left - after.left, dy = before.top - after.top;
    if (!sp) return;
    sp.jump([dx, dy, 0]);
    sp.to([0, 0, 0], { velocity: [velocity[0] * 0.3, velocity[1] * 0.3, 0] });
  }

  /* FLIP for a whole list (compare reorder, tracker siblings). */
  function flipList(items, mutate) {
    const first = new Map(items.map((n) => [n, n.getBoundingClientRect()]));
    mutate();
    items.forEach((n, i) => {
      const a = first.get(n), b = n.getBoundingClientRect();
      const dy = a.top - b.top, dx = a.left - b.left;
      if (!dx && !dy) return;
      if (!n._flip) n._flip = new Spring([0, 0], SPRINGS.snap, ([x, y]) => { n.style.transform = x || y ? `translate(${x}px, ${y}px)` : ""; });
      n._flip.jump([dx, dy]);
      setTimeout(() => n._flip.to([0, 0]), reduced() ? 0 : i * 24);
    });
  }

  /* ================= Press physics for every button ================= */
  const pressSprings = new WeakMap();
  function pressOf(btn) {
    if (!pressSprings.has(btn)) pressSprings.set(btn, new Spring(1, SPRINGS.press, ([s]) => { btn.style.transform = s === 1 ? "" : `scale(${s})`; }));
    return pressSprings.get(btn);
  }
  let pressed = null;
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn, .version, .seg button, .theme-btn, .next-card");
    if (b && !b.disabled) { pressed = b; pressOf(b).to(0.955); }
  });
  const release = () => {
    if (pressed) pressOf(pressed).to(1, { velocity: [3] });
    pressed = null;
  };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);

  /* ================= Theme ================= */
  const themes = ["auto", "light", "dark"];
  let themeIdx = 0;
  $("#themeBtn").addEventListener("click", () => {
    themeIdx = (themeIdx + 1) % 3;
    const t = themes[themeIdx];
    if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
    const label = t === "auto" ? "Auto" : t === "light" ? "Light" : "Dark";
    $("#themeLabel").textContent = label;
    $("#themeBtn").setAttribute("aria-label", `Theme: ${t === "auto" ? "follows system" : label}. Click to change.`);
    renderSwatches();
  });

  /* ================= Tabs with springy ink underline ================= */
  const tabs = $$('[role="tab"]');
  const tabInk = el("span", "tab-ink"); tabInk.setAttribute("aria-hidden", "true");
  $(".tabs").append(tabInk);
  const inkSpring = new Spring([0, 1], SPRINGS.ui, ([x, w]) => { tabInk.style.transform = `translateX(${x}px) scaleX(${w})`; });
  function placeInk(tab, instant) {
    const x = tab.offsetLeft + 12, w = Math.max(tab.offsetWidth - 24, 1);
    instant ? inkSpring.jump([x, w]) : inkSpring.to([x, w]);
  }
  const onShow = {};
  function showPanel(id, { focus = false, push = true } = {}) {
    const tab = tabs.find((t) => t.getAttribute("aria-controls") === id);
    if (!tab) return;
    tabs.forEach((t) => { const on = t === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
    $$('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== id; });
    placeInk(tab);
    tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced() ? "auto" : "smooth" });
    if (focus) tab.focus();
    if (push && location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0, behavior: "auto" });
    if (onShow[id]) onShow[id]();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showPanel(t.getAttribute("aria-controls")));
    t.addEventListener("keydown", (e) => {
      let j = null;
      if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") j = 0;
      if (e.key === "End") j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); showPanel(tabs[j].getAttribute("aria-controls"), { focus: true }); }
    });
  });
  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-goto]");
    if (g) { e.preventDefault(); showPanel(g.dataset.goto); }
  });
  document.addEventListener("keydown", (e) => {
    const g = e.target.closest && e.target.closest("tr[data-goto]");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); showPanel(g.dataset.goto); }
  });
  window.addEventListener("resize", () => placeInk(tabs.find((t) => t.getAttribute("aria-selected") === "true"), true));

  /* ================= Segmented control (spring thumb) ================= */
  function segmented(group, onChange) {
    const thumb = el("span", "seg-thumb"); thumb.setAttribute("aria-hidden", "true"); group.prepend(thumb);
    const btns = $$("button", group);
    const sp = new Spring([0, 0], SPRINGS.ui, ([x, w]) => { thumb.style.transform = `translateX(${x}px)`; thumb.style.width = `${w}px`; });
    const place = (b, instant) => { const v = [b.offsetLeft, b.offsetWidth]; instant ? sp.jump(v) : sp.to(v); };
    const select = (b) => {
      btns.forEach((x) => { x.setAttribute("aria-checked", String(x === b)); x.tabIndex = x === b ? 0 : -1; });
      place(b); onChange(b.dataset.mode);
    };
    btns.forEach((b, i) => {
      b.addEventListener("click", () => select(b));
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault(); const n = btns[(i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length]; n.focus(); select(n);
      });
      b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
    });
    const sync = () => place(btns.find((b) => b.getAttribute("aria-checked") === "true"), true);
    requestAnimationFrame(sync);
    new ResizeObserver(sync).observe(group);
  }

  /* ================= (a) Landing ================= */
  function setupLanding() {
    const paper = $("#heroPaper"), sheet = $("#heroSheet");
    const tilt = new Spring([0, 0], { k: 160, c: 18 }, ([rx, ry]) => { sheet.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; });
    paper.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = paper.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      tilt.to([-py * 5, px * 6]);
    });
    paper.addEventListener("pointerleave", () => tilt.to([0, 0], { velocity: [0, 0] }));
    onShow.landing = () => { paper.classList.remove("is-drawn"); void paper.offsetWidth; paper.classList.add("is-drawn"); };

    let mode = "signin";
    segmented($(".auth .seg"), (m) => {
      mode = m;
      $("#authTitle").textContent = m === "signin" ? "Sign in to your resumes" : "Create your account";
      $("#authSubmit .btn-label").textContent = m === "signin" ? "Sign in" : "Create account";
      $("#pw").autocomplete = m === "signin" ? "current-password" : "new-password";
      $("#authErr").hidden = true;
    });
    const pwT = $(".pw-toggle");
    pwT.addEventListener("click", () => {
      const show = $("#pw").type === "password"; $("#pw").type = show ? "text" : "password";
      pwT.textContent = show ? "Hide" : "Show"; pwT.setAttribute("aria-pressed", String(show)); pwT.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
    const setErr = (input, errEl, msg) => { $(errEl).textContent = msg; input.setAttribute("aria-invalid", msg ? "true" : "false"); };
    $("#email").addEventListener("input", (e) => setErr(e.target, "#emailErr", ""));
    $("#pw").addEventListener("input", (e) => setErr(e.target, "#pwErr", ""));
    $("#authForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const email = $("#email"), pw = $("#pw"), btn = $("#authSubmit");
      if (btn.classList.contains("is-pending")) return;
      $("#authErr").hidden = true;
      let ok = true;
      if (!email.value.trim()) { setErr(email, "#emailErr", "Enter your email."); ok = false; }
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { setErr(email, "#emailErr", "That doesn't look like an email. Check for a missing @ or dot."); ok = false; }
      if (pw.value.length < 8) { setErr(pw, "#pwErr", `Use at least 8 characters (${pw.value.length} so far).`); ok = false; }
      if (!ok) { ($("[aria-invalid='true']", e.target) || email).focus(); shake(e.target); return; }
      btn.classList.add("is-pending"); btn.setAttribute("aria-disabled", "true");
      setTimeout(() => {
        btn.classList.remove("is-pending"); btn.removeAttribute("aria-disabled");
        toast(mode === "signin" ? "Signed in. Showing demo data for this preview." : "Account created. Upload your first resume to start.");
        showPanel("dashboard");
      }, 900);
    });
  }

  function shake(node) {
    const s = node._shake || (node._shake = new Spring(0, { k: 900, c: 14 }, ([x]) => { node.style.transform = x ? `translateX(${x}px)` : ""; }));
    s.jump(0); s.to(0, { velocity: [-520] });
  }

  /* ================= (b) Dashboard ================= */
  function setupDashboard() {
    const empty = $("#dashEmpty"), full = $("#dashFull");
    $("#emptyToggle").addEventListener("change", (e) => {
      empty.hidden = !e.target.checked; full.hidden = e.target.checked;
      if (e.target.checked) { empty.classList.remove("is-drawn"); void empty.offsetWidth; empty.classList.add("is-drawn"); }
    });
    $("#loadDemo").addEventListener("click", () => {
      $("#emptyToggle").checked = false; empty.hidden = true; full.hidden = false;
      toast("Demo resume loaded. It's marked as demo everywhere.");
    });
    $$(".version").forEach((v) => {
      v.tabIndex = 0; v.setAttribute("role", "button");
      v.setAttribute("aria-label", `${$(".v-name", v).textContent}: start a new match with this version`);
      v.addEventListener("click", () => showPanel("new"));
      v.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showPanel("new"); } });
    });
    const dlg = $("#deleteDialog"), conf = $("#delConfirm"), go = $("#delGo");
    $("#deleteBtn").addEventListener("click", () => { conf.value = ""; go.disabled = true; dlg.showModal(); conf.focus(); });
    conf.addEventListener("input", () => { go.disabled = conf.value.trim().toLowerCase() !== "delete"; });
    $("#deleteForm").addEventListener("submit", (e) => {
      if (e.submitter && e.submitter.value === "cancel") return;
      e.preventDefault(); if (!go.disabled) go.click();
    });
    go.addEventListener("click", () => {
      go.classList.add("is-pending"); go.disabled = true;
      setTimeout(() => {
        go.classList.remove("is-pending"); dlg.close();
        $("#emptyToggle").checked = true; $("#emptyToggle").dispatchEvent(new Event("change"));
        toast("All your data is deleted: account, resumes, matches and tracker. (Preview only, nothing was stored.)");
      }, 800);
    });
  }

  /* ================= (c) New match ================= */
  const DEMO_JD = `Ledgerline (demo company) — Backend Developer Intern, 6 months, Bengaluru / hybrid.
You will design and maintain REST APIs in Node.js and TypeScript, write unit tests, work with PostgreSQL and SQL, use Git in a team with code review, and deploy services to the cloud (AWS) using Docker on Linux.
Nice to have: Redis, CI/CD, Kafka, GraphQL, basic system design.
Who should apply: final or pre-final year students, 0–1 year experience.`;
  function setupNewMatch() {
    const file = $("#file"), drop = $("#drop"), jd = $("#jd"), out = $("#parseOut");
    let hasResume = false;
    const dropSpring = new Spring(1, SPRINGS.toss, ([s]) => { drop.style.transform = s === 1 ? "" : `scale(${s})`; });
    const setFile = (name, ok, msg) => {
      $("#fileErr").textContent = msg || "";
      drop.classList.toggle("is-bad", !ok); drop.classList.toggle("has-file", ok);
      file.setAttribute("aria-invalid", String(!ok));
      hasResume = ok;
      $("#dropTitle").innerHTML = ok ? `<span class="mono">${escapeHTML(name)}</span> ready · <u>change</u>` : "Drop your resume here, or <u>choose a file</u>";
      if (ok) { $("#st1").classList.add("is-done"); $("#st2").classList.add("is-on"); dropSpring.jump(0.97); dropSpring.to(1, { velocity: [2] }); }
      else shake(drop);
    };
    const check = (f) => {
      if (!f) return;
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      if (!["pdf", "docx"].includes(ext)) return setFile(f.name, false, `That's a .${ext} file. FitCheck reads PDF or DOCX. Export your resume as PDF and try again.`);
      if (f.size > 5 * 1024 * 1024) return setFile(f.name, false, `That file is ${(f.size / 1048576).toFixed(1)} MB. The limit is 5 MB. Try "Save as PDF" instead of printing to PDF.`);
      setFile(f.name, true);
    };
    file.addEventListener("change", () => check(file.files[0]));
    ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); if (!drop.classList.contains("is-over")) { drop.classList.add("is-over"); dropSpring.to(1.02); } }));
    ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("is-over"); dropSpring.to(1, { velocity: [-1] }); }));
    drop.addEventListener("drop", (e) => check(e.dataTransfer.files[0]));
    $("#useDemoResume").addEventListener("click", () => setFile("ananya-rao-backend-v3 (demo).pdf", true));
    const count = () => {
      const n = jd.value.trim().length; $("#jdCount").textContent = `${n} / 200 min`;
      if (n >= 200) { $("#jdErr").textContent = ""; jd.removeAttribute("aria-invalid"); }
    };
    jd.addEventListener("input", count);
    $("#useDemoJD").addEventListener("click", () => { jd.value = DEMO_JD; count(); jd.focus(); });

    const btn = $("#analyse");
    const run = () => {
      let ok = true;
      if (!hasResume) { $("#fileErr").textContent = "Add a resume first, or use the demo resume."; drop.classList.add("is-bad"); shake(drop); ok = false; }
      if (jd.value.trim().length < 200) { $("#jdErr").textContent = "Paste the full job description. Short snippets miss the requirements section."; jd.setAttribute("aria-invalid", "true"); if (ok) jd.focus(); ok = false; }
      if (!ok) return;
      if (btn.disabled) return;
      btn.disabled = true; btn.classList.add("is-pending"); $("#st2").classList.add("is-done");
      out.replaceChildren($("#tplSkeleton").content.cloneNode(true));
      out.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
      const steps = ["Reading resume…", "Finding sections…", "Extracting JD requirements…", "Comparing meanings…"];
      let i = 0;
      const tick = setInterval(() => { const s = $("#skStatus"); if (s) s.textContent = steps[Math.min(++i, steps.length - 1)]; }, 420);
      setTimeout(() => {
        clearInterval(tick); btn.disabled = false; btn.classList.remove("is-pending");
        if ($("#failToggle").checked) {
          out.replaceChildren($("#tplError").content.cloneNode(true));
          toast("Couldn't read the resume. Nothing was saved.", { type: "error" });
          return;
        }
        out.replaceChildren($("#tplParsed").content.cloneNode(true));
        $("#st3").classList.add("is-on");
        toast("Match ready: 68 for Ledgerline (demo).", { action: { label: "Open report", run: () => showPanel("report") } });
      }, 1700);
    };
    $("#matchForm").addEventListener("submit", (e) => { e.preventDefault(); run(); });
    out.addEventListener("click", (e) => { if (e.target.closest("[data-retry]")) { $("#failToggle").checked = false; run(); } });
  }

  /* ================= (d) Match report ================= */
  const model = { mustTotal: 10, mustHave: 7, niceTotal: 5, niceHave: 2, kwHit: 31, kwTotal: 48, sims: [0.81, 0.58, 0.86, 0.77, 0.58], secHave: 4, secTotal: 5 };
  const fmt = (n, d = 1) => n.toFixed(d);
  function computeParts(m) {
    const skillsPct = (m.mustHave + 0.5 * m.niceHave) / (m.mustTotal + 0.5 * m.niceTotal);
    const kwPct = m.kwHit / m.kwTotal;
    const expPct = m.sims.reduce((a, b) => a + b, 0) / m.sims.length;
    const secPct = m.secHave / m.secTotal;
    return [
      { key: "skills", name: "Skills coverage", w: 40, pct: skillsPct,
        f: `(<b>${m.mustHave}</b> must + 0.5 × <b>${m.niceHave}</b> nice) ÷ (${m.mustTotal} + 0.5 × ${m.niceTotal}) = ${fmt(skillsPct * 100)}% × 40` },
      { key: "kw", name: "Keyword overlap", w: 25, pct: kwPct,
        f: `<b>${m.kwHit}</b> of ${m.kwTotal} JD keywords appear in your resume = ${fmt(kwPct * 100)}% × 25` },
      { key: "exp", name: "Experience relevance", w: 25, pct: expPct,
        f: `average best similarity per responsibility (${m.sims.map((s) => fmt(s, 2)).join(" + ")}) ÷ ${m.sims.length} = ${fmt(expPct, 2)} × 25` },
      { key: "sec", name: "Section completeness", w: 10, pct: secPct,
        f: `<b>${m.secHave}</b> of ${m.secTotal} standard sections found (Contact, Education, Experience, Projects, Skills) × 10` }
    ];
  }
  const total = (parts) => Math.round(parts.reduce((a, p) => a + p.w * p.pct, 0));

  let gaugeSpring, lastScore = 0;
  function setupReport() {
    // ticks
    const ticks = $("#ticks");
    let svg = "";
    for (let v = 0; v <= 100; v += 2) {
      const th = Math.PI - (v / 100) * Math.PI, major = v % 10 === 0;
      const r1 = 110, r2 = major ? 120 : 115;
      svg += `<line class="tick${major ? " major" : ""}" x1="${120 + r1 * Math.cos(th)}" y1="${120 - r1 * Math.sin(th)}" x2="${120 + r2 * Math.cos(th)}" y2="${120 - r2 * Math.sin(th)}"/>`;
      if (v % 25 === 0) svg += `<text class="tick-l" x="${120 + 130 * Math.cos(th)}" y="${123 - 130 * Math.sin(th)}">${v}</text>`;
    }
    ticks.innerHTML = svg;
    $("#segs").innerHTML = '<path class="g-seg" d="M20 120 A100 100 0 0 1 220 120"/>'.repeat(4);

    const needle = $("#needle"), num = $("#scoreNum");
    gaugeSpring = new Spring(0, SPRINGS.needle, ([v]) => {
      needle.setAttribute("transform", `rotate(${-90 + clamp(v, -3, 103) * 1.8} 120 120)`);
      num.textContent = String(Math.round(clamp(v, 0, 100)));
    });

    renderBreakdown(true);
    renderSemantic();
    renderATS();
    setupSkillDrag();

    $("#replay").addEventListener("click", () => { gaugeSpring.jump(0); renderBreakdown(true); });
    onShow.report = () => { gaugeSpring.jump(0); renderBreakdown(true); };

    const bd = $("#breakdown"), gauge = $("#gauge");
    const focusSeg = (i) => { gauge.classList.toggle("has-focus", i != null); $$(".g-seg").forEach((s, j) => s.classList.toggle("is-focus", j === i)); };
    bd.addEventListener("pointerover", (e) => { const r = e.target.closest(".bd"); focusSeg(r ? Number(r.dataset.i) : null); });
    bd.addEventListener("pointerleave", () => focusSeg(null));
    bd.addEventListener("focusin", (e) => { const r = e.target.closest(".bd"); if (r) focusSeg(Number(r.dataset.i)); });
    bd.addEventListener("focusout", () => focusSeg(null));
  }

  function renderBreakdown(animate) {
    const parts = computeParts(model), score = total(parts);
    const bd = $("#breakdown");
    const prev = $$(".bd-pts", bd).map((n) => n.dataset.v);
    const prevP = $$(".bd-bar i", bd).map((n) => Number(n.dataset.p));
    bd.innerHTML = parts.map((p, i) => {
      const pts = p.w * p.pct; const changed = prev[i] && prev[i] !== fmt(pts);
      return `<li class="bd" tabindex="0" data-i="${i}" aria-label="${p.name}: ${fmt(pts)} of ${p.w} points">
        <span class="bd-name">${p.name}</span><span class="bd-w">× ${p.w}</span>
        <span class="bd-pts" data-v="${fmt(pts)}">${fmt(pts)}<small>/${p.w}</small></span>
        <span class="bd-bar" aria-hidden="true"><i data-p="${p.pct}"></i></span>
        <span class="bd-formula${changed ? " chg" : ""}">${p.f} = <b>${fmt(pts)}</b></span></li>`;
    }).join("") + `<li class="bd-total"><span>Fit score (rounded)</span><span class="mono">${score} / 100</span></li>`;
    $(".breakdown-card h2").textContent = `How the ${score} is computed`;
    $("#scoreText").textContent = `Fit score ${score} out of 100`;
    $("#verdict").innerHTML = verdict(score, model.mustTotal - model.mustHave);
    // gauge segments: each part's contribution laid end to end along the arc
    const L = Math.PI * 100; let start = 0;
    $$(".g-seg").forEach((s, i) => {
      const len = (parts[i].w * parts[i].pct) / 100 * L;
      s.style.strokeDasharray = `${Math.max(len - 1.5, 0)} ${L * 2}`; s.style.strokeDashoffset = String(-start);
      start += len;
    });
    animateBars(animate, prevP);
    if (gaugeSpring) gaugeSpring.to(score, { velocity: animate ? [0] : [(score - lastScore) * 4] });
    lastScore = score;
  }

  function verdict(score, missing) {
    const n = `${missing} must-have${missing === 1 ? "" : "s"}`;
    if (!missing) return score >= 75 ? "Strong fit. <strong>Every must-have is covered.</strong> Worth applying." : "Every must-have is covered. Now <strong>strengthen your bullets</strong> to lift the rest.";
    if (score >= 75) return `Strong fit, but <strong>${n} still missing</strong>. Mention them only if you can back them up.`;
    if (score >= 55) return `Decent fit. <strong>${n} missing</strong>, fix ${missing === 1 ? "it" : "those"} before applying.`;
    return `Long shot. <strong>${n} missing.</strong> Look for a closer role or try another version.`;
  }

  function animateBars(stagger, prevP = []) {
    $$("#breakdown .bd-bar i").forEach((bar, i) => {
      const p = Number(bar.dataset.p);
      const s = new Spring(0, SPRINGS.snap, ([x]) => { bar.style.transform = `scaleX(${clamp(x, 0, 1.02)})`; });
      if (stagger) setTimeout(() => s.to(p), reduced() ? 0 : 120 + i * 70);
      else { s.jump(prevP[i] != null ? prevP[i] : 0); s.to(p); }
    });
  }

  const SEM = [
    ["Design and maintain REST APIs", "Built backend endpoints for the fest registration portal", 0.81],
    ["Write unit tests", "Manually tested features before each release", 0.58],
    ["Work with relational databases", "Designed a PostgreSQL schema with 6 tables", 0.86],
    ["Use version control in a team", "Reviewed pull requests from 3 teammates on GitHub", 0.77],
    ["Deploy services to the cloud", "Hosted the attendance tracker on a free hosting tier", 0.58]
  ];
  function renderSemantic() {
    $("#sem").innerHTML = SEM.map(([jd, rs, v]) => {
      const ok = v >= 0.75;
      return `<li class="${ok ? "" : "below"}"><div class="sem-pair"><span class="jd">JD: ${jd}</span><span class="rs">${rs}</span></div>
      <div class="sem-val">${fmt(v, 2)}<small>${ok ? "counted" : "too far · reword"}</small></div>
      <div class="sem-bar" role="img" aria-label="Similarity ${fmt(v, 2)}, threshold 0.75"><i style="--v:${v}"></i></div></li>`;
    }).join("");
  }

  const ATS = [
    { s: "pass", t: "File format", d: "Text-based PDF. Every word is selectable, so parsers can read it." },
    { s: "pass", t: "Layout", d: "Single-column body, no tables or text boxes." },
    { s: "warn", t: "Contact info", d: "Email and phone found. No LinkedIn or GitHub link, which most tech JDs expect." },
    { s: "fail", t: "Standard section names", d: "\"My Work\" isn't a heading ATS parsers know, so your experience may be skipped. Rename it to \"Experience\".", fix: "Rename to Experience" },
    { s: "pass", t: "Dates", d: "One format throughout (Jun 2025 – Aug 2025)." },
    { s: "pass", t: "Length", d: "1 page. Right for a fresher." }
  ];
  const ATS_IC = { pass: '<path d="M3.5 8.5l3 3 6-7"/>', warn: '<path d="M8 4v5M8 12v.5"/>', fail: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>' };
  function renderATS() {
    $("#ats").innerHTML = ATS.map((a, i) => `<li class="${a.s}"><span class="ats-ic" aria-hidden="true"><svg viewBox="0 0 16 16">${ATS_IC[a.s]}</svg></span>
      <div><p class="ats-t">${a.t}</p><p class="ats-d">${a.d}</p>${a.fix && a.s === "fail" ? `<button class="btn btn-ghost btn-sm" type="button" data-fix="${i}">${a.fix}</button>` : ""}</div>
      <span class="ats-st">${a.s}</span></li>`).join("");
    const c = (s) => ATS.filter((a) => a.s === s).length;
    $("#atsSum").textContent = `${c("pass")} pass · ${c("warn")} warn · ${c("fail")} fail`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fix]"); if (!b) return;
    const a = ATS[Number(b.dataset.fix)];
    a.s = "pass"; a.d = "\"Experience\" heading found. Parsers now pick up your internship."; delete a.fix;
    model.secHave = 5; renderATS(); renderBreakdown(false);
    toast("Heading renamed in your draft. Section completeness is now 5 of 5.", { action: { label: "Undo", run: undoFix } });
  });
  function undoFix() {
    const a = ATS[3]; a.s = "fail"; a.d = "\"My Work\" isn't a heading ATS parsers know, so your experience may be skipped. Rename it to \"Experience\"."; a.fix = "Rename to Experience";
    model.secHave = 4; renderATS(); renderBreakdown(false);
  }

  function setupSkillDrag() {
    const trays = () => [$("#trayHave"), $("#trayLearn")];
    const live = $("#scoreText");
    const place = (chip, zone) => {
      const li = chip.parentElement;
      const kind = chip.dataset.kind;
      const was = chip.dataset.zone || "home";
      const now = zone === "home" ? "home" : zone.dataset.zone;
      if (was === now) return;
      if (was === "have") kind === "must" ? model.mustHave-- : model.niceHave--;
      if (now === "have") kind === "must" ? model.mustHave++ : model.niceHave++;
      chip.dataset.zone = now;
      chip.classList.toggle("in-have", now === "have"); chip.classList.toggle("in-learn", now === "learn");
      const list = now === "home" ? $(kind === "must" ? "#homeMust" : "#homeNice") : $(".tray-list", zone);
      list.append(li);
      chip.setAttribute("aria-label", `${chip.textContent.trim()}: ${now === "home" ? "missing" : now === "have" ? "you have used this, added to Skills" : "plan to learn"}. Press Enter to move.`);
      const before = lastScore;
      renderBreakdown(false);
      const diff = lastScore - before;
      if (now === "have") toast(`${chip.textContent.trim()} added to your Skills draft. Score ${before} → ${lastScore} (${diff >= 0 ? "+" : ""}${diff}). Back it up with a bullet.`);
      else if (now === "learn") toast(`${chip.textContent.trim()} saved to your learning list.`, { type: "info" });
      live.textContent = `${chip.textContent.trim()} moved. Fit score ${lastScore} out of 100`;
    };
    $$("#report .chip.miss").forEach((chip) => {
      chip.setAttribute("aria-label", `${chip.textContent.trim()}: missing. Press Enter to move.`);
      const sp = draggable(chip.parentElement, { zones: trays, onDrop: (li, zone) => place(chip, zone) });
      // keyboard and tap: cycle missing -> have -> learn -> missing
      chip.addEventListener("click", () => {
        const order = ["home", "have", "learn"];
        const next = order[(order.indexOf(chip.dataset.zone || "home") + 1) % 3];
        flipMove(chip.parentElement, () => place(chip, next === "home" ? "home" : $(next === "have" ? "#trayHave" : "#trayLearn")), sp);
        chip.focus();
      });
    });
  }

  /* ================= (e) Bullet improver ================= */
  const BULLETS = [
    { sec: "Experience · Demo Startup", orig: "Worked on backend of college fest website.",
      parts: ["<mark>Built REST API endpoints</mark> in <mark>Node.js</mark> and Express for the college fest website, handling ", { ph: "N", label: "number of registrations", w: false }, " registrations."],
      why: "Uses the JD's words <b>REST APIs</b> and <b>Node.js</b>. Express comes from your Skills section. The count is yours to fill." },
    { sec: "Experience · Demo Startup", orig: "Made the database faster.",
      parts: ["Cut <mark>PostgreSQL</mark> query time on the events table by ", { ph: "X%", label: "percentage improvement" }, " by ", { ph: "what you changed, e.g. adding an index", label: "what you changed", w: true }, "."],
      why: "Says <b>what</b>, <b>how much</b> and <b>how</b>. We don't know what you changed, so you write it." },
    { sec: "Projects · Attendance tracker", orig: "Did a project on attendance using Python.",
      parts: ["Built an attendance tracker in <mark>Python</mark> (Flask, SQLite) that ", { ph: "what it does", label: "what the tracker does", w: true }, "."],
      why: "Flask and SQLite are taken from your Projects section, not guessed." },
    { sec: "Summary", orig: "Team player with good communication skills.", cut: true,
      parts: ["Cut this line. The JD doesn't ask for it and a recruiter can't verify it. Use the space for proof, like the code reviews you did for 3 teammates."],
      why: "Removing a line is also an improvement." }
  ];
  function setupBullets() {
    const list = $("#bulletList");
    BULLETS.forEach((b, i) => {
      const li = el("li", "b-item");
      const html = b.parts.map((p) => typeof p === "string" ? p : `<input class="ph${p.w ? " wide" : ""}" type="text" placeholder="[${p.ph}]" aria-label="Fill in: ${p.label}" autocomplete="off">`).join("");
      li.innerHTML = `<div class="b-under" aria-hidden="true"><span class="l">${b.cut ? "Cut it" : "Accept"}</span><span class="r">Keep original</span></div>
        <article class="card b-card${b.cut ? " cut" : ""}" aria-labelledby="bh${i}">
          <div class="b-head"><p class="eyebrow" id="bh${i}">Bullet ${i + 1} · ${b.sec}</p><span class="b-state"></span></div>
          <div class="b-cols">
            <div class="b-col b-orig"><p class="label-h">You wrote</p><p class="txt">${b.orig}</p></div>
            <div class="b-col b-new"><p class="label-h pen-text">${b.cut ? "Suggestion" : "Suggested rewrite"}</p><p class="txt">${html}</p></div>
          </div>
          <p class="b-why">${b.why}</p>
          <div class="b-actions"></div>
        </article>`;
      list.append(li);
      wireBullet(li, b);
    });
    updateProgress();
  }
  function wireBullet(li, b) {
    const card = $(".b-card", li), under = $(".b-under", li), actions = $(".b-actions", li), state = $(".b-state", li);
    // swiping right uncovers the left label (accept); swiping left uncovers the right one (keep)
    const sp = new Spring(0, SPRINGS.toss, ([x]) => {
      card.style.transform = x ? `translateX(${x}px) rotate(${x / 90}deg)` : "";
      under.style.setProperty("--l", String(clamp(x / 110, 0, 1)));
      under.style.setProperty("--r", String(clamp(-x / 110, 0, 1)));
    });
    const inputs = $$(".ph", card);
    inputs.forEach((inp) => inp.addEventListener("input", () => { inp.classList.toggle("filled", !!inp.value.trim()); inp.removeAttribute("aria-invalid"); inp.style.width = inp.classList.contains("wide") ? "" : `${Math.max(6, inp.value.length + 2)}ch`; }));
    const render = () => {
      const s = li.dataset.state || "open";
      card.classList.toggle("accepted", s === "accepted"); card.classList.toggle("rejected", s === "rejected");
      inputs.forEach((i) => { i.readOnly = s !== "open"; });
      if (s === "open") {
        state.innerHTML = inputs.length ? `<span class="mono small pen-text">${inputs.length} to fill</span>` : "";
        actions.innerHTML = `<button class="btn" type="button" data-act="accept">${b.cut ? "Cut this line" : "Accept rewrite"}</button><button class="btn btn-ghost" type="button" data-act="reject">Keep original</button>`;
      } else {
        state.innerHTML = `<span class="b-stamp">${s === "accepted" ? (b.cut ? "Cut" : "Accepted") : "Kept original"}</span>`;
        actions.innerHTML = `<button class="btn btn-ghost btn-sm" type="button" data-act="undo">Undo</button>`;
      }
      updateProgress();
    };
    const decide = (choice) => {
      if (choice === "accept") {
        const empty = inputs.filter((i) => !i.value.trim());
        if (empty.length) {
          empty.forEach((i) => i.setAttribute("aria-invalid", "true"));
          empty[0].focus(); sp.to(0, { velocity: [-900] });
          toast(`Fill in ${empty.length === 1 ? "the highlighted box" : `the ${empty.length} highlighted boxes`} with your real numbers first. We won't guess them.`, { type: "error" });
          return false;
        }
      }
      li.dataset.state = choice === "accept" ? "accepted" : "rejected";
      render();
      if (choice === "accept") toast(b.cut ? "Line cut from your draft." : "Rewrite added to your draft resume.");
      return true;
    };
    actions.addEventListener("click", (e) => {
      const a = e.target.closest("[data-act]"); if (!a) return;
      if (a.dataset.act === "undo") { li.dataset.state = "open"; render(); $("[data-act='accept']", actions).focus(); return; }
      const ok = decide(a.dataset.act);
      if (ok) { sp.jump(a.dataset.act === "accept" ? 40 : -40); sp.to(0); const u = $("[data-act='undo']", actions); if (u) u.focus(); }
    });
    flickable(card, {
      onMove: (dx) => { if ((li.dataset.state || "open") === "open") sp.jump(dx * (Math.abs(dx) > 140 ? 0.6 : 1)); },
      onRelease: (dx, vx) => {
        if ((li.dataset.state || "open") !== "open") return sp.to(0);
        const go = Math.abs(dx) > 110 || Math.abs(vx) > 800;
        if (go) { const ok = decide(dx > 0 ? "accept" : "reject"); if (!ok) return; }
        sp.to(0, { velocity: [vx * 0.4] });
      }
    });
    render();
  }
  function updateProgress() {
    const items = $$("#bulletList .b-item");
    const done = items.filter((i) => i.dataset.state && i.dataset.state !== "open").length;
    $("#bulletProgress").textContent = `${done} of ${items.length} reviewed`;
  }

  /* ================= (f) Tracker ================= */
  const APPS = [
    { co: "Nimbus Kitchens", role: "Full-stack Intern", score: 59, status: "saved", date: null },
    { co: "Ledgerline", role: "Backend Developer Intern", score: 68, status: "applied", date: "02 Nov" },
    { co: "Coppergate Analytics", role: "Backend Intern", score: 63, status: "applied", date: "05 Nov" },
    { co: "Saffron Freight", role: "SDE Intern", score: 74, status: "interview", date: "28 Oct" },
    { co: "Kiranlink", role: "Frontend Intern", score: 81, status: "offer", date: "10 Oct" },
    { co: "Tarang Health", role: "Data Analyst Intern", score: 41, status: "rejected", date: "15 Oct" }
  ];
  const STATUSES = ["saved", "applied", "interview", "offer", "rejected"];
  const LABEL = { saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Rejected" };
  let trackerAdd = () => {};
  function setupTracker() {
    const board = $("#board");
    const cols = () => $$(".col", board);
    trackerAdd = (a) => { APPS.push(a); addCard(a, APPS.length - 1, true); counts(); };
    APPS.forEach((a, i) => addCard(a, i, false));
    function addCard(a, i, isNew) {
      const li = el("li", "card app");
      li.innerHTML = `<div class="app-top"><div><p class="app-co">${a.co} <span class="demo-tag">demo</span></p><p class="app-role">${a.role}</p></div>
        <span class="app-score mono${a.score < 50 ? " low" : ""}" aria-label="Fit ${a.score}">${a.score}</span></div>
        <div class="app-foot"><span class="app-date">${a.date ? `Applied ${a.date}` : "Not applied yet"}</span>
        <label class="sr-only" for="st-${i}">Status for ${a.co}</label>
        <select id="st-${i}">${STATUSES.map((s) => `<option value="${s}"${s === a.status ? " selected" : ""}>${LABEL[s]}</option>`).join("")}</select>
        <button class="grip" type="button" aria-hidden="true" tabindex="-1"><svg viewBox="0 0 16 16"><circle cx="5" cy="4" r="1.3"/><circle cx="11" cy="4" r="1.3"/><circle cx="5" cy="8" r="1.3"/><circle cx="11" cy="8" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="11" cy="12" r="1.3"/></svg></button></div>`;
      li._app = a;
      $(`.col[data-status="${a.status}"] .col-list`, board)[isNew ? "prepend" : "append"](li);
      const move = (status, opts = {}) => {
        if (a.status === status) return;
        const siblings = $$(".app", board).filter((n) => n !== li);
        const doMove = () => {
          a.status = status; $("select", li).value = status;
          if (status !== "saved" && !a.date) { a.date = "08 Nov"; $(".app-date", li).textContent = "Applied 08 Nov"; }
          $(`.col[data-status="${status}"] .col-list`, board).prepend(li);
          counts();
        };
        if (opts.fromDrag) { flipList(siblings, () => opts.fromDrag(doMove)); }
        else flipList([li, ...siblings], doMove);
        const msg = status === "interview" ? `${a.co} moved to Interview. Your report lists 3 skills to prepare.`
          : status === "offer" ? `Offer from ${a.co}. Well done.` : status === "rejected" ? `${a.co} marked rejected. It stays in your history.` : `${a.co} moved to ${LABEL[status]}.`;
        toast(msg, { type: status === "rejected" ? "info" : "success" });
      };
      $("select", li).addEventListener("change", (e) => move(e.target.value));
      const sp = draggable(li, { zones: cols, handle: ".grip", magnet: 0,
        onDrop: (node, col) => move(col.dataset.status, { fromDrag: (fn) => fn() }) });
      li._sp = sp;
    }
    counts();
    function counts() { cols().forEach((c) => { $(".col-h .mono", c).textContent = String($$(".app", c).length); }); }
  }

  /* ================= (g) Compare ================= */
  const CMP = {
    jds: { title: "Backend v3 against 4 jobs", sub: "Same resume, different jobs. Apply where the bar is longest, or close the gap first.",
      rows: [["Ledgerline", "Backend Developer Intern", 68, "Docker, Unit testing, AWS"], ["Saffron Freight", "SDE Intern", 74, "AWS"], ["Coppergate Analytics", "Backend Intern", 63, "Kafka, Docker"], ["Nimbus Kitchens", "Full-stack Intern", 59, "Next.js, Docker"]] },
    versions: { title: "3 versions against Ledgerline (demo)", sub: "Same job, different resumes. Send the version with the longest bar.",
      rows: [["Frontend v2", "Updated 21 Oct", 44, "Node.js, PostgreSQL, SQL"], ["Backend v3", "Updated 3 Nov", 68, "Docker, Unit testing, AWS"], ["General v1", "Updated 2 Sep", 52, "TypeScript, Docker"]] }
  };
  function setupCompare() {
    let mode = "jds", sorted = true;
    const list = $("#cmpList");
    const build = () => {
      const d = CMP[mode];
      $("#cmpTitle").textContent = d.title; $("#cmpSub").textContent = d.sub;
      const best = Math.max(...d.rows.map((r) => r[2]));
      list.innerHTML = d.rows.map(([n, s, v, gap]) => `<li data-v="${v}" class="${v === best ? "best" : ""}">
        <div class="cmp-name">${n} <span class="demo-tag">demo</span><span class="sub">${s}</span></div>
        <div class="cmp-bar"><div class="cmp-track" role="img" aria-label="Fit ${v} of 100"><i data-p="${v / 100}"></i></div>
        <span class="cmp-val">${v}${v === best ? '<svg class="ink-draw" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M8 22C8 8 40 4 62 5s34 6 32 17-30 15-52 14S4 31 9 15"/></svg>' : ""}</span></div>
        <div class="cmp-gap">Missing: <b>${gap}</b></div></li>`).join("");
      if (sorted) order(false);
      grow();
      list.classList.remove("is-drawn"); void list.offsetWidth; list.classList.add("is-drawn");
    };
    const grow = () => $$(".cmp-track i", list).forEach((bar, i) => {
      const s = new Spring(0, SPRINGS.snap, ([x]) => { bar.style.transform = `scaleX(${clamp(x, 0, 1.02)})`; });
      setTimeout(() => s.to(Number(bar.dataset.p)), reduced() ? 0 : i * 60);
    });
    const order = (animate = true) => {
      const items = $$("li", list);
      const sortedItems = items.slice().sort((a, b) => sorted ? b.dataset.v - a.dataset.v : 0);
      const apply = () => sortedItems.forEach((n) => list.append(n));
      animate ? flipList(items, apply) : apply();
    };
    segmented($("#cmpMode"), (m) => { mode = m; build(); });
    $("#cmpSort").addEventListener("click", (e) => {
      sorted = !sorted; e.currentTarget.setAttribute("aria-pressed", String(sorted));
      e.currentTarget.textContent = sorted ? "Sorted by fit" : "Original order";
      if (sorted) order(true); else { const d = CMP[mode]; const items = $$("li", list); flipList(items, () => d.rows.forEach(([n]) => list.append(items.find((x) => $(".cmp-name", x).firstChild.textContent.trim() === n)))); }
    });
    onShow.compare = build;
    build();
  }

  /* ================= (h) Tokens ================= */
  const SW = [["--paper", "Paper", "page background"], ["--paper-2", "Paper 2", "sunken, tracks"], ["--card", "Card", "raised surfaces"], ["--rule", "Rule", "borders, dividers"], ["--ink-2", "Ink 2", "secondary text"], ["--ink", "Ink", "text, matched, primary"], ["--pen", "Pen (accent)", "missing, fail, focus"], ["--pen-wash", "Pen wash", "placeholder fill"]];
  function renderSwatches() {
    const cs = getComputedStyle(document.documentElement);
    $("#swatches").innerHTML = SW.map(([v, n, use]) => {
      const hex = cs.getPropertyValue(v).trim().toUpperCase();
      return `<div class="sw"><div class="sw-c" style="background:var(${v})"></div><div class="sw-t"><strong>${n}</strong><span class="mono">${hex}</span><span class="muted">${use}</span></div></div>`;
    }).join("");
  }
  function setupTokens() {
    renderSwatches();
    const TS = [["--t-3xl", "61 / 600", "Your resume, marked up"], ["--t-2xl", "39 / 600", "Backend Developer Intern"], ["--t-xl", "31 / 600", "Match report"], ["--t-lg", "25 / 600", "Nothing to mark up yet"], ["--t-md", "20 / 400", "Decent fit, 3 must-haves missing"], ["--t-base", "16 / 400", "Paste the full job description."], ["--t-sm", "14 / 400", "Drag a missing skill to a tray"], ["--t-xs", "12 / 500 mono", "WEIGHTS ADD TO 100"]];
    $("#typeScale").innerHTML = TS.map(([v, spec, txt]) => `<li><span class="mono">${spec}</span><span class="ts" style="font-size:var(${v});font-weight:${spec.includes("600") ? 600 : 400};${v === "--t-xs" ? "font-family:var(--mono);letter-spacing:.06em" : ""}">${txt}</span></li>`).join("")
      + `<li><span class="mono">mono 56</span><span class="ts mono" style="font-size:56px;font-weight:600;letter-spacing:-.04em">68<span style="font-size:14px;color:var(--ink-2)">/100</span></span></li>`;
    const SP = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const cs = getComputedStyle(document.documentElement);
    $("#spaceScale").innerHTML = SP.map((n) => `<li><span class="mono">s-${n} · ${cs.getPropertyValue(`--s-${n}`).trim()}</span><i style="width:var(--s-${n})"></i></li>`).join("");
    const MO = [["press", "Button press", "Scale 0.955 on down, springs back with overshoot"], ["snap", "Snap", "Chips and cards settling into a slot"], ["needle", "Score needle", "One small overshoot, settles ~0.6s"], ["toss", "Toss", "Dropped outside a target, bounces home"], ["ui", "UI", "Tab ink and segmented thumbs, no bounce"]];
    $("#motionList").innerHTML = MO.map(([k, n, d]) => `<li><div><span class="mo-name">${n}</span><span class="mo-spec">k ${SPRINGS[k].k} · c ${SPRINGS[k].c} · ${d}</span></div><button class="mo-lane" type="button" data-spring="${k}" aria-label="Play ${n} spring"><span class="mo-dot"></span></button></li>`).join("")
      + `<li><div><span class="mo-name">CSS feedback</span><span class="mo-spec">120ms / 180ms · cubic-bezier(.2,.8,.2,1) · hovers, colour, borders</span></div><span></span></li>`;
    $$(".mo-lane").forEach((lane) => {
      const dot = $(".mo-dot", lane); let at = 0;
      const s = new Spring(0, SPRINGS[lane.dataset.spring], ([x]) => { dot.style.transform = `translateX(${x}px)`; });
      lane.addEventListener("click", () => { at = at ? 0 : lane.clientWidth - 32; s.to(at); });
    });
  }

  function escapeHTML(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

  /* ================= Shared: imported sources and what the student allowed into a resume ================= */
  const SRC = {
    github: "GitHub", leetcode: "LeetCode", cp: "Codeforces", portfolio: "Portfolio", linkedin: "LinkedIn PDF", resume: "Your resume"
  };
  const FOUND = {
    github: [
      { id: "gh-repos", t: "14 public repos", d: "9 your own, 5 forks. Forks are ignored.", use: false },
      { id: "gh-langs", t: "Top languages: TypeScript 41%, Python 27%, Go 9%", d: "By lines of code in your own repos", use: true },
      { id: "gh-fest", t: "Pinned: fest-registration-api", d: "Has a README · 12 stars · TypeScript, PostgreSQL", use: true },
      { id: "gh-att", t: "Pinned: attendance-tracker", d: "Has a README · Python, Flask, SQLite", use: true },
      { id: "gh-dsa", t: "Pinned: dsa-notes", d: "Notes only, no code. Usually not resume material.", use: false }
    ],
    leetcode: [
      { id: "lc-solved", t: "312 problems solved", d: "Easy 140 · Medium 151 · Hard 21", use: true },
      { id: "lc-rating", t: "Contest rating 1,642", d: "Top 18% · 11 contests", use: true },
      { id: "lc-badge", t: "Badge: 100 Days 2025", d: "Streak badges rarely help. Off by default.", use: false }
    ],
    cp: [{ id: "cf-rating", t: "Codeforces rating 1,387 (Pupil)", d: "Max 1,402 · 38 rated contests", use: true }],
    portfolio: [
      { id: "pf-live", t: "Site is live over HTTPS", d: "Loaded in 1.2 s when we checked", use: false },
      { id: "pf-cases", t: "4 project write-ups", d: "2 match your GitHub repos, 2 are new", use: true }
    ],
    linkedin: [
      { id: "li-intern", t: "Backend Developer Intern, Demo Startup", d: "Jun–Aug 2025 · dates match your resume", use: true },
      { id: "li-fest", t: "Tech lead, college fest 2024", d: "From Volunteering", use: true },
      { id: "li-nptel", t: "NPTEL: Database Management Systems (Elite, 2024)", d: "From Licenses & certifications", use: true },
      { id: "li-head", t: "Headline: Backend developer · CSE '27", d: "Headlines don't belong on a resume. Off.", use: false }
    ]
  };
  const imported = { github: "ananya-rao-demo", leetcode: "ananya_r_demo" };
  const useItem = {};
  Object.values(FOUND).flat().forEach((i) => { useItem[i.id] = i.use; });
  const builderRefresh = { fn: () => {} };

  /* ================= Profiles ================= */
  function setupProfiles() {
    const found = $("#found");
    const setStatus = (form, text, kind) => { const s = $("[data-status]", form); s.textContent = text; s.className = `src-status pill ${kind || ""}`; };
    const clearState = (form) => { const st = $(".src-state", form); if (st) st.remove(); };
    const showState = (form, html) => { clearState(form); const d = el("div", "src-state", html); d.setAttribute("role", "alert"); $(".src-foot", form).before(d); return d; };

    function renderFound() {
      const keys = Object.keys(FOUND).filter((k) => imported[k]);
      if (!keys.length) { found.innerHTML = '<p class="found-empty">Import a source on the left to see what we found.</p>'; $("#foundCount").textContent = ""; return; }
      found.innerHTML = keys.map(groupHTML).join("");
      updateCount();
    }
    function groupHTML(k) {
      return `<section class="f-group" data-group="${k}" aria-label="${SRC[k]}"><div class="f-group-h"><strong>${SRC[k]} <span class="demo-tag">demo</span></strong><span class="mono">${escapeHTML(imported[k])}</span></div>
        <ul>${FOUND[k].map((i) => `<li class="f-item${useItem[i.id] ? "" : " off"}"><label><input type="checkbox" data-item="${i.id}"${useItem[i.id] ? " checked" : ""} aria-label="Use in resume: ${escapeHTML(i.t)}"><span><span class="t">${i.t}</span><span class="d">${i.d}</span></span></label><span class="src-tag">${SRC[k]}</span></li>`).join("")}</ul></section>`;
    }
    function updateCount() {
      const ids = Object.keys(FOUND).filter((k) => imported[k]).flatMap((k) => FOUND[k].map((i) => i.id));
      $("#foundCount").textContent = `${ids.filter((id) => useItem[id]).length} of ${ids.length} ticked for resumes`;
    }
    found.addEventListener("change", (e) => {
      const cb = e.target.closest("[data-item]"); if (!cb) return;
      useItem[cb.dataset.item] = cb.checked;
      cb.closest(".f-item").classList.toggle("off", !cb.checked);
      updateCount(); builderRefresh.fn();
    });
    function springIn(nodes) {
      nodes.forEach((n, i) => {
        const s = new Spring([14, 0], SPRINGS.snap, ([y, o]) => { n.style.transform = y ? `translateY(${y}px)` : ""; n.style.opacity = String(clamp(o, 0, 1)); });
        s.jump([14, 0]); setTimeout(() => s.to([0, 1]), reduced() ? 0 : i * 45);
      });
    }

    function importSource(form, value) {
      const k = form.dataset.src, btn = $("button[type=submit]", form);
      clearState(form);
      if (btn) { btn.disabled = true; btn.classList.add("is-pending"); }
      setStatus(form, "Importing…");
      const placeholder = el("section", "f-group", `<div class="f-group-h"><strong>${SRC[k]}</strong><span class="mono">reading…</span></div><div class="sk sk-l w80 mt"></div><div class="sk sk-l w60"></div><div class="sk sk-l w70"></div>`);
      placeholder.setAttribute("aria-busy", "true");
      if (!Object.keys(imported).length) found.innerHTML = "";
      const existing = $(`[data-group="${k}"]`, found);
      existing ? existing.replaceWith(placeholder) : found.prepend(placeholder);
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.classList.remove("is-pending"); }
        const v = value.toLowerCase();
        const restore = () => { if (imported[k]) { const g = el("div", null, groupHTML(k)).firstElementChild; placeholder.replaceWith(g); } else placeholder.remove(); };
        if (k === "github" && $("#rateToggle").checked) {
          restore(); setStatus(form, "Rate limited", "bad");
          const st = showState(form, `<strong>GitHub is limiting lookups right now.</strong> It allows 60 public requests an hour per network, and your college Wi-Fi shares one. Nothing is lost. <div class="row-gap"><button class="btn btn-sm" type="button" disabled data-retry-in>Retry in 14:00</button></div>`);
          let left = 14 * 60; const b = $("[data-retry-in]", st);
          const tick = setInterval(() => { if (!b.isConnected) return clearInterval(tick); left--; b.textContent = `Retry in ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`; }, 1000);
          if (!found.children.length) renderFound();
          return;
        }
        if (v.includes("404") || v.includes("ghost")) {
          restore(); setStatus(form, "Not found", "bad");
          showState(form, `<strong>No ${SRC[k]} user called "${escapeHTML(value)}".</strong> Check the spelling. It's the name in your profile's web address, not your display name.`);
          const input = $("input[name=handle]", form); input.setAttribute("aria-invalid", "true"); input.focus();
          if (!found.children.length) renderFound();
          return;
        }
        imported[k] = value;
        setStatus(form, "Imported just now", "ok");
        const html = groupHTML(k); const tmp = el("div", null, html); const g = tmp.firstElementChild;
        placeholder.replaceWith(g); updateCount(); springIn($$(".f-item", g));
        builderRefresh.fn();
        toast(`${SRC[k]} imported: ${FOUND[k].length} items found. Untick anything you don't want on a resume.`);
      }, 1100);
    }

    $$("form.src").forEach((form) => {
      const k = form.dataset.src;
      if (imported[k]) setStatus(form, "Imported 2 min ago", "ok");
      const input = $("input[name=handle]", form);
      if (input) input.addEventListener("input", () => { input.removeAttribute("aria-invalid"); $(`#err-${k}`).textContent = ""; });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const btn = $("button[type=submit]", form); if (btn && btn.disabled) return;
        if (k === "linkedin") return $("#in-linkedin").click();
        const v = input.value.trim();
        let msg = "";
        if (!v) msg = k === "portfolio" ? "Paste your portfolio's full address." : `Enter your ${SRC[k]} username.`;
        else if (k === "portfolio" && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(v)) msg = "That isn't a full web address. It should start with https://";
        else if (k !== "portfolio" && !/^[A-Za-z0-9_.-]{2,39}$/.test(v)) msg = "Usernames only use letters, numbers, dots, dashes and underscores.";
        if (msg) { $(`#err-${k}`).textContent = msg; input.setAttribute("aria-invalid", "true"); input.focus(); shake(form); return; }
        if (k === "cp") {
          const chef = $("#cp-site").value === "CodeChef"; SRC.cp = chef ? "CodeChef" : "Codeforces";
          FOUND.cp[0].t = chef ? "CodeChef rating 1,612 (3 star)" : "Codeforces rating 1,387 (Pupil)";
          FOUND.cp[0].d = chef ? "Max 1,640 · 24 rated contests" : "Max 1,402 · 38 rated contests";
          SECTIONS.achievements.lines[2].t = FOUND.cp[0].t;
        }
        importSource(form, v);
      });
    });
    const li = $("form[data-src=linkedin]");
    const setLinkedin = (name) => { $("[data-drop-title]", li).innerHTML = `<span class="mono">${escapeHTML(name)}</span> · <u>change</u>`; importSource(li, name); };
    $("#in-linkedin").addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (!/\.pdf$/i.test(f.name)) { $("#err-linkedin").textContent = "That's not a PDF. On LinkedIn use More, then Save to PDF, and upload that file."; shake(li); return; }
      $("#err-linkedin").textContent = ""; setLinkedin(f.name);
    });
    $("#demoLinkedin").addEventListener("click", () => setLinkedin("Profile (demo).pdf"));
    renderFound();
  }

  /* ================= Resume builder ================= */
  const TRACKS = [
    { id: "product", name: "Product-based", look: "DSA, shipped projects, measurable impact.", order: ["projects", "experience", "skills", "achievements", "education"],
      why: { projects: "Product recruiters read shipped work first, so Projects sit above Experience.", achievements: "Contest ratings are a quick DSA signal for online-test shortlists.", education: "CGPA matters less here. It goes last." } },
    { id: "service", name: "Service-based / IT consulting", look: "Breadth, certifications, communication, CGPA cut-offs.", order: ["education", "experience", "skills", "certifications", "projects", "achievements"],
      why: { education: "Mass recruiters filter on CGPA and backlogs first.", skills: "Show breadth: languages, databases, tools.", certifications: "Certifications read as proof of breadth." } },
    { id: "semi", name: "Semiconductor / VLSI / embedded", look: "Verilog or RTL, lab projects, relevant coursework.", order: ["education", "projects", "skills", "experience"],
      why: { education: "Relevant coursework goes up front.", projects: "Lab and hardware projects lead." },
      gap: "No Verilog, RTL or hardware work in any of your sources, so we haven't added any. Put a lab project on GitHub or your resume first, or pick another track." },
    { id: "saas", name: "Enterprise SaaS", look: "Backend depth, APIs, cloud, reliability.", order: ["experience", "projects", "skills", "certifications", "education"],
      why: { experience: "Real internship work with APIs and databases leads.", certifications: "Database and cloud certifications count here." } },
    { id: "startup", name: "Early-stage startup", look: "Proof you ship: live links, ownership, range.", order: ["projects", "experience", "achievements", "skills", "education"],
      why: { projects: "Founders click links. Live projects first.", achievements: "Ownership, like leading the fest tech team, matters." } },
    { id: "fintech", name: "Fintech / banking tech", look: "Correct, secure backends, SQL, attention to detail.", order: ["experience", "skills", "projects", "certifications", "education"],
      why: { experience: "Backend and database work leads.", skills: "SQL and data correctness up front." } },
    { id: "data", name: "Data / AI-ML", look: "Python, statistics, ML projects with real results.", order: ["projects", "skills", "education", "experience"],
      why: { projects: "Data teams want projects with datasets and results." },
      gap: "Only one Python project and no ML work in your sources. We show what you have. A match report will list the gap." },
    { id: "core", name: "Core engineering (mech / civil / EEE)", look: "Domain projects, plant or site internships, AutoCAD or MATLAB.", order: ["education", "projects", "experience", "skills"],
      why: { education: "Branch and coursework first." },
      gap: "Everything in your sources is software. This track expects domain projects, so a different track will serve you better." },
    { id: "psu", name: "Government / PSU", look: "GATE score, CGPA, branch fit, plain formatting.", order: ["education", "achievements", "skills", "projects", "experience"],
      why: { education: "PSUs shortlist on GATE score and CGPA. Add your real score.", achievements: "Exam ranks come before projects." }, gate: true },
    { id: "research", name: "Research / higher studies", look: "Coursework, research projects, publications, references.", order: ["education", "projects", "achievements", "skills", "experience"],
      why: { education: "CGPA and relevant courses first.", projects: "Frame projects as a question and what you found." },
      gap: "No publications found. That's normal for undergrads, so there's no Publications section." }
  ];
  const ph = (s) => `<span class="ph-demo">[${s}]</span>`;
  const SECTIONS = {
    education: { h: "Education", lines: [
      { t: "B.Tech, Computer Science and Engineering · Demo Institute of Technology · 2023–2027", src: "resume" },
      { t: "CGPA 8.4 / 10", src: "resume" },
      { t: `GATE CS score: ${ph("your score")}`, src: "resume", gate: true },
      { t: "Coursework: Database Management Systems (NPTEL, Elite)", src: "linkedin", id: "li-nptel" }] },
    experience: { h: "Experience", lines: [
      { t: "<strong>Backend Developer Intern</strong> · Demo Startup · Jun–Aug 2025", src: "resume" },
      { t: `Built REST API endpoints in Node.js and Express for the fest website, handling ${ph("N")} registrations.`, src: "resume" },
      { t: `Cut PostgreSQL query time by ${ph("X%")} by ${ph("what you changed")}.`, src: "resume" }] },
    projects: { h: "Projects", lines: [
      { t: "<strong>fest-registration-api</strong> · TypeScript, PostgreSQL · 12 stars on GitHub", src: "github", id: "gh-fest" },
      { t: "<strong>attendance-tracker</strong> · Python, Flask, SQLite", src: "github", id: "gh-att" },
      { t: "4 project write-ups at ananyarao.demo", src: "portfolio", id: "pf-cases" }] },
    skills: { h: "Skills", lines: [
      { t: "Languages: TypeScript, Python, Go, SQL", src: "github", id: "gh-langs" },
      { t: "Backend: Node.js, Express, PostgreSQL, Redis, Git, Linux", src: "resume" }] },
    achievements: { h: "Achievements", lines: [
      { t: "LeetCode: 312 problems solved (151 medium, 21 hard)", src: "leetcode", id: "lc-solved" },
      { t: "LeetCode contest rating 1,642 (top 18%)", src: "leetcode", id: "lc-rating" },
      { t: "Codeforces rating 1,387 (Pupil)", src: "cp", id: "cf-rating" },
      { t: "Tech lead, college fest 2024", src: "linkedin", id: "li-fest" }] },
    certifications: { h: "Certifications", lines: [
      { t: "NPTEL: Database Management Systems (Elite, 2024)", src: "linkedin", id: "li-nptel" }] }
  };
  let currentTrack = TRACKS[0];
  const lineVisible = (l) => l.src === "resume" ? (!l.gate || currentTrack.gate) : !!imported[l.src] && !!useItem[l.id];
  const tagHTML = (src) => `<span class="src-tag${src === "resume" ? " resume" : ""}">${SRC[src]}</span>`;

  function setupBuilder() {
    const tracks = $("#tracks"), sheet = $("#buildSheet");
    tracks.innerHTML = TRACKS.map((t, i) => `<button class="track" type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-track="${t.id}">
      <strong>${t.name}</strong><span class="muted">${t.look}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M4 10.5l4 4 8-9"/></svg></button>`).join("");
    const cards = $$(".track", tracks);
    const select = (card, focus) => {
      cards.forEach((c) => { const on = c === card; c.setAttribute("aria-checked", String(on)); c.tabIndex = on ? 0 : -1; });
      if (focus) card.focus();
      card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced() ? "auto" : "smooth" });
      const s = pressOf(card); s.jump(0.96); s.to(1, { velocity: [2] });
      currentTrack = TRACKS.find((t) => t.id === card.dataset.track);
      render(true);
    };
    cards.forEach((c, i) => {
      c.addEventListener("click", () => select(c));
      c.addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return; e.preventDefault(); select(cards[(i + d + cards.length) % cards.length], true);
      });
    });

    sheet.innerHTML = `<header class="r-top"><div class="bl"><p class="r-name">Ananya Rao <span class="demo-tag">demo</span></p><span></span></div><div class="bl"><p class="r-contact" id="rContact"></p><span class="bl-m" id="rContactTag"></span></div></header>`
      + Object.keys(SECTIONS).map((k) => `<section class="r-sec" data-sec="${k}" aria-labelledby="rs-${k}"></section>`).join("") + '<p class="r-skip" id="rSkip"></p>';

    function render(animateOrder) {
      const t = currentTrack;
      const contact = ["ananya.rao@demo.edu.in", "+91 90000 00000"];
      if (imported.github) contact.push("github.com/ananya-rao-demo");
      if (imported.portfolio) contact.push("ananyarao.demo");
      if (imported.linkedin) contact.push("linkedin.com/in/ananya-rao-demo");
      $("#rContact").textContent = contact.join(" · ");
      $("#rContactTag").innerHTML = tagHTML("resume");
      const skipped = [];
      let lines = 0, phs = 0; const bySrc = {};
      Object.keys(SECTIONS).forEach((k) => {
        const sec = $(`[data-sec="${k}"]`, sheet), def = SECTIONS[k];
        const vis = def.lines.filter(lineVisible);
        const hiddenLines = def.lines.filter((l) => !lineVisible(l) && !l.gate);
        const inTrack = t.order.includes(k);
        sec.hidden = !inTrack || !vis.length;
        if (inTrack && !vis.length) skipped.push(def.h);
        if (sec.hidden) return;
        const notImported = [...new Set(hiddenLines.filter((l) => !imported[l.src]).map((l) => SRC[l.src]))];
        const unticked = hiddenLines.filter((l) => imported[l.src]).length;
        sec.innerHTML = `<h3 class="r-h" id="rs-${k}">${def.h}</h3>${t.why[k] ? `<p class="r-why">Why here: ${t.why[k]}</p>` : ""}`
          + vis.map((l) => `<div class="bl"><p>${l.t}</p><span class="bl-m">${tagHTML(l.src)}</span></div>`).join("")
          + (notImported.length || unticked ? `<p class="r-hidden">${[notImported.length ? `Import ${notImported.join(", ")} to add more here.` : "", unticked ? `${unticked} line${unticked > 1 ? "s" : ""} left out because you unticked ${unticked > 1 ? "them" : "it"} in Profiles.` : ""].filter(Boolean).join(" ")}</p>` : "");
        vis.forEach((l) => { lines++; bySrc[l.src] = (bySrc[l.src] || 0) + 1; phs += (l.t.match(/ph-demo/g) || []).length; });
      });
      $("#rSkip").textContent = skipped.length ? `Skipped, nothing sourced yet: ${skipped.join(", ")}.` : "";
      const secs = t.order.map((k) => $(`[data-sec="${k}"]`, sheet));
      const others = $$(".r-sec", sheet).filter((s) => !secs.includes(s));
      const apply = () => { [...secs, ...others].forEach((s) => sheet.insertBefore(s, $("#rSkip"))); };
      animateOrder ? flipList($$(".r-sec", sheet).filter((s) => !s.hidden), apply) : apply();
      $("#buildStats").innerHTML = `<div><dt>Lines on the page</dt><dd>${lines}</dd></div><div><dt>Lines with a source</dt><dd>${lines} / ${lines}</dd></div><div class="${phs ? "pen-text" : ""}"><dt>Blanks only you can fill</dt><dd>${phs}</dd></div>`;
      const gap = $("#gapNote"); gap.hidden = !t.gap; gap.textContent = t.gap || "";
      $("#srcLegend").innerHTML = Object.keys(SRC).filter((s) => s === "resume" || imported[s]).map((s) => `<li>${tagHTML(s)}<span class="muted">${bySrc[s] || 0} line${bySrc[s] === 1 ? "" : "s"}</span></li>`).join("")
        + Object.keys(SRC).filter((s) => s !== "resume" && !imported[s]).map((s) => `<li><span class="muted">${SRC[s]}: not linked</span><button class="link small" type="button" data-goto="profiles">Link</button></li>`).join("");
    }
    builderRefresh.fn = () => render(false);
    onShow.builder = () => render(false);

    const busy = (btn, ms, done) => { if (btn.disabled) return; btn.disabled = true; btn.classList.add("is-pending"); setTimeout(() => { btn.disabled = false; btn.classList.remove("is-pending"); done(); }, ms); };
    $("#bDownload").addEventListener("click", (e) => {
      const blanks = Number($("#buildStats .pen-text dd")?.textContent || 0);
      if (blanks) { toast(`Fill the ${blanks} pen blank${blanks > 1 ? "s" : ""} first, or the PDF would print them as brackets.`, { type: "error", action: { label: "Fill them", run: () => showPanel("bullets") } }); return; }
      busy(e.currentTarget, 900, () => toast("PDF ready. (Preview only, nothing downloaded.)"));
    });
    $("#bSave").addEventListener("click", (e) => busy(e.currentTarget, 700, () => {
      const name = `${currentTrack.name.split(" ")[0].replace(/[^A-Za-z-]/g, "")} v1`;
      toast(`Saved as "${name}". It's in your versions on the dashboard.`, { action: { label: "Run a match", run: () => showPanel("new") } });
    }));
    render(false);
  }

  /* ================= Openings ================= */
  const OPENINGS = [
    { co: "Ledgerline", role: "Backend Developer Intern", type: "intern", loc: "Bengaluru (hybrid)", city: "bengaluru", days: 1, via: "Greenhouse board", dom: "boards.greenhouse.io/ledgerline-demo", fit: 68, tracks: ["product", "saas", "fintech"], ver: 4 },
    { co: "Saffron Freight", role: "SDE Intern", type: "intern", loc: "Pune", city: "pune", days: 3, via: "Lever board", dom: "jobs.lever.co/saffronfreight-demo", fit: 74, tracks: ["product", "startup"], ver: 12 },
    { co: "Kiranlink", role: "Platform Engineering Intern", type: "intern", loc: "Remote (India)", city: "remote", days: 0, via: "Lever board", dom: "jobs.lever.co/kiranlink-demo", fit: 77, tracks: ["product", "startup", "saas"], ver: 2 },
    { co: "Quillstack", role: "Software Engineer, New Grad", type: "full", loc: "Remote (India)", city: "remote", days: 2, via: "Greenhouse board", dom: "boards.greenhouse.io/quillstack-demo", fit: 71, tracks: ["product", "saas"], ver: 7 },
    { co: "Paisapath", role: "Backend Engineer Intern", type: "intern", loc: "Mumbai", city: "mumbai", days: 6, via: "Google Search", dom: "careers.paisapath.demo", fit: 66, tracks: ["fintech", "startup"], ver: 9 },
    { co: "Tessellate Silicon", role: "RTL Design Intern", type: "intern", loc: "Hyderabad", city: "hyderabad", days: 4, via: "Lever board", dom: "jobs.lever.co/tessellate-demo", fit: 22, tracks: ["semi"], ver: 5 },
    { co: "Orbitwise Consulting", role: "Graduate Engineer Trainee", type: "full", loc: "Chennai", city: "chennai", days: 9, via: "Google Search", dom: "careers.orbitwise.demo", fit: 62, tracks: ["service"], ver: 18 },
    { co: "Neeti Analytics", role: "Data Analyst Intern", type: "intern", loc: "Bengaluru", city: "bengaluru", days: 12, via: "Greenhouse board", dom: "boards.greenhouse.io/neeti-demo", fit: 48, tracks: ["data"], ver: 6 },
    { co: "Bharat Grid Corp (PSU)", role: "Engineer Trainee (CS), via GATE", type: "full", loc: "Delhi NCR", city: "delhi", days: 20, via: "Google Search", dom: "careers.bgc.demo", fit: 55, tracks: ["psu"], ver: 31 }
  ];
  const BOARD_VIA = ["Greenhouse board", "Lever board"];
  function setupOpenings() {
    const out = $("#openOut"), fTrack = $("#f-track"), fLoc = $("#f-loc"), fDays = $("#f-days");
    let type = "intern", boardsOnly = false, timer = 0, userTrack = false;
    const saved = new Set();
    fTrack.innerHTML = TRACKS.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
    segmented($("#f-type"), (m) => { type = m; search(); });
    [fTrack, fLoc, fDays].forEach((s) => s.addEventListener("change", () => { if (s === fTrack) userTrack = true; search(); }));
    $("#quotaToggle").addEventListener("change", () => { boardsOnly = false; search(); });
    onShow.openings = () => { if (!userTrack) fTrack.value = currentTrack.id; search(); };

    const skeleton = () => `<div class="op-list" aria-busy="true" aria-label="Searching">${'<div class="op-sk"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>'.repeat(4)}</div>`;
    function search() {
      clearTimeout(timer);
      out.innerHTML = skeleton();
      timer = setTimeout(() => {
        if ($("#quotaToggle").checked && !boardsOnly) return quota();
        render();
      }, 700);
    }
    function quota() {
      out.innerHTML = `<div class="card pad error-card" role="alert"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><path d="M20 11v11M20 28v1"/></svg><div>
        <h2 class="h3">Today's web search limit is used up</h2>
        <p class="muted">FitCheck runs on a free tier with a daily cap on Google searches, shared by everyone. It resets at 5:30 AM IST. Public job boards don't count towards the cap, so you can still see those.</p>
        <div class="row-gap"><button class="btn" type="button" data-boards>Show job-board results only</button><button class="btn btn-ghost" type="button" data-goto="tracker">Open tracker</button></div></div></div>`;
      $("[data-boards]", out).addEventListener("click", () => { boardsOnly = true; search(); });
      toast("Search limit reached for today. Job boards still work.", { type: "error" });
    }
    function render() {
      const days = Number(fDays.value), loc = fLoc.value;
      let rows = OPENINGS.filter((o) => o.tracks.includes(fTrack.value) && o.type === type && o.days <= days && (loc === "any" || o.city === loc));
      if (boardsOnly) rows = rows.filter((o) => BOARD_VIA.includes(o.via));
      rows.sort((a, b) => b.fit - a.fit);
      if (!rows.length) return empty();
      out.innerHTML = `<div class="op-head"><span>${rows.length} opening${rows.length > 1 ? "s" : ""} · searched just now${boardsOnly ? " · job boards only" : ""}</span><span>Sorted by fit</span></div>
        <ul class="op-list">${rows.map((o) => `<li class="op">
          <div><p class="op-co">${o.co} <span class="demo-tag">demo</span></p><p class="op-role">${o.role}</p></div>
          <div class="op-meta"><span>${o.loc}</span><span>${o.days === 0 ? "Posted today" : `Posted ${o.days} day${o.days > 1 ? "s" : ""} ago`}</span></div>
          <div class="op-src"><span class="mono">${o.dom}</span><span class="verified"><svg viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5L10 3"/></svg>Link verified ${o.ver} min ago</span></div>
          <div class="op-fit${o.fit < 50 ? " low" : ""}">${o.fit}<small>quick fit</small></div>
          <div class="op-act"><button class="btn btn-ghost btn-sm" type="button" data-save="${o.co}"${saved.has(o.co) ? " disabled" : ""}>${saved.has(o.co) ? "In tracker" : "Save to tracker"}</button><button class="btn btn-sm" type="button" data-fit="${o.co}">Check full fit</button></div>
        </li>`).join("")}</ul>`;
      const items = $$(".op", out);
      items.forEach((n, i) => {
        const s = new Spring([18, 0], SPRINGS.snap, ([y, o]) => { n.style.transform = y ? `translateY(${y}px)` : ""; n.style.opacity = String(clamp(o, 0, 1)); });
        s.jump([18, 0]); setTimeout(() => s.to([0, 1]), reduced() ? 0 : i * 50);
      });
    }
    function empty() {
      out.innerHTML = `<div class="empty card"><svg class="empty-art" viewBox="0 0 220 160" aria-hidden="true"><rect class="ea-paper" x="50" y="14" width="120" height="140" rx="4"/><path class="ea-line" d="M70 44h80M70 60h64M70 76h72"/><path class="ea-pen ink-draw" pathLength="1" d="M78 104c0-14 12-24 26-24s26 10 26 24-12 24-26 24-26-10-26-24zM124 122l18 18"/></svg>
        <h2 class="h2">No openings for this track right now</h2>
        <p class="muted">Try widening the filters: anywhere in India, the last 30 days, or the other role type. New roles show up most often on Mondays.</p>
        <div class="row-gap"><button class="btn" type="button" data-widen>Widen filters</button></div></div>`;
      const e = $(".empty", out); requestAnimationFrame(() => e.classList.add("is-drawn"));
      $("[data-widen]", out).addEventListener("click", () => { fLoc.value = "any"; fDays.value = "30"; search(); });
    }
    out.addEventListener("click", (e) => {
      const s = e.target.closest("[data-save]");
      if (s) {
        const o = OPENINGS.find((x) => x.co === s.dataset.save);
        saved.add(o.co); s.disabled = true; s.textContent = "In tracker";
        trackerAdd({ co: o.co, role: o.role, score: o.fit, status: "saved", date: null });
        toast(`${o.co} saved to your tracker.`, { action: { label: "Open tracker", run: () => showPanel("tracker") } });
        return;
      }
      const f = e.target.closest("[data-fit]");
      if (f) {
        const o = OPENINGS.find((x) => x.co === f.dataset.fit);
        showPanel("new");
        const jd = $("#jd");
        jd.value = `${o.co} (demo company) — ${o.role}, ${o.loc}.\nPulled from ${o.dom}. In the real app this is the full job description text from the posting, including responsibilities, must-have skills, nice-to-haves and who should apply.`;
        jd.dispatchEvent(new Event("input"));
        toast("Job description pulled from the posting. Pick a resume version and run the match.", { type: "info" });
      }
    });
  }

  /* ================= boot ================= */
  setupLanding();
  setupDashboard();
  setupNewMatch();
  setupReport();
  setupBullets();
  setupTracker();
  setupProfiles();
  setupBuilder();
  setupOpenings();
  setupCompare();
  setupTokens();
  const start = (location.hash || "#landing").slice(1);
  requestAnimationFrame(() => {
    showPanel(tabs.some((t) => t.getAttribute("aria-controls") === start) ? start : "landing", { push: false });
    placeInk(tabs.find((t) => t.getAttribute("aria-selected") === "true"), true);
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderSwatches);
  window.addEventListener("load", () => window.scrollTo(0, 0));
  window.addEventListener("hashchange", () => showPanel(location.hash.slice(1), { push: false }));
})();
