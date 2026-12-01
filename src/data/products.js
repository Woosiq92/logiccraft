// 제품 데이터 — 단일 소스(single source of truth).
// 홈(index.astro)과 제품 목록(apps.astro)이 이 배열을 함께 import해 ProductCard로 렌더한다.
// 새 앱 추가 = 여기에 한 줄. 카드 마크업은 src/components/ProductCard.astro 한 곳에만 존재.
//   section: 'edu' | 'daily' → 카드 그리드. 'series' → 카운트용(카드는 Synergeion 타임라인에서 별도 렌더).
//   type: 'app'(ios/play) | 'web'(web). ios/play 가 null 이면 "(예정)" 버튼.
//   group(edu 전용): 'thinking'(어린이 사고력) | 'exam'(시험·자격) | 'practical'(실용·자기주도) → 홈 교육 하위 분류.
//   lab: true → 아직 다듬는 중인 웹 도구. 교육/일상 목록에서 빠지고 "실험실" 섹션으로 모임(홈·apps 공통).
export const products = [
  // Synergeion 시리즈 (카운트용 · 카드는 타임라인에서 렌더)
  { name: 'Synergeion Wonder', type: 'app', section: 'series' },
  { name: 'Synergeion Build', type: 'app', section: 'series' },
  // 교육
  { section: 'edu', group: 'exam', slug: 'psattriage', icon: 'psattriage', name: '데일리 PSAT', chip: 'PSAT·공시', type: 'app', desc: '기출 문제은행이 아니라, 시간배분·버리기·매몰비용을 측정하는 트리아지 트레이너. 자료·논리 감각을 단계로 훈련.', ios: 'https://apps.apple.com/kr/app/id6781955472', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.psattriage' },
  { section: 'edu', group: 'thinking', slug: 'robotrail', icon: 'robotrail', name: '로보트레일', chip: '컴퓨팅 사고력', type: 'app', desc: '코드 없이 명령 퍼즐로 코딩 사고력을 측정·훈련하는 앱. 학습 108판 + 측정 36문제 + 도전 모드.', ios: 'https://apps.apple.com/kr/app/id6764465655', play: 'https://play.google.com/store/apps/details?id=com.smartsikhye.robotrail' },
  { section: 'edu', group: 'practical', slug: 'science-club', icon: 'science-club', name: '과학자 클럽', chip: '과학', type: 'app', desc: '추측·발견·분기·회고 4단계로 매일 한 별씩 켜는 과학 사고 게임.', ios: 'https://apps.apple.com/kr/app/id6771675434', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.scienceclub' },
  { section: 'edu', group: 'exam', slug: 'certnote', icon: 'certnote', name: '모두의 자격증', chip: '자격증', type: 'app', desc: '82종 자격증의 정리 글·모의고사·암기카드를 잠금 없이. 매일 오늘의 훈련으로 점검하고 오답은 자동 복습. 광고는 있고, 원하면 한 번 결제로 없앨 수 있어요.', ios: 'https://apps.apple.com/kr/app/id6779944719', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.certnote' },
  { section: 'edu', group: 'thinking', slug: 'topbattle', icon: 'topbattle', name: '브레인블레이드', chip: '학습 배틀', type: 'app', desc: '팽이 배틀과 학습 퀴즈를 합친 두뇌 게임. 빠르고 정확하게 맞힐수록 강한 일격이 나가요. 구구단·영단어·한자·세계·바른말 5과목.', ios: 'https://apps.apple.com/kr/app/id6780302277', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.topbattle' },
  { section: 'edu', group: 'exam', slug: 'eduessay', icon: 'eduessay', name: '교논 트레이너', chip: '중등임용', type: 'app', desc: '중등임용 1교시 교육학 논술 올인원. 기출 개념 인출·간격 반복 복습, 50분 논제 실전, 객관식 모의고사를 인터넷·로그인 없이.', ios: 'https://apps.apple.com/kr/app/id6781959302', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.eduessay' },
  { section: 'edu', group: 'exam', slug: 'imyong-interview', icon: 'imyong-interview', name: '교논 트레이너 : 임용 면접·수업실연', chip: '임용 2차', type: 'app', desc: '임용 2차 심층면접·수업실연을 17개 시도 형식 그대로 연습해요. 대기실부터 면접실까지 실전처럼 치르고, 끝나면 고칠 것 하나를 짚어 줘요. 스터디 친구 폰이 면접관이 되는 짝 면접관까지. 혼자 하는 연습은 무료.', ios: null, play: null },
  { section: 'edu', group: 'exam', slug: 'matrixiq', icon: 'matrixiq', name: '매트릭스 인적성', chip: '인적성·적성', type: 'app', desc: '도형추리·수열·공간지각 등 추론·수리 적성을 매일 한 사이클로 훈련하고, 약점을 진단해 맞춤으로 성장하는 룰베이스 앱. 완전 무료·광고 없음, 한국어·영어.', ios: 'https://apps.apple.com/kr/app/id6785131602', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.matrixiq' },
  { section: 'edu', group: 'practical', slug: 'sentence-forge', icon: 'sentence-forge', name: '글벼림', chip: '글쓰기·문장력', type: 'app', desc: '근대문학 명문장 88편을 문장 단위로 뜯어보고, 400개 넘는 연습으로 내 문장을 직접 다듬는 글쓰기 훈련 앱. 광고·계정·인터넷 없이, 기록은 내 폰에만.', ios: 'https://apps.apple.com/kr/app/id6790785003', play: 'https://play.google.com/store/apps/details?id=kr.logiccraft.sentenceforge' },
  // 일상
  { section: 'daily', slug: 'family-roadmap', icon: 'family-roadmap', name: '가족 로드맵', chip: '결혼·임신·육아', warm: true, lab: true, type: 'web', desc: '결혼 준비부터 아이 36개월까지, 아는 날짜만 넣으면 기한이 있는 지원금·신청·휴가·검진을 출처와 함께 순서대로 보여 줘요. 식장 지도·견적 비교표, 아빠자격시험, 임신·육아 읽을거리까지 한곳에. 가입·설치 없이 무료.', web: 'https://family-roadmap-production-5c9c.up.railway.app/' },
  { section: 'daily', slug: 'ourfootprint', icon: 'ourfootprint', name: '커플맵로그', chip: '지도', warm: true, type: 'app', desc: '둘이 다녀온 동네가 색으로 칠해지는 커플 점령 지도. 우리만의 맛집 등급도 직접 만들어요.', ios: 'https://apps.apple.com/kr/app/id6769797672', play: 'https://play.google.com/store/apps/details?id=com.logiccraft.ourfootprint' },
  { section: 'daily', slug: 'stockwatch', icon: 'stockwatch', name: '불안한개미', chip: '주식 시세', warm: true, type: 'app', desc: '매매 없이 시세만 — 거치대·위젯·잠금화면으로 보는 한국 주식 시세.', ios: 'https://apps.apple.com/kr/app/id6772662894', play: 'https://play.google.com/store/apps/details?id=com.logiccraft.stockwatch' },
  { section: 'daily', slug: 'yangmyeon', icon: 'yangmyeon', name: '양면', chip: '중도정치', warm: true, type: 'app', desc: '정치 쟁점 하나를 카드 한 장에. 확인된 사실을 먼저 보고, 찬성과 반대가 왜 그렇게 생각하는지 한 줄씩 나란히 봐요. 사안마다 내 생각을 누르면 어느 쪽에 가까운지도 보여 줘요. 누른 기록은 내 폰에만 남아요.', ios: null, play: null },
  { section: 'daily', slug: 'stage-radar', icon: 'stage-radar', name: '공연 발견', chip: '공연·페스티벌', warm: true, lab: true, type: 'web', desc: '오늘 비는 날 갈 수 있는 공연·페스티벌만 — 끝난 것·상설은 빼고 날짜·지역·장르·가격으로 고르고, 라인업 검색과 인기순까지. 공연예술통합전산망(KOPIS) 데이터.', web: 'https://stage-radar-production.up.railway.app' },
  { section: 'daily', icon: 'goalcast', name: '목표 캘린더', chip: '목표·할 일', warm: true, lab: true, type: 'web', desc: '한 해의 큰 목표를 월→주→일 할 일로 쪼개 관리하는 달력. 목표별 색·진행률로 무엇에 얼마나 다가갔는지 한눈에. 가입·설치 없이 브라우저에 저장.', web: 'https://logiccraft.co.kr/goalcast/' },
  // 수업방과 한 서버를 쓰지만 다른 제품이다. 저쪽은 한 시간, 이쪽은 며칠이고 코드 체계도 따로다.
  { section: 'daily', icon: 'classtools', lab: true, name: '학급 도구', chip: '반장 선거·사다리·뽑기', warm: true, type: 'web', desc: '수업을 열지 않는 날에도 반에서 쓰는 것들. 반장·부반장 선거를 종이 없이 — 이름 없이 기기당 한 표로 받고 실시간 개표까지. 질문 하나를 링크로 던져 두면 며칠이든 답이 쌓입니다. 발표 순서는 사다리와 번호 뽑기로, 남는 시간에는 반 전체가 함께 하는 그림 맞히기. 가입·설치 없이 무료.', web: 'https://classvote-production-6bee.up.railway.app/tools/' },
  { section: 'daily', slug: 'windeck', icon: 'windeck', name: 'WinDeck', chip: '맥 창 관리', warm: true, type: 'mac', desc: '맥 기본 창 정렬의 4분할 한계를 넘는 창 덱. 실제 창을 최대 9분할로 타일링하고, 덱에 없는 창은 오른쪽 스트립에 라이브 미러로 띄워 클릭 한 번에 불러옵니다. macOS 11 이상, 무료.' },
  { section: 'edu', group: 'practical', slug: 'firstmix', icon: 'firstmix', name: '첫믹스', chip: '디제잉 입문', lab: true, type: 'web', desc: '컨트롤러를 사기 전에 두 곡의 박을 겹치는 감각부터. 일곱 단계 훈련과 연습 트랙 스무 곡, 실제 기기와 같은 믹서 구성. 음원을 코드로 합성해 박자의 정답을 앱이 알고 있어서 채점이 흔들리지 않아요. 가입·설치 없이 무료.', web: 'https://logiccraft.co.kr/firstmix/' },
  { section: 'edu', group: 'practical', icon: 'school-os', name: 'SCHOOL OS', chip: '학교 설계 시뮬레이션', lab: true, type: 'web', desc: '학교가 오늘 처음 만들어진다면 어떤 모습일까. 8가지 운영 원칙을 직접 정하고 제한된 자원으로 30일을 운영해보는 사고실험 게임. 약 15분, 가입 없이.', web: 'https://logiccraft.co.kr/school-os/' },
  { section: 'edu', group: 'practical', icon: 'teen-ai', name: '10대가 만든 AI', chip: '청소년 AI 사례', lab: true, type: 'web', desc: '열셋에서 열아홉 사이에 AI로 무언가를 만들어 세상에 내놓은 사람들의 사례집. 한 사람마다 나이·왜 시작했는지·무엇으로 만들었는지·어떻게 알려졌는지를 같은 칸으로 정리하고 출처 링크를 답니다. 모아 놓고 보면 드러나는 네 가지 패턴과, 만든 다음 들고 갈 국내외 대회 목록까지. 가입·설치 없이 무료.', web: 'https://logiccraft.co.kr/teen-ai/' },
  { section: 'edu', group: 'practical', icon: 'moon', name: 'What We Left Behind', chip: 'NASA Space Apps 2026 출품작', type: 'web', desc: 'NASA Space Apps Challenge 2026에 낸 달 생존 교육 게임. 아폴로 17호가 남긴 장비로 달에서 살아남아요.', web: '/moon/' },
  // ⚠️홈 타임라인의 Synergeion 05 Village(15–18세, 예정)와 이름이 겹친다. 다른 제품이다.
  //   여기서는 학교·모임이 쓰는 진행 도구고, 저기는 나이대 라인이다. 이름 정리는 아직 안 됐다.
  { section: 'edu', group: 'practical', icon: 'synergeion-village', name: '시너지언 빌리지', chip: '팀 프로젝트 진행', lab: true, type: 'web', desc: '한 학기 팀 프로젝트를 굴리고 그 과정이 개인의 성장기록으로 남는 도구. 학생은 계정 없이 참여 코드와 이름만으로 들어오고, 주마다 쓴 보고서에 선생님이 답합니다. 개수나 등수를 어디에도 만들지 않아요. 코드 없이 예시 공간을 둘러볼 수 있습니다.', web: 'https://synergeion-village-production-92ed.up.railway.app' },
];
