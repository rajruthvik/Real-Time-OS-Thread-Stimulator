// ═══════════════════════════════════════════
//  ThreadOS — Synchronization Simulator
// ═══════════════════════════════════════════

const Sync = (() => {
  let canvas, ctx, W, H;
  let animFrame = null;
  let currentSync = 'semaphore';
  let running = false;
  let tick = 0;
  let simState = {};

  const CODES = {
    semaphore: `<span class="kw">class</span> <span class="hl">Semaphore</span> {
  <span class="fn">constructor</span>(<span class="num">count</span>) {
    <span class="kw">this</span>.count = count;
    <span class="kw">this</span>.queue = [];
  }

  <span class="cm">// P operation — wait/acquire</span>
  <span class="fn">wait</span>() {
    <span class="kw">if</span> (<span class="kw">this</span>.count > <span class="num">0</span>) {
      <span class="kw">this</span>.count--;   <span class="cm">// decrement</span>
    } <span class="kw">else</span> {
      <span class="cm">// block thread → queue</span>
      thread.block();
      <span class="kw">this</span>.queue.push(thread);
    }
  }

  <span class="cm">// V operation — signal/release</span>
  <span class="fn">signal</span>() {
    <span class="kw">if</span> (<span class="kw">this</span>.queue.length > <span class="num">0</span>) {
      <span class="cm">// wake next thread</span>
      <span class="kw">let</span> t = <span class="kw">this</span>.queue.shift();
      t.wakeup();
    } <span class="kw">else</span> {
      <span class="kw">this</span>.count++;   <span class="cm">// increment</span>
    }
  }
}

<span class="cm">// Usage — Critical Section</span>
<span class="kw">const</span> sem = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>); <span class="cm">// binary</span>

sem.<span class="fn">wait</span>();    <span class="cm">// acquire lock</span>
<span class="hl">criticalSection</span>();
sem.<span class="fn">signal</span>(); <span class="cm">// release lock</span>`,

    monitor: `<span class="kw">class</span> <span class="hl">Monitor</span> {
  <span class="fn">constructor</span>() {
    <span class="kw">this</span>.mutex = <span class="kw">new</span> <span class="fn">Mutex</span>();
    <span class="kw">this</span>.condition = <span class="kw">new</span> <span class="fn">Condition</span>();
  }

  <span class="cm">// Only 1 thread inside at a time</span>
  <span class="fn">enter</span>() { <span class="kw">this</span>.mutex.<span class="fn">lock</span>(); }
  <span class="fn">exit</span>()  { <span class="kw">this</span>.mutex.<span class="fn">unlock</span>(); }

  <span class="cm">// Wait for condition</span>
  <span class="fn">wait</span>(cond) {
    <span class="kw">this</span>.mutex.<span class="fn">unlock</span>();  <span class="cm">// release</span>
    cond.<span class="fn">wait</span>();          <span class="cm">// sleep</span>
    <span class="kw">this</span>.mutex.<span class="fn">lock</span>();    <span class="cm">// reacquire</span>
  }

  <span class="cm">// Signal condition</span>
  <span class="fn">signal</span>(cond) { cond.<span class="fn">notify</span>(); }
}

<span class="cm">// Synchronized method example</span>
<span class="fn">synchronized</span> <span class="fn">deposit</span>(amount) {
  balance += amount;
  <span class="kw">this</span>.<span class="fn">signal</span>(notEmpty);  <span class="cm">// notify</span>
}`,

    'producer-consumer': `<span class="kw">const</span> BUFFER_SIZE = <span class="num">5</span>;
<span class="kw">let</span> buffer = [];

<span class="cm">// Semaphores</span>
<span class="kw">const</span> empty = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">BUFFER_SIZE</span>);
<span class="kw">const</span> full  = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">0</span>);
<span class="kw">const</span> mutex = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>);

<span class="cm">// Producer thread</span>
<span class="kw">function</span> <span class="fn">producer</span>() {
  <span class="kw">while</span> (<span class="kw">true</span>) {
    item = <span class="fn">produce</span>();
    empty.<span class="fn">wait</span>();   <span class="cm">// wait if full</span>
    mutex.<span class="fn">wait</span>();   <span class="cm">// lock buffer</span>
    buffer.<span class="fn">push</span>(item);
    mutex.<span class="fn">signal</span>(); <span class="cm">// unlock</span>
    full.<span class="fn">signal</span>();  <span class="cm">// notify consumer</span>
  }
}

<span class="cm">// Consumer thread</span>
<span class="kw">function</span> <span class="fn">consumer</span>() {
  <span class="kw">while</span> (<span class="kw">true</span>) {
    full.<span class="fn">wait</span>();    <span class="cm">// wait if empty</span>
    mutex.<span class="fn">wait</span>();   <span class="cm">// lock buffer</span>
    item = buffer.<span class="fn">pop</span>();
    mutex.<span class="fn">signal</span>(); <span class="cm">// unlock</span>
    empty.<span class="fn">signal</span>();<span class="cm">// notify producer</span>
    <span class="fn">consume</span>(item);
  }
}`,

    'readers-writers': `<span class="kw">let</span> readCount = <span class="num">0</span>;
<span class="kw">const</span> mutex   = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>);
<span class="kw">const</span> wrtLock = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>);

<span class="cm">// Reader thread</span>
<span class="kw">function</span> <span class="fn">reader</span>() {
  mutex.<span class="fn">wait</span>();           <span class="cm">// lock count</span>
  readCount++;
  <span class="kw">if</span> (readCount === <span class="num">1</span>)   <span class="cm">// first reader</span>
    wrtLock.<span class="fn">wait</span>();       <span class="cm">// block writers</span>
  mutex.<span class="fn">signal</span>();

  <span class="fn">readData</span>();            <span class="cm">// ← read section</span>

  mutex.<span class="fn">wait</span>();
  readCount--;
  <span class="kw">if</span> (readCount === <span class="num">0</span>)   <span class="cm">// last reader</span>
    wrtLock.<span class="fn">signal</span>();    <span class="cm">// allow writer</span>
  mutex.<span class="fn">signal</span>();
}

<span class="cm">// Writer thread</span>
<span class="kw">function</span> <span class="fn">writer</span>() {
  wrtLock.<span class="fn">wait</span>();       <span class="cm">// exclusive lock</span>
  <span class="fn">writeData</span>();          <span class="cm">// ← write section</span>
  wrtLock.<span class="fn">signal</span>();
}`,

    dining: `<span class="kw">const</span> N = <span class="num">5</span>; <span class="cm">// philosophers</span>
<span class="kw">const</span> forks = Array(<span class="num">N</span>).fill(<span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>));

<span class="cm">// ⚠ DEADLOCK-PRONE VERSION</span>
<span class="kw">function</span> <span class="fn">philosopher_deadlock</span>(i) {
  <span class="kw">while</span> (<span class="kw">true</span>) {
    <span class="fn">think</span>();
    forks[i].<span class="fn">wait</span>();          <span class="cm">// pick left</span>
    forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();   <span class="cm">// pick right</span>
    <span class="cm">// ← ALL hold left, wait right → DEADLOCK</span>
    <span class="fn">eat</span>();
    forks[i].<span class="fn">signal</span>();
    forks[(i+<span class="num">1</span>)%N].<span class="fn">signal</span>();
  }
}

<span class="cm">// ✓ DEADLOCK-FREE (odd picks right first)</span>
<span class="kw">function</span> <span class="fn">philosopher_safe</span>(i) {
  <span class="kw">while</span>(<span class="kw">true</span>) {
    <span class="fn">think</span>();
    <span class="kw">if</span> (i % <span class="num">2</span> === <span class="num">0</span>) {        <span class="cm">// even</span>
      forks[i].<span class="fn">wait</span>();
      forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();
    } <span class="kw">else</span> {                    <span class="cm">// odd</span>
      forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();
      forks[i].<span class="fn">wait</span>();
    }
    <span class="fn">eat</span>();
    forks[i].<span class="fn">signal</span>();
    forks[(i+<span class="num">1</span>)%N].<span class="fn">signal</span>();
  }
}`
  };

  function init() {
    canvas = document.getElementById('syncCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    setSync('semaphore');
  }

  function resize() {
    if (!canvas) return;
    W = canvas.width  = canvas.offsetWidth || 400;
    H = canvas.height = canvas.offsetHeight || 300;
  }

  function setSync(type) {
    currentSync = type;
    stop();
    tick = 0;
    initSimState();
    updateCode();
    buildControls();
    updateHeader();
    draw();
  }

  function initSimState() {
    if (currentSync === 'semaphore') {
      simState = { count: 1, maxCount: 3, queue: [], threads: Array.from({length:5}, (_,i) => ({ id:i, state:'thinking', timer:Math.random()*60, label:`T${i+1}` })), inCS: null };
    } else if (currentSync === 'monitor') {
      simState = { locked: false, owner: null, queue: [], threads: Array.from({length:4}, (_,i) => ({ id:i, state:'outside', timer:Math.random()*40+10, label:`T${i+1}` })) };
    } else if (currentSync === 'producer-consumer') {
      simState = { buffer: [], bufSize: 5, producers: Array.from({length:2},(_,i)=>({id:i,state:'producing',timer:30+i*20,label:`P${i+1}`})), consumers: Array.from({length:2},(_,i)=>({id:i,state:'consuming',timer:40+i*25,label:`C${i+1}`})), prodBlocked: [], consBlocked: [] };
    } else if (currentSync === 'readers-writers') {
      simState = { readers: Array.from({length:4},(_,i)=>({id:i,state:'idle',label:`R${i+1}`,timer:Math.random()*50})), writers: Array.from({length:2},(_,i)=>({id:i,state:'idle',label:`W${i+1}`,timer:Math.random()*80+40})), activeReaders: 0, writerActive: false, writeQueue: [] };
    } else if (currentSync === 'dining') {
      simState = { philosophers: Array.from({length:5},(_,i)=>({id:i,state:'thinking',timer:Math.random()*60+10,label:`P${i}`})), forks: Array(5).fill('free'), deadlock: false, deadlockMode: false };
    }
  }

  function updateCode() {
    const pre = document.getElementById('syncCodePre');
    if (pre) pre.innerHTML = CODES[currentSync] || '';
  }

  function updateHeader() {
    const el = document.getElementById('syncArenaHeader');
    if (!el) return;
    const titles = { semaphore:'Semaphore — Counting & Binary', monitor:'Monitor — Mutex + Condition Variables', 'producer-consumer':'Producer-Consumer — Bounded Buffer', 'readers-writers':'Readers-Writers Problem', dining:'Dining Philosophers — Deadlock Detection' };
    el.textContent = titles[currentSync] || '';
  }

  function buildControls() {
    const row = document.getElementById('syncControlsRow');
    if (!row) return;
    row.innerHTML = '';

    const makeBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.className = `btn ${cls}`; b.textContent = label;
      b.addEventListener('click', fn); row.appendChild(b);
    };

    makeBtn('▶ Run', 'btn-primary', start);
    makeBtn('■ Stop', '', stop);
    makeBtn('↺ Reset', '', () => { stop(); initSimState(); draw(); });

    if (currentSync === 'semaphore') {
      const lbl = document.createElement('label'); lbl.className = 'ctrl-label'; lbl.textContent = 'Count';
      const sl = document.createElement('input'); sl.type='range'; sl.min=1; sl.max=5; sl.value=1; sl.className='slider';
      const val = document.createElement('span'); val.className='slider-val'; val.textContent='1';
      sl.addEventListener('input', () => { simState.count = simState.maxCount = +sl.value; val.textContent = sl.value; });
      row.appendChild(lbl); row.appendChild(sl); row.appendChild(val);
    }
    if (currentSync === 'dining') {
      makeBtn('⚠ Trigger Deadlock', 'btn-danger', () => { simState.deadlockMode = !simState.deadlockMode; });
    }
  }

  function syncLog(msg, color = '#6a8aaa') {
    const el = document.getElementById('syncEventLog');
    if (!el) return;
    const div = document.createElement('div');
    div.style.cssText = `color:${color};padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.04)`;
    div.textContent = `[${tick}] ${msg}`;
    el.prepend(div);
    if (el.children.length > 50) el.removeChild(el.lastChild);
  }

  function start() { if (!running) { running = true; animate(); } }
  function stop()  { running = false; if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; } }

  function animate() {
    if (!running) return;
    tick++;
    stepSimulation();
    draw();
    animFrame = requestAnimationFrame(animate);
  }

  function stepSimulation() {
    if (currentSync === 'semaphore') stepSemaphore();
    else if (currentSync === 'monitor') stepMonitor();
    else if (currentSync === 'producer-consumer') stepProducerConsumer();
    else if (currentSync === 'readers-writers') stepReadersWriters();
    else if (currentSync === 'dining') stepDining();
  }

  function stepSemaphore() {
    const s = simState;
    s.threads.forEach(t => {
      t.timer--;
      if (t.timer <= 0) {
        if (t.state === 'thinking') {
          // Try to acquire
          if (s.count > 0) {
            s.count--;
            t.state = 'critical';
            t.timer = 30 + Math.random()*30;
            syncLog(`${t.label} acquired semaphore (count→${s.count})`, '#00f5d4');
          } else {
            t.state = 'waiting';
            s.queue.push(t);
            syncLog(`${t.label} blocked (queue: ${s.queue.length})`, '#fb5607');
          }
        } else if (t.state === 'critical') {
          // Release
          if (s.queue.length > 0) {
            const next = s.queue.shift();
            next.state = 'critical'; next.timer = 30 + Math.random()*30;
            syncLog(`${t.label} released → ${next.label} unblocked`, '#9b5de5');
          } else {
            s.count = Math.min(s.count + 1, s.maxCount);
            syncLog(`${t.label} released (count→${s.count})`, '#fee440');
          }
          t.state = 'thinking'; t.timer = 40 + Math.random()*50;
        }
      }
    });
  }

  function stepMonitor() {
    const s = simState;
    s.threads.forEach(t => {
      t.timer--;
      if (t.timer <= 0) {
        if (t.state === 'outside') {
          if (!s.locked) {
            s.locked = true; s.owner = t;
            t.state = 'inside'; t.timer = 20 + Math.random()*30;
            syncLog(`${t.label} entered monitor`, '#00f5d4');
          } else {
            t.state = 'queueing'; s.queue.push(t);
            syncLog(`${t.label} waiting for monitor`, '#f15bb5');
          }
        } else if (t.state === 'inside') {
          // Leave monitor
          if (s.queue.length > 0) {
            const next = s.queue.shift();
            s.owner = next; next.state = 'inside'; next.timer = 20 + Math.random()*30;
            syncLog(`${t.label} left → ${next.label} entered`, '#9b5de5');
          } else {
            s.locked = false; s.owner = null;
            syncLog(`${t.label} left monitor (unlocked)`, '#fee440');
          }
          t.state = 'outside'; t.timer = 30 + Math.random()*40;
        }
      }
    });
  }

  function stepProducerConsumer() {
    const s = simState;
    s.producers.forEach(p => {
      p.timer--;
      if (p.timer <= 0) {
        if (s.buffer.length < s.bufSize) {
          const item = { id: Math.floor(Math.random()*99), color: '#9b5de5' };
          s.buffer.push(item);
          p.timer = 30 + Math.random()*40;
          syncLog(`${p.label} produced item (buffer: ${s.buffer.length}/${s.bufSize})`, '#9b5de5');
        } else {
          syncLog(`${p.label} blocked — buffer full!`, '#fb5607');
          p.timer = 15;
        }
      }
    });
    s.consumers.forEach(c => {
      c.timer--;
      if (c.timer <= 0) {
        if (s.buffer.length > 0) {
          s.buffer.shift();
          c.timer = 40 + Math.random()*50;
          syncLog(`${c.label} consumed item (buffer: ${s.buffer.length}/${s.bufSize})`, '#00f5d4');
        } else {
          syncLog(`${c.label} blocked — buffer empty!`, '#fb5607');
          c.timer = 15;
        }
      }
    });
  }

  function stepReadersWriters() {
    const s = simState;
    s.readers.forEach(r => {
      r.timer--;
      if (r.timer <= 0) {
        if (r.state === 'idle') {
          if (!s.writerActive) {
            s.activeReaders++;
            r.state = 'reading'; r.timer = 30 + Math.random()*40;
            syncLog(`${r.label} started reading (${s.activeReaders} readers)`, '#00f5d4');
          } else {
            syncLog(`${r.label} waiting for writer`, '#fee440');
            r.timer = 15;
          }
        } else if (r.state === 'reading') {
          s.activeReaders--;
          r.state = 'idle'; r.timer = 20 + Math.random()*60;
          syncLog(`${r.label} done reading`, '#6a8aaa');
        }
      }
    });
    s.writers.forEach(w => {
      w.timer--;
      if (w.timer <= 0) {
        if (w.state === 'idle') {
          if (!s.writerActive && s.activeReaders === 0) {
            s.writerActive = true; w.state = 'writing'; w.timer = 40 + Math.random()*30;
            syncLog(`${w.label} started writing (EXCLUSIVE)`, '#f15bb5');
          } else {
            syncLog(`${w.label} waiting (readers:${s.activeReaders}, writer:${s.writerActive})`, '#fb5607');
            w.timer = 15;
          }
        } else if (w.state === 'writing') {
          s.writerActive = false; w.state = 'idle'; w.timer = 50 + Math.random()*80;
          syncLog(`${w.label} done writing`, '#6a8aaa');
        }
      }
    });
  }

  function stepDining() {
    const s = simState;
    s.philosophers.forEach((p, i) => {
      p.timer--;
      if (p.timer <= 0) {
        const left = i, right = (i + 1) % 5;
        if (p.state === 'thinking') {
          p.state = 'hungry'; p.timer = 5;
          syncLog(`P${i} is hungry`, '#fee440');
        } else if (p.state === 'hungry') {
          if (s.deadlockMode) {
            // Pick left fork only → deadlock setup
            if (s.forks[left] === 'free') {
              s.forks[left] = i; p.state = 'has-left'; p.timer = 10;
              syncLog(`P${i} picked LEFT fork ${left}`, '#fb5607');
            }
          } else {
            // Safe: even picks left-then-right, odd picks right-then-left
            const first = i % 2 === 0 ? left : right;
            const second = i % 2 === 0 ? right : left;
            if (s.forks[first] === 'free' && s.forks[second] === 'free') {
              s.forks[first] = i; s.forks[second] = i;
              p.state = 'eating'; p.timer = 30 + Math.random()*30;
              syncLog(`P${i} eating`, '#2ed573');
            }
          }
        } else if (p.state === 'has-left') {
          // In deadlock mode: try right — if all have-left → DEADLOCK
          if (s.forks[right] === 'free') {
            s.forks[right] = i; p.state = 'eating'; p.timer = 30;
            syncLog(`P${i} eating (got both forks)`, '#2ed573');
          } else {
            const allHungry = s.philosophers.every(ph => ph.state === 'hungry' || ph.state === 'has-left' || ph.state === 'waiting');
            if (allHungry && s.deadlockMode) {
              s.deadlock = true;
              p.state = 'waiting';
              syncLog('⚠ DEADLOCK DETECTED — all philosophers waiting!', '#ff4757');
            }
          }
        } else if (p.state === 'eating') {
          s.forks[left] = 'free'; s.forks[right] = 'free';
          p.state = 'thinking'; p.timer = 40 + Math.random()*50;
          s.deadlock = false;
          syncLog(`P${i} done eating, thinking`, '#6a8aaa');
        }
      }
    });
  }

  // ── DRAW ──────────────────────────────────────────────────
  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    // Background grid
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 50) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
    for (let y = 0; y < H; y += 50) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

    if (currentSync === 'semaphore') drawSemaphore();
    else if (currentSync === 'monitor') drawMonitor();
    else if (currentSync === 'producer-consumer') drawProducerConsumer();
    else if (currentSync === 'readers-writers') drawReadersWriters();
    else if (currentSync === 'dining') drawDining();
  }

  function drawSemaphore() {
    const s = simState;
    // Counter display
    const cx = W/2, cy = H*0.3;
    const pct = s.count / Math.max(s.maxCount, 1);
    ctx.save();
    ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 20;
    drawRing(ctx, cx, cy, 50, pct, '#00f5d4', '#1e2d40');
    ctx.restore();
    ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 22px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.count, cx, cy);
    ctx.font = '10px JetBrains Mono'; ctx.fillStyle = '#6a8aaa';
    ctx.fillText('SEMAPHORE', cx, cy + 22);

    // Threads
    const threadPositions = [
      [W*0.12,H*0.2],[W*0.12,H*0.5],[W*0.12,H*0.8],
      [W*0.88,H*0.25],[W*0.88,H*0.6],
    ];
    s.threads.forEach((t, i) => {
      const [tx, ty] = threadPositions[i];
      const colors = { thinking:'#6a8aaa', waiting:'#fb5607', critical:'#00f5d4' };
      const c = colors[t.state] || '#6a8aaa';
      ctx.save();
      if (t.state === 'critical') { ctx.shadowColor = c; ctx.shadowBlur = 14; }
      ctx.fillStyle = c + '25'; ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tx, ty, 22, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.font = 'bold 10px JetBrains Mono';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx, ty);
      ctx.font = '8px JetBrains Mono'; ctx.fillStyle = '#6a8aaa';
      ctx.fillText(t.state.toUpperCase(), tx, ty + 30);
      ctx.restore();
      if (t.state === 'critical') {
        ctx.strokeStyle = '#00f5d460'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx + (tx < cx ? 22 : -22), ty);
        ctx.lineTo(cx - (tx < cx ? 50 : -50), cy);
        ctx.stroke();
      }
    });
    // Queue
    if (s.queue.length > 0) {
      ctx.fillStyle = '#fb5607'; ctx.font = 'bold 10px JetBrains Mono';
      ctx.textAlign = 'center';
      ctx.fillText(`QUEUE: [${s.queue.map(t=>t.label).join(', ')}]`, cx, H*0.75);
    }
  }

  function drawMonitor() {
    const s = simState;
    // Monitor box
    const mw = W*0.5, mh = H*0.5, mx = (W-mw)/2, my = (H-mh)/2;
    ctx.fillStyle = s.locked ? 'rgba(0,245,212,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.strokeStyle = s.locked ? '#00f5d4' : '#1e2d40';
    ctx.lineWidth = s.locked ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6a8aaa'; ctx.font = '10px JetBrains Mono';
    ctx.textAlign = 'center';
    ctx.fillText('MONITOR', W/2, my + 16);
    if (s.owner) {
      ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 13px JetBrains Mono';
      ctx.fillText(s.owner.label + ' (OWNER)', W/2, H/2);
    } else {
      ctx.fillStyle = '#3a5070'; ctx.font = '12px JetBrains Mono';
      ctx.fillText('UNLOCKED', W/2, H/2);
    }

    // Threads around monitor
    const positions = [[W*0.1,H*0.2],[W*0.1,H*0.55],[W*0.9,H*0.2],[W*0.9,H*0.55]];
    s.threads.forEach((t, i) => {
      const [tx, ty] = positions[i];
      const c = t.state === 'inside' ? '#00f5d4' : t.state === 'queueing' ? '#f15bb5' : '#6a8aaa';
      ctx.fillStyle = c + '30'; ctx.strokeStyle = c; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(tx, ty, 20, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.font = 'bold 10px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx, ty);
      ctx.font = '8px JetBrains Mono'; ctx.fillStyle = '#6a8aaa'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(t.state, tx, ty + 30);
    });

    // Queue indicator
    if (s.queue.length > 0) {
      ctx.fillStyle = '#f15bb5'; ctx.font = 'bold 9px JetBrains Mono'; ctx.textAlign = 'center';
      ctx.fillText(`WAITING: ${s.queue.map(t=>t.label).join(' → ')}`, W/2, my + mh + 20);
    }
  }

  function drawProducerConsumer() {
    const s = simState;
    // Buffer slots
    const slotW = (W*0.5) / s.bufSize;
    const bufY = H/2 - 20, bufX = W*0.25;

    ctx.fillStyle = '#6a8aaa'; ctx.font = 'bold 10px JetBrains Mono'; ctx.textAlign = 'center';
    ctx.fillText(`BOUNDED BUFFER (${s.buffer.length}/${s.bufSize})`, W/2, bufY - 20);

    for (let i = 0; i < s.bufSize; i++) {
      const x = bufX + i * slotW;
      const filled = i < s.buffer.length;
      ctx.fillStyle = filled ? 'rgba(155,93,229,0.3)' : 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = filled ? '#9b5de5' : '#1e2d40';
      ctx.lineWidth = filled ? 2 : 1;
      ctx.fillRect(x+2, bufY, slotW-4, 40);
      ctx.strokeRect(x+2, bufY, slotW-4, 40);
      if (filled) {
        ctx.fillStyle = '#9b5de5'; ctx.font = 'bold 11px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.buffer[i].id, x + slotW/2, bufY + 20);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Producers
    s.producers.forEach((p, i) => {
      const tx = W*0.1, ty = H*0.2 + i * 80;
      const blocked = s.buffer.length >= s.bufSize;
      const c = blocked ? '#fb5607' : '#9b5de5';
      drawSyncThread(tx, ty, p.label, c, blocked ? 'BLOCKED' : 'PRODUCING', i * 0.3);
      if (!blocked) {
        drawAnimArrow(tx + 24, ty, bufX, bufY + 20, '#9b5de520', '#9b5de5');
      }
    });

    // Consumers
    s.consumers.forEach((c2, i) => {
      const tx = W*0.9, ty = H*0.2 + i * 80;
      const blocked = s.buffer.length === 0;
      const c = blocked ? '#fb5607' : '#00f5d4';
      drawSyncThread(tx, ty, c2.label, c, blocked ? 'BLOCKED' : 'CONSUMING', i * 0.4);
      if (!blocked) {
        drawAnimArrow(bufX + s.bufSize * slotW, bufY + 20, tx - 24, ty, '#00f5d420', '#00f5d4');
      }
    });
  }

  function drawReadersWriters() {
    const s = simState;
    // Shared resource
    const rx = W/2, ry = H/2;
    ctx.save();
    if (s.writerActive) { ctx.shadowColor = '#f15bb5'; ctx.shadowBlur = 24; }
    else if (s.activeReaders > 0) { ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 16; }
    const c = s.writerActive ? '#f15bb5' : s.activeReaders > 0 ? '#00f5d4' : '#1e2d40';
    ctx.fillStyle = c + '20'; ctx.strokeStyle = c; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(rx-55, ry-35, 110, 70, 12); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = s.writerActive ? '#f15bb5' : s.activeReaders > 0 ? '#00f5d4' : '#6a8aaa';
    ctx.font = 'bold 12px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SHARED DATA', rx, ry - 8);
    ctx.font = '10px JetBrains Mono';
    ctx.fillText(s.writerActive ? 'WRITING' : `READERS: ${s.activeReaders}`, rx, ry + 12);

    // Readers
    s.readers.forEach((r, i) => {
      const ty = H*0.15 + i * (H*0.7/s.readers.length);
      const c = r.state === 'reading' ? '#00f5d4' : '#6a8aaa';
      drawSyncThread(W*0.12, ty, r.label, c, r.state.toUpperCase(), i*0.25);
      if (r.state === 'reading') drawAnimArrow(W*0.12+24, ty, rx-55, ry, '#00f5d420', '#00f5d4');
    });

    // Writers
    s.writers.forEach((w, i) => {
      const ty = H*0.3 + i * (H*0.4);
      const c = w.state === 'writing' ? '#f15bb5' : '#6a8aaa';
      drawSyncThread(W*0.88, ty, w.label, c, w.state.toUpperCase(), i*0.35);
      if (w.state === 'writing') drawAnimArrow(W*0.88-24, ty, rx+55, ry, '#f15bb520', '#f15bb5');
    });
  }

  function drawDining() {
    const s = simState;
    const cx = W/2, cy = H/2, tableR = Math.min(W,H)*0.22, philR = Math.min(W,H)*0.35;

    // Table
    ctx.fillStyle = s.deadlock ? 'rgba(255,71,87,0.1)' : 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = s.deadlock ? '#ff4757' : '#1e2d40';
    ctx.lineWidth = s.deadlock ? 2 : 1;
    ctx.beginPath(); ctx.arc(cx, cy, tableR, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = s.deadlock ? '#ff4757' : '#6a8aaa';
    ctx.font = 'bold 11px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.deadlock ? '⚠ DEADLOCK' : 'TABLE', cx, cy);

    // Forks
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI/2;
      const forkAngle = angle + Math.PI/5;
      const fx = cx + Math.cos(forkAngle) * (tableR * 0.7);
      const fy = cy + Math.sin(forkAngle) * (tableR * 0.7);
      const held = s.forks[i] !== 'free';
      ctx.fillStyle = held ? '#fb5607' : '#2ed573';
      ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '8px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(i, fx, fy);
    }

    // Philosophers
    for (let i = 0; i < 5; i++) {
      const p = s.philosophers[i];
      const angle = (i / 5) * Math.PI * 2 - Math.PI/2;
      const px = cx + Math.cos(angle) * philR;
      const py = cy + Math.sin(angle) * philR;
      const colors = { thinking:'#9b5de5', hungry:'#fee440', eating:'#2ed573', 'has-left':'#fb5607', waiting:'#ff4757' };
      const c = colors[p.state] || '#6a8aaa';
      ctx.save();
      if (p.state === 'eating') { ctx.shadowColor = c; ctx.shadowBlur = 16; }
      if (p.state === 'waiting') { ctx.shadowColor = '#ff4757'; ctx.shadowBlur = 20; }
      ctx.fillStyle = c + '30'; ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 24, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = c; ctx.font = 'bold 10px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`P${i}`, px, py - 4);
      ctx.font = '8px JetBrains Mono'; ctx.fillStyle = c;
      ctx.fillText(p.state.toUpperCase(), px, py + 8);
    }
  }

  function drawSyncThread(x, y, label, color, state, phase) {
    const pulse = Math.sin(tick * 0.05 + phase) * 0.5 + 0.5;
    ctx.save();
    if (state !== 'IDLE') { ctx.shadowColor = color; ctx.shadowBlur = 10 + pulse * 8; }
    ctx.fillStyle = color + '30'; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.font = 'bold 10px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 4);
    ctx.font = '7px JetBrains Mono'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(state, x, y + 30);
    ctx.restore();
  }

  function drawAnimArrow(x1, y1, x2, y2, fillColor, strokeColor) {
    ctx.save();
    ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.5;
    ctx.setLineDash([5,4]); ctx.lineDashOffset = -(tick * 2 % 20);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  function drawRing(ctx, x, y, r, pct, color, bg) {
    const start = -Math.PI/2;
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.strokeStyle = bg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, start, start + pct * Math.PI * 2); ctx.stroke();
  }

  return { init, setSync, start, stop };
})();
