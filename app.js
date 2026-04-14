// ═══════════════════════════════════════════
//  ThreadOS — Learn Content & App Wiring
// ═══════════════════════════════════════════

const LEARN_CONTENT = {
  threads: `<div class="learn-article">
    <h1>What are <span>Threads</span>?</h1>
    <p class="subtitle">The fundamental unit of CPU utilization in modern operating systems</p>
    <p>A <strong>thread</strong> (or lightweight process) is the smallest sequence of programmed instructions that can be managed independently by a scheduler. Unlike processes, threads within the same process share memory space, file handles, and other resources.</p>
    <div class="learn-callout">💡 Think of a process as a factory building, and threads as individual workers inside. They share the same workspace (memory) but each works independently.</div>
    <h2>Thread vs Process</h2>
    <table class="learn-table">
      <tr><th>Property</th><th>Process</th><th>Thread</th></tr>
      <tr><td>Memory</td><td>Separate address space</td><td>Shared with parent process</td></tr>
      <tr><td>Communication</td><td>IPC (pipes, sockets, etc.)</td><td>Direct memory read/write</td></tr>
      <tr><td>Creation Cost</td><td>High (full memory copy)</td><td>Low (lightweight)</td></tr>
      <tr><td>Context Switch</td><td>Expensive</td><td>Fast</td></tr>
      <tr><td>Crash Impact</td><td>Isolated</td><td>Crashes whole process</td></tr>
    </table>
    <h2>Thread States</h2>
    <p>Every thread transitions through well-defined states during its lifecycle:</p>
    <pre>NEW → READY → RUNNING → TERMINATED
              ↑        ↓
           WAITING ← I/O blocked
           BLOCKED ← sync wait</pre>
    <h2>Benefits of Multithreading</h2>
    <p><strong>Responsiveness:</strong> A multithreaded interactive application continues running even if part is blocked. A web browser can render while downloading.</p>
    <p><strong>Resource Sharing:</strong> Threads share process memory and resources by default, making communication easy and cheap.</p>
    <p><strong>Economy:</strong> Creating threads is 30× cheaper than creating processes (Solaris benchmark). Context switching threads is 5× faster.</p>
    <p><strong>Scalability:</strong> On a multiprocessor system, threads can run truly in parallel, one per core.</p>
    <div class="learn-warn">⚠ Multithreading introduces challenges: <strong>race conditions</strong>, <strong>deadlocks</strong>, and complex debugging. Synchronization mechanisms are essential.</div>
  </div>`,

  models: `<div class="learn-article">
    <h1>Threading <span>Models</span></h1>
    <p class="subtitle">How user-level threads map to kernel-level threads</p>
    <p>The relationship between user threads (managed by thread library) and kernel threads (managed by OS) defines the threading model.</p>
    <h2>Many-to-One (M:1)</h2>
    <p>All user threads map to a single kernel thread. The thread library runs entirely in user space.</p>
    <pre>User Threads:  T1  T2  T3  T4
                 ↘  ↓  ↙  ↗
Kernel Thread:      KT1
                     ↓
CPU:                CPU</pre>
    <p><strong>Examples:</strong> Green threads (Ruby pre-1.9), GNU Portable Threads<br/>
    <strong>Problem:</strong> If any thread makes a blocking system call, <em>all</em> threads block. Cannot exploit multiprocessor hardware.</p>
    <h2>One-to-One (1:1)</h2>
    <p>Each user thread maps to exactly one kernel thread. Creating a user thread also creates a kernel thread.</p>
    <pre>User:    T1    T2    T3    T4
          ↓     ↓     ↓     ↓
Kernel:  KT1  KT2  KT3  KT4
          ↓     ↓     ↓     ↓
CPUs:    C0    C1    C2    C3</pre>
    <p><strong>Examples:</strong> Linux (POSIX pthreads), Windows threads<br/>
    <strong>Problem:</strong> Creating many user threads requires many kernel threads — overhead limits scalability.</p>
    <h2>Many-to-Many (M:M)</h2>
    <p>Many user threads are multiplexed to a smaller or equal number of kernel threads. The OS can create a sufficient number of kernel threads.</p>
    <pre>User:   T1 T2 T3 T4 T5 T6
          ↘↓↗  ↘↓↗
Kernel:   KT1  KT2  KT3
            ↓    ↓    ↓
CPUs:      C0   C1   C2</pre>
    <p><strong>Examples:</strong> Solaris (prior to v9), Windows with fiber package, Go's goroutines (M:N)<br/>
    <strong>Why it's best:</strong> True parallelism + limits kernel thread overhead. Most flexible model.</p>
    <table class="learn-table">
      <tr><th>Model</th><th>Parallelism</th><th>Overhead</th><th>Blocking</th></tr>
      <tr><td>Many-to-One</td><td>None</td><td>Very Low</td><td>Blocks all</td></tr>
      <tr><td>One-to-One</td><td>Full</td><td>High</td><td>Isolated</td></tr>
      <tr><td>Many-to-Many</td><td>Limited</td><td>Medium</td><td>Isolated</td></tr>
    </table>
  </div>`,

  semaphore: `<div class="learn-article">
    <h1><span>Semaphores</span></h1>
    <p class="subtitle">Dijkstra's elegant solution to the critical section problem</p>
    <p>A semaphore is an integer variable that is accessed only through two atomic operations: <code>wait()</code> (P operation) and <code>signal()</code> (V operation). Invented by Edsger Dijkstra in 1965.</p>
    <h2>Types</h2>
    <p><strong>Binary Semaphore (Mutex):</strong> Value restricted to 0 or 1. Used for mutual exclusion — only one thread in the critical section at a time.</p>
    <p><strong>Counting Semaphore:</strong> Value can range over an unrestricted domain. Controls access to a resource with multiple instances (e.g., 3 printers).</p>
    <h2>Operations</h2>
    <pre>wait(S):          signal(S):
  if S > 0:          if queue not empty:
    S--                wake next thread
  else:              else:
    block()            S++</pre>
    <div class="learn-callout">🔑 Both operations must be <strong>atomic</strong> — the OS must guarantee no context switch occurs in the middle of wait() or signal().</div>
    <h2>Critical Section Pattern</h2>
    <pre>Semaphore mutex = new Semaphore(1);

Thread A:              Thread B:
  mutex.wait();          mutex.wait();   ← blocks if A holds
  // critical section   // critical section
  mutex.signal();        mutex.signal();</pre>
    <h2>Producer-Consumer with Semaphore</h2>
    <pre>Semaphore empty = new Semaphore(N);  // N buffer slots
Semaphore full  = new Semaphore(0);  // 0 items initially
Semaphore mutex = new Semaphore(1);  // buffer lock

Producer:              Consumer:
  empty.wait();          full.wait();
  mutex.wait();          mutex.wait();
  add_to_buffer();       remove_from_buffer();
  mutex.signal();        mutex.signal();
  full.signal();         empty.signal();</pre>
    <div class="learn-warn">⚠ Incorrect semaphore usage can cause <strong>deadlock</strong> (both threads waiting) or <strong>starvation</strong> (a thread never gets the semaphore). Order of wait() calls matters!</div>
  </div>`,

  monitor: `<div class="learn-article">
    <h1><span>Monitors</span></h1>
    <p class="subtitle">High-level synchronization construct — safer than semaphores</p>
    <p>A monitor is a synchronization construct that combines mutual exclusion with the ability to wait for a condition to become true. Only one thread can be active inside a monitor at any time.</p>
    <h2>Components</h2>
    <p><strong>Mutex Lock:</strong> Automatically acquired when entering a monitor method. Released on exit. Guarantees at most one thread inside.</p>
    <p><strong>Condition Variables:</strong> Allows threads inside the monitor to wait for specific conditions. Operations: <code>wait()</code>, <code>signal()</code>, <code>broadcast()</code>.</p>
    <pre>monitor BoundedBuffer {
  item[] buffer; int count = 0;
  condition notFull, notEmpty;

  procedure produce(item) {
    if (count == N) notFull.wait();   // release lock + sleep
    buffer[count++] = item;
    notEmpty.signal();                // wake a consumer
  }

  procedure consume() {
    if (count == 0) notEmpty.wait();  // release lock + sleep
    item = buffer[--count];
    notFull.signal();                 // wake a producer
    return item;
  }
}</pre>
    <div class="learn-callout">✓ Monitors are safer than semaphores because the locking is <strong>automatic and implicit</strong>. Java's <code>synchronized</code> keyword implements monitor semantics.</div>
    <h2>Hoare vs Mesa Monitors</h2>
    <table class="learn-table">
      <tr><th>Type</th><th>After signal()</th><th>Used By</th></tr>
      <tr><td>Hoare</td><td>Signaler suspends, signaled runs immediately</td><td>Theoretical models</td></tr>
      <tr><td>Mesa</td><td>Signaled enters ready queue, signaler continues</td><td>Java, Pthreads, most real systems</td></tr>
    </table>
    <p>In Mesa monitors (most common), always use <code>while</code> not <code>if</code> for condition checks, because the condition may change before the woken thread runs.</p>
  </div>`,

  deadlock: `<div class="learn-article">
    <h1><span>Deadlock</span></h1>
    <p class="subtitle">When threads wait forever — the most feared concurrency bug</p>
    <p>A deadlock occurs when a set of threads are each waiting for a resource held by another thread in the set. No thread can proceed — the system is frozen.</p>
    <h2>The Four Coffman Conditions</h2>
    <p>ALL four must hold simultaneously for deadlock to occur:</p>
    <pre>1. Mutual Exclusion   — resource held exclusively (not shareable)
2. Hold and Wait      — thread holds ≥1 resource while waiting for more  
3. No Preemption      — resources released only voluntarily
4. Circular Wait      — T1→R1→T2→R2→T1 (cycle in wait-for graph)</pre>
    <div class="learn-warn">⚠ The Dining Philosophers problem (5 philosophers, 5 forks) elegantly demonstrates deadlock: if everyone picks up the left fork simultaneously, nobody can pick up the right fork!</div>
    <h2>Prevention Strategies</h2>
    <p><strong>Break Mutual Exclusion:</strong> Make resources shareable where possible (e.g., read-only files).</p>
    <p><strong>Break Hold-and-Wait:</strong> Request all resources at once before starting, or release all before requesting new ones.</p>
    <p><strong>Allow Preemption:</strong> If a thread can't get all resources, preempt and restart.</p>
    <p><strong>Break Circular Wait:</strong> Impose ordering on resources. Always acquire R1 before R2. In Dining Philosophers: odd philosophers pick right fork first!</p>
    <h2>Detection & Recovery</h2>
    <pre>// Wait-for graph cycle detection
function detectDeadlock(waitForGraph):
  return hasCycle(waitForGraph)

// Recovery options:
// 1. Kill one thread in the cycle
// 2. Preempt a resource
// 3. Rollback to checkpoint</pre>
    <div class="learn-callout">🔍 The Banker's Algorithm (Dijkstra) is a classic deadlock avoidance algorithm. It checks if granting a resource request keeps the system in a "safe state."</div>
  </div>`,

  scheduling: `<div class="learn-article">
    <h1>CPU <span>Scheduling</span></h1>
    <p class="subtitle">How the OS decides which thread runs next</p>
    <p>The CPU scheduler selects a ready thread and allocates the processor to it. The goal is to maximize CPU utilization, throughput, and fairness while minimizing wait time and response time.</p>
    <h2>Algorithms</h2>
    <p><strong>FCFS — First Come First Served:</strong> Simplest algorithm. Non-preemptive. Long jobs can cause "convoy effect" — short jobs wait behind long ones.</p>
    <p><strong>SJF — Shortest Job First:</strong> Optimal average wait time. Requires knowing burst time in advance. Can cause starvation for long processes.</p>
    <p><strong>Round Robin (RR):</strong> Preemptive. Each thread gets a time quantum (e.g., 10ms), then goes to back of queue. Quantum size is critical: too small → too many context switches, too large → degrades to FCFS.</p>
    <p><strong>Priority Scheduling:</strong> Each thread has a priority. Scheduler picks highest priority. Problem: starvation. Solution: aging (increase priority over time).</p>
    <p><strong>MLFQ — Multilevel Feedback Queue:</strong> Multiple queues with different priorities. New jobs start in highest-priority queue. If they use their quantum, demoted to lower priority. Best practical algorithm — approximates SJF without knowing burst times.</p>
    <table class="learn-table">
      <tr><th>Algorithm</th><th>Preemptive</th><th>Starvation</th><th>Overhead</th><th>Best For</th></tr>
      <tr><td>FCFS</td><td>No</td><td>No</td><td>Very Low</td><td>Batch systems</td></tr>
      <tr><td>SJF</td><td>Optional</td><td>Yes</td><td>Low</td><td>Batch, known bursts</td></tr>
      <tr><td>Round Robin</td><td>Yes</td><td>No</td><td>Medium</td><td>Interactive</td></tr>
      <tr><td>Priority</td><td>Optional</td><td>Yes</td><td>Low</td><td>Real-time</td></tr>
      <tr><td>MLFQ</td><td>Yes</td><td>With aging</td><td>High</td><td>General purpose OS</td></tr>
    </table>
    <div class="learn-callout">📊 Linux uses the Completely Fair Scheduler (CFS) — a sophisticated variant that gives each thread a fair share of CPU time using a red-black tree ordered by virtual runtime.</div>
    <h2>Metrics</h2>
    <pre>CPU Utilization  = busy_time / total_time × 100%
Throughput       = processes_completed / time
Turnaround Time  = completion_time - arrival_time
Waiting Time     = turnaround - burst_time
Response Time    = first_run - arrival_time</pre>
  </div>`
};

