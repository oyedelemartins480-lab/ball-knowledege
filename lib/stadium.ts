// The stadium: a floodlit penalty, drawn on one canvas with no 3D library, so it stays light on
// cheap phones and mobile data. The stands and pitch are painted once. Only the ball, the
// keeper, the net and the crowd's movement are drawn each frame.
export type Corner = 0 | 1 | 2 | 3; // top left, top right, bottom left, bottom right
export type Look = { body: string; sleeve: string };
type Shot = { corner: Corner; goal: boolean; at: number; post: boolean };
type Bit = { x: number; y: number; vx: number; vy: number; spin: number; colour: string; w: number };

const GOAL = 7.32, BAR = 2.44, D = 30, SPOT = D - 11; // metres. The camera sits 30m from the goal line.
const CAMERA = 2.6, NET = 1.7, FLIGHT = 520;
const targets: Record<Corner, [number, number]> = { 0: [-2.95, 1.98], 1: [2.95, 1.98], 2: [-2.95, 0.42], 3: [2.95, 0.42] };
const ease = (t: number) => 1 - (1 - t) ** 3, clamp = (t: number) => Math.max(0, Math.min(1, t)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
function seeded(n: number) { return () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296); }

export class Stadium {
  private g: CanvasRenderingContext2D; private w = 0; private h = 0; private s = 40; private cx = 0; private base = 0; private dpr = 1;
  private back?: HTMLCanvasElement; private idle?: HTMLCanvasElement; private fans: HTMLCanvasElement[] = []; private front?: HTMLCanvasElement; private standTop = 0;
  private raf = 0; private last = 0; private shot: Shot | null = null; private joy = 0; private tension = 0; private bits: Bit[] = []; private flashes: { x: number; y: number; t: number }[] = [];
  private stopped = false; private landed = false; private goal = true; private slow = 0; onLand?: (goal: boolean) => void;
  constructor(private c: HTMLCanvasElement, private mouth: () => DOMRect | null, private look: Look, private still = false, private people = true) {
    this.g = c.getContext("2d")!; this.resize();
  }
  setLook(l: Look) { if (l.body !== this.look.body) { this.look = l; this.paint(); } }
  setTension(t: number) { this.tension = t; }
  start() { this.stopped = false; if (this.still) return this.draw(performance.now()); const loop = (t: number) => { if (this.stopped) return; this.raf = requestAnimationFrame(loop); if (document.hidden || (this.slow > 12 && t - this.last < 30)) return; this.draw(t); }; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(loop); }
  stop() { this.stopped = true; cancelAnimationFrame(this.raf); }
  reset() { this.shot = null; this.landed = false; if (this.still) this.draw(performance.now()); }
  /** The answer decides the shot: right goes in, wrong is saved or hits the post. */
  shoot(corner: Corner, goal: boolean) { this.shot = { corner, goal, at: performance.now(), post: !goal && corner % 2 === 0 && corner === 0 }; this.landed = false; if (this.still) { this.shot.at -= 5000; this.draw(performance.now()); this.onLand?.(goal); } }
  celebrate(amount = 90) {
    this.joy = 1; if (this.still) return;
    const colours = [this.look.body, this.look.sleeve, "#FF9CC2", "#FFFFFF"];
    for (let i = 0; i < amount; i++) this.bits.push({ x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.4, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 150, spin: Math.random() * 6, colour: colours[i % 4], w: 5 + Math.random() * 6 });
  }

  // x is metres from the middle of the goal, y is height, z is metres from the camera.
  private at(x: number, y: number, z: number): [number, number, number] { const k = (this.s * D) / z, horizon = this.base - this.s * CAMERA; return [this.cx + x * k, horizon + (CAMERA - y) * k, k]; }

