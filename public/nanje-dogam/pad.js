/* 난제도감 — 풀이 노트 (문제 상세 화면 아래).
 * 세 가지: 손글씨(모눈 위에 펜), 수식($…$ 를 KaTeX 로 렌더), 계산(일부 문제만, 작은 경우를 직접 돌려 봄).
 * 기록은 이 기기에만 남는다. 손글씨 획은 IndexedDB, 수식 글은 app 의 state(localStorage).
 * 손글씨를 획(점 배열)으로 저장하는 이유: 되돌리기가 획 하나 빼기로 끝나고, 그림 파일보다 훨씬 작다.
 */
(function () {
  'use strict';

  var W = 1200, H = 900;           // 손글씨 캔버스의 고정 좌표계. 화면 크기와 무관하게 같은 획이 같은 자리에 온다.
  var PEN = 5, ERASER = 32;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // ── IndexedDB (손글씨 획) ──
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('nanje-dogam', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('ink'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction('ink', mode), q = fn(tx.objectStore('ink'));
        tx.oncomplete = function () { res(q && q.result); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  var toHost = function () {};   // 슥터디 안이면 app.js 가 useHost 로 바꾼다
  function useHost(fn, ink) { toHost = fn; Object.keys(ink).forEach(function (id) { inkCache[id] = ink[id]; }); }
  var inkCache = {};   // pid → 획 배열. render() 가 화면을 통째로 다시 그려도 깜빡이지 않게.
  function inkGet(pid) {
    if (inkCache[pid]) return Promise.resolve(inkCache[pid]);
    return idb('readonly', function (s) { return s.get(pid); })
      .then(function (v) { inkCache[pid] = v || []; return inkCache[pid]; })
      .catch(function () { return inkCache[pid] = []; });
  }
  function inkPut(pid, strokes) {
    inkCache[pid] = strokes;
    toHost({ nanje: 'ink', id: pid, data: strokes });
    return idb('readwrite', function (s) { s.put(strokes, pid); })
      .catch(function (e) { console.warn('손글씨 저장 실패:', e && e.message); });
  }

  // ── 계산 (작은 경우 직접 돌려 보기) ──
  function sieve(n) {
    var c = new Uint8Array(n + 1); c[0] = c[1] = 1;
    for (var i = 2; i * i <= n; i++) if (!c[i]) for (var j = i * i; j <= n; j += i) c[j] = 1;
    return c;   // c[k] === 0 이면 소수
  }
  function primesUpTo(n) { var c = sieve(n), out = []; for (var i = 2; i <= n; i++) if (!c[i]) out.push(i); return out; }
  function num(s, lo, hi) {
    var v = Number(String(s).replace(/[,\s]/g, ''));
    if (!Number.isInteger(v) || v < lo || v > hi) throw new Error(lo.toLocaleString() + ' 이상 ' + hi.toLocaleString() + ' 이하의 정수를 넣어 주세요.');
    return v;
  }
  function isqrtBig(n) {
    if (n < 2n) return n;
    // 뉴턴법. Number 로 근사하면 큰 수(400! 등)에서 Infinity 가 되어 쓸 수 없다.
    var x = 1n << BigInt((n.toString(2).length >> 1) + 1), y = (x + n / x) / 2n;   // 출발값은 √n 보다 크게
    while (y < x) { x = y; y = (x + n / x) / 2n; }
    return x;
  }
  function fmt(n) { return Number(n).toLocaleString(); }

  var CALC = {
    collatz: {
      label: '시작 수 n', ph: '27', run: function (s) {
        var t = String(s).replace(/[,\s]/g, '');
        if (!/^\d{1,30}$/.test(t) || t === '0') throw new Error('1 이상의 자연수를 넣어 주세요(30자리까지).');
        var n = BigInt(t), max = n, steps = 0, path = [n];
        while (n !== 1n && steps < 100000) {
          n = n % 2n === 0n ? n / 2n : 3n * n + 1n; steps++;
          if (n > max) max = n;
          if (path.length < 40) path.push(n);
        }
        return (n === 1n ? steps + '번 만에 1에 도착했습니다.' : '100,000번 안에 1에 닿지 않았습니다.')
          + '\n가장 높이 올라간 값: ' + max.toLocaleString()
          + '\n처음 경로: ' + path.join(' → ') + (steps >= 40 ? ' → …' : '');
      }
    },
    goldbach: {
      label: '짝수 n (4 ~ 20,000,000)', ph: '100', run: function (s) {
        var n = num(s, 4, 2e7);
        if (n % 2) throw new Error('짝수를 넣어 주세요.');
        var c = sieve(n), cnt = 0, first = [];
        for (var p = 2; p <= n / 2; p++) if (!c[p] && !c[n - p]) { cnt++; if (first.length < 6) first.push(p + ' + ' + (n - p)); }
        return 'n = ' + fmt(n) + ' 을 두 소수의 합으로 쓰는 방법: ' + fmt(cnt) + '가지\n' + first.join('\n') + (cnt > 6 ? '\n…' : '');
      }
    },
    twin_prime: {
      label: '어디까지 셀까 (N ≤ 20,000,000)', ph: '1000', run: function (s) {
        var N = num(s, 5, 2e7), c = sieve(N), cnt = 0, last = null;
        for (var p = 3; p + 2 <= N; p += 2) if (!c[p] && !c[p + 2]) { cnt++; last = p; }
        return fmt(N) + ' 이하 쌍둥이 소수 쌍: ' + fmt(cnt) + '개' + (last ? '\n가장 큰 쌍: (' + fmt(last) + ', ' + fmt(last + 2) + ')' : '');
      }
    },
    legendre: {
      label: 'n (1 ~ 1,000,000)', ph: '10', run: function (s) {
        var n = num(s, 1, 1e6), lo = n * n, hi = (n + 1) * (n + 1);
        var mark = new Uint8Array(hi - lo + 1), ps = primesUpTo(n + 1);
        ps.forEach(function (p) {
          for (var k = Math.max(p * p, Math.ceil(lo / p) * p); k <= hi; k += p) mark[k - lo] = 1;
        });
        var found = [];
        for (var k = lo + 1; k < hi; k++) if (!mark[k - lo]) found.push(k);
        return fmt(lo) + ' < p < ' + fmt(hi) + ' 인 소수 p: ' + fmt(found.length) + '개'
          + (found.length ? '\n가장 작은 것 ' + fmt(found[0]) + ', 가장 큰 것 ' + fmt(found[found.length - 1]) : '');
      }
    },
    n2plus1: {
      label: '어디까지 볼까 (N ≤ 50,000)', ph: '100', run: function (s) {
        var N = num(s, 1, 50000), ps = primesUpTo(N + 1), cnt = 0, first = [];
        for (var n = 1; n <= N; n++) {
          var m = n * n + 1, prime = true;
          for (var i = 0; i < ps.length && ps[i] * ps[i] <= m; i++) if (m % ps[i] === 0) { prime = false; break; }
          if (prime) { cnt++; if (first.length < 12) first.push(n + '²+1=' + m); }
        }
        return 'n ≤ ' + fmt(N) + ' 에서 n²+1 이 소수인 n: ' + fmt(cnt) + '개\n' + first.join(', ') + (cnt > 12 ? ', …' : '');
      }
    },
    erdos_straus: {
      label: 'n (2 ~ 1,000,000)', ph: '13', run: function (s) {
        var n = BigInt(num(s, 2, 1e6)), budget = 400000;
        for (var x = (n + 3n) / 4n + ((n % 4n === 0n) ? 1n : 0n); x <= (3n * n + 3n) / 4n; x++) {
          var a = 4n * x - n, b = n * x;               // 4/n − 1/x = a/b
          if (a <= 0n) continue;
          var y0 = b / a + 1n; if (y0 < x) y0 = x;
          for (var y = y0; y <= 2n * b / a; y++) {
            if (--budget < 0) return '탐색 한도 안에서 찾지 못했습니다. 없다는 뜻은 아닙니다.';
            var d = a * y - b;
            if (d > 0n && (b * y) % d === 0n) {
              return '4/' + n + ' = 1/' + x + ' + 1/' + y + ' + 1/' + (b * y / d);
            }
          }
        }
        return '탐색 한도 안에서 찾지 못했습니다. 없다는 뜻은 아닙니다.';
      }
    },
    brocard: {
      label: 'n 을 어디까지 (≤ 400)', ph: '50', run: function (s) {
        var N = num(s, 1, 400), f = 1n, hits = [];
        for (var n = 1; n <= N; n++) {
          f *= BigInt(n);
          var r = isqrtBig(f + 1n);
          if (r * r === f + 1n) hits.push(n + '! + 1 = ' + r + '²');
        }
        return 'n ≤ ' + N + ' 에서 n!+1 이 제곱수인 경우 ' + hits.length + '개\n' + hits.join('\n');
      }
    },
    sum_three_cubes: {
      label: 'k (1 ~ 1,000)', ph: '29', run: function (s) {
        var k = num(s, 1, 1000), B = 1000;
        if (k % 9 === 4 || k % 9 === 5) return '9로 나눈 나머지가 4나 5인 수는 세 세제곱수의 합으로 쓸 수 없다는 것이 증명되어 있습니다. (' + k + ' ÷ 9 의 나머지 ' + (k % 9) + ')';
        var found = [];
        for (var x = -B; x <= B && found.length < 3; x++) {
          for (var y = x; y <= B; y++) {
            var t = k - x * x * x - y * y * y, z = Math.round(Math.cbrt(t));
            if (z >= y && z * z * z === t) { found.push('(' + x + ')³ + (' + y + ')³ + (' + z + ')³'); if (found.length >= 3) break; }
          }
        }
        return found.length ? k + ' = \n' + found.join('\n') : '각 수의 크기가 1,000 이하인 범위에서 찾지 못했습니다. 더 큰 수가 필요할 수 있습니다.';
      }
    },
    mersenne_inf: {
      label: '소수 p (3 ~ 4,500)', ph: '127', run: function (s) {
        var p = num(s, 3, 4500), c = sieve(p);
        if (c[p]) throw new Error('지수 p 는 소수여야 합니다.');
        var M = (1n << BigInt(p)) - 1n, x = 4n;
        for (var i = 0; i < p - 2; i++) x = (x * x - 2n) % M;
        return '2^' + p + ' − 1 (' + fmt(M.toString().length) + '자리): ' + (x === 0n ? '소수입니다.' : '소수가 아닙니다.') + '\n뤼카–레머 판정법으로 계산했습니다.';
      }
    }
  };

  // ── 수식 글 렌더 ──
  var katexState = 0;   // 0 안 불렀음, 1 부르는 중, 2 준비됨
  function loadKatex(cb) {
    if (window.katex) { katexState = 2; cb(); return; }
    if (katexState === 1) { (loadKatex.q = loadKatex.q || []).push(cb); return; }
    katexState = 1; loadKatex.q = [cb];
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/katex/katex.min.css';
    document.head.appendChild(l);
    var sc = document.createElement('script'); sc.src = 'assets/katex/katex.min.js';
    sc.onload = function () { katexState = 2; loadKatex.q.forEach(function (f) { f(); }); };
    sc.onerror = function () { katexState = 0; };
    document.head.appendChild(sc);
  }
  function renderTex(src) {
    return String(src || '').split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/).map(function (part) {
      var disp = /^\$\$[^$]+\$\$$/.test(part), inl = !disp && /^\$[^$\n]+\$$/.test(part);
      if ((disp || inl) && window.katex) {
        return window.katex.renderToString(part.slice(disp ? 2 : 1, disp ? -2 : -1), { throwOnError: false, displayMode: disp });
      }
      return esc(part).replace(/\n/g, '<br>');
    }).join('');
  }
  var SNIP = [
    ['분수', '\\frac{a}{b}'], ['제곱', 'x^{2}'], ['아래 첨자', 'a_{n}'], ['√', '\\sqrt{x}'],
    ['≤', '\\le'], ['≠', '\\ne'], ['∑', '\\sum_{n=1}^{\\infty}'], ['∞', '\\infty'], ['π', '\\pi'],
  ];

  // ── 화면 ──
  function tabs(p) {
    var t = [{ k: 'ink', label: '손글씨' }, { k: 'tex', label: '수식' }];
    if (CALC[p.id]) t.push({ k: 'calc', label: '계산해 보기' });
    return t;
  }
  function curTab(p, state) {
    var k = state.padTab || 'ink';
    return tabs(p).some(function (t) { return t.k === k; }) ? k : 'ink';
  }

  function section(p, state) {
    var k = curTab(p, state);
    var h = '<h3 class="dsec">풀이 노트</h3><div class="pad">';
    h += '<div class="seg padseg">' + tabs(p).map(function (t) {
      return '<button data-pt="' + t.k + '"' + (t.k === k ? ' class="on"' : '') + '>' + t.label + '</button>';
    }).join('') + '</div>';
    if (k === 'ink') {
      h += '<div class="padtools">'
        + '<button class="ptool on" data-tool="p">펜</button><button class="ptool" data-tool="e">지우개</button>'
        + '<button class="ptool" id="padundo">되돌리기</button><button class="ptool" id="padclear">전부 지우기</button></div>'
        + '<canvas id="padink" class="padink" width="' + W + '" height="' + H + '" aria-label="손글씨 풀이 판"></canvas>';
    } else if (k === 'tex') {
      h += '<div class="padtools">' + SNIP.map(function (s, i) {
        return '<button class="ptool" data-snip="' + i + '">' + esc(s[0]) + '</button>';
      }).join('') + '</div>';
      h += '<textarea id="padtex" class="padtex" aria-label="수식 풀이" rows="6" placeholder="예: $a^2+b^2=c^2$ 이면 $c$ 는 빗변이다.">'
        + esc((state.tex || {})[p.id] || '') + '</textarea>';
      h += '<div id="padprev" class="padprev" aria-live="polite"></div>';
      h += '<p class="note">$ 와 $ 사이에 쓴 부분이 수식으로 바뀝니다. 한 줄 가운데에 크게 놓으려면 $$ 로 감쌉니다.</p>';
    } else {
      var C = CALC[p.id];
      h += '<label class="wslabel" for="padn">' + esc(C.label) + '</label>'
        + '<div class="padcalc"><input id="padn" inputmode="numeric" autocomplete="off" value="' + esc(C.ph) + '" />'
        + '<button class="btn" id="padrun">계산</button></div>'
        + '<pre id="padout" class="padout" aria-live="polite"></pre>'
        + '<p class="note">작은 수에서 모두 맞아도 증명이 되지는 않습니다. 메르텐스 추측은 아주 큰 수에서 처음 반례가 나왔습니다.</p>';
    }
    h += '<p class="note">풀이 노트는 이 기기에만 저장되고 어디로도 보내지 않습니다.</p></div>';
    return h;
  }

  function bind(p, state, save, render) {
    document.querySelectorAll('.padseg button').forEach(function (b) {
      b.addEventListener('click', function () { state.padTab = b.getAttribute('data-pt'); save(); render(); });
    });
    var k = curTab(p, state);
    if (k === 'ink') bindInk(p);
    else if (k === 'tex') bindTex(p, state, save);
    else bindCalc(p);
  }

  function bindInk(p) {
    var cv = document.getElementById('padink');
    if (!cv) return;
    var ctx = cv.getContext('2d'), strokes = [], hist = [], tool = 'p', cur = null, sawPen = false;
    function style(m) {
      ctx.globalCompositeOperation = m === 'e' ? 'destination-out' : 'source-over';
      ctx.lineWidth = m === 'e' ? ERASER : PEN;
      ctx.strokeStyle = '#1b2633'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    }
    function drawStroke(s) {
      var a = s.pts; style(s.m);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]);
      if (a.length === 2) ctx.lineTo(a[0] + 0.1, a[1]);
      for (var i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]);
      ctx.stroke();
    }
    function redraw() { ctx.clearRect(0, 0, W, H); strokes.forEach(drawStroke); }
    function pt(e) {
      var r = cv.getBoundingClientRect();
      return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)];
    }
    inkGet(p.id).then(function (s) { strokes = s.slice(); redraw(); });

    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen') sawPen = true;
      if (sawPen && e.pointerType === 'touch') return;   // 펜을 쓰는 중이면 손바닥 닿음은 무시
      cv.setPointerCapture(e.pointerId);
      cur = { m: tool, pts: pt(e) };
      drawStroke(cur);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (!evs.length) evs = [e];
      style(cur.m); ctx.beginPath();
      var a = cur.pts; ctx.moveTo(a[a.length - 2], a[a.length - 1]);
      evs.forEach(function (ev) { var q = pt(ev); a.push(q[0], q[1]); ctx.lineTo(q[0], q[1]); });
      ctx.stroke();
    });
    function end() {
      if (!cur) return;
      hist.push(strokes.slice()); if (hist.length > 60) hist.shift();
      strokes.push(cur); cur = null;
      inkPut(p.id, strokes.slice());   // 획을 마칠 때마다 바로 저장
    }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    document.querySelectorAll('[data-tool]').forEach(function (b) {
      b.addEventListener('click', function () {
        tool = b.getAttribute('data-tool');
        document.querySelectorAll('[data-tool]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    document.getElementById('padundo').addEventListener('click', function () {
      if (hist.length) strokes = hist.pop();
      else if (strokes.length) strokes = strokes.slice(0, -1);   // 다시 열었을 때는 이력이 없으니 마지막 획을 뺀다
      else return;
      redraw(); inkPut(p.id, strokes.slice());
    });
    var clr = document.getElementById('padclear');
    clr.addEventListener('click', function () {
      if (!clr.getAttribute('data-armed')) {
        clr.setAttribute('data-armed', '1'); clr.textContent = '한 번 더 누르면 지웁니다';
        return;
      }
      clr.removeAttribute('data-armed'); clr.textContent = '전부 지우기';
      if (!strokes.length) return;
      hist.push(strokes.slice()); strokes = []; redraw(); inkPut(p.id, []);
    });
  }

  function bindTex(p, state, save) {
    var ta = document.getElementById('padtex'), pv = document.getElementById('padprev');
    if (!ta) return;
    function paint() { pv.innerHTML = renderTex(ta.value); pv.hidden = !ta.value.trim(); }
    paint();
    loadKatex(paint);
    ta.addEventListener('input', function () {
      if (!state.tex) state.tex = {};
      state.tex[p.id] = ta.value; save(); paint();
    });
    document.querySelectorAll('[data-snip]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = SNIP[+b.getAttribute('data-snip')][1];
        var a = ta.selectionStart, z = ta.selectionEnd, v = ta.value;
        var inMath = (v.slice(0, a).match(/\$/g) || []).length % 2 === 1;
        var ins = inMath ? s : (v.charAt(a - 1) === '$' ? ' $' : '$') + s + '$';
        ta.value = v.slice(0, a) + ins + v.slice(z);
        var at = a + ins.length - (inMath ? 0 : 1);
        ta.focus(); ta.setSelectionRange(at, at);
        ta.dispatchEvent(new Event('input'));
      });
    });
  }

  function bindCalc(p) {
    var C = CALC[p.id], inp = document.getElementById('padn'), out = document.getElementById('padout');
    function run() {
      out.textContent = '계산 중…';
      setTimeout(function () {   // 글자가 먼저 바뀌어 보이게 한 박자 쉰다
        try { out.textContent = C.run(inp.value); }
        catch (e) { out.textContent = e.message; }
      }, 20);
    }
    document.getElementById('padrun').addEventListener('click', run);
    run();   // 예시 값으로 한 번 돌려 둔다. 빈 상자보다 무엇을 하는 곳인지 바로 보인다
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
  }

  function clearAll() {
    inkCache = {};
    toHost({ nanje: 'inkclear' });
    return idb('readwrite', function (s) { s.clear(); }).catch(function () {});
  }

  window.Pad = { section: section, bind: bind, clearAll: clearAll, useHost: useHost, CALC: CALC };
})();
