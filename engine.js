// ═══════════════════════════════════════════
//  ThreadOS — Core Simulation Engine
// ═══════════════════════════════════════════

const STATES = { NEW:'new', READY:'ready', RUNNING:'running', WAITING:'waiting', BLOCKED:'blocked', TERMINATED:'terminated' };
const COLORS  = { new:'#6a8aaa', ready:'#fee440', running:'#00f5d4', waiting:'#f15bb5', blocked:'#fb5607', terminated:'#3a5070' };
const PCOLORS = ['#9b5de5','#3a86ff','#f15bb5','#fee440','#00f5d4','#fb5607','#2ed573','#a8e063','#ff4757','#ff9f43'];

let tid = 0;
const threads = new Map();
let coreCount = 4;
let globalTime = 0;
let simInterval = null;
let completedCount = 0;
let contextSwitches = 0;
let throughputHistory = new Array(40).fill(0);
let recentCompletions = 0;

function createThread(options = {}) {
  const id = ++tid;
  const thread = {
    id,
    name: options.name || `T-${id}`,
    state: STATES.NEW,
    priority: options.priority || Math.floor(Math.random() * 5) + 1,
    burstTime: options.burstTime || Math.floor(Math.random() * 4000) + 1000,
    remaining: options.burstTime || Math.floor(Math.random() * 4000) + 1000,
    color: PCOLORS[(id - 1) % PCOLORS.length],
    core: null,
    created: globalTime,
    startTime: null,
    endTime: null,
    waitTime: 0,
    stateHistory: [{ state: STATES.NEW, time: globalTime }],
  };
  threads.set(id, thread);
  log('SPAWN', `Thread ${thread.name} created (burst: ${thread.burstTime}ms, priority: ${thread.priority})`, 'tag-spawn');
  transitionState(thread, STATES.READY);
  renderThreadPool();
  return thread;
}

function transitionState(thread, newState) {
  const old = thread.state;
  if (old === newState) return;
  thread.state = newState;
  thread.stateHistory.push({ state: newState, time: globalTime });
  log('STATE', `${thread.name}: ${old.toUpperCase()} → ${newState.toUpperCase()}`, 'tag-state');
  if (newState === STATES.TERMINATED) {
    thread.endTime = globalTime;
    completedCount++;
    recentCompletions++;
    thread.core = null;
  }
  updateStats();
  renderThreadPool();
  highlightStateMachineTransition(old, newState);
}

// ── SIMULATION TICK ──────────────────────────────────────────
function simTick() {
  globalTime += 100;
  document.getElementById('globalClock').textContent = `⏱ ${globalTime}ms`;

  // Gather running and ready threads
  const running = [...threads.values()].filter(t => t.state === STATES.RUNNING);
  const ready   = [...threads.values()].filter(t => t.state === STATES.READY);

  // Advance running threads
  running.forEach(t => {
    t.remaining -= 100;
    if (t.remaining <= 0) {
      t.remaining = 0;
      transitionState(t, STATES.TERMINATED);
    }
    // Random chance: go to waiting
    if (t.state === STATES.RUNNING && Math.random() < 0.03) {
      t.core = null;
      transitionState(t, STATES.WAITING);
      setTimeout(() => {
        if (t.state === STATES.WAITING) transitionState(t, STATES.READY);
      }, Math.random() * 1500 + 500);
    }
  });

  // Schedule ready threads onto free cores
  const freeCores = getFreeCorePids();
  const nowRunning = [...threads.values()].filter(t => t.state === STATES.RUNNING);
  freeCores.forEach((coreId, i) => {
    const nextThread = ready[i];
    if (nextThread) {
      if (!nextThread.startTime) nextThread.startTime = globalTime;
      nextThread.core = coreId;
      contextSwitches++;
      transitionState(nextThread, STATES.RUNNING);
    }
  });

  // Waiting threads accumulate wait time
  [...threads.values()].filter(t => t.state === STATES.READY).forEach(t => {
    t.waitTime += 100;
  });

  // Random new thread spawn
  if (Math.random() < 0.07 && threads.size < 20) createThread();

  // Cleanup terminated threads older than 3s
  [...threads.values()].filter(t => t.state === STATES.TERMINATED && (globalTime - t.endTime) > 3000)
    .forEach(t => threads.delete(t.id));

  updateCoreDisplay();
  updateStats();
  updateThroughputChart();

  // Throughput sampling
  if (globalTime % 1000 === 0) {
    throughputHistory.push(recentCompletions);
    if (throughputHistory.length > 40) throughputHistory.shift();
    recentCompletions = 0;
  }
}

