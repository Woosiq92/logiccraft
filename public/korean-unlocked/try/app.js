/* Korean Unlocked — prototype. Pack → cards (unlock syllables) → quiz → result. */
(function () {
  var T = {
    en: { tag: 'One syllable opens many words.', unlocked: 'words unlocked', unlock: 'Unlock', again: 'Again', got: 'Got it',
      listen: 'Listen', native: 'Native Korean word, no hanja', loan: 'From English: ', rel: 'Same syllable, other words',
      qTitle: 'Guess this new word', qHint: 'You know', qFrom: 'You saw it in', right: 'Correct', means: 'It means: ', next: 'Next',
      today: 'words unlocked today', review: 'cards to review tomorrow', home: 'Back to packs',
      payT: 'Lifetime pass', payB: 'Every pack, including new ones, for one payment.', buy: 'Buy (not in prototype)', peek: 'Preview this pack', close: 'Close',
      soonT: 'This pack comes with the app', soonB: 'The app is still being made. Leave your email and we will write once, when it launches.', join: 'Tell me when it launches', more: 'Next 6 words',
      flag: { s: 'Same in Vietnamese', c: 'Similar in Vietnamese', f: 'Easy to confuse', x: 'Not used in Vietnamese' },
      reg: { c: 'Casual: friends, younger people', p: 'Polite: everyday', f: 'Formal: work, announcements', w: 'Written style' } },
    vi: { tag: 'Một âm tiết mở ra nhiều từ.', unlocked: 'từ đã mở khóa', unlock: 'Mở khóa', again: 'Xem lại', got: 'Đã nhớ',
      listen: 'Nghe', native: 'Từ thuần Hàn, không có chữ Hán', loan: 'Từ mượn tiếng Anh: ', rel: 'Từ khác có cùng âm tiết',
      qTitle: 'Đoán nghĩa từ mới', qHint: 'Bạn đã biết', qFrom: 'Bạn đã gặp trong từ', right: 'Đúng rồi', means: 'Nghĩa là: ', next: 'Tiếp',
      today: 'từ đã mở khóa hôm nay', review: 'thẻ cần ôn ngày mai', home: 'Về danh sách',
      payT: 'Gói trọn đời', payB: 'Tất cả các gói, cả gói mới sau này, chỉ trả một lần.', buy: 'Mua (chưa có trong bản thử)', peek: 'Xem thử gói này', close: 'Đóng',
      soonT: 'Gói này sẽ có trong ứng dụng', soonB: 'Ứng dụng đang được làm. Để lại email, chúng tôi sẽ báo một lần khi ra mắt.', join: 'Báo cho tôi khi ra mắt', more: '6 từ tiếp theo',
      flag: { s: 'Giống tiếng Việt', c: 'Gần giống tiếng Việt', f: 'Dễ nhầm', x: 'Tiếng Việt không dùng' },
      reg: { c: 'Thân mật: với bạn bè, người nhỏ tuổi hơn', p: 'Lịch sự: dùng hằng ngày', f: 'Trang trọng: công việc, thông báo', w: 'Văn viết' } },
  };
  var SESSION = 6, QUIZ = 3;
  // set only in the web trial (scripts/build-trial.js): { api, home, join }
  var TRIAL = DATA.trial;
  function ping(ev) {
    if (!TRIAL) return;
    try {
      if (sessionStorage.getItem('ku-' + ev)) return;
      sessionStorage.setItem('ku-' + ev, '1');
      fetch(TRIAL.api, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ t: 'visit', lang: lang, ref: ev + '|' + (sessionStorage.getItem('ku-ref') || '') }) }).catch(function () {});
    } catch (e) {}
  }

  // ---- data ----
  var POOL = {}, ROOT = {};
  window.ROOTS.forEach(function (r) {
    ROOT[r.h] = { ko: r.ko, hv: r.hv, en: r.en, vi: r.vi };
    r.w.forEach(function (w) { POOL[w.k] = w; });
  });
  function word(pw) {
    var w = Object.assign({ t: 's' }, POOL[pw.k] || {}, pw);
    return w;
  }
  DATA.packs.forEach(function (p) {
    p.words = p.words.map(word);
    p.words.forEach(function (w) { if (w.t === 's' && !POOL[w.k]) POOL[w.k] = w; });
  });
  function syl(ch) {
    if (ROOT[ch]) return ROOT[ch];
    var s = DATA.SY[ch];
    return s ? { ko: s[0], hv: s[1], en: s[2], vi: s[3] } : { ko: '?', hv: '?', en: '?', vi: '?' };
  }
  // quiz words: per pack, {k, c: hint syllable}; new words carry their own fields
  DATA.packs.forEach(function (p) { p.quiz.forEach(function (q) { if (!POOL[q.k]) POOL[q.k] = q; }); });
  var ALL = Object.keys(POOL).map(function (k) { return POOL[k]; });
  // related words: pack and quiz words come before the general pool
  var NEAR = {};
  DATA.packs.forEach(function (p) { p.words.concat(p.quiz).forEach(function (w) { NEAR[w.k] = 1; }); });

  // ---- state ----
  var lang = localStorage.getItem('ku-lang') || ((navigator.language || '').indexOf('vi') === 0 ? 'vi' : 'en');
  var prog = JSON.parse(localStorage.getItem('ku-progress') || '{}');
  var peek = {};
  var S = null; // session
  function t(k) { return T[lang][k]; }
  function mean(w) { return lang === 'vi' ? w.vi : w.en; }
  function saveProg() { localStorage.setItem('ku-progress', JSON.stringify(prog)); }
  function day(n) { var d = new Date(); d.setDate(d.getDate() + (n || 0)); return d.toISOString().slice(0, 10); }
  function known(k) { return prog[k] && prog[k].s === 'known'; }
  function locked(p) { return DATA.free.indexOf(p.id) < 0 && !peek[p.id]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var app = document.getElementById('app'), sheet = document.getElementById('sheet');

  function say(text) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 0.9;
    var v = speechSynthesis.getVoices().filter(function (x) { return /^ko/.test(x.lang); })[0];
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  // ---- home ----
  function home() {
    S = null;
    var n = Object.keys(prog).filter(known).length;
    app.innerHTML =
      '<div class="top">' + (TRIAL ? '<a class="logo" href="' + TRIAL.home + '">' : '<div class="logo">') + 'Korean <b>Unlocked</b>' + (TRIAL ? '</a>' : '</div>') +
      '<div class="lang"><button data-l="en" class="' + (lang === 'en' ? 'on' : '') + '">EN</button><button data-l="vi" class="' + (lang === 'vi' ? 'on' : '') + '">VI</button></div></div>' +
      '<p class="tag">' + t('tag') + '</p>' +
      '<div class="stat"><span class="big">' + n + '</span><span>' + t('unlocked') + '</span></div>' +
      '<div class="packs">' + DATA.packs.map(function (p) {
        var k = p.words.filter(function (w) { return known(w.k); }).length;
        return '<button class="pack" data-p="' + p.id + '"><span class="ic">' + p.icon + '</span><span class="nm">' + esc(p[lang]) +
          '<div class="bar"><i style="width:' + Math.round(100 * k / (p.n || p.words.length)) + '%"></i></div></span>' +
          '<span class="ct">' + k + '/' + (p.n || p.words.length) + '</span>' + (locked(p) ? '<span class="lock">🔒</span>' : '') + '</button>';
      }).join('') + '</div>';
    app.querySelectorAll('[data-l]').forEach(function (b) { b.onclick = function () { lang = b.dataset.l; localStorage.setItem('ku-lang', lang); home(); }; });
    app.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { openPack(b.dataset.p); }; });
  }

  function openPack(id) {
    var p = DATA.packs.filter(function (x) { return x.id === id; })[0];
    if (locked(p)) return paywall(p);
    var today = day();
    var q = p.words.filter(function (w) { return !known(w.k) || prog[w.k].d <= today; });
    if (!q.length) q = p.words.slice();
    S = { p: p, cards: q.slice(0, SESSION), i: 0, open: false, got: [], again: [] };
    card();
  }

  // ---- card ----
  function hl(sentence, k) {
    var stem = k.split(' ')[0];
    var i = sentence.indexOf(stem);
    if (i < 0) return esc(sentence);
    return esc(sentence.slice(0, i)) + '<mark>' + esc(stem) + '</mark>' + esc(sentence.slice(i + stem.length));
  }
  function related(w) {
    var chars = w.h.split('');
    return ALL.filter(function (x) { return x.k !== w.k && chars.some(function (c) { return x.h.indexOf(c) >= 0; }); })
      .sort(function (a, b) { return (known(b.k) ? 2 : 0) + (NEAR[b.k] || 0) - (known(a.k) ? 2 : 0) - (NEAR[a.k] || 0); }).slice(0, 4);
  }
  function dots(total, i) {
    var h = '';
    for (var j = 0; j < total; j++) h += '<i class="' + (j < i ? 'done' : j === i ? 'now' : '') + '"></i>';
    return '<div class="dots">' + h + '</div>';
  }
  function card() {
    var w = S.cards[S.i];
    var body = '';
    if (S.open) {
      body += '<p class="mean">' + esc(mean(w)) + '</p>';
      if (w.t === 's') {
        if (lang === 'vi') body += '<p class="hv">Hán Việt: <b>' + esc(w.hv || w.h.split('').map(function (c) { return syl(c).hv; }).join(' ')) + '</b> ' + (w.m ? '<span class="flag ' + w.m + '">' + t('flag')[w.m] + '</span>' : '') + '</p>';
        body += '<div class="syls">' + w.h.split('').map(function (c) {
          var s = syl(c);
          return '<div class="syl"><div class="c">' + c + '</div><div class="s">' + esc(s.ko) + (lang === 'vi' ? ' · ' + esc(s.hv) : '') + '</div><div class="m">' + esc(lang === 'vi' ? s.vi : s.en) + '</div></div>';
        }).join('<span class="plus">+</span>') + '</div>';
        var rel = related(w);
        if (rel.length) body += '<div class="rel"><h4>' + t('rel') + '</h4><ul>' + rel.map(function (x) {
          var h = x.h.split('').map(function (c) { return w.h.indexOf(c) >= 0 ? '<mark>' + c + '</mark>' : c; }).join('');
          return '<li><span class="ko">' + esc(x.k) + '</span><span class="h">' + h + '</span><span>' + esc(mean(x)) + '</span></li>';
        }).join('') + '</ul></div>';
      } else {
        body += '<p class="note">' + (w.t === 'l' ? t('loan') + esc(w.src) : t('native')) + '</p>';
      }
    }
    app.innerHTML =
      '<div class="top"><button class="back" aria-label="back">←</button>' + dots(S.cards.length, S.i) + '<span style="width:44px"></span></div>' +
      '<div class="card" id="card">' +
      '<div class="word ko">' + esc(w.k) + '</div>' +
      '<div class="pron">' + (w.pr ? '<span class="ko">[' + esc(w.pr) + ']</span> ' : '') + esc(w.rr) + '</div>' +
      '<div class="hanja ko">' + (S.open && w.t === 's' ? esc(w.h) : '') + '</div>' +
      '<button class="say" id="say">🔊 ' + t('listen') + '</button>' +
      '<div class="ex ko">' + hl(w.ex[0], w.k) + (S.open ? '<div class="tr">' + esc(lang === 'vi' ? w.ex[2] : w.ex[1]) + '</div>' : '') + '<div class="reg ' + w.r + '">' + t('reg')[w.r] + '</div></div>' +
      body + '<div class="spacer"></div></div>' +
      (S.open ? '<div class="two"><button class="again" id="again">← ' + t('again') + '</button><button class="got" id="got">' + t('got') + ' →</button></div>'
              : '<button class="main y" id="open">' + t('unlock') + '</button>');
    app.querySelector('.back').onclick = home;
    document.getElementById('say').onclick = function () { say(w.k + '. ' + w.ex[0]); };
    if (!S.open) { document.getElementById('open').onclick = function () { ping('try-start'); S.open = true; card(); }; return; }
    document.getElementById('again').onclick = function () { decide(false); };
    document.getElementById('got').onclick = function () { decide(true); };
    swipe(document.getElementById('card'));
  }
  function swipe(el) {
    var x0 = null, dx = 0;
    el.addEventListener('pointerdown', function (e) { x0 = e.clientX; dx = 0; el.style.transition = 'none'; });
    el.addEventListener('pointermove', function (e) { if (x0 === null) return; dx = e.clientX - x0; el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 30 + 'deg)'; });
    function end() { if (x0 === null) return; x0 = null; el.style.transition = ''; if (Math.abs(dx) > 90) decide(dx > 0); else el.style.transform = ''; }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function decide(ok) {
    var w = S.cards[S.i];
    prog[w.k] = { s: ok ? 'known' : 'again', d: day(ok ? 3 : 1) };
    saveProg();
    (ok ? S.got : S.again).push(w);
    S.i++; S.open = false;
    if (S.i < S.cards.length) return card();
    S.quiz = buildQuiz(); S.qi = 0;
    S.quiz.length ? quiz() : result();
  }

  // ---- quiz ----
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function buildQuiz() {
    var seen = {}, now = {}, before = {};
    function mark(to, w) { if (w.t === 's') w.h.split('').forEach(function (c) { to[c] = 1; }); }
    S.cards.forEach(function (w) { seen[w.k] = 1; mark(now, w); });
    S.p.words.forEach(function (w) { if (known(w.k)) mark(before, w); });
    var list = shuffle(S.p.quiz.filter(function (q) { return !seen[q.k]; }));
    // today's syllables first, then syllables learned earlier in this pack
    var cand = list.filter(function (q) { return now[q.c]; }).concat(list.filter(function (q) { return !now[q.c] && before[q.c]; }));
    var near = S.p.quiz.map(function (q) { return POOL[q.k]; }).concat(S.p.words.filter(function (w) { return w.t === 's'; }));
    return cand.slice(0, QUIZ).map(function (q) {
      var x = POOL[q.k], used = {};
      used[mean(x)] = 1;
      // wrong answers: same theme, never sharing the hint syllable or a meaning
      var wrong = shuffle(near.slice()).filter(function (y) {
        if (y.k === x.k || y.h.indexOf(q.c) >= 0 || used[mean(y)]) return false;
        return (used[mean(y)] = 1);
      }).slice(0, 3);
      var from = S.cards.concat(S.p.words.filter(function (w) { return known(w.k); })).filter(function (w) { return w.t === 's' && w.h.indexOf(q.c) >= 0; })[0];
      return { w: x, c: q.c, from: from.k, opts: shuffle([x].concat(wrong)) };
    });
  }
  function sylHint(c) {
    var s = syl(c);
    return t('qHint') + ' <b class="ko">' + c + '</b> (' + esc(s.ko) + (lang === 'vi' ? ', Hán Việt: <b>' + esc(s.hv) + '</b>' : '') + ') = <b>' + esc(lang === 'vi' ? s.vi : s.en) + '</b>';
  }
  // the hint would spell out part of the answer: show where the syllable was seen instead, and its meaning after answering
  function leaks(q) {
    var s = syl(q.c), tok = function (x) { return x.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean); };
    var ans = tok(mean(q.w));
    return lang === 'vi' && tok(s.vi + ' ' + s.hv).some(function (x) { return ans.indexOf(x) >= 0; });
  }
  function quiz() {
    var q = S.quiz[S.qi], s = syl(q.c);
    var h = q.w.h.split('').map(function (c) { return c === q.c ? '<mark>' + c + '</mark>' : c; }).join('');
    app.innerHTML =
      '<div class="top"><button class="back" aria-label="back">←</button>' + dots(S.quiz.length, S.qi) + '<span style="width:44px"></span></div>' +
      '<div class="card q"><p class="hint">' + t('qTitle') + '</p>' +
      '<div class="word ko">' + esc(q.w.k) + '</div><div class="hanja ko ex" style="background:none">' + h + '</div>' +
      '<p class="hint" id="hint">' + (leaks(q) ? '<b class="ko">' + q.c + '</b> (' + esc(s.ko) + '). ' + t('qFrom') + ' <b class="ko">' + esc(q.from) + '</b>' : sylHint(q.c)) + '</p>' +
      '<div class="opts">' + q.opts.map(function (o, i) { return '<button class="opt" data-i="' + i + '">' + esc(mean(o)) + '</button>'; }).join('') + '</div>' +
      '<p class="hint" id="fb"></p><div class="spacer"></div></div>' +
      '<button class="main" id="next" hidden>' + t('next') + '</button>';
    app.querySelector('.back').onclick = home;
    var done = false;
    app.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () {
        if (done) return; done = true;
        var pick = q.opts[+b.dataset.i], ok = pick === q.w;
        app.querySelectorAll('.opt').forEach(function (x) { if (q.opts[+x.dataset.i] === q.w) x.classList.add('ok'); });
        if (!ok) b.classList.add('no');
        document.getElementById('fb').textContent = ok ? t('right') : t('means') + mean(q.w);
        document.getElementById('hint').innerHTML = sylHint(q.c);
        say(q.w.k);
        document.getElementById('next').hidden = false;
      };
    });
    document.getElementById('next').onclick = function () { S.qi++; S.qi < S.quiz.length ? quiz() : result(); };
  }

  // ---- result ----
  function result() {
    var tomorrow = day(1);
    var due = Object.keys(prog).filter(function (k) { return prog[k].d <= tomorrow; }).length;
    app.innerHTML = '<div class="res"><div class="big">' + S.got.length + '</div><p>' + t('today') + '</p><p>' + due + ' ' + t('review') + '</p></div>' +
      '<div class="spacer"></div>' + (TRIAL ? '<a class="main y" href="' + TRIAL.join + '">' + t('join') + '</a><button class="main" id="more">' + t('more') + '</button><button class="sub" id="home">' : '<button class="main" id="home">') + t('home') + '</button>';
    document.getElementById('home').onclick = home;
    if (!TRIAL) return;
    ping('try-finish');
    var id = S.p.id, more = document.getElementById('more');
    if (S.p.words.every(function (w) { return known(w.k); })) more.remove(); else more.onclick = function () { openPack(id); };
  }

  // ---- paywall ----
  function paywall(p) {
    if (TRIAL) {
      ping('try-lock-' + p.id);
      sheet.innerHTML = '<div class="in"><h3>' + p.icon + ' ' + t('soonT') + '</h3><p>' + t('soonB') + '</p>' +
        '<a class="main y" href="' + TRIAL.join + '">' + t('join') + '</a><button class="sub" id="close">' + t('close') + '</button></div>';
      sheet.hidden = false;
      document.getElementById('close').onclick = function () { sheet.hidden = true; };
      return;
    }
    sheet.innerHTML = '<div class="in"><h3>🔓 ' + t('payT') + '</h3><p>' + t('payB') + '</p>' +
      '<p>' + DATA.packs.map(function (x) { return x.icon + ' ' + esc(x[lang]); }).join('<br>') + '</p>' +
      '<button class="main" disabled>' + t('buy') + '</button>' +
      '<button class="sub" id="peek">' + t('peek') + '</button><button class="sub" id="close">' + t('close') + '</button></div>';
    sheet.hidden = false;
    document.getElementById('close').onclick = function () { sheet.hidden = true; };
    document.getElementById('peek').onclick = function () { sheet.hidden = true; peek[p.id] = 1; openPack(p.id); };
  }

  home();
  if (window.speechSynthesis) speechSynthesis.getVoices();
  if (!TRIAL && 'serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
