// Gelände vlog：背景に雪を降らせる
// ・画面の後ろに描くだけなので、ボタンなどの操作のじゃまはしない
// ・「視差効果を減らす（動きを減らす）」を設定している端末では動かさない
// ・画面が見えていないとき（別のアプリを開いているときなど）は止めて、電池を使わない
'use strict';
(() => {
  const cv = document.getElementById('snow');
  if (!cv || !cv.getContext) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = { matches: true }; // 画面はいつも黒基調なので、雪は白
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, flakes = [], raf = 0, last = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(80, Math.max(36, W * H / 11000)));
    while (flakes.length < n) flakes.push(make(true));
    flakes.length = n;
  }
  function make(anywhere) {
    const r = 1.2 + Math.random() * 3;            // 大きい粒ほど手前＝速く落ちる
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : -10,
      r, vy: 14 + r * 11 + Math.random() * 8,     // 1秒あたりの落ちる速さ（px）
      sway: 8 + Math.random() * 16, phase: Math.random() * Math.PI * 2, freq: 0.4 + Math.random() * 0.6,
      a: 0.35 + Math.random() * 0.45,
    };
  }
  function draw(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    ctx.clearRect(0, 0, W, H);
    // 明るい画面では白い粒のまわりに薄い青のぼかしを付けて、白い背景の上でも見えるようにする
    const dk = dark.matches;
    for (const f of flakes) {
      f.y += f.vy * dt; f.phase += f.freq * dt * 2;
      if (f.y - f.r > H) Object.assign(f, make(false));
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (!dk) { // まわりに薄い青のぼかし
        ctx.beginPath(); ctx.arc(x, f.y, f.r * 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(150,182,235,${f.a * 0.3})`; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${dk ? f.a : 0.95})`; ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  function start() { if (raf || reduce.matches || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(draw); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function update() { if (reduce.matches) { stop(); ctx.clearRect(0, 0, W, H); } else if (document.hidden) stop(); else start(); }

  resize(); update();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener && reduce.addEventListener('change', update);
})();
