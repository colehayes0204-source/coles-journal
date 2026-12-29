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
  const candles = Array.from({ length: 36 }, (_, i) => ({
    x: (i * 83) % 1000,
    y: 70 + ((i * 61) % 560),
    h: 28 + (i % 6) * 10,
    w: 10 + (i % 4) * 2,
    speed: 5 + (i % 5) * 2,
    phase: i * 0.55,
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
    const title = page === 'title' && !quiet;
    ctx.strokeStyle = 'rgba(' + rgb + ',' + (quiet ? 0.05 : title ? 0.22 : 0.10) + ')';
    ctx.lineWidth = 1;
    const gap = 42;
    const drift = calm ? 0 : (t / 22) % gap;
    for (let x = -gap; x < w + gap; x += gap) {
      ctx.beginPath(); ctx.moveTo(x + drift, 0); ctx.lineTo(x + drift, h); ctx.stroke();
    }
    for (let y = -gap; y < h + gap; y += gap) {
      ctx.beginPath(); ctx.moveTo(0, y + drift * 0.45); ctx.lineTo(w, y + drift * 0.45); ctx.stroke();
    }
    const cx = w * (0.5 + (pointer.x - 0.5) * 0.05);
    const cy = h * (0.46 + (pointer.y - 0.5) * 0.05);
    const spin = calm ? 0 : t / 1600;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(' + rgb + ',' + ((quiet ? 0.07 : title ? 0.42 : 0.16) - i * 0.06) + ')';
      ctx.lineWidth = title ? 1.6 : 1;
      ctx.ellipse(cx, cy, 210 + i * 52, 128 + i * 32, spin + i * 0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!calm) {
      const scan = ((t / 12) % (h + 100)) - 50;
      const g = ctx.createLinearGradient(0, scan - 36, 0, scan + 36);
      g.addColorStop(0, 'rgba(' + rgb + ',0)');
      g.addColorStop(0.5, 'rgba(' + rgb + ',' + (title ? 0.14 : 0.05) + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, scan - 36, w, 72);
    }
    ctx.lineWidth = title ? 1.8 : 1.2;
    for (const c of candles) {
      const x = ((c.x + (calm ? 0 : t / c.speed)) % (w + 60)) - 30;
      const y = c.y + (calm ? 0 : Math.sin(t / 700 + c.phase) * 16);
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (quiet ? 0.10 : title ? 0.55 : 0.22) + ')';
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
    setPage(next) { page = next === 'title' ? 'title' : 'other'; if (!running) draw(performance.now()); else draw(performance.now()); },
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
