/* 난제도감 — 화면 로직 (zero-build 바닐라).
 * 라우팅: location.hash. #/today #/dex #/map #/lesson #/me #/p/<id> #/c/<collection> #/g/<solved|disputed|open>
 * 주소에 ?in=app 이 붙으면 다른 앱(슥터디 수학)의 화면 안이다. 탭바·상단바를 감추고 뒤로 가기는 그 앱이 맡는다.
 */
(function () {
  'use strict';

  var STORE_KEY = 'nanje-dogam/state';
  var EMBED = /[?&]in=app\b/.test(location.search);
  if (EMBED) document.documentElement.classList.add('embed');
  var P = window.PROBLEMS, M = window.META, IDX = window.INDEX_CORPUS;
  var state = fill(load());
  function fill(s) {
    if (!s.read) s.read = {};
    if (!s.fav) s.fav = {};
    if (!s.notes) s.notes = {};
    if (!s.filter) s.filter = { field: '', status: '', entry: '', q: '' };
    return s;
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('save 실패(용량?):', e.message); }
    toHost({ nanje: 'save', data: JSON.stringify(state) });
  }
  // 슥터디 안에서는 기록을 슥터디가 보관한다. iOS 는 앱 안에 끼운 다른 사이트의 localStorage·IndexedDB 를 앱을 끄면 지운다.
  // 'ready' 를 보내면 슥터디가 보관하던 것을 'state' 로 준다. 받기 전에는 보내지 않는다(빈 기록으로 덮지 않게)
  var host = '';
  function toHost(m) { if (host) window.parent.postMessage(m, host); }
  if (EMBED) window.addEventListener('message', function (e) {
    if (host || e.source !== window.parent || !/^(capacitor|https?):\/\/localhost(:\d+)?$/.test(e.origin) || !e.data || e.data.nanje !== 'state') return;
    host = e.origin;
    try { if (e.data.data) state = fill(JSON.parse(e.data.data)); } catch (er) { console.warn('기록 읽기 실패:', er.message); }
    window.Pad.useHost(toHost, e.data.ink || {});
    render();
  });

  var TABS = [
    { id: 'today',  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 21 20H3Z"/></svg>', label: '오늘' },
    { id: 'dex',    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>', label: '도감' },
    { id: 'map',    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 8 16 6M7 9l4 8M17 8l-4 9"/><circle cx="6" cy="8" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="19" r="2"/></svg>', label: '지도' },
    { id: 'lesson', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v11H3zM8 20l4-4 4 4"/></svg>', label: '수업' },
    { id: 'me',     icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>', label: '나' },
  ];

  // ── 유틸 ──
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function isOpen(p) { return p.status !== 'solved'; }
  function yearText(y) { return y < 0 ? '기원전 ' + (-y) + '년' : y + '년'; }
  function ageOf(p) {
    var end = p.status === 'solved' && p.solved ? p.solved : new Date().getFullYear();
    return end - p.posed;
  }
  function money(b) {
    if (!b) return '';
    if (b.cur === 'USD') return '$' + b.amount.toLocaleString('en-US');
    return b.amount.toLocaleString('ko-KR') + b.cur;
  }
  // 날짜 시드 — 서버 없이 모든 기기에서 같은 값 (메모리: 절차생성이면 날짜 시드로 충분)
  function daySeed(d) {
    d = d || new Date();
    var key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    return (key % 2147483647 * 48271) % 2147483647;
  }
  function todayPick() {
    var pool = P.filter(function (p) { return isOpen(p) && window.FIG.has(p.id); }); // 첫 화면은 그림이 주인공이라 그림이 있는 문제에서 고른다
    return pool[daySeed() % pool.length];
  }

  // ── 공통 조각 ──
  // 세 갈래(#/g/). 연속체 가설은 '답을 정할 수 없음'까지 증명돼 끝난 문제라 풀린 쪽에 둔다.
  var GROUPS = [
    { id: 'solved', label: '풀린 문제', has: function (p) { return p.status === 'solved' || p.status === 'independent'; },
      sort: function (a, b) { return (a.status === 'independent') - (b.status === 'independent') || a.entry - b.entry; } },
    { id: 'disputed', label: '검증 중', has: function (p) { return p.status === 'disputed'; }, sort: byClaimed },
    { id: 'open', label: '안 풀린 문제', has: function (p) { return p.status === 'open' || p.status === 'partial'; },
      sort: function (a, b) { return a.entry - b.entry; } },
  ];
  function groupList(g) { return P.filter(g.has).sort(g.sort); }
  function byClaimed(a, b) { return (b.claimed || '').localeCompare(a.claimed || ''); } // claimed = 최근 주장 공개일

  /* 폰(600px 미만)은 한 화면에 한 내용만 보인다. html.mob 이 붙고, 목록은 한 장씩 넘기는 deck,
     상세·수업은 아래 막대(stepbar)로 옮겨 다니는 장이 된다. */
  var MQ = window.matchMedia('(max-width: 599px)');
  function mob() { return MQ.matches; }
  function rows(list) {
    return '<div class="rows">' + list.map(function (p) {
      return '<a class="row" href="#/p/' + p.id + '"><b>' + esc(p.ko) + '</b>' + stateLine(p) + '</a>';
    }).join('') + '</div>';
  }
  function deck(list, intro) {
    return '<div class="deckwrap"><div class="deck" id="deck">' + (intro ? '<section class="slide intro">' + intro + '</section>' : '')
      + list.map(function (p) {
        var has = window.FIG.has(p.id);
        return '<section class="slide" data-id="' + p.id + '">' + (has ? window.FIG.svg(p.id) : '<p class="ask">' + esc(p.oneline) + '</p>')
          + stateLine(p) + '<h3>' + esc(p.ko) + '</h3>' + (has ? '<p>' + esc(p.oneline) + '</p>' : '')
          + '<div class="pcard-foot">' + esc(M.fields[p.field].label) + ' · ' + yearText(p.posed) + ' 제기'
          + (p.status === 'solved' ? ' · ' + p.solved + '년 ' + esc(p.solvedBy) : '') + (p.bounty ? ' · 상금 ' + money(p.bounty) : '')
          + (state.read[p.id] ? ' · 읽음' : '') + '</div></section>';
      }).join('') + '</div>'
      + '<div class="stepbar"><button class="btn ghost" data-d="-1" aria-label="앞 문제">←</button><a class="btn" id="deckgo"></a><button class="btn ghost" data-d="1" aria-label="다음 문제">→</button></div></div>';
  }
  var deckPos = {};   // 문제를 보고 돌아오면 보던 장으로
  function bindDeck() {
    var d = document.getElementById('deck');
    if (!d) return;
    var key = location.hash + JSON.stringify(state.filter), n = d.children.length, go = document.getElementById('deckgo'), cur = -1;
    function show(i) {
      if (i === cur) return;
      cur = i; deckPos[key] = i;
      var id = d.children[i].getAttribute('data-id'), off = d.children[0].hasAttribute('data-id') ? 1 : 0;
      go.textContent = id ? '펼쳐 보기  ' + (i + off) + ' / ' + (n - 1 + off) : '문제 ' + (n - 1) + '개 보기';
      if (id) go.href = '#/p/' + id; else go.removeAttribute('href');
      d.parentNode.querySelectorAll('[data-d]').forEach(function (b) { b.disabled = b.getAttribute('data-d') < 0 ? i === 0 : i === n - 1; });
    }
    function move(i) { d.scrollTo({ left: i * d.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    d.parentNode.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { move(Math.max(0, Math.min(n - 1, cur + +b.getAttribute('data-d')))); }; });
    go.onclick = function () { if (!go.hasAttribute('href')) move(1); };
    d.onclick = function (e) { var s = e.target.closest('[data-id]'); if (s) location.hash = '#/p/' + s.getAttribute('data-id'); };
    d.onscroll = function () { show(Math.max(0, Math.min(n - 1, Math.round(d.scrollLeft / d.clientWidth)))); };
    d.scrollLeft = (deckPos[key] || 0) * d.clientWidth;
    show(Math.min(n - 1, deckPos[key] || 0));
  }
  // 장 이동 막대: 앞 / 고르기 / 다음
  function stepbar(names, cur) {
    return '<div class="stepbar" id="stepbar"><button class="btn ghost" data-d="-1" aria-label="앞으로"' + (cur ? '' : ' disabled') + '>←</button>'
      + '<select aria-label="볼 내용">' + names.map(function (t, i) { return '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + (i + 1) + '/' + names.length + '  ' + esc(t) + '</option>'; }).join('') + '</select>'
      + '<button class="btn" data-d="1"' + (cur < names.length - 1 ? '' : ' disabled') + '>다음</button></div>';
  }
  function bindStepbar(cur, go) {
    var b = document.getElementById('stepbar');
    b.querySelector('select').onchange = function (e) { go(+e.target.value); };
    b.querySelectorAll('[data-d]').forEach(function (x) { x.onclick = function () { go(cur + +x.getAttribute('data-d')); }; });
  }

  function cards(list) { return '<div class="cardgrid">' + list.map(card).join('') + '</div>'; }

  // 얼마나 버텼나. 주황(.q)은 아직 안 풀린 문제에만 쓴다.
  function stateLine(p) {
    var t = p.status === 'solved' ? ageOf(p) + '년 만에 풀림' : p.status === 'independent' ? '답을 정할 수 없음이 증명됨'
      : p.status === 'disputed' ? '해결 주장 검증 중' : ageOf(p) + '년째 미해결' + (p.status === 'partial' ? ' · 부분 결과 있음' : '');
    return '<span class="state' + (p.status === 'solved' || p.status === 'independent' ? '' : ' q') + '">' + t + '</span>';
  }

  // 그림이 없는 문제는 그림 자리에 질문을 크게 적는다.
  function card(p) {
    var f = M.fields[p.field], has = window.FIG.has(p.id);
    return '<a class="pcard" href="#/p/' + p.id + '">'
      + (has ? window.FIG.svg(p.id) : '<p class="ask">' + esc(p.oneline) + '</p>')
      + '<h3>' + esc(p.ko) + '</h3>' + stateLine(p)
      + (has ? '<p>' + esc(p.oneline) + '</p>' : '')
      + '<div class="pcard-foot">' + esc(f.label) + ' · ' + yearText(p.posed) + ' 제기'
      + (p.status === 'solved' ? ' · ' + p.solved + '년 ' + esc(p.solvedBy) : '')
      + (p.bounty ? ' · 상금 ' + money(p.bounty) : '') + (state.read[p.id] ? ' · 읽음' : '') + '</div>'
      + '</a>';
  }

  // ── 버틴 시간 ── 문제 하나가 선 하나. 제기된 해에서 시작해 풀린 해(점)나 올해에서 끝난다.
  var NOW = new Date().getFullYear();
  function endOf(p) { return p.status === 'solved' ? p.solved : p.status === 'independent' ? 1963 : NOW; } // 연속체 가설: 1963년 코언
  // 그림 목록 ↔ 버틴 시간. 도감과 세 갈래 목록이 같이 쓴다.
  function viewSeg() {
    var v = viewOf(), b = function (k, val, label) { return '<button data-v="' + val + '"' + (v === k ? ' class="on" aria-current="true"' : '') + '>' + label + '</button>'; };
    return '<div class="seg" id="dexview">' + (mob() ? b('one', 'one', '한 장씩') + b('fig', 'grid', '모아 보기') : b('fig', 'fig', '그림')) + b('span', 'span', '버틴 시간') + '</div>';
  }
  function bindView() {
    document.querySelectorAll('#dexview button').forEach(function (b) {
      b.addEventListener('click', function () { state.dexView = b.getAttribute('data-v'); save(); render(); });
    });
  }
  function spansHtml() {
    return '<div class="spans" id="spans"><div class="sp-now" id="spnow"></div>'
      + '<svg id="spsvg" tabindex="0" role="slider" aria-label="문제가 버틴 시간"></svg>'
      + '<div class="sp-key"><span><i></i>안 풀림</span><span><i class="d"></i>검증 중</span><span><i class="s"></i>풀림</span><span>1600년 이전은 좁혀 그림</span></div></div>';
  }
  function bindSpans(list) {
    var svg = document.getElementById('spsvg');
    if (!svg) return;
    list = list.slice().sort(function (a, b) { return a.posed - b.posed; });
    svg.style.maxHeight = list.length * 22 + 28 + 'px';   // 몇 개 안 될 때 아래가 비지 않게
    var now = document.getElementById('spnow'), cur = 0;
    function draw() {
      var p = list[cur], W = svg.clientWidth, H = svg.clientHeight, B = 28, rh = Math.min(22, (H - B) / list.length), x1 = W * .16;
      var X = function (y) { return y < 1600 ? (y + 300) / 1900 * x1 : x1 + (y - 1600) / (NOW - 1600) * (W - 8 - x1); };
      var h = '<text x="0" y="' + (H - 6) + '">기원전 300</text>';
      (W < 600 ? [1800, 2000] : [1600, 1700, 1800, 1900, 2000]).forEach(function (y) {
        h += '<line class="sp-g" x1="' + X(y) + '" x2="' + X(y) + '" y1="0" y2="' + (H - B) + '"/><text x="' + X(y) + '" y="' + (H - 6) + '" text-anchor="middle">' + y + '</text>';
      });
      list.forEach(function (q, i) {
        var y = (i + .5) * rh, done = q.status === 'solved' || q.status === 'independent', on = i === cur;
        h += '<g class="' + (done ? 's' : q.status === 'disputed' ? 'd' : '') + (on ? ' on' : '') + '">'
          + '<line x1="' + X(q.posed) + '" x2="' + X(endOf(q)) + '" y1="' + y + '" y2="' + y + '" style="stroke-width:' + (on ? 6 : Math.min(3, rh * .42)) + '"/>'
          + (done ? '<circle cx="' + X(endOf(q)) + '" cy="' + y + '" r="' + (on ? 6 : 3) + '"/>' : '') + '</g>';
      });
      svg.innerHTML = h;
      svg.setAttribute('aria-valuemin', 1); svg.setAttribute('aria-valuemax', list.length); svg.setAttribute('aria-valuenow', cur + 1);
      svg.setAttribute('aria-valuetext', p.ko + ', ' + (endOf(p) - p.posed) + '년');
      now.innerHTML = '<b class="sp-num' + (isOpen(p) && p.status !== 'independent' ? ' q' : '') + '">' + (endOf(p) - p.posed) + '<small>년</small></b>'
        + '<div><h3>' + esc(p.ko) + '</h3><p>' + esc(p.oneline) + '</p></div>'
        + '<div class="sp-go"><button class="btn ghost" data-d="-1" aria-label="위 문제">↑</button><button class="btn ghost" data-d="1" aria-label="아래 문제">↓</button>'
        + '<a class="btn" href="#/p/' + p.id + '">펼쳐 보기</a></div>';
      now.querySelectorAll('[data-d]').forEach(function (b) {
        b.onclick = function () { var d = b.getAttribute('data-d'); go(cur + +d); now.querySelector('[data-d="' + d + '"]').focus(); };
      });
    }
    function go(i) { i = Math.max(0, Math.min(list.length - 1, i)); if (i !== cur) { cur = i; draw(); } }
    function at(e) { var H = svg.clientHeight; go(Math.floor((e.clientY - svg.getBoundingClientRect().top) / Math.min(22, (H - 28) / list.length))); }
    svg.onpointermove = function (e) { if (e.pointerType === 'mouse') at(e); };
    svg.onclick = at;   // 손가락은 쓸면 화면이 움직이고, 누르면 고른다
    svg.onkeydown = function (e) {
      var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); go(cur + d); } else if (e.key === 'Enter') location.hash = '#/p/' + list[cur].id;
    };
    window.onresize = function () { if (svg.isConnected) draw(); };
    draw();
  }

  // ── 화면: 오늘 ──
  function screenToday() {
    var p = todayPick();
    var recent = P.filter(function (x) { return x.status === 'disputed'; })
      .sort(byClaimed);
    var h = '';

    h += '<section class="hero pg"><figure>' + window.FIG.svg(p.id) + '<figcaption>' + esc(window.FIG.cap[p.id]) + '</figcaption></figure><div>'
      + '<div class="hero-label">오늘의 난제</div>'
      + '<h2>' + esc(p.ko) + '</h2>'
      + '<p class="hero-one">' + esc(p.oneline) + '</p>'
      + '<a class="btn" href="#/p/' + p.id + '">펼쳐 보기</a>'
      + '<div class="hero-meta">' + stateLine(p) + '</div></div></section>';

    h += '<div class="pg"><h2 class="sec">가장 오래 버티는 중</h2>' + spansHtml() + '<div class="rankwrap">';
    h += P.filter(isOpen).sort(function (a, b) { return ageOf(b) - ageOf(a); }).slice(0, 3)
      .map(function (x) {
        return '<a class="rankrow" href="#/p/' + x.id + '"><b>' + ageOf(x) + '년</b>'
          + '<span>' + esc(x.ko) + '</span><em>' + yearText(x.posed) + '부터</em></a>';
      }).join('') + '</div></div>';

    var solved = P.filter(function (x) { return x.status === 'solved'; }), w = solved[daySeed() % solved.length];
    h += '<div class="pg"><h2 class="sec">이렇게 풀렸다</h2>'
      + '<section class="solvedbox">'
      + '<a href="#/p/' + w.id + '">' + window.FIG.svg(w.id) + '<div><h3>' + esc(w.ko) + '</h3><p class="sb-one">' + esc(w.oneline) + '</p>'
      + '<p>' + esc(w.how) + '</p>'
      + '<div class="pcard-foot">' + yearText(w.posed) + ' 제기 → ' + w.solved + '년 해결 · ' + esc(w.solvedBy) + '</div></div></a>'
      + '</section><p><a class="btn ghost" href="#/g/solved">풀린 문제 모두 보기</a></p></div>';

    h += '<div class="pg"><h2 class="sec">컬렉션</h2><div class="colgrid">';
    M.collections.forEach(function (c) {
      var n = P.filter(function (x) { return (x.tags || []).indexOf(c.id) >= 0; }).length;
      if (!n) return;
      h += '<a class="ccard" href="#/c/' + c.id + '"><h3>' + esc(c.label) + '</h3>'
        + '<p>' + esc(c.sub) + '</p><span class="cnum">' + n + '</span></a>';
    });
    h += '</div></div>';

    if (recent.length) {
      h += '<div class="pg"><h2 class="sec">검증이 진행 중인 주장</h2>'
        + '<p class="note">해결됐다는 발표가 나왔지만 학계 확인이 끝나지 않은 문제입니다. 결론이 뒤집힌 전례가 많아 따로 모아둡니다.</p>';
      h += mob() ? rows(recent.slice(0, 6)) : cards(recent.slice(0, 4));
      if (recent.length > 4) h += '<p><a class="btn ghost" id="alldisp" href="#/dex">' + recent.length + '편 모두 보기</a></p>';
      h += '</div>';
    }

    return h;
  }

  // ── 화면: 도감 ──
  function dexList() {
    var fl = state.filter;
    return P.filter(function (p) {
      if (fl.field && p.field !== fl.field) return false;
      if (fl.status === 'open' && !isOpen(p)) return false;
      if (fl.status === 'solved' && isOpen(p)) return false;
      if (fl.status === 'disputed' && p.status !== 'disputed') return false;
      if (fl.entry && p.entry > +fl.entry) return false;
      if (fl.q) {
        var q = fl.q.toLowerCase();
        if ((p.ko + ' ' + p.en + ' ' + p.oneline).toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function viewOf() { return state.dexView === 'span' ? 'span' : mob() && state.dexView !== 'grid' ? 'one' : 'fig'; }
  function listHtml(list) {
    var v = viewOf();
    return v === 'span' ? spansHtml() : v === 'one' ? deck(list) : cards(list);
  }
  var finding = false;   // 폰에서는 찾기 칸을 접어 둔다
  function screenDex() {
    var fl = state.filter, list = dexList();
    var on = fl.field || fl.status || fl.entry || fl.q;
    var h = mob() ? '<div class="findbar">' + viewSeg() + '<button class="btn ghost" id="find" aria-expanded="' + finding + '">' + (finding ? '닫기' : on ? '찾기 ' + list.length : '찾기') + '</button></div>' : '';
    h += '<div class="filters"' + (mob() && !finding ? ' hidden' : '') + '>';
    h += '<input class="search" id="q" type="search" aria-label="문제 이름으로 찾기" placeholder="문제 이름으로 찾기" value="' + esc(fl.q) + '" />';
    h += '<div class="chiprow"><button class="fchip' + (fl.field ? '' : ' on') + '" data-f="">전체</button>';
    Object.keys(M.fields).forEach(function (k) {
      h += '<button class="fchip' + (fl.field === k ? ' on' : '') + '" data-f="' + k + '">' + esc(M.fields[k].label) + '</button>';
    });
    h += '</div>';
    h += '<div class="chiprow">'
      + '<button class="fchip' + (fl.status || fl.entry ? '' : ' on') + '" data-s="">상태 전체</button>'
      + '<button class="fchip' + (fl.status === 'open' ? ' on' : '') + '" data-s="open">미해결</button>'
      + '<button class="fchip' + (fl.status === 'disputed' ? ' on' : '') + '" data-s="disputed">검증 중</button>'
      + '<button class="fchip' + (fl.status === 'solved' ? ' on' : '') + '" data-s="solved">해결됨</button>'
      + '<button class="fchip' + (fl.entry === '2' ? ' on' : '') + '" data-e="2">진술이 쉬운 것만</button>'
      + '</div></div>';

    if (!mob()) h += '<div class="dexbar"><p class="count">' + list.length + '개</p>' + viewSeg() + '</div>';
    h += list.length ? listHtml(list) : '<p class="empty">조건에 맞는 문제가 없습니다.</p>';

    // 색인 코퍼스 — 정독 코퍼스와 층을 시각적으로 분리
    var ilist = IDX.filter(function (x) {
      if (fl.field && x.field !== fl.field) return false;
      if (fl.status === 'solved' || fl.status === 'disputed' || fl.entry) return false;
      if (fl.q && (x.ko + ' ' + x.en).toLowerCase().indexOf(fl.q.toLowerCase()) < 0) return false;
      return true;
    });
    if (ilist.length && viewOf() === 'fig') {
      h += '<h2 class="sec">색인만 있는 문제 <span class="secn">' + ilist.length + '</span></h2>'
        + '<p class="note">아직 해설을 쓰지 않은 항목입니다. 이름과 분야만 있습니다.</p>'
        + '<div class="idxwrap">'
        + ilist.map(function (x) {
          return '<div class="idxrow"><b>' + esc(x.ko) + '</b><span>' + esc(x.en) + '</span>'
            + '<em>' + esc(M.fields[x.field].label) + '</em></div>';
        }).join('') + '</div>';
    }
    return h;
  }

  // '모두 보기'는 다른 필터를 풀고 검증 중만 켠 도감으로 보낸다
  function bindToday() {
    bindSpans(P);
    var a = document.getElementById('alldisp');
    if (a) a.addEventListener('click', function () { state.filter = { field: '', status: 'disputed', entry: '', q: '' }; save(); });
  }

  function bindDex() {
    bindSpans(dexList());
    bindDeck();
    var fb = document.getElementById('find');
    if (fb) fb.addEventListener('click', function () { finding = !finding; render(); });
    bindView();
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () {
      state.filter.q = q.value; save();
      var keep = q.selectionStart;
      render();
      var q2 = document.getElementById('q');
      if (q2) { q2.focus(); try { q2.setSelectionRange(keep, keep); } catch (e) {} }
    });
    document.querySelectorAll('.fchip').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.hasAttribute('data-f')) state.filter.field = b.getAttribute('data-f');
        if (b.hasAttribute('data-s')) { state.filter.status = b.getAttribute('data-s'); state.filter.entry = ''; }
        if (b.hasAttribute('data-e')) {
          state.filter.entry = state.filter.entry === '2' ? '' : '2';
          state.filter.status = '';
        }
        save(); render();
      });
    });
  }

  // ── 화면: 상세 ──
  var RELLABEL = {
    implies:     { pre: '이 문제가 참이면 함께 풀린다', arrow: '→' },
    impliedby:   { pre: '이 문제가 풀리면 여기도 풀린다', arrow: '←' },
    generalizes: { pre: '이 문제를 일반화한 문제', arrow: '⊃' },
    special:     { pre: '이 문제의 특수한 경우', arrow: '⊂' },
    equiv:       { pre: '사실상 같은 문제', arrow: '=' },
    related:     { pre: '관련', arrow: '·' },
  };

  var SUBLABEL = { solved: '풀림', open: '미해결', disputed: '검증 중' };

  function screenProblem(id) {
    var p = byId(id);
    if (!p) return '<p class="empty">없는 문제입니다.</p>';
    var f = M.fields[p.field], s = M.status[p.status];
    var layer = state.layer || 'oneline';
    if (!state.read[p.id]) { state.read[p.id] = 1; save(); }

    /* 넓은 화면에서는 본문(이해 사다리·왜 어려운가)과 곁다리(연표·관계·출처)를 좌우로 나눈다.
       좁은 화면에서는 한 줄로 무너지고, 그때의 순서가 원래 읽던 순서와 같다. */
    var h = '<article class="detail' + (window.FIG.has(p.id) ? '' : ' nofig') + '">';
    var favBtn = '<button class="btn ' + (state.fav[p.id] ? 'on' : 'ghost') + '" id="fav">' + (state.fav[p.id] ? '관심 해제' : '관심 표시') + '</button>';
    h += '<header class="dhead" data-ch="문제">' + (window.FIG.has(p.id) ? '<figure>' + window.FIG.svg(p.id) + '<figcaption>' + esc(window.FIG.cap[p.id]) + '</figcaption></figure>' : '') + '<div>';
    h += '<div class="dtop">' + stateLine(p) + '</div>';
    h += '<h2 class="dtitle">' + esc(p.ko) + '</h2>';
    h += '<p class="den">' + esc(p.en) + '</p>';
    h += '<p class="dmeta">' + esc(f.label) + ' &nbsp;|&nbsp; ' + yearText(p.posed) + ' · ' + esc(p.by)
      + (p.status === 'solved' && p.solved ? ' &nbsp;|&nbsp; ' + p.solved + '년 해결 · ' + esc(p.solvedBy) : '')
      + (p.bounty ? ' &nbsp;|&nbsp; 상금 ' + money(p.bounty) : '') + '</p>';
    h += '<p class="dstat">' + esc(s.desc) + '</p>';
    h += '</div>' + (window.FIG.has(p.id) && !mob() ? '' : '<p class="dask">' + esc(p.oneline) + '</p>') + (mob() ? favBtn : '') + '</header><div class="dgrid"><div class="dmain">';

    /* 이해 사다리.
       좁은 화면에서는 탭으로 한 층씩 보여준다(세로 공간 절약).
       넓은 화면에서는 세 층을 전부 펼친다. 자리가 남는데 감출 이유가 없고,
       세 서술을 나란히 놓고 견주는 것이 이 앱의 본래 의도에 더 가깝다. CSS 가 어느 쪽인지 정한다. */
    var LAYERS = [
      { k: 'oneline', label: '한 줄' },
      { k: 'analogy', label: '비유' },
      { k: 'formal',  label: '정식 서술' },
    ];
    h += '<div class="seg" id="seg">' + LAYERS.map(function (L) {
      return '<button data-l="' + L.k + '"' + (layer === L.k ? ' class="on"' : '') + '>' + L.label + '</button>';
    }).join('') + '</div>';

    h += '<div class="ladder">';
    LAYERS.forEach(function (L) {
      h += '<section class="lblock' + (layer === L.k ? ' on' : '') + '" data-l="' + L.k + '"' + (L.k === 'oneline' ? '' : ' data-ch="' + L.label + '"') + '>';
      h += '<h3 class="lbl">' + L.label + '</h3>';
      if (L.k === 'analogy') {
        h += '<p class="warn">아래는 비유입니다. 정확한 진술이 아니며 세부를 일부러 생략했습니다. 정식 서술과 함께 보세요.</p>';
      }
      h += '<div class="layer' + (L.k === 'formal' ? ' mono' : '') + '">' + esc(p[L.k]) + '</div>';
      h += '</section>';
    });
    h += '</div>';

    if (p.how) h += '<section data-ch="' + (p.status === 'solved' ? '어떻게 풀렸나' : '어떻게 결론이 났나') + '"><h3 class="dsec">' + (p.status === 'solved' ? '어떻게 풀렸나' : '어떻게 결론이 났나') + '</h3><div class="layer">' + esc(p.how) + '</div></section>';

    h += '<section data-ch="왜 어려운가"><h3 class="dsec">왜 어려운가</h3><div class="layer">' + esc(p.whyHard) + '</div></section>';

    /* 이 난제 안에 든 더 작은 문제들. 풀린 것과 남은 것을 나란히 둔다.
       개수 비율(3개 중 2개 풀림)은 보여 주지 않는다. 연표 아래 진행률을 뺀 것과 같은 이유다. */
    if (p.sub && p.sub.length) {
      h += '<section data-ch="안에 든 작은 문제"><h3 class="dsec">안에 든 작은 문제</h3><ul class="subs">';
      p.sub.forEach(function (x) {
        var tag = SUBLABEL[x.s] || x.s;
        h += '<li class="subq s-' + x.s + '"><span class="subst">' + tag
          + (x.y ? ' · ' + yearText(x.y) : '') + (x.who ? ' · ' + esc(x.who) : '') + '</span>'
          + '<p>' + esc(x.q) + '</p>'
          + (x.note ? '<em>' + esc(x.note) + '</em>' : '')
          + (x.src ? '<a href="' + esc(x.src) + '" target="_blank" rel="noopener">출처</a>' : '')
          + '</li>';
      });
      h += '</ul></section>';
    }

    h += '<section data-ch="풀이 노트">' + window.Pad.section(p, state) + '</section>';
    h += '</div><aside class="drail">';

    if (p.timeline && p.timeline.length) {
      h += '<section data-ch="연표"><h3 class="dsec">연표</h3><ol class="tl">';
      p.timeline.forEach(function (t) {
        h += '<li><b>' + yearText(t.y) + '</b><span>' + esc(t.e) + '</span></li>';
      });
      h += '</ol>';
      h += '<p class="note">진행률은 표시하지 않습니다. 수학에서 부분 결과가 절반쯤 왔다는 뜻은 아니기 때문입니다.</p></section>';
    }

    var rels = (p.rel || []).filter(function (r) { return byId(r.to); });
    if (rels.length) {
      h += '<section data-ch="이어진 문제"><h3 class="dsec">이어진 문제</h3><div class="rels">';
      rels.forEach(function (r) {
        var t = byId(r.to), L = RELLABEL[r.t] || RELLABEL.related;
        h += '<a class="rel" href="#/p/' + t.id + '"><span class="relk">' + L.arrow + ' ' + esc(L.pre) + '</span>'
          + '<b>' + esc(t.ko) + '</b></a>';
      });
      h += '</div><a class="btn ghost" href="#/map?focus=' + p.id + '">관계 지도에서 보기</a></section>';
    }

    if (p.src && p.src.length) {
      h += '<section data-ch="출처"><h3 class="dsec">출처</h3><ul class="srcs">';
      p.src.forEach(function (x) {
        h += '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.label) + '</a></li>';
      });
      h += '</ul>';
      h += '<p class="note">이 화면의 해설 문장은 직접 작성했습니다. 연도와 인명 같은 사실은 위 출처를 참조했습니다.</p></section>';
    }

    if (!mob()) h += favBtn;
    h += '</aside></div></article>';
    return h;
  }

  // 폰: 장을 하나만 보인다. 노트는 다 읽은 뒤에 쓰는 것이라 출처 바로 앞에 둔다.
  var chap = { id: '', name: '' };
  // 목록이 한 화면을 넘으면 넘는 줄부터 다음 장으로 옮긴다
  function splitChapter(sec) {
    var list = sec.querySelector('.subs, .tl'), name = sec.getAttribute('data-ch');
    if (!list) return;
    sec.classList.add('cur');
    var tail = sec.querySelector('.note'), bar = document.querySelector('.tabbar').offsetHeight, room = window.innerHeight - bar - 72 - (list.getBoundingClientRect().top + window.scrollY);
    if (tail) room -= tail.offsetHeight + 24;
    var pages = [[]], used = 0;
    [].forEach.call(list.children, function (li) {
      var h = li.offsetHeight;
      if (used && used + h > room) { pages.push([]); used = 0; }
      pages[pages.length - 1].push(li); used += h;
    });
    sec.classList.remove('cur');
    if (pages.length < 2) return;
    var last = sec;
    pages.forEach(function (lis, i) {
      var label = name + ' ' + (i + 1);
      if (!i) { sec.setAttribute('data-ch', label); sec.querySelector('.dsec').textContent = label; return; }
      var s = document.createElement('section'), h = document.createElement('h3'), l = list.cloneNode(false);
      s.setAttribute('data-ch', label); h.className = 'dsec'; h.textContent = label;
      lis.forEach(function (li) { l.appendChild(li); });
      s.appendChild(h); s.appendChild(l); last.after(s); last = s;
    });
    if (tail) last.appendChild(tail);
  }
  function bindChapters(id) {
    if (!mob()) return;
    if (!document.getElementById('stepbar')) document.querySelectorAll('.detail [data-ch]').forEach(splitChapter);
    var all = [].slice.call(document.querySelectorAll('.detail [data-ch]'));
    var note = all.filter(function (x) { return x.getAttribute('data-ch') === '풀이 노트'; })[0];
    if (note) { all.splice(all.indexOf(note), 1); var end = all.length - (all[all.length - 1].getAttribute('data-ch') === '출처' ? 1 : 0); all.splice(end, 0, note); }
    var names = all.map(function (x) { return x.getAttribute('data-ch'); });
    if (chap.id !== id) chap = { id: id, name: names[0] };
    var cur = Math.max(0, names.indexOf(chap.name));
    all.forEach(function (x, i) { x.classList.toggle('cur', i === cur); });
    var old = document.getElementById('stepbar'); if (old) old.remove();
    document.querySelector('.detail').insertAdjacentHTML('beforeend', stepbar(names, cur));
    bindStepbar(cur, function (i) { chap.name = names[i]; bindChapters(id); window.scrollTo(0, 0); });
  }
  function bindProblem(id) {
    bindChapters(id);
    document.querySelectorAll('#seg button').forEach(function (b) {
      b.addEventListener('click', function () { state.layer = b.getAttribute('data-l'); save(); render(); });
    });
    var fav = document.getElementById('fav');
    if (fav) fav.addEventListener('click', function () {
      if (state.fav[id]) delete state.fav[id]; else state.fav[id] = 1;
      save(); render();
    });
    window.Pad.bind(byId(id), state, save, render);
  }

  // ── 화면: 세 갈래 ──
  function groupOf(id) { return GROUPS.filter(function (g) { return g.id === id; })[0] || GROUPS[0]; }
  function screenGroup(id) {
    var cur = groupOf(id);
    return '<div class="gbar"><nav class="seg gseg">' + GROUPS.map(function (g) {
      return '<button data-g="' + g.id + '"' + (g === cur ? ' class="on" aria-current="true"' : '') + '>' + g.label + ' <small>' + P.filter(g.has).length + '</small></button>';
    }).join('') + '</nav>' + viewSeg() + '</div>' + listHtml(groupList(cur));
  }
  function bindGroup(id) {
    bindView();
    bindSpans(groupList(groupOf(id)));
    bindDeck();
    document.querySelectorAll('.gseg button').forEach(function (b) {
      // 갈래 바꾸기는 뒤로 가기에 쌓지 않는다
      b.addEventListener('click', function () { location.replace('#/g/' + b.getAttribute('data-g')); });
    });
  }

  // ── 화면: 컬렉션 ──
  function screenCollection(cid) {
    var c = null;
    M.collections.forEach(function (x) { if (x.id === cid) c = x; });
    if (!c) return '<p class="empty">없는 컬렉션입니다.</p>';
    var list = P.filter(function (p) { return (p.tags || []).indexOf(cid) >= 0; });
    var h = '<div class="chead"><h2>' + esc(c.label) + '</h2><div><p>' + esc(c.sub) + '</p>'
      + (c.note ? '<p class="cnote">' + esc(c.note) + '</p>' : '') + '</div></div>';
    return mob() ? deck(list, h) : h + cards(list);
  }

  // ── 화면: 관계 지도 ──
  function screenMap() {
    // 폰에서 118개를 한꺼번에 그리면 점이 뭉쳐 읽을 수 없다. 고른 적이 없으면 한 분야부터 보인다.
    if (mob() && state.mapField == null) state.mapField = 'alg';
    var mf = state.mapField || '';
    var h = '<p class="note wide">문제 하나가 풀리면 함께 풀리는 문제가 있습니다. 선은 그 관계입니다. 목록으로는 보이지 않는 구조라서 따로 그렸습니다.</p>';
    h += '<div class="chiprow"><button class="fchip' + (mf ? '' : ' on') + '" data-mf="">전체</button>';
    Object.keys(M.fields).forEach(function (k) {
      h += '<button class="fchip' + (mf === k ? ' on' : '') + '" data-mf="' + k + '">'
        + esc(M.fields[k].label) + '</button>';
    });
    h += '</div>';
    h += '<div class="graphwrap"><canvas id="gcanvas"></canvas></div>'
      + '<div id="gsel" class="gsel"></div>';
    return h;
  }

  function bindMap() {
    document.querySelectorAll('[data-mf]').forEach(function (b) {
      b.addEventListener('click', function () { state.mapField = b.getAttribute('data-mf'); save(); render(); });
    });
  }

  // ── 화면: 수업 ──
  function screenLesson() {
    var L = M.lesson;
    var step = state.lessonStep || 0;
    var h = '<div class="lhead' + (step ? ' past' : '') + '"><h2>' + esc(L.title) + '</h2><div><p>' + esc(L.grade) + '</p>'
      + '<p class="cnote">' + esc(L.goal) + '</p></div></div>';

    h += '<div class="lsteps">';
    L.steps.forEach(function (s, i) {
      h += '<button class="lstep' + (i === step ? ' on' : '') + '" data-i="' + i + '" style="--m:' + s.min + '">'
        + '<b>' + s.min + '분</b><span>' + esc(s.title) + '</span></button>';
    });
    h += '</div>';

    var s = L.steps[step];
    h += '<div class="lbody"><div class="ldo"><h3>' + (step + 1) + '. ' + esc(s.title) + ' <em>' + s.min + '분</em></h3>'
      + '<p class="lteacher">' + esc(s.teacher) + '</p>'
      + (s.note ? '<p class="lnote">' + esc(s.note) + '</p>' : '')
      + '<div class="lnav">'
      + (step > 0 ? '<button class="btn ghost" data-go="' + (step - 1) + '">이전</button>' : '')
      + (step < L.steps.length - 1 ? '<button class="btn" data-go="' + (step + 1) + '">다음</button>' : '')
      + '</div></div><div class="lshow">';

    if (s.screen === 'worksheet') h += worksheet();
    else if (s.screen.indexOf('problem:') === 0) {
      var p = byId(s.screen.split(':')[1]);
      if (p) h += card(p);
    } else if (s.screen === 'hall') {
      h += (mob() ? rows : cards)(P.filter(function (x) { return (x.tags || []).indexOf('hall') >= 0; }).slice(0, 3));
    } else if (s.screen === 'dex') {
      // 모둠이 고를 거리: 진술이 쉬운 안 풀린 문제 여섯
      h += cards(P.filter(function (x) { return isOpen(x) && x.entry === 1 && window.FIG.has(x.id); }).slice(0, 6))
        + '<a class="btn ghost" href="#/dex">도감 열기</a>';
    }
    h += '</div></div>';
    if (mob()) h += stepbar(L.steps.map(function (x) { return x.title; }), step);
    return h;
  }

  function worksheet() {
    var pool = P.filter(function (p) { return isOpen(p) && p.entry <= 2; });
    var p = byId(state.wsPid) || pool[0];
    var note = state.notes[p.id] || '';
    var h = '<div class="ws">';
    h += '<label class="wslabel" for="wspick">문제 고르기</label><select id="wspick">';
    pool.forEach(function (x) {
      h += '<option value="' + x.id + '"' + (x.id === p.id ? ' selected' : '') + '>' + esc(x.ko) + '</option>';
    });
    h += '</select>';
    h += '<div class="wsbox"><b>한 줄</b><p>' + esc(p.oneline) + '</p></div>';
    h += '<div class="wsbox mono"><b>정식 서술</b><p>' + esc(p.formal) + '</p></div>';
    h += '<label class="wslabel" for="wsnote">우리 모둠의 비유</label>'
      + '<textarea id="wsnote" rows="6" placeholder="위 두 줄만 보고, 이 문제를 처음 듣는 사람에게 설명하는 문단을 써보세요.">' + esc(note) + '</textarea>';
    h += '<button class="btn ghost" id="wsreveal">' + (state.wsReveal ? '앱의 비유 접기' : '다 쓴 뒤 앱의 비유 열기') + '</button>';
    if (state.wsReveal) h += '<div class="wsbox reveal"><b>앱의 비유</b><p>' + esc(p.analogy) + '</p></div>';
    h += '</div>';
    return h;
  }

  function bindLesson() {
    if (mob()) bindStepbar(state.lessonStep || 0, function (i) { state.lessonStep = i; save(); render(); });
    document.querySelectorAll('.lstep').forEach(function (b) {
      b.addEventListener('click', function () { state.lessonStep = +b.getAttribute('data-i'); save(); render(); });
    });
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { state.lessonStep = +b.getAttribute('data-go'); save(); render(); });
    });
    var pick = document.getElementById('wspick');
    if (pick) pick.addEventListener('change', function () { state.wsPid = pick.value; state.wsReveal = false; save(); render(); });
    var rev = document.getElementById('wsreveal');
    if (rev) rev.addEventListener('click', function () { state.wsReveal = !state.wsReveal; save(); render(); });
    var ta = document.getElementById('wsnote');
    if (ta) ta.addEventListener('input', function () {
      var pid = pick ? pick.value : null;
      if (pid) { state.notes[pid] = ta.value; save(); }
    });
  }

  // ── 화면: 나 ──
  function screenMe() {
    var readN = Object.keys(state.read).length;
    var favN = Object.keys(state.fav).length;
    var h = '<div class="mewrap pg"><div class="stats">'
      + '<div class="stat"><b>' + readN + '</b><span>펼쳐 본 문제</span></div>'
      + '<div class="stat"><b>' + P.length + '</b><span>해설이 있는 문제</span></div>'
      + '<div class="stat"><b>' + IDX.length + '</b><span>색인만 있는 문제</span></div>'
      + '</div>';

    h += '<div><h2 class="sec">분야별</h2><div class="bars">';
    Object.keys(M.fields).forEach(function (k) {
      var all = P.filter(function (p) { return p.field === k; });
      var got = all.filter(function (p) { return state.read[p.id]; }).length;
      if (!all.length) return;
      h += '<div class="bar"><span class="bl">' + esc(M.fields[k].label) + '</span>'
        + '<span class="btrack"><i style="width:' + Math.round(got / all.length * 100) + '%"></i></span>'
        + '<span class="bn">' + got + '/' + all.length + '</span></div>';
    });
    h += '</div></div></div>';

    if (favN) {
      h += '<div class="pg"><h2 class="sec">관심 표시</h2>';
      h += (mob() ? rows : cards)(P.filter(function (p) { return state.fav[p.id]; })) + '</div>';
    }

    h += '<div class="pg"><h2 class="sec">이 도감에 대하여</h2>'
      + '<p class="note">"모든 난제"를 담는 것은 원리적으로 불가능합니다. 미해결 문제는 계속 늘어나고 확정된 전체 목록이 없습니다. '
      + '이 앱은 해설을 직접 쓴 문제 ' + P.length + '개를 정독 코퍼스로 두고, 나머지는 이름만 있는 색인으로 구분해 표시합니다. '
      + '해설 문장은 전부 직접 작성했으며 연도와 인명 같은 사실은 각 문제의 출처를 참조했습니다.</p>';

    h += '<p class="links"><a href="privacy.html">개인정보</a> · <a href="terms.html">약관</a></p>';
    h += '<button class="btn ghost" id="reset">기록 초기화</button></div>';
    return h;
  }

  function bindMe() {
    var r = document.getElementById('reset');
    if (r) r.addEventListener('click', function () {
      if (r.getAttribute('data-armed')) {
        state = { read: {}, fav: {}, notes: {}, filter: { field: '', status: '', entry: '', q: '' } };
        window.Pad.clearAll();   // 손글씨 획은 IndexedDB 에 따로 있다
        save(); location.hash = '#/today'; render();
      } else {
        r.setAttribute('data-armed', '1');
        r.textContent = '한 번 더 누르면 지워집니다';
      }
    });
  }

  // 넓은 화면의 위쪽 내비. 폰의 탭바와 같은 TABS 를 쓴다.
  function sidebar(activeTab) {
    return '<div><a class="sb-brand" href="#/today">난제도감</a><nav class="sb-nav">' + TABS.map(function (t) {
      return '<a class="sb-item' + (t.id === activeTab ? ' on" aria-current="page' : '') + '" href="#/' + t.id + '">' + esc(t.label) + '</a>';
    }).join('') + '</nav></div>';
  }
  function footer() {
    return '<div>아직 열려 있는 문제 ' + P.filter(isOpen).length + '개 · 해설 ' + P.length + '편 · 색인 ' + IDX.length + '건</div>'
      + '<div><a href="privacy.html">개인정보</a><a href="terms.html">약관</a><span>로직크래프트</span></div>';
  }

  // ── 라우팅 ──
  function route() {
    var h = (location.hash || '#/today').slice(2);
    var qi = h.indexOf('?');
    var query = qi >= 0 ? h.slice(qi + 1) : '';
    if (qi >= 0) h = h.slice(0, qi);
    var seg = h.split('/');
    return { view: seg[0] || 'today', arg: seg[1] || '', query: query };
  }

  function titleOf(r) {
    if (r.view === 'p') { var p = byId(r.arg); return p ? p.ko : '난제'; }
    if (r.view === 'c') {
      var c = null;
      M.collections.forEach(function (x) { if (x.id === r.arg) c = x; });
      return c ? c.label : '컬렉션';
    }
    if (r.view === 'g') return groupOf(r.arg).label;
    if (r.view === 'today') return '난제도감';
    var t = null;
    TABS.forEach(function (x) { if (x.id === r.view) t = x; });
    return t ? t.label : '난제도감';
  }

  var listPos = {}, was = ''; // 갈래 목록에서 문제를 보고 돌아오면 보던 줄로
  function render() {
    var r = route(), here = r.view + '/' + r.arg, root = document.documentElement.classList;
    root.toggle('mob', mob());
    var body;
    if (r.view === 'map' && mob() && /focus=(\w+)/.test(r.query) && byId(RegExp.$1)) state.mapField = byId(RegExp.$1).field;
    if (r.view === 'p') body = screenProblem(r.arg);
    else if (r.view === 'c') body = screenCollection(r.arg);
    else if (r.view === 'g') body = screenGroup(r.arg);
    else if (r.view === 'dex') body = screenDex();
    else if (r.view === 'map') body = screenMap();
    else if (r.view === 'lesson') body = screenLesson();
    else if (r.view === 'me') body = screenMe();
    else body = screenToday();

    var title = titleOf(r);
    document.getElementById('screen-title').textContent = title;
    // 웹에서는 탭 제목이 곧 위치 표시이자 공유 시 미리보기 제목이 된다
    document.title = (r.view === 'today' ? '난제도감 — 아직 풀리지 않은 수학 난제' : title + ' · 난제도감');
    var keep = r.view === 'p' && here === was ? window.scrollY : 0;   // 같은 문제 안에서 노트 탭·관심 표시를 누르면 보던 자리 그대로
    document.getElementById('app').innerHTML = body;
    // fit: 스크롤 없이 화면 하나에 맞추는 화면 / snap: 덩어리마다 멈추는 화면
    root.toggle('fit', mob() && (r.view === 'map' || !!document.querySelector('.deck') || (/^(dex|g)$/.test(r.view) && !!document.getElementById('spans'))));
    root.toggle('snap', mob() && (r.view === 'today' || r.view === 'me'));
    // 크게 보는 그림은 빈 여백을 잘라 자리를 채운다
    document.querySelectorAll('figure .fig').forEach(function (g) {
      var b = g.getBBox();
      if (b.width) g.setAttribute('viewBox', [b.x - 4, b.y - 4, b.width + 8, b.height + 8].join(' '));
    });
    window.scrollTo(0, r.view === 'g' && was.charAt(0) === 'p' ? listPos[here] || 0 : keep);
    was = here;

    var back = document.getElementById('back');
    var deep = (r.view === 'p' || r.view === 'c' || r.view === 'g');
    back.hidden = !deep;
    document.body.classList.toggle('deep', deep);
    back.onclick = function () { history.back(); };

    var activeTab = deep ? '' : r.view;
    document.getElementById('tabbar').innerHTML = TABS.map(function (t) {
      return '<a class="tab' + (t.id === activeTab ? ' on' : '') + '" href="#/' + t.id + '">'
        + '<span class="ti">' + t.icon + '</span><span class="tl">' + esc(t.label) + '</span></a>';
    }).join('');
    document.getElementById('sidebar').innerHTML = sidebar(activeTab);
    document.getElementById('foot').innerHTML = footer();

    if (r.view === 'today') bindToday();
    if (r.view === 'g') bindGroup(r.arg);
    if (r.view === 'c') bindDeck();
    if (r.view === 'dex') bindDex();
    if (r.view === 'p') bindProblem(r.arg);
    if (r.view === 'lesson') bindLesson();
    if (r.view === 'me') bindMe();
    if (r.view === 'map') {
      bindMap();
      var focus = /focus=(\w+)/.exec(r.query);
      // 특정 문제를 보러 들어왔으면 분야 필터를 풀어야 그 문제가 화면에 있다
      if (focus && !mob()) state.mapField = '';
      window.NanjeGraph.mount(document.getElementById('gcanvas'),
        document.getElementById('gsel'), P, M, focus ? focus[1] : null, state.mapField);
    }
  }

  window.addEventListener('hashchange', render);
  MQ.addEventListener('change', render);
  window.addEventListener('scroll', function () { if (was.charAt(0) === 'g' && location.hash === '#/' + was) listPos[was] = window.scrollY; }, { passive: true });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  render();
  if (EMBED && window.parent !== window) window.parent.postMessage({ nanje: 'ready' }, '*'); // 감싼 앱이 '불러오는 중'을 걷는다
})();
