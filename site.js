'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const text = value => String(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const india = window.BELLADIT_IN;
  all('[data-price]').forEach(el => el.textContent = india ? '₹2,499' : '$29');
  $('#payments').textContent = india ? '· UPI or card' : '· ₹2,499 in India';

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

  // Frame the two side covers with stills from the original, muted examples.
  for (const video of all('[data-frame]')) {
    if (!video.canPlayType('video/mp4') || navigator.connection?.saveData) continue;
    video.addEventListener('canplaythrough', () => video.currentTime = Number(video.dataset.at), { once:true });
    video.addEventListener('seeked', () => { if (Math.abs(video.currentTime - Number(video.dataset.at)) < 0.1) video.classList.add('ready'); }, { once:true });
    video.preload = 'auto';
    fetch('media/' + video.dataset.frame + '.mp4')
      .then(res => { if (!res.ok) throw Error('Cover unavailable'); return res.blob(); })
      .then(blob => { video.src = URL.createObjectURL(blob); })
      .catch(() => { /* Keep the original static poster. */ });
  }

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

  // The same eight files power the showreel, visible gallery tiles and full player.
  const hero = $('#showreel'), heroCard = hero.closest('.cover'), cursor = $('.strip b');
  const tiles = all('.poster video'), previews = [hero, ...tiles];
  const motionButtons = all('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let enabled = !reduced.matches && !navigator.connection?.saveData;
  let featured = 0, pageTimer = 0, touching = false;

  function canPreview(video) {
    return enabled && !document.hidden && !player.open && visible.has(video);
  }
  function schedulePage() {
    clearTimeout(pageTimer);
    if (touching || rail.matches(':focus-within') || !tiles.some(v => canPreview(v) && !v.paused)) return;
    // Give each group time to finish the longest edit before exposing the next group.
    pageTimer = setTimeout(() => {
      const step = reels[1].offsetLeft - reels[0].offsetLeft;
      const count = Math.max(1, Math.round(rail.clientWidth / step));
      const left = next.disabled ? 0 : rail.scrollLeft + count * step;
      rail.scrollTo({left, behavior:reduced.matches ? 'instant' : 'smooth'});
    }, 7600);
  }
  function playPreview(video) {
    if (!canPreview(video)) {
      video.pause();
      return;
    }
    if (!video.paused) return;
    video.muted = true;
    if (!video.hasAttribute('src')) {
      const key = video === hero ? heroCard.dataset.demo : video.closest('.reel').dataset.key;
      video.src = 'media/' + key + '.mp4';
    }
    video.play().catch(error => {
      // A browser in low-power mode may require a tap even for a muted video.
      if (error.name === 'NotAllowedError' && canPreview(video)) setMotion(false);
    });
  }
  function sync() {
    previews.forEach(playPreview);
    schedulePage();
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
  function advanceHero() {
    featured = (featured + 1) % reels.length;
    const reel = reels[featured];
    heroCard.dataset.demo = reel.dataset.key;
    heroCard.setAttribute('aria-label', reel.getAttribute('aria-label'));
    heroCard.querySelector('img').src = 'media/' + reel.dataset.key + '.jpg';
    hero.classList.remove('ready');
    hero.removeAttribute('src');
    hero.load();
    playPreview(hero);
  }
  hero.addEventListener('ended', advanceHero);
  for (const video of previews) {
    const main = video === hero;
    const progress = main ? cursor : video.parentElement.querySelector('.progress');
    video.addEventListener('playing', () => {
      // A loop can fire 'playing' again. Only a tile's first frame starts a new timer.
      if (!main && !video.classList.contains('ready')) schedulePage();
      video.classList.add('ready');
    });
    video.addEventListener('timeupdate', () => {
      if (!video.duration) return;
      const fraction = video.currentTime / video.duration;
      progress.classList.toggle('reset', fraction < .06);
      if (main) progress.style.setProperty('--position', (featured + fraction) * 100 / reels.length + '%');
      else progress.style.setProperty('--played', fraction);
    });
  }
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio >= .35) visible.add(video);
      else visible.delete(video);
      playPreview(video);
    }
    schedulePage();
  }, {threshold:[0, .35]});
  previews.forEach(video => watcher.observe(video));
  motionButtons.forEach(button => button.addEventListener('click', () => setMotion(!enabled)));
  reduced.addEventListener('change', () => setMotion(!reduced.matches && !navigator.connection?.saveData));
  rail.addEventListener('pointerdown', () => { touching = true; clearTimeout(pageTimer); });
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, () => {
      if (touching) { touching = false; schedulePage(); }
    });
  }
  rail.addEventListener('scroll', schedulePage, {passive:true});
  rail.addEventListener('focusin', schedulePage);
  rail.addEventListener('focusout', () => requestAnimationFrame(schedulePage));
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {
    clearTimeout(pageTimer);
    previews.forEach(video => video.pause());
  });
  window.addEventListener('pageshow', sync);
  setMotion(enabled);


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
  all('#watch,.timeline').forEach(el => el.addEventListener('click', () => show(0)));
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
      'Choose darwin-arm64 for Apple Silicon or darwin-x64 for Intel. Check Apple menu → About This Mac if unsure.';
    $('#sample').textContent = 'Use BellaDit to edit ' + (windows ? 'C:\\Users\\you\\Videos\\my-clip.mp4' :
      '~/Movies/my-clip.mp4') + ' into a Reel. Trim pauses and show me a preview.';
  }
  all('[data-os]').forEach(btn => btn.addEventListener('click', () => switchOS(btn.dataset.os)));
  if (/Windows/.test(navigator.userAgent)) switchOS('win');
  $('[data-copy]').addEventListener('click', e => copy(e.currentTarget, $('#sample').textContent));
})();
