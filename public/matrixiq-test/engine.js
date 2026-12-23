/* 매트릭스아이큐 — 문항 생성 엔진 (룰베이스, AI 0, 저작권 0).
 * 멘사식 비언어 추론 문항을 규칙으로 무한 생성한다. 공식 문항을 베끼지 않고
 * 규칙만 차용해 자체 생성하므로 저작권 문제 없음.
 *
 * window.ENGINE.generate(type, difficulty) → 정규화된 문항 객체:
 *   { type, difficulty, stemHTML, options:[html...], answer:int, explain:string }
 *
 * 모든 문항은 "정답이 유일하게 결정되는" 규칙만 사용한다 (모호함 방지).
 */
(function () {
  'use strict';

  // ── 시드 난수 ──
  // 엔진의 무작위 지점은 ri() 하나뿐이라, 여기만 갈아끼우면 출제가 통째로 재현된다.
  // setSeed('2026-07-28') → 어느 기기에서 돌려도 같은 문항. setSeed(null) → 평소대로 무작위.
  // VER: ri() 호출 순서·횟수가 바뀌는 수정을 하면 반드시 올린다(문항 구성·선지 순서·난이도 분기 등).
  //      안 올리면 같은 시드가 다른 문항을 뱉어 과거에 공유한 결과가 재현 불가가 된다.
  //      해설 문구·라벨만 고치는 건 뽑기 순서가 그대로라 올리지 않는다(올리면 그날 문제가 통째로 바뀐다).
  // VER 2 (2026-09-12): 오답 생성(numOptions)·블록 모호성 필터·교차수열 항 수가 바뀌어
  //   ri() 호출 순서와 횟수가 달라졌다. 올리지 않으면 같은 날짜 시드가 구·신 버전에서 다른 문항이 된다.
  // VER 3 (2026-09-12): 난이도 사다리(흐름추론 연산 수·블록 최대 높이·도형유추 특징 수)가 바뀌었다.
  // VER 4 (2026-09-24): 행렬·도형유추 보기(gridOptions)·다이어그램·자료 계산형 보기(numOptions)·도식추리 재추첨.
  //   (09-25 같은 미출시 버전에 공간 회전 방향 수정·세트 안 중복 방지가 더해졌다)
  // VER 5 (2026-09-30): 블록 가려짐 판정(칠하는 순서)·농도 혼합 양 다르게·도형유추 +2 는 개수·크기·채움만·자료 오답 음수 금지·도형유추 모양·색은 C=A 에서 B 값으로.
  // VER 6 (2026-12-11): 콘텐츠 실전화 — 수열 SKCT형·명제 3패턴·도식 공유 세트·도형 렌더/보기·도형추리(shapes) 신설·조건추리 다중해 모드·수리 개편.
  // VER 7 (2026-12-23): 답이 둘로 읽히는 문항 재추첨 — 수열 짝 읽기(seqPairGrow)·도식 자리 바꾸기 예시의 정렬 읽기(scSortRead).
  var VER = 7;
  var rnd = Math.random;
  function hash32(str) {                                             // xmur3
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function mulberry32(a) {                                           // 32bit PRNG, 주기 2^32
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // SEEDED = 시드 출제(오늘의 도전) 중인가. 이때는 언어·기기 시계에 따라 달라지는 것이 하나도 없어야 한다
  //   — "전 세계가 같은 문제를 푼다" 가 이 모드의 전제다.
  var SEEDED = false, SEED_YEAR = 0;
  function setSeed(s, year) {
    SEEDED = (s != null);
    SEED_YEAR = year || 0;
    rnd = (s == null) ? Math.random : mulberry32(hash32(String(s) + '#v' + VER));
  }

  // ── 작은 유틸 ──
  function ri(n) { return Math.floor(rnd() * n); }                  // 0..n-1
  function pick(a) { return a[ri(a.length)]; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = ri(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  // 숫자 보기 4개 — 정답을 보기의 중앙값 자리에 고정하지 않는다.
  // ★오답 후보를 correct+1, correct-1, correct+2, correct-2 로 시작하면 앞 4개가 늘 살아남아
  //   정답이 항상 5보기의 한가운데가 된다(숫자수열·블록 실측 100%). 그러면 문제를 풀지 않고
  //   보기를 정렬해 가운데를 고르는 것만으로 맞는다 — 이 앱이 훈련시키려는 것의 정반대다.
  //   그래서 정답의 순위(0=가장 작다 … 4=가장 크다)를 먼저 뽑고 아래·위 개수를 맞춰 만든다.
  // trap: 규칙을 잘못 적용했을 때 나오는 값(가르치는 값) — 방향이 맞는 자리에 우선 넣는다.
  function numOptions(correct, opt) {
    opt = opt || {};
    var lo = opt.min == null ? null : opt.min, hi = opt.max == null ? null : opt.max;
    var used = {}; used[correct] = true;
    var ok = function (x) {
      return isFinite(x) && x === Math.round(x) && !used[x] &&
        (lo === null || x >= lo) && (hi === null || x <= hi);
    };
    var below = [], above = [];
    var take = function (arr, x) { if (!ok(x)) return false; used[x] = true; arr.push(x); return true; };
    // must: 해설이 "이걸 고르는 실수가 잦다"고 이름을 대는 값. 없으면 해설이 거짓말이 되므로
    //   순위보다 먼저 자리를 잡고, 순위는 남은 범위에서 뽑는다.
    var must = [];
    (opt.must || []).forEach(function (x) { x = Math.round(x); if (ok(x)) { used[x] = true; must.push(x); } });
    var mB = must.filter(function (x) { return x < correct; }), mA = must.filter(function (x) { return x > correct; });
    below = mB.slice(); above = mA.slice();
    var rank = mB.length + ri(5 - mB.length - mA.length), nBelow = rank, nAbove = 4 - rank;
    (opt.trap || []).forEach(function (x) {
      x = Math.round(x);
      if (x < correct && below.length < nBelow) take(below, x);
      else if (x > correct && above.length < nAbove) take(above, x);
    });
    var sp = opt.spread || 6, t = 0;
    while (below.length < nBelow && t++ < 60) take(below, correct - (1 + ri(sp)));
    t = 0;
    while (above.length < nAbove && t++ < 60) take(above, correct + (1 + ri(sp)));
    // 경계(0 미만·알파벳 끝) 때문에 한쪽이 안 차면 반대쪽으로 메운다 — 보기는 언제나 4개여야 한다
    t = 0;
    while (below.length + above.length < 4 && t++ < 200) {
      var w = 1 + ri(sp + Math.floor(t / 8));
      if (!take(above, correct + w)) take(below, correct - w);
    }
    return shuffle(below.concat(above));
  }
  // 받침 유무로 조사 선택 (예: josa('모양','이','가')='모양이', josa('개수','이','가')='개수가')
  function josa(w, a, b) { var c = w.charCodeAt(w.length - 1); var bat = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; return w + (bat ? a : b); }
  // ── i18n: 앱과 같은 언어. te(ko,en)=엔진 문자열 이중언어. ──
  var LANG = 'ko';
  function te(ko, en) { return (LANG === 'en' && en != null) ? en : ko; }

  // ─────────────────────────────────────────────────────────────
  //  도형 렌더 (SVG)
  // ─────────────────────────────────────────────────────────────
  var FEATS = {
    shape: ['circle', 'square', 'triangle', 'diamond', 'hexagon'],
    // ★빨강·초록은 제2·제1색맹에서 같은 색으로 보인다(시뮬 거리 0.10) — 같은 모양이 색만으로 갈리던 문항 24%.
    //   파랑·주황·검정은 색상과 밝기가 함께 갈려 색각과 무관하게 구별된다.
    color: ['#2563eb', '#e8890c', '#1f2430'],   // 파랑·주황·검정
    fill:  [0, 0.5, 1],                          // 채움 = 불투명도
    count: [1, 2, 3],
    rot:   [0, 30, 60, 90],
    size:  [0.5, 0.7, 1.0],   // 인접 간격 40%+ — 크기만 다른 보기도 또렷이 구별
  };
  var FEAT_KR = { shape: '모양', color: '색', fill: '채움', count: '개수', rot: '회전', size: '크기' };
  var FEAT_EN = { shape: 'shape', color: 'color', fill: 'fill', count: 'count', rot: 'rotation', size: 'size' };
  function featL(f) { return (LANG === 'en' ? FEAT_EN : FEAT_KR)[f]; }
  // 특징값을 보이는 대로 부른다. ★채움 0.5 는 "반" 이 아니라 연하게 칠한 것으로 보인다.
  var VAL_KR = { shape: { circle: '원', square: '사각형', triangle: '삼각형', diamond: '마름모', hexagon: '육각형' },
    color: { '#2563eb': '파랑', '#e8890c': '주황', '#1f2430': '검정' }, fill: { 0: '속 빔', 0.5: '연한 칠', 1: '꽉 찬 칠' },
    size: { 0.5: '작음', 0.7: '중간', 1: '큼' } };
  var VAL_EN = { shape: { circle: 'circle', square: 'square', triangle: 'triangle', diamond: 'diamond', hexagon: 'hexagon' },
    color: { '#2563eb': 'blue', '#e8890c': 'orange', '#1f2430': 'black' }, fill: { 0: 'empty', 0.5: 'light fill', 1: 'solid fill' },
    size: { 0.5: 'small', 0.7: 'medium', 1: 'large' } };
  function valL(f, v) {
    if (f === 'count') return LANG === 'en' ? String(v) : v + '개';
    if (f === 'rot') return v + '°';
    return (LANG === 'en' ? VAL_EN : VAL_KR)[f][v];
  }
  var NAMES_EN = ['Alex', 'Beth', 'Chris', 'Dana', 'Evan', 'Faye', 'Grace', 'Henry', 'Iris', 'Jack'];   // 분석·언어논리 EN 이름
  // ★옛 배치는 중심 간격 40 에 반지름 24 라 개체 2·3개가 늘 붙거나 겹쳤다(꽉 찬 사각형 2개 = 직사각형 하나).
  //   개수가 늘면 반지름도 34→24 로 줄어 "크기" 가 같은데 그려진 크기가 달랐다.
  //   이제 반지름은 개수와 무관(R_BASE×크기)하고, 칸 자리는 가장 큰 개체(반지름 25, 테두리 3)끼리도
  //   경계 상자 사이가 7 이상 벌어지게 잡았다. 사각형은 회전시키지 않는다(돌리면 대각선이 √2배라 칸을 넘친다).
  var R_BASE = 25;
  var COUNT_POS = { 1: [[60, 60]], 2: [[29.5, 60], [90.5, 60]], 3: [[60, 30], [29.5, 90.5], [90.5, 90.5]] };

  function poly(pts, cx, cy, r) {
    return pts.map(function (p) {
      return (cx + p[0] * r).toFixed(1) + ',' + (cy + p[1] * r).toFixed(1);
    }).join(' ');
  }
  function geom(shape, cx, cy, r) {
    switch (shape) {
      case 'circle':   return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r.toFixed(1) + '"/>';
      case 'square':   return '<rect x="' + (cx - r).toFixed(1) + '" y="' + (cy - r).toFixed(1) +
                              '" width="' + (2 * r).toFixed(1) + '" height="' + (2 * r).toFixed(1) + '"/>';
      case 'triangle': return '<polygon points="' + poly([[0, -1], [0.87, 0.5], [-0.87, 0.5]], cx, cy, r) + '"/>';
      case 'diamond':  return '<polygon points="' + poly([[0, -1], [1, 0], [0, 1], [-1, 0]], cx, cy, r) + '"/>';
      case 'hexagon':  return '<polygon points="' + poly([[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]], cx, cy, r) + '"/>';
    }
    return '';
  }
  // 하나의 도형 그룹 (색·채움·회전 적용)
  function shapeG(v, cx, cy, r) {
    return '<g fill="' + v.color + '" fill-opacity="' + v.fill + '" stroke="' + v.color +
      '" stroke-width="3" transform="rotate(' + v.rot + ' ' + cx + ' ' + cy + ')">' +
      geom(v.shape, cx, cy, r) + '</g>';
  }
  // 셀 하나 = 특징벡터 v 를 SVG 로
  function cellSVG(v, px) {
    px = px || 120;
    var pos = COUNT_POS[v.count] || COUNT_POS[1];
    var r = R_BASE * v.size;
    var inner = pos.map(function (p) { return shapeG(v, p[0], p[1], r); }).join('');
    return '<svg viewBox="0 0 120 120" width="' + px + '" height="' + px + '" class="cellsvg" aria-hidden="true">' + inner + '</svg>';
  }
  function sig(v) { return [v.shape, v.color, v.fill, v.count, v.rot, v.size].join('|'); }
  // 시각 시그니처: 회전 대칭으로 보이지 않는 차이를 정규화 (원=회전 무의미 등) → 보기끼리 눈으로 구별되게
  function vsig(v) {
    var period = { circle: 1, square: 90, diamond: 90, hexagon: 60, triangle: 120 }[v.shape] || 360;
    var r = period <= 1 ? 0 : (v.rot % period);
    return [v.shape, v.color, v.fill, v.count, r, v.size].join('|');
  }
  // 그림 보기 4개 — 정답이 오답들의 한가운데에 서지 않게.
  // ★오답을 전부 "정답에서 특징 하나만 바꾼 것"으로 만들면 정답이 모든 오답과 가장 많이 겹친다.
  //   그러면 문제를 보지 않고 "다른 보기와 가장 닮은 것"만 골라도 맞는다(행렬 실측 87~100%).
  //   반대로 정답만 여러 특징이 바뀌어 있으면 "가장 안 닮은 것"이 정답이 된다(도형유추 d5 97%).
  //   그래서 축마다 후보값을 두고 그 조합 전체(모든 점이 서로 대칭인 격자)에서 보기를 뽑는다 —
  //   정답은 그 격자의 아무 점과 다를 바가 없어 겹침으로는 가려낼 수 없다.
  // axes: [{ f: 특징, vals: [정답값, 다른 값…] }]. 보기가 눈으로 구별되지 않으면 null.
  // ★정답이 어떤 축에서 혼자만 다른 값이면(예: 정답만 삼각형) 보기만 보고 고를 수 있다(행렬 45%·도형유추 18%).
  //   그래서 축마다 정답 값을 가진 오답이 하나 이상 있어야 한다. accept(오답4) 로 생성기별 조건을 더 건다.
  // 정답이 "다른 보기와 가장 닮은 것" 이나 "가장 안 닮은 것" 으로 혼자 튀면 true (위 주석의 찍기 길).
  function centered(correct, w4) {
    var all = [correct].concat(w4), K = ['shape', 'color', 'fill', 'count', 'rot', 'size'];
    var sc = all.map(function (a) { return all.reduce(function (s, b) { return s + (a === b ? 0 : K.filter(function (k) { return a[k] === b[k]; }).length); }, 0); });
    var mx = Math.max.apply(null, sc), mn = Math.min.apply(null, sc);
    function lone(t) { return sc[0] === t && sc.filter(function (x) { return x === t; }).length === 1; }
    // 공동 1등은 일부만 막는다 — 늘 막으면 "가장 닮은 보기는 정답이 아니다" 가 거꾸로 소거 단서가 된다.
    //   (고정 특징 공유 조건이 정답을 무리 한가운데로 끌어 공동 1등이 잦다)
    return (lone(mx) && ri(10) < 8) || (lone(mn) && ri(10) < 7) || (sc[0] === mx && ri(10) < 6);
  }
  function gridOptions(correct, axes, accept) {
    var pts = [{}];
    axes.forEach(function (ax) {
      var next = [];
      pts.forEach(function (p) { ax.vals.forEach(function (v) { var q = Object.assign({}, p); q[ax.f] = v; next.push(q); }); });
      pts = next;
    });
    var others = pts.map(function (p) { return Object.assign({}, correct, p); }).filter(function (w) {
      return axes.some(function (ax) { return w[ax.f] !== correct[ax.f]; });
    });
    for (var t = 0; t < 80; t++) {
      var pick4 = shuffle(others.slice()).slice(0, 4), seen = {}, okAll = pick4.length === 4;
      seen[vsig(correct)] = 1;
      pick4.forEach(function (w) { var s = vsig(w); if (seen[s]) okAll = false; seen[s] = 1; });
      if (okAll && !axes.every(function (ax) { return pick4.some(function (w) { return w[ax.f] === correct[ax.f]; }); })) okAll = false;
      if (okAll && accept && !accept(pick4)) okAll = false;
      if (okAll && centered(correct, pick4)) okAll = false;
      if (okAll) return pick4;
    }
    return null;
  }

  // ─────────────────────────────────────────────────────────────
  //  타입 1: 행렬추론 (3×3, affine 규칙)
  //  특징별로 값index = (off + a*row + b*col) mod 3 → 빈칸이 유일하게 결정됨.
  // ─────────────────────────────────────────────────────────────
  // 인물 선택형 문항의 선지를 5개로 고정: 정답 + 무작위 4명
  function pick5(arr, ans) {
    var others = shuffle(arr.filter(function (x) { return x !== ans; })).slice(0, 4);
    return shuffle(others.concat([ans]));
  }

  function genMatrix(d) {
    d = clamp(d, 1, 5);
    var numActive = clamp(Math.round(d / 1.3), 1, 4);  // d1→1 d2→2 d3→2 d4→3 d5→3~4
    if (d >= 5) numActive = 4;

    // 시각적으로 강한 특징 우선
    var order = shuffle(['shape', 'count', 'fill', 'rot', 'color', 'size']);
    var active = order.slice(0, numActive);
    // 회전이 변하는 특징이면 도형을 삼각형(회전이 또렷이 보이는 도형)으로 고정 — 원·사각 등 대칭도형서 회전 무의미 방지
    var rotActive = active.indexOf('rot') >= 0;
    if (rotActive) active = active.filter(function (f) { return f !== 'shape'; });

    // 각 특징의 후보 3값 + 규칙(a,b) 또는 상수
    var cand = {}, rule = {}, constVal = {}, usedDir = {};
    // ★(a,b) 와 (2a,2b) 는 mod 3 에서 같은 방향 — 두 특징이 그 방향을 함께 쓰면 늘 짝지어 움직여
    //   "규칙 3개" 가 실제로는 2개였다(41%). 방향은 가로·세로·두 대각 넷뿐이라 특징마다 다른 방향을 준다.
    function dirKey(a, b) { var k1 = a + ',' + b, k2 = (2 * a % 3) + ',' + (2 * b % 3); return k1 < k2 ? k1 : k2; }
    Object.keys(FEATS).forEach(function (f) {
      var c = shuffle(FEATS[f]).slice(0, 3);
      cand[f] = c;
      if (active.indexOf(f) >= 0) {
        // a,b ∈ {0,1,2}, 둘 다 0 금지. 낮은 난이도면 한 축만 변하게(한쪽 0).
        var a, b;
        do {
          a = ri(3); b = ri(3);
          if (d <= 2 && a !== 0 && b !== 0) { if (ri(2)) a = 0; else b = 0; }
        } while ((a === 0 && b === 0) || usedDir[dirKey(a, b)]);
        usedDir[dirKey(a, b)] = 1;
        rule[f] = { a: a, b: b, off: ri(3) };
      } else {
        // 고정 회전은 0° — 돌린 사각형은 칸을 넘치고, 고정된 기울기는 규칙과 무관한 잡음일 뿐이다
        constVal[f] = (rotActive && f === 'shape') ? 'triangle' : f === 'rot' ? 0 : c[ri(3)];
      }
    });

    // 3×3 격자 생성
    function vecAt(r, c) {
      var v = {};
      Object.keys(FEATS).forEach(function (f) {
        if (rule[f]) { var idx = ((rule[f].off + rule[f].a * r + rule[f].b * c) % 3 + 3) % 3; v[f] = cand[f][idx]; }
        else v[f] = constVal[f];
      });
      return v;
    }
    var grid = [];
    for (var r = 0; r < 3; r++) { grid[r] = []; for (var c = 0; c < 3; c++) grid[r][c] = vecAt(r, c); }
    var correct = grid[2][2];

    // 보기: 변하는 특징은 격자에 나오는 세 값을 모두 후보로. 조합이 8개 미만(변하는 특징 1개)이면
    //   고정 특징 하나씩을 두 값으로 흔들어 보충한다. 정답 + 오답 4 = 5지선다.
    var opts = null;
    for (var ot = 0; ot < 20 && !opts; ot++) {
      var axes = shuffle(active.slice()).map(function (f) { return { f: f, vals: [correct[f]].concat(cand[f].filter(function (v) { return v !== correct[f]; })) }; });
      var size = axes.reduce(function (s, ax) { return s * ax.vals.length; }, 1);
      shuffle(Object.keys(constVal)).forEach(function (f) {
        if (size >= 8 || f === 'rot' || (rotActive && f === 'shape')) return;   // 회전·(돌아가는 삼각형의) 모양 보충은 사각형을 돌리게 된다
        var alt = cand[f].filter(function (v) { return v !== correct[f]; });
        if (!alt.length) return;
        axes.push({ f: f, vals: [correct[f], pick(alt)] }); size *= 2;
      });
      // ★고정 특징(모든 칸이 같은 값)이 다른 오답은 격자만 흘끗 봐도 지워진다 → 둘 이상은 고정 특징을 정답과 공유.
      //   변하는 특징이 하나(d1)면 그 둘은 "변하는 특징만 다른 두 값" 으로 정해져 정답과 한 무리가 되고,
      //   정답 값을 나눠 가질 오답까지 더하면 정답이 늘 가장 닮은 보기가 된다(전수로 확인: 가능한 조합 0) → d1 은 하나.
      var needShare = active.length >= 2 ? 2 : 1;
      opts = gridOptions(correct, axes, function (w4) {
        return w4.filter(function (w) { return Object.keys(constVal).every(function (f) { return w[f] === correct[f]; }); }).length >= needShare;
      });
    }
    if (!opts) return genMatrix(d);
    var all = shuffle(opts.concat([correct]));
    var answer = all.indexOf(correct);

    // 스템 HTML (3×3, 마지막 칸 ?)
    var cells = '';
    for (var rr = 0; rr < 3; rr++) for (var cc = 0; cc < 3; cc++) {
      if (rr === 2 && cc === 2) cells += '<div class="mx-cell mx-q">?</div>';
      else cells += '<div class="mx-cell">' + cellSVG(grid[rr][cc], 96) + '</div>';
    }
    var stemHTML = '<div class="mx-grid">' + cells + '</div>';
    var optHTML = all.map(function (v) { return cellSVG(v, 88); });

    // 해설
    var lines = active.map(function (f) {
      var rl = rule[f], how;
      var seq = rl.a === 0 ? [grid[0][0], grid[0][1], grid[0][2]] : [grid[0][0], grid[1][0], grid[2][0]];
      var vals = ' (' + seq.map(function (v) { return valL(f, v[f]); }).join(rl.a === 0 || rl.b === 0 ? ' → ' : ', ') + ')';
      var seqKo = vals.slice(2, -1);
      if (rl.a === 0) how = te('가로줄마다 왼쪽에서 오른쪽으로 ' + seqKo + ' 순서로 바뀝니다.', 'changes left→right (each row same flow)' + vals);
      else if (rl.b === 0) how = te('세로줄마다 위에서 아래로 ' + seqKo + ' 순서로 바뀝니다.', 'changes top→bottom (each column same flow)' + vals);
      else how = te('가로줄과 세로줄마다 ' + seqKo + josa(seqKo, '이', '가').slice(seqKo.length) + ' 한 번씩 나옵니다(대각 규칙).', 'each row & column has all three once (diagonal)' + vals);
      return (LANG === 'en' ? '- ' : '· ') + featL(f) + ': ' + how;
    });
    var feats = active.map(function (f) { return featL(f); }).join('·');
    var explain = (LANG === 'en' ? ('Changing features (' + active.length + '): ' + feats.replace(/·/g, ', ') + '\n') : ('바뀌는 특징은 ' + feats + '입니다.\n')) + lines.join('\n');

    return { type: 'matrix', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: 'v' + active.length, explain: explain };
  }

  // ─────────────────────────────────────────────────────────────
  //  타입 2: 수열추리 — 숫자수열 + 문자추리(가나다·알파벳). 같은 카드(수열추리).
  // ─────────────────────────────────────────────────────────────
  // 수열 솔버: 흔한 풀이 규칙들이 s 다음 항으로 내놓는 값의 집합({값:1}).
  //   생성기는 이 집합이 정확히 {정답} 일 때만 낸다 — 다른 규칙으로 읽으면 다른 답이 나오는 수열은 다시 뽑는다.
  //   규칙마다 "정하는 데 쓰는 항 + 확인 1항 이상" 이 보일 때만 적용한다(항이 모자라면 아무 규칙이나 맞는다).
  function seqNexts(s) {
    var out = {}, m = s.length, r, k, c;
    function add(x) { if (isFinite(x) && x === Math.round(x)) out[x] = 1; }
    function df(a) { var o = []; for (var j = 1; j < a.length; j++) o.push(a[j] - a[j - 1]); return o; }
    function same(a) { return a.length > 0 && a.every(function (x) { return x === a[0]; }); }
    function rat(a) {                                   // 일정한 정수비(0 없음)면 그 비, 아니면 0
      if (a.length < 2 || a.some(function (x) { return x === 0; })) return 0;
      var q = a[1] / a[0];
      return (q === Math.round(q) && a.slice(1).every(function (x, j) { return x === a[j] * q; })) ? q : 0;
    }
    function last(a) { return a[a.length - 1]; }
    var d = df(s), dd = df(d), d3 = df(dd);
    if (m >= 3 && same(d)) add(last(s) + d[0]);                                                          // 등차
    if (m >= 3 && (r = rat(s))) add(last(s) * r);                                                         // 등비
    if (m >= 3 && s.slice(2).every(function (x, j) { return x === s[j] + s[j + 1]; })) add(s[m - 1] + s[m - 2]); // 피보나치
    if (m >= 4) { c = s[2] - s[1] - s[0]; if (s.slice(2).every(function (x, j) { return x === s[j] + s[j + 1] + c; })) add(s[m - 1] + s[m - 2] + c); } // 앞 두 수 합 + c
    if (m >= 4 && s.slice(3).every(function (x, j) { return x === s[j] + s[j + 1] + s[j + 2]; })) add(s[m - 1] + s[m - 2] + s[m - 3]); // 앞 세 수 합
    if (m >= 4 && same(dd)) add(last(s) + last(d) + dd[0]);                                              // 계차가 등차
    if (m >= 4 && (r = rat(d))) add(last(s) + last(d) * r);                                               // 계차가 등비
    if (m >= 5 && same(d3)) add(last(s) + last(d) + last(dd) + d3[0]);                                    // 계차의 계차가 등차
    if (m >= 5 && (r = rat(dd))) add(last(s) + last(d) + last(dd) * r);                                   // 계차의 계차가 등비
    if (m >= 4 && d[0] !== 0) { k = d[1] / d[0];                                                          // ×k + c
      if (k === Math.round(k) && k !== 0 && k !== 1) { c = s[1] - k * s[0]; if (s.slice(1).every(function (x, j) { return x === k * s[j] + c; })) add(k * last(s) + c); } }
    // 두 연산 교대(짝수 번째 칸 이동 = 연산 A, 홀수 번째 = 연산 B). 각 연산은 +c 또는 ×k, 두 번 이상 보여야 한다.
    if (m >= 5) {
      var opFit = function (par) {
        var fr = [], to = [];
        for (var j = par; j + 1 < m; j += 2) { fr.push(s[j]); to.push(s[j + 1]); }
        var ops = [], dl = to.map(function (x, j) { return x - fr[j]; });
        if (same(dl)) ops.push(function (x) { return x + dl[0]; });
        if (fr.every(function (x) { return x !== 0; })) { var q = to[0] / fr[0];
          if (q === Math.round(q) && q !== 1 && to.every(function (x, j) { return x === fr[j] * q; })) ops.push(function (x) { return x * q; }); }
        return ops;
      };
      var o0 = opFit(0), o1 = opFit(1);
      if (o0.length && o1.length) ((m - 1) % 2 === 0 ? o0 : o1).forEach(function (f) { add(f(last(s))); });
    }
    // 홀짝 다른 규칙: 두 부분수열이 각각 등차 또는 등비(3항 이상)
    if (m >= 6) {
      var simple = function (a) { var o = [], da = df(a), q; if (same(da)) o.push(last(a) + da[0]); if ((q = rat(a))) o.push(last(a) * q); return o; };
      var pe = simple(s.filter(function (_, j) { return j % 2 === 0; })), po = simple(s.filter(function (_, j) { return j % 2 === 1; }));
      if (pe.length && po.length) (m % 2 === 0 ? pe : po).forEach(add);
    }
    // 세 개씩 묶음(군수열): 다 보이는 묶음이 둘 이상이고 마지막 묶음의 셋째가 빈칸일 때
    if (m >= 8 && m % 3 === 2) {
      var gs = []; for (var g = 0; g + 2 < m; g += 3) gs.push(s.slice(g, g + 3));
      var la = s[m - 2], lb = s[m - 1];
      GROUP_SOLVE.forEach(function (f) { if (gs.every(function (t) { return f(t[0], t[1]) === t[2]; })) add(f(la, lb)); });
    }
    return out;
  }
  // 두 개씩 짝지어 읽기: (6,12)(7,14)(9,18) 처럼 짝 안의 관계(+c·×k)가 일정하면 짝의 앞수 6,7,9 를 "증가폭이 등차"로 이어 갈 수 있다.
  //   앞수가 셋이면 늘 맞는 읽기라 seqNexts 에 넣으면 교대 수열이 다 막힌다 → 그 값이 보기에 있을 때만 다시 뽑는다.
  function seqPairGrow(s) {
    var x = [], dl = [], q = [];
    for (var j = s.length % 2; j + 1 < s.length; j += 2) { x.push(s[j]); dl.push(s[j + 1] - s[j]); q.push(s[j + 1] / s[j]); }
    var same = function (a) { return a.every(function (v) { return v === a[0]; }); };
    return x.length === 3 && (same(dl) || same(q)) ? x[2] + 2 * (x[2] - x[1]) - (x[1] - x[0]) : null;
  }
  // 군수열 솔버 규칙: 묶음의 셋째 = f(첫째, 둘째). 생성 규칙(SEQ_GROUP)보다 넓게 — 다른 규칙으로도 맞으면 모호하다.
  var GROUP_SOLVE = (function () {
    var L = [
      function (a, b) { return a + b; }, function (a, b) { return a - b; }, function (a, b) { return b - a; }, function (a, b) { return a * b; },
      function (a, b) { return 2 * a + b; }, function (a, b) { return a + 2 * b; }, function (a, b) { return 2 * a - b; }, function (a, b) { return 2 * b - a; },
      function (a, b) { return 3 * a + b; }, function (a, b) { return a + 3 * b; },
      function (a, b) { return a * b + a; }, function (a, b) { return a * b + b; }, function (a, b) { return a * b - a; }, function (a, b) { return a * b - b; },
      function (a, b) { return a * a + b; }, function (a, b) { return a * a - b; }, function (a, b) { return a + b * b; }, function (a, b) { return b * b - a; },
      function (a, b) { return a * b + a + b; }, function (a, b) { return a * b - a - b; }, function (a, b) { return (a + b) * a; }, function (a, b) { return (a + b) * b; },
      function (a, b) { return a * a + b * b; }, function (a, b) { return (a + b) * (a + b); }, function (a, b) { return (a - b) * (a - b); }, function (a, b) { return a * a - b * b; },
      function (a, b) { return 2 * a * b; }, function (a, b) { return a * a * b; }, function (a, b) { return a * b * b; }
    ];
    L.push(function (a, b) { return a * 10 + b; });
    [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].forEach(function (k) {
      L.push(function (a, b) { return a + b + k; }, function (a, b) { return a * b + k; }, function (a, b) { return a - b + k; },
        function (a, b) { return 2 * a + b + k; }, function (a, b) { return a + 2 * b + k; });
    });
    [2, 3, 4, 5].forEach(function (k) { L.push(function (a, b) { return (a + b) * k; }, function (a, b) { return (a - b) * k; }, function (a, b) { return a * b * k; }); });
    return L;
  })();
  // 분수 수열 솔버: 분자·분모를 각각 위 규칙으로 읽은 조합 + "앞 분모가 다음 분자, 분자+분모가 다음 분모" 연쇄.
  function fracNexts(ns, ds) {
    var out = {}, pn = Object.keys(seqNexts(ns)), pd = Object.keys(seqNexts(ds)), m = ns.length;
    pn.forEach(function (a) { pd.forEach(function (b) { out[a + '/' + b] = 1; }); });
    if (ns.slice(1).every(function (x, j) { return x === ds[j]; }) && ds.slice(1).every(function (x, j) { return x === ns[j] + ds[j]; }))
      out[ds[m - 1] + '/' + (ns[m - 1] + ds[m - 1])] = 1;
    return out;
  }

  function genLetterSeq(d) {
    d = clamp(d, 1, 5);
    // ★시드 출제에서는 알파벳 하나로 고정한다. 가나다(14자)와 알파벳(26자)은 길이가 달라
    //   ri() 소비 횟수가 갈리고 그 뒤 난수 흐름이 통째로 어긋났다 — 365일 중 49일이
    //   한국어 사용자와 영어 사용자에게 서로 다른 문항이었다(첫 분기는 100% 이 유형).
    var ALPHAS = SEEDED
      ? [{ name: te('알파벳 순서', 'the alphabet'), AL: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') }]
      : (LANG === 'en')
        ? [{ name: 'the alphabet', AL: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') }]
        : [{ name: '가나다 순서', AL: '가나다라마바사아자차카타파하'.split('') },
           { name: '알파벳 순서', AL: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') }];
    var a = pick(ALPHAS), AL = a.AL, N = AL.length, n = 5;
    var step = d <= 2 ? (1 + ri(2)) : (2 + ri(3));
    var maxStart = N - 1 - step * (n - 1);
    if (maxStart < 0) { step = 1; maxStart = N - 1 - step * (n - 1); }
    var a0 = ri(maxStart + 1), idx = [];
    for (var i = 0; i < n; i++) idx.push(a0 + step * i);
    var correct = idx[n - 1], shown = idx.slice(0, n - 1);
    // 함정 = 간격을 한 칸 잘못 센 값. 알파벳 경계(0..N-1) 안에서만 만든다.
    var opts = numOptions(correct, { min: 0, max: N - 1, trap: [correct - step, correct + step, shown[n - 2] + 1] });
    for (var j = 0; j < N && opts.length < 4; j++) { if (opts.indexOf(j) < 0 && j !== correct) opts.push(j); }   // 결정적 채움(무한루프 방지)
    opts = opts.slice(0, 4);
    var all = shuffle(opts.concat([correct])), answer = all.indexOf(correct);
    var stemHTML = '<div class="seq">' + shown.map(function (x) { return '<span class="seq-n">' + AL[x] + '</span>'; }).join('<span class="seq-c">,</span>') +
      '<span class="seq-c">,</span><span class="seq-n seq-q">?</span></div>';
    var optHTML = all.map(function (x) { return '<span class="opt-num">' + AL[x] + '</span>'; });
    return { type: 'sequence', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: 'letter',
      explain: (LANG === 'en'
        ? ('Each letter is ' + step + ' after the previous one in ' + a.name + ' (' + AL[shown[0]] + '→' + AL[shown[1]] + ').\nNext letter is ' + AL[correct] + '.')
        : (a.name + '에서 ' + step + '칸씩 다음 글자로 넘어갑니다(' + AL[shown[0]] + '→' + AL[shown[1]] + ').\n다음 글자는 ' + AL[correct] + '입니다.')) };
  }

  // 정답이 솔버 집합의 유일한 원소인가
  function seqUnique(preds, correct) { var ks = Object.keys(preds); return ks.length === 1 && ks[0] === String(correct); }
  // 오답 고르기: 그럴듯한 틀린 규칙의 결과(cands, 앞쪽이 더 그럴듯함)로 먼저 채우고, 모자라면 가까운 수.
  //   정답 순위는 numOptions 처럼 무작위로 정한 뒤 그 순위에 맞는 쪽 후보를 쓴다(크기 순서만 보고 찍는 길을 막는다).
  function seqWrongOpts(correct, cands, lo) {
    return numOptions(correct, { min: lo == null ? 1 : lo, max: 999, trap: cands, spread: Math.max(3, Math.round(Math.abs(correct) / 12)) });
  }
  function seqStem(items) {
    return '<div class="seq">' + items.map(function (x) { return '<span class="seq-n">' + x + '</span>'; }).join('<span class="seq-c">,</span>') +
      '<span class="seq-c">,</span><span class="seq-n seq-q">?</span></div>';
  }
  // 분수는 분자 위·분모 아래로 쌓아 그린다. data-f 는 검사용 원문.
  function fracHTML(n, dn) {
    return '<span class="seq-f" data-f="' + n + '/' + dn + '" role="img" aria-label="' + n + '/' + dn + '" style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.1;font-size:.82em">' +
      '<span style="padding:0 .25em .1em;border-bottom:.09em solid currentColor">' + n + '</span><span style="padding:.1em .25em 0">' + dn + '</span></span>';
  }
  function seqJ(str, a, b) { return str + ('2459'.indexOf(String(str).slice(-1)) >= 0 ? b : a); }   // 숫자로 끝나는 말 뒤 조사
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  // 군수열 생성 규칙. f = 셋째, fm = 숫자를 넣은 식, ko/en = 말로 쓴 규칙.
  var SEQ_GROUP = {
    4: [
      { f: function (a, b) { return a * b + 1; }, fm: function (a, b) { return a + '×' + b + '+1'; }, ko: '첫째×둘째+1', en: '1st × 2nd + 1' },
      { f: function (a, b) { return a * b - 1; }, fm: function (a, b) { return a + '×' + b + '−1'; }, ko: '첫째×둘째−1', en: '1st × 2nd − 1' },
      { f: function (a, b) { return (a + b) * 2; }, fm: function (a, b) { return '(' + a + '+' + b + ')×2'; }, ko: '(첫째+둘째)×2', en: '(1st + 2nd) × 2' },
      { f: function (a, b) { return 2 * a + b; }, fm: function (a, b) { return a + '×2+' + b; }, ko: '첫째×2+둘째', en: '1st × 2 + 2nd' },
      { f: function (a, b) { return a + 2 * b; }, fm: function (a, b) { return a + '+' + b + '×2'; }, ko: '첫째+둘째×2', en: '1st + 2nd × 2' },
      { f: function (a, b) { return a * b + a; }, fm: function (a, b) { return a + '×' + b + '+' + a; }, ko: '첫째×둘째+첫째', en: '1st × 2nd + 1st' }
    ],
    5: [
      { f: function (a, b) { return a * a + b; }, fm: function (a, b) { return a + '²+' + b; }, ko: '첫째²+둘째', en: '1st² + 2nd' },
      { f: function (a, b) { return a * a - b; }, fm: function (a, b) { return a + '²−' + b; }, ko: '첫째²−둘째', en: '1st² − 2nd' },
      { f: function (a, b) { return a + b * b; }, fm: function (a, b) { return a + '+' + b + '²'; }, ko: '첫째+둘째²', en: '1st + 2nd²' },
      { f: function (a, b) { return a * b + a + b; }, fm: function (a, b) { return a + '×' + b + '+' + a + '+' + b; }, ko: '첫째×둘째+첫째+둘째', en: '1st × 2nd + 1st + 2nd' },
      { f: function (a, b) { return a * b - a - b; }, fm: function (a, b) { return a + '×' + b + '−' + a + '−' + b; }, ko: '첫째×둘째−첫째−둘째', en: '1st × 2nd − 1st − 2nd' },
      { f: function (a, b) { return (a + b) * b; }, fm: function (a, b) { return '(' + a + '+' + b + ')×' + b; }, ko: '(첫째+둘째)×둘째', en: '(1st + 2nd) × 2nd' }
    ]
  };

  // 실전형(SKCT 수열추리, d4~5): 계차의 계차 · ×와 + 교대 · 분수 · 군수열 · 홀짝 다른 규칙 · 피보나치 변형.
  //   한 문항 40초 안팎, 항은 1~999 정수(분수는 기약분수). 답이 솔버 집합의 유일한 원소일 때만 낸다.
  function genSeqHard(d) {
    var EN = (LANG === 'en');
    var fam = pick(['diff2', 'altop', 'frac', 'group', 'interleave', 'fibvar']);
    var q = null;
    for (var tries = 0; tries < 80 && !q; tries++) q = seqHardBuild(fam, d, EN);
    if (!q) return genSeqHard(d);
    return q;
  }
  function seqHardBuild(fam, d, EN) {
    var s = [], i, t, correct, cands, ko, en, n;
    var okRange = function (a) { return a.every(function (x) { return x === Math.round(x) && x >= 1 && x <= 999; }); };
    var last = function (a, k) { return a[a.length - 1 - (k || 0)]; };
    var df = function (a) { var o = []; for (var j = 1; j < a.length; j++) o.push(a[j] - a[j - 1]); return o; };
    var sg = function (x) { return (x < 0 ? '−' : '+') + Math.abs(x); };

    if (fam === 'frac') {
      var ns = [], ds = [], v = d === 4 ? 'aa' : pick(['chain', 'ag']);
      n = 6;
      if (v === 'aa') {                   // 분자 +a, 분모 +b
        var na = 1 + ri(4), a = 1 + ri(3), db = na + 1 + ri(5), b = 1 + ri(4);
        for (i = 0; i < n; i++) { ns.push(na + a * i); ds.push(db + b * i); }
        ko = '분자는 ' + a + '씩, 분모는 ' + b + '씩 커집니다.'; en = 'Numerators go up by ' + a + ', denominators by ' + b + '.';
      } else if (v === 'chain') {         // 앞 분모가 다음 분자, 분자+분모가 다음 분모
        ns.push(1 + ri(3)); ds.push(ns[0] + 1 + ri(3));
        for (i = 1; i < n; i++) { ns.push(ds[i - 1]); ds.push(ns[i - 1] + ds[i - 1]); }
        ko = '앞 항의 분모가 다음 분자가 되고, 앞 항의 분자+분모가 다음 분모가 됩니다.'; en = 'Each denominator becomes the next numerator; numerator + denominator becomes the next denominator.';
      } else {                            // 분자 +a, 분모는 차이가 1씩 커짐
        var na2 = 1 + ri(4), a2 = 1 + ri(3), d0 = na2 + 1 + ri(4), g0 = 1 + ri(3);
        for (i = 0; i < n; i++) { ns.push(na2 + a2 * i); ds.push(d0 + g0 * i + i * (i - 1) / 2); }
        var gd = df(ds.slice(0, n - 1));
        ko = '분자는 ' + a2 + '씩 커지고, 분모는 차이가 ' + gd.join(', ') + '…로 1씩 커집니다.';
        en = 'Numerators go up by ' + a2 + '; denominator gaps grow by 1 (' + gd.join(', ') + ', …).';
      }
      if (!okRange(ns) || !okRange(ds) || ns.some(function (x, j) { return gcd(x, ds[j]) !== 1; })) return null;
      var cn = ns[n - 1], cd = ds[n - 1], sn = ns.slice(0, n - 1), sd = ds.slice(0, n - 1);
      if (!seqUnique(fracNexts(sn, sd), cn + '/' + cd)) return null;
      // 오답 = 분자만/분모만 틀린 규칙. 분자 후보·분모 후보를 섞어 (정답 분자, 틀린 분모) (틀린 분자, 정답 분모) …
      //   정답 분자·분모와 틀린 분자·분모 하나씩이 똑같이 두 번 나오게 해, 가장 흔한 분자·분모만 보고 찍으면 넷 중 하나가 된다.
      var wrongOf = function (arr, cv) {
        var l = last(arr), l2 = last(arr, 1), w = [cv + (cv - l), l + (l - l2), cv + 1, cv - 1, cv + 2, cv - 2];   // 한 칸 더 감 · 앞 차이 그대로 · 하나 어긋남
        if (v === 'aa') w.unshift(l + (arr === sn ? b : a));   // 분자·분모 증가폭을 바꿔 씀
        var o = []; w.forEach(function (x) { if (x >= 1 && x !== cv && o.indexOf(x) < 0) o.push(x); });
        return o.slice(0, 4);
      };
      // 항이 모두 기약·진분수이므로 보기도 그래야 한다(약분되는 보기·1 이상인 보기는 풀지 않고 지워진다).
      //   값이 같은 두 보기(2/3·4/6)도 금지. 후보를 섞어 조건을 모두 맞는 첫 조합을 쓴다.
      var wnL = shuffle(wrongOf(sn, cn)), wdL = shuffle(wrongOf(sd, cd)), pairs = null;
      var good = function (p) { return gcd(p[0], p[1]) === 1 && p[0] < p[1]; };
      for (var x0 = 0; x0 < wnL.length && !pairs; x0++) for (var x1 = 0; x1 < wnL.length && !pairs; x1++) {
        if (x1 === x0) continue;
        for (var y0 = 0; y0 < wdL.length && !pairs; y0++) for (var y1 = 0; y1 < wdL.length && !pairs; y1++) {
          if (y1 === y0) continue;
          var pc = [[cn, cd], [cn, wdL[y0]], [wnL[x0], cd], [wnL[x0], wdL[y0]], [wnL[x1], wdL[y1]]];
          var val = pc.map(function (p) { return p[0] / p[1]; });
          if (pc.every(good) && val.every(function (x, j) { return val.indexOf(x) === j; })) pairs = pc;
        }
      }
      if (!pairs) return null;
      var allF = shuffle(pairs), ansF = allF.indexOf(pairs[0]);
      var stemF = '<div class="seq">' + sn.map(function (x, j) { return '<span class="seq-n">' + fracHTML(x, sd[j]) + '</span>'; }).join('<span class="seq-c">,</span>') +
        '<span class="seq-c">,</span><span class="seq-n seq-q">?</span></div>';
      return { type: 'sequence', difficulty: d, stemHTML: stemF, options: allF.map(function (p) { return '<span class="opt-num">' + fracHTML(p[0], p[1]) + '</span>'; }),
        answer: ansF, tag: 'frac',
        explain: EN ? (en + '\nThe next term is ' + cn + '/' + cd + '.') : (ko + '\n다음 항은 ' + cn + '/' + cd + '입니다.') };
    }

    if (fam === 'group') {
      var rules = SEQ_GROUP[d], rl = pick(rules), gs = [], seen = {};
      for (i = 0; i < 3; i++) {
        var ga, gb, tk = 0;
        do { ga = 2 + ri(8); gb = 1 + ri(9); tk++; } while (tk < 20 && (seen[ga + ',' + gb] || ga === gb));
        seen[ga + ',' + gb] = 1; gs.push([ga, gb, rl.f(ga, gb)]);
      }
      var flat = [].concat(gs[0], gs[1], gs[2]);
      if (!okRange(flat)) return null;
      correct = gs[2][2];
      var shownG = flat.slice(0, 8);
      if (!seqUnique(seqNexts(shownG), correct)) return null;
      // 오답 = 다른 묶음 규칙을 마지막 묶음에 쓴 값(가까운 것부터)
      var A = gs[2][0], B = gs[2][1];
      cands = [];
      SEQ_GROUP[4].concat(SEQ_GROUP[5]).forEach(function (r2) { var x = r2.f(A, B); if (x !== correct) cands.push(x); });
      cands = cands.concat([A * B, A + B, correct + 1, correct - 1]).filter(function (x) { return x >= 1; });
      cands.sort(function (x, y) { return Math.abs(x - correct) - Math.abs(y - correct); });
      var opts = seqWrongOpts(correct, cands.slice(0, 8));
      var allG = shuffle(opts.concat([correct]));
      var box = 'display:inline-flex;align-items:center;gap:.3em;padding:.1em .45em;border:1.5px solid var(--line,#dfe3f0);border-radius:10px;white-space:nowrap';
      var stemG = '<div class="seq">' + gs.map(function (g, gi) {
        return '<span class="seq-g" style="' + box + '">' + g.map(function (x, j) {
          return (gi === 2 && j === 2) ? '<span class="seq-n seq-q">?</span>' : '<span class="seq-n">' + x + '</span>';
        }).join('<span class="seq-c">,</span>') + '</span>';
      }).join('') + '</div>';
      var ex1 = gs.slice(0, 2).map(function (g) { return rl.fm(g[0], g[1]) + '=' + g[2]; }).join(', ');
      return { type: 'sequence', difficulty: d, stemHTML: stemG, options: allG.map(function (x) { return '<span class="opt-num">' + x + '</span>'; }),
        answer: allG.indexOf(correct), tag: 'group',
        explain: EN ? ('In each group of three, the 3rd number = ' + rl.en + '.\n' + ex1 + ', so the last group gives ' + rl.fm(A, B) + '=' + correct + '.')
          : ('각 묶음의 셋째 수는 ' + rl.ko + '입니다.\n' + ex1 + '이므로 마지막 묶음은 ' + rl.fm(A, B) + '=' + correct + '입니다.') };
    }

    if (fam === 'diff2') {                // 계차의 계차: d4 = 등차로 커짐, d5 = 2배로 커짐
      n = 7; t = 1 + ri(9);
      var dv = 1 + ri(3), ddv = 1 + ri(3), e = 1 + ri(2);
      if (d === 5 && dv === ddv) return null;   // 첫 차 = 첫 계차면 그냥 ×2 등비수열이 된다
      for (i = 0; i < n; i++) { s.push(t); t += dv; dv += ddv; ddv = d === 4 ? ddv + e : ddv * 2; }
      var sh = s.slice(0, n - 1), D1 = df(sh), D2 = df(D1);
      correct = s[n - 1];
      var dn = correct - last(sh), sl = last(sh);
      cands = d === 4
        ? [sl + last(D1) + last(D2), sl + last(D1), correct + e, correct + last(D2), correct - 2 * e]
        : [sl + last(D1) + last(D2), sl + last(D1) + last(D2) + (last(D2) - last(D2, 1)), correct + 2 * last(D2), sl + 2 * last(D1), sl + last(D1)];
      ko = '이웃한 두 수의 차는 ' + D1.join(', ') + '이고, 그 차의 차는 ' + josaRo(D2.join(', ')) + ' ' + (d === 4 ? e + '씩' : '2배씩') + ' 커집니다.\n다음 차는 ' + dn + '이므로 ' + sl + '+' + dn + '=' + correct + '입니다.';
      en = 'Gaps are ' + D1.join(', ') + '; the gaps between them (' + D2.join(', ') + ') ' + (d === 4 ? 'grow by ' + e : 'double') + '.\nNext gap is ' + dn + ', so ' + sl + ' + ' + dn + ' = ' + correct + '.';
      s = sh;
    } else if (fam === 'altop') {         // ×k 와 ±c 를 번갈아
      n = 7;
      var k = d === 4 ? 2 + ri(2) : 3, c = d === 4 ? 1 + ri(6) : -(1 + ri(9)), mulFirst = ri(2) === 0;
      if (d === 5 && ri(2) === 0) { k = 2; c = -(1 + ri(5)); }
      t = 2 + ri(d === 4 ? 4 : 6);
      var fM = function (x) { return x * k; }, fA = function (x) { return x + c; };
      for (i = 0; i < n; i++) { s.push(t); t = ((i % 2 === 0) === mulFirst) ? fM(t) : fA(t); }
      correct = s[n - 1];
      var sh2 = s.slice(0, n - 1), l2 = last(sh2), nextMul = ((n - 2) % 2 === 0) === mulFirst;
      var mk = '×' + k, ac = sg(c), opA = mulFirst ? mk : ac, opB = mulFirst ? ac : mk, now = nextMul ? mk : ac;
      cands = [nextMul ? fA(l2) : fM(l2), l2 + (l2 - last(sh2, 1)), nextMul ? l2 + k : l2 * Math.abs(c), nextMul ? fA(fM(l2)) : fM(fA(l2)), correct + (nextMul ? k : 1), correct - 1];
      ko = seqJ(opA, '과', '와') + ' ' + seqJ(opB, '을', '를') + ' 번갈아 적용합니다.\n다음은 ' + now + ' 차례이므로 ' + l2 + now + '=' + correct + '입니다.';
      en = 'Apply ' + opA + ' and ' + opB + ' alternately.\nNext is ' + now + ': ' + l2 + ' ' + now.charAt(0) + ' ' + now.slice(1) + ' = ' + correct + '.';
      s = sh2;
    } else if (fam === 'interleave') {    // 홀수 번째·짝수 번째가 서로 다른 규칙
      n = 7 + ri(2);
      var mkRule = function (kind) {
        if (kind === 'add') { var p = 2 + ri(7); return { kind: kind, p: p, s0: 1 + ri(9), f: function (x) { return x + p; }, ko: '+' + p + '씩', en: '+' + p }; }
        if (kind === 'sub') { var p2 = 2 + ri(6); return { kind: kind, p: p2, s0: 30 + ri(40), f: function (x) { return x - p2; }, ko: '−' + p2 + '씩', en: '−' + p2 }; }
        var p3 = 2 + ri(2); return { kind: kind, p: p3, s0: 1 + ri(4), f: function (x) { return x * p3; }, ko: '×' + p3 + '씩', en: '×' + p3 };
      };
      var kinds = d === 4 ? shuffle([pick(['add', 'mul']), 'add']) : shuffle([pick(['mul', 'sub']), pick(['add', 'mul'])]);
      var R = [mkRule(kinds[0]), mkRule(kinds[1])];
      if (R[0].kind === R[1].kind && R[0].p === R[1].p) return null;
      var cur = [R[0].s0, R[1].s0];
      for (i = 0; i < n; i++) { var w = i % 2; s.push(cur[w]); cur[w] = R[w].f(cur[w]); }
      correct = s[n - 1];
      var sh3 = s.slice(0, n - 1), me = (n - 1) % 2, ot = 1 - me, myLast = sh3[sh3.length - 2], otLast = last(sh3);
      cands = [R[ot].f(myLast), R[ot].f(otLast), correct + (R[me].kind === 'mul' ? myLast : R[me].p), myLast + (myLast - sh3[sh3.length - 4]), otLast + (otLast - last(sh3, 1)), R[me].kind === 'mul' ? myLast + R[me].p : myLast * 2];
      var pos = function (w) { return w === 0 ? te('홀수', 'odd') : te('짝수', 'even'); };
      ko = '홀수 번째는 ' + R[0].ko + ', 짝수 번째는 ' + R[1].ko + ' 변합니다.\n?는 ' + pos(me) + ' 번째이므로 ' + myLast + (R[me].kind === 'mul' ? '×' : R[me].kind === 'add' ? '+' : '−') + R[me].p + '=' + correct + '입니다.';
      en = 'Odd positions go ' + R[0].en + ', even positions ' + R[1].en + '.\n? is in an ' + pos(me) + ' position: ' + myLast + ' ' + R[me].en.charAt(0) + ' ' + R[me].en.slice(1) + ' = ' + correct + '.';
      s = sh3;
    } else {                              // fibvar: 앞 두 수의 합 + k, d5 는 앞 세 수의 합도
      n = 7;
      var tri = d === 5 && ri(2) === 0, kk = 0;
      if (tri) { s = [1 + ri(3), 1 + ri(3), 1 + ri(4)]; for (i = 3; i < n; i++) s.push(s[i - 1] + s[i - 2] + s[i - 3]); }
      else {
        kk = pick(d === 4 ? [1, 2, 3, -1] : [2, 3, 4, -2, -3]);
        s = [1 + ri(4)]; s.push(s[0] + ri(4));
        for (i = 2; i < n; i++) s.push(s[i - 1] + s[i - 2] + kk);
      }
      correct = s[n - 1];
      var sh4 = s.slice(0, n - 1), a1 = last(sh4), a2_ = last(sh4, 1), a3 = last(sh4, 2);
      cands = tri ? [a1 + a2_, a1 + a2_ + a3 + 1, correct + a3, a1 + (a1 - a2_), correct - 1]
        : [a1 + a2_, a1 + a2_ + 2 * kk, a1 + a2_ + a3, a1 + (a1 - a2_), correct + 1, correct - 1];
      if (tri) {
        ko = '앞의 세 수를 더하면 다음 수가 됩니다(' + s[0] + '+' + s[1] + '+' + s[2] + '=' + s[3] + ').\n다음은 ' + a3 + '+' + a2_ + '+' + a1 + '=' + correct + '입니다.';
        en = 'Each number is the sum of the previous three (' + s[0] + ' + ' + s[1] + ' + ' + s[2] + ' = ' + s[3] + ').\nNext: ' + a3 + ' + ' + a2_ + ' + ' + a1 + ' = ' + correct + '.';
      } else {
        ko = '앞의 두 수를 더하고 ' + seqJ(String(Math.abs(kk)), '을', '를') + (kk > 0 ? ' 더합니다' : ' 뺍니다') +
          '(' + s[0] + '+' + s[1] + sg(kk) + '=' + s[2] + ').\n다음은 ' + a2_ + '+' + a1 + sg(kk) + '=' + correct + '입니다.';
        en = 'Add the previous two, then ' + (kk > 0 ? 'add ' + kk : 'subtract ' + (-kk)) + ' (' + s[0] + ' + ' + s[1] + ' ' + sg(kk).replace(/^(.)/, '$1 ') + ' = ' + s[2] + ').\nNext: ' + a2_ + ' + ' + a1 + ' ' + sg(kk).replace(/^(.)/, '$1 ') + ' = ' + correct + '.';
      }
      s = sh4;
    }
    if (!okRange(s.concat([correct]))) return null;
    if (!seqUnique(seqNexts(s), correct)) return null;
    var opts2 = seqWrongOpts(correct, cands, 1);
    if (opts2.indexOf(seqPairGrow(s)) >= 0) return null;   // 다른 읽기의 값이 보기에 있으면 답이 둘
    var all = shuffle(opts2.concat([correct]));
    return { type: 'sequence', difficulty: d, stemHTML: seqStem(s), options: all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; }),
      answer: all.indexOf(correct), tag: fam, explain: EN ? en : ko };
  }

  function genSequence(d) {
    d = clamp(d, 1, 5);
    if (d >= 4) return genSeqHard(d);           // 실전형: 문자·단순 등차는 d3 까지만
    if (ri(3) === 0) return genLetterSeq(d);   // 1/3 확률로 문자추리
    var n = 5, seq, desc, kind;

    function build() {
      var k, a0, i, t;
      if (d <= 1) kind = 'add';
      else if (d === 2) kind = pick(['add', 'mul', 'add']);
      else kind = pick(['growdiff', 'fib', 'mul', 'square', 'muladd', 'geomdiff']);
      seq = [];
      if (kind === 'add') {            // 등차
        k = 2 + ri(7); a0 = 1 + ri(9);
        for (i = 0; i < n; i++) seq.push(a0 + k * i);
        desc = te('+' + k + '씩 더하는 등차수열입니다', 'Arithmetic: +' + k + ' each step');
      } else if (kind === 'mul') {     // 등비
        k = 2 + ri(2); a0 = 1 + ri(4);
        for (i = 0; i < n; i++) seq.push(a0 * Math.pow(k, i));
        desc = te('×' + k + '씩 곱하는 등비수열입니다', 'Geometric: ×' + k + ' each step');
      } else if (kind === 'growdiff') {// 차이가 등차로 증가
        a0 = 1 + ri(5); var dd = 1 + ri(4), step = 1 + ri(3); t = a0;
        for (i = 0; i < n; i++) { seq.push(t); t += dd; dd += step; }
        desc = te('이웃한 두 수의 차가 ' + step + '씩 커집니다', 'The gap grows by ' + step + ' each step');
      } else if (kind === 'fib') {     // 앞 두 항의 합
        var x = 1 + ri(3), y = x + ri(4); seq = [x, y];   // y>=x 오름차순 시작 → 규칙 인지 가능
        for (i = 2; i < n; i++) seq.push(seq[i - 1] + seq[i - 2]);
        desc = te('앞의 두 수를 더하면 다음 수가 됩니다', 'Each number is the sum of the previous two');
      } else if (kind === 'square') {  // 제곱 + 오프셋
        var off = ri(4); var base = 1 + ri(3);
        for (i = 0; i < n; i++) seq.push((base + i) * (base + i) + off);
        desc = te(base + '², ' + (base + 1) + '², ' + (base + 2) + '²…' + (off ? '에 ' + seqJ(String(off), '을', '를') + ' 더한 수열입니다' : '처럼 연속한 수의 제곱입니다'),
          'Consecutive squares (' + base + '², ' + (base + 1) + '², …)' + (off ? ' plus ' + off : ''));
      } else if (kind === 'muladd') {  // ×k +m
        k = 2 + ri(2); var m = 1 + ri(4); t = 1 + ri(3);
        for (i = 0; i < n; i++) { seq.push(t); t = t * k + m; }
        desc = te('앞 수에 ' + seqJ(String(k), '을', '를') + ' 곱하고 ' + seqJ(String(m), '을', '를') + ' 더합니다', 'Multiply by ' + k + ', then add ' + m);
      } else {                          // geomdiff: 차이가 ×2
        a0 = 1 + ri(4); var gd = 1 + ri(3), gk = 2; t = a0;
        for (i = 0; i < n; i++) { seq.push(t); t += gd; gd *= gk; }
        desc = te('이웃한 두 수의 차가 2배씩 커집니다', 'The gap doubles each step');
      }
    }

    var tries = 0;
    do { build(); tries++; }
    while (tries < 40 && (seq[seq.length - 1] > 9999 || !seqUnique(seqNexts(seq.slice(0, n - 1)), seq[n - 1])));

    var correct = seq[seq.length - 1];
    var shown = seq.slice(0, n - 1);

    // 오답: 규칙 오해(등차로 계속 간 값)를 함정으로 두고, 나머지는 순위를 섞어 만든다
    var opts = numOptions(correct, { min: 1,
      trap: [shown[shown.length - 1] + (shown[shown.length - 1] - shown[shown.length - 2]),
             Math.round(correct * 1.5)] });

    var all = shuffle(opts.concat([correct]));
    var answer = all.indexOf(correct);
    var optHTML = all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; });
    return { type: 'sequence', difficulty: d, stemHTML: seqStem(shown), options: optHTML, answer: answer, tag: kind,
      explain: (LANG === 'en' ? (desc + '.\nNext number is ' + correct + '.') : (desc + '.\n다음 수는 ' + correct + '입니다.')) };
  }

  // ─────────────────────────────────────────────────────────────
  //  타입 3: 다른 하나 찾기 (odd one out)
  //  6개 도형 중 5개는 한 가지 특징을 공유, 1개만 깬다.
  // ─────────────────────────────────────────────────────────────
  function genOdd(d) {
    d = clamp(d, 1, 5);
    var ruleFeat = pick(['shape', 'count', 'fill']);   // rot 제외 — 원 등 대칭도형서 회전이 안 보여 정답칸이 안 튐
    var vals = shuffle(FEATS[ruleFeat]);
    var shared = vals[0], oddVal = vals[1];
    // 노이즈 특징 = 비규칙 특징 중 가시성 높은 것부터 (rot 제외 — 원 등 대칭도형서 안 보여 헛노이즈)
    var noisy = ['shape', 'color', 'count', 'fill', 'size'].filter(function (f) { return f !== ruleFeat; });
    var noiseFeats = noisy.slice(0, clamp(d, 2, 4));   // 노이즈 특징 2~4개 = d로 방해 강도↑ (최소 2 → 6칸 distinct 보장)
    // ★d4·d5 도 개수·채움·삼각형 대 원처럼 한눈에 튀는 차이라 3초면 답이 나왔다(97%).
    //   d4 부터는 차이를 원↔육각형(윤곽이 비슷한 모양) 하나로 두고, 색·개수·채움(d5 는 크기까지)이
    //   칸마다 달라 눈이 그쪽으로 끌리게 한다. 차이는 그대로 한 칸뿐이다.
    if (d >= 4) {
      ruleFeat = 'shape';
      var pr = shuffle(['circle', 'hexagon']); shared = pr[0]; oddVal = pr[1];
      noiseFeats = d >= 5 ? ['color', 'count', 'fill', 'size'] : ['color', 'count', 'fill'];
    }

    var cells = [];
    for (var i = 0; i < 6; i++) {
      cells.push({ shape: 'circle', color: FEATS.color[0], fill: 1, count: 1, rot: 0, size: 1.0 });
      cells[i][ruleFeat] = shared;
    }
    // 앞 2개(가장 가시적인) 노이즈 특징으로 균형 그리드: 각 값 2회(싱글톤 없음→두번째 odd 방지)
    //  + 6개 (값,값) 조합이 모두 달라 6칸이 전부 시각적으로 구별됨.
    var grid = shuffle([[0, 0], [1, 1], [2, 2], [0, 1], [1, 2], [2, 0]]);
    var g0 = noiseFeats[0], g1 = noiseFeats[1];
    var gv0 = shuffle(FEATS[g0]).slice(0, 3), gv1 = shuffle(FEATS[g1]).slice(0, 3);
    cells.forEach(function (c, idx) { c[g0] = gv0[grid[idx][0]]; c[g1] = gv1[grid[idx][1]]; });
    // 추가 노이즈 특징은 균형 배치(각 값 2회 — 싱글톤 없음)
    noiseFeats.slice(2).forEach(function (f) {
      // 원↔육각형 문항의 크기 잡음은 중간·큼만 — 작은 육각형은 원과 구별이 안 된다
      var pool = (d >= 4 && f === 'size') ? shuffle([0.7, 1.0, 1.0]) : shuffle(FEATS[f]).slice(0, 3), arr = [];
      [2, 2, 2].forEach(function (cnt, ci) { for (var j = 0; j < cnt; j++) arr.push(pool[ci]); });
      arr = shuffle(arr);
      cells.forEach(function (c, idx) { c[f] = arr[idx]; });
    });
    var oddIdx = ri(6);
    cells[oddIdx][ruleFeat] = oddVal;

    var stemHTML = '<div class="odd-grid">' + cells.map(function (v, i) {
      return '<div class="odd-cell" data-i="' + i + '">' + cellSVG(v, 92) + '<span class="odd-lab">' + (i + 1) + '</span></div>';
    }).join('') + '</div>';
    var optHTML = cells.map(function (v, i) { return '<span class="opt-num">' + (i + 1) + '</span>'; });
    return { type: 'odd', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: oddIdx, tag: ruleFeat,
      explain: (LANG === 'en'
        ? ('The other five share the same ' + featL(ruleFeat) + ' (' + valL(ruleFeat, shared) + ').\nOnly #' + (oddIdx + 1) + ' differs (' + valL(ruleFeat, oddVal) + ').')
        : ('나머지 다섯은 ' + josa(FEAT_KR[ruleFeat], '이', '가') + ' 모두 ' + valL(ruleFeat, shared) + '입니다.\n' + (oddIdx + 1) + '번만 ' + valL(ruleFeat, oddVal) + '입니다.')) };
  }

  // ─────────────────────────────────────────────────────────────
  //  타입 4: 응용수리 (계산) — 거리·농도·비율·경우의수 등. 정답=유일한 정수.
  //  모든 템플릿은 정수 답이 나오도록 파라미터를 제약한다 (모호함 0).
  // ─────────────────────────────────────────────────────────────
  // 자료해석 — 표(구성비/수치) 읽고 계산. 정답=정수 유일. 응용수리 카드에 흡수.
  function genDataTable(d) {
    d = clamp(d, 1, 5);
    var EN = (LANG === 'en');
    var labels = pick(EN ? [['A', 'B', 'C', 'D'], ['P', 'Q', 'R', 'S'], ['Jan', 'Feb', 'Mar', 'Apr'], ['North', 'South', 'East', 'West']]
      : [['A', 'B', 'C', 'D'], ['가', '나', '다', '라'], ['1월', '2월', '3월', '4월'], ['서울', '부산', '대구', '광주']]);
    var mode = pick(['comp', 'count']), vals, cap, q, ans, ds, whyT = '';
    var rowStr = function () { return labels.map(function (l, i) { return l + ' ' + vals[i]; }).join(', '); };
    if (mode === 'comp') {                       // 구성비(합 100%)
      vals = [20, 20, 20, 20]; for (var k = 0; k < 4; k++) vals[ri(4)] += 5;
      if (Math.max.apply(null, vals) === Math.min.apply(null, vals)) { vals[0] += 5; vals[1] -= 5; }   // 전부 동일이면 스프레드(합100 유지, 차이 답 0 방지)
      cap = te('항목별 구성비 (%)', 'Share by item (%)');
      var ck = pick(['pair', 'diff', 'max']);
      if (ck === 'pair') { var i = ri(4), j; do { j = ri(4); } while (j === i); ans = vals[i] + vals[j]; q = EN ? ('What is the combined share of ' + labels[i] + ' and ' + labels[j] + '? (%)') : (josa(labels[i], '과', '와') + ' ' + labels[j] + ' 구성비의 합은? (%)'); ds = [Math.abs(vals[i] - vals[j]), vals[i], vals[j]];
        whyT = te('항목별 구성비는 ' + rowStr() + '입니다. ', rowStr() + '. ') + labels[i] + ' ' + vals[i] + ' + ' + labels[j] + ' ' + vals[j] + ' = ' + ans + te('%입니다.', '%.'); }
      else if (ck === 'diff') { var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals); ans = mx - mn; q = te('구성비가 가장 높은 항목과 가장 낮은 항목의 차이는? (%p)', 'What is the gap between the highest and lowest share? (%p)'); ds = [mx, mn, mx + mn];
        whyT = te('항목별 구성비는 ' + rowStr() + '입니다. 최고 ', rowStr() + '. max ') + mx + te(' − 최저 ', ' − min ') + mn + ' = ' + ans + te('%p입니다.', '%p.'); }
      else { ans = Math.max.apply(null, vals); q = te('구성비가 가장 높은 항목의 값은? (%)', 'What is the highest share? (%)'); ds = [Math.min.apply(null, vals), ans - 5, ans + 5];
        whyT = rowStr() + te(' 가운데 가장 높은 구성비는 ', ' → highest share is ') + ans + te('%입니다.', '%.'); }
    } else {                                     // 수치
      vals = []; for (var m = 0; m < 4; m++) vals.push(10 + ri(11) * 5);
      while (Math.max.apply(null, vals) === Math.min.apply(null, vals)) vals[ri(4)] += 5;   // 전부 동일 방지(차이 답 0)
      cap = pick([te('항목별 판매 건수 (건)', 'Sales by item (count)'), te('항목별 방문자 수 (명)', 'Visitors by item (people)'), te('항목별 생산량 (개)', 'Output by item (units)')]);
      var nk = pick(['sum', 'diff', 'pair', 'max']);
      if (nk === 'sum') { ans = vals.reduce(function (a, b) { return a + b; }, 0); q = te('네 항목의 합계는?', 'What is the total of all four items?'); ds = [ans - vals[ri(4)], Math.max.apply(null, vals), ans + 10];
        whyT = vals.join(' + ') + ' = ' + ans + te('입니다.', '.'); }
      else if (nk === 'diff') { ans = Math.max.apply(null, vals) - Math.min.apply(null, vals); q = te('최댓값과 최솟값의 차이는?', 'What is the difference between the largest and smallest value?'); ds = [Math.max.apply(null, vals), Math.min.apply(null, vals), ans + 5];
        whyT = te('항목별 값은 ' + rowStr() + '입니다. 최댓값 ', rowStr() + '. max ') + Math.max.apply(null, vals) + te(' − 최솟값 ', ' − min ') + Math.min.apply(null, vals) + ' = ' + ans + te('입니다.', '.'); }
      else if (nk === 'pair') { var p = ri(4), r; do { r = ri(4); } while (r === p); ans = vals[p] + vals[r]; q = EN ? ('What is the sum of ' + labels[p] + ' and ' + labels[r] + '?') : (josa(labels[p], '과', '와') + ' ' + labels[r] + '의 합은?'); ds = [Math.abs(vals[p] - vals[r]), vals[p], vals[r]];
        whyT = labels[p] + ' ' + vals[p] + ' + ' + labels[r] + ' ' + vals[r] + ' = ' + ans + te('입니다.', '.'); }
      else { ans = Math.max.apply(null, vals); q = te('가장 큰 값은?', 'What is the largest value?'); ds = [Math.min.apply(null, vals), ans - 5, ans + 5];
        whyT = rowStr() + te(' 가운데 가장 큰 값은 ', ' → largest is ') + ans + te('입니다.', '.'); }
    }
    var set = {}; set[ans] = true; var opts = [];
    ds.forEach(function (x) { x = Math.round(x); if (x > 0 && !set[x]) { set[x] = true; opts.push(x); } });
    var tries = 0;
    while (opts.length < 4 && tries++ < 40) { var g = Math.round(ans + (ri(2) ? 1 : -1) * (5 + ri(3) * 5)); if (g > 0 && !set[g]) { set[g] = true; opts.push(g); } }
    while (opts.length < 4) { var f = ans + (opts.length + 1) * 5; if (!set[f]) { set[f] = true; opts.push(f); } else set[f] = true; }
    opts = shapeFix(opts.slice(0, 4), ans, [], ds);
    var all = shuffle(opts.concat([ans])), answer = all.indexOf(ans);
    var table = '<table class="dt"><thead><tr>' + labels.map(function (l) { return '<th>' + l + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody><tr>' + vals.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr></tbody></table>';
    var stemHTML = '<div class="dt-wrap"><div class="dt-cap">' + cap + '</div>' + table + '<div class="dt-q">' + q + '</div></div>';
    var optHTML = all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; });
    return { type: 'calc', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: 'data', explain: whyT };
  }

  // 숫자 뒤 조사: 2·4·5·9로 끝나면 받침 없음(이·사·오·구), 나머지는 받침 있음
  // 숫자 뒤 로/으로: 영·삼·육·십·백·천·만 으로 끝나면 '으로', ㄹ(일·칠·팔)·받침 없음은 '로'
  function josaRo(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }
  function jS(s, withJong, without) { s = String(s); return s + ('2459'.indexOf(s.slice(-1)) >= 0 ? without : withJong); }   // 분수 등 문자열 뒤 조사
  function josaN(n, withJong, without) { return n + ('2459'.indexOf(String(Math.round(n)).slice(-1)) >= 0 ? without : withJong); }

  // 확률 보기: 기약분수 문자열. 값(0~1)이 서로 다르고, 정답의 순위를 먼저 뽑는 numOptions 와 같은 방식.
  function gcdI(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function fracKey(f) { var g = gcdI(f[0], f[1]); return (f[0] / g) + '/' + (f[1] / g); }
  function fracOptions(a, must, trap) {
    var av = a[0] / a[1], used = {}; used[fracKey(a)] = true;
    var ok = function (f) { return f[1] > 0 && f[0] > 0 && f[0] < f[1] && !used[fracKey(f)]; };
    var below = [], above = [];
    var take = function (arr, f) { if (!ok(f)) return false; used[fracKey(f)] = true; arr.push(f); return true; };
    (must || []).forEach(function (f) { if (ok(f)) take(f[0] / f[1] < av ? below : above, f); });
    var mB = below.length, mA = above.length;
    var nBelow = mB + ri(5 - mB - mA), nAbove = 4 - nBelow;
    (trap || []).forEach(function (f) {
      if (f[0] / f[1] < av && below.length < nBelow) take(below, f);
      else if (f[0] / f[1] > av && above.length < nAbove) take(above, f);
    });
    var g = gcdI(a[0], a[1]), n = a[0] / g, dd = a[1] / g, t = 0;
    while (below.length < nBelow && t++ < 40) take(below, [n * 2 - 1 - ri(3), dd * 2]) || take(below, [n - 1 - ri(2), dd]);
    t = 0;
    while (above.length < nAbove && t++ < 40) take(above, [n * 2 + 1 + ri(3), dd * 2]) || take(above, [n + 1 + ri(2), dd]);
    t = 0;
    while (below.length + above.length < 4 && t++ < 200) { var w = 1 + ri(4 + Math.floor(t / 8)); if (!take(above, [n * 3 + w, dd * 3])) take(below, [n * 3 - w, dd * 3]); }
    return shuffle(below.concat(above)).map(fracKey);
  }
  // 자료해석 소수 보기: 늘 "소수 첫째 자리" 모양(6 → 6.0)
  function f1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
  // 끝자리 0 개수가 정답과 같은 보기가 하나도 없으면(정답만 둥근 수·정답만 안 둥근 수) 오답 하나를 같은 모양으로 바꾼다.
  //   바꿀 오답: 해설이 이름 댄 값(must)은 지키고, 채움 → 함정 순으로. 같은 쪽(정답보다 작은/큰)에서 바꿔 순위는 그대로.
  function shapeFix(opts, ans, must, trap) {
    var tz = function (x) { var z = 0; while (z < 3 && x % Math.pow(10, z + 1) === 0) z++; return z; };
    if (ans !== Math.round(ans) || ans <= 0 || opts.some(function (o) { return tz(o) === tz(ans); })) return opts;
    var free = opts.filter(function (o) { return must.indexOf(o) < 0; });
    free.sort(function (a, b) { return (trap.indexOf(a) >= 0) - (trap.indexOf(b) >= 0); });
    var step = Math.pow(10, tz(ans));
    for (var i = 0; i < free.length; i++) {
      var side = free[i] < ans ? -1 : 1;
      for (var k = 1; k < 12; k++) { var x = ans + side * k * step; if (x > 0 && tz(x) === tz(ans) && opts.indexOf(x) < 0) { opts = opts.slice(); opts[opts.indexOf(free[i])] = x; return opts; } }
    }
    return opts;
  }

  function genCalc(d) {
    d = clamp(d, 1, 5);
    if (d <= 3 && ri(3) === 0) return genDataTable(d);   // 쉬운 구간에서만 단행 표로 샌다
    // 난이도 사다리: d1~2 공식 한 번 → d3 함정 있는 공식(옛 d4·d5) → d4 실전 1~2번(방정식·확률·경우의 수, 60초)
    //   → d5 두 단계(연립 풀고 다시 계산, 일부를 먼저 하고 나머지, 증발 뒤 섞기, 여사건)
    var pool = d <= 1 ? ['speed', 'avg', 'ratio']
      : d === 2 ? ['discount', 'time', 'conc', 'grow']
      : d === 3 ? ['avgspeed', 'mixconc', 'work', 'profit', 'evap', 'catchup', 'perm', 'arrange']
      : d === 4 ? ['eqgrow', 'mixeq', 'profiteq', 'pdraw', 'patleast', 'arrsep']
      : ['eqgrow2', 'work2', 'pdraw2', 'mixeq2', 'patleast'];
    var kind = pick(pool), q, ans, ds = [], why = '', mustD = [], frac = null, fm = [], ft = [];   // mustD = 해설이 이름을 대는 오답(반드시 보기에 있어야 한다)

    var EN = (LANG === 'en');
    var fct = function (k) { var r = 1; for (var i = 2; i <= k; i++) r *= i; return r; };
    if (kind === 'speed') {                 // 거리 = 속력 × 시간
      var v = pick([20, 30, 40, 50, 60]), t = pick([2, 3, 4, 5]);
      ans = v * t; q = EN ? ('A car goes ' + v + ' km/h for ' + t + ' hours. How far does it travel? (km)') : ('시속 ' + v + 'km로 ' + t + '시간 동안 달린 거리는? (km)');
      ds = [v + t, v * (t + 1), v * (t - 1), v];
      why = te('거리 = 속력 × 시간 = ' + v + ' × ' + t + ' = ' + ans + 'km입니다.', 'distance = speed × time = ' + v + ' × ' + t + ' = ' + ans + ' km.');
    } else if (kind === 'time') {            // 시간 = 거리 ÷ 속력
      var v2 = pick([20, 30, 40, 60]), t2 = pick([2, 3, 4, 5]), dist = v2 * t2;
      ans = t2; q = EN ? ('How long to cover ' + dist + ' km at ' + v2 + ' km/h? (hours)') : (dist + 'km 거리를 시속 ' + v2 + 'km로 갈 때 걸리는 시간은? (시간)');
      ds = [t2 + 1, t2 + 2, dist - v2, t2 * 2];
      why = te('시간 = 거리 ÷ 속력 = ' + dist + ' ÷ ' + v2 + ' = ' + ans + '시간입니다.', 'time = distance ÷ speed = ' + dist + ' ÷ ' + v2 + ' = ' + ans + ' h.');
    } else if (kind === 'avg') {             // 평균
      var base = pick([12, 15, 18, 20, 24, 30]), g = pick([2, 3, 4]);
      ans = base; q = EN ? ('What is the average of ' + (base - g) + ', ' + base + ', ' + (base + g) + '?') : ((base - g) + ', ' + base + ', ' + (base + g) + ' 세 수의 평균은?');
      ds = [base + g, base - g, (base - g) + base + (base + g), base + 1];
      why = te('평균 = 합 ÷ 개수 = ' + (3 * base) + ' ÷ 3 = ' + ans + '입니다. 세 수가 등간격이라 가운데 값이 곧 평균입니다.',
        'mean = sum ÷ count = ' + (3 * base) + ' ÷ 3 = ' + ans + '. Evenly spaced, so the middle value is the mean.');
    } else if (kind === 'ratio') {           // 비율(%)
      var whole = pick([200, 300, 400, 500]), r = pick([10, 20, 25, 30, 40]);
      ans = whole * r / 100; q = EN ? ('What is ' + r + '% of ' + whole + '? (people)') : (whole + '명의 ' + r + '%는 몇 명? (명)');
      ds = [whole - ans, ans + 10, r, ans * 2];
      why = te(whole + ' × ' + r + ' ÷ 100 = ' + ans + '명입니다.', whole + ' × ' + r + ' ÷ 100 = ' + ans + '.');
    } else if (kind === 'discount') {        // 할인가
      var p = pick([10000, 12000, 15000, 20000, 25000]), dr = pick([10, 20, 25, 30]);
      ans = p * (100 - dr) / 100; q = EN ? ('A ₩' + p + ' item is ' + dr + '% off. What is the sale price? (₩)') : ('정가 ' + p + '원인 상품을 ' + dr + '% 할인한 판매가는? (원)');
      ds = [p * dr / 100, ans - 1000, ans + 1000, p]; mustD = [p * dr / 100];   // 해설이 지목하는 '할인액'
      why = te('할인가 = 정가 × (100 − 할인율) ÷ 100 = ' + p + ' × ' + (100 - dr) + ' ÷ 100 = ' + ans + '원입니다. 할인액(' + (p * dr / 100) + '원)을 답으로 고르는 실수가 잦습니다.',
        'sale price = list × (100 − ' + dr + ') ÷ 100 = ' + p + ' × ' + (100 - dr) + ' ÷ 100 = ' + ans + '. Picking the discount amount (' + (p * dr / 100) + ') is the common trap.');
    } else if (kind === 'conc') {            // 농도 → 소금량
      var c = pick([5, 10, 15, 20, 25]), m = pick([200, 300, 400, 500]);
      ans = m * c / 100; q = EN ? ('How much salt is in ' + m + ' g of ' + c + '% salt water? (g)') : ('농도 ' + c + '%인 소금물 ' + m + 'g에 들어 있는 소금의 양은? (g)');
      ds = [c, m - ans, ans + 10, ans * 2];
      why = te('소금의 양 = 소금물 × 농도 ÷ 100 = ' + m + ' × ' + c + ' ÷ 100 = ' + ans + 'g입니다.', 'salt = solution × % ÷ 100 = ' + m + ' × ' + c + ' ÷ 100 = ' + ans + ' g.');
    } else if (kind === 'perm') {            // 순열 nP2
      var nn = pick([4, 5, 6, 7]);
      ans = nn * (nn - 1); q = EN ? ('How many ways to arrange 2 of ' + nn + ' distinct items in order? (ways)') : ('서로 다른 ' + nn + '개에서 2개를 뽑아 순서대로 나열하는 경우의 수는? (가지)');
      ds = [nn * nn, nn * (nn - 1) / 2, nn + 2, nn * (nn - 1) * (nn - 2)]; mustD = [nn * (nn - 1) / 2];
      why = te('순서가 있으므로 순열입니다. ' + nn + 'P2 = ' + nn + ' × ' + (nn - 1) + ' = ' + ans + '가지입니다. 순서를 무시하면 조합 ' + (nn * (nn - 1) / 2) + '가지라 답이 달라집니다.',
        'Order matters, so ' + nn + 'P2 = ' + nn + ' × ' + (nn - 1) + ' = ' + ans + '. Ignoring order gives ' + (nn * (nn - 1) / 2) + '.');
    } else if (kind === 'grow') {            // 증가율
      var a0 = pick([20, 40, 80, 100]), inc = pick([10, 20, 25, 50]), b0 = a0 * (100 + inc) / 100;
      ans = inc; q = EN ? ('If a value grows from ' + a0 + ' to ' + b0 + ', what is the growth rate? (%)') : (a0 + '에서 ' + b0 + '까지 늘었다면 증가율은? (%)');
      ds = [b0 - a0, inc + 5, inc + 10, b0 - inc]; mustD = [b0 - a0];   // 해설이 지목하는 '증가분'
      why = te('증가율 = 증가분 ÷ 기준값 × 100 = (' + b0 + ' − ' + a0 + ') ÷ ' + a0 + ' × 100 = ' + ans + '%입니다. 기준은 처음 값이고, 증가분(' + (b0 - a0) + ')과 헷갈리기 쉽습니다.',
        'growth = increase ÷ base × 100 = (' + b0 + ' − ' + a0 + ') ÷ ' + a0 + ' × 100 = ' + ans + '%. The base is the starting value, not the increase (' + (b0 - a0) + ').');
    } else if (kind === 'avgspeed') {        // 왕복 평균속력 — 단순평균이 오답(모든 쌍의 단순평균이 정수)
      var sp = pick([[30, 60], [40, 60], [20, 30], [60, 90], [12, 60], [24, 40]]);
      var g1 = sp[0], g2 = sp[1], dist2 = g1 * g2 / gcdI(g1, g2);   // 최소공배수 = 양쪽 다 정수 시간
      ans = 2 * g1 * g2 / (g1 + g2);
      q = EN ? ('A car drives to a town at ' + g1 + ' km/h and returns by the same road at ' + g2 + ' km/h. What is the average speed for the round trip? (km/h)')
             : ('갈 때는 시속 ' + g1 + 'km, 같은 길을 올 때는 시속 ' + g2 + 'km로 달렸다. 왕복 평균 속력은? (km/h)');
      ds = [(g1 + g2) / 2, g1, g2, g1 + g2]; mustD = [(g1 + g2) / 2];
      var t1 = dist2 / g1, t2b = dist2 / g2;
      why = te('평균 속력 = 총거리 ÷ 총시간입니다. 편도를 ' + dist2 + 'km로 두면 갈 때 ' + t1 + '시간, 올 때 ' + t2b + '시간이라 왕복 ' + (t1 + t2b) + '시간이 걸립니다. 총거리 ' + (2 * dist2) + 'km ÷ ' + (t1 + t2b) + '시간 = ' + ans + 'km/h입니다. 두 속력의 단순평균 ' + josaN((g1 + g2) / 2, '은', '는') + ' 오답인데, 느린 구간에 시간을 더 쓰기 때문입니다.',
        'Average speed = total distance ÷ total time. Take one way as ' + dist2 + ' km: the legs take ' + t1 + ' h and ' + t2b + ' h, so ' + (t1 + t2b) + ' h round trip. ' + (2 * dist2) + ' ÷ ' + (t1 + t2b) + ' = ' + ans + '. The simple mean ' + ((g1 + g2) / 2) + ' is wrong — more time is spent on the slower leg.');
    } else if (kind === 'mixconc') {         // 농도 혼합 — 단순평균이 오답(두 농도 합이 짝수라 단순평균도 정수)
      var c1 = 5, c2 = 15, m1 = 200, m2 = 300, mt = 0;
      do {
        c1 = pick([4, 5, 6, 8, 10]); c2 = pick([12, 15, 16, 20, 24]);
        m1 = pick([100, 200, 300, 400]); m2 = pick([100, 200, 300, 400]);
      } while ((m1 === m2 || (c1 + c2) % 2 || (c1 * m1 + c2 * m2) % (m1 + m2) !== 0) && mt++ < 200);   // ★양이 같으면 단순평균이 곧 정답이라 해설의 함정이 거짓말이 된다
      if (m1 === m2 || (c1 + c2) % 2 || (c1 * m1 + c2 * m2) % (m1 + m2) !== 0) { c1 = 5; c2 = 15; m1 = 200; m2 = 300; }
      var salt = c1 * m1 / 100 + c2 * m2 / 100;
      ans = (c1 * m1 + c2 * m2) / (m1 + m2);
      q = EN ? (m1 + ' g of ' + c1 + '% salt water is mixed with ' + m2 + ' g of ' + c2 + '% salt water. What is the concentration of the mixture? (%)')
             : ('농도 ' + c1 + '%인 소금물 ' + m1 + 'g과 농도 ' + c2 + '%인 소금물 ' + m2 + 'g을 섞으면 농도는? (%)');
      ds = [(c1 + c2) / 2, c1 + c2, c2 - c1, ans + 2]; mustD = [(c1 + c2) / 2];
      why = te('소금의 양을 먼저 구합니다. ' + m1 + '×' + c1 + '% = ' + (c1 * m1 / 100) + 'g, ' + m2 + '×' + c2 + '% = ' + (c2 * m2 / 100) + 'g이므로 소금은 ' + salt + 'g, 소금물은 ' + (m1 + m2) + 'g입니다. 농도 = ' + salt + ' ÷ ' + (m1 + m2) + ' × 100 = ' + ans + '%입니다. 두 농도의 단순평균 ' + ((c1 + c2) / 2) + '%는 양이 다르므로 오답입니다.',
        'Find the salt first: ' + m1 + '×' + c1 + '% = ' + (c1 * m1 / 100) + ' g and ' + m2 + '×' + c2 + '% = ' + (c2 * m2 / 100) + ' g, so ' + salt + ' g of salt in ' + (m1 + m2) + ' g. Concentration = ' + salt + ' ÷ ' + (m1 + m2) + ' × 100 = ' + ans + '%. The simple mean ' + ((c1 + c2) / 2) + '% is wrong because the amounts differ.');
    } else if (kind === 'work') {            // 일률 — 더하거나 평균내면 오답
      var wp = pick([[6, 3], [12, 4], [10, 15], [20, 5], [12, 24], [30, 20], [18, 9]]);
      var wa = wp[0], wb = wp[1];
      ans = wa * wb / (wa + wb);
      q = EN ? ('A alone finishes a job in ' + wa + ' days and B alone in ' + wb + ' days. Working together, how many days does it take? (days)')
             : ('어떤 일을 A 혼자 하면 ' + wa + '일, B 혼자 하면 ' + wb + '일이 걸린다. 둘이 함께 하면 며칠 걸리는가? (일)');
      ds = [wa + wb, (wa + wb) / 2, Math.abs(wa - wb), ans + 2]; mustD = [wa + wb];
      var gg = gcdI(wa + wb, wa * wb), rn = (wa + wb) / gg, rd = (wa * wb) / gg;
      why = te('일의 양을 1로 두면 하루에 A는 1/' + wa + ', B는 1/' + wb + '만큼 합니다. 함께 하면 하루에 1/' + wa + ' + 1/' + wb + ' = ' + jS(rn + '/' + rd, '을', '를') + ' 하므로, 걸리는 날은 그 역수인 ' + (rn === 1 ? (rd + '일') : (rd + ' ÷ ' + rn + ' = ' + ans + '일')) + '입니다. 두 날짜를 더한 ' + (wa + wb) + '일처럼 날짜를 더하거나 평균내면 안 됩니다.',
        'Let the job be 1. A does 1/' + wa + ' per day and B does 1/' + wb + '. Together that is ' + rn + '/' + rd + ' per day, so the time is the reciprocal: ' + (rn === 1 ? (rd + ' days') : (rd + ' ÷ ' + rn + ' = ' + ans + ' days')) + '. Adding the days (' + (wa + wb) + ') or averaging them is wrong.');
    } else if (kind === 'profit') {          // 원가·정가·할인 — 퍼센트 기준이 다르다. 오답도 전부 실제 실수 값(100원 단위)
      var cost = pick([8000, 10000, 12000, 20000, 25000]);
      var mp = pick([[20, 10], [25, 10], [40, 20], [50, 25], [40, 10], [50, 20]]);
      var mk = mp[0], dcr = mp[1];
      var listP = cost * (100 + mk) / 100, sell = listP * (100 - dcr) / 100;
      ans = sell - cost;
      q = EN ? ('An item costing ' + cost + ' won is marked up ' + mk + '% to set the list price, then sold at ' + dcr + '% off the list price. What is the profit? (won)')
             : ('원가 ' + cost + '원인 상품에 ' + mk + '% 이익을 붙여 정가를 정한 뒤, 정가에서 ' + dcr + '% 할인해 팔았다. 이익은 얼마인가? (원)');
      ds = [cost * (mk - dcr) / 100, listP - cost, cost * mk * (100 - dcr) / 10000, listP * dcr / 100]; mustD = [cost * (mk - dcr) / 100];
      why = te('정가 = ' + cost + ' × ' + (100 + mk) + '% = ' + listP + '원, 판매가 = ' + listP + ' × ' + (100 - dcr) + '% = ' + sell + '원이므로 이익은 ' + sell + ' − ' + cost + ' = ' + ans + '원입니다. ' + mk + '%와 ' + dcr + '%는 기준이 각각 원가와 정가라서 원가 × (' + mk + ' − ' + dcr + ')% = ' + (cost * (mk - dcr) / 100) + '원처럼 그냥 빼면 안 됩니다.',
        'List price = ' + cost + ' × ' + (100 + mk) + '% = ' + listP + '; selling price = ' + listP + ' × ' + (100 - dcr) + '% = ' + sell + '; profit = ' + sell + ' − ' + cost + ' = ' + ans + '. The ' + mk + '% and ' + dcr + '% are taken on different bases (cost vs list price), so cost × (' + mk + ' − ' + dcr + ')% = ' + (cost * (mk - dcr) / 100) + ' is wrong.');
    } else if (kind === 'evap') {            // 증발 — 소금의 양은 그대로
      var ev = pick([[6, 400, 200], [12, 300, 100], [9, 400, 100], [8, 500, 100], [10, 400, 200], [6, 300, 100], [15, 400, 100]]);
      var ec = ev[0], em = ev[1], ew = ev[2], eleft = em - ew, esalt = ec * em / 100;
      ans = esalt / eleft * 100;
      q = EN ? (em + ' g of ' + ec + '% salt water is left out and ' + ew + ' g of water evaporates. What is the concentration now? (%)')
             : ('농도 ' + ec + '%인 소금물 ' + em + 'g에서 물 ' + ew + 'g이 증발했다. 남은 소금물의 농도는? (%)');
      ds = [ec, esalt, ec * em / (em + ew), ans + 3];
      why = te('증발하는 것은 물뿐이라 소금의 양 ' + esalt + 'g은 그대로입니다. 소금물만 ' + em + ' − ' + ew + ' = ' + eleft + 'g으로 줄었으므로 농도 = ' + esalt + ' ÷ ' + eleft + ' × 100 = ' + ans + '%입니다.',
        'Only water evaporates, so the ' + esalt + ' g of salt is unchanged. The solution drops to ' + em + ' − ' + ew + ' = ' + eleft + ' g, so the concentration is ' + esalt + ' ÷ ' + eleft + ' × 100 = ' + ans + '%.');
    } else if (kind === 'catchup') {         // 따라잡기 — 속도차로 거리를 좁힌다
      var kv1 = 4, kgap = 2, klead = 2, kt = 0;
      do { kv1 = pick([3, 4, 5, 6, 8]); kgap = pick([2, 3, 4]); klead = pick([1, 2, 3]); }
      while (((kv1 * klead) % kgap !== 0 || kv1 * klead / kgap < 2) && kt++ < 60);   // 답 1시간이면 오답 후보 고갈
      if ((kv1 * klead) % kgap !== 0 || kv1 * klead / kgap < 2) { kv1 = 4; kgap = 2; klead = 2; }
      var kv2 = kv1 + kgap, klost = kv1 * klead;
      ans = klost / kgap;
      q = EN ? ('A walks off at ' + kv1 + ' km/h. ' + klead + ' hours later B follows the same road at ' + kv2 + ' km/h. How long until B catches A? (hours)')
             : ('형이 시속 ' + kv1 + 'km로 먼저 출발하고 ' + klead + '시간 뒤에 동생이 시속 ' + kv2 + 'km로 같은 길을 따라갔다. 동생이 형을 따라잡는 데 걸리는 시간은? (시간)');
      ds = [klead, kgap, klost, ans + 1];
      why = te('동생이 출발할 때 벌어진 거리는 ' + kv1 + ' × ' + klead + ' = ' + klost + 'km입니다. 매시간 속도 차 ' + kv2 + ' − ' + kv1 + ' = ' + kgap + 'km씩 좁혀지므로 ' + klost + ' ÷ ' + kgap + ' = ' + ans + '시간이 걸립니다.',
        'The head start is ' + kv1 + ' × ' + klead + ' = ' + klost + ' km. The gap closes at ' + kv2 + ' − ' + kv1 + ' = ' + kgap + ' km per hour, so it takes ' + klost + ' ÷ ' + kgap + ' = ' + ans + ' hours.');
    } else if (kind === 'arrange') {         // 이웃 배열 — 묶어서 세고 안에서 또 센다
      var an = pick([4, 5, 6]);
      ans = 2 * fct(an - 1);
      q = EN ? ('In how many ways can ' + an + ' people stand in a row with two particular people next to each other? (ways)')
             : (an + '명을 한 줄로 세울 때 특정 두 사람이 이웃하게 서는 경우의 수는? (가지)');
      ds = [fct(an), fct(an - 1), 2 * fct(an - 2), 2 * fct(an)]; mustD = [fct(an)];   // 해설이 지목하는 '전체 n!'
      why = te('이웃한 두 사람을 한 덩어리로 묶으면 세울 대상이 ' + (an - 1) + '개가 되어 ' + (an - 1) + '! = ' + fct(an - 1) + '가지입니다. 묶음 안에서 두 사람의 자리를 바꾸는 경우가 2가지이므로 ' + fct(an - 1) + ' × 2 = ' + ans + '가지입니다. 전체 ' + an + '! = ' + fct(an) + '가지와 헷갈리지 않도록 합니다.',
        'Treat the pair as one block: ' + (an - 1) + ' items give ' + (an - 1) + '! = ' + fct(an - 1) + ' arrangements. The two inside the block can swap, so ' + fct(an - 1) + ' × 2 = ' + ans + '. Do not confuse it with ' + an + '! = ' + fct(an) + '.');

    // ── d4: 실전 1~2번 수준 — 식을 세워야 풀린다 ──
    } else if (kind === 'eqgrow' || kind === 'eqgrow2') {   // 증감률 연립(남 +a%, 여 −b%, 전체 ±k)
      var ex = 0, ey = 0, ea = 10, eb = 5, ek = 0, et = 0;
      do {
        ex = 20 * (5 + ri(26)); ey = 20 * (5 + ri(26)); ea = pick([5, 10, 15, 20]); eb = pick([5, 10, 15, 20]);
        ek = ex * ea / 100 - ey * eb / 100;   // 20의 배수 × 5의 배수 → 늘 정수
      } while ((ek === 0 || ex === ey || ex * (100 + ea) === ey * (100 - eb)) && et++ < 200);
      if (ek === 0 || ex === ey || ex * (100 + ea) === ey * (100 - eb)) { ex = 300; ey = 200; ea = 10; eb = 5; ek = 20; }
      var eN = ex + ey, ex2 = ex + ex * ea / 100, ey2 = ey - ey * eb / 100, up2 = ek > 0;
      var ask2 = kind === 'eqgrow2';
      ans = ask2 ? Math.abs(ex2 - ey2) : ex2;
      q = EN ? ('Last year a company had ' + eN + ' employees. This year men increased by ' + ea + '% and women decreased by ' + eb + '%, so the total ' + (up2 ? 'rose' : 'fell') + ' by ' + Math.abs(ek) + '. ' + (ask2 ? 'How many more ' + (ex2 > ey2 ? 'men than women' : 'women than men') + ' are there this year? (people)' : 'How many men are there this year? (people)'))
             : ('작년 어느 회사의 직원은 ' + eN + '명이었다. 올해는 작년보다 남자 직원이 ' + ea + '% 늘고 여자 직원이 ' + eb + '% 줄어, 전체 직원이 ' + Math.abs(ek) + '명 ' + (up2 ? '늘었다' : '줄었다') + '. ' + (ask2 ? '올해 남자 직원과 여자 직원 수의 차이는? (명)' : '올해 남자 직원은 몇 명인가? (명)'));
      var eSolve = te('작년 남자를 x명, 여자를 y명이라 하면 x + y = ' + eN + ', ' + (ea / 100) + 'x − ' + (eb / 100) + 'y = ' + String(ek).replace('-', '−') + '입니다. 두 식을 풀면 x = ' + ex + ', y = ' + ey + '입니다. ',
        'Let last year\'s men be x and women y: x + y = ' + eN + ' and ' + (ea / 100) + 'x − ' + (eb / 100) + 'y = ' + String(ek).replace('-', '−') + '. Solving gives x = ' + ex + ', y = ' + ey + '. ');
      if (!ask2) {
        ds = [ex, ey2, eN + ek, ex2 + Math.abs(ek)]; mustD = [ex];
        why = eSolve + te('올해 남자는 ' + ex + ' × ' + (100 + ea) + '% = ' + ans + '명입니다. 작년 남자 수(' + ex + '명)에서 멈추지 않도록 합니다.',
          'This year: ' + ex + ' × ' + (100 + ea) + '% = ' + ans + ' men. Do not stop at last year\'s ' + ex + '.');
      } else {
        ds = [Math.abs(ex - ey), ex2, ey2, Math.abs(ek)]; mustD = [Math.abs(ex - ey)];
        why = eSolve + te('올해 남자는 ' + ex + ' × ' + (100 + ea) + '% = ' + ex2 + '명, 여자는 ' + ey + ' × ' + (100 - eb) + '% = ' + ey2 + '명이므로 차이는 ' + ans + '명입니다. 작년 차이(' + Math.abs(ex - ey) + '명)와 헷갈리지 않도록 합니다.',
          'This year: men ' + ex + ' × ' + (100 + ea) + '% = ' + ex2 + ', women ' + ey + ' × ' + (100 - eb) + '% = ' + ey2 + ', difference ' + ans + '. Last year\'s gap (' + Math.abs(ex - ey) + ') is the trap.');
      }
    } else if (kind === 'mixeq') {           // 목표 농도를 맞추는 양 — 비를 거꾸로 쓰는 실수
      var q1 = 4, q2 = 16, q3 = 10, qm = 300, qx = 0, qt = 0, qr = 0;
      do {
        q1 = pick([4, 5, 6, 8, 10]); q2 = pick([12, 15, 16, 20, 24]); q3 = q1 + 1 + ri(q2 - q1 - 1); qm = 100 * (1 + ri(6));
        qx = qm * (q3 - q1) / (q2 - q3); qr = qm * (q2 - q3) / (q3 - q1);
      } while ((qx !== Math.round(qx) || qr !== Math.round(qr) || qx === qr || qx === qm || qx % 10 || qx > 2 * qm) && qt++ < 300);   // 원래 양의 2배 넘게 붓는 문제는 어색하다
      if (qx !== Math.round(qx) || qr !== Math.round(qr) || qx === qr || qx === qm || qx % 10) { q1 = 5; q2 = 20; q3 = 10; qm = 200; qx = 100; qr = 400; }
      ans = qx;
      q = EN ? ('How many grams of ' + q2 + '% salt water must be added to ' + qm + ' g of ' + q1 + '% salt water to make ' + q3 + '% salt water? (g)')
             : ('농도 ' + q1 + '%인 소금물 ' + qm + 'g에 농도 ' + q2 + '%인 소금물을 섞어 농도 ' + q3 + '%인 소금물을 만들려고 한다. 농도 ' + q2 + '%인 소금물은 몇 g 섞어야 하는가? (g)');
      ds = [qr, qm + qx, qm, (qm * (q3 - q1)) / q2]; mustD = [qr];
      why = te('섞을 양을 x g이라 하면 소금의 양은 그대로 더해지므로 ' + qm + ' × ' + q1 + '% + x × ' + q2 + '% = (' + qm + ' + x) × ' + q3 + '%입니다. 정리하면 ' + (q3 - q1) + ' × ' + qm + ' = ' + (q2 - q3) + ' × x이므로 x = ' + ans + 'g입니다. 농도 차 비를 거꾸로 쓰면 ' + qr + 'g이 나옵니다.',
        'Let x g be added. Salt adds up: ' + qm + ' × ' + q1 + '% + x × ' + q2 + '% = (' + qm + ' + x) × ' + q3 + '%. So ' + (q3 - q1) + ' × ' + qm + ' = ' + (q2 - q3) + ' × x and x = ' + ans + ' g. Flipping the ratio gives ' + qr + ' g.');
    } else if (kind === 'profiteq') {        // 이익으로 원가 역산 — 퍼센트를 그냥 빼는 실수
      var pc = 10000, pa = 40, pb = 20, pX = 1200, pt = 0, pf = 0;
      do {
        var pp = pick([[40, 20], [50, 20], [30, 10], [20, 10], [50, 10], [40, 10], [60, 25]]);
        pa = pp[0]; pb = pp[1]; pc = 1000 * (4 + ri(27));
        pf = (100 + pa) * (100 - pb) - 10000;              // 원가 대비 이익(만분율)
        pX = pc * pf / 10000;
      } while ((pX % 100 || pX <= 0 || (pX * 100 / (pa - pb)) % 100) && pt++ < 300);   // 그냥 뺀 값도 100원 단위(해설이 이름 대는 오답)
      if (pX % 100 || pX <= 0 || (pX * 100 / (pa - pb)) % 100) { pa = 40; pb = 20; pc = 10000; pf = 1200; pX = 1200; }
      ans = pc;
      var pList = pc * (100 + pa) / 100;
      q = EN ? ('A shop marks an item up ' + pa + '% over cost and then sells it at ' + pb + '% off the list price, making a profit of ' + pX + ' won. What is the cost? (won)')
             : ('원가에 ' + pa + '% 이익을 붙여 정가를 정한 상품을 정가에서 ' + pb + '% 할인해 팔았더니 ' + pX + '원의 이익이 남았다. 이 상품의 원가는? (원)');
      ds = [pX * 100 / (pa - pb), pList, pX * 100 / pa, pList * (100 - pb) / 100]; mustD = [pX * 100 / (pa - pb)];
      why = te('원가를 x원이라 하면 판매가는 x × ' + (100 + pa) / 100 + ' × ' + (100 - pb) / 100 + ' = ' + ((100 + pa) * (100 - pb) / 10000) + 'x원입니다. 이익은 ' + ((100 + pa) * (100 - pb) / 10000) + 'x − x = ' + (pf / 10000) + 'x = ' + pX + '이므로 x = ' + ans + '원입니다. ' + pa + '%에서 ' + pb + '%를 그냥 빼 ' + (pa - pb) + '%로 계산하면 ' + (pX * 100 / (pa - pb)) + '원이 나오는데, 두 퍼센트는 기준(원가·정가)이 달라 뺄 수 없습니다.',
        'Let the cost be x. Selling price = x × ' + (100 + pa) / 100 + ' × ' + (100 - pb) / 100 + ' = ' + ((100 + pa) * (100 - pb) / 10000) + 'x, so profit = ' + (pf / 10000) + 'x = ' + pX + ' and x = ' + ans + '. Subtracting the percentages (' + (pa - pb) + '%) gives ' + (pX * 100 / (pa - pb)) + ', but they are on different bases.');
    } else if (kind === 'arrsep') {          // 이웃하지 않게 — 전체에서 이웃하는 경우를 뺀다
      var am = pick([3, 4]), aTot = fct(am + 2), aAdj = 2 * fct(am + 1);
      ans = aTot - aAdj;
      q = EN ? (am + ' boys and 2 girls stand in a row. In how many ways can they stand so that the two girls are not next to each other? (ways)')
             : ('남학생 ' + am + '명과 여학생 2명을 한 줄로 세울 때, 여학생 두 명이 서로 이웃하지 않게 서는 경우의 수는? (가지)');
      ds = [aTot, aAdj, fct(am + 1), fct(am) * (am + 1)]; mustD = [aAdj];
      why = te('전체 ' + (am + 2) + '명을 세우는 경우는 ' + (am + 2) + '! = ' + aTot + '가지입니다. 여학생 두 명을 묶어 이웃하게 세우는 경우는 ' + (am + 1) + '! × 2 = ' + aAdj + '가지이므로, 이웃하지 않는 경우는 ' + aTot + ' − ' + aAdj + ' = ' + ans + '가지입니다. (남학생 사이사이 ' + (am + 1) + '자리 중 2자리에 여학생을 세워 ' + am + '! × ' + (am + 1) + ' × ' + josaRo(am) + ' 세어도 같습니다.) 이웃하는 경우(' + aAdj + '가지)를 답으로 고르지 않도록 합니다.',
        'All ' + (am + 2) + ' in a row: ' + (am + 2) + '! = ' + aTot + '. With the girls together: ' + (am + 1) + '! × 2 = ' + aAdj + '. Not together: ' + aTot + ' − ' + aAdj + ' = ' + ans + '. (Or place the girls in 2 of the ' + (am + 1) + ' gaps: ' + am + '! × ' + (am + 1) + ' × ' + am + '.) Do not pick the "together" count ' + aAdj + '.');
    } else if (kind === 'pdraw' || kind === 'pdraw2') {   // 주머니에서 동시에 2개
      var pr = 3 + ri(4), pbn = 2 + ri(5), pn = pr + pbn, pAll = pn * (pn - 1);
      var sub = kind === 'pdraw2' ? 'least' : pick(['both', 'diff']);
      var lead = EN ? ('A bag has ' + pr + ' red balls and ' + pbn + ' blue balls. Two balls are drawn at the same time. ')
                    : ('주머니에 빨간 공 ' + pr + '개와 파란 공 ' + pbn + '개가 들어 있다. 이 중 2개를 동시에 꺼낼 때, ');
      if (sub === 'both') {
        frac = [pr * (pr - 1), pAll]; fm = [[pr * pr, pn * pn]]; ft = [[pr, pn], [pr * (pr - 1), pn * pn], [pbn * (pbn - 1), pAll], [2 * pr * pbn, pAll]];
        q = lead + te('2개 모두 빨간 공일 확률은?', 'What is the probability that both are red?');
        why = te('첫 공이 빨강일 확률 ' + pr + '/' + pn + ', 남은 ' + (pn - 1) + '개 중 또 빨강일 확률 ' + jS((pr - 1) + '/' + (pn - 1), '을', '를') + ' 곱해 ' + fracKey(frac) + '입니다. 꺼낸 공은 다시 넣지 않으므로 (' + pr + '/' + pn + ')² = ' + josaRo(fracKey(fm[0])) + ' 계산하면 틀립니다.',
          'Red first: ' + pr + '/' + pn + '; red again from the remaining ' + (pn - 1) + ': ' + (pr - 1) + '/' + (pn - 1) + '. Product: ' + fracKey(frac) + '. The ball is not put back, so (' + pr + '/' + pn + ')² = ' + fracKey(fm[0]) + ' is wrong.');
      } else if (sub === 'diff') {
        frac = [2 * pr * pbn, pAll]; fm = [[pr * pbn, pAll]]; ft = [[2 * pr * pbn, pn * pn], [pr * (pr - 1), pAll], [pr, pn], [pbn, pn]];
        q = lead + te('두 공의 색이 서로 다를 확률은?', 'What is the probability that the two balls are different colors?');
        why = te('빨강→파랑 ' + pr + '/' + pn + ' × ' + jS(pbn + '/' + (pn - 1), '과', '와') + ' 파랑→빨강 ' + pbn + '/' + pn + ' × ' + jS(pr + '/' + (pn - 1), '을', '를') + ' 더하면 ' + fracKey(frac) + '입니다. 한쪽 순서만 세면 ' + josaRo(fracKey(fm[0])) + ' 절반이 됩니다.',
          'Red then blue ' + pr + '/' + pn + ' × ' + pbn + '/' + (pn - 1) + ' plus blue then red gives ' + fracKey(frac) + '. Counting only one order gives half: ' + fracKey(fm[0]) + '.');
      } else {
        frac = [pAll - pbn * (pbn - 1), pAll]; fm = [[pn * pn - pbn * pbn, pn * pn]]; ft = [[pr * (pr - 1), pAll], [2 * pr * pbn, pAll], [pr, pn], [pAll - pr * (pr - 1), pAll]];
        q = lead + te('적어도 1개는 빨간 공일 확률은?', 'What is the probability that at least one is red?');
        why = te('여사건은 "2개 모두 파란 공"입니다. 그 확률은 ' + pbn + '/' + pn + ' × ' + (pbn - 1) + '/' + (pn - 1) + ' = ' + fracKey([pbn * (pbn - 1), pAll]) + '이므로 답은 1 − ' + fracKey([pbn * (pbn - 1), pAll]) + ' = ' + fracKey(frac) + '입니다. 꺼낸 공을 다시 넣는 것처럼 1 − (' + pbn + '/' + pn + ')²로 계산하면 ' + jS(fracKey(fm[0]), '이', '가') + ' 나옵니다.',
          'Complement: both blue = ' + pbn + '/' + pn + ' × ' + (pbn - 1) + '/' + (pn - 1) + ' = ' + fracKey([pbn * (pbn - 1), pAll]) + ', so 1 − that = ' + fracKey(frac) + '. Treating it as with replacement, 1 − (' + pbn + '/' + pn + ')², gives ' + fracKey(fm[0]) + '.');
      }
    } else if (kind === 'patleast') {        // 적어도 한 번 — 여사건
      var pq = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5]]), pk = d >= 5 ? 3 : 2;
      var pA = pq[0], pB = pq[1], pBk = Math.pow(pB, pk), pMiss = Math.pow(pB - pA, pk);
      frac = [pBk - pMiss, pBk]; fm = [[Math.pow(pA, pk), pBk]];
      ft = [[pBk - Math.pow(pA, pk), pBk], [pMiss, pBk], [pk * pA, pB], [pA, pB]];
      q = EN ? ('A player scores a free throw with probability ' + pA + '/' + pB + '. Taking ' + pk + ' shots, what is the probability of scoring at least once?')
             : ('자유투 성공 확률이 ' + pA + '/' + pB + '인 선수가 자유투를 ' + pk + '번 던질 때, 적어도 한 번 성공할 확률은?');
      why = te('여사건은 "' + pk + '번 모두 실패"이고 그 확률은 (' + (pB - pA) + '/' + pB + ')' + (pk === 2 ? '²' : '³') + ' = ' + fracKey([pMiss, pBk]) + '입니다. 따라서 1 − ' + fracKey([pMiss, pBk]) + ' = ' + fracKey(frac) + '입니다. "' + pk + '번 모두 성공" 확률 ' + jS(fracKey(fm[0]), '과', '와') + ' 헷갈리지 않도록 합니다.',
        'The complement is "miss all ' + pk + '": (' + (pB - pA) + '/' + pB + ')^' + pk + ' = ' + fracKey([pMiss, pBk]) + '. So 1 − that = ' + fracKey(frac) + '. Do not confuse it with "score all ' + pk + '" = ' + fracKey(fm[0]) + '.');

    // ── d5: 두 단계 ──
    } else if (kind === 'work2') {           // A가 먼저 하고 나머지를 함께
      var wk = pick([[12, 4, 4], [10, 15, 5], [12, 24, 6], [20, 30, 5], [18, 9, 6], [15, 10, 5], [12, 6, 3], [30, 20, 10], [24, 12, 6], [21, 28, 7], [15, 30, 6], [30, 15, 9], [9, 18, 3], [8, 24, 4]]);   // 함께 한 날·처음부터 함께 한 날이 모두 정수
      var w1 = wk[0], w2 = wk[1], w0 = wk[2], wt = (w1 - w0) * w2 / (w1 + w2), wTog = w1 * w2 / (w1 + w2);
      ans = wt;
      q = EN ? ('A alone finishes a job in ' + w1 + ' days and B alone in ' + w2 + ' days. A works alone for ' + w0 + ' days, then A and B finish the rest together. How many days do they work together? (days)')
             : ('어떤 일을 A 혼자 하면 ' + w1 + '일, B 혼자 하면 ' + w2 + '일이 걸린다. A가 혼자 ' + w0 + '일 동안 일한 뒤 나머지를 A와 B가 함께 끝냈다. A와 B가 함께 일한 날은 며칠인가? (일)');
      ds = [wTog, w0 + wt, w1 - w0, wt + 1]; mustD = [w0 + wt];   // must 를 둘 다 위쪽에 두면 정답이 늘 아래 세 자리라 하나만
      why = te('일의 양을 1로 두면 A가 ' + w0 + '일 동안 ' + jS(w0 + '/' + w1, '을', '를') + ' 하고 남은 일은 ' + fracKey([w1 - w0, w1]) + '입니다. 함께 하면 하루에 1/' + w1 + ' + 1/' + w2 + ' = ' + jS(fracKey([w1 + w2, w1 * w2]), '을', '를') + ' 하므로 ' + fracKey([w1 - w0, w1]) + ' ÷ ' + fracKey([w1 + w2, w1 * w2]) + ' = ' + ans + '일입니다. 묻는 것은 함께 일한 날이라, A가 혼자 일한 날까지 더한 전체 기간(' + (w0 + wt) + '일)을 고르지 않도록 합니다.',
        'Let the job be 1. In ' + w0 + ' days A does ' + w0 + '/' + w1 + ', leaving ' + fracKey([w1 - w0, w1]) + '. Together they do ' + fracKey([w1 + w2, w1 * w2]) + ' per day, so ' + fracKey([w1 - w0, w1]) + ' ÷ ' + fracKey([w1 + w2, w1 * w2]) + ' = ' + ans + ' days. The question asks only for the days together, not the total period (' + (w0 + wt) + ').');
    } else if (kind === 'mixeq2') {          // 증발시킨 뒤 섞기 — 증발을 잊는 실수
      var z1 = 6, zm = 400, zw = 100, z2 = 10, zm2 = 200, zt = 0, zs = 0, zl = 0;
      do {
        z1 = pick([4, 5, 6, 8, 10, 12]); zm = 100 * (2 + ri(5)); zw = 50 * (1 + ri(4)); z2 = pick([5, 10, 15, 20]); zm2 = 100 * (1 + ri(4));
        zs = z1 * zm + z2 * zm2; zl = zm - zw + zm2;
      } while ((zw >= zm || zs % zl || zs % (zm + zm2) || zs / zl === zs / (zm + zm2) || z1 === z2 || zs / zl === z1 || zs / zl === z2) && zt++ < 400);   // 답이 처음 농도와 같으면 계산 없이 찍힌다
      if (zw >= zm || zs % zl || zs % (zm + zm2) || zs / zl === zs / (zm + zm2) || z1 === z2) { z1 = 6; zm = 400; zw = 100; z2 = 10; zm2 = 200; zs = 4400; zl = 500; }
      ans = zs / zl;
      q = EN ? ('From ' + zm + ' g of ' + z1 + '% salt water, ' + zw + ' g of water evaporates. Then ' + zm2 + ' g of ' + z2 + '% salt water is added. What is the final concentration? (%)')
             : ('농도 ' + z1 + '%인 소금물 ' + zm + 'g에서 물 ' + zw + 'g을 증발시킨 뒤, 농도 ' + z2 + '%인 소금물 ' + zm2 + 'g을 섞었다. 이 소금물의 농도는? (%)');
      ds = [zs / (zm + zm2), (z1 + z2) / 2, z1 * zm / (zm - zw), ans + 2]; mustD = [zs / (zm + zm2)];
      why = te('증발해도 소금은 그대로라 소금은 ' + (z1 * zm / 100) + ' + ' + (z2 * zm2 / 100) + ' = ' + (zs / 100) + 'g이고, 소금물은 ' + zm + ' − ' + zw + ' + ' + zm2 + ' = ' + zl + 'g입니다. 농도 = ' + (zs / 100) + ' ÷ ' + zl + ' × 100 = ' + ans + '%입니다. 증발한 물을 빼지 않으면 ' + (zs / (zm + zm2)) + '%가 나옵니다.',
        'Salt is unchanged by evaporation: ' + (z1 * zm / 100) + ' + ' + (z2 * zm2 / 100) + ' = ' + (zs / 100) + ' g in ' + zm + ' − ' + zw + ' + ' + zm2 + ' = ' + zl + ' g. Concentration = ' + (zs / 100) + ' ÷ ' + zl + ' × 100 = ' + ans + '%. Forgetting the evaporation gives ' + (zs / (zm + zm2)) + '%.');
    }

    var all, answer;
    if (frac) {                     // 확률: 기약분수 보기
      var fo = fracOptions(frac, fm, ft), fa = fracKey(frac);
      all = shuffle(fo.concat([fa])); answer = all.indexOf(fa);
      ans = fa;
    } else {
      // ★ds(흔한 오해)는 이 유형의 값어치지만 템플릿마다 고정이라 정답의 순위까지 고정됐다 —
      //   평균·비율·평균속력은 "두 번째로 작은 값" 100%, 시간은 "가장 작은 값" 76%였다.
      //   순위를 먼저 뽑고 그 자리에 맞는 ds 만 함정으로 쓴다. 쏠린 ds 는 일부가 빠지지만,
      //   계산 없이 순위로 찍히는 문항은 오해를 가르치기 전에 훈련 자체를 무효로 만든다.
      // ★채우는 오답은 정답과 같은 눈금(1000·100·10·5)에서 고른다 — 끝자리 미끼(2909 등)가 섞이면
      //   정답만 둥근 수라 계산 없이 맞힌다(손익 85/88). 눈금 밖의 '해설이 이름 댄 값'은 같은 쪽 채움 하나와 바꿔 넣는다.
      var money = kind === 'discount' || kind === 'profit' || kind === 'profiteq';
      var u = !money ? 1 : ans % 100 === 0 ? 100 : ans % 10 === 0 ? 10 : 1;   // 금액은 100원(안 되면 10원) 눈금
      var onG = function (x) { return x % u === 0 ? x / u : NaN; };
      var opts = numOptions(ans / u, { min: 1, must: mustD.map(onG), trap: ds.map(onG), spread: Math.max(3, Math.round(Math.abs(ans / u) * 0.2)) })
        .map(function (x) { return x * u; });
      mustD.forEach(function (m) {
        if (m % u === 0 || m <= 0 || m !== Math.round(m) || m === ans || opts.indexOf(m) >= 0) return;
        var keep = function (o) { return mustD.indexOf(o) < 0 && ds.indexOf(o) < 0; };
        var cs = opts.filter(function (o) { return (o < ans) === (m < ans) && keep(o); });
        if (!cs.length) cs = opts.filter(keep);
        if (cs.length) opts[opts.indexOf(cs[0])] = m;
      });
      opts = shapeFix(opts, ans, mustD, ds);
      all = shuffle(opts.concat([ans])); answer = all.indexOf(ans);
    }
    var stemHTML = '<div class="calc-q">' + q + '</div>';
    var optHTML = all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; });
    return { type: 'calc', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: kind,
      explain: why || (te('정답은 ', 'The answer is ') + ans + te('입니다.', '.')) };
  }

  // ─────────────────────────────────────────────────────────────
  //  GSAT 자료해석 — 연도×항목 표를 읽는다. 두 형태:
  //   (A) 계산형: d1~3 합·차·최댓값·두 해 합의 차 / d4~5 비중·증가율·합계 증가율.
  //   (B) 진위판정형(GSAT 정통): 표+진술 5개 중 "옳지 않은 것 1개"만 거짓이도록
  //       구성 단계에서 강제. 각 진술의 참/거짓은 표에서 직접 계산 → 모호성 0.
  //       d4~5 의 정답 진술은 비율(증가율·비중·증가율 비교)에서만 나온다 — 칸 하나 읽기는 오답 진술로만.
  //   ★표 행이 등차라 늘 단조였다 → d3 이상은 꺾이는 행을 하나 이상 넣고,
  //     d4 이상은 "증가폭은 큰데 증가율은 작은" 쌍을 하나 이상 넣어 추세·증가율 진술이 실제 계산을 요구하게 한다.
  // ─────────────────────────────────────────────────────────────
  function genData(d) {
    d = clamp(d, 1, 5);
    var EN = (LANG === 'en');
    var items = pick(EN ? [['A', 'B', 'C'], ['P', 'Q', 'R'], ['X', 'Y', 'Z']]
      : [['A', 'B', 'C'], ['X', 'Y', 'Z'], ['갑', '을', '병']]);   // ★'가·나·다'는 조사와 붙으면 "나가 다보다"처럼 읽힌다(R·L·M·N 은 받침 소리라 'R가'가 된다)
    // 난이도 축 3개: 표 크기(C) · 값 자릿수 · 연산 종류(정수 → 비율 → 어림).
    var R = 3, C = d <= 2 ? 3 : d === 3 ? 4 : 5;
    var RATE = d >= 4;        // 증가율·비중 등 비율 연산 등장
    var ROUGH = d >= 5;       // 세 자리 값 → 나누어떨어지지 않아 어림셈 필요
    // ★표의 마지막 연도는 항상 '작년' 이하 — 아직 안 끝난 해의 연간 수치가 표에 뜨면 어색하다.
    //   연도를 코드에 박으면 해가 바뀔수록 낡으므로 오늘 기준으로 계산한다.
    //   ★단 시드 출제에서는 기기 시계를 쓰면 안 된다 — 해가 다른 기기끼리 표의 연도가 어긋난다.
    //     그때는 호출부(오늘의 도전)가 넘겨준 그 회차의 연도를 쓴다.
    var baseY = (SEEDED && SEED_YEAR) ? SEED_YEAR : new Date().getFullYear();
    var endY = (baseY - 1) - ri(3);
    var years = []; for (var y = 0; y < C; y++) years.push(endY - (C - 1) + y);
    var CAPS = [[te('연도별 항목 판매량', 'Sales by item'), te('만 개', ' thousand units')],
      [te('연도별 부문 매출', 'Revenue by division'), te('억 원', ' billion won')],
      [te('연도별 지역 방문자 수', 'Visitors by region'), te('만 명', ' thousand people')]];
    var cu = pick(CAPS), unitW = cu[1];
    var cap = cu[0] + te(' (단위: ' + unitW + ')', ' (' + unitW.trim() + ')');
    var uv = function (n) { return n + unitW; };                 // 134만 개 / 134 thousand units
    var yr = function (yi) { return years[yi] + te('년', ''); };

    // 값 생성: 모든 값>0, 각 연도열의 3항목 서로 다름(최대·비교 유일), 이웃한 해끼리 같은 값 없음(증감 명확)
    //   d1~3: 두 자리 정수에 ±4~10 / d4: 10의 배수 출발에 ±5~30% 변화(값은 정수) / d5: 세 자리 + 끝자리 흔들기(어림)
    var vals, ok = false, tries = 0;
    var monoDir = function (r, c0, c1) { var u = 0, dn = 0; for (var c = c0 + 1; c <= c1; c++) { if (vals[r][c] > vals[r][c - 1]) u++; else dn++; } return dn === 0 ? 1 : u === 0 ? -1 : 0; };
    var rateX = function (r, c0, c1) { return (vals[r][c1] - vals[r][c0]) / vals[r][c0] * 100; };
    var invPair = function () {   // 증가폭은 a 가 큰데 증가율은 b 가 큰 (a, b, c) — 둘 다 증가
      var out = [];
      for (var c = 1; c < C; c++) for (var a = 0; a < R; a++) for (var b = 0; b < R; b++) {
        var da = vals[a][c] - vals[a][c - 1], db = vals[b][c] - vals[b][c - 1];
        if (a !== b && db > 0 && da >= db + 2 && rateX(b, c - 1, c) - rateX(a, c - 1, c) >= 2) out.push([a, b, c]);
      }
      return out;
    };
    while (!ok && tries++ < 3000) {
      vals = [];
      for (var r = 0; r < R; r++) {
        var v = d <= 3 ? 20 + 2 * ri(16) : ROUGH ? 140 + 10 * ri(27) : 40 + 10 * ri(9), row = [v];
        for (var c = 1; c < C; c++) {
          if (d <= 3) v += pick([-8, -6, -4, 4, 6, 8, 10]);
          else { v = Math.round(v * (100 + pick([-20, -15, -10, -5, 5, 10, 15, 20, 25, 30])) / 100); if (ROUGH) v += pick([-3, -2, -1, 1, 2, 3]); }
          row.push(v);
        }
        vals.push(row);
      }
      ok = true;
      for (var c2 = 0; c2 < C && ok; c2++) {
        var col = [vals[0][c2], vals[1][c2], vals[2][c2]];
        if (Math.min.apply(null, col) <= 0) ok = false;
        if (col[0] === col[1] || col[1] === col[2] || col[0] === col[2]) ok = false;  // 열 내 동값 금지
      }
      for (var r2 = 0; r2 < R && ok; r2++) {
        if (vals[r2][0] === vals[r2][C - 1]) ok = false;
        for (var c3 = 1; c3 < C; c3++) if (vals[r2][c3] === vals[r2][c3 - 1]) ok = false;
      }
      if (ok && d >= 3) { var bent = 0; for (var r4 = 0; r4 < R; r4++) if (monoDir(r4, 0, C - 1) === 0) bent++; if (!bent || bent === R) ok = false; }
      if (ok && RATE && !invPair().length) ok = false;
    }

    var table = '<table class="dt"><thead><tr><th></th>' +
      years.map(function (yy) { return '<th>' + yy + '</th>'; }).join('') + '</tr></thead><tbody>' +
      items.map(function (it, r) { return '<tr><th>' + it + '</th>' + vals[r].map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>';
    var colSum = function (c) { return vals[0][c] + vals[1][c] + vals[2][c]; };
    var r1 = function (x) { return Math.round(x * 10) / 10; };                       // 소수 1자리
    var shareX = function (r, c) { return vals[r][c] / colSum(c) * 100; };            // 비중(%)
    var argmax = function (c) { var m = 0; for (var r = 1; r < R; r++) if (vals[r][c] > vals[m][c]) m = r; return m; };
    var nm = function (r, w) { return josa(items[r], w[0], w[1]); };                // 항목 + 조사
    var rateWord = function (x) { return x >= 0 ? te('증가율', 'growth') : te('감소율', 'decline'); };
    // "A: 40 → 48, 증가율 8 ÷ 40 × 100 = 20.0%"
    var rateFact = function (r, c0, c1) { var x = rateX(r, c0, c1), dv = vals[r][c1] - vals[r][c0];
      return items[r] + ' ' + vals[r][c0] + ' → ' + vals[r][c1] + ', ' + rateWord(x) + ' ' + Math.abs(dv) + ' ÷ ' + vals[r][c0] + ' × 100 ≈ ' + f1(Math.abs(x)) + '%'; };
    var shareFact = function (r, c) { return yr(c) + ' ' + items[r] + ' ' + vals[r][c] + ' ÷ ' + colSum(c) + ' × 100 ≈ ' + f1(shareX(r, c)) + '%'; };
    var end = te('입니다.', '.');

    // ── (A) 계산형 ──
    if (ri(5) < 2) {   // 40%
      var yc = ri(C), kind, ans, q, ds = [], must = [];
      // d4 이상은 뺄셈 한 번(차)·덧셈 한 번(합)을 빼고 비율 계산만. "표 전체 총합"은 실전에 없어 "두 해 합의 차"로 바꿨다.
      var pool = RATE ? ['share', 'rate', 'totrate']
        : d === 1 ? ['max', 'diff']            // 표에서 바로 읽거나 한 번 빼면 끝
        : ['sum', 'diff', 'max', 'sumdiff'];   // 여러 칸을 더해야 한다
      kind = pick(pool);
      var upPairs = [], totUp = [];
      for (var ur = 0; ur < R; ur++) for (var uc = 1; uc < C; uc++) if (vals[ur][uc] > vals[ur][uc - 1]) upPairs.push([ur, uc]);
      for (var tc = 1; tc < C; tc++) if (colSum(tc) > colSum(tc - 1)) totUp.push(tc);
      if (kind === 'totrate' && !totUp.length) kind = 'rate';
      var sumPairs = [];   // 합이 서로 다른 두 해(전부 같으면 '두 해 합의 차'가 성립 안 함)
      for (var pa2 = 0; pa2 < C; pa2++) for (var pb2 = pa2 + 1; pb2 < C; pb2++) if (colSum(pa2) !== colSum(pb2)) sumPairs.push([pa2, pb2]);
      if (kind === 'sumdiff' && !sumPairs.length) kind = 'sum';
      var whyD = '';
      if (kind === 'sum') { ans = colSum(yc); q = EN ? ('What is the sum of all three items in ' + years[yc] + '?') : (yr(yc) + ' 세 항목의 합은?'); ds = [ans - vals[argmax(yc)][yc], Math.max(vals[0][yc], vals[1][yc], vals[2][yc]), ans + 6];
        whyD = yr(yc) + te(' 열을 세로로 더합니다. ', ' column, added down: ') + items.map(function (it, r) { return it + ' ' + vals[r][yc]; }).join(' + ') + ' = ' + ans + end; }
      else if (kind === 'diff') { var a = ri(R), b; do { b = ri(R); } while (b === a); var hi = Math.max(vals[a][yc], vals[b][yc]), lo = Math.min(vals[a][yc], vals[b][yc]); ans = hi - lo; q = EN ? ('What is the difference between ' + items[a] + ' and ' + items[b] + ' in ' + years[yc] + '?') : (yr(yc) + ' ' + nm(a, '과와') + ' ' + items[b] + '의 차이는?'); ds = [hi, lo, ans + 4];
        whyD = yr(yc) + ' ' + hi + ' − ' + lo + ' = ' + ans + te('입니다. 큰 값에서 작은 값을 뺍니다.', '. Subtract the smaller from the larger.'); }
      else if (kind === 'max') { var mr = argmax(yc); ans = vals[mr][yc]; q = EN ? ('What was the largest value in ' + years[yc] + '?') : (yr(yc) + ' 가장 큰 값은?'); ds = [Math.min(vals[0][yc], vals[1][yc], vals[2][yc]), ans - 4, ans + 4];
        whyD = yr(yc) + te(' 열을 비교하면 ', ' column: ') + items.map(function (it, r) { return it + ' ' + vals[r][yc]; }).join(', ') + te('이고, 가장 큰 값은 ', '; the largest is ') + items[mr] + te('의 ', ': ') + ans + end; }
      else if (kind === 'sumdiff') { var yp = pick(sumPairs), ya = yp[0], yb = yp[1];
        var sa = colSum(ya), sb = colSum(yb); ans = Math.abs(sb - sa);
        q = EN ? ('What is the difference between the three-item totals of ' + years[ya] + ' and ' + years[yb] + '?') : (yr(ya) + '과 ' + yr(yb) + ' 세 항목 합의 차이는?');
        ds = [sa, sb, Math.abs((vals[0][yb] - vals[0][ya])), ans + 6];
        whyD = yr(ya) + te(' 합 ', ' total ') + sa + ', ' + yr(yb) + te(' 합 ', ' total ') + sb + te('이므로 차이는 ', ', so the difference is ') + ans + end; }
      else if (kind === 'share') { var si = ri(R), part = vals[si][yc], tot = colSum(yc); ans = r1(part / tot * 100);
        q = EN ? ('What share of the ' + years[yc] + ' total was ' + items[si] + '? (%, 1 decimal)') : (yr(yc) + ' 세 항목 합에서 ' + nm(si, '이가') + ' 차지하는 비중은? (%, 소수 첫째 자리)');
        var wrongDen = r1(part / (tot - part) * 100), otherYr = r1(shareX(si, yc === 0 ? 1 : yc - 1));
        ds = [wrongDen, otherYr, r1(shareX((si + 1) % R, yc))]; must = [wrongDen];
        whyD = te('비중 = 부분 ÷ 전체 × 100 = ', 'share = part ÷ total × 100 = ') + part + ' ÷ ' + tot + ' × 100 ≈ ' + f1(ans) + te('%입니다. 분모는 그 해 세 항목의 합입니다. 나머지 두 항목의 합(', '%. The denominator is that year\'s column total; dividing by the other two (') + (tot - part) + te(')으로 나누면 ', ') gives ') + f1(wrongDen) + te('%가 나옵니다.', '%.'); }
      else if (kind === 'rate') { var up = pick(upPairs); var ri2 = up[0]; yc = up[1]; var cur = vals[ri2][yc], prv = vals[ri2][yc - 1]; ans = r1((cur - prv) / prv * 100);
        q = EN ? ('By what percentage did ' + items[ri2] + ' grow in ' + years[yc] + ' from the previous year? (%, 1 decimal)') : (items[ri2] + '의 ' + yr(yc) + ' 전년 대비 증가율은? (%, 소수 첫째 자리)');
        var wrongBase = r1((cur - prv) / cur * 100);
        ds = [wrongBase]; must = [wrongBase];
        for (var oc = 1; oc < C; oc++) if (oc !== yc && vals[ri2][oc] > vals[ri2][oc - 1]) ds.push(r1(rateX(ri2, oc - 1, oc)));          // 다른 해 증가율
        for (var orr = 0; orr < R; orr++) if (orr !== ri2 && vals[orr][yc] > vals[orr][yc - 1]) ds.push(r1(rateX(orr, yc - 1, yc)));   // 같은 해 다른 항목
        whyD = te('증가율 = (올해 − 전년) ÷ 전년 × 100 = (', 'growth = (this − prev) ÷ prev × 100 = (') + cur + ' − ' + prv + ') ÷ ' + prv + ' × 100 ≈ ' + f1(ans) + te('%입니다. 분모는 전년 값입니다. 올해 값(', '%. The base is last year; dividing by this year (') + cur + te(')으로 나누면 ', ') gives ') + f1(wrongBase) + te('%가 나옵니다.', '%.'); }
      else {   // totrate: 세 항목 합계의 전년 대비 증가율 — 항목별 증가율을 평균내는 실수
        yc = pick(totUp); var s1 = colSum(yc), s0 = colSum(yc - 1); ans = r1((s1 - s0) / s0 * 100);
        var avgR = r1((rateX(0, yc - 1, yc) + rateX(1, yc - 1, yc) + rateX(2, yc - 1, yc)) / 3);
        q = EN ? ('By what percentage did the three-item total grow in ' + years[yc] + ' from the previous year? (%, 1 decimal)') : (yr(yc) + ' 세 항목 합계의 전년 대비 증가율은? (%, 소수 첫째 자리)');
        ds = [avgR, r1((s1 - s0) / s1 * 100)]; must = avgR > 0 ? [avgR] : [];
        whyD = te('합계를 먼저 구합니다. ', 'Totals first: ') + yr(yc - 1) + ' ' + s0 + ', ' + yr(yc) + ' ' + s1 + te('이므로 증가율은 ', ', so growth = ') + (s1 - s0) + ' ÷ ' + s0 + ' × 100 ≈ ' + f1(ans) + te('%입니다.', '%.') +
          (avgR > 0 ? te(' 항목별 증가율을 단순히 평균내면 ' + f1(avgR) + '%가 되는데, 항목마다 크기가 달라 틀립니다.', ' Averaging the item growth rates gives ' + f1(avgR) + '%, which ignores their different sizes.') : ''); }
      // ★정답이 가장 큰 값인 문항이 0% 였다 — numOptions 로 순위를 먼저 뽑는다.
      //   소수(비중·증가율)는 10배 정수로 뽑아 되돌리고, 보기는 늘 소수 첫째 자리까지 쓴다(6 → 6.0).
      var isDec = (kind === 'share' || kind === 'rate' || kind === 'totrate'), sc = isDec ? 10 : 1;
      var sc10 = function (x) { return Math.round(x * sc); };
      var opts = numOptions(Math.round(ans * sc), {
        must: must.map(sc10), trap: ds.map(sc10),
        min: 1, spread: isDec ? 40 : 12 }).map(function (x) { return isDec ? f1(x / sc) : x; });
      if (!isDec) opts = shapeFix(opts, ans, must, ds);
      var ansS = isDec ? f1(ans) : ans;
      var all = shuffle(opts.concat([ansS])), answer = all.indexOf(ansS);
      var stemA = '<div class="dt-wrap"><div class="dt-cap">' + cap + '</div>' + table + '<div class="dt-q">' + q + '</div></div>';
      return { type: 'data', difficulty: d, stemHTML: stemA, options: all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; }), answer: answer, tag: 'calc-' + kind, explain: whyD };
    }

    // ── (B) 진위판정형 ──
    // 진술 하나 = { g: 겹치면 안 되는 묶음, k: read(칸 읽기)·arith(덧셈·뺄셈)·trend(행 훑기)·ratio(비율), t: 참 문장, f: 거짓 문장, ft/ff: 근거, st/sf: 검증용 명세 }
    //   st/sf 는 테스트가 표를 다시 읽어 참·거짓을 독립 계산하는 데 쓴다(앱은 안 쓴다).
    var cand = [];
    var add = function (o) { if (o.t && o.f && o.t !== o.f) cand.push(o); };
    var M = 1.5;   // 비율 진술 여유(%p) — 이보다 가까우면 반올림·어림에 따라 갈리므로 만들지 않는다
    // 칸 읽기: 두 칸 비교
    for (var yc2 = 0; yc2 < C; yc2++) {
      var ia = ri(R), ib; do { ib = ri(R); } while (ib === ia);
      var big = vals[ia][yc2] > vals[ib][yc2] ? ia : ib, sm = big === ia ? ib : ia;
      var cmpS = function (x, z) { return EN ? ('In ' + years[yc2] + ', ' + items[x] + ' was higher than ' + items[z] + '.') : (yr(yc2) + ' ' + nm(x, '은는') + ' ' + items[z] + '보다 많다'); };
      var cmpF = yr(yc2) + ' ' + items[big] + ' ' + uv(vals[big][yc2]) + ', ' + items[sm] + ' ' + uv(vals[sm][yc2]) + end;
      add({ g: 'cmp' + yc2, k: 'read', t: cmpS(big, sm), f: cmpS(sm, big), ft: cmpF, ff: cmpF,
        st: { op: 'gt', a: [big, yc2], b: [sm, yc2] }, sf: { op: 'gt', a: [sm, yc2], b: [big, yc2] } });
      var mr2 = argmax(yc2), om = (mr2 + 1 + ri(2)) % R;
      var maxS = function (x) { return EN ? (items[x] + ' was the highest in ' + years[yc2] + '.') : (yr(yc2) + ' 가장 많은 항목은 ' + items[x] + '이다'); };
      var maxF = yr(yc2) + ' ' + items.map(function (it, r) { return it + ' ' + vals[r][yc2]; }).join(', ') + te('이고, 가장 많은 항목은 ', '; the top is ') + items[mr2] + end;
      add({ g: 'max', k: 'read',   // 최댓값 진술은 한 해만("가장 많은 항목은 B"가 해마다 반복되지 않게)
         t: maxS(mr2), f: maxS(om), ft: maxF, ff: maxF, st: { op: 'max', c: yc2, r: mr2 }, sf: { op: 'max', c: yc2, r: om } });
    }
    // 칸 읽기: 전년 대비 증감
    for (var r5 = 0; r5 < R; r5++) {
      var cy = 1 + ri(C - 1), grew = vals[r5][cy] > vals[r5][cy - 1];
      var yoyS = function (g) { return EN ? (items[r5] + (g ? ' rose' : ' fell') + ' in ' + years[cy] + ' from the previous year.') : (nm(r5, '은는') + ' ' + yr(cy) + '에 전년보다 ' + (g ? '증가했다' : '감소했다')); };
      var yoyF = items[r5] + ' ' + yr(cy - 1) + ' ' + vals[r5][cy - 1] + ' → ' + yr(cy) + ' ' + vals[r5][cy] + end;
      add({ g: 'chg' + r5 + '_' + cy, k: 'read', t: yoyS(grew), f: yoyS(!grew), ft: yoyF, ff: yoyF,
        st: { op: 'dir', r: r5, c0: cy - 1, c1: cy, dir: grew ? 1 : -1 }, sf: { op: 'dir', r: r5, c0: cy - 1, c1: cy, dir: grew ? -1 : 1 } });
    }
    // 행 훑기: "매년 증가했다" — 꺾이는 행이 있어 끝값만 보면 틀린다
    if (d >= 2) for (var r6 = 0; r6 < R; r6++) {
      var md = monoDir(r6, 0, C - 1), rowF = items[r6] + ': ' + vals[r6].join(' → ') + end;
      var everyS = function (dir) { return EN ? (items[r6] + ' ' + (dir > 0 ? 'rose' : 'fell') + ' every year from ' + years[0] + ' to ' + years[C - 1] + '.') : (nm(r6, '은는') + ' ' + years[0] + '년부터 ' + years[C - 1] + '년까지 매년 ' + (dir > 0 ? '증가했다' : '감소했다')); };
      if (md !== 0) {
        var bc = 1 + ri(C - 1);   // 단조 행: 거짓은 "어느 해에 반대로 움직였다"
        var oneS = EN ? (items[r6] + (md > 0 ? ' fell' : ' rose') + ' in ' + years[bc] + ' from the previous year.') : (nm(r6, '은는') + ' ' + yr(bc) + '에 전년보다 ' + (md > 0 ? '감소했다' : '증가했다'));
        add({ g: 'row' + r6, k: 'trend', t: everyS(md), f: oneS, ft: rowF, ff: rowF,
          st: { op: 'dir', r: r6, c0: 0, c1: C - 1, dir: md, every: true }, sf: { op: 'dir', r: r6, c0: bc - 1, c1: bc, dir: -md } });
      } else {
        var ends = vals[r6][C - 1] > vals[r6][0] ? 1 : -1;   // 꺾이는 행: 양끝은 늘었는데 "매년 증가"는 거짓
        var fc = 1; for (var c6 = 1; c6 < C; c6++) if ((vals[r6][c6] > vals[r6][c6 - 1] ? 1 : -1) === -ends) { fc = c6; break; }
        var tS = EN ? (items[r6] + (ends > 0 ? ' fell' : ' rose') + ' in ' + years[fc] + ' from the previous year.') : (nm(r6, '은는') + ' ' + yr(fc) + '에 전년보다 ' + (ends > 0 ? '감소했다' : '증가했다'));
        add({ g: 'row' + r6, k: 'trend', t: tS, f: everyS(ends), ft: rowF, ff: rowF + te(' ' + yr(fc) + '에 한 번 꺾였습니다.', ' It turned in ' + years[fc] + '.'),
          st: { op: 'dir', r: r6, c0: fc - 1, c1: fc, dir: -ends }, sf: { op: 'dir', r: r6, c0: 0, c1: C - 1, dir: ends, every: true } });
      }
    }
    // 덧셈·뺄셈: 합은 한 해만(같은 합계 진술이 연도만 바꿔 두 번 나오지 않게), 거짓 값은 다른 해의 합과도 겹치지 않게
    if (d >= 2) {
      var sy = ri(C), S = colSum(sy), allS = []; for (var c7 = 0; c7 < C; c7++) allS.push(colSum(c7));
      var Sf = S, st7 = 0; do { Sf = S + pick([-8, -6, 6, 8]); } while (allS.indexOf(Sf) >= 0 && st7++ < 20);
      var sumS = function (n) { return EN ? ('The three items totaled ' + uv(n) + ' in ' + years[sy] + '.') : (yr(sy) + ' 세 항목의 합은 ' + uv(n) + '이다'); };
      var sumF = yr(sy) + ' ' + vals.map(function (rw) { return rw[sy]; }).join(' + ') + ' = ' + uv(S) + end;
      if (allS.indexOf(Sf) < 0) add({ g: 'sum', k: 'arith', t: sumS(S), f: sumS(Sf), ft: sumF, ff: sumF, st: { op: 'sum', c: sy, n: S }, sf: { op: 'sum', c: sy, n: Sf } });
      var dy = ri(C), da2 = ri(R), db2; do { db2 = ri(R); } while (db2 === da2);
      var D = Math.abs(vals[da2][dy] - vals[db2][dy]), Df = D + pick(D > 4 ? [-4, 4, 6] : [4, 6]);
      var difS = function (n) { return EN ? ('In ' + years[dy] + ', ' + items[da2] + ' and ' + items[db2] + ' differed by ' + uv(n) + '.') : (yr(dy) + ' ' + nm(da2, '과와') + ' ' + items[db2] + '의 차이는 ' + uv(n) + '이다'); };
      var difF = yr(dy) + ' ' + items[da2] + ' ' + vals[da2][dy] + ', ' + items[db2] + ' ' + vals[db2][dy] + te(', 차이 ', ', gap ') + uv(D) + end;
      add({ g: 'dif', k: 'arith', t: difS(D), f: difS(Df), ft: difF, ff: difF, st: { op: 'diff', c: dy, a: da2, b: db2, n: D }, sf: { op: 'diff', c: dy, a: da2, b: db2, n: Df } });
    }
    // 비율 진술 (RATE 이상)
    if (RATE) {
      // (1) 증가율·감소율 문턱: "A의 2024년 전년 대비 증가율은 20% 이상이다" — 감소는 "감소율"로 쓴다
      var thrS = function (r, c, word, T, ge) { return EN ? (items[r] + '\'s ' + word + ' in ' + years[c] + ' from the previous year was ' + (ge ? 'at least ' : 'below ') + T + '%.')
        : (items[r] + '의 ' + yr(c) + ' 전년 대비 ' + josa(word, '은', '는') + ' ' + T + '% ' + (ge ? '이상' : '미만') + '이다'); };
      for (var r8 = 0; r8 < R; r8++) {
        var c8 = 1 + ri(C - 1), x8 = rateX(r8, c8 - 1, c8), ax = Math.abs(x8), wd = rateWord(x8), sg = x8 >= 0 ? 1 : -1;
        var Ts = [5, 10, 15, 20, 25, 30, 35, 40], tT = [], fT = [];
        Ts.forEach(function (T) { if (Math.abs(ax - T) < M) return; [true, false].forEach(function (ge) { ((ge ? ax >= T : ax < T) ? tT : fT).push([T, ge]); }); });
        if (!tT.length || !fT.length) continue;
        var geFirst = function (L) { var g = L.filter(function (z) { return z[1]; }); g = g.length ? g : L;   // "이상" 꼴을 먼저, 문턱은 실제 값에 가까운 둘 중 하나(멀면 눈대중으로 끝난다)
          return g.sort(function (p, q2) { return Math.abs(p[0] - ax) - Math.abs(q2[0] - ax); }).slice(0, 2); };
        var tp = pick(geFirst(tT)), fp = pick(geFirst(fT));
        var rf = rateFact(r8, c8 - 1, c8) + end;
        add({ g: 'chg' + r8 + '_' + c8, k: 'ratio', t: thrS(r8, c8, wd, tp[0], tp[1]), f: thrS(r8, c8, wd, fp[0], fp[1]), ft: rf, ff: rf,
          st: { op: 'rate', r: r8, c0: c8 - 1, c1: c8, sg: sg, T: tp[0], ge: tp[1] }, sf: { op: 'rate', r: r8, c0: c8 - 1, c1: c8, sg: sg, T: fp[0], ge: fp[1] } });
      }
      // (2) 증가율 비교 — 증가폭과 증가율 순위가 엇갈리는 쌍을 우선(실전 단골 함정)
      var inv = invPair(), rc = [];
      inv.forEach(function (z) { rc.push({ a: z[1], b: z[0], c0: z[2] - 1, c1: z[2], trap: true }); });   // a 가 증가율 큼, b 가 증가폭 큼
      if (ROUGH) for (var ca = 0; ca < C - 1; ca++) for (var cb = ca + 2; cb < C; cb++) for (var ra = 0; ra < R; ra++) for (var rb = 0; rb < R; rb++)
        if (ra !== rb && rateX(rb, ca, cb) > 0 && rateX(ra, ca, cb) - rateX(rb, ca, cb) >= M * 2) rc.push({ a: ra, b: rb, c0: ca, c1: cb });
      if (rc.length) {
        var pc = pick(rc);
        var rcS = function (x, z) { var span = pc.c1 - pc.c0 === 1;
          return EN ? ((span ? 'In ' + years[pc.c1] + ', ' : 'From ' + years[pc.c0] + ' to ' + years[pc.c1] + ', ') + items[x] + ' grew at a higher rate than ' + items[z] + '.')
            : ((span ? yr(pc.c1) + ' 전년 대비 ' : yr(pc.c0) + ' 대비 ' + yr(pc.c1) + ' ') + '증가율은 ' + nm(x, '이가') + ' ' + items[z] + '보다 높다'); };
        var rcF = rateFact(pc.a, pc.c0, pc.c1) + ', ' + rateFact(pc.b, pc.c0, pc.c1) + end +
          (pc.trap ? te(' 증가폭은 ' + nm(pc.b, '이가') + ' 더 크지만 증가율은 ' + nm(pc.a, '이가') + ' 더 높습니다.', ' ' + items[pc.b] + ' added more, but ' + items[pc.a] + ' grew faster.') : '');
        add({ g: 'rc', k: 'ratio', t: rcS(pc.a, pc.b), f: rcS(pc.b, pc.a), ft: rcF, ff: rcF,
          st: { op: 'rcmp', a: pc.a, b: pc.b, c0: pc.c0, c1: pc.c1 }, sf: { op: 'rcmp', a: pc.b, b: pc.a, c0: pc.c0, c1: pc.c1 } });
      }
      // (3) 비중 문턱: "2024년 세 항목 합에서 A가 차지하는 비중은 30% 이상이다"
      var shS = function (r, c, T, ge) { return EN ? ('In ' + years[c] + ', ' + items[r] + ' made up ' + (ge ? 'at least ' : 'less than ') + T + '% of the three-item total.')
        : (yr(c) + ' 세 항목 합에서 ' + nm(r, '이가') + ' 차지하는 비중은 ' + T + '% ' + (ge ? '이상' : '미만') + '이다'); };
      for (var tries9 = 0; tries9 < 2; tries9++) {
        var r9 = ri(R), c9 = ri(C), s9 = shareX(r9, c9), lowT = [], highT = [];
        [20, 25, 30, 35, 40, 45, 50].forEach(function (T) { if (s9 - T >= M) lowT.push(T); else if (T - s9 >= M) highT.push(T); });
        if (!lowT.length || !highT.length) continue;
        var tLow = pick(lowT.slice(-2)), tHigh = pick(highT.slice(0, 2)), sf9 = shareFact(r9, c9) + end;
        var asGe = ri(2) === 0;   // "이상" 형태 참(낮은 문턱) / 거짓(높은 문턱) 또는 "미만" 형태
        add({ g: 'sh' + r9 + '_' + c9, k: 'ratio', t: asGe ? shS(r9, c9, tLow, true) : shS(r9, c9, tHigh, false), f: asGe ? shS(r9, c9, tHigh, true) : shS(r9, c9, tLow, false), ft: sf9, ff: sf9,
          st: { op: 'share', r: r9, c: c9, T: asGe ? tLow : tHigh, ge: asGe }, sf: { op: 'share', r: r9, c: c9, T: asGe ? tHigh : tLow, ge: asGe } });
        break;
      }
      // (4) 비중 추세: "2022년부터 2024년까지 A의 비중은 매년 증가했다" — 값은 늘어도 비중은 줄 수 있다
      var wins = [];
      for (var w0 = 0; w0 + 2 < C; w0++) for (var r10 = 0; r10 < R; r10++) {
        var s0 = shareX(r10, w0), s1 = shareX(r10, w0 + 1), s2 = shareX(r10, w0 + 2);
        if (Math.abs(s1 - s0) < 0.5 || Math.abs(s2 - s1) < 0.5) continue;
        wins.push({ r: r10, c0: w0, s: [s0, s1, s2], dir: (s1 > s0 && s2 > s1) ? 1 : (s1 < s0 && s2 < s1) ? -1 : 0,
          valDir: monoDir(r10, w0, w0 + 2) });
      }
      if (wins.length) {
        // 값과 비중의 방향이 엇갈리는 창을 우선
        var wTrap = wins.filter(function (w) { return w.valDir !== 0 && w.valDir !== w.dir; }), W = pick(wTrap.length ? wTrap : wins);
        var shTr = function (dir) { return EN ? ('From ' + years[W.c0] + ' to ' + years[W.c0 + 2] + ', ' + items[W.r] + '\'s share of the three-item total ' + (dir > 0 ? 'rose' : 'fell') + ' every year.')
          : (yr(W.c0) + '부터 ' + yr(W.c0 + 2) + '까지 세 항목 합에서 ' + nm(W.r, '이가') + ' 차지하는 비중은 매년 ' + (dir > 0 ? '증가했다' : '감소했다')); };
        var shOne = function (c, dir) { return EN ? ('In ' + years[c] + ', ' + items[W.r] + '\'s share of the three-item total ' + (dir > 0 ? 'rose' : 'fell') + ' from the previous year.')
          : (yr(c) + ' 세 항목 합에서 ' + nm(W.r, '이가') + ' 차지하는 비중은 전년보다 ' + (dir > 0 ? '증가했다' : '감소했다')); };
        var wF = items[W.r] + te(' 비중: ', ' share: ') + W.s.map(function (x, j) { return yr(W.c0 + j) + ' ' + f1(x) + '%'; }).join(' → ') + end +
          (W.valDir !== 0 && W.valDir !== W.dir ? te(' 값은 매년 ' + (W.valDir > 0 ? '늘었지만' : '줄었지만') + ' 비중은 그렇지 않습니다.', ' The value moved one way every year; the share did not.') : '');
        if (W.dir !== 0) {
          var bj = 1 + ri(2);
          add({ g: 'shtr' + W.r, k: 'ratio', t: shTr(W.dir), f: shOne(W.c0 + bj, -W.dir), ft: wF, ff: wF,
            st: { op: 'shdir', r: W.r, c0: W.c0, c1: W.c0 + 2, dir: W.dir, every: true }, sf: { op: 'shdir', r: W.r, c0: W.c0 + bj - 1, c1: W.c0 + bj, dir: -W.dir } });
        } else {
          var fd = W.s[1] > W.s[0] ? 1 : -1;   // 첫해에 움직인 방향으로 "매년"이라 하면 거짓
          add({ g: 'shtr' + W.r, k: 'ratio', t: shOne(W.c0 + 2, -fd), f: shTr(fd), ft: wF, ff: wF,
            st: { op: 'shdir', r: W.r, c0: W.c0 + 1, c1: W.c0 + 2, dir: -fd }, sf: { op: 'shdir', r: W.r, c0: W.c0, c1: W.c0 + 2, dir: fd, every: true } });
        }
      }
    }
    // 묶음(g)마다 하나, 문장 중복 금지
    var seen = {}, seenG = {};
    cand = shuffle(cand).filter(function (o) { if (seen[o.t] || seen[o.f] || seenG[o.g]) return false; seen[o.t] = seen[o.f] = seenG[o.g] = 1; return true; });
    // 정답 진술: d1~2 아무거나 / d3 칸 하나 읽기 제외 / d4~5 비율 진술만
    var keyOk = function (o) { return d <= 2 ? true : d === 3 ? o.k !== 'read' : o.k === 'ratio'; };
    // 비율 진술은 증가율 문턱이 셋까지 생겨 정답의 절반을 차지했다 → 종류(증가율 문턱·증가율 비교·비중 문턱·비중 추세)를 먼저 고른다
    var fam = function (o) { return o.g.replace(/[\d_]+$/, ''); };
    var fams = []; cand.forEach(function (o) { if (keyOk(o) && fams.indexOf(fam(o)) < 0) fams.push(fam(o)); });
    var kf = fams.length ? pick(fams) : null;
    var ki = 0; while (ki < cand.length && !(keyOk(cand[ki]) && (!kf || fam(cand[ki]) === kf))) ki++;
    if (ki >= cand.length) ki = 0;
    var key = cand[ki], rest = cand.filter(function (o, j) { return j !== ki; });
    // 오답 진술 4개: d4 는 비율 2개 이상, d5 는 3개 이상
    var needR = d >= 5 ? 3 : d === 4 ? 2 : 0;
    var ratioR = rest.filter(function (o) { return o.k === 'ratio'; }), otherR = rest.filter(function (o) { return o.k !== 'ratio'; });
    var others = ratioR.slice(0, needR); others = others.concat(shuffle(ratioR.slice(needR).concat(otherR)).slice(0, 4 - others.length));
    var five = [key].concat(others);
    var wrong = ri(5) < 4;  // 80% "옳지 않은 것"(정답=거짓 1개), 20% "옳은 것"
    var optList = five.map(function (o, i) { return (i === 0) === wrong ? o.f : o.t; });
    var specs = five.map(function (o, i) { return (i === 0) === wrong ? o.sf : o.st; });
    // 0번을 무작위 위치로
    var order = shuffle([0, 1, 2, 3, 4]); var shown = order.map(function (i) { return optList[i]; });
    var ansIdx = order.indexOf(0);
    var ask = wrong ? te('다음 중 옳지 않은 것은?', 'Which statement is NOT correct?') : te('다음 중 옳은 것은?', 'Which statement is correct?');
    var stemB = '<div class="dt-wrap"><div class="dt-cap">' + cap + '</div>' + table + '<div class="dt-q">' + ask + '</div></div>';
    var quote = EN ? ('"' + shown[ansIdx].replace(/\.$/, '') + '"') : ('‘' + shown[ansIdx] + '’');
    return { type: 'data', difficulty: d, stemHTML: stemB, options: shown, answer: ansIdx, text: true, tag: wrong ? 'truth-wrong' : 'truth-right',
      _specs: order.map(function (i) { return specs[i]; }), _keyKind: key.k,
      explain: (wrong ? te('옳지 않은 진술은 ' + quote + '입니다.', 'The false statement is ' + quote + '.') : te('옳은 진술은 ' + quote + '입니다.', 'The true statement is ' + quote + '.')) + '\n' +
        te('표에서 확인하면 ', 'From the table: ') + (wrong ? key.ff : key.ft) + '\n' +
        (wrong ? te('따라서 이 진술은 표와 맞지 않습니다.', 'So this statement contradicts the table.') : te('따라서 이 진술만 표와 맞습니다.', 'So only this statement matches the table.')) };
  }

  // ─────────────────────────────────────────────────────────────
  //  GSAT 도식추리 — 기호 2~4개짜리 도식 하나를 문항 4개가 같이 쓴다(실전: 기호 3~4개, 4문항 공유).
  //  기호 규칙 = 자리 바꾸기(뒤집기·순환·교환) 또는 자리별 ±n(예 +1 −1 +1 −1, 일부 자리만).
  //  예시 흐름 일부는 기호 두 개를 거친다 → 아는 기호를 먼저 풀고 남은 기호를 역으로 찾는다.
  //  ★규칙 유일성: 풀이자가 떠올릴 후보 전체(자리 바꾸기 23가지 + 자리별 ±5 이내 이동)와 대조해
  //    "이미 아는 기호를 빼고 나면 후보가 정확히 하나"인 흐름만 남긴다. 순서대로 확정되므로 배정 전체가 유일.
  //  ★상쇄 금지: 문항 체인에서 기호 1~2개를 빼도 결과가 같으면(되돌리는 쌍·제자리 단계) 다시 뽑는다.
  //  표기: +n = 알파벳·숫자 순서로 n칸 뒤(A+2=C, 3+2=5). 끝을 넘는 이동(Z+1, 9+1)은 나오지 않게 거른다.
  // ─────────────────────────────────────────────────────────────
  var SC_SYMS = ['○', '◇', '☆', '□', '△', '▽'];
  var SC_PERMS = ['3210', '1230', '3012', '3120', '0213', '1032', '2301'].map(function (k) { return { kind: 'perm', p: k.split('').map(Number) }; });
  var SC_SHIFT_EASY = [[1, 1, 1, 1], [-1, -1, -1, -1], [2, 2, 2, 2], [-2, -2, -2, -2], [1, -1, 1, -1], [-1, 1, -1, 1]];
  var SC_SHIFT_MORE = [[1, 0, 1, 0], [0, 1, 0, 1], [0, -1, 0, -1], [1, 1, 0, 0], [0, 0, -1, -1], [1, 2, 3, 4], [1, 2, 1, 2], [-1, -2, -1, -2], [2, 0, 0, 2], [0, -2, -2, 0], [2, -1, 2, -1]];
  var SC_B = 5;                       // 풀이자가 "이동"으로 볼 최대 폭 — 이보다 멀면 자리 바꾸기로 읽는다
  var SC_ALLPERM = (function () {     // 항등 제외 23가지 — 유일성 대조용 후보
    var out = [], a = [0, 1, 2, 3];
    (function rec(k) {
      if (k === 4) { if (a.join('') !== '0123') out.push(a.slice()); return; }
      for (var i = k; i < 4; i++) { var t = a[k]; a[k] = a[i]; a[i] = t; rec(k + 1); t = a[k]; a[k] = a[i]; a[i] = t; }
    })(0);
    return out;
  })();
  var SC_L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', SC_D = '0123456789';
  function scKind(c) { return SC_D.indexOf(c) >= 0 ? SC_D : SC_L; }
  var SC_BAN = '';                    // 문자+숫자 섞인 도식에선 I·O 를 안 쓴다(1·0 과 헷갈린다)
  function scMove(c, n) { var A = scKind(c), i = A.indexOf(c) + n; return i < 0 || i >= A.length || SC_BAN.indexOf(A[i]) >= 0 ? null : A[i]; }
  function scApply(r, s) {
    if (!s) return null;
    if (r.kind === 'perm') return r.p.map(function (i) { return s[i]; });
    var o = [];
    for (var i = 0; i < 4; i++) { var c = scMove(s[i], r.v[i]); if (c == null) return null; o.push(c); }
    return o;
  }
  function scInv(r) {
    if (r.kind === 'shift') return { kind: 'shift', v: r.v.map(function (x) { return -x; }) };
    var q = []; r.p.forEach(function (pi, i) { q[pi] = i; }); return { kind: 'perm', p: q };
  }
  function scKey(r) { return r.kind === 'perm' ? 'p' + r.p.join('') : 's' + r.v.join(','); }
  function scRun(rs, s) { for (var i = 0; i < rs.length && s; i++) s = scApply(rs[i], s); return s; }
  function scStr(s) { return s ? s.join('') : null; }
  function scDistinct(s) { return !!s && new Set(s).size === 4; }
  // 결과가 알파벳·숫자순(오름·내림, 숫자 먼저·글자 먼저)으로 늘어서 있나 — 자리 바꾸기 예시가 이러면 "정렬"로도 읽힌다
  function scSorted(s) {
    return [SC_D.concat(SC_L), SC_L.concat(SC_D)].some(function (O) {
      var ix = s.map(function (c) { return O.indexOf(c); });
      return [1, -1].some(function (g) { return ix.every(function (x, i) { return i === 0 || (x - ix[i - 1]) * g >= 0; }); });
    });
  }
  // 예시 흐름의 자리 바꾸기 단계 중 정렬로도 읽히는 것이 있나
  function scSortRead(rs, s) {
    return rs.some(function (r) { s = scApply(r, s); return r.kind === 'perm' && scSorted(s); });
  }
  // pre → tgt 로 보내는 후보 규칙 전부 (자리 바꾸기 23 + 자리별 이동 1)
  function scCands(pre, tgt) {
    var out = [];
    SC_ALLPERM.forEach(function (p) { if (p.every(function (pi, i) { return pre[pi] === tgt[i]; })) out.push({ kind: 'perm', p: p }); });
    var v = [], okS = true;
    for (var i = 0; i < 4; i++) {
      var A = scKind(pre[i]);
      if (A !== scKind(tgt[i])) { okS = false; break; }
      var dlt = A.indexOf(tgt[i]) - A.indexOf(pre[i]);
      if (Math.abs(dlt) > SC_B) { okS = false; break; }
      v.push(dlt);
    }
    if (okS && v.some(function (x) { return x; })) out.push({ kind: 'shift', v: v });
    return out;
  }
  function scLabel(r) {
    if (r.kind === 'perm') {
      var k = r.p.join(''), ex = 'ABCD→' + r.p.map(function (i) { return 'ABCD'[i]; }).join('');
      var nm = { '3210': ['네 자리를 거꾸로', 'reverse all four'], '1230': ['왼쪽으로 한 칸 순환', 'rotate left by one'],
        '3012': ['오른쪽으로 한 칸 순환', 'rotate right by one'], '3120': ['첫째·넷째 자리 맞바꾸기', 'swap 1st and 4th'],
        '0213': ['둘째·셋째 자리 맞바꾸기', 'swap 2nd and 3rd'], '1032': ['두 자리씩 짝지어 맞바꾸기', 'swap within each pair'],
        '2301': ['앞 두 자리와 뒤 두 자리 통째로 맞바꾸기', 'swap the front and back halves'] }[k];
      return nm ? te(nm[0], nm[1]) + ' (' + ex + ')' : te('자리 바꾸기', 'rearrange') + ' (' + ex + ')';
    }
    var v = r.v, sg = function (x) { return x > 0 ? '+' + x : x < 0 ? '−' + (-x) : '0'; };
    if (v.every(function (x) { return x === v[0]; })) {
      var n = Math.abs(v[0]), A = v[0] > 0 ? 'A→' + SC_L[n] : SC_L[n] + '→A';
      return v[0] > 0 ? te('모든 자리를 순서상 ' + n + '칸 뒤로(' + sg(v[0]) + ', ' + A + ')', 'every position ' + n + ' later in order (' + sg(v[0]) + ', ' + A + ')')
        : te('모든 자리를 순서상 ' + n + '칸 앞으로(' + sg(v[0]) + ', ' + A + ')', 'every position ' + n + ' earlier in order (' + sg(v[0]) + ', ' + A + ')');
    }
    return te('자리별로 ', 'per position ') + v.map(sg).join(', ');
  }

  // 도식 하나 + 문항 n개. 실패하면 null(호출 쪽이 다시 뽑는다).
  function scTryBuild(d, n) {
    var K = d <= 1 ? 2 : d <= 3 ? 3 : 4;
    var perms = d <= 1 ? SC_PERMS.filter(function (r) { return ['3210', '3120', '0213', '1032'].indexOf(r.p.join('')) >= 0; }) : SC_PERMS;
    var shifts = d <= 2 ? [] : (d === 3 ? SC_SHIFT_EASY : SC_SHIFT_EASY.concat(SC_SHIFT_MORE)).map(function (v) { return { kind: 'shift', v: v }; });
    var mixed = d >= 4 && ri(2) === 0;          // 문자+숫자 섞인 문자열 (실전에 자주 나온다)
    SC_BAN = mixed ? 'IO' : '';
    function randStr() {
      var dig = mixed ? shuffle([0, 1, 2, 3]).slice(0, 2) : [], s = [], used = {};
      for (var i = 0; i < 4; i++) {
        var A = dig.indexOf(i) >= 0 ? SC_D : SC_L, c, g = 0;
        do { c = A[ri(A.length)]; } while ((used[c] || SC_BAN.indexOf(c) >= 0) && ++g < 50);
        used[c] = 1; s.push(c);
      }
      return s;
    }
    // 규칙: 서로 다르고, 서로 되돌리는 짝이 없게. 자리 바꾸기·이동이 둘 다 있게(d3+).
    var rules = [], keys = {}, nShift = shifts.length ? 1 + ri(K - 1 >= 2 ? 2 : 1) : 0, g0 = 0;
    while (rules.length < K && g0++ < 200) {
      var r = rules.length < nShift ? pick(shifts) : pick(perms);
      if (keys[scKey(r)] || keys[scKey(scInv(r))]) continue;
      keys[scKey(r)] = 1; rules.push(r);
    }
    if (rules.length < K) return null;
    rules = shuffle(rules);
    var syms = shuffle(SC_SYMS).slice(0, K), R = {};
    syms.forEach(function (s, i) { R[s] = rules[i]; });

    // 예시 흐름 구성: 단독 nSingle 개 + 둘씩 거치는 흐름(이미 드러난 기호 하나 + 새 기호 하나)
    var nSingle = d <= 2 ? K : d === 3 ? 2 : d === 4 ? 2 : 1;
    var plan = [], known = syms.slice(0, nSingle);
    known.forEach(function (s) { plan.push([s]); });
    syms.slice(nSingle).forEach(function (s) {
      var partner = pick(known), pair = ri(2) ? [partner, s] : [s, partner];
      plan.push(pair); known.push(s);
    });
    plan = shuffle(plan);
    var flows = [];
    for (var f = 0; f < plan.length; f++) {
      var X, Y, g = 0, badEx, fr = plan[f].map(function (s) { return R[s]; });
      do { X = randStr(); Y = scRun(fr, X); badEx = !Y || scStr(Y) === scStr(X) || scSortRead(fr, X); }
      while (badEx && ++g < 40);
      if (badEx) return null;
      flows.push({ chain: plan[f], X: X, Y: Y });
    }
    // 유일성: 아는 기호를 풀고 남은 기호가 하나인 흐름에서 후보를 좁힌다 → 모든 기호가 후보 1개로 확정돼야 통과
    var solved = {}, how = {}, order = [], prog = true;
    while (prog) {
      prog = false;
      syms.forEach(function (s) {
        if (solved[s]) return;
        var cand = null, why = null;
        flows.forEach(function (fl) {
          var unk = fl.chain.filter(function (t) { return !solved[t]; });
          if (unk.length !== 1 || unk[0] !== s || fl.chain.length !== new Set(fl.chain).size) return;
          var k = fl.chain.indexOf(s);
          var pre = scRun(fl.chain.slice(0, k).map(function (t) { return solved[t]; }), fl.X);
          var tgt = fl.Y; fl.chain.slice(k + 1).reverse().forEach(function (t) { tgt = scApply(scInv(solved[t]), tgt); });
          if (!pre || !tgt) { cand = []; return; }
          var c = scCands(pre, tgt).map(scKey);
          cand = cand ? cand.filter(function (x) { return c.indexOf(x) >= 0; }) : c;
          if (!why) why = { fl: fl, pre: pre, tgt: tgt };
        });
        if (cand && cand.length === 1) {
          if (cand[0] !== scKey(R[s])) return;   // 일어날 수 없지만 — 틀린 확정은 실패로 친다
          solved[s] = R[s]; how[s] = why; order.push(s); prog = true;
        }
      });
    }
    if (syms.some(function (s) { return !solved[s]; })) return null;

    // 문항: 정방향(입력 → 기호들 → ?) / 역방향(? → 기호들 → 결과)
    var nRev = d <= 2 ? 0 : d === 3 ? ri(2) : d === 4 ? 1 + ri(2) : 2;
    var dirs = shuffle([0, 1, 2, 3].map(function (i) { return i < nRev; })).slice(0, n);
    var used = {}, qs = [];
    for (var qi = 0; qi < n; qi++) {
      var L = d <= 2 ? 2 : d === 3 ? 2 + ri(2) : d === 4 ? 2 + ri(2) : 3;
      L = Math.min(L, K);
      var q = null;
      for (var t = 0; t < 60 && !q; t++) {
        var ch = shuffle(syms.slice()).slice(0, L), ck = ch.join('');
        if (used[ck] && t < 40) continue;
        var rs = ch.map(function (s) { return R[s]; }), Xq = randStr(), Yq = scRun(rs, Xq);
        if (!scDistinct(Xq) || !Yq) continue;
        var ys = scStr(Yq), bad = ys === scStr(Xq);   // 다 거쳐도 제자리면 안 된다
        // 상쇄·제자리 단계 금지: 기호 1개 또는 2개를 빼도 결과가 같으면 안 된다
        for (var a = 0; a < L && !bad; a++) {
          if (scStr(scRun(rs.filter(function (_, j) { return j !== a; }), Xq)) === ys) bad = true;
          for (var b = a + 1; b < L && !bad; b++)
            if (scStr(scRun(rs.filter(function (_, j) { return j !== a && j !== b; }), Xq)) === ys) bad = true;
        }
        if (bad) continue;
        if (dirs[qi] && !scDistinct(Yq)) continue;   // 역방향은 주어진 결과도 서로 다른 글자
        used[ck] = 1; q = { ch: ch, rs: rs, X: Xq, Y: Yq, rev: dirs[qi] };
      }
      if (!q) return null;
      // 오답 = 전형적 실수
      var given = q.rev ? q.Y : q.X, ans = scStr(q.rev ? q.X : q.Y), wrong = [];
      var permOnly = q.rs.every(function (r) { return r.kind === 'perm'; });
      var flip = function (r) { return r.kind === 'shift' ? scInv(r) : r; };
      var invP = function (r) { return r.kind === 'perm' ? scInv(r) : r; };
      if (!q.rev) {
        wrong.push(scRun(q.rs.slice().reverse(), q.X));                                         // 순서를 거꾸로
        q.rs.forEach(function (_, j) { wrong.push(scRun(q.rs.filter(function (_, k) { return k !== j; }), q.X)); });   // 기호 하나 빠뜨림
        for (var j = 0; j + 1 < L; j++) { var sw = q.rs.slice(); sw[j] = q.rs[j + 1]; sw[j + 1] = q.rs[j]; wrong.push(scRun(sw, q.X)); }   // 이웃 순서 바뀜
        q.rs.forEach(function (r, j) { if (r.kind === 'shift') { var m = q.rs.slice(); m[j] = flip(r); wrong.push(scRun(m, q.X)); } });   // ± 부호 반대
        q.rs.forEach(function (r, j) { if (r.kind === 'perm') { var m = q.rs.slice(); m[j] = invP(r); wrong.push(scRun(m, q.X)); } });  // 자리 바꾸기 방향 반대
      } else {
        var inv = q.rs.slice().reverse().map(scInv);
        wrong.push(scRun(q.rs, q.Y));                                                           // 되돌리지 않고 그대로 적용
        wrong.push(scRun(q.rs.map(scInv), q.Y));                                                // 되돌리는 순서가 거꾸로
        inv.forEach(function (_, j) { wrong.push(scRun(inv.filter(function (_, k) { return k !== j; }), q.Y)); });   // 하나 덜 되돌림
        wrong.push(scRun(q.rs.slice().reverse().map(function (r) { return r.kind === 'shift' ? r : scInv(r); }), q.Y));  // ± 부호를 안 뒤집음
        wrong.push(scRun(q.rs.slice().reverse().map(function (r) { return r.kind === 'perm' ? r : scInv(r); }), q.Y));   // 자리 바꾸기를 안 되돌림
      }
      var seen = {}; seen[ans] = 1;
      var cands = shuffle(wrong.filter(Boolean).map(scStr)).filter(function (w) { if (seen[w]) return false; seen[w] = 1; return true; });
      var opts = cands.slice(0, 4), g2 = 0;
      while (opts.length < 4 && g2++ < 200) {
        var fill;
        if (permOnly) fill = shuffle(given.slice());                         // 자리 바꾸기만: 같은 글자의 다른 배열
        else {                                                               // 정답에서 한 자리만 ±1 어긋난 것
          fill = (q.rev ? q.X : q.Y).slice();
          var pz = ri(4), mv = scMove(fill[pz], ri(2) ? 1 : -1);
          if (mv == null) continue;
          fill[pz] = mv;
        }
        var fs = scStr(fill);
        if (!seen[fs]) { seen[fs] = 1; opts.push(fs); }
      }
      if (opts.length < 4) return null;
      q.opts = shuffle(opts.concat([ans])); q.ans = ans; q.permOnly = permOnly;
      qs.push(q);
    }
    return { K: K, syms: order, R: R, flows: flows, how: how, qs: qs };
  }

  function scRender(set, d, idx) {
    var q = set.qs[idx], arr = ' &rarr; ';
    var exHTML = set.flows.map(function (fl) { return '<div class="sc-ex">' + scStr(fl.X) + arr + fl.chain.join(arr) + arr + scStr(fl.Y) + '</div>'; }).join('');
    var ask = q.rev ? te('기호를 차례로 거쳐 오른쪽 결과가 나왔다면, 처음 입력(?)은?', 'If the input went through these symbols and gave the result on the right, what was the input (?)')
      : te('입력에 기호를 왼쪽부터 차례로 적용하면?', 'Apply the symbols to the input from left to right. What comes out?');
    var line = q.rev ? '?' + arr + q.ch.join(arr) + arr + scStr(q.Y) : scStr(q.X) + arr + q.ch.join(arr) + arr + '?';
    var stemHTML = '<div class="sc-wrap"><div class="sc-exs">' + exHTML + '</div><div class="sc-ask">' + ask + '</div><div class="sc-chain">' + line + '</div></div>';
    // 해설: 기호마다 "어느 예시에서 어떻게 찾았나" → 이 문항 풀이
    var lines = set.syms.map(function (s) {
      var h = set.how[s], fl = h.fl, base = s + ' = ' + scLabel(set.R[s]);
      if (fl.chain.length === 1) return base;
      var other = fl.chain.filter(function (t) { return t !== s; }).join('');
      return base + te('\n  예시 ' + scStr(fl.X) + ' → ' + fl.chain.join(' → ') + ' → ' + scStr(fl.Y) + '에서 ' + other + ' 부분을 먼저 풀면 ' + scStr(h.pre) + ' → ' + s + ' → ' + scStr(h.tgt) + '입니다.',
        ' — in ' + scStr(fl.X) + ' → ' + fl.chain.join(' → ') + ' → ' + scStr(fl.Y) + ', work out ' + other + ' first: ' + scStr(h.pre) + ' → ' + s + ' → ' + scStr(h.tgt));
    });
    var tr = [], cur;
    if (!q.rev) {
      cur = q.X; tr.push(scStr(cur));
      q.rs.forEach(function (r, j) { cur = scApply(r, cur); tr.push(q.ch[j] + ' → ' + scStr(cur)); });
      lines.push(te('기호를 왼쪽부터 차례로 적용하면 ', 'Apply: ') + tr.join(' → ') + te('이므로 정답은 ' + q.ans + '입니다.', ', so the answer is ' + q.ans + '.'));
    } else {
      cur = q.Y; tr.push(scStr(cur));
      for (var j = q.rs.length - 1; j >= 0; j--) { cur = scApply(scInv(q.rs[j]), cur); tr.push(te(q.ch[j] + ' 되돌림 → ', 'undo ' + q.ch[j] + ' → ') + scStr(cur)); }
      lines.push(te('마지막 기호부터 거꾸로 되돌리면 ', 'Undo from the end: ') + tr.join(' → ') + te('이므로 정답은 ' + q.ans + '입니다.', ', so the answer is ' + q.ans + '.'));
    }
    if (set.syms.some(function (s) { return set.R[s].kind === 'shift'; }))
      lines.push(te('+n은 알파벳·숫자 순서로 n칸 뒤(A+2=C, 3+2=5), −n은 n칸 앞입니다.', '+n means n later in alphabet/number order (A+2=C, 3+2=5); −n means n earlier.'));
    return { type: 'schema', difficulty: d, stemHTML: stemHTML, options: q.opts, answer: q.opts.indexOf(q.ans), text: true,
      tag: 'dosik' + set.K, explain: lines.join('\n'), dir: q.rev ? 'rev' : 'fwd' };
  }

  function genSchemaSet(d, n) {
    d = clamp(d, 1, 5); n = n || 4;
    var set = null;
    for (var t = 0; t < 400 && !set; t++) set = scTryBuild(d, n);
    var id = 'sc' + ri(1e9);
    return set.qs.map(function (_, i) { var p = scRender(set, d, i); p.setId = id; p.setIdx = i; p.setN = n; return p; });
  }
  function genSchema(d) { var s = genSchemaSet(d, 4); return s[ri(s.length)]; }

  // ─────────────────────────────────────────────────────────────
  //  타입 5: 언어논리 (명제) — 문장형. 정답=유일.
  //  d1~2 순서배열(몸풀기), d1~3 대우, d2~5 전제→결론, d3~5 조건 연쇄, d4~5 빈 전제 찾기.
  //  정답·오답은 손으로 정하지 않고 모형을 전부 대입해 가린다:
  //   정답 = 빈 집합까지 허용해도 반드시 참 / 오답 = 모든 항이 비어 있지 않은 반례가 있음.
  //   두 해석(존재 함축 유무)에 따라 갈리는 문장은 보기에 넣지 않는다 — 해석 논쟁이 없게.
  // ─────────────────────────────────────────────────────────────
  var CAT_KO = ['학생', '회원', '운동선수', '예술가', '시민', '직원', '전문가', '독서가', '채식주의자', '음악가'];
  var CAT_EN = [['student', 'students'], ['member', 'members'], ['athlete', 'athletes'], ['artist', 'artists'], ['citizen', 'citizens'],
    ['employee', 'employees'], ['expert', 'experts'], ['reader', 'readers'], ['vegetarian', 'vegetarians'], ['musician', 'musicians']];
  // 정언 명제 {q:'A'|'E'|'I'|'O', s, p} — s·p 는 항 번호 0~2(1 = 가운데 항).
  // 모형 m = 비어 있지 않은 벤 영역(8칸)의 비트마스크. 영역 r 의 k번째 비트 = k번 항에 속함.
  function catHolds(st, m) {
    var sp = false, sn = false;
    for (var r = 0; r < 8; r++) if (((m >> r) & 1) && ((r >> st.s) & 1)) { if ((r >> st.p) & 1) sp = true; else sn = true; }
    return st.q === 'A' ? !sn : st.q === 'E' ? !sp : st.q === 'I' ? sp : sn;
  }
  function catFull(m) { var o = 0; for (var r = 0; r < 8; r++) if ((m >> r) & 1) o |= r; return o === 7; }
  // 전제 → c 가 반드시 참인가. full=true 면 세 항이 모두 비어 있지 않은 모형만 본다.
  function catFollows(prem, c, full) {
    for (var m = 0; m < 256; m++) {
      if (full && !catFull(m)) continue;
      if (prem.every(function (s) { return catHolds(s, m); }) && !catHolds(c, m)) return false;
    }
    return true;
  }
  function catSig(st) { var s = ''; for (var m = 0; m < 256; m++) if (catFull(m)) s += catHolds(st, m) ? 1 : 0; return s; }
  // 두 항 사이 정언 명제 6가지(뜻이 다른 것만). E·I 는 앞뒤를 바꿔도 같은 뜻이라 어순만 무작위.
  function catPair(x, y) {
    var e = ri(2), i = ri(2);
    return [{ q: 'A', s: x, p: y }, { q: 'A', s: y, p: x }, { q: 'E', s: e ? x : y, p: e ? y : x },
      { q: 'I', s: i ? x : y, p: i ? y : x }, { q: 'O', s: x, p: y }, { q: 'O', s: y, p: x }];
  }
  function catText(st, T) {
    if (LANG === 'en') {
      var s = CAT_EN[T[st.s]][1], p = CAT_EN[T[st.p]][1];
      return st.q === 'A' ? 'All ' + s + ' are ' + p + '.' : st.q === 'E' ? 'No ' + s + ' are ' + p + '.'
        : 'Some ' + s + ' are ' + (st.q === 'O' ? 'not ' : '') + p + '.';
    }
    var S = CAT_KO[T[st.s]], P = CAT_KO[T[st.p]];
    return st.q === 'A' ? '모든 ' + josa(S, '은', '는') + ' ' + P + '이다.'
      : st.q === 'E' ? '어떤 ' + S + '도 ' + josa(P, '이', '가') + ' 아니다.'
      : st.q === 'I' ? '어떤 ' + josa(S, '은', '는') + ' ' + P + '이다.'
      : '어떤 ' + josa(S, '은', '는') + ' ' + josa(P, '이', '가') + ' 아니다.';
  }
  // 인용 + 조사: qj("비가 오면 길이 젖는다.", '이', '가') → "'비가 오면 길이 젖는다'가"
  function qj(t, a, b) { var s = t.replace(/\.$/, ''); return "'" + s + "'" + (LANG === 'en' ? '' : josa(s, a, b).slice(s.length)); }
  function catEdges(st, k) {   // 전칭 명제 → 화살표(원래·대우). 특칭은 화살표가 없다.
    if (st.q === 'A') return [{ a: { t: st.s, v: 1 }, b: { t: st.p, v: 1 }, k: k, c: 0 }, { a: { t: st.p, v: 0 }, b: { t: st.s, v: 0 }, k: k, c: 1 }];
    if (st.q === 'E') return [{ a: { t: st.s, v: 1 }, b: { t: st.p, v: 0 }, k: k, c: 0 }, { a: { t: st.p, v: 1 }, b: { t: st.s, v: 0 }, k: k, c: 1 }];
    return [];
  }
  // 해설: 전칭 결론은 화살표 사슬로, 특칭 결론은 "그런 사람이 한 명 있다"에서 출발해 보여 준다.
  function catExplain(prem, ans, T) {
    var EN = LANG === 'en';
    function lt(l) { return (l.v ? '' : '~') + (EN ? CAT_EN[T[l.t]][1] : CAT_KO[T[l.t]]); }
    function an(w) { return (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w; }
    function pt(k) { return qj(catText(prem[k], T), '', ''); }
    function contraNote(e) {
      return te(pt(e.k) + '의 대우는 ' + lt(e.a) + ' → ' + lt(e.b) + '입니다. ', 'The contrapositive of ' + pt(e.k) + ' is ' + lt(e.a) + ' → ' + lt(e.b) + '. ');
    }
    var edges = [], body;
    prem.forEach(function (p, k) { edges = edges.concat(catEdges(p, k)); });
    if (ans.q === 'A' || ans.q === 'E') {
      var gv = ans.q === 'A' ? 1 : 0, path = null;
      edges.forEach(function (e1) {
        if (e1.a.t !== ans.s || !e1.a.v) return;
        edges.forEach(function (e2) { if (!path && e2.k !== e1.k && e2.a.t === e1.b.t && e2.a.v === e1.b.v && e2.b.t === ans.p && e2.b.v === gv) path = [e1, e2]; });
      });
      if (!path) return null;
      body = te('두 전제를 화살표로 이으면 ' + lt(path[0].a) + ' → ' + lt(path[0].b) + ' → ' + lt(path[1].b) + " 순입니다(~는 '아님'). ",
        'Linking the premises gives ' + lt(path[0].a) + ' → ' + lt(path[0].b) + ' → ' + lt(path[1].b) + " (~ means 'not'). ");
      path.forEach(function (e) { if (e.c) body += contraNote(e); });
    } else {
      var pk = (prem[0].q === 'I' || prem[0].q === 'O') ? 0 : 1, P = prem[pk], ded = null;
      var w = [{ t: P.s, v: 1 }, { t: P.p, v: P.q === 'I' ? 1 : 0 }];
      catEdges(prem[1 - pk], 1 - pk).forEach(function (e) { w.forEach(function (x) { if (!ded && e.a.t === x.t && e.a.v === x.v) ded = e; }); });
      if (!ded) return null;
      var K = CAT_KO, S = CAT_EN;
      body = te(pt(pk) + '에서 ' + K[T[P.s]] + '이면서 ' + (P.q === 'I' ? K[T[P.p]] + '인' : josa(K[T[P.p]], '이', '가') + ' 아닌') + ' 사람이 있습니다. ' +
          pt(1 - pk) + (ded.c ? '의 대우(' + lt(ded.a) + ' → ' + lt(ded.b) + ')' : '') + '에 따라 이 사람은 ' +
          (ded.b.v ? K[T[ded.b.t]] + '입니다. ' : josa(K[T[ded.b.t]], '이', '가') + ' 아닙니다. '),
        'From ' + pt(pk) + ', there is ' + an(S[T[P.s]][0]) + ' who is ' + (P.q === 'I' ? '' : 'not ') + an(S[T[P.p]][0]) + '. By ' + pt(1 - pk) +
          (ded.c ? ' (contrapositive: ' + lt(ded.a) + ' → ' + lt(ded.b) + ')' : '') + ', that person is ' + (ded.b.v ? '' : 'not ') + an(S[T[ded.b.t]][0]) + '. ');
    }
    return body + te('따라서 ' + qj(catText(ans, T), '이', '가') + ' 반드시 참입니다. 나머지 보기는 전제가 모두 참이어도 거짓인 경우가 있습니다.',
      'So ' + qj(catText(ans, T)) + ' must be true. Each other option can be false even when the premises are true.');
  }
  // 전제 하나를 뽑는다. easy = '어떤 ~는 ~가 아니다' 꼴은 빼고.
  function catRand(x, y, easy) {
    var q = pick(easy ? ['A', 'A', 'E', 'I'] : ['A', 'A', 'E', 'I', 'O']), f = ri(2);
    return { q: q, s: f ? x : y, p: f ? y : x };
  }
  // 보기 고르기: 정답 1 + 반례가 있는 오답 4, 뜻이 같은 보기 없이.
  function catDistract(pools, ansSig) {
    var used = {}, out = []; used[ansSig] = 1;
    pools.forEach(function (pl) { shuffle(pl).forEach(function (c) { var g = catSig(c); if (out.length < 4 && !used[g]) { used[g] = 1; out.push(c); } }); });
    return out;
  }
  function catMake(d, kind) {
    var easy = d <= 2, prem, ans, dis, miss = 0, concl = null;
    // 정답 꼴(모든·어떤·부정)을 먼저 고르게 뽑는다 — 보기 모양으로 정답이 드러나지 않게
    // 보기 한 묶음(두 항 사이 6문장)에 '모든'·'어떤 ~는 ~가 아니다' 꼴은 두 개씩, 나머지는 하나씩 있으므로 그 비율로.
    // 빈 전제의 '어떤 ~는 ~이다'는 보기 해석이 갈려(오답이 모자라) 정답으로 못 쓴다.
    var want = pick(kind === 'missing' ? ['A', 'A', 'A', 'E', 'O', 'O', 'O'] : ['A', 'A', 'E', 'I', 'O', 'O']);
    for (var t = 0; t < 400; t++) {
      prem = [catRand(0, 1, easy), catRand(1, 2, easy)];
      var valid = catPair(0, 2).filter(function (c) { return catFollows(prem, c, false); });
      if (kind === 'syllog') {
        ans = valid.filter(function (c) { return c.q === want; })[0];
        if (!ans) continue;
        var bad = function (c) { return !catFollows(prem, c, true); };
        // 결론 후보(두 끝 항)에서 먼저, 모자라면 전제의 역(가장 흔한 실수)·가운데 항 문장으로 채운다
        var conv = prem.filter(function (p) { return p.q === 'A'; }).map(function (p) { return { q: 'A', s: p.p, p: p.s }; }).filter(bad);
        dis = catDistract([catPair(0, 2).filter(bad), conv, catPair(0, 1).concat(catPair(1, 2)).filter(bad)], catSig(ans));
        if (dis.length === 4) break;
      } else {                                   // 빈 전제: 전제 하나를 가리고 결론을 보여 준다
        if (!valid.length) continue;
        concl = pick(valid); miss = d >= 5 ? ri(2) : 1;
        var given = prem[1 - miss], pair = miss ? [1, 2] : [0, 1];
        var cands = catPair(pair[0], pair[1]);
        var good = cands.filter(function (c) { return c.q === want && catFollows([given, c], concl, false); });
        if (!good.length) continue;
        ans = pick(good);
        var wrong = cands.filter(function (c) { return !catFollows([given, c], concl, true); });
        dis = catDistract([wrong.filter(function (c) { return c.q !== 'I'; }), wrong], catSig(ans));   // 정답이 될 수 없는 꼴은 꼭 필요할 때만
        if (dis.length === 4) { prem[miss] = ans; break; }
      }
    }
    if (!ans || dis.length < 4) return catMake(d, kind);   // 드물게 못 찾으면 다른 결론 꼴로 다시
    return { prem: prem, ans: ans, dis: dis, miss: miss, concl: concl };
  }

  // 조건 명제: 문자(literal) {v, pos}, 함의 {a, b}. 사람 한 명에 대한 진리표(2^n)로 검사한다.
  function impHolds(im, x) { return (((x >> im.a.v) & 1) !== im.a.pos) || (((x >> im.b.v) & 1) === im.b.pos); }
  function impFollows(prem, c, n) {
    for (var x = 0; x < (1 << n); x++) if (prem.every(function (p) { return impHolds(p, x); }) && !impHolds(c, x)) return false;
    return true;
  }
  function impSig(c, n) { var s = ''; for (var x = 0; x < (1 << n); x++) s += impHolds(c, x) ? 1 : 0; return s; }
  function neg(l) { return { v: l.v, pos: 1 - l.pos }; }
  function contraOf(im) { return { a: neg(im.b), b: neg(im.a) }; }
  var LIKE_KO = [['등산', '캠핑', '낚시', '요리', '독서', '수영', '여행', '사진', '영화', '테니스'], ['사과', '포도', '딸기', '수박', '귤', '복숭아', '바나나', '키위', '자두', '망고']];
  var LIKE_EN = [['hiking', 'camping', 'fishing', 'cooking', 'reading', 'swimming', 'travel', 'photography', 'movies', 'tennis'], ['apples', 'grapes', 'strawberries', 'watermelon', 'oranges', 'peaches', 'bananas', 'kiwis', 'plums', 'mangoes']];
  // 대우 단문: p·q 는 [조건형, 부정 조건형, 평서형, 부정 평서형], r 은 주어지지 않은 결과(평서형).
  var CONTRA_KO = [
    [['비가 오면', '비가 오지 않으면', '비가 온다', '비가 오지 않는다'], ['길이 젖으면', '길이 젖지 않으면', '길이 젖는다', '길이 젖지 않는다'], '차가 막힌다'],
    [['화요일이면', '화요일이 아니면', '화요일이다', '화요일이 아니다'], ['회의가 있으면', '회의가 없으면', '회의가 있다', '회의가 없다'], '점심이 늦어진다'],
    [['기온이 영하이면', '기온이 영하가 아니면', '기온이 영하이다', '기온이 영하가 아니다'], ['물이 얼면', '물이 얼지 않으면', '물이 언다', '물이 얼지 않는다'], '눈이 온다'],
    [['금속이면', '금속이 아니면', '금속이다', '금속이 아니다'], ['전기가 통하면', '전기가 통하지 않으면', '전기가 통한다', '전기가 통하지 않는다'], '무겁다'],
    [['알람이 울리면', '알람이 울리지 않으면', '알람이 울린다', '알람이 울리지 않는다'], ['민수가 일어나면', '민수가 일어나지 않으면', '민수가 일어난다', '민수가 일어나지 않는다'], '민수가 지각한다'],
    [['버스가 늦으면', '버스가 늦지 않으면', '버스가 늦는다', '버스가 늦지 않는다'], ['지영이 지각하면', '지영이 지각하지 않으면', '지영이 지각한다', '지영이 지각하지 않는다'], '지영이 택시를 탄다'],
    [['시험 기간이면', '시험 기간이 아니면', '시험 기간이다', '시험 기간이 아니다'], ['도서관이 붐비면', '도서관이 붐비지 않으면', '도서관이 붐빈다', '도서관이 붐비지 않는다'], '식당이 한산하다'],
    [['할인 중이면', '할인 중이 아니면', '할인 중이다', '할인 중이 아니다'], ['손님이 많으면', '손님이 많지 않으면', '손님이 많다', '손님이 많지 않다'], '재고가 줄어든다'],
    [['운동을 하면', '운동을 하지 않으면', '운동을 한다', '운동을 하지 않는다'], ['잠을 잘 자면', '잠을 잘 자지 않으면', '잠을 잘 잔다', '잠을 잘 자지 않는다'], '아침을 먹는다'],
    [['바람이 강하면', '바람이 강하지 않으면', '바람이 강하다', '바람이 강하지 않다'], ['배가 결항되면', '배가 결항되지 않으면', '배가 결항된다', '배가 결항되지 않는다'], '기차가 늦는다'],
    [['휴일이면', '휴일이 아니면', '휴일이다', '휴일이 아니다'], ['공원이 붐비면', '공원이 붐비지 않으면', '공원이 붐빈다', '공원이 붐비지 않는다'], '주차장이 꽉 찬다'],
    [['불이 켜져 있으면', '불이 켜져 있지 않으면', '불이 켜져 있다', '불이 켜져 있지 않다'], ['누군가 집에 있으면', '아무도 집에 없으면', '누군가 집에 있다', '아무도 집에 없다'], 'TV가 켜져 있다'],
  ];
  // EN: [긍정 절, 부정 절] — 조건절·주절에 그대로 쓴다.
  var CONTRA_EN = [
    [['it rains', 'it does not rain'], ['the road gets wet', 'the road does not get wet'], 'traffic is slow'],
    [['it is Tuesday', 'it is not Tuesday'], ['there is a meeting', 'there is no meeting'], 'lunch is late'],
    [['it is below freezing', 'it is not below freezing'], ['the water freezes', 'the water does not freeze'], 'it snows'],
    [['it is metal', 'it is not metal'], ['it conducts electricity', 'it does not conduct electricity'], 'it is heavy'],
    [['the alarm rings', 'the alarm does not ring'], ['Alex gets up', 'Alex does not get up'], 'Alex is late'],
    [['the bus is late', 'the bus is not late'], ['Beth is late', 'Beth is not late'], 'Beth takes a taxi'],
    [['it is exam week', 'it is not exam week'], ['the library is crowded', 'the library is not crowded'], 'the cafeteria is quiet'],
    [['there is a sale', 'there is no sale'], ['the store is busy', 'the store is not busy'], 'stock runs low'],
    [['I exercise', 'I do not exercise'], ['I sleep well', 'I do not sleep well'], 'I eat breakfast'],
    [['the wind is strong', 'the wind is not strong'], ['the ferry is canceled', 'the ferry is not canceled'], 'the train is late'],
    [['it is a holiday', 'it is not a holiday'], ['the park is crowded', 'the park is not crowded'], 'the parking lot is full'],
    [['the light is on', 'the light is off'], ['someone is home', 'no one is home'], 'the TV is on'],
  ];

  function genVerbal(d) {
    d = clamp(d, 1, 5);
    // 순서배열은 명제가 아니라 몸풀기(d1~2)에만. d4~5 = 실전 명제 3유형(전제→결론·빈 전제·조건 연쇄).
    var kinds = d <= 1 ? ['order', 'contra'] : d === 2 ? ['order', 'contra', 'syllog']
      : d === 3 ? ['contra', 'syllog', 'chain'] : ['syllog', 'missing', 'chain'];
    var kind = pick(kinds), facts = [], ask = '', optList = [], ansVal, whyV = '', audit = null;

    var EN = (LANG === 'en');
    if (kind === 'order') {                    // 순서배열 — 5지선다가 되게 5~6명
      var names = shuffle(EN ? NAMES_EN.slice() : ['민수', '지영', '현우', '수빈', '태호', '은지', '준서', '하늘', '서연', '도윤']);
      var N = d + 4, ord = names.slice(0, N);   // ord[0] = 최상위
      var rel = EN ? pick([
        { st: 'is taller than', big: 'tallest', small: 'shortest', more: 'taller' },
        { st: 'is older than', big: 'oldest', small: 'youngest', more: 'older' },
        { st: 'scored higher than', big: 'highest scorer', small: 'lowest scorer', more: 'higher score' },
        { st: 'runs faster than', big: 'fastest', small: 'slowest', more: 'faster' },
      ]) : pick([
        { st: '키가 크다', big: '키가 가장 큰', small: '키가 가장 작은', more: '키가 큽니다' },
        { st: '나이가 많다', big: '나이가 가장 많은', small: '나이가 가장 적은', more: '나이가 많습니다' },
        { st: '점수가 높다', big: '점수가 가장 높은', small: '점수가 가장 낮은', more: '점수가 높습니다' },
        { st: '달리기가 빠르다', big: '달리기가 가장 빠른', small: '달리기가 가장 느린', more: '달리기가 빠릅니다' },
      ]);
      var stmts = [];
      for (var i = 0; i < N - 1; i++) stmts.push(EN ? (ord[i] + ' ' + rel.st + ' ' + ord[i + 1] + '.') : (josa(ord[i], '은', '는') + ' ' + ord[i + 1] + '보다 ' + rel.st + '.'));
      facts = shuffle(stmts);
      var askMax = ri(2);
      ask = EN ? ('Who is the ' + (askMax ? rel.big : rel.small) + '?') : ('다음 중 ' + (askMax ? rel.big : rel.small) + ' 사람은?');
      ansVal = askMax ? ord[0] : ord[N - 1];
      optList = pick5(ord, ansVal);
      whyV = te('조건을 이어 붙이면 ' + ord.join(' > ') + ' 순입니다(왼쪽일수록 ' + rel.more + '). 따라서 답은 ' + ansVal + '입니다.',
        'Chaining the statements: ' + ord.join(' > ') + ' (further left = ' + rel.more + '). So the answer is ' + ansVal + '.');
      audit = { kind: kind };
    } else if (kind === 'syllog' || kind === 'missing') {   // 전제 2개 → 결론 / 빈 전제 찾기
      var T = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
      var cm = catMake(d, kind), opts = shuffle([cm.ans].concat(cm.dis));
      optList = opts.map(function (c) { return catText(c, T); });
      ansVal = catText(cm.ans, T);
      var L1 = te('전제 1: ', 'Premise 1: '), L2 = te('전제 2: ', 'Premise 2: ');
      if (kind === 'syllog') {
        facts = [L1 + catText(cm.prem[0], T), L2 + catText(cm.prem[1], T), te('결론: ?', 'Conclusion: ?')];
        ask = te('두 전제가 모두 참일 때 반드시 참인 결론은?', 'If both premises are true, which conclusion must be true?');
        whyV = catExplain(cm.prem, cm.ans, T);
      } else {
        facts = [L1 + (cm.miss === 0 ? '?' : catText(cm.prem[0], T)), L2 + (cm.miss === 1 ? '?' : catText(cm.prem[1], T)), te('결론: ', 'Conclusion: ') + catText(cm.concl, T)];
        ask = te('결론이 반드시 참이 되게 하는 전제 ' + (cm.miss + 1) + '로 알맞은 것은?', 'Which statement for Premise ' + (cm.miss + 1) + ' makes the conclusion necessarily true?');
        var ex = catExplain(cm.prem, cm.concl, T);
        whyV = ex && (te('빈칸에 ' + qj(ansVal, '을', '를') + ' 넣어 봅니다. ', 'Put ' + qj(ansVal) + ' in the blank. ') +
          ex.replace(/ 나머지 보기는.*$| Each other option.*$/, '') +
          te(' 다른 보기를 넣으면 전제가 모두 참이어도 결론이 거짓인 경우가 생깁니다.', ' With any other option, the conclusion can be false even when both premises are true.'));
      }
      audit = { kind: kind, prem: cm.prem, concl: cm.concl, miss: cm.miss, opts: opts, ans: cm.ans };
    } else if (kind === 'chain') {           // 조건 명제 연쇄와 대우 (SKCT "A → ~B → C")
      var n = d <= 3 ? 3 : d === 4 ? 4 : 5, pool = ri(2), idx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n);
      var W = idx.map(function (k) { return (EN ? LIKE_EN : LIKE_KO)[pool][k]; });
      var lit = function (l) { return (l.pos ? '' : '~') + W[l.v]; };
      var imText = function (im) {
        return EN ? 'People who ' + (im.a.pos ? 'like ' : 'do not like ') + W[im.a.v] + ' ' + (im.b.pos ? 'like ' : 'do not like ') + W[im.b.v] + '.'
          : josa(W[im.a.v], '을', '를') + (im.a.pos ? ' 좋아하는' : ' 좋아하지 않는') + ' 사람은 ' + josa(W[im.b.v], '을', '를') + (im.b.pos ? ' 좋아한다.' : ' 좋아하지 않는다.');
      };
      var Lc = [], links = [], shown = [], flipped = [];
      for (var li = 0; li < n; li++) Lc.push({ v: li, pos: ri(2) });
      for (li = 0; li < n - 1; li++) {
        var lk = { a: Lc[li], b: Lc[li + 1] }, fl = ri(2);
        links.push(lk); shown.push(fl ? contraOf(lk) : lk); if (fl) flipped.push(shown[li]);
      }
      if (!flipped.length && d >= 4) { var fx = ri(n - 1); shown[fx] = contraOf(links[fx]); flipped.push(shown[fx]); }
      facts = shuffle(shown.map(imText));
      // 정답 = 두 단계 이상 건너뛴 사슬(또는 그 대우). d5 는 세 단계 이상.
      var spans = [];
      for (var si = 0; si < n; si++) for (var sj = si + (d >= 5 ? 3 : 2); sj < n; sj++) spans.push([si, sj]);
      var sp = pick(spans), aim = { a: Lc[sp[0]], b: Lc[sp[1]] }, contraAns = ri(2);
      var ansIm = contraAns ? contraOf(aim) : aim;
      // 오답: 반례가 있는 문장, 같은 뜻 금지. 같은 두 항끼리 묶음 크기를 섞어(3·2 / 3·1·1 / 2·2·1 / 2·1·1·1)
      // 정답이 어느 묶음에 있는지로 드러나지 않게 한다. 정답과 같은 두 항의 오답 = 역·이·반대.
      var parts = shuffle(pick(n === 3 ? [[3, 2], [3, 1, 1], [2, 2, 1]] : [[3, 2], [3, 1, 1], [2, 2, 1], [2, 1, 1, 1]]));
      var slot = ri(5), acc = 0, ag = 0;
      for (var pi = 0; pi < parts.length; pi++) { acc += parts[pi]; if (slot < acc) { ag = pi; break; } }
      var rest = parts.filter(function (x, i) { return i !== ag; });
      var used = {}, dis = [], k = parts[ag] - 1;
      used[impSig(ansIm, n)] = 1;
      var bad = function (im) { return !impFollows(links, im, n); };
      var pairIms = function (x, y) {
        var o = []; [0, 1].forEach(function (pa) { [0, 1].forEach(function (pb) {
          var im = { a: { v: x, pos: pa }, b: { v: y, pos: pb } }; o.push(ri(2) ? im : contraOf(im)); }); });   // 같은 뜻 두 어순 중 하나
        return shuffle(o.filter(bad));
      };
      var take = function (arr, lim) { arr.forEach(function (im) { var g = impSig(im, n); if (lim > 0 && dis.length < 4 && !used[g]) { used[g] = 1; dis.push(im); lim--; } }); };
      take(pairIms(sp[0], sp[1]), k);
      var others = [];
      for (var oi = 0; oi < n; oi++) for (var oj = oi + 1; oj < n; oj++) if (oi !== sp[0] || oj !== sp[1]) others.push([oi, oj]);
      shuffle(others).forEach(function (pr, i) { if (i < rest.length) take(pairIms(pr[0], pr[1]), rest[i]); });
      var opts2 = shuffle([ansIm].concat(dis));
      optList = opts2.map(imText);
      ansVal = imText(ansIm);
      ask = te('위 명제가 모두 참일 때 반드시 참인 것은?', 'If all the statements are true, which must be true?');
      var chainStr = Lc.map(lit).join(' → ');
      whyV = te('각 명제를 화살표로 쓰고, 방향이 맞지 않는 것은 대우로 뒤집어 이으면 ' + chainStr + " 순입니다(~는 '좋아하지 않음'). ",
          'Write each statement as an arrow, flip any that point the wrong way into its contrapositive, and link them: ' + chainStr + " (~ means 'does not like'). ") +
        (flipped.length ? te(flipped.map(function (im) { return qj(imText(im), '', ''); }).join(', ') + '는 대우로 바꿔 이었습니다. ',
          'Flipped to the contrapositive: ' + flipped.map(function (im) { return qj(imText(im)); }).join(', ') + '. ') : '') +
        (contraAns ? te('사슬에서 ' + lit(aim.a) + ' → ' + lit(aim.b) + '이고, 그 대우 ' + lit(ansIm.a) + ' → ' + lit(ansIm.b) + '도 참입니다. ',
          'The chain gives ' + lit(aim.a) + ' → ' + lit(aim.b) + ', so its contrapositive ' + lit(ansIm.a) + ' → ' + lit(ansIm.b) + ' is also true. ') : '') +
        te('따라서 ' + qj(ansVal, '이', '가') + ' 반드시 참입니다. 역·이는 원래 명제가 참이어도 거짓일 수 있습니다.',
          'So ' + qj(ansVal) + ' must be true. A converse or inverse can be false even when the original is true.');
      audit = { kind: kind, n: n, prem: shown, opts: opts2, ans: ansIm };
    } else {                                   // 대우 단문 (d1~3)
      var ti = ri(CONTRA_KO.length), tk = CONTRA_KO[ti], tn = CONTRA_EN[ti];
      var cText = function (im) {
        if (EN) { var f = function (l) { return l.v === 2 ? tn[2] : tn[l.v][l.pos ? 0 : 1]; }; var s = 'If ' + f(im.a) + ', ' + f(im.b) + '.'; return s; }
        return tk[im.a.v][im.a.pos ? 0 : 1] + ' ' + (im.b.v === 2 ? tk[2] : tk[im.b.v][im.b.pos ? 2 : 3]) + '.';
      };
      var ga = { v: 0, pos: d >= 3 ? ri(2) : 1 }, gb = { v: 1, pos: d >= 2 ? ri(2) : 1 }, given = { a: ga, b: gb };
      var cAns = contraOf(given);
      var cDis = [
        ri(2) ? { a: gb, b: ga } : { a: neg(ga), b: neg(gb) },                 // 역 또는 이
        ri(2) ? { a: ga, b: neg(gb) } : { a: gb, b: neg(ga) },                 // 뒤를 뒤집은 것
        ri(2) ? { a: neg(ga), b: gb } : { a: neg(gb), b: ga },                 // 앞을 뒤집은 것
        { a: ri(2) ? ga : gb, b: { v: 2, pos: 1 } },                           // 주어지지 않은 내용
      ];
      var copts = shuffle([cAns].concat(cDis));
      optList = copts.map(cText);
      ansVal = cText(cAns);
      var gText = cText(given);
      facts = [te(qj(gText, '이', '가') + ' 참이라고 합니다.', 'Suppose ' + qj(gText) + ' is true.')];
      ask = te('다음 중 반드시 참인 것은?', 'Which of the following must be true?');
      whyV = te('명제가 참이면 그 대우(앞뒤를 바꾸고 둘 다 부정한 것)도 반드시 참입니다. ' + qj(gText, '의', '의') + ' 대우는 ' + qj(ansVal, '', '') + '입니다. 역·이는 참이라는 보장이 없고, 주어지지 않은 내용도 알 수 없습니다.',
        'If a statement is true, its contrapositive (swap both parts and negate them) is also true. The contrapositive of ' + qj(gText) + ' is ' + qj(ansVal) + '. A converse or inverse is not guaranteed, and nothing follows about things not mentioned.');
      audit = { kind: kind, n: 3, prem: [given], opts: copts, ans: cAns };
    }

    var answer = optList.indexOf(ansVal);
    var stemHTML = '<div class="verbal-q"><div class="vq-facts">' +
      facts.map(function (f) { return '<div>' + f + '</div>'; }).join('') +
      '</div><div class="vq-ask">' + ask + '</div></div>';
    return { type: 'verbal', difficulty: d, stemHTML: stemHTML, options: optList, answer: answer, tag: kind,
      explain: whyV || (te('정답: ', 'Answer: ') + ansVal) };
  }

  // ─────────────────────────────────────────────────────────────
  //  타입 6: 공간지각 (회전·대칭) — 비대칭 폴리오미노+마커.
  //  5방위(0·90·180·270·거울)가 모두 distinct하도록 보장 → 모호성 0.
  // ─────────────────────────────────────────────────────────────
  // 블록 개수(쌓기나무) — 2×2 바닥에 높이별 정육면체. 정답=총 개수. 공간지각에 흡수.
  function genBlocks(d) {
    d = clamp(d, 1, 5);
    var maxH = d <= 2 ? 2 : d, H = [[0, 0], [0, 0]], total, occ;   // 최대 높이 2·2·3·4·5 (★옛 2,2,3,3,4 는 d3=d4 로 한 칸이 죽었다)
    var S = 20, hS = 10, CH = 20, cx = 75, cy = 90;
    // 같은 H 는 같은 그림을 준다 — 그래서 "다른 H 가 같은 그림을 주는가" 로 모호성을 직접 잰다.
    function draw(HH) {
      var cubes = [];
      for (var r2 = 0; r2 < 2; r2++) for (var c2 = 0; c2 < 2; c2++) for (var z = 0; z < HH[r2][c2]; z++) cubes.push({ c: c2, r: r2, z: z });
      cubes.sort(function (a, b) { return (a.c + a.r) - (b.c + b.r) || a.z - b.z; });
      return cubes.map(function (q) {
        var x = cx + (q.c - q.r) * S, y = cy + (q.c + q.r) * hS - q.z * CH;
        var top = x + ',' + (y - hS) + ' ' + (x + S) + ',' + y + ' ' + x + ',' + (y + hS) + ' ' + (x - S) + ',' + y;
        var lf = (x - S) + ',' + y + ' ' + x + ',' + (y + hS) + ' ' + x + ',' + (y + hS + CH) + ' ' + (x - S) + ',' + (y + CH);
        var rt = x + ',' + (y + hS) + ' ' + (x + S) + ',' + y + ' ' + (x + S) + ',' + (y + CH) + ' ' + x + ',' + (y + hS + CH);
        return '<polygon points="' + lf + '" fill="#c2c9ee" stroke="#5a6080" stroke-width="1"/>' +
          '<polygon points="' + rt + '" fill="#9aa0bd" stroke="#5a6080" stroke-width="1"/>' +
          '<polygon points="' + top + '" fill="#eef0ff" stroke="#5a6080" stroke-width="1"/>';
      }).join('');
    }
    // ★뒤칸이 앞칸보다 낮으면 앞칸 큐브가 뒤칸을 정확히 덮어 그림이 완전히 같아진다
    //   (x 좌표가 같고 y 가 정확히 한 층 차이나는 투영). 그때 뒤칸 높이는 그림만으로 못 정한다.
    //   d2~d5 의 28~44%가 이 상태였고, 대안 총개수가 보기에 늘 들어 있어 정답이 둘인 문항이었다
    //   — 해설의 "안 보이는 뒤 칸도 빠뜨리지 마세요" 는 볼 수 없는 것을 세라는 말이 된다.
    // ★마크업을 비교하면 안 된다 — 큐브 목록이 다르면 문자열은 달라지지만 그림은 같을 수 있다.
    // ★"같은 자리에 겹치는 큐브" 만 봐서도 안 된다 — 양옆 기둥이 2층 이상이면 뒤 칸 큐브는 자리가 달라도
    //   두 기둥 앞면에 통째로 가려진다(d2~d5 의 24%가 뒤 칸 0층·1층이 같은 그림이었다).
    //   면은 모두 등각 격자의 삼각형 두 개로 정확히 나뉘므로, 그리는 순서대로 삼각형마다 "맨 위 면" 을
    //   덮어쓰면 화면에 보이는 그림이 그대로 나온다. 그 그림으로 비교한다.
    function seen(HH) {
      var cubes = [], px = {};
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) for (var z = 0; z < HH[r][c]; z++) cubes.push({ c: c, r: r, z: z });
      cubes.sort(function (a, b) { return (a.c + a.r) - (b.c + b.r) || a.z - b.z; });
      cubes.forEach(function (q) {   // 좌표는 ×3 한 정수(삼각형 무게중심이 S/3 단위라서)
        var x = 3 * ((q.c - q.r) * S), y = 3 * ((q.c + q.r) * hS - q.z * CH);
        px[(x - S) + ',' + y] = 't'; px[(x + S) + ',' + y] = 't';                                  // 윗면
        px[(x - 2 * S) + ',' + (y + hS + CH)] = 'l'; px[(x - S) + ',' + (y + 2 * hS + 2 * CH)] = 'l'; // 왼쪽 앞면
        px[(x + 2 * S) + ',' + (y + hS + CH)] = 'r'; px[(x + S) + ',' + (y + 2 * hS + 2 * CH)] = 'r'; // 오른쪽 앞면
      });
      return Object.keys(px).sort().map(function (k) { return k + px[k]; }).join(' ');
    }
    function ambiguous(HH) {
      var base = seen(HH);
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) {
        var keep = HH[r][c];
        for (var h = 0; h <= maxH; h++) {
          if (h === keep) continue;
          HH[r][c] = h;
          var same = seen(HH) === base;
          HH[r][c] = keep;
          if (same) return true;
        }
      }
      return false;
    }
    // 그림에 한 면이라도 보이는 큐브 수 — seen() 과 같은 삼각형 덮어쓰기로, 삼각형마다 마지막에 칠한 큐브를 센다.
    function visibleCount(HH) {
      var cubes = [], px = {}, own = {};
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) for (var z = 0; z < HH[r][c]; z++) cubes.push({ c: c, r: r, z: z });
      cubes.sort(function (a, b) { return (a.c + a.r) - (b.c + b.r) || a.z - b.z; });
      cubes.forEach(function (q, id) {
        var x = 3 * ((q.c - q.r) * S), y = 3 * ((q.c + q.r) * hS - q.z * CH);
        [[x - S, y], [x + S, y], [x - 2 * S, y + hS + CH], [x - S, y + 2 * hS + 2 * CH], [x + 2 * S, y + hS + CH], [x + S, y + 2 * hS + 2 * CH]]
          .forEach(function (p) { px[p.join(',')] = id; });
      });
      Object.keys(px).forEach(function (k) { own[px[k]] = 1; });
      return Object.keys(own).length;
    }
    // ★d4·d5 는 실전 체감: 총 8~12개(d5 11~16개)에 그림에서 안 보이는 블록이 2개 이상.
    //   오답에 "보이는 것만 센 개수" 를 넣어 가려진 블록을 빠뜨리는 실수를 가려낸다.
    var lo = d === 4 ? 8 : d >= 5 ? 11 : 3, hi = d === 4 ? 12 : d >= 5 ? 16 : 99, needHidden = d >= 4 ? 2 : 0, vis = 0;
    var guard = 0;
    do {
      total = 0; occ = 0;
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) { var h = ri(maxH + 1); H[r][c] = h; total += h; if (h) occ++; }
      vis = (total >= lo && total <= hi) ? visibleCount(H) : 0;
    } while ((total < lo || total > hi || occ < 3 || total - vis < needHidden || ambiguous(H)) && guard++ < 4000);
    var g = draw(H);
    var stemHTML = '<div class="sp-q"><div class="sp-fig"><svg class="cellsvg" viewBox="0 0 150 150">' + g + '</svg></div>' +
      te('<div class="sp-ask">쌓인 블록(정육면체)은 모두 몇 개?</div></div>', '<div class="sp-ask">How many cubes are stacked in total?</div></div>');
    var opts;
    if (needHidden) {   // 보이는 개수(늘 정답보다 작다) + 정답 아래 nb개 + 위 3−nb개.
      // ★예전엔 ±1~2 에서 셋을 골라 정답이 크기 순 가운데에 89%(d4) 몰렸다 → "가운데 찍기" 가 통했다. nb 를 무작위로 정해 순위를 고르게 한다.
      var below = shuffle([total - 1, total - 2, total - 3, total - 4].filter(function (x) { return x !== vis && x >= 1; }));
      var nb = Math.min(ri(4), below.length);
      opts = [vis].concat(below.slice(0, nb), [total + 1, total + 2, total + 3].slice(0, 3 - nb));
    } else opts = numOptions(total, { min: 1 });
    var all = shuffle(opts.concat([total])), answer = all.indexOf(total);
    var optHTML = all.map(function (x) { return '<span class="opt-num">' + x + '</span>'; });
    return { type: 'spatial', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: 'blocks',
      explain: te('칸별 높이를 모두 더하면 ', 'Adding the height of each column gives ') + total + te('개입니다.', ' cubes.') +
        (total > vis ? te('\n그림에 보이는 블록은 ' + vis + '개입니다. 앞 기둥에 가려 안 보여도 위 블록을 받치는 블록이 ' + (total - vis) + '개 더 있습니다.',
          '\n' + vis + ' cubes are visible. ' + (total - vis) + ' more are hidden behind the front columns but hold up the cubes above.') : '') };
  }

  function genSpatial(d) {
    d = clamp(d, 1, 5);
    if (d >= 2 && ri(3) === 0) return genBlocks(d);   // 1/3 확률로 블록 개수
    var SHAPES = [
      [[0, 0], [1, 0], [2, 0], [2, 1]],            // L
      [[0, 0], [0, 1], [1, 1], [2, 1]],            // J
      [[0, 1], [1, 1], [1, 0], [2, 0]],            // S
      [[0, 0], [1, 0], [1, 1], [2, 1]],            // Z
      // ★옛 펜토미노 셋(큰 L·계단·ㄴ)은 모두 대각선 대칭이라 거울상이 곧 회전이었다 → "뒤집힌 보기는 어떻게 돌려도
      //   겹치지 않는다" 는 해설이 틀렸고 d4·d5 회전·반전의 29%가 그랬다. 거울상≠회전(키랄)인 펜토미노만 쓴다.
      [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],    // P
      [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],    // F
      [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]],    // N
      [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],    // 긴 L
      [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]],    // Y
    ];
    function nrm(cs) {
      var mx = Math.min.apply(null, cs.map(function (c) { return c[0]; })), my = Math.min.apply(null, cs.map(function (c) { return c[1]; }));
      return cs.map(function (c) { return [c[0] - mx, c[1] - my]; });
    }
    // ★화면 좌표는 y 가 아래로 자란다. 옛 식 (x,y)→(y,−x) 는 화면에서 반시계였다 — "시계 방향 90°·270°" 문항의
    //   정답 키가 반대 방향 그림이었다(회전·반전 문항 51%). 화면 시계 90° = (x,y)→(−y,x).
    function rot(cs) { return nrm(cs.map(function (c) { return [-c[1], c[0]]; })); }   // 시계 90°
    function mir(cs) { return nrm(cs.map(function (c) { return [-c[0], c[1]]; })); }   // 좌우 반전
    function fkey(cs, mi) { return cs.map(function (c) { return c.join(','); }).sort().join(';') + '|' + cs[mi].join(','); }
    function svg(cs, mi) {
      var w = Math.max.apply(null, cs.map(function (c) { return c[0]; })) + 1;
      var h = Math.max.apply(null, cs.map(function (c) { return c[1]; })) + 1;
      var side = Math.max(w, h), S = 22, ox = (side - w) / 2, oy = (side - h) / 2, V = side * S, r = '';
      cs.forEach(function (c, i) {
        var x = (c[0] + ox) * S, y = (c[1] + oy) * S, mk = (i === mi);
        r += '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (S - 4) + '" height="' + (S - 4) + '" rx="3" fill="' + (mk ? '#5b6cff' : '#fff') + '" stroke="' + (mk ? '#5b6cff' : '#2a3057') + '" stroke-width="2"/>';
      });
      return '<svg class="cellsvg" viewBox="0 0 ' + V + ' ' + V + '">' + r + '</svg>';
    }

    // 도형 크기 = d로 난도↑ (저d 4칸 테트로미노, 고d 5칸 펜토미노 = 회전 추적 어려움)
    var shapePool = d <= 2 ? SHAPES.slice(0, 4) : d === 3 ? SHAPES : SHAPES.slice(4);
    var oris, mi, tries = 0;
    do {
      var sh = pick(shapePool).map(function (c) { return c.slice(); });
      mi = ri(sh.length);
      var ir = ri(4); for (var k = 0; k < ir; k++) sh = rot(sh);
      if (ri(2)) sh = mir(sh);
      // 0·90·180·270·좌우 거울·상하 거울. ★옛 보기는 0° 를 넣어 문제 도형 그대로가 늘 보기에 있었다(100%).
      //   이제 보기는 [1..5] — 회전 셋과 거울 둘(상하 거울 = 좌우 거울을 180° 돌린 것). 원본은 보기에 없다.
      oris = [sh, rot(sh), rot(rot(sh)), rot(rot(rot(sh))), mir(sh), mir(rot(rot(sh)))];
      tries++;
    } while (tries < 25 && (function () { var s = {}; for (var j = 0; j < 6; j++) s[fkey(oris[j], mi)] = 1; return Object.keys(s).length !== 6; })());

    var kind = d <= 2 ? 'rotate' : d >= 5 ? pick(['mirror', 'rotate', 'mirror']) : pick(['rotate', 'mirror', 'rotate']);
    var deg = pick([90, 180, 270]), correctOri, ask;
    if (kind === 'mirror') { correctOri = 4; ask = te('위 도형을 좌우로 뒤집으면(거울상)?', 'Mirror the figure left–right — which one?'); }
    else { correctOri = deg / 90; ask = te('위 도형을 시계 방향으로 ' + deg + '° 돌리면?', 'Rotate the figure ' + deg + '° clockwise — which one?'); }

    var order = shuffle([1, 2, 3, 4, 5]);
    var optHTML = order.map(function (i) { return svg(oris[i], mi); });
    var answer = order.indexOf(correctOri);
    var stemHTML = '<div class="sp-q"><div class="sp-fig">' + svg(oris[0], mi) + '</div><div class="sp-ask">' + ask + '</div></div>';
    // ★해설이 "파란 칸으로 추적하면 된다" 는 일반론뿐이었다(회전 문항 전부) → 파란 칸이 어디서 어디로 가는지 짚는다
    function where(cs) {
      var mx = Math.max.apply(null, cs.map(function (c) { return c[0]; })), my = Math.max.apply(null, cs.map(function (c) { return c[1]; }));
      var x = cs[mi][0], y = cs[mi][1];
      var h = x === 0 ? te('왼쪽', 'left') : x === mx ? te('오른쪽', 'right') : te('가운데', 'middle');
      var v = y === 0 ? te('위', 'top') : y === my ? te('아래', 'bottom') : te('가운데', 'middle');
      return h === v ? h : (LANG === 'en' ? v + '-' + h : h + ' ' + v);
    }
    var how = kind === 'mirror' ? te('좌우 반전은 왼쪽과 오른쪽만 바뀌고 위아래는 그대로입니다.', 'A left–right mirror swaps left and right; top and bottom stay.')
      : deg === 90 ? te('시계 방향 90°는 위쪽이 오른쪽으로 갑니다.', '90° clockwise sends the top to the right.')
      : deg === 180 ? te('180°는 위↔아래, 왼쪽↔오른쪽이 모두 바뀝니다.', '180° swaps top↔bottom and left↔right.')
      : te('시계 방향 270°는 반시계 90°와 같아 위쪽이 왼쪽으로 갑니다.', '270° clockwise equals 90° counter-clockwise: the top goes left.');
    var trap = kind === 'mirror' ? te('돌리기만 한 보기는 어떻게 돌려도 거울상과 겹치지 않습니다. 위아래로 뒤집은 보기는 좌우 거울상을 180° 돌린 모양이라 파란 칸 자리가 다릅니다.', 'A merely rotated option never matches the mirror image. The top–bottom flip is the mirror image turned 180°, so the blue cell sits elsewhere.')
      : te('뒤집힌 보기(거울상)는 어떻게 돌려도 원래 도형과 겹치지 않습니다.', 'The flipped option (mirror image) never matches however you rotate it.');
    return { type: 'spatial', difficulty: d, stemHTML: stemHTML, options: optHTML, answer: answer, tag: kind,
      explain: how + '\n' + te('파란 칸: ', 'Blue cell: ') + where(oris[0]) + ' → ' + where(oris[correctOri]) + '\n' + trap };
  }

  // ─────────────────────────────────────────────
  //  타입 7: 조건추리 (좌석·원탁·매칭·참거짓 진술)
  //  가능한 배치를 전부 나열해 두고(완전탐색) 조건을 고른다 → 해의 개수를 직접 세므로 모호성 0.
  //  d1~3: 해가 하나로 정해지고 한 자리를 묻는다. d4~5 는 대부분 해가 2~4개 남은 상태에서
  //  "항상 참 / 항상 거짓 / 참일 수 있는 것"을 묻는다(보기 5개를 모든 경우에 대어 정답 유일 확인).
  //  "사이"는 두 가지를 문구로 구분한다: "사이에 앉아 있다(다른 사람이 더 있을 수 있다)" / "사이에는 X 한 명만".
  // ─────────────────────────────────────────────
  function permsOf(n) {
    var res = [], a = []; for (var i = 0; i < n; i++) a.push(i);
    (function rec(k) {
      if (k === n) { res.push(a.slice()); return; }
      for (var i = k; i < n; i++) { var t = a[k]; a[k] = a[i]; a[i] = t; rec(k + 1); t = a[k]; a[k] = a[i]; a[i] = t; }
    })(0);
    return res;
  }
  function iota(n) { var r = []; for (var i = 0; i < n; i++) r.push(i); return r; }
  var AN_CIRC = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
  var AN_NAMES_KO = ['민수', '지영', '현우', '수빈', '태호', '은지', '준서', '하늘', '서연', '도윤'];
  function anCaseL(i) { return (LANG === 'en' ? ['(A)', '(B)', '(C)', '(D)'] : ['(가)', '(나)', '(다)', '(라)'])[i]; }
  function anQ(s) { return LANG === 'en' ? ('“' + s.replace(/\.$/, '') + '”') : ('「' + s.replace(/\.$/, '') + '」'); }
  function anRefs(nos) { return nos.slice().sort(function (a, b) { return a - b; }).map(function (n) { return AN_CIRC[n]; }).join('·'); }
  function anBits(ALL, fn) { var b = new Uint8Array(ALL.length); for (var i = 0; i < ALL.length; i++) b[i] = fn(ALL[i]) ? 1 : 0; return b; }
  function anSols(W, cons) {
    var r = [];
    for (var i = 0; i < W.ALL.length; i++) { var ok = true; for (var j = 0; j < cons.length; j++) if (!cons[j].bits[i]) { ok = false; break; } if (ok) r.push(i); }
    return r;
  }
  function anImplied1(cons, s) { return cons.some(function (c) { for (var i = 0; i < c.bits.length; i++) if (c.bits[i] && !s.bits[i]) return false; return true; }); }
  function anContra1(cons, s) { return cons.some(function (c) { for (var i = 0; i < c.bits.length; i++) if (c.bits[i] && s.bits[i]) return false; return true; }); }

  // 조건 고르기: 무작위 순서로 넣되 해를 줄이는 것만 받고, 해가 [lo,hi] 에 들면 멈춘 뒤 군더더기를 덜어낸다.
  function anPickCons(W, lo, hi, minC, maxC) {
    var sp = shuffle(W.pool), cur = [], s = W.ALL.length, K = W.tour || 1;   // K개 중 가장 많이 좁히는 것(조건이 약한 소재용)
    while (sp.length && s > hi) {
      var bestI = -1, bestT = 0, seen = 0;
      for (var i = 0; i < sp.length && seen < K; i++) {
        var t = sp[i].key && cur.some(function (c) { return c.key === sp[i].key; }) ? s : anSols(W, cur.concat([sp[i]])).length;   // 같은 사람·같은 속성 부정 조건은 하나만
        if (t < lo || t === s) { sp.splice(i, 1); i--; continue; }
        seen++; if (bestI < 0 || t < bestT) { bestI = i; bestT = t; }
      }
      if (bestI < 0) break;
      cur.push(sp[bestI]); s = bestT; sp.splice(bestI, 1);
    }
    if (s < lo || s > hi) return null;
    var target = anSols(W, cur).join(',');
    for (var j = cur.length - 1; j >= 0; j--) {
      var tt = cur.slice(0, j).concat(cur.slice(j + 1));
      if (anSols(W, tt).join(',') === target) cur = tt;
    }
    if (cur.length < minC || cur.length > maxC) return null;
    if (cur.filter(function (c) { return c.abs; }).length > W.maxAbs) return null;
    return shuffle(cur);
  }

  // 사람이 푸는 순서로 해설: 가장 많이 좁히는 조건부터 → 새로 확정되는 사실 → 경우가 4가지 이하면 나눠 적고 → 남은 조건으로 탈락.
  function anNarrate(W, cons, unique) {
    var EN = LANG === 'en', left = cons.slice(), cur = iota(W.ALL.length), lines = [], pend = [], sp = null;
    function live(g, idx) { return g.facts.filter(function (f) { return idx.some(function (i) { return f.bits[i]; }); }); }
    function minLive(idx) { var m = Infinity; W.groups.forEach(function (g) { var n = live(g, idx).length; if (n >= 2 && n < m) m = n; }); return m; }
    function holds(f, idx) { return idx.every(function (i) { return f.bits[i]; }); }
    function refs(nos) { return (EN ? (nos.length > 1 ? 'clues ' : 'clue ') : '조건 ') + anRefs(nos); }
    function cut(idx, c) { return idx.filter(function (i) { return c.bits[i]; }); }
    function bestSplit() {
      if (!left.length || cur.length < 2) return null;
      var best = null;
      W.groups.forEach(function (g) {
        var lv = live(g, cur); if (lv.length < 2 || lv.length > 3) return;
        var kills = lv.filter(function (f) { var b = cur.filter(function (i) { return f.bits[i]; }); return left.some(function (c) { return !cut(b, c).length; }); }).length;
        var sc = lv.length * 10 - kills;
        if (!best || sc < best.sc) best = { g: g, lv: lv, sc: sc };
      });
      return best;
    }
    // 1) 가두기: 경우를 둘·셋으로 나눌 수 있을 때까지 조건을 하나씩 (확정되는 사실은 말해 준다)
    while (left.length && cur.length > 1 && !(sp = bestSplit())) {
      var best = null, bs = null, bm = 0;
      left.forEach(function (c) {
        var s = cut(cur, c), m = minLive(s);
        if (!best || m < bm || (m === bm && (s.length < bs.length || (s.length === bs.length && c.abs && !best.abs)))) { best = c; bs = s; bm = m; }
      });
      left.splice(left.indexOf(best), 1); pend.push(best.no);
      var onlyBest = cut(iota(W.ALL.length), best);
      var fresh = W.facts.filter(function (f) { return holds(f, bs) && !holds(f, cur) && !holds(f, onlyBest); });
      cur = bs;
      if (fresh.length && cur.length > 1) { lines.push((EN ? 'By ' + refs(pend) + ': ' : refs(pend) + '에 따라 ') + W.factLine(fresh.slice(0, 3))); pend = []; }
    }
    var cases = [];
    if (W.descHead && cur.length > 1) lines.push(W.descHead);
    function caseLine(i) { var lab = anCaseL(cases.length); cases.push({ i: i, lab: lab }); return lab + ' ' + W.desc(W.ALL[i]); }
    if (!sp) {   // 나눌 필요 없이 정해지거나(유일해) 이미 몇 가지만 남음
      if (cur.length === 1) { lines.push(EN ? ('With ' + refs(pend) + ', the arrangement is fixed: ' + W.desc(W.ALL[cur[0]]) + '.') : (refs(pend) + '까지 적용하면 배치가 하나로 정해집니다: ' + W.desc(W.ALL[cur[0]]) + '.')); cases.push({ i: cur[0], lab: '' }); }
      else { lines.push(EN ? ('With ' + refs(pend) + ', ' + cur.length + ' cases remain:') : (refs(pend) + '까지 적용하면 가능한 경우는 다음 ' + cur.length + '가지입니다.')); cur.forEach(function (i) { lines.push(caseLine(i)); }); }
      return { lines: lines, cases: cases };
    }
    // 2) 경우 나누기: 각 경우에 남은 조건을 대어 탈락시키거나 배치를 확정
    var hd = sp.g.head(sp.lv);
    if (EN && pend.length) hd = hd.replace(/^(Clockwise|Across)/, function (w) { return w.toLowerCase(); });
    lines.push((pend.length ? (EN ? 'By ' + refs(pend) + ', ' : refs(pend) + '에 따라 ') : '') + hd + (EN ? ' Split into ' + sp.lv.length + ' cases.' : ' ' + (sp.lv.length === 2 ? '두' : '세') + ' 경우로 나눠 봅니다.'));
    sp.lv.forEach(function (f) {
      var b = cur.filter(function (i) { return f.bits[i]; }), res = b, used = [];
      left.forEach(function (c) { var r = cut(res, c); if (r.length < res.length) used.push(c.no); res = r; });
      var ifs = EN ? ('· If ' + f.short + ', ') : ('· ' + josa(f.short, '이면', '면') + ' ');
      if (!res.length) {
        var k1 = left.filter(function (c) { return !cut(b, c).length; })[0];
        if (k1) lines.push(ifs + (EN ? ('it breaks ' + refs([k1.no]) + '.') : (refs([k1.no]) + '에 어긋납니다.')));
        else lines.push(ifs + (EN ? (refs(used) + ' cannot all hold.') : (refs(used) + '까지 대면 남는 배치가 없습니다.')));
      } else if (unique && res.length === 1) {
        lines.push(ifs + (EN ? ('by ' + refs(used) + ' the arrangement is ' + W.desc(W.ALL[res[0]]) + '.') : (refs(used) + '에 따라 ' + W.desc(W.ALL[res[0]]) + '입니다.')));
        cases.push({ i: res[0], lab: '' });
      } else {
        lines.push(ifs + (used.length ? (EN ? ('by ' + refs(used) + ' ') : (refs(used) + '에 따라 ')) : '') + (EN ? (res.length === 1 ? 'one arrangement is possible:' : res.length + ' arrangements are possible:') : ('가능한 배치는 ' + res.length + '가지입니다.')));
        res.forEach(function (i) { lines.push('  ' + caseLine(i)); });
      }
    });
    return { lines: lines, cases: cases };
  }

  // 다중해 모드 보기: 항상 참(always) / 항상 거짓(never) / 참일 수 있는 것(possible)
  function anMultiOpts(W, cons, sols, mode) {
    var condTxt = {}; cons.forEach(function (c) { condTxt[c.text] = 1; });
    var T = [], F = [], M = [], seenT = {};
    W.stmts().forEach(function (s) {
      if (condTxt[s.text] || seenT[s.text]) return; seenT[s.text] = 1;
      if (!s.bits) s.bits = anBits(W.ALL, s.fn);
      var t = 0; sols.forEach(function (i) { if (s.bits[i]) t++; });
      s.tv = sols.map(function (i) { return !!s.bits[i]; });
      s.c1 = anContra1(cons, s); s.i1 = anImplied1(cons, s);
      (t === sols.length ? T : t === 0 ? F : M).push(s);
    });
    T = shuffle(T); F = shuffle(F); M = shuffle(M);
    function hard(arr, key) { return arr.filter(function (s) { return !s[key]; }).concat(arr.filter(function (s) { return s[key]; })); }
    var ans, ds;
    if (mode === 'always') { ans = T.filter(function (s) { return !s.i1; })[0]; ds = M.slice(0, 3).concat(hard(F, 'c1')).concat(M.slice(3)); }
    else if (mode === 'never') { ans = F.filter(function (s) { return !s.c1; })[0]; ds = M.slice(0, 3).concat(hard(T, 'i1')).concat(M.slice(3)); }
    else { ans = M[0]; ds = hard(F, 'c1'); }
    if (!ans || ds.length < 4) return null;
    return { ans: ans, ds: ds.slice(0, 4) };
  }

  // ── 세계 1: 일렬 좌석 ──
  function anSeatWorld(d, N, names) {
    var EN = LANG === 'en', ALL = permsOf(N).map(function (o) { var P = []; o.forEach(function (e, p) { P[e] = p; }); return P; });   // P[사람]=자리
    var W = { ALL: ALL, N: N, names: names, maxAbs: d <= 1 ? 3 : d <= 2 ? 2 : 1 };
    W.desc = function (P) { var o = []; P.forEach(function (p, e) { o[p] = names[e]; }); return o.join(' - '); };
    W.intro = EN ? ('<b>' + N + '</b> people sit in a row, seats 1 to ' + N + ' (seat 1 is far left).') : ('<b>' + N + '명</b>이 한 줄로 놓인 1번~' + N + '번 자리에 앉아 있다. (1번이 맨 왼쪽)');
    W.facts = [];
    for (var e = 0; e < N; e++) for (var p = 0; p < N; p++) (function (e, p) { W.facts.push({ e: e, p: p, fn: function (P) { return P[e] === p; } }); })(e, p);
    W.facts.forEach(function (f) { f.bits = anBits(ALL, f.fn); f.short = EN ? (names[f.e] + ' is in seat ' + (f.p + 1)) : (josa(names[f.e], '이', '가') + ' ' + (f.p + 1) + '번'); });
    W.groups = iota(N).map(function (e) {
      return { facts: W.facts.filter(function (f) { return f.e === e; }),
        head: function (lv) { var ps = lv.map(function (f) { return f.p + 1; }); return EN ? (names[e] + ' is in seat ' + ps.join(' or ') + '.') : (names[e] + '의 자리는 ' + ps.map(function (p) { return p + '번'; }).join(' 또는 ') + '입니다.'); } };
    });
    W.factLine = function (fs) {
      return EN ? fs.map(function (f) { return names[f.e] + ' is in seat ' + (f.p + 1); }).join(', ') + '.'
        : fs.map(function (f) { return josa(names[f.e], '은', '는') + ' ' + (f.p + 1) + '번'; }).join(', ') + '입니다.';
    };
    W.build = function (truth) {
      var P = truth, pool = [];
      function add(text, fn, meta) { if (fn(P)) pool.push(Object.assign({ text: text, fn: fn }, meta || {})); }
      for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) if (a !== b) (function (a, b) {
        add(EN ? (names[a] + ' sits to the left of ' + names[b] + '.') : (josa(names[a], '은', '는') + ' ' + names[b] + '보다 왼쪽에 앉아 있다.'), function (P) { return P[a] < P[b]; });
        if (d >= 3) add(EN ? (names[b] + ' sits immediately to the right of ' + names[a] + '.') : (names[a] + '의 바로 오른쪽에 ' + josa(names[b], '이', '가') + ' 앉아 있다.'), function (P) { return P[a] + 1 === P[b]; });
      })(a, b);
      for (var a2 = 0; a2 < N; a2++) for (var b2 = a2 + 1; b2 < N; b2++) (function (a, b) {
        if (d >= 2 && d <= 4) add(EN ? (names[a] + ' and ' + names[b] + ' sit next to each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 바로 옆에 앉아 있다.'), function (P) { return Math.abs(P[a] - P[b]) === 1; });
        if (d >= 4) add(EN ? (names[a] + ' and ' + names[b] + ' do not sit next to each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 이웃하지 않는다.'), function (P) { return Math.abs(P[a] - P[b]) !== 1; });
      })(a2, b2);
      shuffle(iota(N)).slice(0, W.maxAbs).forEach(function (e) {
        add(EN ? (names[e] + ' is in seat ' + (P[e] + 1) + '.') : (josa(names[e], '은', '는') + ' ' + (P[e] + 1) + '번 자리에 앉아 있다.'), function (Q) { return Q[e] === P[e]; }, { abs: true, absE: e });
      });
      if (d >= 2) for (var e2 = 0; e2 < N; e2++) (function (e) {
        add(EN ? (names[e] + ' sits at one of the two ends.') : (josa(names[e], '은', '는') + ' 맨 끝 자리(1번 또는 ' + N + '번)에 앉아 있다.'), function (Q) { return Q[e] === 0 || Q[e] === N - 1; });
      })(e2);
      // 사이: 어딘가 사이(느슨) / 바로 사이(한 명만) — 문구로 구분
      if (d >= 3) for (var x = 0; x < N; x++) for (var z = x + 1; z < N; z++) for (var y = 0; y < N; y++) if (y !== x && y !== z) (function (x, y, z) {
        var strict = function (Q) { return Math.abs(Q[x] - Q[z]) === 2 && Q[y] === (Q[x] + Q[z]) / 2; };
        add(EN ? (names[y] + ' sits somewhere between ' + names[x] + ' and ' + names[z] + ' (others may sit between them too).') : (josa(names[y], '은', '는') + ' ' + josa(names[x], '과', '와') + ' ' + names[z] + ' 사이에 앉아 있다(그 사이에 다른 사람이 더 있을 수 있다).'),
          function (Q) { return (Q[x] < Q[y] && Q[y] < Q[z]) || (Q[z] < Q[y] && Q[y] < Q[x]); }, { strictFn: strict });
        add(EN ? ('Only ' + names[y] + ' sits between ' + names[x] + ' and ' + names[z] + '.') : (josa(names[x], '과', '와') + ' ' + names[z] + ' 사이에는 ' + names[y] + ' 한 명만 앉아 있다.'), strict);
      })(x, y, z);
      pool.forEach(function (c) { c.bits = anBits(ALL, c.fn); });
      W.pool = pool;
    };
    W.stmts = function () {
      var S = [];
      for (var a = 0; a < N; a++) {
        for (var p = 0; p < N; p++) (function (a, p) { S.push({ text: EN ? (names[a] + ' is in seat ' + (p + 1) + '.') : (josa(names[a], '은', '는') + ' ' + (p + 1) + '번 자리에 앉아 있다.'), fn: function (P) { return P[a] === p; } }); })(a, p);
        for (var b = 0; b < N; b++) if (a !== b) (function (a, b) { S.push({ text: EN ? (names[a] + ' sits to the left of ' + names[b] + '.') : (josa(names[a], '은', '는') + ' ' + names[b] + '보다 왼쪽에 앉아 있다.'), fn: function (P) { return P[a] < P[b]; } }); })(a, b);
        for (var b2 = a + 1; b2 < N; b2++) (function (a, b) {
          S.push({ text: EN ? (names[a] + ' and ' + names[b] + ' sit next to each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 바로 옆에 앉아 있다.'), fn: function (P) { return Math.abs(P[a] - P[b]) === 1; } });
        })(a, b2);
      }
      return S;
    };
    return W;
  }

  // ── 세계 2: 원탁 6명 (회전 동치: 0번 사람을 한 자리에 고정해 나열, 방향은 시계 방향으로만 말한다) ──
  function anRoundWorld(d, names) {
    var EN = LANG === 'en', N = 6;
    var ALL = permsOf(N - 1).map(function (o) { var P = [0]; o.forEach(function (e, k) { P[e + 1] = k + 1; }); return P; });   // P[사람]=자리(시계 방향 번호)
    var W = { ALL: ALL, N: N, names: names, maxAbs: 0 };
    function cw(P, a, b) { return (P[a] + 1) % N === P[b]; }
    function opp(P, a, b) { return (P[a] + 3) % N === P[b]; }
    function adj(P, a, b) { return cw(P, a, b) || cw(P, b, a); }
    W.cw = cw; W.opp = opp;
    W.desc = function (P) { var o = []; P.forEach(function (p, e) { o[p] = names[e]; }); return o.join(' - '); };
    W.descHead = EN ? ('Seatings below are written clockwise from ' + names[0] + '.') : ('아래 배치는 ' + names[0] + '부터 시계 방향으로 적습니다.');
    W.intro = EN ? ('<b>6</b> people sit evenly around a round table. Rotations of the same seating count as one.')
      : ('<b>6명</b>이 원탁에 같은 간격으로 둘러앉아 있다. (돌려서 같아지는 배치는 같은 배치로 본다)');
    W.facts = [];
    for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) if (a !== b) (function (a, b) {
      if (a < b) W.facts.push({ t: EN ? (names[a] + ' and ' + names[b] + ' face each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 마주 봅니다.'), fn: function (P) { return opp(P, a, b); } });
      W.facts.push({ t: EN ? (names[b] + ' is next to ' + names[a] + ', clockwise.') : (names[a] + '의 시계 방향 바로 옆은 ' + names[b] + '입니다.'), fn: function (P) { return cw(P, a, b); } });
    })(a, b);
    W.facts.forEach(function (f) { f.bits = anBits(ALL, f.fn); });
    W.groups = [];
    iota(N).forEach(function (x) {
      var gc = [], go = [];
      iota(N).forEach(function (y) {
        if (y === x) return;
        gc.push({ y: y, bits: anBits(ALL, function (P) { return cw(P, x, y); }), short: EN ? (names[y] + ' sits clockwise next to ' + names[x]) : (names[x] + '의 시계 방향 바로 옆이 ' + names[y]) });
        go.push({ y: y, bits: anBits(ALL, function (P) { return opp(P, x, y); }), short: EN ? (names[y] + ' faces ' + names[x]) : (josa(names[x], '과', '와') + ' 마주 보는 사람이 ' + names[y]) });
      });
      function nm(lv) { return lv.map(function (f) { return names[f.y]; }).join(EN ? ' or ' : ' 또는 '); }
      W.groups.push({ facts: gc, head: function (lv) { return EN ? ('Clockwise next to ' + names[x] + ' is ' + nm(lv) + '.') : (names[x] + '의 시계 방향 바로 옆은 ' + nm(lv) + '입니다.'); } });
      W.groups.push({ facts: go, head: function (lv) { return EN ? ('Across from ' + names[x] + ' is ' + nm(lv) + '.') : (josa(names[x], '과', '와') + ' 마주 보는 사람은 ' + nm(lv) + '입니다.'); } });
    });
    W.factLine = function (fs) { return fs.slice(0, 2).map(function (f) { return f.t; }).join(' '); };
    function pairStmts(add, includeNeg) {
      for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) if (a !== b) (function (a, b) {
        add(EN ? (names[b] + ' sits right next to ' + names[a] + ', clockwise.') : (names[a] + '의 시계 방향 바로 옆에 ' + josa(names[b], '이', '가') + ' 앉아 있다.'), function (P) { return cw(P, a, b); });
        if (a < b) {
          add(EN ? (names[a] + ' and ' + names[b] + ' face each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 마주 보고 앉아 있다.'), function (P) { return opp(P, a, b); });
          add(EN ? (names[a] + ' and ' + names[b] + ' sit next to each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 이웃하여 앉아 있다.'), function (P) { return adj(P, a, b); });
          if (includeNeg) add(EN ? (names[a] + ' and ' + names[b] + ' do not sit next to each other.') : (josa(names[a], '과', '와') + ' ' + josa(names[b], '은', '는') + ' 이웃하지 않는다.'), function (P) { return !adj(P, a, b); });
        }
      })(a, b);
    }
    W.build = function (P) {
      var pool = [];
      pairStmts(function (text, fn) {
        if (fn(P)) pool.push({ text: text, fn: fn, bits: anBits(ALL, fn) });
      }, d >= 4);
      W.pool = pool;
    };
    W.stmts = function () { var S = []; pairStmts(function (text, fn) { S.push({ text: text, fn: fn }); }, true); return S; };
    return W;
  }

  // ── 세계 3: 매칭 4명 × 속성 2개 ──
  var AN_THEMES = {
    ko: [
      { h1: '부서', h2: '음료', v1: ['기획팀', '영업팀', '인사팀', '개발팀'], v2: ['커피', '녹차', '홍차', '우유'],
        is1: function (v, neg) { return neg ? josa(v, '이', '가') + ' 아니다' : josa(v, '이다', '다'); }, is1P: function (v) { return v + '입니다'; }, subj1: function (v) { return v + '인 사람'; },
        do2: function (v, neg) { return josa(v, '을', '를') + (neg ? ' 마시지 않는다' : ' 마신다'); }, do2P: function (v) { return josa(v, '을', '를') + ' 마십니다'; } },
      { h1: '동아리', h2: '옷 색', v1: ['축구부', '독서부', '미술부', '합창부'], v2: ['빨간색', '파란색', '노란색', '흰색'],
        is1: function (v, neg) { return neg ? josa(v, '이', '가') + ' 아니다' : josa(v, '이다', '다'); }, is1P: function (v) { return v + '입니다'; }, subj1: function (v) { return v + '인 사람'; },
        do2: function (v, neg) { return v + ' 옷을 ' + (neg ? '입지 않았다' : '입었다'); }, do2P: function (v) { return v + ' 옷을 입었습니다'; } }
    ],
    en: [
      { h1: 'team', h2: 'drink', v1: ['Planning', 'Sales', 'HR', 'Dev'], v2: ['coffee', 'green tea', 'black tea', 'milk'],
        is1: function (v, neg) { return (neg ? 'is not in ' : 'is in ') + v; }, neither: function (a, b) { return 'is in neither ' + a + ' nor ' + b; }, is1P: function (v) { return 'is in ' + v; }, subj1: function (v) { return 'The person in ' + v; },
        do2: function (v, neg) { return (neg ? 'does not drink ' : 'drinks ') + v; }, do2P: function (v) { return 'drinks ' + v; } },
      { h1: 'club', h2: 'shirt color', v1: ['soccer', 'reading', 'art', 'choir'], v2: ['red', 'blue', 'yellow', 'white'],
        is1: function (v, neg) { return (neg ? 'is not in the ' : 'is in the ') + v + ' club'; }, neither: function (a, b) { return 'is in neither the ' + a + ' nor the ' + b + ' club'; }, is1P: function (v) { return 'is in the ' + v + ' club'; }, subj1: function (v) { return 'The ' + v + ' club member'; },
        do2: function (v, neg) { return (neg ? 'does not wear ' : 'wears ') + v; }, do2P: function (v) { return 'wears ' + v; } }
    ]
  };
  function anMatchWorld(d, names) {
    var EN = LANG === 'en', N = 4, TH = pick(AN_THEMES[EN ? 'en' : 'ko']);
    var PM = permsOf(N), ALL = [];
    PM.forEach(function (x) { PM.forEach(function (y) { ALL.push(x.concat(y)); }); });   // A[사람]=속성1, A[N+사람]=속성2
    var W = { ALL: ALL, N: N, names: names, maxAbs: d <= 1 ? 2 : 1, tour: 10 };
    function sb(s) { return josa(s, '은', '는'); }
    W.desc = function (A) { return names.map(function (nm, p) { return nm + '(' + TH.v1[A[p]] + '·' + TH.v2[A[N + p]] + ')'; }).join(', '); };
    W.intro = EN ? ('<b>4</b> people — ' + names.join(', ') + ' — each have a different ' + TH.h1 + ' and a different ' + TH.h2 + '.<br>' + TH.h1 + ': ' + TH.v1.join(', ') + ' / ' + TH.h2 + ': ' + TH.v2.join(', '))
      : ('<b>4명</b>(' + names.join(', ') + ')의 ' + josa(TH.h1, '과', '와') + ' ' + josa(TH.h2, '은', '는') + ' 서로 겹치지 않는다.<br>' + TH.h1 + ': ' + TH.v1.join(', ') + ' / ' + TH.h2 + ': ' + TH.v2.join(', '));
    W.facts = [];
    for (var p = 0; p < N; p++) for (var v = 0; v < N; v++) (function (p, v) {
      W.facts.push({ t: EN ? (names[p] + ' ' + TH.is1P(TH.v1[v]) + '.') : (sb(names[p]) + ' ' + TH.is1P(TH.v1[v]) + '.'), fn: function (A) { return A[p] === v; } });
      W.facts.push({ t: EN ? (names[p] + ' ' + TH.do2P(TH.v2[v]) + '.') : (sb(names[p]) + ' ' + TH.do2P(TH.v2[v]) + '.'), fn: function (A) { return A[N + p] === v; } });
    })(p, v);
    W.facts.forEach(function (f) { f.bits = anBits(ALL, f.fn); });
    W.groups = [];
    iota(N).forEach(function (p) {
      [0, 1].forEach(function (at) {
        var vals = at ? TH.v2 : TH.v1, h = at ? TH.h2 : TH.h1;
        var fs = vals.map(function (val, v) { return { val: val, bits: anBits(ALL, function (A) { return A[at * N + p] === v; }), short: EN ? (names[p] + "'s " + h + ' is ' + val) : (names[p] + '의 ' + josa(h, '이', '가') + ' ' + val) }; });
        W.groups.push({ facts: fs, head: function (lv) { var vs = lv.map(function (f) { return f.val; }).join(EN ? ' or ' : ' 또는 '); return EN ? (names[p] + "'s " + h + ' is ' + vs + '.') : (names[p] + '의 ' + josa(h, '은', '는') + ' ' + vs + '입니다.'); } });
      });
    });
    W.factLine = function (fs) { return fs.map(function (f) { return f.t; }).join(' '); };
    function link(A, v, w) { for (var p = 0; p < N; p++) if (A[p] === v) return A[N + p] === w; return false; }
    function person1(p, v, neg) { return EN ? (names[p] + ' ' + TH.is1(TH.v1[v], neg) + '.') : (sb(names[p]) + ' ' + TH.is1(TH.v1[v], neg) + '.'); }
    function person2(p, v, neg) { return EN ? (names[p] + ' ' + TH.do2(TH.v2[v], neg) + '.') : (sb(names[p]) + ' ' + TH.do2(TH.v2[v], neg) + '.'); }
    function linkT(v, w, neg) { return EN ? (TH.subj1(TH.v1[v]) + ' ' + TH.do2(TH.v2[w], neg) + '.') : (sb(TH.subj1(TH.v1[v])) + ' ' + TH.do2(TH.v2[w], neg) + '.'); }
    W.build = function (T) {
      var pool = [];
      function add(text, fn, meta) { if (fn(T)) pool.push(Object.assign({ text: text, fn: fn, bits: anBits(ALL, fn) }, meta || {})); }
      for (var p = 0; p < N; p++) for (var v = 0; v < N; v++) (function (p, v) {
        add(person1(p, v, true), function (A) { return A[p] !== v; }, { key: 'a' + p });
        add(person2(p, v, true), function (A) { return A[N + p] !== v; }, { key: 'b' + p });
        for (var v2 = v + 1; v2 < N; v2++) (function (v2) {   // "민수는 영업팀도 인사팀도 아니다"
          add(EN ? (names[p] + ' ' + TH.neither(TH.v1[v], TH.v1[v2]) + '.') : (sb(names[p]) + ' ' + josa(TH.v1[v], '도', '도') + ' ' + josa(TH.v1[v2], '도', '도') + ' 아니다.'), function (A) { return A[p] !== v && A[p] !== v2; }, { key: 'a' + p });
        })(v2);
      })(p, v);
      for (var v1 = 0; v1 < N; v1++) for (var w1 = 0; w1 < N; w1++) (function (v, w) {
        add(linkT(v, w, false), function (A) { return link(A, v, w); });
        add(linkT(v, w, true), function (A) { return !link(A, v, w); });
      })(v1, w1);
      shuffle(iota(N)).slice(0, W.maxAbs).forEach(function (p) {
        if (ri(2)) add(person1(p, T[p], false), function (A) { return A[p] === T[p]; }, { abs: true });
        else add(person2(p, T[N + p], false), function (A) { return A[N + p] === T[N + p]; }, { abs: true });
      });
      W.pool = pool;
    };
    W.stmts = function () {
      var S = [];
      for (var p = 0; p < N; p++) for (var v = 0; v < N; v++) (function (p, v) {
        S.push({ text: person1(p, v, false), fn: function (A) { return A[p] === v; } });
        S.push({ text: person2(p, v, false), fn: function (A) { return A[N + p] === v; } });
        S.push({ text: linkT(p, v, false), fn: function (A) { return link(A, p, v); } });
      })(p, v);
      return S;
    };
    W.triple = function (p, v, w) { return names[p] + ' – ' + TH.v1[v] + ' – ' + TH.v2[w]; };
    return W;
  }

  function anFinish(d, tag, mode, factsHTML, ask, optList, ansVal, explain, audit) {
    var stemHTML = '<div class="verbal-q"><div class="vq-facts">' + factsHTML.map(function (f) { return '<div>' + f + '</div>'; }).join('') +
      '</div><div class="vq-ask">' + ask + '</div></div>';
    return { type: 'analytic', difficulty: d, stemHTML: stemHTML, options: optList, answer: optList.indexOf(ansVal), explain: explain, text: true, tag: tag, mode: mode, _audit: audit };
  }

  var AN_ASK = {
    always: ['다음 중 항상 참인 것은?', 'Which of the following must be true?'],
    never: ['다음 중 항상 거짓인 것은?', 'Which of the following must be false?'],
    possible: ['다음 중 참일 수 있는 것은?', 'Which of the following could be true?']
  };
  // 다중해 해설 꼬리: 보기마다 경우별 참·거짓
  function anVerdicts(optObjs, caseLabs, mode, ans) {
    var EN = LANG === 'en', out = [];
    optObjs.forEach(function (s) {
      var tl = [], fl = []; s.tv.forEach(function (v, k) { (v ? tl : fl).push(caseLabs[k]); });
      var v = !fl.length ? (EN ? 'true in every case.' : '모든 경우에 참입니다.')
        : !tl.length ? (EN ? 'false in every case.' : '모든 경우에 거짓입니다.')
          : (EN ? ('true in ' + tl.join('·') + ', false in ' + fl.join('·') + '.') : (tl.join('·') + '에서는 참, ' + fl.join('·') + '에서는 거짓입니다.'));
      out.push('· ' + anQ(s.text) + (EN ? ': ' : ' — ') + v);
    });
    var kind = { always: ['항상 참인', 'must be true'], never: ['항상 거짓인', 'must be false'], possible: ['참일 수 있는', 'could be true'] }[mode];
    out.push(EN ? ('So the statement that ' + kind[1] + ' is ' + anQ(ans.text) + '.') : ('따라서 ' + kind[0] + ' 것은 ' + anQ(ans.text) + '입니다.'));
    return out;
  }

  // 검수용: 보기마다 해 전체에서 참·거짓을 다시 세어 정답 유일을 확인 (생성 경로와 별개로 fn 을 직접 다시 돈다)
  function anAuditFn(ALL, cons, objs, ansIdx, mode, extra) {
    return function () {
      var sols = []; for (var i = 0; i < ALL.length; i++) if (cons.every(function (c) { return c.fn(ALL[i]); })) sols.push(i);
      var cls = objs.map(function (o) { var t = sols.filter(function (i) { return o.fn(ALL[i]); }).length; return t === sols.length ? 'T' : t === 0 ? 'F' : 'M'; });
      var good = cls.map(function (c, k) {
        var isAns = k === ansIdx;
        if (mode === 'always') return isAns ? c === 'T' : c !== 'T';
        if (mode === 'never') return isAns ? c === 'F' : c !== 'F';
        if (mode === 'possible') return isAns ? c !== 'F' : c === 'F';
        return isAns ? c === 'T' : c === 'F';   // unique: 정답은 모든 해에서 참, 오답은 모든 해에서 거짓
      });
      var elim = 0, cb = cons.map(function (c) { return { bits: anBits(ALL, c.fn) }; });
      objs.forEach(function (o, k) {
        if (k === ansIdx) return;
        var b = anBits(ALL, o.fn);
        if (mode === 'never' ? anImplied1(cb, { bits: b }) : anContra1(cb, { bits: b })) elim++;
      });
      return Object.assign({ sols: sols.length, valid: sols.length > 0 && good.every(Boolean), nCons: cons.length, elim: elim, nDis: objs.length - 1 }, extra ? extra(sols) : {});
    };
  }

  function anCSP(d, tag, multi) {
    var EN = LANG === 'en', W, N, names;
    if (tag === 'seat') { N = d <= 1 ? 4 : d <= 3 ? 5 : 6; names = shuffle(EN ? NAMES_EN.slice() : AN_NAMES_KO.slice()).slice(0, N); W = anSeatWorld(d, N, names); }
    else if (tag === 'round') { N = 6; names = shuffle(EN ? NAMES_EN.slice() : AN_NAMES_KO.slice()).slice(0, N); W = anRoundWorld(d, names); }
    else { N = 4; names = shuffle(EN ? NAMES_EN.slice() : AN_NAMES_KO.slice()).slice(0, N); W = anMatchWorld(d, names); }
    W.build(W.ALL[ri(W.ALL.length)]);
    var minC = multi ? 4 : (d <= 2 ? 3 : 4);
    // 매칭 단일 문항은 해가 몇 개 남아도 "묻는 짝"만 정해지면 된다(실전과 같음)
    var cons = multi ? anPickCons(W, 2, 4, minC, 6) : anPickCons(W, 1, tag === 'match' ? 4 : 1, minC, 6);
    if (!cons) return null;
    cons.forEach(function (c, i) { c.no = i; });
    var sols = anSols(W, cons);
    function allT(o) { return sols.every(function (i) { return o.fn(W.ALL[i]); }); }
    function allF(o) { return sols.every(function (i) { return !o.fn(W.ALL[i]); }); }
    var facts = [W.intro].concat(cons.map(function (c) { return AN_CIRC[c.no] + ' ' + c.text; }));
    var ask, objs, ans, tail = [], mode = multi ? pick(['always', 'always', 'never', 'possible']) : 'unique';
    var nar = anNarrate(W, cons, !multi);
    // 오답 고르기: 조건 하나만 대서는 지워지지 않는 것을 앞에
    function hardFirst(arr) { arr.forEach(function (o) { o.bits = o.bits || anBits(W.ALL, o.fn); o.c1 = anContra1(cons, o); }); return shuffle(arr).sort(function (a, b) { return a.c1 - b.c1; }); }
    if (multi) {
      var mo = anMultiOpts(W, cons, sols, mode);
      if (!mo) return null;
      ans = mo.ans; objs = shuffle([ans].concat(mo.ds));
      ask = AN_ASK[mode][EN ? 1 : 0];
      tail = anVerdicts(objs, nar.cases.map(function (k) { return k.lab; }), mode, ans);
    } else {
      var A = W.ALL[sols[0]];
      if (tag === 'seat') {
        var freeP = iota(N).filter(function (p) { return !cons.some(function (c) { return c.abs && A[c.absE] === p; }); });   // 절대 조건으로 박힌 자리는 묻지 않는다
        if (N >= 5 && freeP.length && ri(3)) {
          var qp = pick(freeP), who = A.indexOf(qp);
          ask = EN ? ('Who is in seat ' + (qp + 1) + '?') : ((qp + 1) + '번 자리에 앉은 사람은?');
          var nameO = names.map(function (nm, e) { return { text: nm, fn: function (Q) { return Q[e] === qp; } }; });
          ans = nameO[who];
          objs = shuffle([ans].concat(hardFirst(nameO.filter(function (o) { return o !== ans; })).slice(0, 4)));
          tail.push(EN ? ('So seat ' + (qp + 1) + ' is ' + ans.text + '.') : ('따라서 ' + (qp + 1) + '번 자리는 ' + ans.text + '입니다.'));
        } else {
          ask = EN ? 'From seat 1 (far left), what is the correct order?' : '왼쪽(1번)부터 순서대로 바르게 나열한 것은?';
          function ordO(P) { var key = P.join(); return { text: W.desc(P), fn: function (Q) { return Q.join() === key; } }; }
          ans = ordO(A);
          // 오답: 조건 하나만 어기는 배치 → 부족하면 정답에서 두 자리 맞바꾸기
          var seenO = {}; seenO[ans.text] = 1; var ds = [];
          shuffle(iota(W.ALL.length)).forEach(function (i) {
            if (ds.length >= 4) return;
            var o = ordO(W.ALL[i]);
            if (!seenO[o.text] && cons.filter(function (c) { return !c.bits[i]; }).length === 1) { seenO[o.text] = 1; ds.push(o); }
          });
          for (var s1 = 0; s1 < N && ds.length < 4; s1++) for (var s2 = s1 + 1; s2 < N && ds.length < 4; s2++) {
            var B = A.slice(), e1 = A.indexOf(s1), e2 = A.indexOf(s2); B[e1] = s2; B[e2] = s1;
            var ob = ordO(B); if (!seenO[ob.text]) { seenO[ob.text] = 1; ds.push(ob); }
          }
          objs = shuffle([ans].concat(ds));
          tail.push(EN ? ('So the order is ' + ans.text + '.') : ('따라서 순서는 ' + ans.text + '입니다.'));
        }
      } else if (tag === 'round') {
        var X = ri(N), useOpp = ri(2) === 0;
        ask = useOpp ? (EN ? ('Who sits directly across from ' + names[X] + '?') : (josa(names[X], '과', '와') + ' 마주 보고 앉은 사람은?'))
          : (EN ? ('Who sits right next to ' + names[X] + ', clockwise?') : (names[X] + '의 시계 방향 바로 옆에 앉은 사람은?'));
        var rO = names.map(function (nm, e) { return { text: nm, fn: function (Q) { return useOpp ? W.opp(Q, X, e) : W.cw(Q, X, e); } }; }).filter(function (o, e) { return e !== X; });
        ans = rO.filter(allT)[0];
        objs = shuffle(rO);
        tail.push(EN ? ('So the answer is ' + ans.text + '.') : ('따라서 답은 ' + ans.text + '입니다.'));
      } else {
        var fixedP = iota(N).filter(function (p) { return sols.every(function (i) { return W.ALL[i][p] === A[p] && W.ALL[i][N + p] === A[N + p]; }); });
        if (!fixedP.length) return null;
        var pp = pick(fixedP);
        ask = EN ? 'Which of the following is correctly matched?' : '다음 중 바르게 짝지은 것은?';
        function tri(p, v, w) { return { text: W.triple(p, v, w), fn: function (Q) { return Q[p] === v && Q[N + p] === w; } }; }
        ans = tri(pp, A[pp], A[N + pp]);
        var tc = [];   // 오답: 한 속성만 틀린 짝, 모든 해에서 거짓인 것만
        for (var p2 = 0; p2 < N; p2++) for (var v = 0; v < N; v++) {
          if (v !== A[p2]) tc.push(tri(p2, v, A[N + p2]));
          if (v !== A[N + p2]) tc.push(tri(p2, A[p2], v));
        }
        tc = tc.filter(allF);
        if (tc.length < 4) return null;
        objs = shuffle([ans].concat(hardFirst(tc).slice(0, 4)));
        tail.push(EN ? ('So the correct match is ' + ans.text + '.') : ('따라서 바르게 짝지은 것은 ' + ans.text + '입니다.'));
      }
    }
    if (!objs || objs.length !== 5) return null;
    var optList = objs.map(function (o) { return o.text; });
    var audit = anAuditFn(W.ALL, cons, objs, objs.indexOf(ans), mode, function () {
      var loose = cons.filter(function (c) { return c.strictFn; });
      if (!loose.length) return { hasLoose: false };
      var sc = cons.map(function (c) { return c.strictFn ? { fn: c.strictFn } : c; });
      var n = 0; for (var i = 0; i < W.ALL.length; i++) if (sc.every(function (c) { return c.fn(W.ALL[i]); })) n++;
      return { hasLoose: true, strictSols: n };
    });
    return anFinish(d, tag, mode, facts, ask, optList, ans.text, nar.lines.concat(tail).join('\n'), audit);
  }

  // ── 세계 4: 참거짓 진술 (5명 중 1명이 간식을 먹음, 정확히 k명이 거짓) ──
  function anLiar(d, multi) {
    var EN = LANG === 'en', N = 5, names = shuffle(EN ? NAMES_EN.slice() : AN_NAMES_KO.slice()).slice(0, N);
    var oneTrue = d >= 5 && ri(2) === 0, k = oneTrue ? N - 1 : 1;
    var worlds = [];   // {c: 먹은 사람, L: 거짓말한 사람 bool[]}
    for (var c = 0; c < N; c++) for (var s = 0; s < N; s++) { var L = []; for (var i = 0; i < N; i++) L[i] = oneTrue ? i !== s : i === s; worlds.push({ c: c, L: L }); }
    var tc = ri(N), ts = ri(N), tw = worlds[tc * N + ts];
    function ate(nm) { return EN ? (nm + ' ate it.') : (josa(nm, '이', '가') + ' 먹었다.'); }
    function mk(i) {   // i 가 할 수 있는 말 후보
      var o = [], j, j2;
      for (j = 0; j < N; j++) if (j !== i) (function (j) {
        o.push({ w: 2, t: ate(names[j]), fn: function (W) { return W.c === j; } });
        o.push({ w: 2, t: EN ? (names[j] + ' did not eat it.') : (josa(names[j], '은', '는') + ' 먹지 않았다.'), fn: function (W) { return W.c !== j; } });
        o.push({ w: 1, ref: 1, t: EN ? (names[j] + ' is lying.') : (names[j] + '의 말은 거짓이다.'), fn: function (W) { return W.L[j]; } });
        o.push({ w: 1, ref: 1, t: EN ? (names[j] + ' is telling the truth.') : (names[j] + '의 말은 참이다.'), fn: function (W) { return !W.L[j]; } });
      })(j);
      o.push({ w: 2, t: EN ? 'I did not eat it.' : '나는 먹지 않았다.', fn: function (W) { return W.c !== i; } });
      for (j = 0; j < N; j++) for (j2 = j + 1; j2 < N; j2++) if (j !== i && j2 !== i) (function (j, j2) {
        o.push({ w: 1, t: EN ? ('Either ' + names[j] + ' or ' + names[j2] + ' ate it.') : (josa(names[j], '과', '와') + ' ' + names[j2] + ' 중 한 명이 먹었다.'), fn: function (W) { return W.c === j || W.c === j2; } });
      })(j, j2);
      return o;
    }
    for (var tries = 0; tries < 60; tries++) {
      var said = [], refs = 0;
      for (var i2 = 0; i2 < N; i2++) {
        var want = !tw.L[i2];
        var cand = mk(i2).filter(function (x) { return x.fn(tw) === want && (!x.ref || refs < 2); });
        var bag = []; cand.forEach(function (x) { for (var r = 0; r < x.w; r++) bag.push(x); });
        var ch = pick(bag); if (ch.ref) refs++; said.push(ch);
      }
      var cons = worlds.filter(function (W) { return said.every(function (x, i) { return x.fn(W) === !W.L[i]; }); });
      if (!multi) {
        if (cons.length !== 1 && !cons.every(function (W) { return W.c === cons[0].c; })) continue;
        var askLiar = !oneTrue && cons.every(function (W) { return W.L.join() === cons[0].L.join(); }) && ri(2) === 0;
      } else if (cons.length < 2 || cons.length > 4) continue;
      // 해설: 거짓말한(또는 참인) 사람을 한 명씩 가정
      var lines = [EN ? (oneTrue ? 'Assume each person in turn is the only one telling the truth.' : 'Assume each person in turn is the liar.') : (oneTrue ? '참을 말한 사람을 한 명씩 가정해 봅니다.' : '거짓을 말한 사람을 한 명씩 가정해 봅니다.')];
      for (var sp = 0; sp < N; sp++) {
        var Ls = []; for (var q = 0; q < N; q++) Ls[q] = oneTrue ? q !== sp : q === sp;
        var head = EN ? ((oneTrue ? 'If only ' + names[sp] + ' tells the truth: ' : 'If ' + names[sp] + ' is lying: ')) : (oneTrue ? (names[sp] + '만 참이라면 ') : (names[sp] + '의 말이 거짓이라면 '));
        var cs1 = iota(N).filter(function (cc) { var W = { c: cc, L: Ls }; return said.every(function (x, i) { return Ls[i] || x.fn(W); }); });
        var cs2 = cs1.filter(function (cc) { var W = { c: cc, L: Ls }; return said.every(function (x, i) { return !Ls[i] || !x.fn(W); }); });
        var nm = function (arr) { return arr.map(function (x) { return names[x]; }).join(EN ? ' or ' : '·'); };
        var body;
        var tru = iota(N).filter(function (q) { return !Ls[q]; });
        function okC(q, cc) { return said[q].fn({ c: cc, L: Ls }); }
        if (!cs1.length) {   // 참이어야 할 말이 혼자서 안 되는지, 아니면 어느 두 말이 부딪히는지
          var solo = tru.filter(function (q) { return !iota(N).some(function (cc) { return okC(q, cc); }); })[0], pr = null;
          if (solo == null) tru.forEach(function (q1) { tru.forEach(function (q2) { if (!pr && q1 < q2 && !iota(N).some(function (cc) { return okC(q1, cc) && okC(q2, cc); })) pr = [q1, q2]; }); });
          body = solo != null ? (EN ? (names[solo] + "'s statement cannot be true." ) : (names[solo] + '의 말이 참일 수 없어 어긋납니다.'))
            : pr ? (EN ? (names[pr[0]] + ' and ' + names[pr[1]] + ' cannot both be telling the truth.') : (josa(names[pr[0]], '과', '와') + ' ' + names[pr[1]] + '의 말이 함께 참일 수 없습니다.'))
              : (EN ? 'the true statements contradict each other.' : '참이어야 할 말들이 서로 어긋납니다.');
        } else if (!cs2.length) {   // 거짓이어야 할 말이 참이 되어 버림
          var flip = iota(N).filter(function (q) { return Ls[q] && cs1.every(function (cc) { return okC(q, cc); }); })[0];
          var who = flip != null ? names[flip] : names[sp];
          body = cs1.length === N ? (EN ? (who + "'s statement becomes true too.") : ('그러면 ' + who + '의 말도 참이 되어 어긋납니다.'))
            : EN ? ('the eater would be ' + nm(cs1) + ', but then ' + who + "'s statement becomes true too.")
              : ('먹은 사람은 ' + (cs1.length === 1 ? josa(names[cs1[0]], '이어야', '여야') : nm(cs1) + ' 중 한 명이어야') + ' 하는데, 그러면 ' + who + '의 말도 참이 되어 어긋납니다.');
        } else body = EN ? ('everything fits, and the eater is ' + nm(cs2) + '.') : ('모든 말이 맞아떨어지고 먹은 사람은 ' + (cs2.length === 1 ? names[cs2[0]] : nm(cs2) + ' 중 한 명') + '입니다.');
        lines.push(head + body);
      }
      var intro = EN ? ('One of these <b>5</b> people secretly ate the snack. Exactly <b>' + (oneTrue ? 'one is telling the truth' : 'one is lying') + '</b>; the rest ' + (oneTrue ? 'are lying' : 'tell the truth') + '.')
        : ('5명 중 한 명이 간식을 몰래 먹었다. 5명 중 <b>' + (oneTrue ? '한 명만 참' : '한 명만 거짓') + '</b>을 말하고 있다.');
      var facts = [intro].concat(said.map(function (x, i) { return names[i] + ': "' + x.t + '"'; }));
      var ask, optList, ansVal, tail = [], mode = 'unique', objs;
      if (!multi) {
        if (askLiar) {
          var lv = cons[0].L.indexOf(true);
          ask = EN ? 'Who is lying?' : '거짓을 말한 사람은?'; ansVal = names[lv];
          objs = names.map(function (nm, j) { return { text: nm, fn: function (W) { return W.L[j]; } }; });
          tail.push(EN ? ('So the liar is ' + ansVal + '.') : ('따라서 거짓을 말한 사람은 ' + ansVal + '입니다.'));
        } else {
          ask = EN ? 'Who ate the snack?' : '간식을 먹은 사람은?'; ansVal = names[cons[0].c];
          objs = names.map(function (nm, j) { return { text: nm, fn: function (W) { return W.c === j; } }; });
          tail.push(EN ? ('So ' + ansVal + ' ate the snack.') : ('따라서 간식을 먹은 사람은 ' + ansVal + '입니다.'));
        }
        objs = shuffle(objs); optList = objs.map(function (o) { return o.text; });
      } else {
        mode = pick(['always', 'always', 'never', 'possible']);
        cons.sort(function (x, y) { return (x.L.indexOf(!oneTrue) - y.L.indexOf(!oneTrue)) || (x.c - y.c); });   // 해설의 가정 순서대로
        var Wd = { ALL: cons, stmts: function () {
          var S = [];
          names.forEach(function (nm, j) {
            S.push({ text: EN ? (nm + ' ate the snack.') : ('간식을 먹은 사람은 ' + josa(nm, '이다', '다') + '.'), fn: function (W) { return W.c === j; } });
            S.push({ text: EN ? (nm + ' is lying.') : (nm + '의 말은 거짓이다.'), fn: function (W) { return W.L[j]; } });
            S.push({ text: EN ? (nm + ' is telling the truth.') : (nm + '의 말은 참이다.'), fn: function (W) { return !W.L[j]; } });
          });
          return S;
        } };
        var sols = iota(cons.length);
        var mo = anMultiOpts(Wd, [], sols, mode);
        if (!mo) continue;
        objs = shuffle([mo.ans].concat(mo.ds));
        optList = objs.map(function (s) { return s.text; }); ansVal = mo.ans.text;
        ask = AN_ASK[mode][EN ? 1 : 0];
        var labs = cons.map(function (W, i) { return anCaseL(i); });
        lines.push(EN ? ('That leaves ' + cons.length + ' cases:') : ('가능한 경우를 정리하면 다음 ' + cons.length + '가지입니다.'));
        cons.forEach(function (W, i) {
          var who = names[W.L.indexOf(!oneTrue)];
          lines.push(labs[i] + (EN ? ((oneTrue ? ' truth-teller: ' : ' liar: ') + who + ' / ate it: ' + names[W.c]) : ((oneTrue ? ' 참: ' : ' 거짓: ') + who + ' / 먹은 사람: ' + names[W.c])));
        });
        tail = anVerdicts(objs, labs, mode, mo.ans);
      }
      var consist = [{ fn: function (W) { return said.every(function (x, i) { return x.fn(W) === !W.L[i]; }); } }];
      var audit = anAuditFn(worlds, consist, objs, optList.indexOf(ansVal), mode, function () { return { elim: null, hasLoose: false }; });
      return anFinish(d, 'liar', mode, facts, ask, optList, ansVal, lines.concat(tail).join('\n'), audit);
    }
    return null;
  }

  function genAnalytic(d) {
    d = clamp(d, 1, 5);
    // 소재 비율: d1 좌석·매칭 / d2 +참거짓 / d3+ +원탁. d4~5 는 4문항 중 3문항을 "항상 참·거짓/참일 수 있는" 모드로.
    var MIX = d <= 1 ? [['seat', 6], ['match', 4]] : d <= 2 ? [['seat', 45], ['match', 30], ['liar', 25]]
      : d <= 3 ? [['seat', 35], ['round', 25], ['match', 20], ['liar', 20]] : [['seat', 30], ['round', 25], ['match', 25], ['liar', 20]];
    var tot = MIX.reduce(function (s, x) { return s + x[1]; }, 0), r = ri(tot), tag = MIX[0][0];
    for (var i = 0; i < MIX.length; i++) { if (r < MIX[i][1]) { tag = MIX[i][0]; break; } r -= MIX[i][1]; }
    var multi = d >= 4 && ri(4) !== 0;
    for (var tries = 0; tries < 40; tries++) {
      var p = tag === 'liar' ? anLiar(d, multi) : anCSP(d, tag, multi);
      if (p) return p;
    }
    for (var t2 = 0; t2 < 40; t2++) { var q = anCSP(d, 'seat', false); if (q) return q; }
    return genVerbal(d);
  }

  // ─────────────────────────────────────────────
  //  타입 8: 코딩-디코딩 (치환 암호)
  //  예시 둘에 맞는 규칙이 후보집합 중 정확히 1개일 때만 출제 → 규칙 모호성0.
  //  오답=다른 규칙을 target에 적용한 결과(틀린 규칙).
  // ─────────────────────────────────────────────
  function genCoding(d) {
    d = clamp(d, 1, 5);
    var AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    function sh(c, k) { return AL[(AL.indexOf(c) + k + 26) % 26]; }
    function shift(w, k) { return w.replace(/[A-Z]/g, function (c) { return sh(c, k); }); }
    function rev(w) { return w.split('').reverse().join(''); }
    function mir(w) { return w.replace(/[A-Z]/g, function (c) { return AL[25 - AL.indexOf(c)]; }); }   // 거울 A↔Z
    function alt(a, b) { return function (w) { return w.split('').map(function (c, i) { return sh(c, i % 2 ? b : a); }).join(''); }; }
    function sg(k) { return k > 0 ? '+' + k : '−' + (-k); }
    // 표기: +k = 알파벳 순서로 k칸 뒤(A→B), −k = k칸 앞. 도식추리와 같은 약속(Z 다음은 A로 돈다).
    function shLabel(k) {
      var n = Math.abs(k), ex = k > 0 ? 'A→' + AL[n] : AL[n] + '→A';
      return k > 0 ? te('각 글자를 알파벳 순서로 ' + n + '칸 뒤 글자로 바꿉니다(' + sg(k) + ', ' + ex + ')', 'shift each letter ' + n + ' later in the alphabet (' + sg(k) + ', ' + ex + ')')
        : te('각 글자를 알파벳 순서로 ' + n + '칸 앞 글자로 바꿉니다(' + sg(k) + ', ' + ex + ')', 'shift each letter ' + n + ' earlier in the alphabet (' + sg(k) + ', ' + ex + ')');
    }
    var RULES = [];
    [1, 2, 3, 4, -1, -2, -3, -4].forEach(function (k) { RULES.push({ id: 's' + k, tag: 'shift', f: function (w) { return shift(w, k); }, how: function () { return shLabel(k); } }); });
    RULES.push({ id: 'rev', tag: 'reverse', f: rev, how: function () { return te('글자 순서를 거꾸로 뒤집습니다', 'reverse the letter order'); } });
    RULES.push({ id: 'mir', tag: 'cmirror', f: mir, how: function () { return te('각 글자를 알파벳 반대편 글자로 바꿉니다(A↔Z, B↔Y)', 'swap each letter with its mirror (A↔Z, B↔Y)'); } });
    // d4+: 자리마다 다른 이동(홀수째 +a, 짝수째 b) / 두 단계(뒤집은 뒤 이동) — 시저 이동 한 번으로 안 풀린다
    [[1, -1], [-1, 1], [2, -2], [1, 2]].forEach(function (ab) {
      RULES.push({ id: 'alt' + ab.join(','), tag: 'alt', f: alt(ab[0], ab[1]),
        how: function () { return te('첫째·셋째 글자는 ' + sg(ab[0]) + ', 둘째·넷째 글자는 ' + sg(ab[1]) + '칸 이동합니다(+는 알파벳 순서로 뒤)', '1st/3rd letters ' + sg(ab[0]) + ', 2nd/4th letters ' + sg(ab[1]) + ' (+ = later in the alphabet)'); } });
    });
    [1, -1, 2].forEach(function (k) {
      RULES.push({ id: 'rs' + k, tag: 'revshift', f: function (w) { return shift(rev(w), k); },
        how: function () { return te('글자 순서를 뒤집은 뒤, 각 글자를 ' + sg(k) + '칸 이동합니다(+는 알파벳 순서로 뒤)', 'reverse the order, then shift each letter ' + sg(k) + ' (+ = later in the alphabet)'); } });
    });
    function R_(id) { return RULES.filter(function (r) { return r.id === id; })[0]; }
    var L = d >= 4 ? 4 : 3;
    // 규칙 난도 게이트. 유일성 판정은 전체 RULES 로 한다.
    var CH = (d <= 1 ? ['s1', 's-1'] : d === 2 ? ['s1', 's2', 's-1', 's-2'] : d === 3 ? ['s1', 's2', 's3', 's-1', 's-2', 's-3', 'rev']
      : d === 4 ? ['alt1,-1', 'alt-1,1', 'alt1,2', 'rs1', 'rs-1']
      : ['alt2,-2', 'alt1,2', 'alt-1,1', 'rs2', 'rs-1', 'mir']).map(R_);
    var WORDS = ['CAT', 'DOG', 'SUN', 'CAR', 'BOX', 'CUP', 'PEN', 'KEY', 'MAP', 'BAT', 'HAT', 'RUN', 'OWL', 'FOX', 'BEE', 'ANT', 'COW', 'PIG', 'BUS', 'FAN', 'NET', 'SKY', 'TOP', 'ARM', 'BAG', 'CAP', 'EAR', 'HEN', 'JOB', 'LIP', 'NUT', 'OIL', 'PIE', 'RAT', 'SEA', 'TOY', 'VAN', 'WAX',
      'BIRD', 'FISH', 'LION', 'STAR', 'MOON', 'TREE', 'BOOK', 'DOOR', 'LAMP', 'CAKE', 'FROG', 'GOLD', 'HAND', 'JUMP', 'KING', 'LEAF', 'MILK', 'NEST', 'PARK', 'RAIN', 'SHIP', 'WIND', 'WOLF', 'BEAR', 'CORN', 'DUCK', 'FIRE', 'GATE', 'HILL', 'KITE', 'LOCK', 'MASK', 'NOSE', 'ROSE', 'SALT', 'TANK', 'VASE', 'WAVE'];
    var pool = WORDS.filter(function (w) { return w.length === L; });
    function rw() { return pick(pool); }
    for (var tries = 0; tries < 200; tries++) {
      var R = pick(CH), w1 = rw(), w2 = rw(), tg = rw();
      if (w1 === w2 || w1 === tg || w2 === tg) continue;
      var c1 = R.f(w1), c2 = R.f(w2), ans = R.f(tg);
      var fit = RULES.filter(function (r) { return r.f(w1) === c1 && r.f(w2) === c2; });
      if (fit.length !== 1) continue;                                   // 규칙 유일
      var seen = {}; seen[ans] = 1; var dl = [];
      RULES.forEach(function (r) { var x = r.f(tg); if (!seen[x]) { seen[x] = 1; dl.push(x); } });
      if (dl.length < 4) continue;
      var opts = shuffle([ans].concat(shuffle(dl).slice(0, 4)));
      var stemHTML = te('<div class="verbal-q"><div class="vq-facts"><div>같은 규칙으로 알파벳을 바꿉니다.</div>', '<div class="verbal-q"><div class="vq-facts"><div>The letters change by the same rule.</div>') +
        '<div class="code-ex">' + w1 + ' → ' + c1 + '</div><div class="code-ex">' + w2 + ' → ' + c2 + '</div>' +
        '</div><div class="vq-ask">' + te('그렇다면 ', 'Then ') + tg + ' → ?</div></div>';
      var exC = te('예시 ' + w1 + '→' + c1 + '에서 규칙을 찾으면 ' + R.how() + '.\n같은 규칙을 적용하면 ' + tg + ' → ' + ans + '입니다.', 'Rule: ' + R.how() + ' (' + w1 + '→' + c1 + ')\n' + tg + ' → ' + ans);
      return { type: 'coding', difficulty: d, stemHTML: stemHTML, options: opts, answer: opts.indexOf(ans), explain: exC, text: true, tag: R.tag };
    }
    return genVerbal(d);
  }

  // ─────────────────────────────────────────────
  //  타입 9: 다이어그램/흐름 추론 (연산 체인)
  //  연산자가 명시적으로 주어지고 왼쪽부터 적용 → 결과 유일(모호성0). 추론=흐름 추적.
  // ─────────────────────────────────────────────
  function genDiagram(d) {
    d = clamp(d, 1, 5);
    var ops = [{ t: '+3', f: function (x) { return x + 3; } }, { t: '+5', f: function (x) { return x + 5; } },
      { t: '−2', f: function (x) { return x - 2; } }, { t: '×2', f: function (x) { return x * 2; } },
      { t: '×3', f: function (x) { return x * 3; } }, { t: '+10', f: function (x) { return x + 10; } },
      { t: '−4', f: function (x) { return x - 4; } }, { t: '÷2', f: function (x) { return x / 2; } }, { t: '÷3', f: function (x) { return x / 3; } }];
    var n = clamp(d + 1, 2, 6);   // 연산 개수 2~6 = d로 체인 길이↑ (★상한 5 면 d4=d5 라 사다리 한 칸이 죽었다)
    // 중간·최종 결과가 0~99에 머물도록 재시도 (음수·세 자리 방지 → 암산 친화)
    // ★d4+ 는 곱셈·나눗셈이 꼭 하나 들어간다(덧뺄셈만이면 순서를 몰라도 합만 구하면 된다). ÷ 는 나누어떨어질 때만.
    var needMul = d >= 4, chain, input, ans, bad, t2 = 0;
    do {
      bad = false; chain = []; for (var i = 0; i < n; i++) chain.push(pick(ops));
      if (needMul && !chain.some(function (o) { return /[×÷]/.test(o.t); })) { bad = true; continue; }
      input = 2 + ri(8); var v = input;
      for (var j = 0; j < chain.length; j++) { v = chain[j].f(v); if (v < 0 || v > 99 || v !== Math.round(v)) bad = true; }
      ans = v;
    } while (bad && ++t2 < 3000);   // 긴 체인은 0~99·정수 유지 조합 찾기 어려워 재시도 여유↑
    if (bad) return genDiagram(d);
    // 오답: 마지막 빼먹기·첫 연산만 → 나머지는 numOptions 가 정답 순위를 먼저 뽑아 채운다
    //   (ans±1~6 으로 채우던 때는 정답이 가운데 값인 문항이 44~55% 였다)
    var partial = input; for (var i = 0; i < chain.length - 1; i++) partial = chain[i].f(partial);
    var optsNum = shuffle([ans].concat(numOptions(ans, { trap: [partial, chain[0].f(input)], min: 0 })));
    var stemHTML = te('<div class="verbal-q"><div class="vq-facts"><div>아래 연산을 왼쪽부터 차례로 적용합니다.</div>', '<div class="verbal-q"><div class="vq-facts"><div>Apply the operations below, left to right.</div>') +
      '<div class="diag-flow">' + input + ' → [' + chain.map(function (o) { return o.t; }).join('] → [') + '] → ?</div>' +
      te('</div><div class="vq-ask">최종 결과는?</div></div>', '</div><div class="vq-ask">What is the final result?</div></div>');
    return { type: 'diagram', difficulty: d, stemHTML: stemHTML, options: optsNum.map(String), answer: optsNum.indexOf(ans), tag: 'flow',
      explain: te('왼쪽부터 차례로 계산하면 ', 'Left to right: ') + input + ' → ' + chain.map(function (o) { return o.t; }).join(' → ') + ' = ' + ans + te('입니다.', ''), text: true };
  }

  // ─────────────────────────────────────────────
  //  타입 10: 도형 유추 (A:B :: C:?)
  //  A→B는 한 특징만 +1 스텝 변화(유일하게 추론 가능) → 같은 변화를 C에 적용 = 정답.
  //  보기는 vsig로 시각 distinct 보장. rot=0 고정으로 회전대칭 함정 회피.
  // ─────────────────────────────────────────────
  function genFigural(d) {
    d = clamp(d, 1, 5);
    var VALS = { shape: FEATS.shape, color: FEATS.color, fill: FEATS.fill, count: [1, 2, 3], size: FEATS.size };
    var tfs = ['shape', 'color', 'fill', 'count', 'size'];
    var ORDINAL = { fill: 1, count: 1, size: 1 };
    var FKR = { shape: '모양', color: '색', fill: '채움', count: '개수', size: '크기' };
    // ★옛 코드는 d3·d4·d5 가 모두 2개였고 d5 만 +2 스텝으로 갈렸다 → d3=d4 로 한 칸이 죽었다.
    var nf = d <= 2 ? 1 : (d >= 5 ? 3 : 2);   // 바꾸는 특징 수 1·1·2·2·3
    var bigStep = d >= 4;                      // +2 스텝(변화량까지 읽어야 함)은 d4 부터
    function randCell() { return { shape: pick(FEATS.shape), color: pick(FEATS.color), fill: pick(FEATS.fill), count: pick([1, 2, 3]), rot: 0, size: pick(FEATS.size) }; }
    for (var tries = 0; tries < 80; tries++) {
      // 바꿀 특징 선택 (+step 여유 있는 것만). 최고난도는 첫 특징을 +2로.
      var pool = shuffle(tfs.slice()), chosen = [];
      // ★+2 는 순서가 눈에 보이는 특징(개수·크기·채움)만. 모양·색의 순서는 화면에 없어 두 칸 건너뛴 값을 풀 방법이 없다.
      if (bigStep) pool.sort(function (x, y) { return (ORDINAL[y] ? 1 : 0) - (ORDINAL[x] ? 1 : 0); });
      for (var pi = 0; pi < pool.length && chosen.length < nf; pi++) {
        var f = pool[pi], step = (bigStep && chosen.length === 0) ? 2 : 1;
        if (VALS[f].length >= step + 1) chosen.push({ f: f, step: step });
      }
      if (chosen.length < nf) continue;
      // A→B, C→D: 선택 특징을 각자 step 만큼 전진 (끝값 제외 → wrap 없음)
      var A = randCell(), C = randCell();
      chosen.forEach(function (ch) {
        var V = VALS[ch.f];
        if (!ORDINAL[ch.f]) {   // ★모양·색은 순서가 화면에 없다 → C 도 A 와 같은 값에서 출발해 B 의 값이 된다(어느 읽기든 답 하나)
          var ni = ri(V.length), to = V[(ni + 1 + ri(V.length - 1)) % V.length];
          A[ch.f] = C[ch.f] = V[ni]; ch.aTo = ch.cTo = to; return;
        }
        var ai = ri(V.length - ch.step), ci = ri(V.length - ch.step);
        A[ch.f] = V[ai]; C[ch.f] = V[ci]; ch.aTo = V[ai + ch.step]; ch.cTo = V[ci + ch.step];
      });
      var B = Object.assign({}, A), D = Object.assign({}, C);
      chosen.forEach(function (ch) { B[ch.f] = ch.aTo; D[ch.f] = ch.cTo; });
      if (vsig(A) === vsig(B)) continue;
      // 오답 축: 바뀐 특징마다 "안 바꿈(C 그대로)"·"틀린 변화량"을 후보로, 조합이 8개 미만이면
      //   바뀌지 않은 특징 하나씩을 "괜히 바꿈"으로 보충한다 (gridOptions 주석 참고).
      var axes = chosen.map(function (ch) {
        var V = VALS[ch.f], vals = [ch.cTo, C[ch.f]], ci2 = V.indexOf(C[ch.f]);
        if (ch.step !== 1 && ci2 + 1 < V.length) vals.push(V[ci2 + 1]);
        return { f: ch.f, vals: vals };
      });
      var size = axes.reduce(function (s, ax) { return s * ax.vals.length; }, 1);
      // ★모양 보충은 하지 않는다 — 모양이 안 바뀌는 문항에서 C 와 다른 모양의 오답은 문제를 안 봐도 지워진다.
      shuffle(tfs.filter(function (o) { return o !== 'shape' && !chosen.some(function (ch) { return ch.f === o; }); })).forEach(function (o) {
        if (size >= 8) return;
        var W = VALS[o], wi = W.indexOf(C[o]);
        axes.push({ f: o, vals: [D[o], W[(wi + 1) % W.length]] }); size *= 2;
      });
      var distinct = gridOptions(D, axes);
      if (!distinct) continue;
      var opts = shuffle([D].concat(distinct));
      var px = 64;
      var stemHTML = '<div class="ana-fig">' +
        '<div class="af-row"><div class="af-cell">' + cellSVG(A, px) + '</div><span class="af-arrow">→</span><div class="af-cell">' + cellSVG(B, px) + '</div></div>' +
        te('<div class="af-rel">같은 관계</div>', '<div class="af-rel">same relation</div>') +
        '<div class="af-row"><div class="af-cell">' + cellSVG(C, px) + '</div><span class="af-arrow">→</span><div class="af-cell af-q">?</div></div>' +
        '</div>';
      var changedKr = chosen.map(function (ch) { return LANG === 'en' ? FEAT_EN[ch.f] : FKR[ch.f]; }).join('·');
      // 바뀐 값을 보이는 대로 짚는다 (★'·' 는 특징 구분에만 쓴다 — 테스트가 바뀐 특징 수를 '·' 로 센다)
      var valLines = chosen.map(function (ch) {
        if (LANG !== 'en') return '\n' + josa(featL(ch.f), '은', '는') + ' A ' + valL(ch.f, A[ch.f]) + ' → B ' + valL(ch.f, B[ch.f]) + '이므로 C ' + valL(ch.f, C[ch.f]) + ' → 정답 ' + valL(ch.f, D[ch.f]) + '입니다.';
        return '\n' + featL(ch.f) + ' — A→B: ' + valL(ch.f, A[ch.f]) + ' → ' + valL(ch.f, B[ch.f]) + ', C→answer: ' + valL(ch.f, C[ch.f]) + ' → ' + valL(ch.f, D[ch.f]);
      }).join('');
      return { type: 'figural', difficulty: d, stemHTML: stemHTML, options: opts.map(function (c) { return cellSVG(c, 88); }), answer: opts.indexOf(D), tag: chosen[0].f,
        explain: (LANG === 'en'
          ? ('The changed feature (' + changedKr + ') applied to C' + (bigStep ? ' by the same amount' : '') + ' is the answer.')
          : ('A에서 B로 가면서 ' + josa(changedKr, '이', '가') + ' 바뀝니다. C도 ' + (bigStep ? '같은 양만큼' : '똑같이') + ' 바꾼 도형이 정답입니다.')) + valLines };
    }
    return genMatrix(d);
  }

  // ─────────────────────────────────────────────
  //  타입 13: 도형추리(GSAT형) — 3×3 판의 칸마다 n×n 격자 도형. 가로줄마다 같은 변환(회전·대칭·색 반전·한 칸 밀기)을
  //  왼쪽→오른쪽으로 차례로 적용하고, 마지막 칸이 ?. d5 는 첫 단계와 둘째 단계 변환이 다르다(줄마다는 같음).
  //  유일성: 1~2개 합성 변환 전부(111개) 중 줄 1·2의 둘째 단계와 맞는 것은 모두 ?에 같은 그림을 내야 통과.
  //  그림 비교는 격자 칸 비트 + 표식 위치(= 화면에 그려지는 전부)로 한다.
  // ─────────────────────────────────────────────
  var SH_PRIMS = ['R', 'L', 'H', 'MX', 'MY', 'INV', 'SR', 'SL', 'SD', 'SU'];
  var SH_SPACE = (function () {
    var s = [[]];
    SH_PRIMS.forEach(function (a) { s.push([a]); });
    SH_PRIMS.forEach(function (a) { SH_PRIMS.forEach(function (b) { s.push([a, b]); }); });
    return s;
  })();
  // 칸 i(=y*n+x)가 변환 p 뒤에 가는 자리. 화면 좌표는 y 가 아래로 자란다 → 시계 90° = (x,y)→(n-1-y, x).
  function shMove(n, p, i) {
    var x = i % n, y = (i - x) / n, nx = x, ny = y;
    if (p === 'R') { nx = n - 1 - y; ny = x; }
    else if (p === 'L') { nx = y; ny = n - 1 - x; }
    else if (p === 'H') { nx = n - 1 - x; ny = n - 1 - y; }
    else if (p === 'MX') nx = n - 1 - x;
    else if (p === 'MY') ny = n - 1 - y;
    else if (p === 'SR') nx = (x + 1) % n;
    else if (p === 'SL') nx = (x + n - 1) % n;
    else if (p === 'SD') ny = (y + 1) % n;
    else if (p === 'SU') ny = (y + n - 1) % n;
    return ny * n + nx;
  }
  function shStep(f, p) {
    if (p === 'INV') return { n: f.n, c: f.c.map(function (v) { return 1 - v; }), m: f.m };
    var c = [];
    for (var i = 0; i < f.c.length; i++) c[shMove(f.n, p, i)] = f.c[i];
    return { n: f.n, c: c, m: f.m < 0 ? -1 : shMove(f.n, p, f.m) };
  }
  function shRun(f, ps) { for (var i = 0; i < ps.length; i++) f = shStep(f, ps[i]); return f; }
  function shKey(f) { return f.c.join('') + '|' + f.m; }
  function shSVG(f) {
    var n = f.n, P = 6, cs = 88 / n, r = '';
    for (var i = 0; i < n * n; i++) {
      var x = P + (i % n) * cs, y = P + Math.floor(i / n) * cs;
      r += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + cs.toFixed(1) + '" height="' + cs.toFixed(1) + '" fill="' + (f.c[i] ? '#2a3057' : '#fff') + '" stroke="#2a3057" stroke-width="1.6"/>';
    }
    if (f.m >= 0) {
      var mx = P + (f.m % n + 0.5) * cs, my = P + (Math.floor(f.m / n) + 0.5) * cs;
      r += '<circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="' + (cs * 0.27).toFixed(1) + '" fill="#f5a524" stroke="#fff" stroke-width="1.6"/>';
    }
    return '<svg class="cellsvg" viewBox="0 0 100 100">' + r + '</svg>';
  }
  var SH_NAME = {
    R: ['시계 방향 90° 회전', 'rotate 90° clockwise'], L: ['시계 반대 방향 90° 회전', 'rotate 90° counter-clockwise'],
    H: ['180° 회전', 'rotate 180°'], MX: ['좌우 대칭', 'mirror left–right'], MY: ['상하 대칭', 'flip top–bottom'],
    INV: ['색 반전', 'invert colors'], SR: ['오른쪽으로 한 칸 밀기', 'shift one cell right'], SL: ['왼쪽으로 한 칸 밀기', 'shift one cell left'],
    SD: ['아래로 한 칸 밀기', 'shift one cell down'], SU: ['위로 한 칸 밀기', 'shift one cell up']
  };
  function shName(ps) {
    var en = LANG === 'en';
    return ps.map(function (p) { return SH_NAME[p][en ? 1 : 0]; }).join(en ? ', then ' : ' 후 ');
  }
  // 잘못 적용하기 쉬운 이웃 변환: 반대 방향·축 착각·회전↔대칭
  var SH_ALT = { R: ['L', 'H', 'MX'], L: ['R', 'H', 'MY'], H: ['R', 'L', 'MY'], MX: ['MY', 'R', 'H'], MY: ['MX', 'L', 'H'], INV: [],
    SR: ['SL', 'SD', 'MX'], SL: ['SR', 'SU', 'MX'], SD: ['SU', 'SR', 'MY'], SU: ['SD', 'SL', 'MY'] };

  function genShapes(d) {
    d = clamp(d, 1, 5);
    var n = (d === 1 || d === 3) ? 3 : d === 2 ? (ri(2) ? 3 : 4) : 4, N = n * n;
    var EASY = ['R', 'MX', 'MY', 'INV'];
    function randFig() {
      var idx = shuffle(iota(N)), k = n === 3 ? 3 + ri(3) : 5 + ri(4), c = [];
      for (var i = 0; i < N; i++) c[i] = 0;
      for (var j = 0; j < k; j++) c[idx[j]] = 1;
      return { n: n, c: c, m: useMark ? ri(N) : -1 };
    }
    function randRule(two) {
      if (!two) return [pick(d === 1 ? EASY : SH_PRIMS)];
      var a = pick(SH_PRIMS), b; do { b = pick(SH_PRIMS); } while (b === a);
      return [a, b];
    }
    // trans = [[from, to], ...] 를 모두 만족하는 한 원소 변환이 있나 (합성 규칙이 사실상 한 변환이면 거른다)
    function singleFits(trans) {
      return SH_PRIMS.some(function (p) { return trans.every(function (t) { return shKey(shStep(t[0], p)) === shKey(t[1]); }); });
    }
    function fits(ps, trans) { return trans.every(function (t) { return shKey(shRun(t[0], ps)) === shKey(t[1]); }); }

    for (var tries = 0; tries < 600; tries++) {
      var A, B, useMark = d >= 2 && ri(2) === 0;   // 표식은 문항 단위로(줄마다 있고 없고가 갈리지 않게)
      if (d <= 2) { A = randRule(false); B = A; }
      else if (d <= 4) { A = randRule(true); B = A; }
      else { A = randRule(ri(2) === 0); B = randRule(A.length === 1 || ri(2) === 0); }
      var rows = [];
      for (var r = 0; r < 3; r++) { var f0 = randFig(), f1 = shRun(f0, A); rows.push([f0, f1, shRun(f1, B)]); }
      var ans = rows[2][2], ak = shKey(ans);
      // 매 단계가 도형을 바꿈(항등 없음), 줄끼리는 겹치는 그림 없음. 대칭·색 반전·180°는 두 번이면 제자리라 셋째 칸=첫째 칸은 허용.
      var seen = {}, okAll = true;
      rows.forEach(function (row, ri2) {
        if (shKey(row[0]) === shKey(row[1]) || shKey(row[1]) === shKey(row[2])) okAll = false;
        if (d >= 3 && shKey(row[0]) === shKey(row[2])) okAll = false;   // 합성 단계에선 "첫 칸 베끼기"로 풀리면 안 됨
        row.forEach(function (f) { var k = shKey(f); if (seen[k] != null && seen[k] !== ri2) okAll = false; seen[k] = ri2; });
      });
      if (!okAll) continue;
      var step1 = rows.map(function (row) { return [row[0], row[1]]; });
      var step2 = [[rows[0][1], rows[0][2]], [rows[1][1], rows[1][2]]];
      // 유일성: 둘째 단계와 맞는 모든 후보가 ?에 같은 그림
      var c32 = rows[2][1], amb = false;
      for (var s = 0; s < SH_SPACE.length && !amb; s++) {
        if (fits(SH_SPACE[s], step2) && shKey(shRun(c32, SH_SPACE[s])) !== ak) amb = true;
      }
      if (amb) continue;
      if (d <= 4) {
        if (B.length === 2 && singleFits(step1.concat(step2))) continue;
      } else {
        if (A.length === 2 && singleFits(step1)) continue;
        if (B.length === 2 && singleFits(step2)) continue;
        if (fits(B, step1) || fits(A, step2)) continue;   // 두 단계가 눈에 띄게 달라야
        if (shKey(shRun(c32, A)) === ak) continue;
      }
      // 오답: 변환을 잘못 적용한 결과 — 빠뜨림·순서 바꿈·반대 방향/축 착각·두 번 적용·(d5) 첫 단계 변환 재사용
      var cand = [];
      if (B.length === 2) cand.push([B[0]], [B[1]], [B[1], B[0]]);
      if (d === 5) cand.push(A.slice());
      var subs = [];
      B.forEach(function (p, i) { SH_ALT[p].forEach(function (q) { var x = B.slice(); x[i] = q; subs.push(x); }); });
      cand = cand.concat(shuffle(subs));
      cand.push(B.concat(B));
      if (B.length === 1) cand = cand.concat(shuffle(SH_PRIMS.map(function (p) { return [p]; })));   // 다른 변환과 혼동
      var opts = [ans], keys = {}, kinds = [];
      keys[ak] = 1;
      cand.forEach(function (ps) {
        if (opts.length >= 5) return;
        var f = shRun(c32, ps), k = shKey(f);
        if (keys[k]) return;
        keys[k] = 1; opts.push(f); kinds.push(ps);
      });
      for (var g = 0; opts.length < 5 && g < 60; g++) {   // 모자라면 정답에서 한 칸만 다른 그림
        var cc = ans.c.slice(), t = ri(N); cc[t] = 1 - cc[t];
        var nf = { n: n, c: cc, m: ans.m }, nk = shKey(nf);
        if (!keys[nk]) { keys[nk] = 1; opts.push(nf); kinds.push(null); }
      }
      if (opts.length < 5) continue;

      var order = shuffle([0, 1, 2, 3, 4]);
      var shown = order.map(function (i) { return opts[i]; });
      var cells = '';
      for (var rr = 0; rr < 3; rr++) for (var c = 0; c < 3; c++) {
        cells += (rr === 2 && c === 2) ? '<div class="mx-cell mx-q">?</div>' : '<div class="mx-cell">' + shSVG(rows[rr][c]) + '</div>';
      }
      var en = LANG === 'en', nb = shName(B), na = shName(A);
      function q(nm) { return en ? '"' + nm + '"' : "'" + nm + "'"; }
      function qo(nm) { return q(nm) + josa(nm, '을', '를').slice(nm.length); }
      var lines = [];
      if (d <= 4) {
        lines.push(te('가로줄마다 왼쪽 칸에 ' + qo(nb) + ' 적용하면 바로 오른쪽 칸이 됩니다.',
          'In every row, the same change is applied each step to the right: ' + q(nb) + '.'));
        lines.push(te('셋째 줄 가운데 도형에 같은 변환을 적용한 도형이 정답입니다.', 'Apply it to the middle figure of the third row to get the answer.'));
      } else {
        lines.push(te('가로줄마다 첫째 칸에서 둘째 칸으로 갈 때는 ' + qo(na) + ', 둘째 칸에서 셋째 칸으로 갈 때는 ' + qo(nb) + ' 적용합니다.',
          'In every row, first→second is ' + q(na) + ' and second→third is ' + q(nb) + '.'));
        lines.push(te('셋째 줄 가운데 도형에 ' + qo(nb) + ' 적용한 도형이 정답입니다. 첫 단계의 ' + qo(na) + ' 그대로 쓰면 오답이 나옵니다.',
          'Apply ' + q(nb) + ' to the middle figure of the third row. Reusing the first step gives a wrong option.'));
      }
      if (B.length === 2 && kinds.some(function (k) { return k && k.length === 2 && k[0] === B[1] && k[1] === B[0]; })) {
        lines.push(te('순서를 바꿔 ' + qo(shName([B[1], B[0]])) + ' 적용하면 다른 도형이 나오니 순서를 지켜야 합니다.',
          'Swapping the order (' + shName([B[1], B[0]]) + ') gives a different figure, so keep the order.'));
      }
      if (A.concat(B).some(function (p) { return p.charAt(0) === 'S'; })) {
        lines.push(te('밀 때 끝을 넘은 칸은 반대쪽 끝으로 돌아옵니다.', 'When shifting, cells pushed past the edge wrap around to the other side.'));
      }
      var cat = function (p) { return p === 'INV' ? 'inv' : p.charAt(0) === 'S' ? 'shift' : p.charAt(0) === 'M' ? 'flip' : 'rot'; };
      var tag = d === 5 ? 'diff' : B.length === 2 ? 'combo' : cat(B[0]);
      return { type: 'shapes', difficulty: d, stemHTML: '<div class="mx-grid">' + cells + '</div>', options: shown.map(shSVG),
        answer: order.indexOf(0), tag: tag, explain: lines.join('\n') };
    }
    return genShapes(d === 1 ? 1 : d - 1);
  }

  // ── 디스패치 ──
  var GEN = { matrix: genMatrix, sequence: genSequence, odd: genOdd, calc: genCalc, data: genData, verbal: genVerbal, spatial: genSpatial, analytic: genAnalytic, coding: genCoding, diagram: genDiagram, figural: genFigural, schema: genSchema, shapes: genShapes };
  var MIXPOOL = null;   // 섞기(mixed) 대상 유형 제한 (null=전체). Stage 4에서 GSAT 유형으로 좁힘.
  function generate(type, difficulty, pref) {
    if (type === 'mixed' || !GEN[type]) type = pick(MIXPOOL && MIXPOOL.length ? MIXPOOL : Object.keys(GEN));
    var d = difficulty || 2, gen = GEN[type];
    if (pref) {   // 특정 세부패턴 집중 드릴: 요청 난이도 우선, 안 나오면 전 난이도 스윕(난이도에 막힌 패턴 대응)
      for (var i = 0; i < 80; i++) { var dd = i < 24 ? d : (1 + (i % 5)); var p = gen(dd); if (p.tag === pref) return p; }
    }
    return gen(d);
  }
  // 문항 n개 묶음 — 도식추리는 도식 하나를 n문항이 같이 쓴다(p.setId·p.setIdx). 다른 유형은 따로 n개.
  function generateSet(type, difficulty, n) {
    n = n || 4;
    if (type === 'schema') return genSchemaSet(difficulty || 2, n);
    var out = []; for (var i = 0; i < n; i++) out.push(generate(type, difficulty)); return out;
  }

  window.ENGINE = { generate: generate, generateSet: generateSet, setLang: function (l) { LANG = (l === 'en') ? 'en' : 'ko'; }, setMixPool: function (a) { MIXPOOL = a && a.slice(); }, setSeed: setSeed, ri: ri, VER: VER, types: ['matrix', 'sequence', 'odd', 'calc', 'data', 'verbal', 'spatial', 'analytic', 'coding', 'diagram', 'figural', 'schema', 'shapes'] };
})();
