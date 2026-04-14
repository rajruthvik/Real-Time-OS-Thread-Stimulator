// ═══════════════════════════════════════════
//  ThreadOS — Threading Models Simulator
// ═══════════════════════════════════════════

const Models = (() => {
  let canvas, ctx, W, H;
  let animFrame = null;
  let currentModel = 'many-to-one';
  let userThreads = 4, kernelThreads = 4;
  let running = false;
  let tick = 0;

  const MODEL_INFO = {
    'many-to-one': {
      title: 'Many-to-One Model',
      desc: 'Many user-level threads map to a single kernel thread. The thread library manages all user threads in user space. Only one thread can access the kernel at a time.',
      pros: ['Efficient — no kernel calls needed', 'Fast context switching', 'Portable across OS'],
      cons: ['Blocking call blocks ALL threads', 'Cannot exploit multiprocessor', 'True parallelism impossible'],
      kernelFixed: 1,
    },
    'one-to-one': {
      title: 'One-to-One Model',
      desc: 'Each user thread maps to exactly one kernel thread. Creates a new kernel thread when a user thread is created, enabling true parallelism on multiprocessors.',
      pros: ['True parallelism on multicore', 'One blocking thread doesn\'t block others', 'Better concurrency'],
      cons: ['Overhead per kernel thread', 'System may limit thread count', 'Slower context switching'],
      kernelFixed: null,
    },
    'many-to-many': {
      title: 'Many-to-Many Model',
      desc: 'Many user threads multiplexed to equal or fewer kernel threads. Combines best of both: true parallelism without unlimited kernel thread overhead.',
      pros: ['True parallelism available', 'Flexible kernel thread count', 'Best of both worlds'],
      cons: ['Complex to implement', 'Library overhead', 'Harder to debug'],
      kernelFixed: null,
    },
  };

  const MODEL_COLORS = {
    user:   { fill: '#9b5de520', stroke: '#9b5de5', label: '#9b5de5' },
    kernel: { fill: '#00f5d420', stroke: '#00f5d4', label: '#00f5d4' },
    mapping:{ active: '#fee440', idle: '#1e2d40' },
    cpu:    { fill: '#fb560720', stroke: '#fb5607', label: '#fb5607' },
  };

  function init() {
    canvas = document.getElementById('modelCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    updateModelInfo();
    draw();
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    W = canvas.width  = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }

  function setModel(model) {
    currentModel = model;
    const info = MODEL_INFO[model];
    if (info.kernelFixed !== null) {
      kernelThreads = info.kernelFixed;
      document.getElementById('kernelCtrlRow').style.display = 'none';
    } else {
      document.getElementById('kernelCtrlRow').style.display = 'flex';
    }
    updateModelInfo();
    tick = 0;
  }

  function updateModelInfo() {
    const info = MODEL_INFO[currentModel];
    document.getElementById('modelInfoBox').innerHTML = `
      <strong style="color:var(--cyan)">${info.title}</strong><br/><br/>${info.desc}`;
    document.getElementById('modelProsCons').innerHTML = `
      <div style="margin-top:6px"><strong style="color:var(--text2);font-size:11px">PROS / CONS</strong></div>
      ${info.pros.map(p => `<div class="pro">✓ ${p}</div>`).join('')}
      ${info.cons.map(c => `<div class="con">✗ ${c}</div>`).join('')}`;
  }

  function startSim() {
    running = true;
    tick = 0;
    animFrame = requestAnimationFrame(animate);
  }

  function stopSim() {
    running = false;
    if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
  }

  let lastTime = 0;
  function animate(time) {
    if (!running) return;
    if (time - lastTime > 80) {
      tick++;
      lastTime = time;
    }
    draw();
    animFrame = requestAnimationFrame(animate);
  }

  // ── DRAWING ────────────────────────────────────────────────
  function draw() {
    if (!ctx || !W || !H) return;
    ctx.clearRect(0, 0, W, H);

    // Grid background
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

    if      (currentModel === 'many-to-one') drawManyToOne();
    else if (currentModel === 'one-to-one')  drawOneToOne();
    else if (currentModel === 'many-to-many') drawManyToMany();
  }

  function getUT()  { return Math.max(1, userThreads); }
  function getKT()  { return MODEL_INFO[currentModel].kernelFixed !== null ? MODEL_INFO[currentModel].kernelFixed : Math.max(1, kernelThreads); }

  // ── MANY TO ONE ────────────────────────────────────────────
  function drawManyToOne() {
    const ut = getUT();
    const ux = W * 0.18, uy_start = H * 0.12;
    const uy_gap = Math.min(60, (H * 0.8) / (ut + 1));
    const userY = Array.from({length: ut}, (_, i) => uy_start + i * uy_gap + uy_gap/2);

    // Labels
    drawSectionLabel('USER SPACE', W * 0.18, 18, '#9b5de5');
    drawSectionLabel('KERNEL SPACE', W * 0.65, 18, '#00f5d4');

    // Divider
    const divX = W * 0.42;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(divX, 30); ctx.lineTo(divX, H - 20); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.font = '10px JetBrains Mono';
    ctx.textAlign = 'center';
    ctx.fillText('─── kernel boundary ───', divX, H - 8);

    // Thread library block
    const libX = W * 0.3, libY = H * 0.45;
    const libW = 80, libH = 30;
    roundRect(ctx, libX - libW/2, libY - libH/2, libW, libH, 6, 'rgba(155,93,229,0.15)', '#9b5de5', 1.5);
    ctx.fillStyle = '#9b5de5'; ctx.font = '10px JetBrains Mono'; ctx.textAlign = 'center';
    ctx.fillText('THREAD LIB', libX, libY + 4);

    // User threads
    userY.forEach((y, i) => {
      const isActive = running && (tick % ut === i);
      drawThread(ux, y, 22, `T${i+1}`, MODEL_COLORS.user, isActive, i);

      // Line to lib
      const lineColor = isActive ? '#fee440' : 'rgba(155,93,229,0.25)';
      drawArrow(ctx, ux + 22, y, libX - libW/2, libY, lineColor, isActive ? 2 : 1, isActive);
    });

    // Kernel thread
    const kx = W * 0.65, ky = H * 0.5;
    const kActive = running;
    drawThread(kx, ky, 26, 'KT-1', MODEL_COLORS.kernel, kActive, 0, true);

    // Lib to kernel
    const lColor = running ? '#fee440' : 'rgba(0,245,212,0.25)';
    drawArrow(ctx, libX + libW/2, libY, kx - 26, ky, lColor, running ? 2 : 1, running);

    // CPU
    const cpux = W * 0.88, cpuy = H * 0.5;
    drawCPU(cpux, cpuy, running);
    drawArrow(ctx, kx + 26, ky, cpux - 32, cpuy, running ? '#fb5607' : 'rgba(251,86,7,0.2)', running ? 2 : 1, running);

    // "BLOCKED" indicator
    if (running && tick % 20 < 5) {
      const blockedThread = Math.floor(tick / 20) % ut;
      const by = userY[blockedThread];
      ctx.fillStyle = '#fb5607';
      ctx.font = 'bold 10px JetBrains Mono';
      ctx.textAlign = 'left';
      ctx.fillText('ALL BLOCKED!', ux + 30, by - 28);
      // Red X over all other threads
      userY.forEach((y2, j) => {
        if (j !== blockedThread) {
          ctx.strokeStyle = 'rgba(255,71,87,0.6)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ux-15, y2-15); ctx.lineTo(ux+15, y2+15); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ux+15, y2-15); ctx.lineTo(ux-15, y2+15); ctx.stroke();
        }
      });
    }
  }

  // ── ONE TO ONE ─────────────────────────────────────────────
  function drawOneToOne() {
    const ut = getUT();
    const uy_start = H * 0.1, uy_gap = Math.min(70, (H * 0.85) / (ut + 1));
    const userY = Array.from({length: ut}, (_, i) => uy_start + i * uy_gap + uy_gap/2);

    drawSectionLabel('USER THREADS', W * 0.15, 18, '#9b5de5');
    drawSectionLabel('KERNEL THREADS', W * 0.5, 18, '#00f5d4');
    drawSectionLabel('PROCESSORS', W * 0.83, 18, '#fb5607');

    const divX1 = W * 0.32, divX2 = W * 0.66;
    [divX1, divX2].forEach(divX => {
      ctx.save(); ctx.setLineDash([6,4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(divX,30); ctx.lineTo(divX,H-20); ctx.stroke();
      ctx.restore();
    });

    userY.forEach((y, i) => {
      const kx = W * 0.5, ky = y;
      const cpux = W * 0.83, cpuy = y;
      const isActive = running && (Math.floor(tick / 3) % (ut * 3)) < ut && Math.floor(tick/3) % ut === i;

      drawThread(W * 0.15, y, 22, `T${i+1}`, MODEL_COLORS.user, isActive, i);
      drawThread(kx, ky, 22, `KT${i+1}`, MODEL_COLORS.kernel, isActive, i, true);

      // User → Kernel (1:1 mapping)
      drawArrow(ctx, W*0.15+22, y, kx-22, ky, isActive ? '#fee440' : 'rgba(255,255,255,0.08)', isActive ? 2 : 1, false);
      // Kernel → CPU
      drawArrow(ctx, kx+22, ky, cpux-26, cpuy, isActive ? '#fb5607' : 'rgba(251,86,7,0.1)', isActive ? 2 : 1, isActive);

      // CPU
      const proc = document.createElement('canvas'); // lightweight
      ctx.save();
      const boxW = 48, boxH = 28;
      ctx.fillStyle = isActive ? 'rgba(251,86,7,0.2)' : 'rgba(251,86,7,0.05)';
      ctx.strokeStyle = isActive ? '#fb5607' : 'rgba(251,86,7,0.2)';
      ctx.lineWidth = isActive ? 2 : 1;
      roundRect(ctx, cpux-boxW/2, cpuy-boxH/2, boxW, boxH, 5);
      ctx.fillStyle = isActive ? '#fb5607' : 'rgba(251,86,7,0.4)';
      ctx.font = isActive ? 'bold 10px JetBrains Mono' : '9px JetBrains Mono';
      ctx.textAlign = 'center';
      ctx.fillText(`P${i}`, cpux, cpuy + 4);
      ctx.restore();
    });
  }

  // ── MANY TO MANY ───────────────────────────────────────────
  function drawManyToMany() {
    const ut = getUT();
    const kt = Math.min(ut, getKT());
    const uy_gap = Math.min(60, (H * 0.8) / (ut + 1));
    const ky_gap = Math.min(60, (H * 0.8) / (kt + 1));
    const userY   = Array.from({length: ut}, (_, i) => H*0.1 + i*uy_gap + uy_gap/2);
    const kernelY = Array.from({length: kt}, (_, i) => H*0.1 + i*ky_gap + ky_gap/2);

    drawSectionLabel('USER THREADS', W*0.15, 18, '#9b5de5');
    drawSectionLabel('LWP / KERNEL', W*0.55, 18, '#00f5d4');
    drawSectionLabel('CPU', W*0.87, 18, '#fb5607');

    const divX1 = W*0.35, divX2 = W*0.72;
    [divX1, divX2].forEach(divX => {
      ctx.save(); ctx.setLineDash([5,4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(divX,30); ctx.lineTo(divX,H-20); ctx.stroke();
      ctx.restore();
    });

    // Many-to-many mapping (animated)
    userY.forEach((uy, ui) => {
      const mapped = tick % 2 === 0
        ? kernelY[ui % kt]
        : kernelY[(ui + 1) % kt];
      const isActive = running && (tick % (ut * 2)) === ui * 2;
      drawArrow(ctx, W*0.15+22, uy, W*0.55-22, mapped, isActive ? '#fee440' : 'rgba(255,255,255,0.06)', isActive ? 2 : 1, false);
    });

    // Kernel → CPU connections
    kernelY.forEach((ky, ki) => {
      const cpuY = H * (0.2 + ki * 0.6 / Math.max(kt-1, 1) + 0.1);
      const isActive = running && (tick % kt === ki);
      drawArrow(ctx, W*0.55+22, ky, W*0.87-26, cpuY, isActive ? '#fb5607' : 'rgba(251,86,7,0.1)', isActive ? 2 : 1, isActive);
      drawCPUSmall(W*0.87, cpuY, isActive, ki);
    });

    // Draw threads
    userY.forEach((y, i) => {
      drawThread(W*0.15, y, 22, `T${i+1}`, MODEL_COLORS.user, running && (tick+i) % 3 < 2, i);
    });
    kernelY.forEach((y, i) => {
      drawThread(W*0.55, y, 22, `KT${i+1}`, MODEL_COLORS.kernel, running && (tick+i) % 2 < 1, i, true);
    });
  }

  // ── DRAW HELPERS ───────────────────────────────────────────
  function drawThread(x, y, r, label, style, active, colorIdx, kernel = false) {
    ctx.save();
    if (active) {
      ctx.shadowColor = style.stroke;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = active ? style.stroke + '40' : style.fill;
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = style.label;
    ctx.font = `${active ? 'bold ' : ''}9px JetBrains Mono`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);

    if (active && running) {
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = 1; ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.arc(x, y, r + 8 + Math.sin(tick * 0.2) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawCPU(x, y, active) {
    ctx.save();
    if (active) { ctx.shadowColor = '#fb5607'; ctx.shadowBlur = 20; }
    roundRect(ctx, x-32, y-26, 64, 52, 10, 'rgba(251,86,7,0.15)', '#fb5607', active ? 2.5 : 1.5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = active ? '#fb5607' : 'rgba(251,86,7,0.5)';
    ctx.font = active ? 'bold 11px JetBrains Mono' : '10px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CPU', x, y - 6);
    ctx.font = '9px JetBrains Mono'; ctx.fillStyle = 'rgba(251,86,7,0.7)';
    ctx.fillText(active ? 'BUSY' : 'IDLE', x, y + 8);
    ctx.restore();
  }

  function drawCPUSmall(x, y, active, idx) {
    ctx.save();
    if (active) { ctx.shadowColor = '#fb5607'; ctx.shadowBlur = 12; }
    roundRect(ctx, x-22, y-14, 44, 28, 6, active ? 'rgba(251,86,7,0.2)' : 'rgba(251,86,7,0.05)', '#fb5607', active ? 2 : 1);
    ctx.fillStyle = active ? '#fb5607' : 'rgba(251,86,7,0.4)';
    ctx.font = '9px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`P${idx}`, x, y);
    ctx.restore();
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width, animated) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;

    if (animated && running) {
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -(tick * 3 % 20);
    }

    const headLen = 8;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const ex = x2 - Math.cos(angle) * headLen;
    const ey = y2 - Math.sin(angle) * headLen;
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.08;
    const my = (y1 + y2) / 2 - (x2 - x1) * 0.08;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    // Arrowhead
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(angle - Math.PI/6) * headLen, y2 - Math.sin(angle - Math.PI/6) * headLen);
    ctx.lineTo(x2 - Math.cos(angle + Math.PI/6) * headLen, y2 - Math.sin(angle + Math.PI/6) * headLen);
    ctx.closePath(); ctx.fill();

    ctx.restore();
  }

  function drawSectionLabel(text, x, y, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = 'bold 10px JetBrains Mono';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '0.1em';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    if (fill)   { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  return { init, setModel, startSim, stopSim, setUserThreads: v => { userThreads = v; }, setKernelThreads: v => { kernelThreads = v; } };
})();
