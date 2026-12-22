'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const text = value => String(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  if (window.belladitTrial) {
    all('[data-trial-link]').forEach(link => link.href = window.belladitTrial);
    all('[data-trial]').forEach(el => el.hidden = false);
  }
  if (window.belladitPrice) {
    const labels = all('[data-price]');
    const offers = all('.holiday');
    const timers = all('.holiday [role="timer"]');
    const pad = n => String(n).padStart(2, '0');
    let timer, displayedPrice;
    function refreshPrice() {
      clearTimeout(timer);
      const { currency, value, remaining } = window.belladitPrice();
      if (displayedPrice !== value) {
        const india = currency === 'INR';
        labels.forEach(el => el.textContent = india ? '₹' + value.toLocaleString('en-IN') : '$' + value);
        $('#payments').textContent = india ? '· UPI or card' : '';
        offers.forEach(el => el.hidden = !remaining);
        displayedPrice = value;
      }
      if (!remaining) return;
      const s = Math.ceil(remaining / 1000);
      const clock = Math.floor(s / 86400) + 'd ' + pad(Math.floor(s / 3600) % 24) + 'h ' +
        pad(Math.floor(s / 60) % 60) + 'm ' + pad(s % 60) + 's';
      timers.forEach(el => el.textContent = clock);
      // Recompute from the fixed cutoff after sleep or background tab throttling.
      if (!document.hidden) timer = setTimeout(refreshPrice, remaining % 1000 || 1000);
    }
    refreshPrice();
    if (window.BELLADIT_IN) {
      window.addEventListener('pageshow', refreshPrice);
      document.addEventListener('visibilitychange', refreshPrice);
      $('#checkout').addEventListener('click', refreshPrice, {capture:true});
    }
  }

  const checkout = $('#checkout');
  const checkoutLabel = checkout.querySelector('span');
  const idleLabel = checkoutLabel.textContent;
  let checkoutTimer;

  // Renew idle connections after a long visit. Never request a checkout session speculatively.
  let lastHint = performance.now();
  function warmCheckout() {
    const now = performance.now();
    if (now - lastHint < 10000) return;
    lastHint = now;
    all('link[data-checkout]').forEach(link => link.replaceWith(link.cloneNode()));
  }
  all('a[href="#pricing"]').forEach(link => link.addEventListener('click', warmCheckout));
  checkout.addEventListener('pointerenter', warmCheckout);
  checkout.addEventListener('focus', warmCheckout);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) warmCheckout();
    }, {rootMargin:'400px'}).observe(checkout);
  }

  function resetCheckout() {
    if (!checkoutTimer) return;
    clearTimeout(checkoutTimer);
    checkoutTimer = null;
    checkout.removeAttribute('aria-disabled');
    checkoutLabel.textContent = idleLabel;
  }
  checkout.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (checkoutTimer) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    // Keep native navigation immediate. Only unlock the link if the visitor stays here.
    checkout.setAttribute('aria-disabled', 'true');
    checkoutLabel.textContent = 'Opening secure checkout…';
    checkoutTimer = setTimeout(resetCheckout, 12000);
  }, {capture:true});
  window.addEventListener('pageshow', e => { if (e.persisted) resetCheckout(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resetCheckout(); });

  const menu = $('.menu'), nav = $('#navigation');
  function toggle(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
    menu.innerHTML = icon(open ? 'close' : 'menu');
  }
  menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !e.composedPath().includes(menu)) toggle(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });

  // Keep the next edit ready while the current edit plays.
  let sample = $('#city'), queued = $('#canvas video[hidden]');
  const seek = $('#seek');
  const desk = $('.desk'), monitor = $('.monitor'), expand = $('#expand-demo');
  const room = $('#screening'), canvas = $('#canvas'), play = $('#play-cut');
  const sampleStatus = $('#sample-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const styles = all('[data-look]');
  const asset = index => 'media/studio/' + styles[index].dataset.look;
  const nextIndex = () => (styleIndex + 1) % styles.length;
  const strip = new Image();
  const autoplayAllowed = () => !reduced.matches && !navigator.connection?.saveData;
  let frame, styleIndex = 0, inView = false;
  // A visitor pause or seek should survive scrolling, hiding the tab and viewing Reels.
  let wantsPlayback = autoplayAllowed();
  sample.muted = queued.muted = true;

  const isAfterglow = () => styles[styleIndex].dataset.look === 'afterglow-brand';
  const runTime = () => Number(styles[styleIndex].dataset.seconds || 6);
  const editName = () => isAfterglow() ? 'Afterglow brand film' : styles[styleIndex].textContent;
  function timecode(time) {
    const tenths = Math.floor(time * 10);
    const pad = n => String(n).padStart(2, '0');
    return pad(Math.floor(tenths / 600)) + ':' + pad(Math.floor(tenths / 10) % 60) + '.' + tenths % 10;
  }
  function draw() {
    const total = runTime();
    const time = Math.min(sample.currentTime, total);
    seek.value = time;
    seek.setAttribute('aria-valuetext', time.toFixed(1) + ' seconds of ' + total);
    $('.scrubber').style.setProperty('--progress', (time / total * 100) + '%');
    $('#clock').textContent = timecode(time);
  }
  function tick() {
    draw();
    if (!sample.paused && !sample.ended) frame = requestAnimationFrame(tick);
  }
  function reflectPlayback() {
    cancelAnimationFrame(frame);
    const active = !sample.paused && !sample.ended;
    const action = active ? 'Pause' : 'Play';
    canvas.setAttribute('aria-label', action + ' ' + editName() + ' preview');
    play.setAttribute('aria-label', action + ' silent ' + editName());
    play.innerHTML = icon(active ? 'pause' : 'play');
    if (active) tick();
  }
  function syncSample() {
    if (!wantsPlayback || document.hidden || player.open || (!inView && !room.open)) {
      sample.pause();
      return;
    }
    if (!sample.paused) return;
    const current = sample;
    current.play().catch(error => {
      if (current !== sample || error.name === 'AbortError') return;
      if (error.name !== 'NotAllowedError') {
        sampleStatus.textContent = 'Playback unavailable. Try opening a Reel below.';
      }
      reflectPlayback();
    });
  }
  function toggleSample() {
    wantsPlayback = sample.paused;
    if (wantsPlayback && sample.ended) sample.currentTime = 0;
    syncSample();
  }
  function prepare(index) {
    const src = asset(index);
    if (queued.getAttribute('src') === src + '.mp4' && !queued.error) return;
    queued.poster = src + '.jpg';
    queued.src = src + '.mp4';
    strip.src = src + '-strip.jpg';
  }
  function selectStyle(index) {
    if (index === styleIndex) return;
    prepare(index);
    sample.pause();
    sample.hidden = true;
    sample.removeAttribute('id');
    [sample, queued] = [queued, sample];
    sample.id = 'city';
    sample.hidden = false;
    styleIndex = index;
    const selected = styles[index];
    styles.forEach(b => b.setAttribute('aria-pressed', String(b === selected)));
    $('.filmstripe').style.backgroundImage = 'url("' + asset(index) + '-strip.jpg")';
    $('.titletrack span').textContent = selected.dataset.title;
    $('#track-look').textContent = isAfterglow() ? 'Marvel Special' : editName();
    $('.demo-label').textContent = isAfterglow() ? 'Marvel Special' : 'New York series';
    $('#demo-name').textContent = isAfterglow() ? 'Brand cut' : 'New York';
    seek.max = runTime();
    seek.setAttribute('aria-label', 'Scrub the ' + editName());
    $('#runtime').textContent = timecode(runTime());
    sampleStatus.textContent = '';
    // Show the designed title when a paused visitor compares styles.
    sample.currentTime = wantsPlayback ? 0 : (isAfterglow() ? 14.7 : 0.75);
    draw();
    reflectPlayback();
    syncSample();
  }
  draw();
  styles.forEach((btn, index) => btn.addEventListener('click', () => selectStyle(index)));
  canvas.addEventListener('click', toggleSample);
  play.addEventListener('click', toggleSample);
  for (const video of [sample, queued]) {
    video.addEventListener('play', () => { if (video === sample) reflectPlayback(); });
    video.addEventListener('pause', () => { if (video === sample) reflectPlayback(); });
    video.addEventListener('seeked', () => { if (video === sample) draw(); });
    video.addEventListener('playing', () => {
      if (video === sample && !navigator.connection?.saveData) prepare(nextIndex());
    });
    // Advance only after the last frame, even when the connection stalls.
    video.addEventListener('ended', () => {
      if (video === sample && video.ended && wantsPlayback) selectStyle(nextIndex());
    });
    video.addEventListener('error', () => {
      if (video === sample) sampleStatus.textContent = 'Try another edit or the Reel gallery below.';
    });
  }
  seek.addEventListener('input', () => {
    wantsPlayback = false;
    sample.pause();
    sample.currentTime = Number(seek.value);
    draw();
  });
  let returnFocus;
  function present(expanded, opener = expand) {
    if (expanded) {
      returnFocus = opener;
      room.append(monitor);
      room.showModal();
    } else {
      desk.prepend(monitor);
    }
    const label = expanded ? 'Close expanded demo' : 'Expand demo';
    expand.title = label;
    expand.setAttribute('aria-label', label);
    expand.innerHTML = icon(expanded ? 'close' : 'expand');
    const focusTarget = !expanded && returnFocus?.isConnected ? returnFocus : expand;
    focusTarget.focus({preventScroll:true});
    sync();
  }
  expand.addEventListener('click', () => room.open ? room.close() : present(true));
  room.addEventListener('click', e => { if (e.target === room) room.close(); });
  room.addEventListener('close', () => present(false));
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncSample();
  }).observe(canvas);
  reduced.addEventListener('change', () => {
    wantsPlayback = autoplayAllowed();
    syncSample();
  });

  // The site only illustrates the workflow. Recording and generation happen in Studio.
  const scenes = all('.scene-steps button');
  scenes.forEach(btn => btn.addEventListener('click', () => {
    for (const step of scenes) {
      step.setAttribute('aria-pressed', String(step === btn));
      document.getElementById(step.getAttribute('aria-controls')).hidden = step !== btn;
    }
  }));
  const voiceNote = $('#voice-note'), voicePrompt = $('#voice-prompt');
  const voiceCopy = $('[data-copy="voice-prompt"]'), showPrompt = $('.show-prompt');
  const voiceOptions = {
    record: [voiceNote.textContent, voicePrompt.textContent],
    clone: [
      'Studio guides you through cloning your voice in ElevenLabs. Approve a preview of up to 10 seconds before the full take. Both can use your ElevenLabs credits.',
      'Use BellaDit to plan Episode 1 from my footage. Ask me which folder to use. Draft a story around the original dialogue and show me the script. Guide me through connecting my own ElevenLabs voice clone in Studio. Ask before spending credits on a short preview, then ask separately before full narration. Wait for approval before exporting with chapters and captions.'
    ],
    narrator: [
      'Pick a licensed voice from the ElevenLabs library. No voice sample needed. You approve the preview and full narration separately. Both can use credits.',
      'Use BellaDit to plan Episode 1 from my footage. Ask me which folder to use. Show me the story and script, then help me choose a licensed ElevenLabs narrator in Studio. Ask before using credits for a preview and again before full narration. Keep the original conversations and wait for approval before exporting with chapters and captions.'
    ]
  };
  const voiceChoices = all('[data-voice]');
  voiceChoices.forEach(btn => btn.addEventListener('click', () => {
    voiceChoices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === btn)));
    [voiceNote.textContent, voicePrompt.textContent] = voiceOptions[btn.dataset.voice];
    resetCopy(voiceCopy);
  }));
  showPrompt.addEventListener('click', () => {
    voicePrompt.hidden = !voicePrompt.hidden;
    showPrompt.setAttribute('aria-expanded', String(!voicePrompt.hidden));
    showPrompt.textContent = voicePrompt.hidden ? 'View prompt' : 'Hide prompt';
  });

  // Real prompts for the three outputs supported by the shared footage index.
  const formats = {
    reels: [$('#route-name').textContent, $('#route-note').textContent, $('#route-prompt').textContent],
    movie: ['A film that follows the whole trip.',
      'Arrange scenes into chapters, keep key conversations together and use cutaways to connect them. Check the outline before building the movie.',
      'Use BellaDit to plan a movie from my trip folder. Put the chapters in travel order, keep the camera sound and show me the outline before you cut.'],
    series: ['Tell the story in your own voice.',
      'Compare three episode cuts. Record your own lines or choose an ElevenLabs voice. Balance the mix and export chapters and captions.',
      'Use BellaDit to plan Episode 1 from my trip folder. Show me three openings and story arcs. Draft narration around the original dialogue and show me the voice options in Studio. Ask before recording, spending credits or exporting.']
  };
  all('[data-output]').forEach(btn => btn.addEventListener('click', () => {
    all('[data-output]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    const [name, note, prompt] = formats[btn.dataset.output];
    $('#route-name').textContent = name;
    $('#route-note').textContent = note;
    $('#route-prompt').textContent = prompt;
  }));

  const reels = all('.reel'), rail = $('#reels'), player = $('#player'), film = $('#film');
  const prev = $('#prev'), next = $('#next');
  function checkEdges() {
    prev.disabled = rail.scrollLeft < 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  }
  function move(dir) {
    const step = reels[1].offsetLeft - reels[0].offsetLeft;
    const n = Math.max(1, Math.floor(rail.clientWidth / step) - 1);
    rail.scrollBy({left:dir * step * n, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('scroll', checkEdges, { passive:true });
  window.addEventListener('resize', checkEdges);
  checkEdges();

  // Each visible preview loops its own edit. Only visitors move the gallery.
  const previews = all('.phone video');
  const motionButtons = all('.motion');
  const visible = new Set();
  let enabled;

  function canPreview(video) {
    return enabled && !document.hidden && !player.open && !room.open && visible.has(video);
  }
  function playPreview(video) {
    if (!canPreview(video)) {
      video.pause();
      return;
    }
    if (!video.paused) return;
    video.muted = true;
    if (!video.hasAttribute('src')) {
      const {demo, key} = video.closest('button').dataset;
      video.src = 'media/' + (demo || key) + '.mp4';
    }
    video.play().catch(error => {
      if (error.name === 'NotAllowedError' && canPreview(video)) setMotion(false);
    });
  }
  function sync() {
    syncSample();
    previews.forEach(playPreview);
  }
  function setMotion(value) {
    enabled = value;
    motionButtons.forEach(button => {
      button.title = enabled ? 'Pause previews' : 'Play previews';
      button.setAttribute('aria-label', button.title);
      button.innerHTML = icon(enabled ? 'pause' : 'play');
    });
    sync();
  }
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= .25) visible.add(entry.target);
      else visible.delete(entry.target);
      playPreview(entry.target);
    }
  }, {threshold:[0, .25]});
  previews.forEach(video => watcher.observe(video));
  motionButtons.forEach(button => button.addEventListener('click', () => setMotion(!enabled)));
  function motionPreference() {
    setMotion(autoplayAllowed());
  }
  reduced.addEventListener('change', motionPreference);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {
    sample.pause();
    previews.forEach(video => video.pause());
  });
  window.addEventListener('pageshow', sync);
  motionPreference();

  const matches = {
    chicago:'handwritten-place', panels:'letter-panels', hyperlapse:'hyperlapse', tiny:'tiny-title',
    cinematic:'cinematic-whip', welcome:'movie-title', boston:'place-reveal', oneday:'quote-montage'
  };
  let current = 0;
  function show(index) {
    current = index;
    const el = reels[index];
    const src = 'media/' + el.dataset.key;
    $('#film-name').textContent = el.querySelector('.reel-name').textContent;
    $('#film-type').textContent = el.querySelector('.kind').textContent;
    $('#description').textContent = el.dataset.about;
    $('#cues').innerHTML = 'Silent preview · ' + (current + 1) + ' of ' + reels.length +
      ' &nbsp; <a href="' + src + '.mp4" target="_blank" rel="noopener">Open MP4</a>';
    film.poster = src + '.jpg';
    film.src = src + '.mp4';
    film.setAttribute('aria-label', $('#film-name').textContent);
    if (!player.open) {
      player.showModal();
      sync();
    }
    player.scrollTop = 0;
    film.play().catch(() => { /* Native controls and the direct link are always available. */ });
  }
  reels.forEach((el, i) => el.addEventListener('click', () => show(i)));
  all('[data-demo]').forEach(el => el.addEventListener('click', () =>
    show(reels.findIndex(r => r.dataset.key === el.dataset.demo))));
  $('#watch').addEventListener('click', () => show(0));
  $('#more').addEventListener('click', () => show((current + 1) % reels.length));
  film.addEventListener('ended', () => {
    if (player.open) show((current + 1) % reels.length);
  });
  player.addEventListener('click', e => {
    if (e.target === player || e.target.closest('.close,a[href="#pricing"]')) player.close();
  });
  player.addEventListener('close', () => {
    film.pause();
    film.removeAttribute('src');
    film.load();
    sync();
  });

  const copyStates = new WeakMap();
  function resetCopy(button) {
    const state = copyStates.get(button);
    if (!state) return;
    clearTimeout(state.timer);
    button.innerHTML = state.label;
    copyStates.delete(button);
  }
  async function copy(button, value) {
    resetCopy(button);
    const state = {label:button.innerHTML};
    copyStates.set(button, state);
    try {
      await navigator.clipboard.writeText(value);
      if (copyStates.get(button) !== state) return;
      button.innerHTML = icon('check') + ' Copied';
      state.timer = setTimeout(() => resetCopy(button), 2100);
    } catch {
      if (copyStates.get(button) !== state) return;
      copyStates.delete(button);
      window.prompt('Copy the text below', value);
    }
  }

  // Public shot lists only. A preview is never offered as an installed command.
  const category = $('#category'), search = $('#search'), choices = $('#choices'), plan = $('#plan');
  const duration = $('#duration'), edition = $('#edition');
  const labels = Object.fromEntries(Array.from(category.options, opt => [opt.value, opt.textContent]));
  const number = n => n.toLocaleString('en-US');
  const pageSize = 30;
  let rows = [], groups = [], page = 0, pendingExample;
  const normal = value => value.toLowerCase().replace(/[-–—]/g, ' ');
  const latestTemplateRelease = '1.10.0';
  const status = item => item[9]?.since ? 'Added in ' + item[9].since : 'Included';

  function replayAfterglow(event) {
    wantsPlayback = true;
    selectStyle(0);
    sample.currentTime = 0;
    present(true, event.currentTarget);
  }
  function specialPrompt(item) {
    const title = $('#special-title').value.toUpperCase();
    const format = $('#special-format').value;
    return 'Use BellaDit’s “' + item[1] + '” template (' + item[0] + ') with [my footage folder]. ' +
      'Make a ' + item[4] + '-second ' + format + ' opening with “' + title + '” as the final 3D title. ' +
      'Choose eight distinct shots in this order — ' + item[3].join(', ') + '. ' +
      'Ask me for missing shots. Use marvel_afterglow to check the selection and framing. ' +
      'Match the reflection to the sunglasses and the portrait to the billboard. ' +
      'Show me a preview with no narration. Wait for my approval before rendering the master and exporting.';
  }

  function choose(index, variant = 0) {
    const groupRows = groups[index];
    const item = groupRows[variant];
    for (const btn of choices.children) btn.setAttribute('aria-pressed', String(Number(btn.dataset.index) === index));
    const [id, title, group, shots, seconds, , cue, ref, , info] = item;
    const special = id === 'marvel-afterglow';
    const options = special ?
      '<button type="button" id="replay-special">' + icon('play') + ' Watch the 16s brand film</button>' +
      '<div class="special-options"><label>3D title<input id="special-title" type="text" required pattern="[A-Za-z0-9]{2,12}" ' +
      'title="Use 2–12 letters (A–Z) or numbers" value="BELLADIT" spellcheck="false" autocomplete="off"></label>' +
      '<label>Format<select id="special-format"><option value="cinema">Cinema · 16:7</option>' +
      '<option value="portrait">Portrait · 9:16</option></select></label></div>' : '';
    const unit = special ? 'shots' : shots.length === 1 ? 'clip' : 'clips';
    const timing = seconds ? '<span>' + seconds + 's · ' + shots.length + ' ' + unit + '</span>' : '';
    const list = Array.isArray(shots) ?
      '<ol class="shots">' + shots.map(shot => '<li' + (shot === cue[0] ? ' class="target"' : '') + '>' + text(shot) + '</li>').join('') + '</ol>' :
      '<p>' + text(shots) + '</p>';
    const moment = cue.length ? '<p class="cue">' + icon('wave') + '<span>Align the beat with <b>' + text(cue[0]) + '</b> at ' + cue[1] + 's.</span></p>' : '';
    let credit = '';
    if (ref.length) {
      const [handle, published, post, audio, title] = ref;
      const link = (path, label) => '<a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/' +
        path + '/">' + text(label) + '</a>';
      credit = '<div class="source">Source Reel · ' + link('p/' + encodeURIComponent(post), '@' + handle) +
        ' · ' + text(published) + '<p>Instagram audio · ' + link('reels/audio/' + encodeURIComponent(audio), title || 'Open sound') + '</p></div>';
    }
    const compare = groupRows.length > 1 ?
      '<div class="cut-options" role="group" aria-label="Compare cuts">' + groupRows.map((row, i) =>
        '<button data-variant="' + i + '" aria-pressed="' + (i === variant) + '">' + text(row[9].format) +
        ' <small>' + row[4] + 's</small></button>').join('') + '</div>' : '';
    const heading = special ? text(title).replace(' · ', '<span class="special-subtitle"> · </span>') :
      text(compare ? info.subject : title);
    plan.innerHTML = '<div class="meta">' + text(labels[group]) + timing + '<span>' + status(item) + '</span></div><h3>' +
      heading + '</h3>' + compare + options + '<h4>What to shoot</h4>' + list + moment + credit +
      '<div class="plan-actions"><button class="button" id="brief">' + icon('copy') + ' Copy Claude prompt</button>' +
      '<button id="copy-shots">' + icon('copy') + ' Copy shot list</button></div>';
    const prompt = 'Use BellaDit to make a vertical Reel from [my footage folder] with the “' + title +
      '” template (' + id + '). Pick the best matching clips and show me a preview.' +
      (cue.length ? ' Time the ' + cue[0] + ' at ' + cue[1] + 's.' : '') +
      ' Suggest Instagram audio and give me a version without the backing track. Keep my voice.';
    const listText = ['BellaDit · ' + title + (seconds ? ' · ' + seconds + 's' : ''),
      ...(Array.isArray(shots) ? shots.map((s,i) => (i + 1) + '. ' + s) : [shots]),
      ...(cue.length ? ['Beat at ' + cue[1] + 's · ' + cue[0]] : [])].join('\n');
    if (special) $('#replay-special').addEventListener('click', replayAfterglow);
    $('#brief').addEventListener('click', e => {
      if (special && !$('#special-title').reportValidity()) return;
      copy(e.currentTarget, special ? specialPrompt(item) : prompt);
    });
    $('#copy-shots').addEventListener('click', e => copy(e.currentTarget, listText));
    for (const button of plan.querySelectorAll('[data-variant]')) {
      button.onclick = () => {
        choose(index, Number(button.dataset.variant));
        plan.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      };
    }
  }
  function showPage(index) {
    page = Math.floor(index / pageSize);
    const start = page * pageSize;
    const pages = Math.ceil(groups.length / pageSize);
    $('#paging').hidden = pages <= 1;
    $('#previous-page').disabled = !page;
    $('#next-page').disabled = page + 1 >= pages;
    $('#page-number').textContent = pages ? (page + 1) + ' / ' + pages : '';
    choices.scrollTop = 0;
    if (!groups.length) {
      choices.innerHTML = '<p>No templates match these filters.</p>';
      plan.innerHTML = '<h3>Try another shot</h3><p>Search for a moment like “summit” or reset the filters to see every template.</p>';
      return;
    }
    choices.innerHTML = groups.slice(start, start + pageSize).map((cuts, i) => {
      const row = cuts[0], count = cuts.length;
      return '<button data-index="' + (start + i) + '"><span>' + text(count > 1 ? row[9].subject : row[1]) +
        '<small>' + text(labels[row[2]]) + (count > 1 ? ' · ' + count + ' cuts' : '') +
        ' · ' + status(row) + '</small></span>' + icon('arrow') + '</button>';
    }).join('');
    choose(index);
    const active = choices.querySelector('[aria-pressed=true]');
    if (index !== start) choices.scrollTop = active.getBoundingClientRect().top - choices.getBoundingClientRect().top - 5;
  }
  function filter() {
    const query = normal(search.value).trim().split(/\s+/);
    const matched = new Map();
    let count = 0;
    for (const {item, words, length, version, key} of rows) {
      if ((category.value && item[2] !== category.value) || (edition.value && version !== edition.value) ||
          (duration.value && duration.value !== length) || !query.every(word => words.includes(word))) continue;
      if (!matched.has(key)) matched.set(key, []);
      matched.get(key).push(item);
      count++;
    }
    groups = [...matched.values()];
    // Prioritize an exact title such as "Top-Down" over loose matches in shot names.
    const phrase = query.join(' ');
    if (phrase) {
      const rank = cuts => {
        const names = cuts.flatMap(r => [r[0], r[1], r[9]?.subject || '']).map(normal);
        return names.includes(phrase) ? 0 : names.some(n => n.startsWith(phrase)) ? 1 :
          names.some(n => n.includes(phrase)) ? 2 : 3;
      };
      groups = groups.map(cuts => ({cuts, rank:rank(cuts)})).sort((a,b) => a.rank - b.rank).map(g => g.cuts);
    }
    $('#result').textContent = number(count) + (count === 1 ? ' template' : ' templates');
    const index = pendingExample ? groups.findIndex(g => g[0][0] === pendingExample) : 0;
    pendingExample = undefined;
    showPage(Math.max(0, index));
  }
  choices.addEventListener('click', e => {
    const btn = e.target.closest('button[data-index]');
    if (btn) choose(Number(btn.dataset.index));
  });
  $('#previous-page').onclick = () => showPage((page - 1) * pageSize);
  $('#next-page').onclick = () => showPage((page + 1) * pageSize);
  function resetFilters() {
    search.value = category.value = duration.value = edition.value = '';
  }
  $('#afterglow-link').addEventListener('click', () => {
    resetFilters();
    pendingExample = 'marvel-afterglow';
    if (rows.length) filter();
  });
  $('#match').addEventListener('click', () => {
    player.close();
    pendingExample = matches[reels[current].dataset.key];
    resetFilters();
    category.value = 'classic';
    edition.value = '';
    if (rows.length) filter();
  });
  async function load() {
    try {
      const response = await fetch('templates.json?v=1100.1');
      if (!response.ok) throw Error('Catalog unavailable');
      const catalog = await response.json();
      rows = catalog.map(item => {
        const [id, title, group, shots, seconds, , , , tags, info] = item;
        return { item, key:info?.subject ? group + '/' + info.subject : id,
          words:normal([id, title, group, labels[group], shots, tags].flat().join(' ')),
          length:!seconds ? '' : seconds < 10 ? 'short' : seconds <= 15 ? 'medium' : 'long',
          version:info?.since === latestTemplateRelease ? 'new' : info?.since || 'earlier' };
      });
      filter();
    } catch {
      $('#result').textContent = 'Library unavailable';
      choices.innerHTML = '<p>Unable to load templates. <button id="retry">Try again</button></p>';
      $('#retry').addEventListener('click', load);
    }
  }
  search.addEventListener('input', () => { if (rows.length) filter(); });
  for (const input of [category, duration, edition]) input.addEventListener('change', () => { if (rows.length) filter(); });
  $('#reset').addEventListener('click', () => {
    resetFilters();
    if (rows.length) filter(); else load();
  });
  load();

  const url = $('link[rel="canonical"]').href;
  const message = encodeURIComponent('Open BellaDit on your computer ' + url);
  $('#email-url').href = 'mailto:?subject=BellaDit%20for%20Claude%20Desktop&body=' + message;
  $('#wa-url').href = 'https://wa.me/?text=' + message;
  $('#copy-url').addEventListener('click', e => copy(e.currentTarget, url));
  all('[data-send]').forEach(btn => btn.addEventListener('click', () =>
    window.fbq?.('trackCustom', 'SendToComputer', { method:btn.dataset.send })));
  function switchOS(os) {
    all('[data-os]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.os === os)));
    const windows = os === 'win';
    $('#os-needs').textContent = 'Sign in on ' + (windows ? '64-bit Windows 10 or 11' : 'macOS 13 or later') +
      '. Allow about 2 GB for setup, plus space for your footage and exports.';
    $('#os-file').textContent = windows ? 'Choose the file ending in win32-x64.mcpb in your customer portal.' :
      'Open the Apple menu → About This Mac. For an Apple M-series chip, choose darwin-arm64.mcpb. For an Intel processor, choose darwin-x64.mcpb.';
    $('#sample').textContent = 'Use BellaDit to edit ' + (windows ? 'C:\\Users\\you\\Videos\\my-clip.mp4' :
      '~/Movies/my-clip.mp4') + ' into a Reel. Trim pauses and open the edit in BellaDit Studio.';
  }
  all('[data-os]').forEach(btn => btn.addEventListener('click', () => switchOS(btn.dataset.os)));
  if (/Windows/.test(navigator.userAgent)) switchOS('win');
  all('[data-copy]').forEach(btn => btn.addEventListener('click', () =>
    copy(btn, document.getElementById(btn.dataset.copy).textContent)));
})();
