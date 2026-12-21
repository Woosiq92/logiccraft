// LogicCraft 방문·전환 이벤트.
// GA_ID 가 비어 있으면 외부로 아무것도 보내지 않고 window.dataLayer 에만 쌓는다.
// GA4 측정 ID(G-XXXX)를 넣으면 같은 이벤트가 GA4 로 간다. ?lc_debug=1 이면 콘솔에 찍는다.
(function () {
  var GA_ID = 'G-HBGF505VLT';
  var w = window, d = document, loc = location;
  var EXAMS = ['psat', 'ncs', 'leet', 'gong9', 'suneung', 'gsat'];
  var parts = loc.pathname.split('/').filter(Boolean);
  var exam = EXAMS.indexOf(parts[0]) >= 0 ? parts[0] : '';
  var pageType = !exam ? 'site'
    : parts.length === 1 ? 'exam_home'
    : parts[1] === 'guide' && parts.length === 2 ? 'guide_list'
    : parts[1] === 'guide' || /^guide-\d+\.html$/.test(parts[1]) ? 'guide'
    : 'exam_other';
  var debug = /[?&]lc_debug=1/.test(loc.search);

  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  if (GA_ID) {
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    d.head.appendChild(s);
    gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
    gtag('js', new Date());
    gtag('config', GA_ID, { exam: exam || 'none', page_type: pageType });
  }
  function send(name, params) {
    params = params || {};
    params.exam = params.exam || exam || 'none';
    params.page_type = pageType;
    if (GA_ID) gtag('event', name, params);
    else w.dataLayer.push({ event: name, params: params });
    if (debug) console.log('[lc]', name, params);
  }
  w.lcTrack = send;

  // 유입 경로: 검색엔진·AI 서비스·직접. 세션당 한 번.
  function source() {
    var u = new URLSearchParams(loc.search).get('utm_source') || '';
    var r = '';
    try { r = d.referrer ? new URL(d.referrer).hostname : ''; } catch (e) {}
    var h = (u + ' ' + r).toLowerCase();
    if (/chatgpt|openai/.test(h)) return 'chatgpt';
    if (/perplexity/.test(h)) return 'perplexity';
    if (/gemini\.google|bard\.google/.test(h)) return 'gemini';
    if (/copilot\.microsoft/.test(h)) return 'copilot';
    if (/naver/.test(h)) return 'naver';
    if (/(^|\.)bing\./.test(h) || /\bbing\b/.test(h)) return 'bing';
    if (/google\./.test(h)) return 'google';
    if (/daum|kakao/.test(h)) return 'daum';
    if (r && r !== loc.hostname) return 'other';
    if (u) return u.slice(0, 40);
    return r ? 'internal' : 'direct';
  }
  var key = 'lc_src';
  var src = '';
  try { src = sessionStorage.getItem(key) || ''; } catch (e) {}
  if (!src) {
    src = source();
    try { sessionStorage.setItem(key, src); } catch (e) {}
    send('traffic_source', { source: src, landing_page: loc.pathname });
  }

  if (pageType === 'exam_home') send('exam_page_view', { source: src });
  if (pageType === 'guide') send('guide_view', { guide: parts.slice(1).join('/'), source: src });
  if (pageType === 'guide_list') send('guide_list_view', { source: src });

  // 무료 훈련 시작·완료: 학습 화면(public/study/trial.js)이 study_event 를 보낸다.
  w.addEventListener('study_event', function (e) {
    var x = e.detail || {};
    if (['preview','copy','share','resume'].indexOf(x.action)>=0) send('practice_'+x.action,{exam:x.subject,source:src});
    if (x.action === 'start' || x.action === 'complete') send(x.action === 'complete' ? 'practice_complete' : 'practice_start', { exam: x.subject, source: src });
  });
  // 옛 PSAT 퀴즈(quiz.js)용
  w.addEventListener('lc:practice', function (e) {
    var x = e.detail || {};
    send(x.phase === 'complete' ? 'practice_complete' : 'practice_start', { mode: String(x.mode || ''), score: x.score, source: src });
  });

  // 스토어 링크에 출처를 붙인다. 설치 수는 스토어 콘솔에서 본다.
  // Apple: ct → App Store Connect 앱 분석 > 획득 > 캠페인 / Google: referrer=utm_* → Play Console 사용자 확보 소스
  var site = 'web-' + (exam || 'site') + '-' + (pageType === 'guide' || pageType === 'guide_list' ? 'guide' : pageType === 'exam_home' ? 'exam' : 'page');
  function tag(a) {
    if (a.hasAttribute('data-review') || a.dataset.lcTagged) return;
    try {
      var u = new URL(a.href);
      if (/apps\.apple\.com$/.test(u.hostname) && !u.searchParams.has('ct')) {
        u.searchParams.set('ct', (site + '-' + src).slice(0, 40));
        u.searchParams.set('mt', '8');
      } else if (/play\.google\.com$/.test(u.hostname) && !u.searchParams.has('referrer')) {
        u.searchParams.set('referrer', 'utm_source=logiccraft.co.kr&utm_medium=' + site + '&utm_campaign=' + (exam || 'site') + '&utm_term=' + src);
      } else return;
      a.href = u.toString();
      a.dataset.lcTagged = '1';
    } catch (err) {}
  }
  d.addEventListener('pointerdown', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a) tag(a);
  }, true);

  // 앱 스토어 링크 클릭. 실제 설치 수는 알 수 없으므로 클릭만 센다.
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    tag(a);
    var store = /apps\.apple\.com/.test(a.href) ? 'app_store' : /play\.google\.com/.test(a.href) ? 'google_play' : '';
    if (a.hasAttribute('data-review')) {send('review_click',{source:src});return;}
    if (store) send(store === 'app_store' ? 'app_store_click' : 'google_play_click', { link_url: a.href, source: src, placement: a.closest('#study-page')?'result':a.closest('#install')?'install':'other' });
    else if (a.dataset.track === 'practice_link') send('practice_link_click', { source: src });
  }, true);
})();
