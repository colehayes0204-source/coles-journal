'use strict';
// Decorative terminal motion. No prices, tickers, or signals.
(function () {
  const canvas = document.getElementById('fx');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let mode = 'full';
  let page = 'title';
  let running = false;
  let raf = 0;
  let pointer = { x: 0.5, y: 0.5 };
  const candles = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 97) % 1000,
    y: 80 + ((i * 53) % 520),
    h: 18 + (i % 5) * 7,
    w: 8 + (i % 3),
    speed: 8 + (i % 4) * 3,
    phase: i * 0.7,
  }));

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  function ink() {
    return document.documentElement.dataset.theme === 'dark' ? '242,242,242' : '22,22,22';
  }
  function draw(t) {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const calm = mode === 'calm' || page !== 'title';
    const rgb = ink();
    const quiet = page !== 'title';
    ctx.strokeStyle = 'rgba(' + rgb + ',' + (quiet ? 0.04 : 0.10) + ')';
    ctx.lineWidth = 1;
    const gap = 48;
    const drift = calm ? 0 : (t / 40) % gap;
    for (let x = -gap; x < w + gap; x += gap) {
      ctx.beginPath(); ctx.moveTo(x + drift, 0); ctx.lineTo(x + drift, h); ctx.stroke();
    }
    for (let y = -gap; y < h + gap; y += gap) {
      ctx.beginPath(); ctx.moveTo(0, y + drift * 0.4); ctx.lineTo(w, y + drift * 0.4); ctx.stroke();
    }
    const cx = w * (0.5 + (pointer.x - 0.5) * 0.04);
    const cy = h * (0.42 + (pointer.y - 0.5) * 0.04);
    const spin = calm ? 0 : t / 4000;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(' + rgb + ',' + ((quiet ? 0.06 : 0.16) - i * 0.03) + ')';
      ctx.ellipse(cx, cy, 180 + i * 46, 110 + i * 28, spin + i * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!calm) {
      const scan = ((t / 18) % (h + 80)) - 40;
      const g = ctx.createLinearGradient(0, scan - 30, 0, scan + 30);
      g.addColorStop(0, 'rgba(' + rgb + ',0)');
      g.addColorStop(0.5, 'rgba(' + rgb + ',0.05)');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, scan - 30, w, 60);
    }
    for (const c of candles) {
      const x = ((c.x + (calm ? 0 : t / c.speed)) % (w + 40)) - 20;
      const y = c.y + (calm ? 0 : Math.sin(t / 900 + c.phase) * 10);
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (quiet ? 0.08 : 0.22) + ')';
      ctx.beginPath(); ctx.moveTo(x, y - c.h); ctx.lineTo(x, y + c.h); ctx.stroke();
      ctx.strokeRect(x - c.w / 2, y - c.h / 3, c.w, c.h / 1.6);
    }
  }
  function frame(now) {
    if (!running) return;
    draw(now);
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }
  function start() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    stop();
    resize();
    if (mode === 'off' || reduce) { draw(0); return; }
    if (document.hidden) { draw(0); return; }
    running = true;
    raf = requestAnimationFrame(frame);
  }
  window.titleFx = {
    setMode(next) { mode = next === 'calm' || next === 'off' ? next : 'full'; start(); },
    setPage(next) { page = next === 'title' ? 'title' : 'other'; if (!running) draw(performance.now()); },
    start,
  };
  window.addEventListener('resize', () => { resize(); if (!running) draw(0); });
  window.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX / Math.max(1, window.innerWidth), y: e.clientY / Math.max(1, window.innerHeight) };
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  window.addEventListener('blur', stop);
  window.addEventListener('focus', start);
  resize();
  draw(0);
})();