  resize() {
    const r = this.c.getBoundingClientRect(), m = this.mouth(); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = Math.min(1.75, window.devicePixelRatio || 1);
    this.c.width = Math.round(this.w * this.dpr); this.c.height = Math.round(this.h * this.dpr);
    this.goal = this.people && !!m; // behind headings and lobbies there is only the ground itself
    const box = m ?? new DOMRect(r.left, r.top + this.h * 0.35, this.w, 180);
    this.s = Math.min((box.width * 0.9) / GOAL, box.height / 4.7, 78); this.cx = box.left - r.left + box.width / 2;
    this.base = box.bottom - r.top - this.s * 1.95; // room for the ball in front
    this.paint(); if (this.still) this.draw(performance.now());
  }
  private layer(paint: (g: CanvasRenderingContext2D) => void) { const c = document.createElement("canvas"); c.width = this.c.width; c.height = this.c.height; const g = c.getContext("2d")!; g.scale(this.dpr, this.dpr); paint(g); return c; }

  private paint() {
    const { w, h, s } = this, rand = seeded(9), hoard = this.at(0, 1.05, D + 7)[1], turf = this.at(0, 0, D + 7)[1];
    this.standTop = Math.max(-10, hoard - Math.max(210, h * 0.36));
    this.back = this.layer((g) => {
      const sky = g.createLinearGradient(0, 0, 0, hoard); sky.addColorStop(0, "#020B08"); sky.addColorStop(1, "#0A2A1E"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // Terraces: each row a little lighter as it nears the pitch.
      for (let y = hoard, i = 0; y > this.standTop; y -= 9 + i * 0.12, i++) { g.fillStyle = i % 2 ? "#0A2219" : "#0C281D"; g.fillRect(0, y - 10, w, 10); }
      for (const x of [this.cx - w * 0.31, this.cx + w * 0.31]) { g.strokeStyle = "#04130D"; g.lineWidth = 7; g.beginPath(); g.moveTo(x, hoard); g.lineTo(this.cx + (x - this.cx) * 1.35, this.standTop); g.stroke(); }
    });
    // The crowd wears your club's colours. Three groups, so they don't all jump together.
    this.fans = [0, 1, 2].map((group) => this.layer((g) => {
      const skin = ["#5B3A26", "#7A4E32", "#46291A", "#9A6A48"], shirts = [this.look.body, this.look.body, this.look.sleeve, this.look.body, "#E9EFEA", "#1B2B24"];
      let row = 0;
      for (let y = hoard - 2; y > this.standTop; y -= 9 + row * 0.12, row++) {
        const size = Math.max(1.7, 3.3 - row * 0.035), gap = size * 2.35, light = Math.max(0.2, 0.92 - row * 0.03);
        for (let x = (row % 2) * gap * 0.5; x < w; x += gap) { const a = rand(), b = rand(), c = rand(); if (a < 0.07 || Math.floor(b * 3) !== group) continue;
          const px = x + (c - 0.5) * 1.6; g.globalAlpha = light; g.fillStyle = shirts[Math.floor(c * 6)]; g.beginPath(); g.ellipse(px, y, size * 0.95, size * 1.05, 0, 0, 7); g.fill(); g.fillStyle = skin[Math.floor(a * 40) % 4]; g.beginPath(); g.arc(px, y - size * 1.35, size * 0.62, 0, 7); g.fill(); }
      }
    }));
    this.front = this.layer((g) => {
      const shade = g.createLinearGradient(0, this.standTop, 0, hoard); shade.addColorStop(0, "rgba(2,11,8,.93)"); shade.addColorStop(0.55, "rgba(2,14,9,.5)"); shade.addColorStop(1, "rgba(2,14,9,.05)"); g.fillStyle = shade; g.fillRect(0, 0, w, hoard);
      // Advertising boards.
      g.fillStyle = "#04130D"; g.fillRect(0, hoard, w, turf - hoard + 1); g.fillStyle = "#FF9CC2"; g.fillRect(0, hoard, w, 2);
      g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = `800 ${Math.max(12, (turf - hoard) * 0.78)}px ${getComputedStyle(this.c).getPropertyValue("--display") || "sans-serif"}`;
      if (this.goal) { const word = "BALL KNOWLEDGE", step = g.measureText(word).width + 34; for (let x = this.cx % step - step; x < w; x += step) g.fillText(word, x, (hoard + turf) / 2 + 2); }
      // Grass, in mown bands that widen towards you.
      g.fillStyle = "#0B5A3C"; g.fillRect(0, turf, w, h - turf);
      for (let i = 0, z = D + 7; z > 5; z -= 2.75, i++) { const y1 = this.at(0, 0, z)[1], y2 = this.at(0, 0, Math.max(4.5, z - 2.75))[1]; g.fillStyle = i % 2 ? "#0B5A3C" : "#0D6644"; g.fillRect(0, y1, w, y2 - y1 + 1); }
      const pool = g.createRadialGradient(this.cx, this.base + s, 10, this.cx, this.base + s, Math.max(w * 0.7, 300)); pool.addColorStop(0, "rgba(214,255,232,.13)"); pool.addColorStop(1, "rgba(1,16,10,.5)"); g.save(); g.beginPath(); g.rect(0, turf, w, h); g.clip(); g.fillStyle = pool; g.fillRect(0, turf, w, h - turf); g.restore();
      const line = (pts: [number, number][], width = 0.12) => { g.beginPath(); pts.forEach(([x, z], i) => { const [px, py] = this.at(x, 0, z); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(1.4, s * width * 0.55); g.stroke(); };
      line([[-60, D], [60, D]]); line([[-9.16, D], [-9.16, D - 5.5], [9.16, D - 5.5], [9.16, D]]); line([[-20.15, D], [-20.15, D - 16.5], [20.15, D - 16.5], [20.15, D]]);
      const [sx, sy, sk] = this.at(0, 0, SPOT); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(sx, sy, sk * 0.17, sk * 0.05, 0, 0, 7); g.fill();
      // Floodlights.
      for (const side of [-1, 1]) { const x = this.cx + side * Math.min(w * 0.485, s * GOAL * 0.95), y = this.base - s * BAR - Math.max(34, s * 0.8); g.globalCompositeOperation = "lighter"; const glow = g.createRadialGradient(x, y, 2, x, y, 190); glow.addColorStop(0, "rgba(232,255,243,.75)"); glow.addColorStop(0.13, "rgba(200,245,222,.26)"); glow.addColorStop(1, "rgba(160,230,200,0)"); g.fillStyle = glow; g.fillRect(x - 190, y - 190, 380, 380);
        g.beginPath(); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.lineTo(this.cx - side * w * 0.1 + 130, this.base); g.lineTo(this.cx - side * w * 0.1 - 130, this.base); g.closePath(); const beam = g.createLinearGradient(0, y, 0, this.base); beam.addColorStop(0, "rgba(214,255,234,.13)"); beam.addColorStop(1, "rgba(214,255,234,0)"); g.fillStyle = beam; g.fill();
        g.globalCompositeOperation = "source-over"; g.fillStyle = "#F4FFF9"; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(x + ((i % 4) - 1.5) * 9, y + (i < 4 ? -5 : 5), 3.3, 0, 7); g.fill(); } }
    });
    // A settled crowd is one picture, so a cheap phone draws one layer a frame instead of five.
    this.idle = this.layer((g) => [this.back!, ...this.fans, this.front!].forEach((l) => g.drawImage(l, 0, 0, w, h)));
  }

  private net(t: number) {
    const g = this.g, shot = this.shot, hit = shot?.goal && this.landed ? (t - shot.at - FLIGHT) / 1000 : -1, [tx, ty] = shot ? targets[shot.corner] : [0, 0];
    const push = (x: number, y: number) => { if (hit < 0) return 0; const d = Math.hypot(x - tx, y - ty); return Math.exp(-d * 1.1) * Math.exp(-hit * 2.6) * 1.25 * Math.abs(Math.cos(hit * 9 - d * 1.4)); };
    g.strokeStyle = "rgba(255,255,255,.34)"; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 18; i++) { const x = -GOAL / 2 + (GOAL * i) / 18; for (let j = 0; j <= 6; j++) { const y = (BAR * j) / 6, [px, py] = this.at(x, y, D + NET + push(x, y)); if (j) g.lineTo(px, py - push(x, y) * 9); else g.moveTo(px, py); } }
    for (let j = 0; j <= 6; j++) { const y = (BAR * j) / 6; for (let i = 0; i <= 18; i++) { const x = -GOAL / 2 + (GOAL * i) / 18, [px, py] = this.at(x, y, D + NET + push(x, y)); if (i) g.lineTo(px, py - push(x, y) * 9); else g.moveTo(px, py); } }
    for (const side of [-1, 1]) for (let j = 0; j <= 6; j++) { const a = this.at((side * GOAL) / 2, (BAR * j) / 6, D), b = this.at((side * GOAL) / 2, (BAR * j) / 6, D + NET); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    g.stroke();
    const p = (x: number, y: number) => this.at(x, y, D), shake = shot?.post && this.landed ? Math.exp(-(t - shot.at - FLIGHT) / 160) * 3 * Math.sin(t / 14) : 0;
    g.strokeStyle = "#fff"; g.lineWidth = Math.max(4, this.s * 0.13); g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); const [a, b, c, d] = [p(-GOAL / 2, 0), p(-GOAL / 2, BAR), p(GOAL / 2, BAR), p(GOAL / 2, 0)]; g.moveTo(a[0] + shake, a[1]); g.lineTo(b[0] + shake, b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.stroke();
  }
  private keeper(t: number) {
    const g = this.g, u = this.s, shot = this.shot; let dx = 0, dy = 0, k = 0;
    if (shot) { k = ease(clamp((t - shot.at - 130) / 430)); const [tx, ty] = targets[shot.corner], goSide = shot.goal || shot.post ? -Math.sign(tx) : Math.sign(tx); dx = goSide * (shot.goal || shot.post ? 1.75 : Math.abs(tx) - 1.35); dy = (shot.goal ? 0.35 : Math.max(0.15, ty - 0.55)) * Math.sin(clamp(k) * Math.PI * 0.62); }
    const side = Math.sign(dx), sway = shot ? 0 : Math.sin(t / 420) * 0.32 * (1 + this.tension), hop = shot ? 0 : Math.abs(Math.sin(t / 210)) * 0.05 * (1 + this.tension);
    const [x, y] = this.at(sway + dx * k, 0, D - 0.4), lean = side * k * 1.18;
    const ground = this.at(sway + dx * k, 0, D - 0.4); g.fillStyle = "rgba(1,20,12,.4)"; g.beginPath(); g.ellipse(ground[0], ground[1], u * (0.42 + k * 0.6), u * 0.1, 0, 0, 7); g.fill();
    g.save(); g.translate(x, y - (dy + hop) * u); g.rotate(lean); g.lineCap = "round"; g.lineJoin = "round";
    const limb = (pts: number[][], width: number, colour: string) => { g.strokeStyle = colour; g.lineWidth = width * u; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a * u, -b * u) : g.moveTo(a * u, -b * u))); g.stroke(); };
    const crouch = shot ? 0 : 0.06 + this.tension * 0.05, spread = 0.2 + k * 0.1, reach = k;
    limb([[-0.1, 0.84 - crouch], [-spread - 0.05, 0.44], [-spread, 0.06]], 0.17, "#141F1A"); limb([[0.1, 0.84 - crouch], [spread + 0.05, 0.44], [spread, 0.06]], 0.17, "#141F1A");
    limb([[-spread, 0.3], [-spread, 0.06]], 0.18, "#F6C945"); limb([[spread, 0.3], [spread, 0.06]], 0.18, "#F6C945");
    const sh = 1.42 - crouch; g.fillStyle = "#F6C945"; g.beginPath(); g.moveTo(-0.27 * u, -sh * u); g.quadraticCurveTo(0, -(sh + 0.08) * u, 0.27 * u, -sh * u); g.lineTo(0.2 * u, -0.8 * u); g.lineTo(-0.2 * u, -0.8 * u); g.closePath(); g.fill();
    for (const q of [-1, 1]) { const elbow = [mix(0.5, 0.32, reach) * q, mix(1.08, 1.72, reach) - crouch], hand = [mix(0.62, 0.2, reach) * q, mix(1.32, 2.12, reach) - crouch]; limb([[0.24 * q, sh - 0.04], elbow, hand], 0.13, "#F6C945"); g.fillStyle = "#fff"; g.beginPath(); g.arc(hand[0] * u, -hand[1] * u, 0.125 * u, 0, 7); g.fill(); }
    g.fillStyle = "#6B432B"; g.beginPath(); g.arc(0, -(sh + 0.25) * u, 0.145 * u, 0, 7); g.fill(); g.fillStyle = "#1A100A"; g.beginPath(); g.arc(0, -(sh + 0.29) * u, 0.145 * u, Math.PI, 0); g.fill(); g.restore();
  }
  private ball(t: number) {
    const g = this.g, shot = this.shot; let x = 0, y = 0.2, z = SPOT, turn = 0;
    if (shot) {
      const e = t - shot.at, p = clamp(e / FLIGHT), [tx, ty] = targets[shot.corner], edge = shot.post ? (Math.sign(tx) * GOAL) / 2 : tx * (shot.goal ? 1 : 0.93), end = shot.goal ? D + NET - 0.2 : D - 0.35;
      x = edge * p + Math.sin(p * Math.PI) * -Math.sign(tx) * 0.45; y = mix(0.2, ty, p) + Math.sin(p * Math.PI) * 0.35; z = mix(SPOT, end, p); turn = p * 9;
      if (p >= 1) { const a = (e - FLIGHT) / 1000; if (!this.landed) { this.landed = true; if (shot.goal) this.celebrate(); this.onLand?.(shot.goal); }
        if (shot.goal) { y = Math.max(0.2, ty - 4.9 * a * a); turn += Math.min(a, 0.6) * 3; } else { x = edge - Math.sign(tx) * -a * (shot.post ? -3.4 : 5.2); y = Math.max(0.2, ty + a * 2.6 - 4.9 * a * a); z = Math.max(12, end - a * 7); turn += a * 8; } }
    }
    const [px, py, k] = this.at(x, y, z), r = Math.max(5, k * 0.2), gr = this.at(x, 0, z); if (px < -60 || px > this.w + 60) return;
    g.fillStyle = `rgba(1,20,12,${0.5 / (1 + y)})`; g.beginPath(); g.ellipse(gr[0], gr[1], r * 1.05, r * 0.32, 0, 0, 7); g.fill();
    g.save(); g.translate(px, py); g.rotate(turn); const f = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); f.addColorStop(0, "#fff"); f.addColorStop(1, "#C4D3CA"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.clip(); g.fillStyle = "#0A1E16";
    const five = (cx: number, cy: number, q: number, a0: number) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = a0 + (i * Math.PI * 2) / 5; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); };
    five(0, 0, r * 0.38, -Math.PI / 2); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; five(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.36, a + Math.PI); } g.restore();
  }
  private draw(t: number) {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016); if (this.last && t - this.last > 34) this.slow++; else if (this.slow > 0 && this.slow < 12) this.slow -= 0.2; this.last = t;
    const g = this.g, put = (l: HTMLCanvasElement | undefined, dy = 0) => l && g.drawImage(l, 0, dy, this.w, this.h);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);     this.joy = Math.max(0, this.joy - dt * 0.3); const lift = 0.7 + this.tension * 0.8 + this.joy * 7;
    if (this.still || (this.joy < 0.02 && this.tension < 0.35)) put(this.idle); else { put(this.back); this.fans.forEach((f, i) => put(f, -Math.abs(Math.sin(t / (this.joy > 0.05 ? 120 : 520) + i * 2.1)) * lift)); put(this.front); }
    if (!this.still && Math.random() < 0.05 + this.joy * 0.5) this.flashes.push({ x: Math.random() * this.w, y: mix(this.standTop + 20, this.at(0, 1.05, D + 7)[1] - 8, Math.random()), t });
    this.flashes = this.flashes.filter((f) => t - f.t < 160); for (const f of this.flashes) { g.fillStyle = `rgba(255,255,255,${1 - (t - f.t) / 160})`; g.beginPath(); g.arc(f.x, f.y, 2.6, 0, 7); g.fill(); g.globalAlpha = 0.25; g.beginPath(); g.arc(f.x, f.y, 9, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (this.goal) { const inNet = this.shot?.goal && t - this.shot.at > FLIGHT * 0.85; if (inNet) this.ball(t); this.net(t); this.keeper(t); if (!inNet) this.ball(t); }
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.spin += dt * 5; g.save(); g.translate(b.x, b.y); g.rotate(b.spin); g.scale(1, Math.cos(b.spin * 1.7)); g.fillStyle = b.colour; g.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2); g.restore(); }
    this.bits = this.bits.filter((b) => b.y < this.h + 20);
  }
}