function getFreeCorePids() {
  const usedCores = new Set([...threads.values()].filter(t => t.core !== null).map(t => t.core));
  const free = [];
  for (let i = 0; i < coreCount; i++) {
    if (!usedCores.has(i)) free.push(i);
  }
  return free;
}

// ── UI RENDERING ─────────────────────────────────────────────
function renderCpuCores() {
  const grid = document.getElementById('cpuCoresGrid');
  grid.innerHTML = '';
  grid.style.gridTemplateColumns = `repeat(${Math.min(coreCount, 4)}, 1fr)`;
  for (let i = 0; i < coreCount; i++) {
    const div = document.createElement('div');
    div.className = 'cpu-core';
    div.id = `core-${i}`;
    div.innerHTML = `
      <div class="core-id">CORE ${i}</div>
      <div class="core-thread" id="core-thread-${i}">idle</div>
      <div class="core-util-bar"><div class="core-util-fill" id="core-util-${i}" style="width:0%"></div></div>`;
    grid.appendChild(div);
  }
}

function updateCoreDisplay() {
  const runningByCore = new Map();
  [...threads.values()].filter(t => t.state === STATES.RUNNING && t.core !== null)
    .forEach(t => runningByCore.set(t.core, t));

  for (let i = 0; i < coreCount; i++) {
    const core = document.getElementById(`core-${i}`);
    const threadLabel = document.getElementById(`core-thread-${i}`);
    const utilFill = document.getElementById(`core-util-${i}`);
    if (!core) continue;
    const t = runningByCore.get(i);
    if (t) {
      core.classList.add('active');
      threadLabel.textContent = t.name;
      threadLabel.style.color = t.color;
      const pct = ((t.burstTime - t.remaining) / t.burstTime * 100).toFixed(0);
      if (utilFill) { utilFill.style.width = pct + '%'; utilFill.style.background = t.color; }
    } else {
      core.classList.remove('active');
      threadLabel.textContent = 'idle';
      threadLabel.style.color = '';
      if (utilFill) utilFill.style.width = '0%';
    }
  }
}

function renderThreadPool() {
  const pool = document.getElementById('threadPool');
  pool.innerHTML = '';
  [...threads.values()].forEach(t => {
    const chip = document.createElement('div');
    chip.className = `thread-chip state-${t.state}`;
    chip.title = `Priority: ${t.priority} | Remaining: ${t.remaining}ms | State: ${t.state.toUpperCase()}`;
    chip.innerHTML = `<div class="chip-dot" style="background:${COLORS[t.state]}"></div>${t.name}`;
    chip.addEventListener('click', () => showThreadDetail(t));
    pool.appendChild(chip);
  });
  const cnt = [...threads.values()].filter(t => t.state !== STATES.TERMINATED).length;
  document.getElementById('activeThreadCount').textContent = `◉ ${cnt} threads`;
}

function updateStats() {
  const counts = {};
  Object.values(STATES).forEach(s => counts[s] = 0);
  [...threads.values()].forEach(t => counts[t.state]++);
  document.getElementById('statRunning').textContent  = counts[STATES.RUNNING];
  document.getElementById('statReady').textContent    = counts[STATES.READY];
  document.getElementById('statWaiting').textContent  = counts[STATES.WAITING];
  document.getElementById('statBlocked').textContent  = counts[STATES.BLOCKED];
  document.getElementById('statCompleted').textContent = completedCount;
  document.getElementById('statContextSwitch').textContent = contextSwitches;
}

