/* 50 Sino-Korean roots. h=hanja, ko=Korean sound, hv=Hán-Việt reading, en/vi=meaning of the root.
   words: k=Korean word, h=hanja spelling, en=English, hv=Hán-Việt reading of the word,
   vi=what Vietnamese actually says, m: s=same word in Vietnamese, c=close (related form or narrower meaning), f=false friend, x=not used in Vietnamese. */
window.ROOTS = [
{h:"學",ko:"학",hv:"học",en:"study",vi:"học",w:[
 {k:"학생",h:"學生",en:"student",hv:"học sinh",vi:"học sinh",m:"s"},
 {k:"대학",h:"大學",en:"university",hv:"đại học",vi:"đại học",m:"s"},
 {k:"과학",h:"科學",en:"science",hv:"khoa học",vi:"khoa học",m:"s"}]},
{h:"生",ko:"생",hv:"sinh",en:"life, birth",vi:"sống, sinh ra",w:[
 {k:"생일",h:"生日",en:"birthday",hv:"sinh nhật",vi:"sinh nhật",m:"s"},
 {k:"생활",h:"生活",en:"daily life",hv:"sinh hoạt",vi:"sinh hoạt, cuộc sống",m:"c"},
 {k:"인생",h:"人生",en:"(one's) life",hv:"nhân sinh",vi:"cuộc đời",m:"c"}]},
{h:"人",ko:"인",hv:"nhân",en:"person",vi:"người",w:[
 {k:"개인",h:"個人",en:"individual",hv:"cá nhân",vi:"cá nhân",m:"s"},
 {k:"인물",h:"人物",en:"figure, character",hv:"nhân vật",vi:"nhân vật",m:"s"},
 {k:"인기",h:"人氣",en:"popularity",hv:"nhân khí",vi:"sự nổi tiếng, được yêu thích",m:"x"}]},
{h:"國",ko:"국",hv:"quốc",en:"country",vi:"nước",w:[
 {k:"국가",h:"國家",en:"nation",hv:"quốc gia",vi:"quốc gia",m:"s"},
 {k:"외국",h:"外國",en:"foreign country",hv:"ngoại quốc",vi:"nước ngoài, ngoại quốc",m:"s"},
 {k:"한국",h:"韓國",en:"Korea",hv:"Hàn Quốc",vi:"Hàn Quốc",m:"s"}]},
{h:"家",ko:"가",hv:"gia",en:"house, family",vi:"nhà",w:[
 {k:"가정",h:"家庭",en:"household, home",hv:"gia đình",vi:"gia đình",m:"s"},
 {k:"가족",h:"家族",en:"family",hv:"gia tộc",vi:"gia đình",m:"c"},
 {k:"작가",h:"作家",en:"writer",hv:"tác gia",vi:"nhà văn, tác giả",m:"c"}]},
{h:"外",ko:"외",hv:"ngoại",en:"outside",vi:"ngoài",w:[
 {k:"외교",h:"外交",en:"diplomacy",hv:"ngoại giao",vi:"ngoại giao",m:"s"},
 {k:"외모",h:"外貌",en:"looks, appearance",hv:"ngoại mạo",vi:"ngoại hình",m:"c"},
 {k:"외출",h:"外出",en:"going out",hv:"ngoại xuất",vi:"ra ngoài",m:"x"}]},
{h:"中",ko:"중",hv:"trung",en:"middle",vi:"giữa",w:[
 {k:"중국",h:"中國",en:"China",hv:"Trung Quốc",vi:"Trung Quốc",m:"s"},
 {k:"중심",h:"中心",en:"center",hv:"trung tâm",vi:"trung tâm",m:"s"},
 {k:"중학교",h:"中學校",en:"middle school",hv:"trung học hiệu",vi:"trường trung học cơ sở",m:"c"}]},
{h:"心",ko:"심",hv:"tâm",en:"heart, mind",vi:"lòng, tim",w:[
 {k:"관심",h:"關心",en:"interest",hv:"quan tâm",vi:"quan tâm",m:"s"},
 {k:"안심",h:"安心",en:"relief, peace of mind",hv:"an tâm",vi:"an tâm, yên tâm",m:"s"},
 {k:"심장",h:"心臟",en:"heart (organ)",hv:"tâm tạng",vi:"tim",m:"x"},
 {k:"질투심",h:"嫉妬心",en:"jealous feelings",hv:"tật đố tâm",vi:"lòng ghen tuông",m:"x"}]},
{h:"安",ko:"안",hv:"an",en:"peace, safe",vi:"yên",w:[
 {k:"안전",h:"安全",en:"safety",hv:"an toàn",vi:"an toàn",m:"s"},
 {k:"불안",h:"不安",en:"anxiety",hv:"bất an",vi:"bất an",m:"s"},
 {k:"안녕",h:"安寧",en:"hello; well-being",hv:"an ninh",vi:"xin chào",m:"f"}]},
{h:"全",ko:"전",hv:"toàn",en:"whole",vi:"trọn, tất cả",w:[
 {k:"전부",h:"全部",en:"all",hv:"toàn bộ",vi:"toàn bộ",m:"s"},
 {k:"완전",h:"完全",en:"complete",hv:"hoàn toàn",vi:"hoàn toàn",m:"s"},
 {k:"전국",h:"全國",en:"nationwide",hv:"toàn quốc",vi:"toàn quốc",m:"s"}]},
{h:"電",ko:"전",hv:"điện",en:"electricity",vi:"điện",w:[
 {k:"전화",h:"電話",en:"phone",hv:"điện thoại",vi:"điện thoại",m:"s"},
 {k:"전자",h:"電子",en:"electronic",hv:"điện tử",vi:"điện tử",m:"s"},
 {k:"전기",h:"電氣",en:"electricity",hv:"điện khí",vi:"điện",m:"c"}]},
{h:"話",ko:"화",hv:"thoại",en:"talk",vi:"lời nói",w:[
 {k:"대화",h:"對話",en:"conversation",hv:"đối thoại",vi:"đối thoại, cuộc trò chuyện",m:"s"},
 {k:"회화",h:"會話",en:"conversation (practice)",hv:"hội thoại",vi:"hội thoại",m:"s"},
 {k:"동화",h:"童話",en:"fairy tale",hv:"đồng thoại",vi:"truyện cổ tích",m:"c"}]},
{h:"會",ko:"회",hv:"hội",en:"meet",vi:"họp",w:[
 {k:"회의",h:"會議",en:"meeting",hv:"hội nghị",vi:"cuộc họp, hội nghị",m:"c"},
 {k:"기회",h:"機會",en:"chance",hv:"cơ hội",vi:"cơ hội",m:"s"},
 {k:"교회",h:"敎會",en:"church",hv:"giáo hội",vi:"nhà thờ",m:"c"}]},
{h:"社",ko:"사",hv:"xã",en:"society, company",vi:"hội, tổ chức; công ty",w:[
 {k:"사회",h:"社會",en:"society",hv:"xã hội",vi:"xã hội",m:"s"},
 {k:"회사",h:"會社",en:"company",hv:"hội xã",vi:"công ty",m:"x"},
 {k:"사장",h:"社長",en:"company president",hv:"xã trưởng",vi:"giám đốc",m:"f"}]},
{h:"文",ko:"문",hv:"văn",en:"writing",vi:"chữ, văn",w:[
 {k:"문화",h:"文化",en:"culture",hv:"văn hóa",vi:"văn hóa",m:"s"},
 {k:"문학",h:"文學",en:"literature",hv:"văn học",vi:"văn học",m:"s"},
 {k:"문법",h:"文法",en:"grammar",hv:"văn pháp",vi:"ngữ pháp",m:"c"}]},
{h:"化",ko:"화",hv:"hóa",en:"change, become",vi:"biến đổi",w:[
 {k:"화학",h:"化學",en:"chemistry",hv:"hóa học",vi:"hóa học",m:"s"},
 {k:"현대화",h:"現代化",en:"modernization",hv:"hiện đại hóa",vi:"hiện đại hóa",m:"s"},
 {k:"변화",h:"變化",en:"change",hv:"biến hóa",vi:"sự thay đổi",m:"c"}]},
{h:"問",ko:"문",hv:"vấn",en:"ask",vi:"hỏi",w:[
 {k:"문제",h:"問題",en:"problem, question",hv:"vấn đề",vi:"vấn đề, câu hỏi",m:"s"},
 {k:"질문",h:"質問",en:"question",hv:"chất vấn",vi:"câu hỏi",m:"c"},
 {k:"방문",h:"訪問",en:"visit",hv:"phỏng vấn",vi:"thăm",m:"f"}]},
{h:"題",ko:"제",hv:"đề",en:"topic",vi:"đề",w:[
 {k:"주제",h:"主題",en:"topic, theme",hv:"chủ đề",vi:"chủ đề",m:"s"},
 {k:"제목",h:"題目",en:"title",hv:"đề mục",vi:"tiêu đề",m:"c"},
 {k:"숙제",h:"宿題",en:"homework",hv:"túc đề",vi:"bài tập về nhà",m:"x"}]},
{h:"時",ko:"시",hv:"thời",en:"time",vi:"thời, giờ",w:[
 {k:"시간",h:"時間",en:"time",hv:"thời gian",vi:"thời gian",m:"s"},
 {k:"시대",h:"時代",en:"era",hv:"thời đại",vi:"thời đại",m:"s"},
 {k:"동시",h:"同時",en:"same time",hv:"đồng thời",vi:"đồng thời",m:"s"}]},
{h:"間",ko:"간",hv:"gian",en:"between, space",vi:"khoảng",w:[
 {k:"공간",h:"空間",en:"space",hv:"không gian",vi:"không gian",m:"s"},
 {k:"인간",h:"人間",en:"human being",hv:"nhân gian",vi:"con người",m:"c"},
 {k:"기간",h:"期間",en:"period",hv:"kỳ gian",vi:"thời hạn, khoảng thời gian",m:"x"}]},
{h:"日",ko:"일",hv:"nhật",en:"day, sun",vi:"ngày, mặt trời",w:[
 {k:"일본",h:"日本",en:"Japan",hv:"Nhật Bản",vi:"Nhật Bản",m:"s"},
 {k:"일기",h:"日記",en:"diary",hv:"nhật ký",vi:"nhật ký",m:"s"},
 {k:"매일",h:"每日",en:"every day",hv:"mỗi nhật",vi:"mỗi ngày",m:"x"}]},
{h:"本",ko:"본",hv:"bản",en:"root, origin",vi:"gốc",w:[
 {k:"기본",h:"基本",en:"basic",hv:"cơ bản",vi:"cơ bản",m:"s"},
 {k:"자본",h:"資本",en:"capital (money)",hv:"tư bản",vi:"tư bản, vốn",m:"s"},
 {k:"본인",h:"本人",en:"oneself",hv:"bản nhân",vi:"bản thân",m:"c"}]},
{h:"自",ko:"자",hv:"tự",en:"self",vi:"tự, mình",w:[
 {k:"자동",h:"自動",en:"automatic",hv:"tự động",vi:"tự động",m:"s"},
 {k:"자유",h:"自由",en:"freedom",hv:"tự do",vi:"tự do",m:"s"},
 {k:"자연",h:"自然",en:"nature",hv:"tự nhiên",vi:"tự nhiên, thiên nhiên",m:"s"}]},
{h:"動",ko:"동",hv:"động",en:"move",vi:"chuyển động",w:[
 {k:"운동",h:"運動",en:"exercise",hv:"vận động",vi:"vận động, tập thể dục",m:"c"},
 {k:"활동",h:"活動",en:"activity",hv:"hoạt động",vi:"hoạt động",m:"s"},
 {k:"동물",h:"動物",en:"animal",hv:"động vật",vi:"động vật",m:"s"}]},
{h:"物",ko:"물",hv:"vật",en:"thing",vi:"vật",w:[
 {k:"식물",h:"植物",en:"plant",hv:"thực vật",vi:"thực vật",m:"s"},
 {k:"선물",h:"膳物",en:"gift",hv:"thiện vật",vi:"quà",m:"x"},
 {k:"물건",h:"物件",en:"item, stuff",hv:"vật kiện",vi:"đồ vật",m:"c"}]},
{h:"食",ko:"식",hv:"thực",en:"eat, food",vi:"ăn",w:[
 {k:"음식",h:"飮食",en:"food",hv:"ẩm thực",vi:"đồ ăn, thức ăn",m:"c"},
 {k:"식품",h:"食品",en:"food product",hv:"thực phẩm",vi:"thực phẩm",m:"s"},
 {k:"식당",h:"食堂",en:"restaurant",hv:"thực đường",vi:"nhà hàng, quán ăn",m:"x"}]},
{h:"品",ko:"품",hv:"phẩm",en:"goods",vi:"hàng hóa",w:[
 {k:"작품",h:"作品",en:"work (of art)",hv:"tác phẩm",vi:"tác phẩm",m:"s"},
 {k:"상품",h:"商品",en:"product, goods",hv:"thương phẩm",vi:"sản phẩm, hàng hóa",m:"c"},
 {k:"제품",h:"製品",en:"manufactured product",hv:"chế phẩm",vi:"sản phẩm",m:"c"}]},
{h:"行",ko:"행",hv:"hành",en:"go, do",vi:"đi, làm",w:[
 {k:"행동",h:"行動",en:"action",hv:"hành động",vi:"hành động",m:"s"},
 {k:"은행",h:"銀行",en:"bank",hv:"ngân hàng",vi:"ngân hàng",m:"s"},
 {k:"여행",h:"旅行",en:"travel",hv:"lữ hành",vi:"du lịch",m:"c"}]},
{h:"道",ko:"도",hv:"đạo",en:"road, way",vi:"đường",w:[
 {k:"도덕",h:"道德",en:"morality",hv:"đạo đức",vi:"đạo đức",m:"s"},
 {k:"도로",h:"道路",en:"road",hv:"đạo lộ",vi:"đường",m:"x"},
 {k:"철도",h:"鐵道",en:"railway",hv:"thiết đạo",vi:"đường sắt",m:"x"}]},
{h:"運",ko:"운",hv:"vận",en:"move; luck",vi:"vận chuyển; vận may",w:[
 {k:"운명",h:"運命",en:"fate, destiny",hv:"vận mệnh",vi:"vận mệnh, số phận",m:"s"},
 {k:"운전",h:"運轉",en:"driving",hv:"vận chuyển",vi:"lái xe",m:"f"},
 {k:"행운",h:"幸運",en:"good luck",hv:"hạnh vận",vi:"may mắn",m:"x"}]},
{h:"命",ko:"명",hv:"mệnh",en:"life; order",vi:"mạng sống; mệnh lệnh",w:[
 {k:"생명",h:"生命",en:"life",hv:"sinh mệnh",vi:"sinh mệnh, sự sống",m:"s"},
 {k:"명령",h:"命令",en:"order, command",hv:"mệnh lệnh",vi:"mệnh lệnh",m:"s"},
 {k:"혁명",h:"革命",en:"revolution",hv:"cách mạng",vi:"cách mạng",m:"s"}]},
{h:"愛",ko:"애",hv:"ái",en:"love",vi:"yêu",w:[
 {k:"애국",h:"愛國",en:"patriotism",hv:"ái quốc",vi:"yêu nước, ái quốc",m:"s"},
 {k:"애정",h:"愛情",en:"affection",hv:"ái tình",vi:"tình yêu, tình cảm",m:"c"},
 {k:"연애",h:"戀愛",en:"dating, romance",hv:"luyến ái",vi:"yêu đương, hẹn hò",m:"c"}]},
{h:"情",ko:"정",hv:"tình",en:"feeling",vi:"tình cảm",w:[
 {k:"사정",h:"事情",en:"circumstances",hv:"sự tình",vi:"hoàn cảnh, sự tình",m:"c"},
 {k:"감정",h:"感情",en:"emotion",hv:"cảm tình",vi:"cảm xúc, tình cảm",m:"f"},
 {k:"정보",h:"情報",en:"information",hv:"tình báo",vi:"thông tin",m:"f"}]},
{h:"感",ko:"감",hv:"cảm",en:"feel",vi:"cảm nhận",w:[
 {k:"감사",h:"感謝",en:"thanks",hv:"cảm tạ",vi:"cảm ơn, cảm tạ",m:"s"},
 {k:"감동",h:"感動",en:"being moved",hv:"cảm động",vi:"cảm động",m:"s"},
 {k:"감기",h:"感氣",en:"a cold",hv:"cảm khí",vi:"cảm cúm",m:"x"}]},
{h:"約",ko:"약",hv:"ước",en:"promise, bind",vi:"hẹn, ước",w:[
 {k:"조약",h:"條約",en:"treaty",hv:"điều ước",vi:"hiệp ước, điều ước",m:"c"},
 {k:"약속",h:"約束",en:"promise",hv:"ước thúc",vi:"lời hứa, cuộc hẹn",m:"x"},
 {k:"예약",h:"豫約",en:"reservation",hv:"dự ước",vi:"đặt trước",m:"x"}]},
{h:"記",ko:"기",hv:"ký",en:"record",vi:"ghi chép",w:[
 {k:"기억",h:"記憶",en:"memory",hv:"ký ức",vi:"ký ức, trí nhớ",m:"s"},
 {k:"기자",h:"記者",en:"reporter",hv:"ký giả",vi:"phóng viên",m:"c"},
 {k:"암기",h:"暗記",en:"memorizing",hv:"ám ký",vi:"học thuộc lòng",m:"x"}]},
{h:"幸",ko:"행",hv:"hạnh",en:"happiness, luck",vi:"may mắn",w:[
 {k:"행복",h:"幸福",en:"happiness",hv:"hạnh phúc",vi:"hạnh phúc",m:"s"},
 {k:"불행",h:"不幸",en:"misfortune",hv:"bất hạnh",vi:"bất hạnh",m:"s"},
 {k:"다행",h:"多幸",en:"fortunate, a relief",hv:"đa hạnh",vi:"may quá, may mắn",m:"x"}]},
{h:"祕",ko:"비",hv:"bí",en:"secret",vi:"bí mật",w:[
 {k:"비밀",h:"祕密",en:"secret",hv:"bí mật",vi:"bí mật",m:"s"},
 {k:"신비",h:"神祕",en:"mystery",hv:"thần bí",vi:"thần bí",m:"s"},
 {k:"비서",h:"祕書",en:"secretary",hv:"bí thư",vi:"thư ký",m:"f"}]},
{h:"別",ko:"별",hv:"biệt",en:"separate",vi:"khác, chia ly",w:[
 {k:"이별",h:"離別",en:"parting, breakup",hv:"ly biệt",vi:"ly biệt, chia tay",m:"s"},
 {k:"특별",h:"特別",en:"special",hv:"đặc biệt",vi:"đặc biệt",m:"s"},
 {k:"구별",h:"區別",en:"telling apart",hv:"khu biệt",vi:"phân biệt",m:"c"}]},
{h:"特",ko:"특",hv:"đặc",en:"special",vi:"đặc biệt",w:[
 {k:"특징",h:"特徵",en:"feature, trait",hv:"đặc trưng",vi:"đặc trưng",m:"s"},
 {k:"특산",h:"特産",en:"local specialty",hv:"đặc sản",vi:"đặc sản",m:"s"},
 {k:"독특",h:"獨特",en:"unique",hv:"độc đặc",vi:"độc đáo",m:"c"}]},
{h:"告",ko:"고",hv:"cáo",en:"tell, announce",vi:"báo",w:[
 {k:"광고",h:"廣告",en:"advertisement",hv:"quảng cáo",vi:"quảng cáo",m:"s"},
 {k:"보고",h:"報告",en:"report",hv:"báo cáo",vi:"báo cáo",m:"s"},
 {k:"고백",h:"告白",en:"confession (of love)",hv:"cáo bạch",vi:"tỏ tình, thú nhận",m:"f"}]},
{h:"後",ko:"후",hv:"hậu",en:"after, behind",vi:"sau",w:[
 {k:"후배",h:"後輩",en:"junior (at school/work)",hv:"hậu bối",vi:"đàn em, hậu bối",m:"c"},
 {k:"오후",h:"午後",en:"afternoon",hv:"ngọ hậu",vi:"buổi chiều",m:"x"},
 {k:"후회",h:"後悔",en:"regret",hv:"hậu hối",vi:"hối hận",m:"x"}]},
{h:"永",ko:"영",hv:"vĩnh",en:"forever",vi:"mãi mãi, vĩnh viễn",w:[
 {k:"영원",h:"永遠",en:"eternity, forever",hv:"vĩnh viễn",vi:"vĩnh viễn",m:"s"},
 {k:"영구",h:"永久",en:"permanent",hv:"vĩnh cửu",vi:"vĩnh cửu",m:"s"},
 {k:"영주",h:"永住",en:"permanent residence",hv:"vĩnh trú",vi:"thường trú, vĩnh trú",m:"c"}]},
{h:"語",ko:"어",hv:"ngữ",en:"language, word",vi:"lời, ngôn ngữ",w:[
 {k:"언어",h:"言語",en:"language",hv:"ngôn ngữ",vi:"ngôn ngữ",m:"s"},
 {k:"외국어",h:"外國語",en:"foreign language",hv:"ngoại quốc ngữ",vi:"ngoại ngữ",m:"c"},
 {k:"단어",h:"單語",en:"word",hv:"đơn ngữ",vi:"từ, từ vựng",m:"f"}]},
{h:"病",ko:"병",hv:"bệnh",en:"illness",vi:"bệnh",w:[
 {k:"병원",h:"病院",en:"hospital",hv:"bệnh viện",vi:"bệnh viện",m:"s"},
 {k:"질병",h:"疾病",en:"disease",hv:"tật bệnh",vi:"bệnh tật",m:"c"},
 {k:"간병",h:"看病",en:"caring for the sick",hv:"khán bệnh",vi:"chăm sóc người bệnh",m:"x"}]},
{h:"院",ko:"원",hv:"viện",en:"institution",vi:"viện",w:[
 {k:"입원",h:"入院",en:"hospitalization",hv:"nhập viện",vi:"nhập viện",m:"s"},
 {k:"학원",h:"學院",en:"private academy (cram school)",hv:"học viện",vi:"trung tâm học thêm, trung tâm luyện thi",m:"f"},
 {k:"대학원",h:"大學院",en:"graduate school",hv:"đại học viện",vi:"cao học, sau đại học",m:"x"}]},
{h:"法",ko:"법",hv:"pháp",en:"law, method",vi:"phép, luật",w:[
 {k:"방법",h:"方法",en:"method",hv:"phương pháp",vi:"phương pháp",m:"s"},
 {k:"법률",h:"法律",en:"law",hv:"pháp luật",vi:"pháp luật",m:"s"},
 {k:"불법",h:"不法",en:"illegal",hv:"bất pháp",vi:"bất hợp pháp",m:"c"}]},
{h:"發",ko:"발",hv:"phát",en:"emit, set off",vi:"phát ra",w:[
 {k:"발전",h:"發展",en:"development",hv:"phát triển",vi:"phát triển",m:"s"},
 {k:"발음",h:"發音",en:"pronunciation",hv:"phát âm",vi:"phát âm",m:"s"},
 {k:"출발",h:"出發",en:"departure",hv:"xuất phát",vi:"xuất phát",m:"s"}]},
{h:"經",ko:"경",hv:"kinh",en:"pass through, manage",vi:"trải qua",w:[
 {k:"경제",h:"經濟",en:"economy",hv:"kinh tế",vi:"kinh tế",m:"s"},
 {k:"경험",h:"經驗",en:"experience",hv:"kinh nghiệm",vi:"kinh nghiệm",m:"c"},
 {k:"경영",h:"經營",en:"management",hv:"kinh doanh",vi:"quản lý, kinh doanh",m:"c"}]},
{h:"地",ko:"지",hv:"địa",en:"earth, land",vi:"đất",w:[
 {k:"지구",h:"地球",en:"the Earth",hv:"địa cầu",vi:"trái đất, địa cầu",m:"s"},
 {k:"지도",h:"地圖",en:"map",hv:"địa đồ",vi:"bản đồ",m:"c"},
 {k:"지하철",h:"地下鐵",en:"subway",hv:"địa hạ thiết",vi:"tàu điện ngầm",m:"x"}]}
];
