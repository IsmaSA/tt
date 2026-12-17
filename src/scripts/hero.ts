/* An illustrative invasion on the real river network of Europe.
   A species is introduced at one node and travels along rivers at a variable
   speed. Canals can be closed, which splits the network into its natural basins.
   Rare long-distance jumps (boats, anglers, releases) start new foci after a lag.
   The curve that forms the lower edge of the hero is the share of the network reached. */
type Net = { w: number; h: number; nodes: number[]; edges: number[]; places: { name: string; node: number }[] };
const YEARS = 100, SECONDS = 22, KM_PER_YEAR = 50, JUMP_EVERY = 6, JUMP_KM = 1000;
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) init(hero).catch((e) => console.warn('River map unavailable', e));

async function init(el: HTMLElement) {
  const $ = <T extends Element>(s: string) => el.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('canvas'), ctx = canvas.getContext('2d')!;
  const css = getComputedStyle(el), color = (n: string) => css.getPropertyValue(n).trim();
  const C = { river: color('--river'), inv: color('--invader'), front: '#fff' };
  const net: Net = await (await fetch(el.dataset.src!)).json();
  const N = net.nodes.length / 2, E = net.edges.length / 3;
  const X = new Float32Array(N), Y = new Float32Array(N);
  for (let i = 0; i < N; i++) { X[i] = net.nodes[2 * i]; Y[i] = net.nodes[2 * i + 1]; }
  const A = new Int32Array(E), B = new Int32Array(E), K = new Uint8Array(E), L = new Float32Array(E);
  const deg = new Int32Array(N + 1);
  for (let e = 0; e < E; e++) { A[e] = net.edges[3 * e]; B[e] = net.edges[3 * e + 1]; K[e] = net.edges[3 * e + 2]; L[e] = Math.hypot(X[A[e]] - X[B[e]], Y[A[e]] - Y[B[e]]); deg[A[e] + 1]++; deg[B[e] + 1]++; }
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  const adj = new Int32Array(2 * E), fill = deg.slice();
  for (let e = 0; e < E; e++) { adj[fill[A[e]]++] = e; adj[fill[B[e]]++] = e; }
  let total = 0; for (let e = 0; e < E; e++) if (K[e] !== 9) total += L[e];

  const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---- spread ---- */
  const reach = new Float32Array(E); let order: number[] = []; const share = new Float32Array(401);
  function spread(origin: number, canals: boolean) {
    const rnd = rng(origin * 31 + 7), at = new Float64Array(N).fill(Infinity); reach.fill(Infinity);
    const speed = new Float32Array(E);
    for (let e = 0; e < E; e++) { const z = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()); speed[e] = KM_PER_YEAR * Math.exp(0.6 * z) * (K[e] === 0 ? 1.5 : K[e] === 2 ? 0.7 : 1); }
    const heap: [number, number][] = []; // [time, node]
    const push = (t: number, n: number) => { heap.push([t, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    at[origin] = 0; push(0, origin);
    const reached: number[] = [];
    // Node -1 marks a chance long-distance introduction from any river already invaded
    for (let t = 0; t < YEARS; ) { t -= JUMP_EVERY * Math.log(1 - rnd()); push(t, -1); }
    while (heap.length) {
      const [t, n] = pop(); if (t > YEARS) continue;
      if (n < 0) {
        const s = reached[(rnd() * reached.length) | 0];
        for (let tries = 0; tries < 60; tries++) {
          const m = (rnd() * N) | 0; if (Math.hypot(X[m] - X[s], Y[m] - Y[s]) > JUMP_KM || at[m] < Infinity) continue;
          const u = t + 2 + rnd() * 8; at[m] = u; push(u, m); break;
        }
        continue;
      }
      if (t > at[n]) continue;
      for (let k = deg[n]; k < deg[n + 1]; k++) {
        const e = adj[k]; if (K[e] === 9 && !canals) continue;
        const m = A[e] === n ? B[e] : A[e], u = t + L[e] / speed[e];
        if (u < reach[e]) reach[e] = u;
        if (u < at[m]) { at[m] = u; push(u, m); }
      }
      reached.push(n);
    }
    order = []; for (let e = 0; e < E; e++) if (reach[e] <= YEARS) order.push(e);
    order.sort((a, b) => reach[a] - reach[b]);
    let i = 0, sum = 0; for (let s = 0; s <= 400; s++) { while (i < order.length && reach[order[i]] <= (s / 400) * YEARS) { if (K[order[i]] !== 9) sum += L[order[i]]; i++; } share[s] = sum / total; }
  }

  /* ---- drawing ---- */
  let S = 1, OX = 0, OY = 0, W = 0, H = 0, dpr = 1;
  const base = document.createElement('canvas'), inv = document.createElement('canvas');
  const bctx = base.getContext('2d')!, ictx = inv.getContext('2d')!;
  const width = (e: number) => (K[e] === 0 ? 2.1 : K[e] === 1 ? 1.15 : K[e] === 9 ? 1.6 : 0.8) * Math.max(0.8, Math.min(1.5, S / 0.3));
  const seg = (c: CanvasRenderingContext2D, e: number) => { c.moveTo(X[A[e]] * S + OX, Y[A[e]] * S + OY); c.lineTo(X[B[e]] * S + OX, Y[B[e]] * S + OY); };
  function layout() {
    const r = canvas.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [canvas, base, inv]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    if (W > 820) { S = Math.max(W / 4750, (H * 1.02) / 2850); OX = W * 0.27; OY = (H - 2850 * S) * 0.35; }
    else { S = Math.max(W / 3250, H / 2500); OX = -40 * S; OY = H - 2560 * S; }
    drawBase(); redrawInvaded();
  }
  function drawBase() {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0); bctx.clearRect(0, 0, W, H); bctx.lineCap = 'round'; bctx.strokeStyle = C.river;
    for (const k of [2, 1, 0]) { bctx.beginPath(); let w = 1; for (let e = 0; e < E; e++) if (K[e] === k) { seg(bctx, e); w = width(e); } bctx.lineWidth = w; bctx.stroke(); }
    if (canalsOpen()) { bctx.beginPath(); for (let e = 0; e < E; e++) if (K[e] === 9) seg(bctx, e); bctx.setLineDash([2, 4]); bctx.strokeStyle = '#fff'; bctx.lineWidth = 1.5; bctx.stroke(); bctx.setLineDash([]); }
  }
  let drawn = 0;
  function advance(t: number) {
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0); ictx.strokeStyle = C.inv; ictx.lineCap = 'round';
    while (drawn < order.length && reach[order[drawn]] <= t) { const e = order[drawn++]; ictx.lineWidth = width(e) * 1.35; ictx.beginPath(); seg(ictx, e); ictx.stroke(); }
  }
  function redrawInvaded() { ictx.setTransform(1, 0, 0, 1, 0, 0); ictx.clearRect(0, 0, inv.width, inv.height); drawn = 0; advance(time); paint(); }
  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(base, 0, 0); ctx.drawImage(inv, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (time < YEARS) { ctx.strokeStyle = C.front; ctx.lineCap = 'round'; ctx.lineWidth = 2.6; ctx.beginPath(); for (let i = drawn - 1; i >= 0 && reach[order[i]] > time - 0.9; i--) seg(ctx, order[i]); ctx.stroke(); }
    const x = X[origin] * S + OX, y = Y[origin] * S + OY; ctx.fillStyle = C.front; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = C.front; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke();
  }
  const curve = $<SVGPathElement>('[data-curve]'), phase = $<HTMLElement>('[data-phase]'), live = $<HTMLElement>('[data-live]');
  const lift = (s: number) => 98 - 96 * Math.min(1, share[s] / 0.65);
  function paintCurve() {
    const n = Math.max(1, Math.round((time / YEARS) * 400)); let d = 'M0 100';
    for (let s = 0; s <= n; s += 2) d += `L${(s * 2.5).toFixed(1)} ${(lift(s)).toFixed(2)}`;
    const y = lift(n); curve.setAttribute('d', `${d}L${(n * 2.5).toFixed(1)} ${y.toFixed(2)}V100Z`);
    const pct = Math.round(share[n] * 100), end = share[400], f = share[n] / end;
    const levelled = end - share[360] < 0.035; // growth over the last ten years
    const name = f < 0.1 ? 'Lag phase' : f < 0.88 || !levelled ? 'Spreading' : 'Saturation';
    phase.textContent = `Year ${Math.round(time)}. ${name}, ${pct}% of the river network reached`;
  }

  /* ---- state ---- */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const place = $<HTMLSelectElement>('[data-place]'), canals = $<HTMLInputElement>('[data-canals]'), play = $<HTMLButtonElement>('[data-play]'), again = $<HTMLButtonElement>('[data-again]');
  const canalsOpen = () => canals.checked;
  let origin = net.places[0].node, time = 0, playing = !still, prev = 0, visible = true, raf = 0;
  // On narrow screens the Danube delta is outside the frame, so start in the west
  if (innerWidth <= 820) origin = net.places.find((p) => p.name.startsWith('Rhine'))?.node ?? origin;
  net.places.forEach((p) => place.add(new Option(p.name, String(p.node))));
  const label = () => { play.textContent = playing ? 'Pause' : 'Play'; play.disabled = time >= YEARS; };
  const say = () => { live.textContent = `${place.selectedOptions[0]?.text ?? 'Chosen river'}, canals ${canalsOpen() ? 'open' : 'closed'}: ${Math.round(share[400] * 100)}% of the river network reached after ${YEARS} years in this simulation.`; };
  function start(node: number) {
    origin = node; spread(origin, canalsOpen()); time = still ? YEARS : 0; playing = !still;
    drawBase(); redrawInvaded(); paintCurve(); label(); if (still) say(); tick();
  }
  function tick() { cancelAnimationFrame(raf); prev = 0; if (playing && visible && time < YEARS) raf = requestAnimationFrame(frame); }
  function frame(now: number) {
    if (prev) time = Math.min(YEARS, time + (Math.min(80, now - prev) / 1000) * (YEARS / SECONDS)); prev = now;
    advance(time); paint(); paintCurve();
    if (time >= YEARS) { playing = false; label(); say(); return; }
    raf = requestAnimationFrame(frame);
  }
  place.addEventListener('change', () => start(Number(place.value)));
  canals.addEventListener('change', () => start(origin));
  play.addEventListener('click', () => { playing = !playing; label(); tick(); });
  again.addEventListener('click', () => start(origin));
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect(), mx = (ev.clientX - r.left - OX) / S, my = (ev.clientY - r.top - OY) / S; let best = -1, bd = 45 / S;
    for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - mx, Y[i] - my); if (d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    let o = [...place.options].find((x) => x.value === String(best)); if (!o) { place.querySelector('[data-own]')?.remove(); o = new Option('The river you chose', String(best)); o.dataset.own = ''; place.add(o); }
    place.value = String(best); start(best);
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; tick(); }).observe(el);
  let rt = 0, lw = 0; new ResizeObserver(() => { clearTimeout(rt); rt = window.setTimeout(() => { const w = canvas.clientWidth + canvas.clientHeight * 1e4; if (w !== lw) { lw = w; layout(); } }, 60); }).observe(canvas);
  $<HTMLElement>('.hero-controls').hidden = false;
  place.value = String(origin); spread(origin, true); time = still ? YEARS : 0; lw = canvas.clientWidth + canvas.clientHeight * 1e4; layout(); paintCurve(); label(); if (still) say(); tick();
  // Jump to a given year; used to take the sharing image (public/og.jpg) and in tests
  (window as any).__seek = (t: number) => { playing = false; cancelAnimationFrame(raf); time = t; redrawInvaded(); paintCurve(); label(); };
}
