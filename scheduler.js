// ═══════════════════════════════════════════
//  ThreadOS — CPU Scheduler Simulator
// ═══════════════════════════════════════════

const Scheduler = (() => {
  let currentAlgo = 'fcfs';
  let processes = [];
  let readyQueue = [];
  let ganttData = [];
  let running = false;
  let simTime = 0;
  let cpuProcess = null;
  let quantum = 3;
  let quantumTimer = 0;
  let pid = 0;
  let simInterval = null;
  let completedProcs = [];
  let mlfqQueues = [[], [], []];

  const PROC_COLORS = ['#9b5de5','#3a86ff','#f15bb5','#fee440','#00f5d4','#fb5607','#2ed573','#a8e063','#ff9f43','#ff4757'];

  function init() {
    setupParams();
    resetSim();
    buildInitialProcesses();
  }

  function setupParams() {
    const params = document.getElementById('algoParams');
    if (!params) return;
    updateParams();
  }

  function updateParams() {
    const params = document.getElementById('algoParams');
    if (!params) return;
    params.innerHTML = '';
    if (currentAlgo === 'rr') {
      params.innerHTML = `
        <div class="algo-param-row">
          <label class="ctrl-label">Quantum</label>
          <input type="range" id="quantumSlider" min="1" max="10" value="${quantum}" class="slider" style="width:80px"/>
          <span class="slider-val" id="quantumVal">${quantum}</span>
        </div>`;
      document.getElementById('quantumSlider')?.addEventListener('input', e => {
        quantum = +e.target.value;
        document.getElementById('quantumVal').textContent = quantum;
      });
    }
  }

  function buildInitialProcesses() {
    processes = [];
    readyQueue = [];
    completedProcs = [];
    pid = 0;
    for (let i = 0; i < 5; i++) addProcess();
    renderQueue();
  }

  function addProcess() {
    pid++;
    const p = {
      id: pid,
      name: `P${pid}`,
      color: PROC_COLORS[(pid-1) % PROC_COLORS.length],
      burstTime: Math.floor(Math.random() * 8) + 2,
      remaining: 0,
      priority: Math.floor(Math.random() * 5) + 1,
      arrivalTime: simTime,
      waitTime: 0,
      turnaround: 0,
      startTime: null,
      endTime: null,
      mlfqLevel: 0,
    };
    p.remaining = p.burstTime;
    processes.push(p);
    readyQueue.push(p);
    Engine.log('SCHED', `Added ${p.name} (burst:${p.burstTime}, priority:${p.priority})`, 'tag-sched');
  }

  function resetSim() {
    stop();
    simTime = 0;
    cpuProcess = null;
    ganttData = [];
    quantumTimer = 0;
    mlfqQueues = [[], [], []];
    completedProcs = [];
    buildInitialProcesses();
    updateGantt();
    updateMetrics();
    renderCPU(null);
  }

  function start() {
    if (running) return;
    running = true;
    simInterval = setInterval(tick, 400);
  }

  function stop() {
    running = false;
    if (simInterval) { clearInterval(simInterval); simInterval = null; }
  }

  function tick() {
    simTime++;

    // Tick down current process
    if (cpuProcess) {
      cpuProcess.remaining--;
      quantumTimer++;
      if (cpuProcess.remaining <= 0) {
        cpuProcess.endTime = simTime;
        cpuProcess.turnaround = simTime - cpuProcess.arrivalTime;
        completedProcs.push(cpuProcess);
        ganttData.push({ proc: cpuProcess, start: simTime - (cpuProcess.burstTime), end: simTime });
        Engine.log('SCHED', `${cpuProcess.name} COMPLETED (turnaround:${cpuProcess.turnaround})`, 'tag-sched');
        cpuProcess = null;
        quantumTimer = 0;
      } else if (currentAlgo === 'rr' && quantumTimer >= quantum) {
        // Preempt
        readyQueue.push(cpuProcess);
        Engine.log('SCHED', `${cpuProcess.name} PREEMPTED (quantum expired)`, 'tag-warn');
        cpuProcess = null;
        quantumTimer = 0;
      } else if (currentAlgo === 'mlfq' && quantumTimer >= Math.pow(2, cpuProcess.mlfqLevel)) {
        cpuProcess.mlfqLevel = Math.min(cpuProcess.mlfqLevel + 1, 2);
        mlfqQueues[cpuProcess.mlfqLevel].push(cpuProcess);
        Engine.log('SCHED', `${cpuProcess.name} demoted to Q${cpuProcess.mlfqLevel}`, 'tag-warn');
        cpuProcess = null; quantumTimer = 0;
      }
    }

    // Pick next process
    if (!cpuProcess && readyQueue.length > 0) {
      cpuProcess = scheduleNext();
      if (cpuProcess) {
        if (!cpuProcess.startTime) cpuProcess.startTime = simTime;
        quantumTimer = 0;
        Engine.log('SCHED', `${cpuProcess.name} → CPU (remaining:${cpuProcess.remaining})`, 'tag-state');
      }
    }

    // Wait time accumulation
    readyQueue.forEach(p => { if (p !== cpuProcess) p.waitTime++; });

    // Occasional arrival
    if (Math.random() < 0.08 && readyQueue.length + (cpuProcess ? 1 : 0) < 10) {
      addProcess();
    }

    renderCPU(cpuProcess);
    renderQueue();
    updateGantt();
    updateMetrics();
    if (readyQueue.length === 0 && !cpuProcess) stop();
  }

  function scheduleNext() {
    if (readyQueue.length === 0) return null;
    switch (currentAlgo) {
      case 'fcfs':
        return readyQueue.shift();
      case 'sjf':
        readyQueue.sort((a,b) => a.remaining - b.remaining);
        return readyQueue.shift();
      case 'rr':
        return readyQueue.shift();
      case 'priority':
        readyQueue.sort((a,b) => b.priority - a.priority);
        return readyQueue.shift();
      case 'mlfq':
        for (let lvl = 0; lvl < 3; lvl++) {
          if (mlfqQueues[lvl].length > 0) return mlfqQueues[lvl].shift();
        }
        return readyQueue.shift();
    }
    return readyQueue.shift();
  }

  function renderQueue() {
    const el = document.getElementById('schedReadyQueue');
    if (!el) return;
    el.innerHTML = '';
    const queue = currentAlgo === 'mlfq'
      ? [...mlfqQueues[0], ...mlfqQueues[1], ...mlfqQueues[2], ...readyQueue]
      : readyQueue;
    if (queue.length === 0) {
      el.innerHTML = '<div style="color:var(--text3);font-size:12px;font-family:var(--font-mono);padding:8px">Queue empty</div>';
      return;
    }
    queue.forEach((p, i) => {
      const chip = document.createElement('div');
      chip.className = 'proc-chip';
      chip.style.cssText = `border-color:${p.color};background:${p.color}15;color:${p.color}`;
      chip.innerHTML = `
        <div class="proc-chip-id">${p.name}</div>
        <div class="proc-chip-meta">B:${p.burstTime} P:${p.priority}</div>
        ${currentAlgo === 'mlfq' ? `<div class="proc-chip-meta">Q${p.mlfqLevel}</div>` : ''}
        <div class="proc-progress">
          <div class="proc-prog-fill" style="width:${((p.burstTime-p.remaining)/p.burstTime*100).toFixed(0)}%;background:${p.color}"></div>
        </div>`;
      chip.title = `Burst:${p.burstTime} Remaining:${p.remaining} Priority:${p.priority} Wait:${p.waitTime}`;
      el.appendChild(chip);
    });
  }

  function renderCPU(proc) {
    const el = document.getElementById('schedCPU');
    if (!el) return;
    if (!proc) {
      el.innerHTML = '<div class="cpu-idle">IDLE</div>';
      return;
    }
    const pct = ((proc.burstTime - proc.remaining) / proc.burstTime * 100).toFixed(0);
    el.innerHTML = `
      <div class="cpu-exec-box" style="border-color:${proc.color};box-shadow:0 0 24px ${proc.color}40">
        <div class="cpu-exec-id" style="color:${proc.color}">${proc.name}</div>
        <div class="cpu-exec-meta" style="color:${proc.color}99">
          ${proc.remaining}/${proc.burstTime} remaining
        </div>
        <div style="width:80px;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;margin:8px auto 0">
          <div style="width:${pct}%;height:100%;background:${proc.color};border-radius:2px;transition:width 0.3s"></div>
        </div>
      </div>`;
  }

  function updateGantt() {
    const canvas = document.getElementById('ganttCanvas');
    if (!canvas) return;
    const allCompleted = completedProcs;
    if (allCompleted.length === 0 && !cpuProcess) return;

    const W = Math.max(600, simTime * 28 + 100);
    canvas.width = W;
    const H = 140;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Build flat timeline
    const timeline = [...completedProcs.map(p => ({ name: p.name, color: p.color, start: p.startTime || 0, end: p.endTime || simTime }))];
    if (cpuProcess) timeline.push({ name: cpuProcess.name, color: cpuProcess.color, start: cpuProcess.startTime || simTime - quantumTimer, end: simTime });

    const maxT = Math.max(...timeline.map(t => t.end), simTime, 1);
    const scale = (W - 60) / maxT;
    const barH = 36;
    const barY = 40;
    const rowH = 50;

    // Time axis
    ctx.fillStyle = '#3a5070'; ctx.font = '10px JetBrains Mono'; ctx.textAlign = 'center';
    for (let t = 0; t <= maxT; t += Math.max(1, Math.floor(maxT / 10))) {
      const x = 40 + t * scale;
      ctx.fillStyle = '#1e2d40'; ctx.fillRect(x, barY - 5, 1, H - barY + 5);
      ctx.fillStyle = '#3a5070'; ctx.fillText(t, x, barY - 8);
    }

    // Bars
    timeline.forEach(seg => {
      const x = 40 + seg.start * scale;
      const w = Math.max(2, (seg.end - seg.start) * scale);
      ctx.fillStyle = seg.color + '55';
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, barY, w, barH);
      ctx.strokeRect(x, barY, w, barH);
      if (w > 20) {
        ctx.fillStyle = seg.color;
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText(seg.name, x + w/2, barY + barH/2 + 4);
      }
    });

    // Axis label
    ctx.fillStyle = '#3a5070'; ctx.font = '9px JetBrains Mono'; ctx.textAlign = 'left';
    ctx.fillText('TIME →', 40, H - 5);

    // Legend
    updateGanttLegend(completedProcs);
  }

  function updateGanttLegend(procs) {
    const el = document.getElementById('ganttLegend');
    if (!el) return;
    const seen = new Set();
    el.innerHTML = '';
    procs.forEach(p => {
      if (!seen.has(p.name)) {
        seen.add(p.name);
        el.innerHTML += `<div class="gantt-legend-item"><div class="gantt-color-swatch" style="background:${p.color}"></div>${p.name}</div>`;
      }
    });
  }

  function updateMetrics() {
    if (completedProcs.length === 0) return;
    const avgWait = (completedProcs.reduce((s,p) => s + p.waitTime, 0) / completedProcs.length).toFixed(1);
    const avgTAT  = (completedProcs.reduce((s,p) => s + p.turnaround, 0) / completedProcs.length).toFixed(1);
    const util    = cpuProcess ? 100 : Math.min(100, (completedProcs.length / Math.max(simTime/10,1) * 100)).toFixed(0);
    document.getElementById('metricAvgWait').textContent = avgWait + 'u';
    document.getElementById('metricAvgTurnaround').textContent = avgTAT + 'u';
    document.getElementById('metricThroughput').textContent = completedProcs.length;
    document.getElementById('metricCpuUtil').textContent = util + '%';
  }

  function setAlgo(algo) {
    currentAlgo = algo;
    stop();
    updateParams();
    if (algo === 'mlfq') {
      mlfqQueues = [[], [], []];
      readyQueue.forEach(p => { p.mlfqLevel = 0; mlfqQueues[0].push(p); });
    }
    renderQueue();
  }

  return { init, start, stop, resetSim, addProcess, setAlgo };
})();
