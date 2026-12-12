// 떠나보드 — data/places.json 을 읽어 행선지 탭과 탑승권 카드를 그린다.
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const els = {
    tabs: $('#tabs'), tickets: $('#tickets'), flaps: $('#flaps'),
    count: $('#count'), status: $('#status'), announce: $('#announce'), clock: $('#clock'),
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const FLAP_CHARS = '가나다라마바사아자차카타파하서부강제울산주해';

  const state = { regions: [], places: [], current: null, tileCount: 3, flapTimer: null };

  // ── 시계(안내판 분위기) ──
  const tickClock = () => {
    const d = new Date();
    els.clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  tickClock();
  setInterval(tickClock, 30000);

  // ── 데이터 ──
  const showSkeleton = () => {
    els.tickets.innerHTML = '<div class="ghost"></div><div class="ghost"></div><div class="ghost"></div>';
  };

  const showLoadError = () => {
    els.tabs.hidden = true;
    els.tickets.innerHTML = `
      <div class="notice" role="alert">
        <h2>장소 데이터를 불러오지 못했어요</h2>
        <p>파일을 더블클릭해서 열면 브라우저가 <code>data/places.json</code>을 읽지 못해요.
        이 폴더에서 <code>python3 -m http.server 8000</code>을 실행한 뒤
        <code>http://localhost:8000</code>으로 열어 주세요.</p>
      </div>`;
    setBoard('', 0, false);
  };

  const countIn = (region) => state.places.filter((p) => p.region === region).length;

  // ── 출발 안내판: 플립 타일 ──
  const buildTiles = () => {
    els.flaps.innerHTML = '';
    for (let i = 0; i < state.tileCount; i++) {
      const t = document.createElement('span');
      t.className = 'tile tile--blank';
      t.textContent = '·';
      els.flaps.appendChild(t);
    }
  };

  const setTile = (tile, ch) => {
    tile.classList.toggle('tile--blank', ch === ' ');
    tile.textContent = ch === ' ' ? '·' : ch;
  };

  const flipTo = (word) => {
    clearInterval(state.flapTimer);
    const target = [...word.padEnd(state.tileCount, ' ')].slice(0, state.tileCount);
    const tiles = [...els.flaps.children];

    if (reduceMotion.matches) {
      tiles.forEach((t, i) => setTile(t, target[i]));
      return;
    }
    // 타일마다 몇 번 넘어간 뒤 멈출지: 왼쪽부터 차례로 내려앉는다.
    const stops = tiles.map((_, i) => 4 + i * 2);
    let step = 0;
    state.flapTimer = setInterval(() => {
      step++;
      let done = true;
      tiles.forEach((t, i) => {
        if (step < stops[i]) {
          done = false;
          setTile(t, FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)]);
        } else if (step === stops[i]) {
          setTile(t, target[i]);
        } else return;
        t.classList.remove('is-flip');
        void t.offsetWidth; // 애니메이션 재시작
        t.classList.add('is-flip');
      });
      if (done && step > Math.max(...stops)) clearInterval(state.flapTimer);
    }, 70);
  };

  const setBoard = (region, n, open) => {
    els.count.textContent = String(n).padStart(2, '0');
    els.status.textContent = open ? '탑승 중' : '준비 중';
    els.status.classList.toggle('is-open', open);
    if (region) els.announce.textContent = open ? `${region}행, 갈 만한 곳 ${n}곳` : `${region}행은 준비 중이에요`;
  };

  // ── 탭 ──
  const renderTabs = () => {
    els.tabs.innerHTML = '';
    state.regions.forEach((region, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab';
      b.id = `tab-${i}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'tickets');
      b.dataset.region = region;
      b.innerHTML = `<span>${escapeHtml(region)}</span><span class="tab__n" aria-label="${countIn(region)}곳">${countIn(region)}</span>`;
      b.addEventListener('click', () => select(region, true));
      els.tabs.appendChild(b);
    });
    els.tabs.addEventListener('keydown', onTabKey);
  };

  const onTabKey = (e) => {
    const tabs = [...els.tabs.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const t = tabs[(next + tabs.length) % tabs.length];
    t.focus();
    select(t.dataset.region, false);
  };

  // ── 카드 ──
  const arrow = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const ticketHtml = (p, i, total) => `
    <article class="ticket" style="--i:${i}" aria-label="${escapeHtml(p.name)}">
      <div class="ticket__main">
        <div class="ticket__no"><span>No. <b>${String(i + 1).padStart(2, '0')}</b> / ${String(total).padStart(2, '0')}</span><span>${escapeHtml(p.region)}행</span></div>
        <h2 class="ticket__name">${escapeHtml(p.name)}</h2>
        <p class="ticket__desc">${escapeHtml(p.desc)}</p>
      </div>
      <div class="ticket__stub">
        <span class="stamp">${escapeHtml(p.kind)}</span>
        <a class="source" href="${safeUrl(p.source)}" target="_blank" rel="noopener">출처 ${arrow}<span class="sr-only">(새 탭)</span></a>
      </div>
    </article>`;

  const emptyHtml = (region) => `
    <div class="notice">
      <svg class="notice__plane" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="12" fill="#f8f8f8"/>
        <path d="M10 27l28-11-9 19-5-7-14-1z" fill="none" stroke="#000b1d" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M24 28l14-12" stroke="#3b63fb" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
      <h2>${escapeHtml(region)}행은 운항 준비 중</h2>
      <p>아직 등록된 장소가 없어요. 곧 채워질 예정이에요.</p>
    </div>`;

  const renderTickets = (region) => {
    const list = state.places.filter((p) => p.region === region);
    els.tickets.setAttribute('aria-labelledby', `tab-${state.regions.indexOf(region)}`);
    els.tickets.innerHTML = list.length ? list.map((p, i) => ticketHtml(p, i, list.length)).join('') : emptyHtml(region);
    if (!reduceMotion.matches) els.tickets.querySelectorAll('.ticket').forEach((t) => t.classList.add('is-in'));
  };

  // ── 선택 ──
  const select = (region, fromClick) => {
    if (region === state.current) return;
    state.current = region;
    els.tabs.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t.dataset.region === region;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && fromClick) t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
    const n = countIn(region);
    flipTo(region);
    setBoard(region, n, n > 0);
    renderTickets(region);
  };

  // ── 유틸 ──
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function safeUrl(u) {
    try { const url = new URL(u); return /^https?:$/.test(url.protocol) ? escapeHtml(url.href) : '#'; } catch { return '#'; }
  }

  // ── 시작 ──
  const init = async () => {
    showSkeleton();
    try {
      const res = await fetch('data/places.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.regions = Array.isArray(data.regions) ? data.regions : [];
      state.places = Array.isArray(data.places) ? data.places : [];
    } catch (err) {
      console.warn('[떠나보드] places.json 을 읽지 못했습니다:', err.message);
      showLoadError();
      return;
    }
    if (!state.regions.length) { showLoadError(); return; }
    state.tileCount = Math.max(3, ...state.regions.map((r) => [...r].length));
    buildTiles();
    renderTabs();
    select(state.regions[0], false);
  };

  init();
})();