// ═══════════════════════════════════════════
//  MAIN APP INIT
// ═══════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {

  // ── BACKGROUND ─────────────────────────
  initBgCanvas();

  // ── TABS ───────────────────────────────
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const tab = document.getElementById(`tab-${btn.dataset.tab}`);
      if (tab) tab.classList.add('active');
      // Resize canvases on tab switch
      setTimeout(() => {
        if (btn.dataset.tab === 'models') Models.init();
        if (btn.dataset.tab === 'sync')   { Sync.init(); }
        if (btn.dataset.tab === 'scheduler') Scheduler.init();
      }, 50);
    });
  });

  // ── DASHBOARD ──────────────────────────
  renderCpuCores();
  drawStateMachine();

  document.getElementById('coreCount').addEventListener('input', e => {
    coreCount = +e.target.value;
    document.getElementById('coreCountVal').textContent = coreCount;
    renderCpuCores();
  });

  document.getElementById('btnSpawnThread').addEventListener('click', () => createThread());
  document.getElementById('btnKillAll').addEventListener('click', () => {
    [...threads.values()].forEach(t => {
      if (t.state !== STATES.TERMINATED) transitionState(t, STATES.TERMINATED);
    });
    setTimeout(() => { threads.clear(); renderThreadPool(); updateStats(); }, 500);
  });
  document.getElementById('btnClearLog').addEventListener('click', () => {
    document.getElementById('eventLog').innerHTML = '';
  });

  // Spawn some initial threads
  for (let i = 0; i < 5; i++) setTimeout(() => createThread(), i * 200);

  // Start main sim
  simInterval = setInterval(simTick, 100);

  // ── MODELS TAB ─────────────────────────
  document.querySelectorAll('.model-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.model-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Models.setModel(btn.dataset.model);
    });
  });

  document.getElementById('modelUserThreads').addEventListener('input', e => {
    document.getElementById('modelUserVal').textContent = e.target.value;
    Models.setUserThreads(+e.target.value);
  });
  document.getElementById('modelKernelThreads').addEventListener('input', e => {
    document.getElementById('modelKernelVal').textContent = e.target.value;
    Models.setKernelThreads(+e.target.value);
  });
  document.getElementById('btnRunModel').addEventListener('click', () => Models.startSim());
  document.getElementById('btnStopModel').addEventListener('click', () => Models.stopSim());

  // ── SYNC TAB ───────────────────────────
  document.querySelectorAll('.sync-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sync-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Sync.setSync(btn.dataset.sync);
    });
  });

  // ── SCHEDULER TAB ──────────────────────
  document.querySelectorAll('.algo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.algo-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Scheduler.setAlgo(btn.dataset.algo);
    });
  });
  document.getElementById('btnRunSched').addEventListener('click', () => Scheduler.start());
  document.getElementById('btnResetSched').addEventListener('click', () => Scheduler.resetSim());
  document.getElementById('btnAddSchedProc').addEventListener('click', () => Scheduler.addProcess());

  // ── LEARN TAB ──────────────────────────
  const learnContent = document.getElementById('learnContent');
  document.querySelectorAll('.learn-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.learn-nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const topic = btn.dataset.topic;
      learnContent.innerHTML = LEARN_CONTENT[topic] || '<p style="color:var(--text2);padding:20px">Content coming soon.</p>';
    });
  });
  // Default learn content
  learnContent.innerHTML = LEARN_CONTENT.threads;

  // ── RESIZE HANDLER ─────────────────────
  window.addEventListener('resize', () => {
    drawStateMachine();
  });

  // ── TOOLTIP on stat cards ──────────────
  document.querySelectorAll('.stat-card').forEach(card => {
    card.addEventListener('mouseenter', () => card.style.transform = 'scale(1.03)');
    card.addEventListener('mouseleave', () => card.style.transform = '');
  });

  log('INFO', 'ThreadOS initialized — Welcome to the Multithreading Simulator!', 'tag-info');
  log('INFO', 'Spawning initial thread pool...', 'tag-info');
});
