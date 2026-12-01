// Lightweight Canvas Confetti celebration
const Confetti = (() => {
  let canvas = null;
  let ctx = null;
  let animId = null;
  let particles = [];

  const COLORS = ['#818cf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#38bdf8', '#fb7185'];

  function ensureCanvas() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'confetti-canvas';
      canvas.style.cssText =
        'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
    }
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function launch(durationMs = 4200) {
    ensureCanvas();
    stop();

    const count = Math.min(130, Math.max(70, Math.floor(window.innerWidth / 10)));
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.45,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        vx: (Math.random() - 0.5) * 3.4,
        vy: 2.5 + Math.random() * 4.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: COLORS[i % COLORS.length],
        opacity: 1,
      });
    }

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.rot += p.vrot;
        if (elapsed > durationMs * 0.65) {
          p.opacity = Math.max(0, p.opacity - 0.02);
        }
        if (p.opacity > 0 && p.y < canvas.height + 30) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < durationMs + 1200) {
        animId = requestAnimationFrame(frame);
      } else {
        stop();
      }
    }
    animId = requestAnimationFrame(frame);
  }

  function stop() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  return { launch, stop };
})();
