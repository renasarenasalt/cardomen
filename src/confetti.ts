/** A burst of confetti over everything, for the first release. Does nothing when animations are off. */
const COLORS = ['#fedd00', '#da291c', '#0057b8', '#8DB600', '#ffffff', '#f09fbd', '#55c2b4'];

type Piece = { x: number; y: number; vx: number; vy: number; w: number; h: number; spin: number; angle: number; color: string; wobble: number; life: number };

export function confetti(duration = 4200) {
  if (document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  document.body.append(canvas);
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);
  const pieces: Piece[] = [];
  const burst = (x: number, dir: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (-Math.PI / 2) + dir * (0.15 + Math.random() * 0.75);
      const speed = 9 + Math.random() * 13;
      pieces.push({ x, y: innerHeight + 10, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, spin: (Math.random() - .5) * .35, angle: Math.random() * 6, color: COLORS[i % COLORS.length], wobble: Math.random() * 6, life: 0 });
    }
  };
  burst(0, 1, 90); burst(innerWidth, -1, 90);
  setTimeout(() => { if (canvas.isConnected) { burst(innerWidth * .25, 1, 50); burst(innerWidth * .75, -1, 50); } }, 700);
  const start = performance.now();
  const frame = (now: number) => {
    const t = now - start;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of pieces) {
      p.vy += 0.32; p.vx *= 0.992; p.vy *= 0.992;
      p.x += p.vx + Math.sin(p.wobble + t / 260) * .6; p.y += p.vy; p.angle += p.spin; p.life++;
      const fade = Math.max(0, Math.min(1, (duration - t) / 900));
      g.save(); g.globalAlpha = fade; g.translate(p.x, p.y); g.rotate(p.angle); g.scale(1, Math.cos(p.angle * 2) * .8 + .2);
      g.fillStyle = p.color; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (t < duration && canvas.isConnected) requestAnimationFrame(frame); else canvas.remove();
  };
  requestAnimationFrame(frame);
}
