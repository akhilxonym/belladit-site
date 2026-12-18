'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const text = value => String(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const india = window.BELLADIT_IN;
  all('[data-price]').forEach(el => el.textContent = india ? '₹2,499' : '$29');
  $('#payments').textContent = india ? '· UPI or card' : '';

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

  function draw() {
    const time = sample.currentTime;
    const decimal = Math.floor(time * 10);
    seek.value = time;
    seek.setAttribute('aria-valuetext', time.toFixed(1) + ' seconds of 6');
    $('.scrubber').style.setProperty('--progress', (time / 6 * 100) + '%');
    $('#clock').textContent = '00:0' + Math.floor(decimal / 10) + '.' + (decimal % 10);
  }
  function tick() {
    draw();
    if (!sample.paused && !sample.ended) frame = requestAnimationFrame(tick);
  }
  function reflectPlayback() {
    cancelAnimationFrame(frame);
    const active = !sample.paused && !sample.ended;
    const label = (active ? 'Pause' : 'Play') + ' silent New York edit';
    canvas.setAttribute('aria-label', (active ? 'Pause' : 'Play') + ' New York preview');
    play.setAttribute('aria-label', label);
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
    $('#track-look').textContent = selected.textContent;
    sampleStatus.textContent = '';
    // Show the designed title when a paused visitor compares styles.
    sample.currentTime = wantsPlayback ? 0 : 0.75;
    draw();
    reflectPlayback();
    syncSample();
  }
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
  function present(expanded) {
    if (expanded) {
      room.append(monitor);
      room.showModal();
    } else {
      desk.prepend(monitor);
    }
    const label = expanded ? 'Close expanded demo' : 'Expand demo';
    expand.title = label;
    expand.setAttribute('aria-label', label);
    expand.innerHTML = icon(expanded ? 'close' : 'expand');
    expand.focus({preventScroll:true});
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

  // Real prompts for the three outputs supported by the shared footage index.
  const formats = {
    reels: [$('#route-name').textContent, $('#route-note').textContent, $('#route-prompt').textContent],
    movie: ['A film that follows the whole trip.',
      'Arrange scenes into chapters, keep key conversations together and use cutaways to connect them. Check the outline before building the movie.',
      'Use BellaDit to plan a movie from my trip folder. Put the chapters in travel order, keep the camera sound and show me the outline before you cut.'],
    series: ['Give each episode its own arc.',
      'Group scenes by day or place. Review the openings and endings together, then check for repeated footage and gaps across episodes.',
      'Use BellaDit to plan three episodes from my trip folder. Give each one a distinct opening and ending. Flag missing scenes or repeated shots.']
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

  async function copy(button, value) {
    try {
      await navigator.clipboard.writeText(value);
      if (button.dataset.copied) return;
      button.dataset.copied = 'true';
      const label = button.innerHTML;
      button.innerHTML = icon('check') + ' Copied';
      setTimeout(() => {
        button.innerHTML = label;
        delete button.dataset.copied;
      }, 2100);
    } catch {
      window.prompt('Copy the text below', value);
    }
  }

  // Public examples include the shot names and suggested cue, never the executable edit definitions.
  const category = $('#category'), search = $('#search'), choices = $('#choices'), plan = $('#plan');
  const labels = Object.fromEntries(Array.from(category.options, opt =>
    [opt.value, opt.textContent.replace(/ \(\d+\)$/, '')]));
  let rows = [], filtered = [];
  function choose(id) {
    const item = filtered.find(row => row[0] === id);
    if (!item) return;
    for (const btn of choices.children) btn.setAttribute('aria-pressed', String(btn.dataset.id === id));
    const [, title, group, shots, seconds, count, cue, ref] = item;
    const timing = seconds ? '<span>' + seconds + 's · ' + count + ' shots</span>' : '';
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
    plan.innerHTML = '<div class="meta">' + text(labels[group]) + timing + '</div><h3>' +
      text(title) + '</h3><h4>What to shoot</h4>' + list + moment + credit +
      '<button class="button" id="brief">' + icon('copy') + ' Copy Claude prompt</button>';
    const prompt = 'Use BellaDit to make a vertical Reel from [my footage folder] with the “' + title +
      '” template (' + id + '). Pick the best matching clips and show me a preview.' +
      (cue.length ? ' Time the ' + cue[0] + ' at ' + cue[1] + 's.' : '') +
      ' Suggest Instagram audio and give me a version without the backing track. Keep my voice.';
    $('#brief').addEventListener('click', e => copy(e.currentTarget, prompt));
  }
  function filter() {
    const query = search.value.toLowerCase().trim().split(/\s+/);
    filtered = rows.filter(([id, title, group, shots, , , , , tags]) => {
      if (category.value && group !== category.value) return false;
      const words = [id, title, group, labels[group], shots, tags].flat().join(' ').toLowerCase();
      return query.every(word => words.includes(word));
    });
    $('#result').textContent = filtered.length + (filtered.length === 1 ? ' template' : ' templates');
    choices.scrollTop = 0;
    if (!filtered.length) {
      choices.innerHTML = '<p>No templates match these filters.</p>';
      plan.innerHTML = '<h3>Try another shot</h3><p>Search for a moment like “summit” or reset the filters to see every template.</p>';
      return;
    }
    choices.innerHTML = filtered.map(([id, title, group]) =>
      '<button data-id="' + text(id) + '"><span>' + text(title) + '<small>' + text(labels[group]) +
      '</small></span>' + icon('arrow') + '</button>').join('');
    choose(filtered[0][0]);
  }
  choices.addEventListener('click', e => {
    const btn = e.target.closest('button[data-id]');
    if (btn) choose(btn.dataset.id);
  });
  $('#match').addEventListener('click', () => {
    player.close();
    const id = matches[reels[current].dataset.key];
    search.value = '';
    category.value = 'classic';
    if (!rows.length) return;
    filter();
    choose(id);
    const selected = choices.querySelector('[aria-pressed=true]');
    if (selected) choices.scrollTop = selected.getBoundingClientRect().top - choices.getBoundingClientRect().top - 5;
  });
  async function load() {
    try {
      const response = await fetch('templates.json');
      if (!response.ok) throw Error('Catalog unavailable');
      rows = await response.json();
      filter();
    } catch {
      $('#result').textContent = 'Preview unavailable';
      choices.innerHTML = '<p>Unable to load templates. <button id="retry">Try again</button></p>';
      $('#retry').addEventListener('click', load);
    }
  }
  search.addEventListener('input', () => { if (rows.length) filter(); });
  category.addEventListener('change', () => { if (rows.length) filter(); });
  $('#reset').addEventListener('click', () => {
    search.value = category.value = '';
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
