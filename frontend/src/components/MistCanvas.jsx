import { useEffect, useRef } from 'react';

const MAX_AMBIENT = 55;

export default function MistCanvas({ tiltLevel = 2, burstEvent }) {
  const canvasRef = useRef(null);
  const tiltRef = useRef(tiltLevel);
  const particlesRef = useRef([]);
  const burstParticlesRef = useRef([]);
  const shockwavesRef = useRef([]);

  useEffect(() => {
    tiltRef.current = tiltLevel;
  }, [tiltLevel]);

  useEffect(() => {
    if (!burstEvent) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.42;

    const { ritualId } = burstEvent;

    if (ritualId === 'lantern') {
      // Spiral inward toward the lantern
      for (let i = 0; i < 48; i++) {
        const angle = (Math.PI * 2 * i) / 48 + Math.random() * 0.3;
        const dist = 160 + Math.random() * 280;
        burstParticlesRef.current.push({
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          vx: -Math.cos(angle) * (2.5 + Math.random() * 2.5),
          vy: -Math.sin(angle) * (2.5 + Math.random() * 2.5),
          size: 2 + Math.random() * 4,
          alpha: 0.95,
          decay: 0.015 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#8efce4' : '#2de2b3',
          mode: 'vortex',
          targetX: cx,
          targetY: cy,
        });
      }
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 260,
        targetRadius: 18,
        alpha: 0.7,
        color: '#2de2b3',
        inward: true,
      });
    } else if (ritualId === 'shatter') {
      // Explosive crimson shard burst
      for (let i = 0; i < 64; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 9;
        burstParticlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 5,
          alpha: 1,
          decay: 0.016 + Math.random() * 0.014,
          color: i % 3 === 0 ? '#fca5a5' : '#ef4444',
          mode: 'shard',
        });
      }
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 16,
        targetRadius: 340,
        alpha: 0.85,
        color: '#ef4444',
        inward: false,
      });
    } else if (ritualId === 'iron_curse') {
      // Heavy downward rusted-iron embers
      for (let i = 0; i < 52; i++) {
        burstParticlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 320,
          y: cy - 80 + Math.random() * 80,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 2.2 + Math.random() * 4.5,
          size: 2.5 + Math.random() * 4.5,
          alpha: 0.95,
          decay: 0.014 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#e0824a' : '#b45309',
          mode: 'fall',
        });
      }
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 20,
        targetRadius: 280,
        alpha: 0.75,
        color: '#c86d3b',
        inward: false,
      });
    } else {
      // Perma-mute void pulse
      for (let i = 0; i < 42; i++) {
        const angle = (Math.PI * 2 * i) / 42;
        const speed = 1.6 + Math.random() * 3.8;
        burstParticlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 3.5,
          alpha: 0.9,
          decay: 0.02,
          color: i % 2 === 0 ? '#38bdf8' : '#2de2b3',
          mode: 'shard',
        });
      }
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 220,
        targetRadius: 8,
        alpha: 0.85,
        color: '#38bdf8',
        inward: true,
      });
    }
  }, [burstEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnAmbient = (randomY = false) => ({
      x: Math.random() * canvas.width,
      y: randomY ? Math.random() * canvas.height : canvas.height + 20,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.35 + Math.random() * 0.85),
      size: 1.5 + Math.random() * 3.5,
      alpha: 0.15 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.3 ? '#2de2b3' : '#5efce8',
    });

    particlesRef.current = Array.from({ length: MAX_AMBIENT }, () => spawnAmbient(true));

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const speedMult = 0.45 + tiltRef.current * 0.18;

      // Ambient drifting soul wisps
      particlesRef.current.forEach((p, idx) => {
        p.phase += 0.02 * speedMult;
        p.x += (p.vx + Math.sin(p.phase) * 0.35) * speedMult;
        p.y += p.vy * speedMult;

        if (p.y < -30 || p.x < -30 || p.x > w + 30) {
          particlesRef.current[idx] = spawnAmbient(false);
          return;
        }

        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 4);
        glow.addColorStop(0, p.color);
        glow.addColorStop(1, 'rgba(45, 226, 179, 0)');

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Burst particles
      burstParticlesRef.current = burstParticlesRef.current.filter((p) => {
        if (p.mode === 'vortex') {
          const dx = p.targetX - p.x;
          const dy = p.targetY - p.y;
          p.vx += dx * 0.004;
          p.vy += dy * 0.004;
          p.vx *= 0.94;
          p.vy *= 0.94;
        } else if (p.mode === 'shard') {
          p.vx *= 0.96;
          p.vy *= 0.96;
        } else if (p.mode === 'fall') {
          p.vy += 0.08;
        }

        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) return false;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        if (p.mode === 'shard') {
          ctx.moveTo(p.x, p.y - p.size);
          ctx.lineTo(p.x + p.size * 0.8, p.y);
          ctx.lineTo(p.x, p.y + p.size);
          ctx.lineTo(p.x - p.size * 0.8, p.y);
          ctx.closePath();
        } else {
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
        return true;
      });

      // Shockwaves
      shockwavesRef.current = shockwavesRef.current.filter((sw) => {
        sw.radius += (sw.targetRadius - sw.radius) * 0.1;
        sw.alpha -= 0.02;
        if (sw.alpha <= 0.02) return false;

        ctx.save();
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, Math.max(2, sw.radius), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="mist-canvas" aria-hidden="true" />;
}
