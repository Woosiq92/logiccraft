// 시험별 칼럼(/[exam]/guide/) 공통 정보. 학습 페이지 /[exam]/ 의 색상·앱과 같다.
// categories 순서가 목록 페이지의 필터 순서다.
export const exams = {
  ncs: {
    name: '공기업 NCS', short: 'NCS', app: '데일리 NCS', color: '#1558b9', icon: '/icons/dailyncs.png',
    shot: '/screens/dailyncs/run.png', ios: 'https://apps.apple.com/kr/app/id6801173685',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.dailyncs',
    appLine: '문항 수와 제한 시간을 정해 회차별로 풀고, 문항별 풀이 시간과 기록 추이를 비교할 수 있어요.',
    categories: ['공부법', '의사소통', '수리', '문제해결', '자원관리', '정보·조직', '실전 전략'],
  },
  leet: {
    name: 'LEET 언어이해', short: 'LEET', app: '지도독해', color: '#6141c8', icon: '/icons/readmap.png',
    shot: '/study/map.jpg', ios: 'https://apps.apple.com/kr/app/id6839471117',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.readmap',
    appLine: '지문 속 개념과 관계를 지도로 정리하며 읽는 독해 훈련 앱이에요. LEET 언어이해 과정을 고를 수 있어요.',
    categories: ['공부법', '논증', '개념·관계', '지문 유형', '선지 판단', '실전 전략'],
  },
  gong9: {
    name: '9급 공무원 국어', short: '9급 국어', app: '지도독해', color: '#087667', icon: '/icons/readmap.png',
    shot: '/study/map.jpg', ios: 'https://apps.apple.com/kr/app/id6839471117',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.readmap',
    appLine: '지문 속 개념과 관계를 지도로 정리하며 읽는 독해 훈련 앱이에요. 9급 공무원 국어 과정을 고를 수 있어요.',
    categories: ['공부법', '독해 유형', '논리·추론', '글쓰기·구성', '실전 전략'],
  },
  suneung: {
    name: '수능 국어', short: '수능 국어', app: '지도독해', color: '#aa4d20', icon: '/icons/readmap.png',
    shot: '/study/map.jpg', ios: 'https://apps.apple.com/kr/app/id6839471117',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.readmap',
    appLine: '지문 속 개념과 관계를 지도로 정리하며 읽는 독해 훈련 앱이에요. 수능 국어 과정을 고를 수 있어요.',
    categories: ['공부법', '독서', '문학', '실전 전략'],
  },
  gsat: {
    name: 'GSAT 인적성', short: 'GSAT', app: '매트릭스 인적성', color: '#8c3481', icon: '/icons/matrixiq.png',
    shot: '/screens/matrixiq/question.png', ios: 'https://apps.apple.com/kr/app/id6785131602',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.matrixiq',
    appLine: '도형추리·수열·공간지각 같은 추론·수리 유형을 매일 한 사이클로 풀고 약점 유형을 진단해요. 유형 훈련과 진단은 무료예요. 모의고사는 1회 무료이고 이후에는 결제가 필요해요.',
    categories: ['공부법', '수리', '추리', '도형·공간', '실전 전략'],
  },
};

// 읽는 시간: 한국어 본문 약 500자/분
export const readMinutes = (text) => Math.max(1, Math.round(text.replace(/\s+/g, '').length / 500));

// 칼럼 틀에서만 쓰는 시험 목록. /psat/ 시험 페이지는 [exam].astro 의 catalog.psat 가 따로 만든다.
export const guideExams = {
  ...exams,
  psat: {
    name: '5급·7급 PSAT', short: 'PSAT', app: '데일리 PSAT', color: '#5041d8',
    icon: '/icons/psattriage.png', shot: '/screens/psattriage/solve.png',
    ios: 'https://apps.apple.com/kr/app/id6781955472',
    play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.psattriage',
    appLine: '문항별로 시간을 얼마나 썼는지, 어떤 문제를 넘겼는지 확인하고 내 풀이 습관을 점검하세요.',
    categories: ['분수 비교', '증가율 계산', '가중평균', '비중 계산', '배수 비교', '단위 환산', '할인 계산', '거리 계산', '명제 판단', '실전 전략'],
  },
};
