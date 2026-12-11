// Mujarib player: ▶ plays normally; ▶| plays one step, then pauses (do-it-with-me mode).
{
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };
  const fixes = [...document.querySelectorAll('.fix')];
  const players = new Map();
  let hintShown = false;

  for (const fix of fixes) {
    const video = fix.querySelector('video');
    const data = JSON.parse(fix.querySelector('script.vdata')?.textContent || 'null');
    if (!data) continue;
    const steps = data.steps, chapters = data.chapters;
    const segs = [...fix.querySelectorAll('.seg')];
    const chips = [...fix.querySelectorAll('.chip')];
    const pos = fix.querySelector('.pos');
    const hint = fix.querySelector('.hint');
    const panes = fix.querySelector('.panes');
    let stopAt = null, raf = 0;

    const stepIndex = t => { let i = 0; steps.forEach((s, k) => { if (t >= s.start - 0.05) i = k; }); return i; };
    const nextStepFrom = t => { const i = steps.findIndex(s => t < s.end - 0.12); return i < 0 ? 0 : i; };

    const paint = () => {
      const t = video.currentTime, cur = stepIndex(t);
      segs.forEach((el, k) => {
        const s = steps[k];
        const p = Math.min(1, Math.max(0, (t - s.start) / (s.end - s.start)));
        el.style.setProperty('--p', p.toFixed(3));
        el.classList.toggle('cur', k === cur);
      });
      let ch = 0; chapters.forEach((c, k) => { if (t >= c.start - 0.05) ch = k; });
      chips.forEach((c, k) => c.classList.toggle('on', k === ch));
      pos.textContent = `Step ${cur + 1} of ${steps.length}`;
    };
    const loop = () => {
      if (stopAt !== null && video.currentTime >= stopAt) {
        video.pause();
        video.currentTime = stopAt;
        stopAt = null;
        fix.classList.remove('stepping');
      }
      paint();
      if (!video.paused) raf = requestAnimationFrame(loop);
    };
    const start = () => {
      fix.classList.add('started');
      for (const [f, p] of players) if (f !== fix) p.pause();
      const go = video.play();
      if (go) go.catch(() => {});
    };
    const play = () => { stopAt = null; fix.classList.remove('stepping'); start(); };
    const step = () => {
      if (!unlocked) return;
      let t = video.currentTime;
      if (video.ended || t >= data.duration - 0.2) { video.currentTime = t = 0; }
      const i = nextStepFrom(t);
      if (video.paused && t < steps[i].start) video.currentTime = steps[i].start;
      stopAt = steps[i].end;
      fix.classList.add('stepping');
      dismissHint();
      start();
    };
    // |◀ replays the current step from its start; pressed again near a step's start, it goes one step back.
    const prev = () => {
      if (!unlocked) return;
      const t = video.currentTime;
      let i = stepIndex(t);
      if (video.ended) i = steps.length - 1;
      else if (t - steps[i].start < 1.5 && i > 0) i -= 1;
      const wasStepping = video.paused || fix.classList.contains('stepping');
      video.currentTime = steps[i].start;
      if (wasStepping) { stopAt = steps[i].end; fix.classList.add('stepping'); dismissHint(); start(); }
      else paint();
    };
    const toggle = () => (video.paused ? play() : video.pause());
    const seek = (t, autoplay = true) => {
      if (!unlocked && t > maxT + 0.5) return;
      video.currentTime = t; paint();
      if (autoplay) play();
    };
    const showWatch = () => panes.scrollTo({left: 0, behavior: 'smooth'});
    const showDetails = () => panes.scrollTo({left: panes.clientWidth, behavior: 'smooth'});

    video.addEventListener('play', () => { fix.classList.add('playing'); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });
    // First watch is linear: no skipping ahead, steps and full fix unlock at the end.
    const key = 'mj-watched-' + fix.dataset.slug;
    let unlocked = store.get(key) === '1', maxT = 0;
    const markAhead = () => {
      segs.forEach((el, k) => el.classList.toggle('ahead', !unlocked && steps[k].start > maxT + 0.5));
      chips.forEach((el, k) => el.classList.toggle('ahead', !unlocked && chapters[k].start > maxT + 0.5));
    };
    const unlock = () => {
      if (unlocked) return;
      unlocked = true; store.set(key, '1');
      fix.classList.add('unlocked', 'just-unlocked');
      markAhead();
      setTimeout(() => showHint(true), 600);
    };
    if (unlocked) fix.classList.add('unlocked');
    video.addEventListener('pause', () => { fix.classList.remove('playing'); paint(); if (unlocked) showHint(); });
    video.addEventListener('timeupdate', () => {
      if (!unlocked && video.currentTime > maxT && video.currentTime - maxT < 2) { maxT = video.currentTime; markAhead(); }
      if (video.currentTime >= data.duration - 0.6) unlock();
    });
    video.addEventListener('ended', unlock);
    markAhead();
    fix.querySelector('.back2').addEventListener('click', () => showWatch());
    video.addEventListener('ended', () => { fix.classList.remove('playing', 'stepping'); stopAt = null; });
    video.addEventListener('seeked', paint);
    video.addEventListener('click', toggle);
    fix.querySelector('.cover').addEventListener('click', play);
    fix.querySelector('.play').addEventListener('click', toggle);
    fix.querySelector('.step').addEventListener('click', step);
    fix.querySelector('.prev').addEventListener('click', prev);
    fix.querySelector('.more').addEventListener('click', showDetails);
    fix.querySelector('.back').addEventListener('click', showWatch);
    segs.forEach((el, k) => el.addEventListener('click', () => seek(steps[k].start)));
    fix.querySelectorAll('[data-seek]').forEach(el => el.addEventListener('click', () => {
      if (el.closest('.details') && !matchMedia('(min-width:900px)').matches) showWatch();
      seek(+el.dataset.seek);
    }));

    const showHint = (force) => { if (!hintShown && !store.get('mj-hint') && (force === true || !video.ended)) { hint.hidden = false; hintShown = true; } };
    const dismissHint = () => { if (!hint.hidden) { hint.hidden = true; store.set('mj-hint', '1'); } };
    hint.querySelector('button').addEventListener('click', dismissHint);

    players.set(fix, {
      pause: () => { stopAt = null; fix.classList.remove('stepping'); video.pause(); },
      toggle, step, prev, showDetails, showWatch,
    });
    paint();
  }

  // Pause what scrolls away; keep the address bar on the fix in view; preload the next video.
  let current = fixes[0];
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const p = players.get(e.target);
      if (!e.isIntersecting) { p?.pause(); continue; }
      current = e.target;
      const v = current.querySelector('video');
      if (v.preload === 'none') v.preload = 'metadata';
      const next = fixes[fixes.indexOf(current) + 1]?.querySelector('video');
      if (next && next.preload === 'none') next.preload = 'metadata';
      if (document.body.dataset.home !== undefined) {
        try { history.replaceState(null, '', current.dataset.url); document.title = current.dataset.title + ' | Mujarib'; } catch {}
      }
    }
  }, {threshold: 0.6});
  fixes.forEach(f => io.observe(f));

  // Keyboard: space/k play, n next step, d details, arrows up/down move between fixes.
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,dialog') || e.metaKey || e.ctrlKey) return;
    const p = players.get(current);
    if (!p) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); p.toggle(); }
    else if (e.key === 'n') p.step();
    else if (e.key === 'p') p.prev();
    else if (e.key === 'd') p.showDetails();
    else if (e.key === 'Escape') p.showWatch();
  });

  // Follow by email.
  const dlg = document.getElementById('follow');
  const form = dlg.querySelector('form');
  const msg = form.querySelector('.msg');
  document.addEventListener('click', e => {
    const b = e.target.closest('button.follow');
    if (!b) return;
    form.querySelectorAll('input[name=tag]').forEach(i => { i.checked = b.dataset.topic ? i.value === b.dataset.topic : false; });
    msg.textContent = '';
    try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
  });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  form.addEventListener('submit', e => {
    if (!form.querySelector('input[name=tag]:checked')) { e.preventDefault(); msg.textContent = 'Pick at least one topic.'; return; }
    if (form.dataset.live !== '1') { e.preventDefault(); msg.textContent = 'Preview only: email sign-up gets connected before launch.'; return; }
    msg.textContent = 'Check your inbox to confirm. Thank you!';
    setTimeout(() => dlg.close(), 2500);
  });
}