function updateThroughputChart() {
  const canvas = document.getElementById('throughputCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.offsetWidth; const H = 80;
  canvas.width = W; canvas.height = H;
  ctx.clearRect(0, 0, W, H);
  const max = Math.max(...throughputHistory, 1);
  const sw = W / throughputHistory.length;

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = (H / 4) * i;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Area fill
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(0,245,212,0.4)');
  grad.addColorStop(1, 'rgba(0,245,212,0)');
  ctx.beginPath();
  ctx.moveTo(0, H);
  throughputHistory.forEach((v, i) => {
    const x = i * sw;
    const y = H - (v / max) * (H - 8);
    i === 0 ? ctx.lineTo(x, y) : ctx.lineTo(x + sw / 2, y);
  });
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();

  // Line
  ctx.beginPath();
  ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 2;
  throughputHistory.forEach((v, i) => {
    const x = i * sw + sw / 2;
    const y = H - (v / max) * (H - 8);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
}

// ── STATE MACHINE SVG ─────────────────────────────────────────
let stateNodes = {};
let activeTransition = null;

function drawStateMachine() {
  const svg = document.getElementById('stateSVG');
  if (!svg) return;
  const W = svg.clientWidth || 600;
  const H = 240;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';

  const nodes = {
    new:        { x: W*0.08, y: H*0.5,  label: 'NEW',        color: COLORS.new },
    ready:      { x: W*0.28, y: H*0.5,  label: 'READY',      color: COLORS.ready },
    running:    { x: W*0.52, y: H*0.5,  label: 'RUNNING',    color: COLORS.running },
    waiting:    { x: W*0.52, y: H*0.82, label: 'WAITING',    color: COLORS.waiting },
    blocked:    { x: W*0.75, y: H*0.3,  label: 'BLOCKED',    color: COLORS.blocked },
    terminated: { x: W*0.9,  y: H*0.5,  label: 'TERMINATED', color: COLORS.terminated },
  };
  stateNodes = nodes;

  const transitions = [
    { from:'new', to:'ready', label:'admit' },
    { from:'ready', to:'running', label:'dispatch' },
    { from:'running', to:'ready', label:'preempt' },
    { from:'running', to:'waiting', label:'I/O wait' },
    { from:'waiting', to:'ready', label:'I/O done' },
    { from:'running', to:'blocked', label:'sync wait' },
    { from:'blocked', to:'ready', label:'unlocked' },
    { from:'running', to:'terminated', label:'exit' },
  ];

  // Draw arrows
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = transitions.map(t => `
    <marker id="arr-${t.from}-${t.to}" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="${nodes[t.from].color}" opacity="0.5"/>
    </marker>`).join('') + `
    <marker id="arr-active" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="#ffffff"/>
    </marker>`;
  svg.appendChild(defs);

  transitions.forEach(tr => {
    const s = nodes[tr.from], e = nodes[tr.to];
    const dx = e.x - s.x, dy = e.y - s.y;
    const mx = s.x + dx * 0.4 + (tr.curved ? dy * 0.25 : 0);
    const my = s.y + dy * 0.4 + (tr.curved ? -dx * 0.25 : 0);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const r = 22;
    const angle = Math.atan2(dy, dx);
    const sx = s.x + Math.cos(angle) * r;
    const sy = s.y + Math.sin(angle) * r;
    const ex = e.x - Math.cos(angle) * r;
    const ey = e.y - Math.sin(angle) * r;
    const cpx = (sx + ex) / 2 + (tr.from === 'running' && tr.to === 'ready' ? 0 : (dy !== 0 ? dy * 0.15 : 0));
    const cpy = (sy + ey) / 2 + (tr.from === 'running' && tr.to === 'ready' ? -30 : 0);

    path.setAttribute('d', `M ${sx} ${sy} Q ${cpx} ${cpy} ${ex} ${ey}`);
    path.setAttribute('stroke', s.color);
    path.setAttribute('stroke-opacity', '0.35');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('marker-end', `url(#arr-${tr.from}-${tr.to})`);
    path.dataset.from = tr.from; path.dataset.to = tr.to;
    path.classList.add('state-edge');
    svg.appendChild(path);

    // Label
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', cpx); lbl.setAttribute('y', cpy - 4);
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('font-family', 'JetBrains Mono');
    lbl.setAttribute('font-size', '9');
    lbl.setAttribute('fill', s.color);
    lbl.setAttribute('opacity', '0.5');
    lbl.textContent = tr.label;
    svg.appendChild(lbl);
  });

  // Draw nodes
  Object.entries(nodes).forEach(([key, n]) => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.dataset.state = key;

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', n.x); circle.setAttribute('cy', n.y); circle.setAttribute('r', 22);
    circle.setAttribute('fill', n.color + '18');
    circle.setAttribute('stroke', n.color); circle.setAttribute('stroke-width', '1.5');
    g.appendChild(circle);

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', n.x); label.setAttribute('y', n.y + 4);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-family', 'JetBrains Mono');
    label.setAttribute('font-size', key === 'terminated' ? '8' : '9');
    label.setAttribute('font-weight', '700');
    label.setAttribute('fill', n.color);
    label.textContent = n.label;
    g.appendChild(label);

    svg.appendChild(g);
  });
}

function highlightStateMachineTransition(from, to) {
  const svg = document.getElementById('stateSVG');
  if (!svg) return;
  // Flash edge
  const edges = svg.querySelectorAll('.state-edge');
  edges.forEach(e => {
    if (e.dataset.from === from && e.dataset.to === to) {
      e.setAttribute('stroke-opacity', '1');
      e.setAttribute('stroke-width', '2.5');
      e.setAttribute('stroke', '#ffffff');
      setTimeout(() => {
        e.setAttribute('stroke-opacity', '0.35');
        e.setAttribute('stroke-width', '1.5');
        e.setAttribute('stroke', stateNodes[from]?.color || '#fff');
      }, 600);
    }
  });
  // Flash nodes
  const fromNode = svg.querySelector(`[data-state="${from}"] circle`);
  const toNode   = svg.querySelector(`[data-state="${to}"] circle`);
  if (fromNode) {
    fromNode.setAttribute('stroke-width', '3');
    setTimeout(() => fromNode.setAttribute('stroke-width', '1.5'), 500);
  }
  if (toNode) {
    toNode.setAttribute('stroke-width', '3');
    setTimeout(() => toNode.setAttribute('stroke-width', '1.5'), 500);
  }
}

// ── LOGGING ───────────────────────────────────────────────────
function log(tag, msg, tagClass = 'tag-info') {
  const logEl = document.getElementById('eventLog');
  if (!logEl) return;
  const entry = document.createElement('div');
  entry.className = 'log-entry';
  entry.innerHTML = `
    <span class="log-ts">${globalTime}ms</span>
    <span class="log-tag ${tagClass}">${tag}</span>
    <span class="log-msg">${msg}</span>`;
  logEl.prepend(entry);
  if (logEl.children.length > 80) logEl.removeChild(logEl.lastChild);
}

// ── THREAD DETAIL ─────────────────────────────────────────────
function showThreadDetail(t) {
  const progress = ((t.burstTime - t.remaining) / t.burstTime * 100).toFixed(0);
  alert(`Thread: ${t.name}\nState: ${t.state.toUpperCase()}\nPriority: ${t.priority}\nBurst Time: ${t.burstTime}ms\nRemaining: ${t.remaining}ms\nProgress: ${progress}%\nWait Time: ${t.waitTime}ms\nCore: ${t.core !== null ? `Core ${t.core}` : 'None'}`);
}

// ── BACKGROUND CANVAS ─────────────────────────────────────────
function initBgCanvas() {
  const canvas = document.getElementById('bgCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function initParticles() {
    particles = [];
    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.5 + 0.5,
        color: ['#00f5d4','#9b5de5','#f15bb5','#fee440','#3a86ff'][Math.floor(Math.random()*5)],
        alpha: Math.random() * 0.5 + 0.1,
      });
    }
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i+1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d = Math.sqrt(dx*dx + dy*dy);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0,245,212,${(1 - d/120) * 0.08})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  function animate() {
    ctx.clearRect(0, 0, W, H);
    drawConnections();
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    requestAnimationFrame(animate);
  }

  resize(); initParticles(); animate();
  window.addEventListener('resize', () => { resize(); initParticles(); });
}

// Export for other modules
window.Engine = { createThread, transitionState, threads, STATES, COLORS, PCOLORS, log, globalTime: () => globalTime };
