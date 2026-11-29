/* Researched options, prices, sources and starting templates.
   Prices collected 2026-11-29. "conf": high = official price list or Korea Consumer Agency (KCA) 참가격 survey,
   med = one recent vendor page/article, low = blogs or inference. Units: KRW unless cur: 'USD'.
   low/typ/high for KCA rows = 25th percentile / median / 75th percentile (Seoul, Sept 2026 data). */
(function () {
  const WP = (window.WP = window.WP || {});
  const M = 10000; // 만원

  /* ======================= sources ======================= */
  const sources = {
    'snu-cost': { short: 'SNU price', label: 'SNU Research Park Wedding Hall: official price guide', url: 'https://www.snuwedding.co.kr/snu/guide_cost', date: '2026-11-29' },
    'snu-2027': { short: 'SNU 2027', label: 'SNU notice: prices from September 2027', url: 'https://www.snuwedding.co.kr/snu_board/views/2966', date: '2026-07-25' },
    'snu-terms': { short: 'SNU terms', label: 'SNU notice: contract terms, guarantees, worked totals', url: 'https://www.snuwedding.co.kr/snu_board/views/3050', date: '2026-09-16' },
    'snu-slots': { short: 'SNU slots', label: 'SNU notice: ceremony slots and family photos', url: 'https://www.snuwedding.co.kr/snu_board/views/2876', date: '2026-05-17' },
    'snu-res': { short: 'SNU booking', label: 'SNU reservation rules', url: 'https://www.snuwedding.co.kr/snu/reservation', date: '2026-11-29' },
    'snu-cal': { short: 'SNU Nov 2027', label: 'SNU availability calendar, November 2027', url: 'https://www.snuwedding.co.kr/snu/reservation?&year=2027&month=11', date: '2026-11-29' },
    'snu-loc': { short: 'SNU map', label: 'SNU wedding hall location and transit', url: 'https://www.snuwedding.co.kr/snu/snu_location', date: '2026-11-29' },
    'snu-rev1': { short: 'review', label: 'Naver review: SNU Research Park wedding (guest view)', url: 'https://m.blog.naver.com/dear_new1ywed/224488593802', date: '2026-11-23' },
    'snu-rev2': { short: 'review', label: 'Naver review: SNU booking day experience', url: 'https://m.blog.naver.com/doobingoo/224493735067', date: '2026-11-26' },
    'snu-rev3': { short: 'review', label: 'Naver review: SNU parking and food', url: 'https://m.blog.naver.com/conandeng/224496544512', date: '2026-11-28' },
    'snu-rev4': { short: 'review', label: 'Naver review: SNU access and banquet', url: 'https://m.blog.naver.com/snow-family/224496376817', date: '2026-11-28' },
    'snu-rev5': { short: 'review', label: 'Naver review: SNU consultation', url: 'https://m.blog.naver.com/sisi_0314/224475397100', date: '2026-11-13' },

    'snu-2811': { short: 'SNU notice', label: 'SNU notice: only the couple should call on booking day', url: 'https://www.snuwedding.co.kr/snu_board/views/2811', date: '2026-04-11' },
    'snu-gallery': { short: 'SNU photos', label: 'SNU wedding hall photo gallery', url: 'https://www.snuwedding.co.kr/snu/pnb_01?cate_no=8', date: '2026-11-29' },
    'snu-flowers': { short: 'venue blog', label: 'SNU wedding hall blog: basic vs full-hall flowers', url: 'https://m.blog.naver.com/snuweddinghall/223243329696', date: '2023-10-22' },
    'snu-call': { short: 'review', label: 'Naver review: booking call, deposit text, emailed contract', url: 'https://m.blog.naver.com/the_lord_of_the_ring/224398863360', date: '2026-09-02' },
    'snu-call2': { short: 'review', label: 'Naver review: what they ask on the booking call', url: 'https://m.blog.naver.com/parkjulie969/224321953941', date: '2026' },
    'snu-call3': { short: 'review', label: 'Naver review: 115 calls, Saturday 13:00 gone by 10:25', url: 'https://m.blog.naver.com/euntolog/224389062021', date: '2026' },
    'snu-weeks': { short: 'review', label: 'Naver review: checklist, guest count and wedding-week steps', url: 'https://m.blog.naver.com/weddiary-/224174365864', date: '2026-02' },
    'snu-tasting': { short: 'review', label: 'Naver review: tasting 2–3 months before', url: 'https://m.blog.naver.com/atelierofsue/224455940679', date: '2026' },
    'sr-2027': { short: 'SaRang 2027', label: 'SaRang Church notice: weddings Jan–Apr 2027 (eligibility, slots, prices)', url: 'https://www.sarang.org/info/notice.asp?no=10764', date: '2026-08-30' },
    'sr-img': { short: 'price sheet', label: 'SaRang Church wedding price sheet (image)', url: 'https://data.godpia.com/webfile/gongji/images/2026/wedding_20260825w2.jpg', date: '2026-08-30' },
    'sr-2026': { short: 'SaRang 2026', label: 'SaRang Church notice: weddings May–Aug 2026', url: 'https://www.sarang.org/info/notice.asp?no=10663', date: '2026-01-04' },
    'sr-2025': { short: 'SaRang 2025', label: 'SaRang Church notice: weddings Sep–Dec 2025', url: 'https://www.sarang.org/info/notice.asp?no=10541', date: '2025-05-04' },
    'sr-bldg': { short: 'building', label: 'SaRang Church building directory (언약채플)', url: 'https://www.sarang.org/info/building_search.asp', date: '2026-11-29' },
    'sr-map': { short: 'parking', label: 'SaRang Church map and parking', url: 'https://www.sarang.org/info/map.asp', date: '2026-11-29' },
    'sr-new': { short: 'new members', label: 'SaRang Church new-member registration', url: 'https://www.sarang.org/ministry/newface_info.asp', date: '2026-11-29' },

    'sr-bulletin': { short: 'bulletin', label: 'SaRang Church Sunday bulletin (wedding rounds, announcements)', url: 'https://www.sarang.org/info/sun_bulletin.asp', date: '2026' },
    'sr-b0503': { short: 'bulletin 5/3', label: 'Bulletin 2026-05-03: Sep–Dec 2026 wedding round (only announced here)', url: 'https://image.godpia.com/org/jubo/img/20260503_03_134013.jpg', date: '2026-05-03' },
    'sr-check': { short: 'eligibility check', label: 'SaRang online eligibility check (신청요건 확인)', url: 'https://sims.sarang.org/Views/Shared/FI/FIA0050.aspx', date: '2026' },
    'sr-class': { short: '결혼준비교실', label: 'SaRang premarital class “사랑Com”', url: 'https://www.sarang.org/edu/family_wedding.asp', date: '2026' },
    'sr-floor': { short: 'floor plan', label: 'SaRang building: 언약채플 N201, 신부대기실 N202', url: 'https://www.sarang.org/info/building.asp', date: '2026' },
    'sr-2012': { short: '2012 guideline', label: 'Old (2012) SaRang wedding guideline: outdated', url: 'https://www.slideserve.com/zuriel/1-3-326-3482-8440', date: '2012' },
    'kca-sdm': { short: 'KCA 스드메', label: 'Korea Consumer Agency 참가격: 스드메 prices by region (Sept 2026)', url: 'https://www.price.go.kr/tprice/portal/wedding/areaStatisticDetailSDM.do', date: '2026-09' },
    'kca-hall': { short: 'KCA extras', label: 'Korea Consumer Agency 참가격: wedding service prices (Sept 2026)', url: 'https://www.price.go.kr/tprice/portal/wedding/areaStatistic.do', date: '2026-09' },
    'kca-period': { short: 'KCA by month', label: 'Korea Consumer Agency 참가격: contracts by wedding month', url: 'https://www.price.go.kr/tprice/portal/wedding/areaStatisticDetailByPeriod.do', date: '2026-09' },
    'kca-files': { short: 'KCA files', label: 'KCA release on studio file fees (news report)', url: 'https://www.newsclaim.co.kr/news/articleView.html?idxno=3083581', date: '2026-11-20' },
    'kca-fit': { short: 'KCA fitting', label: 'KCA release on fitting and early-start fees (news report)', url: 'https://www.globalnewsagency.kr/news/articleView.html?idxno=506101', date: '2026-11-20' },
    'oding': { short: 'Oding', label: 'Oding 스드메 package price comparison', url: 'https://oding.co.kr/sdmCompare', date: '2026-04' },
    'oding14': { short: 'Oding pkg', label: 'Oding: 원규 + 브라이드로체 + 유림 package', url: 'https://oding.co.kr/sdmCompare/14', date: '2026-04-07' },
    'kgwed': { short: 'studio tiers', label: 'Studio price tiers (wholesale estimates)', url: 'https://kgwed.com/', date: '~2025' },
    'joiede': { short: '주아드', label: '주아드 ceremony snap products', url: 'https://joiede.co.kr/product', date: '2026' },
    'loveus': { short: '러브어스', label: '러브어스 snap products', url: 'https://www.loveus.co.kr/Snap_product', date: '2026' },
    'oding-snap': { short: 'Oding snap', label: 'Oding ceremony snap listings', url: 'https://oding.co.kr/studioView', date: '2026-11' },
    'heuer': { short: '에하스냅', label: '에하스냅 iPhone snap', url: 'https://heuer.kr/', date: '2026' },
    'rauv': { short: '라우브', label: '라우브 film products', url: 'https://rauvfilm.com/ko/product', date: '2026' },
    'oding-movie': { short: 'Oding video', label: 'Oding ceremony video listings', url: 'https://oding.co.kr/movieView', date: '2026' },
    'moca': { short: 'outdoor snap', label: 'Seoul outdoor wedding snap top 10 (moca)', url: 'https://moca.photo/magazines/seoul-wedding-studio-snap-top10', date: '2026-05-02' },
    'theandu': { short: '더앤드유', label: 'Seoul studio prices: 더앤드유 fixed-price studio', url: 'https://www.weddingwonju-expo.co.kr/2026/09/23/%EC%84%9C%EC%9A%B8-%EC%9B%A8%EB%94%A9-%EC%8A%A4%ED%8A%9C%EB%94%94%EC%98%A4-%EA%B0%80%EA%B2%A9/', date: '2026-09-23' },
    'lighthouse': { short: 'self studio', label: 'Lighthouse Self studio prices (압구정)', url: 'https://www.lighthouseself.net/pricedetail', date: '2026' },
    'eng-sf': { short: 'SF shoot', label: 'Engagement photography cost, Bay Area', url: 'https://www.eventsinminutes.com/blog/engagement-photography-cost-bay-area/', date: '2026-09-25' },
    'eng-chi': { short: 'Chicago shoot', label: 'Engagement photography in Chicago: pricing 2026', url: 'https://twaphoto.com/engagement-photography-in-chicago-locations-pricing-everything-you-need-to-know-2026/', date: '2026-04-08' },
    'knot': { short: 'The Knot', label: 'The Knot Real Weddings Study 2026 (2025 weddings)', url: 'https://images.theknot.com/rules/2026/the-knot-real-weddings-study-data-read-out-2026.pdf', date: '2026-02-18' },
    'gongysd': { short: 'timeline', label: 'Wedding preparation timeline (gongysd)', url: 'https://gongysd.com/wedding-notion/?bmode=view&idx=169814020', date: '2026' },
    'direct-sdm': { short: 'Direct', label: 'Direct Wedding: all about 스드메', url: 'https://www.directwedding.co.kr/blog/all-about-sdm', date: '2026-11-26' },
    'direct-12m': { short: '12-month plan', label: 'Direct Wedding: 12-month preparation plan', url: 'https://www.directwedding.co.kr/blog/12month-wedding-preparation', date: '2026-04-10' },

    'duo2026': { short: '듀오 2026', label: '듀오 결혼비용 보고서 2026 (BusinessKorea)', url: 'https://www.businesskorea.co.kr/news/articleView.html?idxno=264825', date: '2026-03' },
    'lloyd': { short: 'rings', label: 'Couple ring prices after the gold drop (Herald)', url: 'https://biz.heraldcorp.com/article/10943805', date: '2026-11-20' },
    'luxring': { short: 'luxury rings', label: 'Cartier/Tiffany 2026 price increases (FN News)', url: 'https://www.fnnews.com/news/202605081445243837', date: '2026-05' },
    'labgrown': { short: 'lab-grown', label: 'Lab-grown diamond rings (Asia Economy)', url: 'https://view.asiae.co.kr/article/2026090416225087901', date: '2026-09' },
    'marryfit': { short: 'diamond', label: 'Wedding ring guide (marryfit)', url: 'https://marryfit.com/guide/gyeolhon-banji', date: '2026' },
    'watch': { short: 'watches', label: 'Rolex/Tudor Korea prices Jan 2026 (Newsis)', url: 'https://www.newsis.com/view/NISX20251229_0003457852', date: '2026-01' },
    'yedan2020': { short: '예단', label: '현금예단 and 봉채비 conventions (wedding21)', url: 'https://www.wedding21.co.kr/news/articleView.html?idxno=238138', date: '2020' },
    'ibaji': { short: '이바지', label: '이바지 food sets (gilpb)', url: 'https://gilpb.com', date: '2026' },
    'lussoso': { short: 'Lussoso', label: 'Lussoso wedding suits', url: 'https://lussoso.com/wedding.html', date: '2026' },
    'vanni': { short: 'Vanni', label: 'Vanni bespoke wedding packages', url: 'https://vannibespoke.com/wedding/package.asp', date: '2026' },
    'silkroot': { short: '실크루트', label: '실크루트 hanbok', url: 'https://silkroot.co.kr/cprdtxto', date: '2026' },
    'minjungran': { short: '민정란', label: '민정란 hanbok', url: 'https://minjungranhanbok.com', date: '2026' },
    'hanboknam': { short: '한복남', label: '한복남 online hanbok rental', url: 'https://hanboknam.com', date: '2026' },
    'barunson': { short: '바른손', label: 'Barunson invitation cards', url: 'https://partner.barunsoncard.com', date: '2026' },
    'momento': { short: 'Momento', label: 'Momento mobile invitations', url: 'https://momento.cards/wedding', date: '2026' },
    'theirmood': { short: '데어무드', label: '데어무드 mobile invitation pricing', url: 'https://theirmood.com/help/posts/167', date: '2026' },
    'mgdj': { short: '답례떡', label: '명가떡집 답례떡', url: 'https://mgdj.co.kr', date: '2026' },
    'noofficiant': { short: '주례 survey', label: 'Survey: 44% say a 주례사 is unnecessary (Hankook Ilbo)', url: 'https://www.hankookilbo.com/news/article/A2026111717500005855', date: '2026-11' },
    'pyebaek': { short: '폐백', label: 'Few couples still do 폐백 (Daum/news)', url: 'https://v.daum.net/v/20250517005646215', date: '2025-05' },
    'planner': { short: 'planners', label: 'Accompanying vs non-accompanying planners (iBabyNews)', url: 'https://www.ibabynews.com/news/articleView.html?idxno=127020', date: '2025-02' },
    'g4marry': { short: '상견례', label: '상견례 restaurants in Seoul (g4marry)', url: 'https://g4marry.com', date: '2025–26' },
    'honeymoon': { short: 'honeymoon', label: 'Honeymoon costs 2026 (Hankyung Money)', url: 'https://magazine.hankyung.com/money/article/202603064251c', date: '2026-03' },
    'guests264': { short: '264 guests', label: 'Average 264 guests (Hankyung)', url: 'https://www.hankyung.com/article/202511129817O', date: '2025-11' },
    'gift-nh': { short: 'NH gifts', label: 'NH농협 축의금 transfers 2025 (Hankyung)', url: 'https://www.hankyung.com/amp/2026051450347', date: '2026-05' },
    'gift-kakao': { short: 'KakaoPay', label: 'KakaoPay average gift over 100,000 won (ZDNet)', url: 'https://zdnet.co.kr/view/?no=20251210101711', date: '2025-12' },
    'gift-incruit': { short: 'Incruit', label: 'Coworker 축의금 survey (Incruit, ZDNet)', url: 'https://zdnet.co.kr/view/?no=20250526084442', date: '2025-05' },
    'gift-shinhan': { short: 'Shinhan', label: '신한은행 보통사람 보고서: 축의금 (News1)', url: 'https://www.news1.kr/finance/general-finance/5387623', date: '2024-04' },

    'us-emb': { short: 'US Embassy', label: 'US Embassy Seoul: getting married in Korea', url: 'https://kr.usembassy.gov/services-getting-married-in-korea/', date: '2026-02-20' },
    'seoul-marry': { short: 'Seoul guide', label: 'Seoul city guide to 혼인신고 (old)', url: 'https://mediahub.seoul.go.kr/archives/188383', date: '2012-09-04' },
    'law-family': { short: 'law', label: '가족관계의 등록 등에 관한 법률 (law.go.kr)', url: 'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B0%80%EC%A1%B1%EA%B4%80%EA%B3%84%EC%9D%98%EB%93%B1%EB%A1%9D%EB%93%B1%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0', date: '2023-12-26' },
    'gov24-marry': { short: '정부24', label: '정부24: 혼인신고', url: 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=12700000050', date: '2026' },
    'efamily': { short: 'efamily', label: '대법원 전자가족관계등록시스템 (efamily)', url: 'https://efamily.scourt.go.kr', date: '2026-11-29' },
    'chi-cons': { short: 'Chicago consulate', label: '주시카고 총영사관: 혼인신고', url: 'https://overseas.mofa.go.kr/us-chicago-ko/brd/m_4763/view.do?seq=807237', date: '2026-04-25' },
    'sf-cons': { short: 'SF consulate', label: '주샌프란시스코 총영사관: 혼인신고', url: 'https://overseas.mofa.go.kr/us-sanfrancisco-ko/brd/m_4671/view.do?seq=994221', date: '2026-06-12' },
    'eng-cert': { short: 'English cert', label: 'English family-relations certificates (MOFA)', url: 'https://www.mofa.go.kr/us-ko/brd/m_4480/view.do?seq=1154222', date: '2024-10-17' },
    'uscis-tr': { short: '8 CFR 103.2', label: 'USCIS: translations of foreign documents (8 CFR 103.2)', url: 'https://www.ecfr.gov/current/title-8/chapter-I/subchapter-B/part-103/subpart-A/section-103.2', date: 'current' },
    'bechtel-travel': { short: 'Bechtel travel', label: 'Stanford Bechtel: traveling on a Stanford-sponsored visa', url: 'https://bechtel.stanford.edu/navigate-international-life/travel/traveling-while-stanford-sponsored-visa', date: '2026-11-29' },
    'i20': { short: 'I-20', label: 'Study in the States: I-20 travel signature', url: 'https://studyinthestates.dhs.gov/assets/top_10_questions_from_dsos_about_form_i20.pdf', date: '' },
    'waiver': { short: 'interviews', label: 'State Dept: interview waiver update', url: 'https://travel.state.gov/content/travel/en/News/visas-news/interview-waiver-update-july-25-2025.html', date: '2025-07-25' },
    'waitvisa': { short: 'Seoul waits', label: 'Seoul visa appointment waits (waitvisa, third-party)', url: 'https://waitvisa.com/us/consulate/seoul', date: '2026-11-28' },
    'social': { short: 'social media', label: 'State Dept: expanded screening of visa applicants', url: 'https://travel.state.gov/content/travel/en/News/visas-news/announcement-of-expanded-screening-and-vetting-for-visa-applicants.html', date: '2025-06' },
    'adminproc': { short: '221(g)', label: 'JHU OIS: administrative processing', url: 'https://ois.jhu.edu/travel-information/administrative-processing-and-visa-issues/', date: '' },
    'ds-rule': { short: 'D/S rule', label: 'UIC OIS: DHS duration-of-status rule status', url: 'https://ois.uic.edu/immigration/dhs-final-rule-establishing-a-fixed-time-period-of-admission-and-an-extension-of-stay-procedure/', date: '2026-11-16' },
    'bechtel-dep': { short: 'dependents', label: 'Stanford Bechtel: employment for F-2/J-2/H-4', url: 'https://bechtel.stanford.edu/navigate-international-life/employment/employment-dependents-f-2-j-2-h-4-e-3e-3s', date: '2026-11-29' },
    'bechtel-j2': { short: 'J-2', label: 'Stanford Bechtel: J-2 dependents', url: 'https://bechtel.stanford.edu/navigate-international-life/visas/j-1-scholar-visa/j-2-dependents', date: '2026-11-29' },
    'kayak-sfo': { short: 'SFO fares', label: 'Kayak: San Francisco – Seoul flights', url: 'https://www.kayak.com/flight-routes/San-Francisco-SFO/Seoul-Incheon-Intl-ICN', date: '2026-11-27' },
    'kayak-ord': { short: 'ORD fares', label: 'Kayak: Chicago – Seoul flights', url: 'https://www.kayak.com/flight-routes/Chicago-O-Hare-Intl-ORD/Seoul-Incheon-Intl-ICN', date: '2026-11-27' },
    'asiana': { short: 'Asiana merger', label: 'Asiana brand merged into Korean Air (OMAAT)', url: 'https://onemileatatime.com/news/asiana-brand-disappear-merged-into-korean-air/', date: '2026-08-15' },
    'kt-roam': { short: 'KT 장기정지', label: 'KT global roaming: suspension with SMS verification', url: 'https://m.globalroaming.kt.com/info/all', date: '' },
    'overseas-cert': { short: '재외국민 인증서', label: '재외국민 인증서 via bank apps (Korea Daily)', url: 'https://www.koreadaily.com/article/20260506220529568', date: '2026-05-06' },
    'wise': { short: 'Wise KRW', label: 'Wise: guide to KRW transfers', url: 'https://wise.com/help/articles/2932331/guide-to-krw-transfers', date: '2026-09-01' },
    'kakaobank': { short: 'KakaoBank', label: 'KakaoBank: receiving overseas remittances', url: 'https://www.kakaobank.com/products/foreignRemittanceReceive', date: '' },
    'sf-private': { short: 'SF dining', label: 'San Francisco restaurants with private rooms', url: 'https://avitalexperiences.com/resources/san-francisco-restaurants-with-private-rooms/', date: '2026' },
    'chi-private': { short: 'Chicago dining', label: 'Private dining rooms in downtown Chicago (Tagvenue)', url: 'https://www.tagvenue.com/us/hire/private-dining-rooms/chicago/downtown-chicago', date: '2026-10' },
  };

  /* ======================= catalog ======================= */
  const groups = [
    { id: 'ceremony', en: 'Venue & ceremony', ko: '예식' },
    { id: 'sdm', en: 'Studio · dress · makeup', ko: '스드메' },
    { id: 'media', en: 'Photo & video', ko: '본식 촬영' },
    { id: 'attire', en: 'Rings & attire', ko: '예물·예복·한복' },
    { id: 'family', en: 'Family & invitations', ko: '상견례·예단·청첩장' },
    { id: 'travel', en: 'Travel & honeymoon', ko: '항공·신혼여행' },
  ];

  const SDM_PHOTO = ['sdm-separate', 'sdm-dm'];
  const categories = [
    /* ---------- ceremony ---------- */
    { id: 'venue', group: 'ceremony', en: 'Venue & slot', ko: '예식장', type: 'single', payer: 'half', venueCost: true, dflt: 'snu-std',
      desc: 'Rental or package fee. Meals are the next category. Prices are for a November 2027 date.',
      options: [
        { id: 'snu-std', venueId: 'snu', en: 'SNU Research Park · Sun or evening slot', ko: '서울대 연구공원 · 일반', low: 470 * M, typ: 470 * M, high: 470 * M, minGuests: 250, conf: 'high', src: ['snu-cost', 'snu-2027', 'snu-terms'],
          note: 'Package: hall, sound/lighting, basic live flowers, piano trio, 원판 album ×3, 폐백실. Minimum 250 guests. From Sep 2027 (450만 before).' },
        { id: 'snu-sat13', venueId: 'snu', en: 'SNU Research Park · Saturday 13:00', ko: '서울대 · 토 13시', low: 470 * M, typ: 470 * M, high: 470 * M, minGuests: 300, conf: 'high', src: ['snu-cost', 'snu-terms', 'snu-cal'],
          note: 'Prime slot with a 300-guest minimum. All November 2027 Saturday slots before 17:00 were booked by 29 Nov 2026.' },
        { id: 'sarang-sat', venueId: 'sarang', en: 'SaRang Church 언약채플 · Saturday', ko: '사랑의교회 · 토요일', low: 155 * M, typ: 155 * M, high: 170 * M, minGuests: 0, conf: 'high', src: ['sr-2027', 'sr-img', 'sr-2026'],
          note: 'Official total: 대관 40만 + flowers 80만 + parking/ushers 25만 + accompanist 10만. Slots 11, 13, 15, 17시. Members only. High = small 2027 increase (not yet announced).' },
        { id: 'sarang-fri', venueId: 'sarang', en: 'SaRang Church 언약채플 · Friday 17:00', ko: '사랑의교회 · 금 17시', low: 345 * M, typ: 345 * M, high: 360 * M, minGuests: 0, conf: 'high', src: ['sr-2027', 'sr-img'],
          note: 'Same items, but Friday flowers cost 270만 (Saturday flowers are shared by four ceremonies).' },
        { id: 'generic-hall', venueId: 'generic', en: 'Another Seoul hall (placeholder)', ko: '기타 웨딩홀', low: 200 * M, typ: 350 * M, high: 600 * M, minGuests: 200, conf: 'low', src: ['kca-hall'],
          note: 'For comparing a third hall: replace with a real quote. KCA Seoul medians: meal 8만, minimum 200 guests.' },
      ] },
    { id: 'meal', group: 'ceremony', en: 'Meals', ko: '식대', type: 'single', payer: 'guests', venueCost: true, dflt: 'snu-a',
      desc: 'Per billed guest: the larger of expected guests and the venue’s minimum guarantee. “By guest share” splits it by each side’s guests, which is common.',
      options: [
        { id: 'snu-a', venue: 'snu', dfltFor: 'snu', en: 'SNU buffet A', unit: 'perGuest', low: 68000, typ: 68000, high: 68000, conf: 'high', src: ['snu-cost', 'snu-2027'], note: 'Unlimited drinks incl. alcohol. 65,000 until Aug 2027.' },
        { id: 'snu-b', venue: 'snu', en: 'SNU buffet B', unit: 'perGuest', low: 80000, typ: 80000, high: 80000, conf: 'high', src: ['snu-cost', 'snu-2027'], note: '77,000 until Aug 2027.' },
        { id: 'snu-c', venue: 'snu', en: 'SNU buffet C', unit: 'perGuest', low: 94000, typ: 94000, high: 94000, conf: 'high', src: ['snu-cost'], note: '90,000 until Aug 2027.' },
        { id: 'sarang-meal', venue: 'sarang', dfltFor: 'sarang', en: 'SaRang reception meal (피로연)', unit: 'perGuest', low: 40000, typ: 40000, high: 45000, conf: 'high', src: ['sr-2027', 'sr-img'], note: 'VAT included. Menu, room and minimum are not published: ask when applying.' },
        { id: 'generic-meal', venue: 'other', dfltFor: 'generic', en: 'Seoul hall meal (median)', unit: 'perGuest', low: 65000, typ: 80000, high: 90000, conf: 'high', src: ['kca-hall'], note: 'KCA Seoul median, Sept 2026. Gangnam passed 90,000 in Dec 2025.' },
      ] },
    { id: 'flowers', group: 'ceremony', en: 'Flower upgrades', ko: '꽃장식 추가', type: 'multi', payer: 'half', venueCost: true, dflt: [],
      imgs: [
        { venue: 'snu', url: 'https://mblogthumb-phinf.pstatic.net/MjAyMzEwMjJfOTYg/MDAxNjk3OTQ5NjU1MDc4.y74j1LJe8JNm4RKBzaAtsbqRT61MeYxWCjq_Fx4PXQQg.2fqWgUZSYnFdYSNaIt8dPoqojeRn7PvYMFUMn2Dtds4g.JPEG.snuweddinghall/%EC%9B%A8%EB%94%A9%ED%99%80_%EA%B8%B0%EB%B3%B8.jpg?type=w800', caption: 'SNU basic flowers (included)', src: ['snu-flowers'] },
        { venue: 'snu', url: 'https://mblogthumb-phinf.pstatic.net/MjAyMzEwMjJfMjQg/MDAxNjk3OTM4NTA2NzYz.ffgO3te-EdbkpbPB75LKlLHxgMsjEwGA_5h9VbzBWJMg.d2xeUgx__eMSRWnQii_g2hrbvnFYLLRBAubnDNZ9LZ4g.JPEG.snuweddinghall/KakaoTalk_20231014_152517889.jpg?type=w800', caption: 'SNU full-hall live-flower upgrade', src: ['snu-flowers'] },
      ],
      desc: 'Basic live flowers are included at SNU (outside florists are not allowed there). SaRang’s flowers are already in its church total.',
      options: [
        { id: 'snu-fl-stage', venue: 'snu', en: 'Extra flowers · stage', low: 120 * M, typ: 120 * M, high: 120 * M, conf: 'high', src: ['snu-cost'], note: 'Flowers are wrapped for guests afterwards.' },
        { id: 'snu-fl-entr', venue: 'snu', en: 'Extra flowers · aisle entrance', low: 150 * M, typ: 150 * M, high: 150 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'snu-fl-aisle', venue: 'snu', en: 'Extra flowers · full aisle', low: 380 * M, typ: 380 * M, high: 380 * M, conf: 'high', src: ['snu-cost', 'snu-flowers'], img: 'https://mblogthumb-phinf.pstatic.net/MjAyMzEwMjJfMjQg/MDAxNjk3OTM4NTA2NzYz.ffgO3te-EdbkpbPB75LKlLHxgMsjEwGA_5h9VbzBWJMg.d2xeUgx__eMSRWnQii_g2hrbvnFYLLRBAubnDNZ9LZ4g.JPEG.snuweddinghall/KakaoTalk_20231014_152517889.jpg?type=w800', note: 'Pictured: full-hall live flowers (venue blog, 2023). Staff show photos of the other upgrades at the visit.' },
        { id: 'snu-fl-room-a', venue: 'snu', en: 'Bride’s room upgrade A', low: 50 * M, typ: 50 * M, high: 50 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'snu-fl-room-b', venue: 'snu', en: 'Bride’s room upgrade B', low: 90 * M, typ: 90 * M, high: 90 * M, conf: 'high', src: ['snu-cost'], note: 'One blog says upgrades are free when both of you are alumni (unverified).' },
        { id: 'generic-flowers', venue: 'other', en: 'Hall flower decoration (estimate)', low: 100 * M, typ: 200 * M, high: 400 * M, conf: 'low', note: 'Not researched: get a quote.' },
      ] },
    { id: 'venueExtras', group: 'ceremony', en: 'Venue extras', ko: '예식 부대 옵션', type: 'multi', payer: 'half', venueCost: true, dflt: [],
      options: [
        { id: 'snu-relay', venue: 'snu', en: 'Live stream of the ceremony', low: 55000, typ: 55000, high: 55000, conf: 'high', src: ['snu-cost'], note: 'Handy for friends in the US.' },
        { id: 'snu-prevideo', venue: 'snu', en: 'Pre-ceremony video screening', low: 77000, typ: 77000, high: 77000, conf: 'high', src: ['snu-cost'] },
        { id: 'snu-yedo', venue: 'snu', en: '예도 (honour guard)', low: 110000, typ: 110000, high: 110000, conf: 'high', src: ['snu-cost'] },
        { id: 'snu-pages', venue: 'snu', en: 'Extra 원판 album pages', unit: 'perUnit', qty: 2, qtyLabel: 'Pages', low: 66000, typ: 66000, high: 66000, conf: 'high', src: ['snu-cost'] },
        { id: 'generic-wonpan', venue: 'other', en: '원판 group photos (hall)', low: 50 * M, typ: 50 * M, high: 60 * M, conf: 'high', src: ['kca-hall'], note: 'Included in the SNU package.' },
        { id: 'shuttle', en: 'Chartered guest shuttle (estimate)', low: 30 * M, typ: 45 * M, high: 60 * M, conf: 'low', note: 'Not researched. SNU has no shuttle and is up a hill from 낙성대역.' },
      ] },
    { id: 'mc', group: 'ceremony', en: 'MC', ko: '사회자', type: 'single', payer: 'couple', dflt: 'mc-friend',
      options: [
        { id: 'mc-friend', en: 'Friend as MC (thank-you gift)', low: 10 * M, typ: 20 * M, high: 30 * M, conf: 'low', note: 'Community norm: 10–30만 as thanks.' },
        { id: 'mc-pro', en: 'Professional MC', low: 30 * M, typ: 33 * M, high: 40 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 33만 (national 30만).' },
        { id: 'mc-snu', venue: 'snu', en: 'SNU in-house MC', low: 165000, typ: 165000, high: 275000, conf: 'high', src: ['snu-cost'], note: '16.5만 or 27.5만 depending on whether officiant service is included; confirm which.' },
      ] },
    { id: 'officiant', group: 'ceremony', en: 'Officiant', ko: '주례', type: 'single', payer: 'couple', dflt: 'off-none',
      options: [
        { id: 'off-none', en: 'No 주례 (주례 없는 예식)', low: 0, typ: 0, high: 0, conf: 'high', src: ['noofficiant'], note: '44% of adults say a 주례사 is unnecessary (Nov 2026).' },
        { id: 'off-mentor', en: 'Mentor or professor (사례비)', low: 16 * M, typ: 20 * M, high: 30 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 20만.' },
        { id: 'off-pastor', venue: 'sarang', dfltFor: 'sarang', en: 'Church pastor (사례, estimate)', low: 20 * M, typ: 30 * M, high: 50 * M, conf: 'low', note: 'Officiant rules and honoraria are not published. Ask the church office, 02-3495-1006.' },
      ] },
    { id: 'music', group: 'ceremony', en: '축가 & music', ko: '축가·연주', type: 'multi', payer: 'couple', dflt: ['mu-friend'],
      desc: 'SNU includes a piano trio; SaRang’s total includes the accompanist.',
      options: [
        { id: 'mu-friend', en: 'Friend sings 축가 (thank-you)', low: 10 * M, typ: 20 * M, high: 30 * M, conf: 'low' },
        { id: 'mu-pro', en: 'Professional 축가 singer', low: 25 * M, typ: 32 * M, high: 40 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 32만.' },
        { id: 'mu-snu-solo', venue: 'snu', en: 'SNU solo 축가', low: 165000, typ: 165000, high: 165000, conf: 'high', src: ['snu-cost'] },
        { id: 'mu-snu-jazz', venue: 'snu', en: 'SNU jazz quartet', low: 44 * M, typ: 44 * M, high: 44 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'mu-snu-vocal', venue: 'snu', en: 'SNU vocal quartet + piano', low: 55 * M, typ: 55 * M, high: 55 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'mu-snu-lobby', venue: 'snu', en: 'SNU lobby trio', low: 33 * M, typ: 33 * M, high: 33 * M, conf: 'high', src: ['snu-cost'] },
      ] },
    { id: 'pyebaek', group: 'ceremony', en: '폐백', ko: '폐백', type: 'single', payer: 'bride', dflt: 'pb-skip',
      desc: 'Traditional bow to the groom’s family after the ceremony. At most 1–2 couples in 10 still do it.',
      options: [
        { id: 'pb-skip', en: 'Skip 폐백', low: 0, typ: 0, high: 0, conf: 'high', src: ['pyebaek'] },
        { id: 'pb-snu', venue: 'snu', en: '폐백 at SNU (수모 + food)', low: 40 * M, typ: 50 * M, high: 60 * M, conf: 'high', src: ['snu-cost', 'kca-hall'], note: 'Room and supplies included; 수모 15만 (official); food at the Seoul median of 35만.' },
        { id: 'pb-sarang', venue: 'sarang', en: '폐백 at SaRang (fee + food)', low: 35 * M, typ: 45 * M, high: 55 * M, conf: 'high', src: ['sr-2027', 'kca-hall'], note: 'Church fee 10만; food charged separately (Seoul median 35만).' },
        { id: 'pb-generic', venue: 'other', en: '폐백 (food + 수모)', low: 40 * M, typ: 50 * M, high: 60 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul medians: food 35만, 수모 15만.' },
      ] },
    { id: 'favors', group: 'ceremony', en: 'Guest favors', ko: '답례품', type: 'single', payer: 'half', dflt: 'fav-none',
      options: [
        { id: 'fav-none', en: 'None (the meal is the thank-you)', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'fav-tteok', en: '답례떡 per attending guest', unit: 'perAttendee', low: 2500, typ: 3800, high: 11000, conf: 'med', src: ['mgdj'] },
        { id: 'fav-snu', venue: 'snu', en: 'SNU wine / red-ginseng gift', unit: 'perUnit', qty: 20, qtyLabel: 'Gifts', low: 68000, typ: 68000, high: 68000, conf: 'high', src: ['snu-cost'], note: 'Prepaid; cannot replace meals below the guarantee. Typically for parents’ special guests.' },
      ] },
    { id: 'bouquet', group: 'ceremony', en: 'Bouquet & corsages', ko: '부케·부토니에', type: 'single', payer: 'couple', dflt: 'bq-hall',
      options: [
        { id: 'bq-hall', en: 'Bouquet set via hall or shop', low: 25 * M, typ: 29 * M, high: 35 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 29만; usually bouquet + boutonniere + about 6 corsages.' },
        { id: 'bq-florist', en: 'Independent florist (estimate)', low: 15 * M, typ: 22 * M, high: 35 * M, conf: 'low' },
        { id: 'bq-included', en: 'Included in a package', low: 0, typ: 0, high: 0, conf: 'med' },
      ] },

    /* ---------- 스드메 ---------- */
    { id: 'sdm', group: 'sdm', en: '스드메 package', ko: '스드메', type: 'single', payer: 'couple', dflt: 'sdm-kca',
      desc: 'Most couples buy studio + dress + makeup as one package. Platform prices are base prices; the extras category below adds the usual on-site charges.',
      options: [
        { id: 'sdm-separate', en: 'Book studio, dress and makeup separately', low: 0, typ: 0, high: 0, conf: 'high', note: 'Choose each in the next three categories.' },
        { id: 'sdm-budget', en: 'Package · budget', low: 165 * M, typ: 200 * M, high: 229 * M, conf: 'med', src: ['oding'], note: 'e.g. ST정우 + 제니벨르 + 설영, 165–229만 (platform base price).' },
        { id: 'sdm-standard', en: 'Package · standard', low: 240 * M, typ: 280 * M, high: 309 * M, conf: 'med', src: ['oding14', 'oding'], note: 'e.g. 원규 + 브라이드로체 + 유림 240–300만; 루미에 + 메이제인 + 유림 260–309만.' },
        { id: 'sdm-kca', en: 'Package · Gangnam typical', low: 270 * M, typ: 350 * M, high: 450 * M, conf: 'high', src: ['kca-sdm'], note: 'KCA Gangnam, Sept 2026 (n=566): 20-page album + frame, 1 ceremony + 3 shoot dresses, makeup for both days.' },
        { id: 'sdm-premium', en: 'Package · premium (청담)', low: 450 * M, typ: 550 * M, high: 700 * M, conf: 'low', src: ['kca-sdm'], note: 'Upper quartile to beyond the 90th percentile (592만) of the KCA survey; named high-end prices not verified.' },
        { id: 'sdm-dm', en: '드메 package (dress + makeup, no studio)', low: 150 * M, typ: 185 * M, high: 250 * M, conf: 'high', src: ['kca-sdm'], note: 'Pair with a photo option under Studio, e.g. a US engagement shoot.' },
      ] },
    { id: 'studio', group: 'sdm', en: 'Studio / pre-wedding photos', ko: '스튜디오', type: 'single', payer: 'couple', dflt: 'st-kca', when: { cat: 'sdm', in: SDM_PHOTO },
      inactiveText: 'Your 스드메 package includes the studio shoot. Pick “Book separately” or the 드메 package above to choose a different photo option.',
      desc: 'A Korean studio shoot is usually 3–5 months before the wedding, which means a summer trip. A US engagement shoot avoids that.',
      options: [
        { id: 'st-none', en: 'No pre-wedding shoot', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'st-us-sf', en: 'Engagement shoot in the Bay Area', cur: 'USD', low: 250, typ: 697, high: 2500, conf: 'med', src: ['eng-sf'], note: 'Median of 8 listings; 30 min–2 h. No Seoul trip needed.' },
        { id: 'st-us-chi', en: 'Engagement shoot in Chicago', cur: 'USD', low: 450, typ: 800, high: 1200, conf: 'med', src: ['eng-chi'], note: '$450–1,200 plus location permits $50–300 (typical = midpoint).' },
        { id: 'st-self', en: 'Self-portrait studio, Seoul', low: 25 * M, typ: 25 * M, high: 30 * M, conf: 'med', src: ['lighthouse'], note: '60 min, 3 looks, 6 retouched; no dress.' },
        { id: 'st-outdoor', en: 'Seoul outdoor snap', low: 67 * M, typ: 75 * M, high: 90 * M, conf: 'med', src: ['moca'], note: 'About 5 h at 2–3 locations; dress not included.' },
        { id: 'st-fixed', en: 'Fixed-price studio (no package)', low: 88 * M, typ: 118 * M, high: 143 * M, conf: 'med', src: ['theandu'], note: '더앤드유 basic / half day / full day; dress not included.' },
        { id: 'st-kca', en: 'Wedding studio, standard', low: 134 * M, typ: 152 * M, high: 176 * M, conf: 'high', src: ['kca-sdm'], note: 'KCA Gangnam, Sept 2026: album + frame.' },
        { id: 'st-premium', en: 'Premium studio (청담)', low: 300 * M, typ: 330 * M, high: 350 * M, conf: 'low', src: ['kgwed'], note: 'Wholesale estimates for top studios.' },
      ] },
    { id: 'dress', group: 'sdm', en: 'Dress', ko: '드레스', type: 'single', payer: 'couple', dflt: 'dr-kca', when: { cat: 'sdm', in: ['sdm-separate'] },
      inactiveText: 'Your package includes the dress. Choose “Book separately” above to price the dress on its own.',
      options: [
        { id: 'dr-kca', en: 'Rental, ceremony + shoot (Gangnam)', low: 140 * M, typ: 178 * M, high: 222 * M, conf: 'high', src: ['kca-sdm'], note: '1 ceremony + 3 shoot dresses.' },
        { id: 'dr-ceremony', en: 'Rental, ceremony dress only', low: 121 * M, typ: 158 * M, high: 204 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'dr-outside', en: 'Rental outside Gangnam', low: 72 * M, typ: 104 * M, high: 146 * M, conf: 'med', src: ['kca-sdm'], note: 'Small sample (n=16).' },
        { id: 'dr-us-buy', en: 'Buy a gown in the US', cur: 'USD', low: 1200, typ: 2000, high: 3200, conf: 'high', src: ['knot'], note: 'Gown only; alterations and a shoot dress are extra.' },
      ] },
    { id: 'makeup', group: 'sdm', en: 'Makeup', ko: '메이크업', type: 'single', payer: 'couple', dflt: 'mk-silj', when: { cat: 'sdm', in: ['sdm-separate'] },
      inactiveText: 'Your package includes makeup.',
      options: [
        { id: 'mk-silj', en: 'Makeup by 실장', low: 69 * M, typ: 77 * M, high: 102 * M, conf: 'high', src: ['kca-sdm'], note: 'Ceremony + shoot, KCA Gangnam.' },
        { id: 'mk-bu', en: 'Makeup by 부원장', low: 76 * M, typ: 88 * M, high: 110 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'mk-won', en: 'Makeup by 원장', low: 82 * M, typ: 100 * M, high: 121 * M, conf: 'high', src: ['kca-sdm'] },
      ] },
    { id: 'sdmExtras', group: 'sdm', en: '스드메 extra charges', ko: '추가금', type: 'multi', payer: 'couple', dflt: ['ex-fitting', 'ex-helper-day', 'ex-helper-shoot', 'ex-original', 'ex-retouch'],
      desc: 'The charges package prices leave out. 55% of studios sell photo files separately; 76% of dress shops charge fitting fees (KCA, Nov 2026).',
      options: [
        { id: 'ex-fitting', en: 'Fitting fee per dress-shop visit', unit: 'perUnit', qty: 3, qtyLabel: 'Shops visited', low: 55000, typ: 60000, high: 100000, conf: 'high', src: ['kca-sdm', 'kca-fit'] },
        { id: 'ex-helper-day', en: 'Dress helper, wedding day', low: 25 * M, typ: 25 * M, high: 32 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-helper-shoot', en: 'Dress helper, shoot day', low: 25 * M, typ: 25 * M, high: 32 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-original', en: 'Original photo files (원본)', low: 30 * M, typ: 38 * M, high: 38 * M, conf: 'high', src: ['kca-sdm', 'kca-files'] },
        { id: 'ex-retouch', en: 'Retouched files (수정본)', low: 14 * M, typ: 14 * M, high: 19 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-pick', en: 'Choosing a specific dress (지정비)', low: 50 * M, typ: 82 * M, high: 100 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-2nd', en: 'Second-half dress (2부 드레스)', low: 38 * M, typ: 50 * M, high: 65 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-fitsnap', en: 'Fitting-day snap (가봉스냅)', low: 44 * M, typ: 72 * M, high: 99 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-early', en: 'Early-start fee (makeup)', low: 11 * M, typ: 14 * M, high: 16 * M, conf: 'high', src: ['kca-sdm', 'kca-fit'] },
        { id: 'ex-travel', en: 'Makeup artist travel (출장비)', low: 11 * M, typ: 15 * M, high: 22 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'ex-album', en: 'Extra album pages', unit: 'perUnit', qty: 10, qtyLabel: 'Pages', low: 3 * M, typ: 3 * M, high: 3 * M, conf: 'high', src: ['kca-sdm'] },
      ] },
    { id: 'parentsMakeup', group: 'sdm', en: 'Parents’ hair & makeup', ko: '혼주 메이크업', type: 'multi', payer: 'half', dflt: ['pm-mothers', 'pm-fathers'],
      desc: 'Usually both mothers and both fathers. SNU does not allow outside 혼주 makeup on site.',
      options: [
        { id: 'pm-mothers', en: 'Mothers, at a makeup shop', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 24 * M, typ: 30 * M, high: 33 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'pm-fathers', en: 'Fathers, at a makeup shop', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 7 * M, typ: 9 * M, high: 10 * M, conf: 'high', src: ['kca-sdm'] },
        { id: 'pm-snu-w', venue: 'snu', en: 'SNU in-house, women', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 165000, typ: 165000, high: 165000, conf: 'high', src: ['snu-cost'], note: 'Book 2 months ahead.' },
        { id: 'pm-snu-m', venue: 'snu', en: 'SNU in-house, men', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 55000, typ: 55000, high: 55000, conf: 'high', src: ['snu-cost'] },
      ] },

    /* ---------- media ---------- */
    { id: 'snap', group: 'media', en: 'Ceremony photos', ko: '본식 스냅', type: 'single', payer: 'couple', dflt: 'sn-2',
      desc: 'Outside snap photographers are allowed at SNU. Book 6+ months ahead for November.',
      options: [
        { id: 'sn-none', en: 'None (venue 원판 only)', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'sn-iphone', en: 'iPhone snap', low: 33 * M, typ: 35 * M, high: 35 * M, conf: 'med', src: ['heuer'], note: '500+ photos, originals the same day. 33만 if contracted by 31 Dec 2026.' },
        { id: 'sn-1', en: 'Snap, 1 photographer', low: 484000, typ: 88 * M, high: 110 * M, conf: 'med', src: ['oding-snap', 'joiede'] },
        { id: 'sn-2', en: 'Snap, 2 photographers', low: 120 * M, typ: 125 * M, high: 130 * M, conf: 'med', src: ['joiede', 'loveus'], note: 'e.g. 주아드 130만: all originals, 60 retouched, 60-page album.' },
        { id: 'sn-snu1', venue: 'snu', en: 'SNU in-house snap I (40 pages)', low: 77 * M, typ: 77 * M, high: 77 * M, conf: 'high', src: ['snu-cost'], note: '2 photographers; original files cost extra.' },
        { id: 'sn-snu2', venue: 'snu', en: 'SNU in-house snap II (50 pages)', low: 99 * M, typ: 99 * M, high: 99 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'sn-hall', venue: 'other', en: 'Hall in-house photos', low: 70 * M, typ: 85 * M, high: 100 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 85만.' },
      ] },
    { id: 'video', group: 'media', en: 'Ceremony video', ko: '본식 영상', type: 'single', payer: 'couple', dflt: 'vd-2cam',
      options: [
        { id: 'vd-none', en: 'None', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'vd-basic', en: 'Basic, 1 operator 1 camera', low: 30 * M, typ: 32 * M, high: 34 * M, conf: 'med', src: ['rauv', 'oding-movie'] },
        { id: 'vd-2cam', en: '1 operator, 2 cameras', low: 35 * M, typ: 50 * M, high: 60 * M, conf: 'med', src: ['oding-movie'] },
        { id: 'vd-cine', en: 'Cinematic, 2 operators', low: 85 * M, typ: 100 * M, high: 130 * M, conf: 'med', src: ['rauv', 'oding-movie'], note: 'Highlight film from 4 min plus interviews.' },
        { id: 'vd-premium', en: 'Premium film', low: 154 * M, typ: 180 * M, high: 220 * M, conf: 'med', src: ['oding-movie'] },
        { id: 'vd-snu-hd', venue: 'snu', en: 'SNU in-house Full HD', low: 55 * M, typ: 55 * M, high: 55 * M, conf: 'high', src: ['snu-cost'] },
        { id: 'vd-snu-4k', venue: 'snu', en: 'SNU in-house 4K', low: 77 * M, typ: 77 * M, high: 77 * M, conf: 'high', src: ['snu-cost'] },
      ] },

    /* ---------- attire & rings ---------- */
    { id: 'rings', group: 'attire', en: 'Wedding rings', ko: '예물 반지', type: 'single', payer: 'couple', dflt: 'rg-jongno',
      desc: 'Survey average for all 예물: 588만 (듀오 2026).',
      options: [
        { id: 'rg-mass', en: 'Couple bands, mass brand', low: 60 * M, typ: 100 * M, high: 300 * M, conf: 'med', src: ['lloyd'], note: 'e.g. Lloyd: lab-grown pavé bands 59.9–79.9만 each.' },
        { id: 'rg-jongno', en: 'Couple bands, 종로/청담 jeweller', low: 200 * M, typ: 300 * M, high: 400 * M, conf: 'med', src: ['lloyd'] },
        { id: 'rg-lab', en: 'Lab-grown diamond ring + bands (estimate)', low: 100 * M, typ: 150 * M, high: 250 * M, conf: 'low', src: ['labgrown'], note: 'Lab-grown costs 1/5–1/10 of natural.' },
        { id: 'rg-natural', en: 'Natural 1ct diamond + bands', low: 600 * M, typ: 800 * M, high: 1000 * M, conf: 'low', src: ['marryfit'] },
        { id: 'rg-luxury', en: 'Luxury bands (Cartier / Tiffany pair)', low: 666 * M, typ: 810 * M, high: 954 * M, conf: 'med', src: ['luxring'], note: 'Cartier Love 333만, Tiffany 477만 per ring after 2026 increases.' },
      ] },
    { id: 'gifts', group: 'attire', en: 'Other 예물', ko: '예물 (시계·세트)', type: 'single', payer: 'couple', dflt: 'gf-none',
      options: [
        { id: 'gf-none', en: 'No other 예물', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'gf-tudor', en: 'Watch: Tudor Black Bay 58', low: 648 * M, typ: 648 * M, high: 648 * M, conf: 'med', src: ['watch'] },
        { id: 'gf-rolex', en: 'Watch: Rolex Datejust 41', low: 1834 * M, typ: 1834 * M, high: 1834 * M, conf: 'med', src: ['watch'] },
        { id: 'gf-set', en: 'Bride’s jewellery set (estimate)', low: 200 * M, typ: 300 * M, high: 500 * M, conf: 'low', note: 'Not researched; vendor marketing only.' },
      ] },
    { id: 'suit', group: 'attire', en: 'Groom’s suit', ko: '예복', type: 'single', payer: 'couple', dflt: 'su-rent',
      options: [
        { id: 'su-rent', en: 'Tuxedo rental via dress shop', low: 22 * M, typ: 25 * M, high: 30 * M, conf: 'high', src: ['kca-hall'], note: 'Seoul median 25만.' },
        { id: 'su-pkg', en: 'Suit rental package (1–3 outfits)', low: 22 * M, typ: 33 * M, high: 43 * M, conf: 'med', src: ['lussoso', 'vanni'] },
        { id: 'su-custom', en: 'Custom suit (estimate)', low: 80 * M, typ: 100 * M, high: 200 * M, conf: 'low', src: ['lussoso'] },
      ] },
    { id: 'hanbok', group: 'attire', en: 'Hanbok & parents’ attire', ko: '한복·혼주 예복', type: 'multi', payer: 'half', dflt: ['hb-mothers-rent'],
      desc: 'Mothers customarily wear hanbok. Couples often skip hanbok now unless doing 폐백.',
      options: [
        { id: 'hb-mothers-rent', en: 'Mothers’ hanbok rental', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 65000, typ: 25 * M, high: 35 * M, conf: 'med', src: ['hanboknam', 'silkroot'], note: 'Online rental from 6.5만; 종로 shops 25–35만.' },
        { id: 'hb-mothers-custom', en: 'Mothers’ custom hanbok (estimate)', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 40 * M, typ: 50 * M, high: 60 * M, conf: 'low' },
        { id: 'hb-couple-rent', en: 'Couple hanbok rental', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 14 * M, typ: 20 * M, high: 25 * M, conf: 'med', src: ['silkroot', 'minjungran'] },
        { id: 'hb-couple-custom', en: 'Couple custom hanbok', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 40 * M, typ: 50 * M, high: 60 * M, conf: 'med', src: ['silkroot'] },
        { id: 'hb-fathers', en: 'Fathers’ custom suits', unit: 'perPerson', qty: 2, qtyLabel: 'People', low: 57 * M, typ: 63 * M, high: 69 * M, conf: 'med', src: ['lussoso'], note: 'Online rental 6.5–10만 instead.' },
      ] },

    /* ---------- family & invitations ---------- */
    { id: 'meeting', group: 'family', en: '상견례 (families meet)', ko: '상견례', type: 'single', payer: 'groom', dflt: 'mt-mid',
      options: [
        { id: 'mt-casual', en: 'Private room, casual Korean', unit: 'perPerson', qty: 6, qtyLabel: 'People', low: 50000, typ: 55000, high: 60000, conf: 'low', src: ['g4marry'] },
        { id: 'mt-mid', en: 'Private-room course', unit: 'perPerson', qty: 6, qtyLabel: 'People', low: 60000, typ: 70000, high: 80000, conf: 'low', src: ['g4marry'] },
        { id: 'mt-premium', en: 'Premium course (e.g. 삼청각)', unit: 'perPerson', qty: 6, qtyLabel: 'People', low: 13 * M, typ: 13 * M, high: 15 * M, conf: 'low', src: ['g4marry'] },
      ] },
    { id: 'yedan', group: 'family', en: '예단 · 이바지 · 함', ko: '예단·이바지', type: 'single', payer: 'bride', dflt: 'yd-skip',
      desc: '83% of adults say 예단 and 예물 can be skipped or simplified (Sept 2026). Decide together with both families.',
      options: [
        { id: 'yd-skip', en: 'Skip (서로 생략)', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'yd-ibaji', en: '이바지 food only', low: 85 * M, typ: 90 * M, high: 145 * M, conf: 'med', src: ['ibaji'] },
        { id: 'yd-simple', en: 'Simplified cash 예단 + 이바지 (net)', low: 250 * M, typ: 340 * M, high: 500 * M, conf: 'low', src: ['yedan2020', 'ibaji'], note: 'e.g. 500만 cash 예단 with about half returned as 봉채비, plus 이바지 ~90만.' },
        { id: 'yd-avg', en: 'Survey average 예단 + 이바지', low: 700 * M, typ: 918 * M, high: 1100 * M, conf: 'med', src: ['duo2026'], note: '듀오 2026 averages: 예단 763만, 이바지 155만.' },
      ] },
    { id: 'invitations', group: 'family', en: 'Invitations', ko: '청첩장', type: 'single', payer: 'half', dflt: 'iv-paper',
      desc: 'Parents’ guests usually expect paper cards; everyone gets a mobile invitation.',
      options: [
        { id: 'iv-mobile', en: 'Mobile invitation only', low: 0, typ: 4900, high: 19800, conf: 'med', src: ['momento', 'theirmood'], note: 'Free with a Barunson paper order.' },
        { id: 'iv-paper', en: 'Paper + mobile', unit: 'perCard', qty: 150, minQty: 50, low: 790, typ: 1044, high: 1580, conf: 'med', src: ['barunson'], note: 'Per card incl. envelope at 200 cards; minimum order 50. Card count comes from the guest lists (paper rows), else 150.' },
      ] },
    { id: 'planner', group: 'family', en: 'Wedding planner', ko: '웨딩플래너', type: 'single', payer: 'couple', dflt: 'pl-free',
      options: [
        { id: 'pl-self', en: 'Self-planned', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'pl-free', en: 'Non-accompanying planner (비동행)', low: 0, typ: 0, high: 0, conf: 'med', src: ['planner'], note: 'Free to you: about 30% commission is built into 스드메 prices.' },
        { id: 'pl-accompany', en: 'Accompanying planner, 3 visits (동행)', low: 30 * M, typ: 30 * M, high: 45 * M, conf: 'med', src: ['planner'], note: '15만 per visit. Useful from abroad: the planner can join your parents.' },
      ] },

    /* ---------- travel ---------- */
    { id: 'flights', group: 'travel', en: 'Flights to Seoul', ko: '항공권', type: 'single', payer: 'couple', dflt: 'fl-nonstop',
      desc: 'Per trip for both of you (SFO + ORD round trips). Three trips is typical: 상견례/venue, dress and shoot, the wedding.',
      options: [
        { id: 'fl-nonstop', en: 'Both nonstop (SFO + ORD)', unit: 'perTrip', qty: 3, qtyLabel: 'Trips', cur: 'USD', low: 1906, typ: 2550, high: 3513, conf: 'med', src: ['kayak-sfo', 'kayak-ord'], note: 'SFO $695–1,347 + ORD $1,211–2,166 (Kayak, Nov 2026). ORD nonstop is Korean Air only.' },
        { id: 'fl-onestop', en: 'SFO nonstop + ORD one-stop', unit: 'perTrip', qty: 3, qtyLabel: 'Trips', cur: 'USD', low: 1485, typ: 1830, high: 2550, conf: 'med', src: ['kayak-sfo', 'kayak-ord'], note: 'One-stop from Chicago from about $790–830.' },
        { id: 'fl-points', en: 'Paid with points / by family', unit: 'perTrip', qty: 3, qtyLabel: 'Trips', low: 0, typ: 0, high: 0, conf: 'high' },
      ] },
    { id: 'lodging', group: 'travel', en: 'Lodging in Seoul', ko: '숙소', type: 'single', payer: 'couple', dflt: 'ld-family',
      options: [
        { id: 'ld-family', en: 'Stay with family', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'ld-hotel', en: 'Hotel / Airbnb (estimate)', unit: 'perNight', qty: 10, qtyLabel: 'Nights', low: 10 * M, typ: 15 * M, high: 25 * M, conf: 'low', note: 'Not researched; set your own rate.' },
      ] },
    { id: 'honeymoon', group: 'travel', en: 'Honeymoon', ko: '신혼여행', type: 'single', payer: 'couple', dflt: 'hm-bali',
      desc: 'Survey average 1,030만 (듀오 2026). Hanatour bookings Jan–Aug 2026: Bali 38%, Maldives 14%, Hawaii 12%.',
      options: [
        { id: 'hm-bali', en: 'Bali', low: 600 * M, typ: 650 * M, high: 700 * M, conf: 'low', src: ['honeymoon'] },
        { id: 'hm-hawaii', en: 'Hawaii', low: 900 * M, typ: 1000 * M, high: 1100 * M, conf: 'low', src: ['honeymoon'] },
        { id: 'hm-maldives', en: 'Maldives or Europe', low: 1000 * M, typ: 1200 * M, high: 1500 * M, conf: 'low', src: ['honeymoon'] },
        { id: 'hm-avg', en: 'Survey average', low: 1030 * M, typ: 1030 * M, high: 1030 * M, conf: 'med', src: ['duo2026'] },
        { id: 'hm-later', en: 'Short trip now, longer later (estimate)', low: 0, typ: 150 * M, high: 300 * M, conf: 'low' },
      ] },
    { id: 'usReception', group: 'travel', en: 'US gathering for friends', ko: '미국 피로연', type: 'single', payer: 'couple', dflt: 'us-none',
      options: [
        { id: 'us-none', en: 'None', low: 0, typ: 0, high: 0, conf: 'high' },
        { id: 'us-sf', en: 'Small dinner in the Bay Area', unit: 'perPerson', qty: 30, qtyLabel: 'Guests', cur: 'USD', low: 100, typ: 150, high: 200, conf: 'low', src: ['sf-private'], note: 'All-in estimate incl. service and tax.' },
        { id: 'us-chi', en: 'Small dinner in Chicago', unit: 'perPerson', qty: 30, qtyLabel: 'Guests', cur: 'USD', low: 75, typ: 110, high: 150, conf: 'low', src: ['chi-private'] },
      ] },
  ];

  /* ======================= venues ======================= */
  const venues = [
    {
      id: 'snu', short: 'SNU', name: 'SNU Research Park Wedding Hall', ko: '서울대학교 연구공원 웨딩홀',
      alerts: [
        { level: 'warn', title: 'SNU affiliates only', short: 'and their children', text: 'Alumni or current students and their children, faculty and staff, and SNU foundation donors and their children. A graduation or enrollment certificate is required.', src: ['snu-cost'] },
        { level: 'warn', title: 'Nov 2027 Saturdays before 17:00 are gone', short: 'Dec opens Dec 1', text: 'Dates open by phone one year ahead on the 1st at 10:00 KST. Left on Nov 29: Saturday 18:30 (17:00 on Nov 20) and Sundays from 15:00 (11:00 on Nov 28). December 2027 opens Dec 1, 10:00 KST = Mon Nov 30, 5 pm PT.', src: ['snu-cal', 'snu-res', 'snu-rev2'] },
      ],
      facts: [
        ['Booking', 'Phone, 1st of month 10:00 KST · couple calls · deposit within minutes', ['snu-res', 'snu-2811']],
        ['Hall', '160 seats · buffet on the floor below', ['snu-cost']],
        ['Slots', 'Sat & Sun 11 · 13 · 15 · 17 · 18:30', ['snu-slots']],
        ['Package', '470만 (incl. basic flowers, piano trio, 원판 album)', ['snu-cost', 'snu-2027']],
        ['Meals', '6.8 / 8.0 / 9.4만 per guest, drinks incl.', ['snu-cost']],
        ['Minimum', '250 guests (Sat 13:00: 300)', ['snu-terms']],
        ['Deposit', '200만 · full refund 150+ days out', ['snu-terms']],
        ['Getting there', 'Car (2 h free) · bus 관악02 from 낙성대역', ['snu-loc']],
        ['Contact', '02-878-0465 · 관악로 1, 연구공원 본관', []],
      ],
      pros: ['Bright white hall with stepped seating: every guest sees the ceremony.', 'Free underground parking, the best among SNU’s halls.', 'Transparent official price list; piano trio included.', 'Food well reviewed (장어덮밥, cube steak, 딱새우회).'],
      cons: ['Restricted to SNU affiliates; prime Saturday slots for Nov 2027 are gone.', 'Hard to reach without a car (hill, no shuttle).', '2-hour banquet with buffet lines can feel rushed.', 'Some find the hall “cold white”; aisle has steps; building is ageing.', '250-guest minimum means paying for empty seats with a smaller list.'],
      photos: [
        { url: 'https://www.snuwedding.co.kr/image/main/gallery01.jpg', caption: 'Hall and aisle flowers' },
        { url: 'https://www.snuwedding.co.kr/_data/file/bbsData/98ba1ed7cb1faf61e52820fbb61c05c7.jpg', caption: 'Banquet hall (B1)' },
        { url: 'https://k.kakaocdn.net/dn/0jNgK/btsQ6RDWOIp/aNn6PV9EOGNQXGc34I3rWk/img_xl.jpg', caption: 'Bride’s room (renewed Oct 2025)' },
        { url: 'https://www.snuwedding.co.kr/_data/file/bbsData/76cfc87ae56fa873e1faa7e0bd2ae2f7.jpg', caption: '폐백실' },
      ],
      apply: [
        { id: 'docs', t: 'Prepare eligibility proof, money and date choices', when: 'before the 1st', d: '졸업증명서 (or diploma copy) or 재학증명서 (or student ID copy) as a PDF, 200만 ready to transfer, and a ranked list of dates and times.', src: ['snu-cost'] },
        { id: 'visit', t: 'Book a consultation visit (before or after booking)', when: 'optional', d: 'Phone 02-878-0465 or the Kakao channel. Visits run on wedding days (~1 h: prices, then a tour with that day’s flowers). Staff show photos of each flower upgrade.', src: ['snu-res', 'snu-call'] },
        { id: 'call', t: 'Call at 10:00 KST on the 1st, one year ahead', when: 'Dec 2027 → Mon Nov 30, 5 pm PT', d: 'Only the bride or groom should call (venue notice). Expect 15–300 attempts; they ask both names, phones, whether you consulted, and your ranked slots.', src: ['snu-2811', 'snu-call2', 'snu-call3'] },
        { id: 'deposit', t: 'Transfer the 200만 deposit immediately', when: 'within minutes', d: 'The account arrives by text ~2 min after the call; contracts go in order of deposit and unpaid holds are cancelled. Then fill in the web form on the reservation page.', src: ['snu-cost', 'snu-call'] },
        { id: 'contract', t: 'Sign and return the contract by email', when: 'same day', d: 'Contract and terms arrive by email around noon; return them signed with the graduation certificate.', src: ['snu-call'] },
        { id: 'tasting', t: 'Menu tasting (up to 4 people free)', when: '2–3 months before', d: 'Book by phone; held 30 minutes before that day’s first ceremony.', src: ['snu-cost', 'snu-tasting'] },
        { id: 'count', t: 'Final guest count', when: '≥10 days before', d: 'No changes, even reductions, within 10 days; additions in tens; you pay the contracted count.', src: ['snu-terms', 'snu-weeks'] },
        { id: 'options', t: 'Decide flowers, extras and parents’ makeup', when: '2 weeks before', d: 'Upgrades: stage 120만, aisle entrance 150만, full aisle 380만, bride’s room A 50만 / B 90만. Outside florists are not allowed. Parents’ makeup through the partner salon, booked 2 months ahead.', src: ['snu-cost'] },
        { id: 'week', t: 'Send music, video, meal-ticket sample and MC script', when: 'wedding week (by Wed)', d: 'Up to 4 songs can change. You print meal tickets yourselves. Bring six 5×7 photos for the photo table.', src: ['snu-weeks', 'snu-cost'] },
        { id: 'day', t: 'Wedding day', when: 'D-day', d: 'For 13:00: bride’s room 11:15, family photos 12:00 (required for 11–17시), banquet 12:30–14:30, settle the bill 14:30–15:00. 원판 albums arrive ~3 months later.', src: ['snu-slots'] },
      ],
      links: [{ label: 'Price guide', url: 'https://www.snuwedding.co.kr/snu/guide_cost' }, { label: 'Availability calendar', url: 'https://www.snuwedding.co.kr/snu/reservation?&year=2027&month=11' }, { label: 'Location', url: 'https://www.snuwedding.co.kr/snu/snu_location' }, { label: 'Kakao channel', url: 'https://pf.kakao.com/_NpvmK' }],
    },
    {
      id: 'sarang', short: 'SaRang', name: 'SaRang Church · Covenant Chapel', ko: '사랑의교회 언약채플',
      alerts: [
        { level: 'warn', title: 'Members only', short: '6+ months + baptism', text: 'On the application date, one of you or a parent must have been a registered member for 6+ months, and one of you must be baptized (elsewhere counts; infant baptism needs confirmation). No non-member route.', src: ['sr-2027'] },
        { level: 'warn', title: 'Nov 2027 needs an existing member', short: 'else Jan–Apr 2028', text: 'Membership is counted on the application date (expected ~May 2–15, 2027). Registering today reaches 6 months only on ~May 29, 2027. If neither of you nor a parent is already registered, the realistic round is Jan–Apr 2028 (notice ~late Aug 2027).', src: ['sr-2027', 'sr-b0503'] },
        { level: 'info', title: 'Date by lottery', short: 'watch the bulletin too', text: 'About two weeks to apply, then an order lottery a week later. The 2026 Sep–Dec round was announced only in the Sunday bulletin, not the notice board.', src: ['sr-bulletin', 'sr-b0503'] },
      ],
      facts: [
        ['Booking', 'Window ~early May 2027 → order lottery · watch notices + bulletin', ['sr-2027', 'sr-b0503']],
        ['Slots', 'Sat 11 · 13 · 15 · 17 · Fri 17 (no Sundays)', ['sr-2027']],
        ['Church total', '155만 Sat (incl. flowers, ushers, accompanist)', ['sr-img']],
        ['Meals', '4만 per guest (room & minimum not published)', ['sr-img']],
        ['Minimum', 'Not published', []],
        ['폐백', '10만 + food', ['sr-img']],
        ['Getting there', '서초역 Line 2 direct · 245-space garage', ['sr-map']],
        ['Contact', '02-3495-1006 · ciel0822@sarang.org', ['sr-2027']],
      ],
      pros: ['Very low cost: about a quarter of a typical Seoul hall.', 'Central, directly connected to 서초역 (Line 2), large garage.', 'Church wedding service in a dedicated chapel.', 'Four Saturday slots, two hours apart.'],
      cons: ['Members only (6-month registration + baptism).', 'Date is decided by lottery about six months ahead, so no certainty until ~May 2027.', 'Meal room, menu, minimum and capacity unpublished: ask before relying on them.', 'November 2027 prices not yet published.', 'No Sunday ceremonies.'],
      photos: [
        { url: 'https://www.sarang.org/upload/sisul/SGMC_2F_North(4)(0)-2026.jpg', caption: 'Floor plan: 언약채플 N201 + 신부대기실 N202' },
        { url: 'https://data.godpia.com/webfile/gongji/images/2026/wedding_20260825w2.jpg', caption: 'Official notice & price sheet (Jan–Apr 2027)' },
      ],
      apply: [
        { id: 'elig', t: 'Check eligibility now: who is a registered member?', when: 'now', d: 'One of you or a parent must be registered 6+ months on the application date, and one of you baptized (infant baptism needs 입교). Registering today reaches 6 months on ~May 29, 2027, after the expected early-May window. Without an existing member, aim for the Jan–Apr 2028 round (notice ~late Aug 2027).', src: ['sr-2027'] },
        { id: 'watch', t: 'Watch for the Sep–Dec 2027 round', when: 'early May 2027', d: 'Check the notice board AND the Sunday bulletin: the 2026 Sep–Dec round was announced only in the bulletin (May 3, 2026).', src: ['sr-bulletin', 'sr-b0503'] },
        { id: 'check', t: 'Run the online eligibility check and get the 신청서', when: 'in the window', d: 'Press “신청요건 확인”; the 결혼예배신청서 is offered only if you qualify. The check site may not load from abroad: a parent in Korea can do it.', src: ['sr-check'] },
        { id: 'apply', t: 'Submit the 결혼예배신청서', when: '~2-week window', d: 'On-site after Sunday services (미션센터(북) B1 desk) or by email to ciel0822@sarang.org. Only forms received inside the window can draw.', src: ['sr-2027'] },
        { id: 'lottery', t: 'Lottery, then pick date and time', when: '~1 week after the window', d: 'Sunday 13:30/13:40 in 언약채플. One of you or a proxy draws a number; dates are chosen in number order (Sat 11/13/15/17, Fri 17).', src: ['sr-2027'] },
        { id: 'deposit', t: 'Pay the 40만 예약금 (rental fee)', when: 'after the lottery', d: 'Deadline and method are not published; the old guideline refunded only if cancelled 3+ months ahead. Ask the office (02-3495-1006).', src: ['sr-img', 'sr-2012'] },
        { id: 'class', t: 'Premarital class “사랑Com” (4 weeks) or counselling', when: 'before the wedding', d: 'The current page does not say it is mandatory; the 2012 guideline required it, with counselling for couples abroad. Confirm.', src: ['sr-class', 'sr-2012'] },
        { id: 'service', t: 'Officiant, rehearsal, flowers, meal count', when: 'with the office', d: 'Not published. The old guideline required a SaRang pastor as officiant. Confirm honorarium, rehearsal time, reception room and headcount deadline.', src: ['sr-2012'] },
        { id: 'jubo', t: 'Send the bulletin announcement', when: 'by 4 pm, 10 days before', d: 'Email jubo@sarang.org: names, date and place, registered parents’ names and 직분, a front-facing couple photo (1–10 MB, no selfies).', src: ['sr-bulletin'] },
        { id: 'day', t: 'Wedding day', when: 'D-day', d: '언약채플 N201 with 신부대기실 N202, north 미션센터 2F (balcony on 3F).', src: ['sr-floor'] },
      ],
      links: [{ label: 'Wedding notice (Jan–Apr 2027)', url: 'https://www.sarang.org/info/notice.asp?no=10764' }, { label: 'Price sheet', url: 'https://data.godpia.com/webfile/gongji/images/2026/wedding_20260825w2.jpg' }, { label: 'Map & parking', url: 'https://www.sarang.org/info/map.asp' }, { label: 'New-member registration', url: 'https://www.sarang.org/ministry/newface_info.asp' }],
    },
  ];

  const venueCompare = [
    { label: 'Who can book', snu: 'SNU alumni/students & children, faculty/staff, foundation donors & children (certificate required)', sarang: 'A member of 6+ months (you or a parent) AND one of you baptized' },
    { label: 'How dates are allocated', snu: 'Phone, first come, 1 year ahead on the 1st at 10:00 KST; deposit confirms', sarang: 'Application window ~6 months ahead (early May for Sep–Dec), then order lottery' },
    { label: 'Nov 2027 status (29 Nov 2026)', snu: 'Saturdays: 18:30 only (17:00 also on Nov 20). Sundays: 15:00–18:30 open on several dates', sarang: 'Window expected ~May 2–15, 2027; needs a member registered by ~early Nov 2026 (you or a parent)' },
    { label: 'Slots', snu: 'Sat & Sun 11, 13, 15, 17, 18:30', sarang: 'Sat 11, 13, 15, 17; Fri 17. No Sundays' },
    { label: 'Hall', snu: '160 seats; separate buffet floor', sarang: 'Chapel on N2F–N3F; capacity not published' },
    { label: 'Rental / package', snu: '470만 incl. basic flowers, piano trio, 원판 album', sarang: '155만 Sat total incl. flowers, parking/ushers, accompanist' },
    { label: 'Meals', snu: '6.8 / 8.0 / 9.4만 per guest, drinks incl.', sarang: '4만 per guest' },
    { label: 'Minimum guests', snu: '250 (Sat 13:00: 300)', sarang: 'Not published' },
    { label: 'Example: 250 guests', snu: '470만 + 250 × 6.8만 = 2,170만', sarang: '155만 + 250 × 4만 = 1,155만' },
    { label: 'Deposit & refunds', snu: '200만; full refund 150+ days out, then 15–90%', sarang: '40만 대관료 is the deposit; refund rules not published' },
    { label: 'Outside vendors', snu: 'No outside flowers, 혼주 makeup, food, gifts; outside snap/video OK', sarang: 'Not stated; flowers are a fixed church line' },
    { label: 'Access', snu: 'Car best (2 h free parking); bus from 낙성대역; hill', sarang: '서초역 Line 2 direct; 245-space garage' },
    { label: '폐백', snu: 'Room included; 수모 15만', sarang: '10만 + food' },
  ];

  const venueQuestions = [
    { id: 'slot', q: 'Exact date & slot available? Can it be held while we decide?' },
    { id: 'min', q: 'Minimum guaranteed guests; when can it change?' },
    { id: 'meal', q: 'Menu tasting date, children’s price, drinks included?' },
    { id: 'room', q: 'Where do guests eat, and for how long?' },
    { id: 'refund', q: 'Deposit, refund and date-change rules (in writing)', why: 'Ask for the contract by email so you can read it from the US.' },
    { id: 'price27', q: 'Price for late 2027: any increase announced?' },
    { id: 'vendors', q: 'Required in-house vendors (flowers, makeup, snap, video, gifts)?' },
    { id: 'bride', q: 'Bride’s room size; family photo (원판) timing' },
    { id: 'parking', q: 'Parking: free hours, spaces; shuttle options' },
    { id: 'stream', q: 'Live stream for overseas guests?' },
    { id: 'proxy', q: 'Can parents sign and pay on our behalf (위임장)?' },
    { id: 'officiant', q: 'Church: pastor required as officiant? premarital class? honorarium?' },
    { id: 'wreath', q: 'Wreaths (화환) and decoration rules' },
    { id: 'access', q: 'Steps, elevators and seating for grandparents' },
  ];

  /* ======================= abroad notes ======================= */
  const info = [
    { id: 'reg', icon: '📜', title: 'Marriage registration', ko: '혼인신고',
      lead: 'In Korea the marriage is legal when it is registered, not at the ceremony. A marriage registered in Korea is recognized in every US state, so no US license is needed.',
      items: [
        { t: 'File at any 시·구·읍·면 office (a 구청 in Seoul), not a 동 주민센터.', src: ['seoul-marry'] },
        { t: 'The form needs two witnesses’ names, addresses and signatures; they do not have to come.', src: ['us-emb'] },
        { t: 'One spouse can file alone with the other’s ID or 인감증명서. Filing by mail or through a third party needs both spouses’ 서명공증 or 인감증명서.', src: ['law-family', 'gov24-marry'] },
        { t: 'There is no online filing for marriage.', src: ['efamily'] },
        { t: 'Chicago consulate: both of you in person by appointment, two witnesses with passport copies, a recent 혼인관계증명서(상세) each; about 2–3 weeks.', src: ['chi-cons'] },
        { t: 'The SF consulate page covers reporting a marriage made in the US (county certificate + translation); 2–4 weeks.', src: ['sf-cons'] },
      ],
      action: 'Simplest: file together at a Seoul 구청 during the wedding trip (the filing date becomes your legal wedding date). Ask two family members to sign as witnesses beforehand.' },
    { id: 'proof', icon: '🧾', title: 'Proof of marriage for US paperwork', ko: '영문 증명서',
      items: [
        { t: 'efamily issues a free English family-relations certificate showing your spouse and marriage date (needs your passport romanization on file).', src: ['eng-cert'] },
        { t: 'USCIS needs a full English translation of any foreign document, certified by the translator; the rule does not require an apostille.', src: ['uscis-tr'] },
        { t: 'An apostille from MOFA is only needed if the receiving office asks; usually not for J-2, F-2 or H-4.', src: ['us-emb'], inferred: true },
      ] },
    { id: 'visa', icon: '🛂', title: 'Visas & re-entry', ko: '비자·재입국',
      lead: 'Every trip to Seoul is a US re-entry. Confirm each trip with Stanford’s Bechtel International Center (groom) and the bride’s DSO before booking.',
      items: [
        { t: 'J-1: DS-2019 travel signature valid at re-entry (within 12 months) plus a valid visa stamp; Bechtel drop-off signatures take 2 business days.', src: ['bechtel-travel'] },
        { t: 'H-1B: no travel signature; carry the I-797, a copy of the I-129 and the LCA. Avoid travel while an extension or change of status is pending.', src: ['bechtel-travel'] },
        { t: 'F-1: a new I-20 travel signature if more than 12 months will have passed since the last one. Clear a mid-semester November absence with the department.', src: ['i20'] },
        { t: 'Expired visa stamps are renewed abroad with an in-person interview (since 2 Sep 2025). Seoul waits on 28 Nov 2026: F/M/J about 1.5 months, H under 2 weeks (third-party data).', src: ['waiver', 'waitvisa'] },
        { t: 'F/M/J and H-1B/H-4 applicants must set social-media profiles to public.', src: ['social'] },
        { t: 'STEM researchers can get 221(g) administrative processing that adds weeks to months: leave buffer before the semester or lab deadlines.', src: ['adminproc'] },
        { t: 'Rules are moving: the DHS fixed-admission rule for F/J was vacated on 16 Nov 2026; an appeal is unclear.', src: ['ds-rule'] },
      ] },
    { id: 'dependent', icon: '👫', title: 'Dependent status after marriage (optional)', ko: '배우자 비자',
      items: [
        { t: 'J-2 spouses may work only after getting an EAD (up to 120 days); F-2 spouses cannot work; H-4 only in some cases.', src: ['bechtel-dep'] },
        { t: 'Adding a J-2 needs a new DS-2019 through the department: $200, about 5 business days, and proof of $600/month for the spouse. J-2s share the J-1’s two-year home-residency rule if it applies.', src: ['bechtel-j2'] },
        { t: 'While both of you are still in your programs, keeping your own statuses is usually better.', inferred: true },
      ] },
    { id: 'flights', icon: '✈️', title: 'Flights', ko: '항공',
      items: [
        { t: 'SFO–ICN nonstop: United (twice daily), Korean Air, Air Premia. Asiana merges into Korean Air on 17 Dec 2026, so its flights become Korean Air.', src: ['kayak-sfo', 'asiana'] },
        { t: 'ORD–ICN: Korean Air is the only regular nonstop (daily).', src: ['kayak-ord'] },
        { t: 'Flight times: SFO→ICN about 12h40–13h10; ORD→ICN about 14h40–15h05.', src: ['kayak-sfo', 'kayak-ord'] },
        { t: 'Round-trip economy (12-month view): SFO $695–1,165, average $821, dearest in June ($1,347) and December; ORD $1,211–1,882, average $1,563, December $2,166.', src: ['kayak-sfo', 'kayak-ord'] },
        { t: 'For October–November expect roughly $800–1,200 from SFO and $1,300–1,800 nonstop from ORD (one-stop from about $800).', inferred: true },
      ] },
    { id: 'phone', icon: '📱', title: 'Korean phone number & 본인인증', ko: '본인인증',
      items: [
        { t: 'KT’s 장기정지 (로밍문자수신·인증) plan: ₩5,500/month, receives SMS codes abroad; PASS and phone-call verification do not work on it.', src: ['kt-roam'] },
        { t: 'A cheap 알뜰폰 line on an eSIM keeps PASS working.', inferred: true },
        { t: 'Since May 2026 the 재외국민 인증서 can be issued in KB, Shinhan, Woori, Hana or Toss apps with a foreign number, e-passport and face check. It works on 정부24 and ~170 public sites, not private vendors, and needs 재외국민등록.', src: ['overseas-cert'] },
      ] },
    { id: 'money', icon: '💸', title: 'Contracts & paying from abroad', ko: '계약·송금',
      items: [
        { t: 'Parents can sign vendor contracts as the contracting party; get refund and penalty terms in writing. If a vendor insists on a 위임장, the consulate can notarize one.', inferred: true },
        { t: 'Wise USD→KRW to a Korean personal account: up to $5,000 per transfer; transfers over ₩950k need the recipient’s Korean phone number.', src: ['wise'] },
        { t: 'Koreans abroad for 2+ years count as non-residents (비거주자) for foreign-exchange purposes; ask your bank how that affects your account.', inferred: true },
        { t: 'Seoul is 17 hours ahead of Pacific time (16 in summer) and 15 ahead of Central (14 in summer): vendor hours are your late evening.' },
      ] },
    { id: 'invites', icon: '💌', title: 'Overseas guests & mobile invitations', ko: '해외 하객',
      items: [
        { t: 'A KakaoPay 송금 button only works for guests with Korean KakaoPay.', src: ['kakaobank'] },
        { t: 'KakaoBank accepts money from abroad only into residents’ accounts, with an exact English name match.', src: ['kakaobank'] },
        { t: 'Give overseas guests English account details plus a US option (Zelle or Venmo).', inferred: true },
        { t: 'SNU offers a live stream of the ceremony for 5.5만.', src: ['snu-cost'] },
      ] },
    { id: 'usparty', icon: '🥂', title: 'A US gathering for friends', ko: '미국 피로연',
      items: [
        { t: 'The Knot’s 2025 average for full US weddings was $292 per guest.', src: ['knot'] },
        { t: 'Bay Area private dining: about $50–125 per person; restaurant buyouts $11k–18k plus 20%+ service and ~8.75% tax.', src: ['sf-private'] },
        { t: 'Chicago private dining rooms from about $35–40 per person; packages around $135 with drinks.', src: ['chi-private'] },
        { t: 'All-in estimate: Bay Area $100–200 and Chicago $75–150 per person.', inferred: true },
      ] },
  ];

  const alerts = [
    { level: 'warn', icon: '📞', title: 'SNU Dec 2027 dates open Dec 1, 10:00 KST', short: '(Mon Nov 30, 5 pm PT) · 02-878-0465 · you call, not parents', text: 'Only the bride or groom should call (venue notice). Transfer the 200만 deposit as soon as the account arrives by text; slots go in order of deposit. Nov 2027 still had Sat 18:30 (17:00 on Nov 20) and Sunday slots on Nov 29.', until: '2026-12-01', src: ['snu-2811', 'snu-res', 'snu-cal'] },
    { level: 'warn', icon: '🎓', title: 'SNU needs an SNU affiliation', short: '(alumni, staff, donors, or their children)', text: 'Alumni or current students and their children, faculty and staff, and SNU foundation donors and their children. A certificate is required.', src: ['snu-cost'] },
    { level: 'warn', icon: '⛪', title: 'SaRang for Nov 2027 needs an existing member', short: '(you or a parent, registered 6+ months by ~early May 2027)', text: 'Registering today reaches 6 months only on ~May 29, 2027, after the expected Sep–Dec window. Otherwise aim for the Jan–Apr 2028 round. One of you must be baptized.', until: '2027-05-31', src: ['sr-2027', 'sr-b0503'] },
    { level: 'info', icon: '📸', title: 'iPhone snap price lock until Dec 31', short: '(33만 → 35만 in 2027)', text: '에하스냅 keeps 33만 for contracts signed by 31 Dec 2026.', until: '2026-12-31', src: ['heuer'] },
  ];

  /* ======================= starting templates ======================= */
  const WEDDING = '2027-11-20';
  function seed() {
    const g = (id, side, name, group, size, prob, notes) => ({ id, side, name, group, size, prob, rsvp: 'unknown', invite: group === 'parents' || group === 'family' ? 'paper' : 'mobile', cards: group === 'parents' ? Math.round(size / 1.5) : group === 'family' ? Math.round(size / 3) : 0, notes: notes || 'Estimate row: replace with names or adjust the numbers.' });
    const guests = [
      g('gs-g-fam', 'groom', '[estimate] Relatives', 'family', 40, 85),
      g('gs-g-par', 'groom', '[estimate] Parents’ friends & colleagues', 'parents', 80, 65),
      g('gs-g-fr', 'groom', '[estimate] Friends in Korea', 'friends', 30, 75),
      g('gs-g-sch', 'groom', '[estimate] School & lab (Korea)', 'school', 15, 60),
      g('gs-g-us', 'groom', '[estimate] Friends & colleagues in the US', 'abroad', 15, 20, 'Few will fly; consider the live stream or a US gathering.'),
      g('gs-b-fam', 'bride', '[estimate] Relatives', 'family', 40, 85),
      g('gs-b-par', 'bride', '[estimate] Parents’ friends & colleagues', 'parents', 70, 65),
      g('gs-b-fr', 'bride', '[estimate] Friends in Korea', 'friends', 30, 75),
      g('gs-b-sch', 'bride', '[estimate] School & lab (Korea)', 'school', 15, 60),
      g('gs-b-us', 'bride', '[estimate] Friends & colleagues in the US', 'abroad', 15, 20, 'Few will fly; consider the live stream or a US gathering.'),
    ];

    const T = (id, title, when, cat, owner, notes) => Object.assign({ id, title, cat, owner: owner || 'both', status: 'todo', notes: notes || '' }, typeof when === 'number' ? { offset: when } : { due: when });
    const tasks = [
      // dated (calendar-driven)
      T('t-snu-elig', 'SNU: confirm eligibility and get the 졸업/재학증명서 (or a parent’s affiliation)', '2026-11-30', 'venue'),
      T('t-snu-slot', 'SNU: decide on a remaining Nov 2027 slot (Sat 18:30 / Sundays) or call for Dec 2027 at 10:00 KST on Dec 1 (Nov 30, 5 pm PT)', '2026-11-30', 'venue', 'both', 'Phone 02-878-0465. The couple should call (not parents). Have 200만 ready to transfer the moment the account arrives by text; slots go in order of deposit.'),
      T('t-sr-elig', 'SaRang: check eligibility (6+ months registered: you or a parent; one of you baptized)', '2026-12-06', 'venue'),
      T('t-sr-reg', 'SaRang: if no parent is a member, registering now reaches 6 months only ~May 29, 2027 (after the window) → decide: Jan–Apr 2028 round or SNU', '2026-12-13', 'venue'),
      T('t-sr-apply', 'SaRang: apply in the Sep–Dec 2027 window (expected early May) and attend the lottery', '2027-05-02', 'venue', 'parents', '결혼예배신청서 to ciel0822@sarang.org or at the B1 desk after Sunday services. A proxy can draw the lottery number.'),
      // family & money
      T('t-budget', 'Agree on the total budget and who pays what (both families)', -350, 'money'),
      T('t-proxy', 'Agree which parents act for you in Seoul (visits, contracts) and how deposits are paid', -345, 'abroad'),
      T('t-sanggyeon', '상견례: book a private-room restaurant for the winter trip', -340, 'family', 'groomParents'),
      T('t-yedan', 'Decide 예단 / 이바지 / 함 with both families (skip or simplify?)', -300, 'family'),
      // abroad
      T('t-visa-check', 'Check passport and US visa stamp expiry for both of you', -350, 'abroad'),
      T('t-trip1', 'Book trip 1 (winter break): 상견례 and venue visits', -350, 'abroad'),
      T('t-sig1', 'Before each trip: DS-2019 travel signature (J-1, Bechtel) or I-20 signature (F-1, DSO)', -340, 'abroad'),
      T('t-phone', 'Keep a Korean number for 본인인증 (KT 장기정지 SMS plan or 알뜰폰 eSIM), or get the 재외국민 인증서', -330, 'abroad'),
      T('t-krw', 'Set up a way to pay KRW deposits (Korean account, Wise, or parents)', -330, 'abroad'),
      T('t-trip2', 'Book trip 2 (summer 2027): dress tour, studio shoot, rings', -240, 'abroad'),
      T('t-trip3', 'Book the wedding trip (arrive 1–2 weeks before)', -180, 'abroad'),
      T('t-leave', 'Request leave: lab/PI (groom) and department (bride)', -150, 'abroad'),
      T('t-us-party', 'Decide on a US gathering for friends who cannot travel', -150, 'guests'),
      T('t-visa-appt', 'If a visa stamp will be expired: book the Seoul interview early (F/J waits ~1.5 months)', -120, 'abroad'),
      // venue
      T('t-tour', 'Venue visits or video tours (parents can attend)', -330, 'venue', 'parents'),
      T('t-contract', 'Sign the venue contract and pay the deposit', -320, 'venue'),
      T('t-tasting', 'Menu tasting; choose the meal tier', -90, 'venue'),
      T('t-final-count', 'Confirm the final guest count (SNU locks it 10 days before)', -12, 'venue'),
      // 스드메 & media
      T('t-sdm-plan', 'Decide: 스드메 package, separate vendors, or a US engagement shoot', -300, 'sdm', 'bride'),
      T('t-sdm-sign', 'Sign 스드메 contracts (peak season: 9–12 months ahead)', -270, 'sdm'),
      T('t-snap', 'Book ceremony snap and video (6+ months ahead for November)', -240, 'media'),
      T('t-rings', 'Choose and order rings / 예물', -200, 'sdm'),
      T('t-dress-tour', 'Dress tour (about 3 shops)', -135, 'sdm', 'bride'),
      T('t-shoot', 'Studio shoot in Seoul (3–5 months before) or engagement shoot in the US', -125, 'media'),
      T('t-suit', 'Groom’s suit: rental fitting or custom order', -120, 'sdm', 'groom'),
      T('t-hanbok', 'Mothers’ hanbok: rental or custom', -90, 'sdm', 'parents'),
      T('t-pm', 'Book parents’ hair & makeup (SNU: in-house, 2 months ahead)', -60, 'sdm', 'parents'),
      T('t-dress-final', 'Choose the ceremony dress; fittings (가봉)', -45, 'sdm', 'bride'),
      // guests
      T('t-guest-draft', 'First draft of both guest lists, incl. parents’ guests', -240, 'guests'),
      T('t-inv-design', 'Design paper + mobile invitations (English account details for overseas guests)', -110, 'guests'),
      T('t-roles', 'Ask the MC, 축가, 축의대 helpers and 가방순이', -90, 'day'),
      T('t-inv-order', 'Order paper invitations', -90, 'guests'),
      T('t-inv-send', 'Send invitations (paper to parents’ guests, mobile to everyone)', -60, 'guests'),
      T('t-rsvp', 'Chase RSVPs and update expected numbers', -21, 'guests'),
      // day & after
      T('t-order', 'Write the ceremony order (식순), vows, parents’ greeting', -30, 'day'),
      T('t-schedule', 'Finalize the day-of schedule and share it with helpers', -14, 'day'),
      T('t-arrive', 'Arrive in Seoul; final fittings; reconfirm every vendor', -10, 'abroad'),
      T('t-envelopes', 'Prepare thank-you envelopes (사례) for helpers', -7, 'day'),
      T('t-register', '혼인신고 together at a 구청 (two witnesses’ details, IDs)', 3, 'admin'),
      T('t-eng-cert', 'Download the English marriage certificate (efamily) for US paperwork', 10, 'admin'),
      T('t-thanks', 'Thank-you messages to guests; record 축의금', 14, 'after'),
      T('t-dependent', 'Decide on dependent status (J-2/F-2/H-4) or keep separate statuses', 30, 'admin'),
      T('t-album', 'Select photos for the album; settle final payments', 45, 'after'),
    ];

    const D = (id, offset, item, who, place) => ({ id, offset, item, who: who || '', place: place || '' });
    const dayof = [
      D('d-01', -330, 'Bride arrives at the makeup shop', 'Bride, helper (가방순이)', 'Makeup shop'),
      D('d-02', -270, 'Groom arrives at the makeup shop', 'Groom', 'Makeup shop'),
      D('d-03', -240, 'Mothers’ hair & makeup', 'Both mothers', 'Makeup shop / venue'),
      D('d-04', -150, 'Leave for the venue (dress helper travels with the bride)', 'Bride, groom, helper', ''),
      D('d-05', -120, 'Arrive; bride’s room set-up; snap photographer starts', 'Couple, photographer', 'Venue'),
      D('d-06', -90, 'Family photos (required before the ceremony at SNU for 11–17시)', 'Families', 'Hall'),
      D('d-07', -60, '축의대 and 식권 tables open; greet guests', '축의대 helpers', 'Lobby'),
      D('d-08', -30, 'Banquet opens (SNU: 30 min before the ceremony)', '', 'Banquet hall'),
      D('d-09', -10, 'Mothers light the candles (화촉점화); guests seated', 'Mothers', 'Hall'),
      D('d-10', 0, 'Ceremony (about 30 minutes)', 'MC, everyone', 'Hall'),
      D('d-11', 30, 'Group photos (원판): family, then friends', 'Photo coordinator', 'Hall'),
      D('d-12', 50, '폐백 (if doing it)', 'Couple, groom’s family', '폐백실'),
      D('d-13', 60, 'Change; greet guests table by table', 'Couple', 'Banquet hall'),
      D('d-14', 110, 'Collect 축의금 and gift ledger; settle bills; pack up', 'Parents, 축의대 helpers', 'Lobby'),
    ];

    const R = (id, role, side, notes) => ({ id, role, side, person: '', contact: '', confirmed: false, notes: notes || '' });
    const roles = [
      R('r-mc', 'MC (사회자)', 'both', 'Usually the groom’s friend.'),
      R('r-song', '축가', 'both'),
      R('r-gift-g', '축의대 (groom side, 2 people)', 'groom', 'Trusted friends or cousins; they keep the gift ledger.'),
      R('r-gift-b', '축의대 (bride side, 2 people)', 'bride'),
      R('r-ticket', '식권 handout', 'both'),
      R('r-bag', '가방순이 (bride’s helper for the day)', 'bride', 'Holds the bride’s bag and phone, helps with the dress.'),
      R('r-bouquet', 'Bouquet catcher (부케 받기)', 'bride'),
      R('r-photo', 'Family-photo coordinator', 'both', 'Calls relatives up for the 원판 photos in order.'),
      R('r-guide', 'Parking & guest guide', 'both', 'SNU: point drivers to the side road that avoids the gate toll.'),
      R('r-stream', 'Live stream / video call for overseas friends', 'both'),
    ];

    const trips = [
      { id: 'tr-1', purpose: 'Trip 1: 상견례, venue visits & contract', who: 'both', depart: '2026-12-19', return: '2027-01-04', status: 'idea', notes: 'Winter break. Bring certificates for SNU; ask SaRang about eligibility.' },
      { id: 'tr-2', purpose: 'Trip 2: dress tour, studio shoot, rings', who: 'both', depart: '2027-07-10', return: '2027-07-25', status: 'idea', notes: 'Shoot 3–5 months before the wedding. Skip if doing a US engagement shoot.' },
      { id: 'tr-3', purpose: 'Wedding trip: fittings, wedding, 혼인신고', who: 'both', depart: '2027-11-07', return: '2027-11-29', status: 'idea', notes: 'Check travel signatures and visa stamps before booking.' },
    ];

    const notes = [
      { id: 'n-research', pinned: true, decision: false, title: 'Research summary (29 Nov 2026)', body: [
        'Venues',
        '• SNU Research Park: 470만 package + 6.8–9.4만 per guest, minimum 250 (Sat 13:00: 300). Needs SNU affiliation. Nov 2027 Saturdays before 17:00 are gone; Dec 2027 opens Dec 1, 10:00 KST.',
        '• SaRang 언약채플: 155만 church total + 4만 per guest. Members only (6 months + baptism). Lottery ~May 2027.',
        '',
        'Typical Seoul costs (KCA, Sept 2026): 스드메 package 350만 (Gangnam median), meal 8만, minimum 200 guests. Average guests 264; average 축의금 about 10만 when attending.',
        '',
        'Abroad: no US marriage license needed; register at a 구청. Check travel signatures before every trip. ORD–ICN nonstop is Korean Air only (~$1.3–1.8k).',
      ].join('\n') },
      { id: 'n-parents', pinned: false, decision: false, title: 'Questions for our parents', body: '• Which venue do they prefer, and are any of them SNU alumni or SaRang members?\n• Budget: who covers what?\n• 예단 / 이바지 / 폐백: skip or keep?\n• How many of their guests to expect?' },
    ];

    const S = (id, name, selection, notes) => ({ id, name, selection, notes: notes || '' });
    const scenarios = [
      S('sc-snu-typ', 'SNU · Sunday/evening · typical', { 'cat:venue': 'snu-std', 'cat:meal': 'snu-a', 'cat:sdm': 'sdm-kca', 'cat:snap': 'sn-2', 'cat:video': 'vd-2cam', 'cat:rings': 'rg-jongno', 'cat:honeymoon': 'hm-bali', 'cat:flights': 'fl-nonstop' }, 'What most Seoul couples spend, at a slot still open for Nov 2027.'),
      S('sc-snu-prime', 'SNU · Sat 13:00 · upgraded', { 'cat:venue': 'snu-sat13', 'cat:meal': 'snu-b', 'cat:flowers': ['snu-fl-stage'], 'cat:sdm': 'sdm-premium', 'cat:snap': 'sn-2', 'cat:video': 'vd-cine', 'cat:music': ['mu-pro'], 'cat:rings': 'rg-luxury', 'cat:honeymoon': 'hm-maldives' }, 'For reference: this slot is already booked for Nov 2027.'),
      S('sc-sr-typ', 'SaRang · Saturday · typical', { 'cat:venue': 'sarang-sat', 'cat:meal': 'sarang-meal', 'cat:officiant': 'off-pastor', 'cat:sdm': 'sdm-kca', 'cat:snap': 'sn-2', 'cat:video': 'vd-2cam', 'cat:rings': 'rg-jongno', 'cat:honeymoon': 'hm-bali' }),
      S('sc-sr-lean', 'SaRang · lean, planned from the US', { 'cat:venue': 'sarang-sat', 'cat:meal': 'sarang-meal', 'cat:officiant': 'off-pastor', 'cat:sdm': 'sdm-dm', 'cat:studio': 'st-us-sf', 'cat:sdmExtras': ['ex-fitting', 'ex-helper-day'], 'cat:snap': 'sn-iphone', 'cat:video': 'vd-basic', 'cat:invitations': 'iv-mobile', 'cat:rings': 'rg-mass', 'cat:honeymoon': 'hm-later', 'cat:flights': 'fl-onestop' }, 'Drops the summer studio trip: engagement shoot in the Bay Area instead.'),
      S('sc-snu-lean', 'SNU · lean, planned from the US', { 'cat:venue': 'snu-std', 'cat:meal': 'snu-a', 'cat:sdm': 'sdm-dm', 'cat:studio': 'st-us-sf', 'cat:sdmExtras': ['ex-fitting', 'ex-helper-day'], 'cat:snap': 'sn-iphone', 'cat:video': 'vd-basic', 'cat:invitations': 'iv-mobile', 'cat:rings': 'rg-mass', 'cat:honeymoon': 'hm-later', 'cat:flights': 'fl-onestop' }),
    ];

    const CK = (list, items) => items.map((text, i) => ({ id: `ck-${list}-${i + 1}`, list, text, done: false, order: i + 1 }));
    const checklist = [].concat(
      CK('sg-agenda', ['Wedding date and venue', 'Budget: who pays what (예식비 split, 축의금 handling)', '예단 · 예물 · 이바지 · 함: keep, simplify or skip', '폐백: yes or no', 'Guest numbers per family', 'Ceremony style (church service? 주례?)', 'Where you will live after the wedding (US)', 'When to do 혼인신고', 'Honeymoon timing']),
      CK('sg-prep', ['Book a private room (룸) at a quiet restaurant', 'Check dietary needs and seating (parents face each other)', 'Small gifts for each set of parents', 'Prepare a short self-introduction', 'Decide who pays (often the groom’s side)', 'Dress code: smart, conservative']),
      CK('family-other', ['Visit each other’s grandparents / close relatives (인사)', 'Parents’ guest lists by early August', 'Mothers’ hanbok fitting', 'Thank-you gifts for helpers (가방순이, 축의대)', 'Gifts for parents on the wedding day']),
      CK('hm-pack', ['Passports (6+ months valid)', 'US visa stamp, DS-2019 / I-20 with travel signature', 'Travel insurance', 'International driving permit (if renting a car)', 'Plug adapters', 'Copies of bookings offline', 'Cards with no foreign-transaction fee']),
    );
    const TR = (id, item, what, side, decision) => ({ id, item, what, side, decision: decision || 'undecided' });
    const traditions = [
      TR('td-yedan', '예단', 'Gifts or cash from the bride’s family to the groom’s family', 'bride'),
      TR('td-yemul', '예물', 'Rings and jewellery exchanged (see Budget → rings)', 'both'),
      TR('td-ibaji', '이바지 음식', 'Food the bride’s family sends after the wedding', 'bride'),
      TR('td-ham', '함', 'Box of gifts the groom’s side delivers before the wedding', 'groom'),
      TR('td-pyebaek', '폐백', 'Bow to the groom’s family after the ceremony', 'both'),
      TR('td-hanbok', '혼주 한복', 'Mothers in hanbok on the day', 'both', 'keep'),
      TR('td-paper', '종이 청첩장', 'Paper invitations for parents’ guests', 'both', 'keep'),
      TR('td-service', '예배 형식 / 주례', 'Church service, a 주례, or neither', 'both'),
    ];
    const meetups = [
      { id: 'mt-1', name: 'Groom’s friends (Korea)', side: 'groom', status: 'idea' },
      { id: 'mt-2', name: 'Bride’s friends (Korea)', side: 'bride', status: 'idea' },
      { id: 'mt-3', name: 'Friends in the US', side: 'both', status: 'idea', notes: 'Mobile invitation + a dinner before you fly.' },
    ];
    const D2 = (id, name, budget, flight, season, nights, notes) => ({ id, name, budget, flight, season, nights, status: 'idea', notes });
    const hmDest = [
      D2('hd-bali', 'Bali', 650 * M, '~7 h direct from ICN', 'Start of rainy season', 6, 'Most popular in 2026 bookings (38%).'),
      D2('hd-hawaii', 'Hawaii (on the way back to the US)', 1000 * M, '~8 h ICN → HNL', 'Pleasant, dry-ish', 6, 'Stop over on the return trip: ICN → HNL → SFO/ORD.'),
      D2('hd-maldives', 'Maldives', 1200 * M, '~10–12 h with a connection', 'Turning dry (Dec–Apr best)', 5, ''),
      D2('hd-europe', 'Europe (Italy / Spain)', 1200 * M, '12–14 h', 'Cool, quieter season', 8, ''),
      D2('hd-japan', 'Japan (Kyoto / Okinawa)', 300 * M, '2–2.5 h', 'Autumn leaves (Kyoto)', 4, 'Short trip now, longer one later.'),
    ];
    return {
      guests, tasks, dayof, roles, trips, notes, scenarios, checklist, traditions, meetups, hmDest,
      settings: {
        groomName: 'Groom', brideName: 'Bride', weddingDate: WEDDING, weddingTime: '17:00',
        groomCity: 'San Francisco Bay Area', brideCity: 'Chicago',
        fx: 1335, fxEUR: 1463, fxCHF: 1597, fxDate: '2026-11-27', krwStyle: 'man', showUSD: true,
      },
    };
  }

  WP.DEFAULTS = {
    sources,
    catalog: { groups, categories, knownVenues: ['snu', 'sarang'] },
    selectionDefaults: { level: 'typ', guestMode: 'list', contingencyPct: 10, giftAmount: 100000, personsPerEnvelope: 1.4, remoteGiftRate: 30, remoteGiftAmount: 50000, includeParentsGifts: true, useBooked: false },
    venues, venueCompare, venueQuestions,
    venueCurveOptions: [{ opt: 'snu-std', name: 'SNU other slots' }, { opt: 'snu-sat13', name: 'SNU Sat 13:00' }, { opt: 'sarang-sat', name: 'SaRang Sat' }],
    info, alerts, seed,
  };
})();
