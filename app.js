// 떠나보드 — data/places.json 을 읽어 짐보·출발 안내판·추천·탑승권·차트·출처를 그린다.
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const els = {
    tabs: $('#tabs'), flaps: $('#flaps'), count: $('#count'), status: $('#status'), announce: $('#announce'),
    clock: $('#clock'), stage: $('#buddy-stage'), bubble: $('#bubble'), spotlight: $('#spotlight'),
    filters: $('#filters'), list: $('#ticket-list'), panel: $('#panel'), chart: $('#chart'),
    chartBody: $('#chart-table tbody'), sources: $('#source-chips'), sourcesLead: $('#sources-lead'),
    tooltip: $('#tooltip'),
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const FLAP_CHARS = '가나다라마바사아자차카타파하서부강제울산주해';
  const INK = '#000b1d';

  // 표현용 매핑(데이터 아님): 정해지지 않은 지역·종류는 기본값으로 그린다.
  const TINTS = { 서울: '#ffe3ec', 부산: '#ddf0ff', 강릉: '#fff1d6', 제주: '#e3f7e8' };
  const OUTFITS = { 서울: 'gat', 부산: 'shades', 강릉: 'coffee' };
  const KIND_ICON = { 궁궐: 'roof', 정자: 'roof', 고택: 'roof', 사찰: 'roof', 유적: 'roof', 마을: 'house', 바다: 'wave', 산: 'mountain', 전망대: 'tower', 공원: 'tree', 박물관: 'museum', 시장: 'market', 거리: 'cup' };

  const state = { regions: [], places: [], current: null, kind: '전체', indoorOnly: false, tileCount: 3, flapTimer: null };

  // ── 유틸 ──
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x : null; } catch { return null; } };
  const host = (u) => { const x = safeUrl(u); return x ? x.hostname.replace(/^www\./, '') : '출처 없음'; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const inRegion = (r) => state.places.filter((p) => p.region === r);
  const kindsOf = (list) => list.reduce((m, p) => (m.set(p.kind, (m.get(p.kind) || 0) + 1), m), new Map());
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // ── 시계 ──
  const tickClock = () => { const d = new Date(); els.clock.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  tickClock(); setInterval(tickClock, 30000);

  // ── 짐보 (오리지널 캐릭터, 인라인 SVG) ──
  const OUTFIT_SVG = {
    gat: `<g class="jimbo__outfit">
      <path d="M78 57 L83 22 Q100 15 117 22 L122 57 Z" fill="${INK}"/>
      <rect x="81" y="43" width="38" height="6" rx="3" fill="#3b63fb"/>
      <ellipse cx="100" cy="58" rx="68" ry="9" fill="${INK}"/>
      <path d="M64 60 Q60 92 70 118" stroke="${INK}" stroke-width="2.5" fill="none" stroke-dasharray="2 4" stroke-linecap="round"/>
    </g>`,
    shades: `<g class="jimbo__outfit">
      <rect x="64" y="89" width="32" height="20" rx="8" fill="${INK}"/>
      <rect x="104" y="89" width="32" height="20" rx="8" fill="${INK}"/>
      <path d="M96 96 h8" stroke="${INK}" stroke-width="4"/>
      <path d="M70 94 l8 0" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <path d="M110 94 l8 0" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    </g>`,
    coffee: `<g class="jimbo__outfit">
      <path d="M154 124 Q170 124 168 112" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M156 84 H186 L182 116 H160 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="158" y="96" width="26" height="10" fill="#c58b5a"/>
      <rect x="152" y="77" width="38" height="8" rx="4" fill="${INK}"/>
      <path d="M165 70 q-4 -6 0 -12 M175 70 q-4 -6 0 -12" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>
    </g>`,
  };

  const jimboSvg = ({ region = '', outfit = '', sleeping = false } = {}) => {
    const initial = esc([...region][0] || '?');
    const eyes = sleeping
      ? `<path d="M74 101 q8 7 16 0 M110 101 q8 7 16 0" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
      : `<g class="jimbo__eyes"><circle cx="82" cy="100" r="7.5" fill="${INK}"/><circle cx="118" cy="100" r="7.5" fill="${INK}"/><circle cx="84.5" cy="97" r="2.6" fill="#fff"/><circle cx="120.5" cy="97" r="2.6" fill="#fff"/></g>`;
    const zzz = sleeping
      ? `<g class="jimbo__zzz" fill="${INK}" font-family="Source Sans 3, sans-serif" font-weight="900"><text x="146" y="56" font-size="20">Z</text><text x="162" y="40" font-size="15">z</text><text x="174" y="27" font-size="12">z</text></g>`
      : '';
    return `<svg viewBox="0 0 200 200" role="presentation">
      <ellipse cx="100" cy="184" rx="50" ry="7" fill="${INK}" opacity=".12"/>
      <g class="jimbo"><g class="jimbo__hop"><g class="jimbo__float">
        <path d="M80 62 V48 a10 10 0 0 1 10 -10 h20 a10 10 0 0 1 10 10 V62" fill="none" stroke="${INK}" stroke-width="5"/>
        <path d="M82 47 L58 62" stroke="${INK}" stroke-width="2.5"/>
        <g transform="rotate(-12 44 78)"><rect x="30" y="60" width="30" height="36" rx="6" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="45" cy="68" r="3" fill="${INK}"/><text x="45" y="89" text-anchor="middle" font-family="Noto Sans KR, sans-serif" font-weight="700" font-size="14" fill="${INK}">${initial}</text></g>
        <rect x="68" y="152" width="16" height="22" rx="7" fill="${INK}"/><rect x="116" y="152" width="16" height="22" rx="7" fill="${INK}"/>
        <rect x="45" y="60" width="110" height="100" rx="28" fill="#ffc93c"/>
        <rect x="45" y="128" width="110" height="13" fill="#3b63fb"/>
        <rect x="45" y="60" width="110" height="100" rx="28" fill="none" stroke="${INK}" stroke-width="5"/>
        <path d="M60 76 q6 -6 14 -6" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/>
        <ellipse cx="66" cy="116" rx="9" ry="5.5" fill="#ff8fa3" opacity=".9"/><ellipse cx="134" cy="116" rx="9" ry="5.5" fill="#ff8fa3" opacity=".9"/>
        ${eyes}
        <path d="${sleeping ? 'M96 115 q4 3 8 0' : 'M92 112 q8 8 16 0'}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>
        ${OUTFIT_SVG[outfit] || ''}
        ${zzz}
      </g></g></g>
    </svg>`;
  };

  const drawBuddy = (region, n, hop) => {
    els.stage.innerHTML = jimboSvg({ region, outfit: n ? OUTFITS[region] : '', sleeping: n === 0 });
    els.bubble.textContent = n ? `${region}행 ${n}곳, 같이 가자!` : `${region}행은 아직 준비 중… 쿨쿨`;
    if (!reduceMotion.matches) {
      restart(els.bubble, 'is-pop');
      if (hop) restart(els.stage.querySelector('.jimbo'), 'is-hop');
    }
  };

  // ── 종류 아이콘 ──
  const KIND_GLYPH = {
    roof: `<path d="M12 30 Q32 12 52 30 Z" fill="${INK}"/><rect x="18" y="30" width="28" height="4" fill="${INK}"/><rect x="20" y="34" width="5" height="14" fill="#c2402f"/><rect x="39" y="34" width="5" height="14" fill="#c2402f"/><rect x="16" y="48" width="32" height="4" rx="2" fill="${INK}"/>`,
    house: `<path d="M16 34 L32 20 L48 34 V48 H16 Z" fill="#ffc93c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="28" y="36" width="8" height="12" rx="2" fill="${INK}"/>`,
    wave: `<path d="M10 30 q6 -6 11 0 t11 0 t11 0 t11 0" stroke="#3b63fb" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M10 40 q6 -6 11 0 t11 0 t11 0 t11 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="44" cy="18" r="5" fill="#ffc93c" stroke="${INK}" stroke-width="2.5"/>`,
    mountain: `<path d="M8 48 L26 20 L36 34 L42 26 L56 48 Z" fill="#7bc47f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M22 26 L26 20 L30 26 Z" fill="#fff"/>`,
    tower: `<path d="M32 10 V18" stroke="${INK}" stroke-width="3"/><rect x="24" y="18" width="16" height="10" rx="4" fill="#3b63fb" stroke="${INK}" stroke-width="3"/><path d="M28 28 L26 50 H38 L36 28" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M14 52 H50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    tree: `<circle cx="32" cy="26" r="14" fill="#7bc47f" stroke="${INK}" stroke-width="3"/><rect x="29" y="38" width="6" height="12" fill="${INK}"/><path d="M16 52 H48" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    museum: `<path d="M12 24 L32 12 L52 24 Z" fill="${INK}"/><path d="M18 28 V46 M27 28 V46 M37 28 V46 M46 28 V46" stroke="${INK}" stroke-width="4"/><rect x="12" y="46" width="40" height="5" rx="2" fill="${INK}"/>`,
    market: `<path d="M12 22 H52 L48 32 H16 Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M22 22 L20 32 M32 22 V32 M42 22 L44 32" stroke="#c2402f" stroke-width="4"/><rect x="16" y="32" width="32" height="18" fill="#ffc93c" stroke="${INK}" stroke-width="3"/><circle cx="26" cy="40" r="3" fill="#3b63fb"/><circle cx="38" cy="40" r="3" fill="#c2402f"/>`,
    cup: `<path d="M18 22 H42 L39 48 H21 Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="20" y="30" width="20" height="8" fill="#c58b5a"/><rect x="15" y="16" width="30" height="7" rx="3" fill="${INK}"/><path d="M42 28 q8 0 6 8 q-2 4 -7 4" stroke="${INK}" stroke-width="3" fill="none"/>`,
    pin: `<path d="M32 50 C22 38 18 32 18 26 a14 14 0 0 1 28 0 c0 6 -4 12 -14 24 Z" fill="#3b63fb" stroke="${INK}" stroke-width="3"/><circle cx="32" cy="26" r="5" fill="#fff"/>`,
  };
  const kindIcon = (kind, cls) =>
    `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#fff" stroke="${INK}" stroke-width="3"/>${KIND_GLYPH[KIND_ICON[kind] || 'pin']}</svg>`;

  // ── 출발 안내판 ──
  const buildTiles = () => {
    els.flaps.innerHTML = '';
    for (let i = 0; i < state.tileCount; i++) {
      const t = document.createElement('span');
      t.className = 'tile tile--blank'; t.textContent = '·';
      els.flaps.appendChild(t);
    }
  };
  const setTile = (t, ch) => { t.classList.toggle('tile--blank', ch === ' '); t.textContent = ch === ' ' ? '·' : ch; };
  const flipTo = (word) => {
    clearInterval(state.flapTimer);
    const target = [...word.padEnd(state.tileCount, ' ')].slice(0, state.tileCount);
    const tiles = [...els.flaps.children];
    if (reduceMotion.matches) { tiles.forEach((t, i) => setTile(t, target[i])); return; }
    const stops = tiles.map((_, i) => 4 + i * 2);
    let step = 0;
    state.flapTimer = setInterval(() => {
      step++;
      tiles.forEach((t, i) => {
        if (step < stops[i]) setTile(t, FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)]);
        else if (step === stops[i]) setTile(t, target[i]);
        else return;
        restart(t, 'is-flip');
      });
      if (step > Math.max(...stops)) clearInterval(state.flapTimer);
    }, 70);
  };
  const setBoard = (region, n) => {
    els.count.textContent = pad2(n);
    els.status.textContent = n ? '탑승 중' : '준비 중';
    els.status.classList.toggle('is-open', n > 0);
    els.announce.textContent = n ? `${region}행, 갈 만한 곳 ${n}곳` : `${region}행은 준비 중이에요`;
  };

  // ── 탭 ──
  const renderTabs = () => {
    els.tabs.innerHTML = state.regions.map((r, i) =>
      `<button type="button" class="tab" role="tab" id="tab-${i}" aria-controls="panel" data-region="${esc(r)}">
        <span>${esc(r)}</span><span class="tab__n" aria-label="${inRegion(r).length}곳">${inRegion(r).length}</span></button>`).join('');
    els.tabs.addEventListener('click', (e) => { const b = e.target.closest('[role="tab"]'); if (b) select(b.dataset.region, { hop: true }); });
    els.tabs.addEventListener('keydown', (e) => {
      const tabs = [...els.tabs.querySelectorAll('[role="tab"]')];
      const i = tabs.indexOf(document.activeElement);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (i < 0 || next === undefined) return;
      e.preventDefault();
      const t = tabs[(next + tabs.length) % tabs.length];
      t.focus(); select(t.dataset.region, { hop: true });
    });
  };

  // ── ③ 스포트라이트 ──
  const arrow = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const sourceLink = (p) => {
    const u = safeUrl(p.source);
    return u ? `<a class="source" href="${esc(u.href)}" target="_blank" rel="noopener">출처 ${arrow}<span class="sr-only">(${esc(host(p.source))}, 새 탭)</span></a>` : '';
  };
  // 실내만 (이슈 #2): 켜져 있으면 indoor 가 true 인 장소만 본다
  const shown = (list) => (state.indoorOnly ? list.filter((p) => p.indoor === true) : list);

  // 사진: http(s) 주소나 저장소 안의 images/*.svg 만 쓴다. 못 불러오면 종류 아이콘이 그대로 보인다.
  const photoUrl = (p) => (/^images\/[\w.-]+\.svg$/.test(p.image || '') ? p.image : (safeUrl(p.image)?.href || ''));
  const photo = (p, cls) => { const u = photoUrl(p); return u ? `<img class="${cls}" src="${esc(u)}" alt="${esc(p.name)} 사진" loading="lazy" decoding="async">` : ''; };
  document.addEventListener('error', (e) => { if (e.target.matches?.('.photo')) e.target.remove(); }, true);

  const renderSpotlight = (list) => {
    if (!list.length) { els.spotlight.innerHTML = ''; return; }
    const p = list[0];
    els.spotlight.innerHTML = `
      <article class="spotlight" aria-label="짐보의 첫 추천: ${esc(p.name)}">
        <div class="spotlight__art">${kindIcon(p.kind, '')}${photo(p, 'photo spotlight__photo')}<span class="spotlight__badge">짐보 PICK</span></div>
        <div class="spotlight__body">
          <span class="spotlight__no">No. <b>01</b> / ${pad2(list.length)} · ${esc(p.region)}행</span>
          <h3 class="spotlight__name">${esc(p.name)}</h3>
          <p class="spotlight__desc">${esc(p.desc)}</p>
          <div class="spotlight__foot"><span class="stamp">${esc(p.kind)}</span>${sourceLink(p)}</div>
        </div>
      </article>`;
    if (!reduceMotion.matches) els.spotlight.firstElementChild.classList.add('is-in');
  };

  // ── ④ 필터 칩 + 탑승권 ──
  const renderFilters = (list) => {
    if (!list.length) { els.filters.innerHTML = ''; return; }
    const indoorN = list.filter((p) => p.indoor === true).length;
    const vis = shown(list);
    const chips = [['전체', vis.length], ...kindsOf(vis)];
    els.filters.innerHTML = `<button type="button" class="chip chip--rain" data-indoor aria-pressed="${state.indoorOnly}">☔ 실내만 <small>${indoorN}</small></button>` + chips.map(([k, n]) =>
      `<button type="button" class="chip" data-kind="${esc(k)}" aria-pressed="${k === state.kind}">${esc(k)} <small>${n}</small></button>`).join('');
  };
  els.filters.addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    if (c.hasAttribute('data-indoor')) { state.indoorOnly = !state.indoorOnly; state.kind = '전체'; }
    else state.kind = c.dataset.kind;
    const list = inRegion(state.current);
    renderSpotlight(shown(list)); renderFilters(list); renderTickets(list);
  });

  const ticketHtml = (p, no, total, i) => `
    <article class="ticket" style="--i:${i}" aria-label="${esc(p.name)}">
      ${photo(p, 'photo ticket__photo')}
      <div class="ticket__main">
        <div class="ticket__no"><span>No. <b>${pad2(no)}</b> / ${pad2(total)}</span><span>${esc(p.region)}행</span></div>
        <h3 class="ticket__name">${esc(p.name)}</h3>
        ${kindIcon(p.kind, 'ticket__icon')}
        <p class="ticket__desc">${esc(p.desc)}</p>
      </div>
      <div class="ticket__stub"><span class="stamp">${esc(p.kind)}</span>${sourceLink(p)}</div>
    </article>`;

  const renderTickets = (all) => {
    const list = shown(all);
    if (all.length && !list.length) {
      els.list.innerHTML = `<div class="notice" style="grid-column:1/-1"><h3>${esc(state.current)}에는 실내 장소가 아직 없어요</h3><p>'☔ 실내만'을 한 번 더 누르면 모든 장소가 다시 보여요.</p></div>`;
      return;
    }
    if (!list.length) {
      els.list.innerHTML = `<div class="notice" style="grid-column:1/-1">
        <div class="notice__buddy">${jimboSvg({ region: state.current, sleeping: true })}</div>
        <h3>${esc(state.current)}행은 운항 준비 중</h3>
        <p>아직 등록된 장소가 없어요. 곧 채워질 예정이에요.</p></div>`;
      return;
    }
    const rest = list.map((p, idx) => ({ p, no: idx + 1 })).slice(1)
      .filter(({ p }) => state.kind === '전체' || p.kind === state.kind);
    els.list.innerHTML = rest.length
      ? rest.map(({ p, no }, i) => ticketHtml(p, no, list.length, i)).join('')
      : `<div class="notice" style="grid-column:1/-1"><h3>${state.indoorOnly && state.kind === '전체' ? '실내 장소는' : '이 종류는'} 위 추천 한 곳뿐이에요</h3><p>다른 칩을 눌러 보세요.</p></div>`;
    if (!reduceMotion.matches) els.list.querySelectorAll('.ticket').forEach((t) => t.classList.add('is-in'));
  };

  // ── ⑤ 차트 ──
  const renderChart = () => {
    const rows = state.regions.map((r) => ({ r, list: inRegion(r) }));
    const max = Math.max(1, ...rows.map((x) => x.list.length));
    els.chart.innerHTML = rows.map(({ r, list }) => `
      <button type="button" class="bar${list.length ? '' : ' is-zero'}" data-region="${esc(r)}"
        data-kinds="${esc([...kindsOf(list)].map(([k, n]) => `${k} ${n}`).join(' · ') || '아직 없음')}"
        aria-label="${esc(r)} ${list.length}곳, 눌러서 ${esc(r)} 선택">
        <span class="bar__name">${esc(r)}</span>
        <span class="bar__track"><span class="bar__fill" data-w="${(list.length / max) * 100}"></span></span>
        <span class="bar__val">${list.length}<small>곳${list.length ? '' : ' · 준비 중'}</small></span>
      </button>`).join('') +
      `<div class="chart__axis" aria-hidden="true"><span></span><span><span>0</span><span>${max}곳</span></span><span></span></div>`;
    els.chartBody.innerHTML = rows.map(({ r, list }) =>
      `<tr><td>${esc(r)}</td><td>${list.length}</td><td>${esc([...kindsOf(list)].map(([k, n]) => `${k} ${n}`).join(', ') || '없음')}</td></tr>`).join('');

    // 막대는 처음 그린 직후 자라난다(스크롤 여부와 관계없이 항상 값이 보이게).
    const grow = () => els.chart.querySelectorAll('.bar__fill').forEach((f) => { f.style.width = `${f.dataset.w}%`; });
    if (reduceMotion.matches) grow(); else requestAnimationFrame(() => requestAnimationFrame(grow));

    const show = (bar, x, y) => {
      els.tooltip.innerHTML = `<b>${esc(bar.dataset.region)} · ${bar.querySelector('.bar__val').firstChild.textContent}곳</b>${esc(bar.dataset.kinds)}`;
      els.tooltip.hidden = false;
      const w = els.tooltip.offsetWidth, h = els.tooltip.offsetHeight;
      els.tooltip.style.left = `${Math.min(window.innerWidth - w - 8, Math.max(8, x + 14))}px`;
      els.tooltip.style.top = `${Math.max(8, y - h - 12)}px`;
    };
    const hide = () => { els.tooltip.hidden = true; };
    els.chart.addEventListener('pointermove', (e) => { const b = e.target.closest('.bar'); b ? show(b, e.clientX, e.clientY) : hide(); });
    els.chart.addEventListener('pointerleave', hide);
    els.chart.addEventListener('focusin', (e) => { const b = e.target.closest('.bar'); if (b) { const r = b.getBoundingClientRect(); show(b, r.left + r.width / 2, r.top); } });
    els.chart.addEventListener('focusout', hide);
    els.chart.addEventListener('click', (e) => {
      const b = e.target.closest('.bar'); if (!b) return;
      hide(); select(b.dataset.region, { hop: true });
      document.getElementById('board-section').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  };

  // ── ⑦ 출처 노트 + 숫자 요약 ──
  const renderSources = () => {
    const by = new Map();
    state.places.forEach((p) => { const h = host(p.source); if (!by.has(h)) by.set(h, { n: 0, origin: safeUrl(p.source)?.origin }); by.get(h).n++; });
    const list = [...by].sort((a, b) => b[1].n - a[1].n);
    els.sourcesLead.textContent = `장소 ${state.places.length}곳을 ${list.length}개 사이트에서 모았어요. 장소별 출처는 각 탑승권에 있어요.`;
    els.sources.innerHTML = list.map(([h, { n, origin }]) =>
      `<li>${origin ? `<a href="${esc(origin)}" target="_blank" rel="noopener">${esc(h)} <small>${n}곳</small></a>` : `<span>${esc(h)} <small>${n}곳</small></span>`}</li>`).join('');
    const set = (k, v) => { const el = document.querySelector(`[data-stat="${k}"]`); if (el) el.textContent = v; };
    set('regions', state.regions.length); set('places', state.places.length); set('sources', list.length);
  };

  // ── 선택 ──
  const select = (region, { hop = false } = {}) => {
    if (region === state.current) return;
    state.current = region; state.kind = '전체';
    const list = inRegion(region);
    document.body.style.setProperty('--tint', TINTS[region] || '#f8f8f8');
    els.tabs.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t.dataset.region === region;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      if (on) { els.panel.setAttribute('aria-labelledby', t.id); if (hop) t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    });
    els.chart.querySelectorAll('.bar').forEach((b) => b.classList.toggle('is-current', b.dataset.region === region));
    flipTo(region); setBoard(region, list.length); drawBuddy(region, list.length, hop);
    renderSpotlight(shown(list)); renderFilters(list); renderTickets(list);
  };

  // ── 시작 ──
  const showLoadError = () => {
    els.tabs.hidden = true;
    els.stage.innerHTML = jimboSvg({ sleeping: true });
    els.bubble.textContent = '앗, 짐을 못 찾았어요!';
    els.list.innerHTML = `<div class="notice" role="alert" style="grid-column:1/-1">
      <h3>장소 데이터를 불러오지 못했어요</h3>
      <p>파일을 더블클릭해서 열면 브라우저가 <code>data/places.json</code>을 읽지 못해요.
      이 폴더에서 <code>python3 -m http.server 8000</code>을 실행한 뒤 <code>http://localhost:8000</code>으로 열어 주세요.</p></div>`;
  };

  const init = async () => {
    els.stage.innerHTML = jimboSvg({});
    els.list.innerHTML = '<div class="ghost"></div><div class="ghost"></div><div class="ghost"></div>';
    try {
      const res = await fetch('data/places.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.regions = Array.isArray(data.regions) ? data.regions : [];
      state.places = Array.isArray(data.places) ? data.places : [];
    } catch (err) {
      console.warn('[떠나보드] places.json 을 읽지 못했습니다:', err.message);
      showLoadError(); return;
    }
    if (!state.regions.length) { showLoadError(); return; }
    state.tileCount = Math.max(3, ...state.regions.map((r) => [...r].length));
    buildTiles(); renderTabs(); renderChart(); renderSources();
    select(state.regions[0]);
  };
  init();
})();
