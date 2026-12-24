// ゲームデータ定義（Ver 2.0）：律令制OS・履歴書翻訳フィルター（出身×学派・19世紀洋学バイアス）・隠し性格6軸・列強6ヶ国・1840-1870
const GameData = (() => {
  // 開国ステータス
  const OPEN_STATES = {
    sakoku:  { id: 'sakoku',  label: '🔒 鎖国（オフライン）', color: '#94a3b8', desc: '清・蘭のみ通商。オランダは軍事・重工業の技術を出し惜しみ中。' },
    uraga_nl:{ id: 'uraga_nl',label: '⚓ 浦賀限定開放（蘭）', color: '#38bdf8', desc: 'オランダに浦賀入港を許可し出し惜しみを緩和。全面開国前の時間稼ぎ状態。' },
    unequal: { id: 'unequal', label: '📜 開国（不平等条約）', color: '#f59e0b', desc: '洋学（🇬🇧 英式・🇫🇷 仏式）と高度技術が流入。引き換えに不平等条約＆国内反発増。' },
    equal:   { id: 'equal',   label: '👑 対等外交（条約改正）', color: '#10b981', desc: '治外法権撤廃・関税自主権回復！ 国際法上の完全独立国家。' }
  };

  // 諸外国からの対日認識（5段階）
  const PERCEPTION_LEVELS = [
    { id: 'barbarian',     label: '蛮族',       color: '#dc2626', pressureMult: 1.35, desc: '話の通じぬ極東の未開国。容赦ない砲艦外交の対象。' },
    { id: 'colony_target', label: '植民地候補', color: '#ea580c', pressureMult: 1.20, desc: '不平等条約で市場と資源を吸い上げるべき弱小国。' },
    { id: 'backward',      label: '後進国',     color: '#d97706', pressureMult: 0.90, desc: '一応の独立国だが法整備が未熟で治外法権は外せない。' },
    { id: 'civilized',     label: '文明国',     color: '#0284c7', pressureMult: 0.55, desc: '近代法典と軍備を備えた文明国。条約改正の交渉相手。' },
    { id: 'great_power',   label: '列強',       color: '#10b981', pressureMult: 0.25, desc: '欧米と肩を並べる極東の大国。対等な外交パートナー。' }
  ];

  // 書類の種別定義
  const DOC_TYPES = {
    fin: { id: 'fin', label: '財', name: '幕府財政', color: '#d97706' },
    dom: { id: 'dom', label: '治', name: '天領統治', color: '#059669' },
    dip: { id: 'dip', label: '外', name: '外交案件', color: '#dc2626' },
    pol: { id: 'pol', label: '藩', name: '諸藩・朝廷', color: '#7c3aed' },
    tec: { id: 'tec', label: '技', name: '技術・調査', color: '#0284c7' },
    ord: { id: 'ord', label: '方', name: '改革方針', color: '#ea580c' },
    adm: { id: 'adm', label: '政', name: '通常施政', color: '#14b8a6' },
    pet: { id: 'pet', label: '請', name: '陳情・請願', color: '#ec4899' }
  };

  // 履歴書属性①：出身（利害ベースの翻訳フィルター）
  const ORIGINS = {
    gosanke: { id: 'gosanke', label: '親藩・御三家', color: '#b45309', bias: '徳川宗家と領主の既得権益を守る方向へ曲解' },
    fudai:   { id: 'fudai',   label: '譜代大名',     color: '#1d4ed8', bias: '大名の軍権・領主権を残す連邦型へ曲解' },
    hatamoto:{ id: 'hatamoto',label: '旗本・御家人', color: '#475569', bias: '武士の雇用・体面・先例を守る方向へ曲解' },
    merchant:{ id: 'merchant',label: '豪商・町人',   color: '#d97706', bias: '独占利権・株仲間・上納金へ曲解' },
    kuge:    { id: 'kuge',    label: '公家出向',     color: '#9333ea', bias: 'すべてを朝廷の権威・勅許へ帰結させる' },
    tozama:  { id: 'tozama',  label: '外様藩士',     color: '#0f766e', bias: '雄藩の発言力・自立性を強める方向へ曲解' }
  };

  // 履歴書属性②：学派（思想ベースの翻訳フィルター：開国後に蘭学が英式／仏式へ分岐！）
  const SCHOOLS = {
    shushi:   { id: 'shushi',   label: '朱子学（江戸OS）',    badge: '儒', color: '#64748b', bias: '身分秩序・精神論・倹約道徳へすり替える' },
    kokugaku: { id: 'kokugaku', label: '国学（尊王・定義）',  badge: '国', color: '#9333ea', bias: '錦の御旗や「ひのもと」の定義論争へ持ち込む' },
    rangaku:  { id: 'rangaku',  label: '蘭学（19C商業OS）',   badge: '蘭', color: '#0284c7', bias: '東インド会社型の国策独占・商業主義へ変換' },
    eigaku:    { id: 'eigaku',    label: '洋学・英式（自由貿易）', badge: '英', color: '#059669', bias: '19C英国流の自由放任・議会主義・金融資本・救貧院へ変換' },
    futsugaku: { id: 'futsugaku', label: '洋学・仏式（中央集権）', badge: '仏', color: '#4f46e5', bias: '19C仏国流のナポレオン中央集権・官営独占・秘密警察へ変換' },
    doitsugaku:{ id: 'doitsugaku',label: '独逸式（プロイセン流）', badge: '独', color: '#b45309', bias: '朱子学大名アップデート：領邦連邦・官僚絶対主義・ビスマルク流へ変換' },
    ritsuryo2: { id: 'ritsuryo2', label: '律令v2.0（復古モダン）', badge: '律', color: '#db2777', bias: '賢人限定：冠位十二階（家格と役職の分離）・防人・鴻臚館v2.0で和魂洋才化' },
    eifutsu:   { id: 'eifutsu',   label: '英仏学（19C帝国OS）',   badge: '洋', color: '#059669', bias: 'ナポレオン大陸軍・救貧法ワークハウス・帝国主義へ過激変換' }
  };

  // 私的派閥（緩衝材・人間味）
  const PRIVATE_FACTIONS = {
    sweet:  { id: 'sweet',  label: '甘党（羊羹派）', icon: '🍡' },
    sake:   { id: 'sake',   label: '辛党（地酒派）', icon: '🍶' },
    tea:    { id: 'tea',    label: '茶道（利休流）', icon: '🍵' },
    ukiyoe: { id: 'ukiyoe', label: '浮世絵オタク',   icon: '🎨' }
  };

  // 初期組織図ノード定義（1840年：4階層・最下層3ノードも通常流量に参加！）
  const INITIAL_NODES = [
    {
      id: 'tairou', name: '大老・改革本部', short: '大老本部', tier: 0,
      x: 0.50, y: 0.09, parent: null, line: 'root',
      baseCap: 34, requiredOrigins: ['fudai', 'gosanke'], isBypass: false,
      desc: '幕政の頂点（プレイヤー直轄）。派閥反発が臨界＋江戸治安悪化で「桜田門外の変」即ゲームオーバー！'
    },
    // 階層1：本流老中・若年寄
    {
      id: 'roju_fin', name: '勝手掛老中', short: '勝手掛老中', tier: 1,
      x: 0.14, y: 0.46, parent: 'tairou', line: 'fin',
      baseCap: 14, requiredOrigins: ['fudai'], isBypass: false,
      desc: '勘定奉行と南町奉行を束ねる本流老中。下から2系統の書類とたらい回し陳情が合流する。'
    },
    {
      id: 'roju_dom', name: '海防・天領老中', short: '海防老中', tier: 1,
      x: 0.40, y: 0.46, parent: 'tairou', line: 'dom',
      baseCap: 14, requiredOrigins: ['fudai'], isBypass: false,
      desc: '長崎奉行と代官統括を束ねる。外交API未実装のため異国船案件もここへ合流してパンクする。'
    },
    {
      id: 'roju_pol', name: '諸藩・朝廷老中', short: '諸藩老中', tier: 1,
      x: 0.67, y: 0.46, parent: 'tairou', line: 'pol',
      baseCap: 14, requiredOrigins: ['fudai'], isBypass: false,
      desc: '京都所司代と大目付を束ねる政治の中枢。'
    },
    {
      id: 'wakadoshi', name: '若年寄（技術・風説）', short: '若年寄', tier: 1,
      x: 0.89, y: 0.46, parent: 'tairou', line: 'tec',
      baseCap: 10, requiredOrigins: ['fudai', 'hatamoto'], isBypass: false,
      desc: '天文方と御庭番を管轄する窓際ポスト。'
    },
    // 階層2：実務奉行
    {
      id: 'kanjo', name: '勘定奉行', short: '勘定奉行', tier: 2,
      x: 0.08, y: 0.69, parent: 'roju_fin', line: 'fin',
      baseCap: 11, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false,
      desc: '年貢・貨幣・予算の関所。利権欲が高いと帳簿を粉飾して黒字に見せかける！'
    },
    {
      id: 'machi', name: '南町奉行（江戸治安）', short: '南町奉行', tier: 2,
      x: 0.17, y: 0.69, parent: 'roju_fin', line: 'fin',
      baseCap: 10, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false,
      desc: '江戸市中の治安と町人陳情を管轄。事なかれ度が高いと浪士潜伏を隠蔽し暗殺リスクが急増！'
    },
    {
      id: 'nagasaki', name: '長崎奉行（唯一の海外窓口）', short: '長崎奉行', tier: 2,
      x: 0.31, y: 0.69, parent: 'roju_dom', line: 'dom',
      baseCap: 10, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false,
      desc: '初期唯一の海外窓口（往復遅延30日）。独断性が高いと即決するが勝手に条約を結ぶことも。'
    },
    {
      id: 'daikan', name: '関東代官統括', short: '代官統括', tier: 2,
      x: 0.51, y: 0.69, parent: 'roju_dom', line: 'dom',
      baseCap: 10, requiredOrigins: ['hatamoto'], isBypass: false,
      desc: '天領の年貢・飢饉救済・農村請願を担当。'
    },
    {
      id: 'shoshidai', name: '京都所司代', short: '京都所司代', tier: 2,
      x: 0.61, y: 0.69, parent: 'roju_pol', line: 'pol',
      baseCap: 10, requiredOrigins: ['fudai'], isBypass: false,
      desc: '律令制OS（朝廷）との交渉・監視窓口。'
    },
    {
      id: 'ometsuke', name: '大目付・寺社奉行', short: '大目付', tier: 2,
      x: 0.73, y: 0.69, parent: 'roju_pol', line: 'pol',
      baseCap: 10, requiredOrigins: ['fudai', 'hatamoto'], isBypass: false,
      desc: '諸大名の監察と参勤交代・統制を担当。'
    },
    {
      id: 'tenmon', name: '天文方（蘭書和解）', short: '天文方', tier: 2,
      x: 0.84, y: 0.69, parent: 'wakadoshi', line: 'tec',
      baseCap: 7, requiredOrigins: ['hatamoto'], isBypass: false,
      desc: '細々と蘭書を訳す部署。実用化テスト設備がない。'
    },
    {
      id: 'oniwaban', name: '御庭番（隠密）', short: '御庭番', tier: 2,
      x: 0.94, y: 0.69, parent: 'wakadoshi', line: 'tec',
      baseCap: 7, requiredOrigins: ['hatamoto'], isBypass: false,
      desc: '諸藩の密貿易や浪士潜伏を裏取りする隠密組織。'
    },
    // 階層3：現場末端（Ver 2.0で通常書類の起点として流量パズルに正式参加！）
    {
      id: 'kinza', name: '金座・代官手代', short: '金座・手代', tier: 3,
      x: 0.08, y: 0.90, parent: 'kanjo', line: 'fin',
      baseCap: 10, requiredOrigins: ['hatamoto', 'merchant'], isBypass: false,
      desc: '財政書類の起点。ここから勘定奉行→老中へ上り書類が発生する。'
    },
    {
      id: 'dejima', name: '出島・通詞詰所', short: '出島・通詞', tier: 3,
      x: 0.31, y: 0.90, parent: 'nagasaki', line: 'dom',
      baseCap: 9, requiredOrigins: ['hatamoto'], isBypass: false,
      desc: '海外風説・通商書類の起点。ここが詰まると長崎全体が麻痺する。'
    },
    {
      id: 'machikata', name: '諸藩聞番・町与力', short: '聞番・与力', tier: 3,
      x: 0.61, y: 0.90, parent: 'shoshidai', line: 'pol',
      baseCap: 10, requiredOrigins: ['hatamoto', 'tozama'], isBypass: false,
      desc: '諸藩・京都情報の起点。尊王派に染まると裏切りを隠蔽する。'
    }
  ];

  // 新設可能な組織（浦賀奉行・北町奉行 ＋ 大老直轄バイパス）
  const BYPASS_NODES = {
    kita_machi: {
      id: 'kita_machi', name: '北町奉行（江戸治安増設）', short: '北町奉行', tier: 2,
      x: 0.24, y: 0.78, parent: 'roju_fin', line: 'fin',
      baseCap: 11, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false, isDecisionNode: true,
      cost: 95, backlash: 4,
      desc: '南町奉行と月番制で江戸治安と町人陳情を分担。暗殺リスクを抑える盾になる！'
    },
    uraga: {
      id: 'uraga', name: '浦賀奉行（関東海防・蘭限定開放）', short: '浦賀奉行', tier: 2,
      x: 0.37, y: 0.78, parent: 'roju_dom', line: 'dom',
      baseCap: 13, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false, isDecisionNode: true,
      cost: 110, backlash: 8,
      desc: '江戸湾に外交窓口を新設。長崎のパンク分散＆オランダ限定開放の前提になるほか、蘭書買付割引・蘭国債交渉の期間半減＆利子UP（+4両）の恩恵！'
    },
    hakodate: {
      id: 'hakodate', name: '箱館奉行（北方防衛・対露窓口）', short: '箱館奉行', tier: 2,
      x: 0.44, y: 0.78, parent: 'roju_dom', line: 'dom',
      baseCap: 12, requiredOrigins: ['hatamoto', 'fudai'], isBypass: false, isDecisionNode: true,
      requiresEzoSurvey: true,
      cost: 120, backlash: 6,
      desc: '【前提：蝦夷地測量完了】ロシア南下を強力に抑止し、北方漂着案件を長崎へ回さず即応する北方拠点！'
    },
    kaiseisho: {
      id: 'kaiseisho', name: '開成所（技術実用化局）', short: '開成所', tier: 1,
      x: 0.84, y: 0.25, parent: 'tairou', line: 'tec',
      baseCap: 16, requiredOrigins: ['hatamoto', 'tozama', 'merchant'], isBypass: true,
      cost: 140, backlash: 10,
      desc: '大老直結の技術試験局。蘭書・洋書をここで「実用化テスト」しないと方針発令できない！'
    },
    gaikoku_kuge: {
      id: 'gaikoku_kuge', name: '外国船取次（朝廷御用掛）', short: '外国船取次', tier: 1,
      x: 0.34, y: 0.25, parent: 'tairou', line: 'dip',
      baseCap: 15, requiredOrigins: ['kuge'], isBypass: true,
      cost: 150, backlash: 2,
      courtBypassNote: '律令制OSの外交特権に配慮した公家専用「取次」。反発極小だが組織内に尊王思想が感染する。',
      desc: '朝廷から出向させた公家専用の外交窓口。長崎から外交書類を分離できる。'
    },
    gaikoku: {
      id: 'gaikoku', name: '外国奉行（幕府武士直轄）', short: '外国奉行', tier: 1,
      x: 0.34, y: 0.25, parent: 'tairou', line: 'dip',
      baseCap: 20, requiredOrigins: ['fudai', 'hatamoto'], isBypass: true,
      cost: 180, backlash: 22,
      courtBypassNote: '律令制OSの頭越しに外交APIを自前実装！ 朝廷・保守派が猛反発するが最強の外交処理力。',
      desc: '大老直結の武士ポスト外交専門局。外国船取次からの強行改組も可能。'
    },
    kobusho: {
      id: 'kobusho', name: '講武所（洋式軍事直轄局）', short: '講武所', tier: 1,
      x: 0.66, y: 0.25, parent: 'tairou', line: 'dom',
      baseCap: 16, requiredOrigins: ['fudai', 'hatamoto', 'tozama'], isBypass: true,
      cost: 160, backlash: 10,
      desc: '大老直結の洋式軍事局。海防老中の負荷を減らし、近代兵器の編成を可能にする。'
    },
    tokkyo: {
      id: 'tokkyo', name: '特許・商法局（経済直轄局）', short: '特許商法局', tier: 1,
      x: 0.16, y: 0.25, parent: 'tairou', line: 'fin',
      baseCap: 16, requiredOrigins: ['hatamoto', 'merchant', 'fudai'], isBypass: true,
      cost: 200, backlash: 16,
      desc: '勘定奉行の3段ハンコリレーを迂回し、複式簿記・株式会社・特許法を直結で通す！'
    }
  };

  // 初期人物エージェント（表：origin + school + privateFaction ／ 裏：6軸隠し性格）
  // hidden: { skill(実務), edoOs(江戸OS度), loyalty(思想耐性), greed(利権欲), coverup(事なかれ度), autonomy(独断性) } (1-10)
  const INITIAL_OFFICIALS = [
    { id: 'player_deputy', name: '阿部 正弘', title: '改革派筆頭', origin: 'fudai', school: 'rangaku', privateFaction: 'tea', assigned: 'tairou', age: 21, alive: true, bio: '若き譜代の名門。大老（あなた）の改革理念を支える調整役。', hidden: { skill: 8, edoOs: 3, loyalty: 8, greed: 2, coverup: 3, autonomy: 5 } },
    { id: 'mizuno', name: '水野 忠邦', title: '倹約老中', origin: 'fudai', school: 'shushi', privateFaction: 'sake', assigned: 'roju_fin', age: 46, alive: true, bio: '天保の改革を主導する剛腕譜代。贅沢と商人の儲けを心底嫌う。', hidden: { skill: 8, edoOs: 9, loyalty: 9, greed: 3, coverup: 4, autonomy: 8 } },
    { id: 'hotta', name: '堀田 正睦', title: '蘭癖老中', origin: 'fudai', school: 'rangaku', privateFaction: 'sweet', assigned: 'roju_dom', age: 30, alive: true, bio: '「蘭癖」と陰口を叩かれる開明派譜代。海外事情への関心が強い。', hidden: { skill: 7, edoOs: 4, loyalty: 7, greed: 2, coverup: 5, autonomy: 5 } },
    { id: 'ii', name: '井伊 直弼', title: '強硬譜代', origin: 'fudai', school: 'kokugaku', privateFaction: 'tea', assigned: 'roju_pol', age: 25, alive: true, bio: '幕府の威信を重んじる強硬派。反面、独断専行で暗殺ヘイトを稼ぎやすい。', hidden: { skill: 8, edoOs: 8, loyalty: 10, greed: 2, coverup: 2, autonomy: 9 } },
    { id: 'matsudaira', name: '松平 慶永', title: '親藩俊英', origin: 'gosanke', school: 'rangaku', privateFaction: 'sweet', assigned: 'wakadoshi', age: 19, alive: true, bio: '越前藩主。人材登用に前向きだが親藩としての誇りも高い。', hidden: { skill: 8, edoOs: 4, loyalty: 6, greed: 1, coverup: 3, autonomy: 6 } },
    { id: 'torii', name: '鳥居 耀蔵', title: '妖怪・守旧', origin: 'hatamoto', school: 'shushi', privateFaction: 'sake', assigned: 'kanjo', age: 44, alive: true, bio: '蘭学者を憎悪する徹底的な前例主義者。粉飾と株仲間が大好き。', hidden: { skill: 7, edoOs: 10, loyalty: 8, greed: 9, coverup: 8, autonomy: 7 } },
    { id: 'toyama', name: '遠山 景元', title: '人情町奉行', origin: 'hatamoto', school: 'shushi', privateFaction: 'ukiyoe', assigned: 'machi', age: 47, alive: true, bio: '江戸の庶民事情に明るい清廉な町奉行。浪士潜伏を見逃さない。', hidden: { skill: 8, edoOs: 5, loyalty: 8, greed: 1, coverup: 2, autonomy: 6 } },
    { id: 'togawa', name: '戸川 安清', title: '事なかれ奉行', origin: 'hatamoto', school: 'shushi', privateFaction: 'ukiyoe', assigned: 'nagasaki', age: 51, alive: true, bio: '波風を立てるのを嫌う古参奉行。不祥事を握り潰しがち。', hidden: { skill: 5, edoOs: 8, loyalty: 6, greed: 5, coverup: 9, autonomy: 2 } },
    { id: 'egawa', name: '江川 英龍', title: '開明代官', origin: 'hatamoto', school: 'rangaku', privateFaction: 'sweet', assigned: 'daikan', age: 39, alive: true, bio: '反射炉やパン焼きまで手掛ける天才代官。清廉で現場力抜群。', hidden: { skill: 9, edoOs: 2, loyalty: 8, greed: 1, coverup: 2, autonomy: 7 } },
    { id: 'sakai', name: '酒井 忠義', title: '京都所司代', origin: 'fudai', school: 'kokugaku', privateFaction: 'tea', assigned: 'shoshidai', age: 42, alive: true, bio: '京都の公家社会に顔が利くが、国学に傾倒し始めている。', hidden: { skill: 7, edoOs: 7, loyalty: 5, greed: 4, coverup: 7, autonomy: 4 } },
    { id: 'matsudaira_m', name: '松平 乗全', title: '格式大目付', origin: 'fudai', school: 'shushi', privateFaction: 'sake', assigned: 'ometsuke', age: 45, alive: true, bio: '格式と先例を重んじる大名監察役。', hidden: { skill: 6, edoOs: 9, loyalty: 8, greed: 4, coverup: 6, autonomy: 3 } },
    { id: 'shibukawa', name: '渋川 景佑', title: '天文方', origin: 'hatamoto', school: 'rangaku', privateFaction: 'ukiyoe', assigned: 'tenmon', age: 53, alive: true, bio: '暦算の専門家。細々と蘭書を訳している。', hidden: { skill: 6, edoOs: 5, loyalty: 8, greed: 1, coverup: 4, autonomy: 3 } },
    { id: 'muragaki', name: '村垣 範正', title: '御庭番頭', origin: 'hatamoto', school: 'shushi', privateFaction: 'tea', assigned: 'oniwaban', age: 27, alive: true, bio: '隠密網を束ねる実直な能吏。正直に警報を上げる。', hidden: { skill: 7, edoOs: 5, loyalty: 9, greed: 2, coverup: 2, autonomy: 5 } },
    { id: 'goto', name: '後藤 三右衛門', title: '金座頭取', origin: 'merchant', school: 'shushi', privateFaction: 'sake', assigned: 'kinza', age: 49, alive: true, bio: '貨幣鋳造を握る豪商。改鋳の利権と中抜きに目が眩みやすい。', hidden: { skill: 7, edoOs: 6, loyalty: 4, greed: 10, coverup: 8, autonomy: 7 } },
    { id: 'moriyama', name: '森山 栄之助', title: '出島通詞', origin: 'hatamoto', school: 'rangaku', privateFaction: 'sweet', assigned: 'dejima', age: 20, alive: true, bio: 'オランダ語と英語を操る敏腕通詞。', hidden: { skill: 8, edoOs: 2, loyalty: 7, greed: 2, coverup: 3, autonomy: 6 } },
    { id: 'yoriki_a', name: '与力 某', title: '前例現場', origin: 'hatamoto', school: 'kokugaku', privateFaction: 'sake', assigned: 'machikata', age: 38, alive: true, bio: '現場の思い込みで命令を国学寄りへ捻じ曲げがち。', hidden: { skill: 4, edoOs: 8, loyalty: 3, greed: 6, coverup: 8, autonomy: 5 } },
    // 待機中の逸材・曲者プール（1840年鎖国時は蘭学スタート！ 開国後に英仏学へ覚醒・流入！）
    { id: 'oguri', name: '小栗 忠順', title: '近代官僚の鬼', origin: 'hatamoto', school: 'rangaku', awakensToEifutsu: true, privateFaction: 'sake', assigned: null, age: 19, alive: true, bio: '複式簿記・株式会社を即理解する超逸材。開国後に洋学・仏式（中央集権）へ覚醒する。', hidden: { skill: 10, edoOs: 1, loyalty: 9, greed: 1, coverup: 1, autonomy: 8 } },
    { id: 'katsu', name: '勝 麟太郎', title: '蘭学・海軍通', origin: 'hatamoto', school: 'rangaku', privateFaction: 'ukiyoe', assigned: null, age: 18, alive: true, bio: '現場の突破力が異常な蘭学者。ただし独断専行で勝手に敵と交渉してしまう。', hidden: { skill: 9, edoOs: 2, loyalty: 4, greed: 2, coverup: 2, autonomy: 10 } },
    { id: 'kawaji', name: '川路 聖謨', title: '叩き上げ能吏', origin: 'hatamoto', school: 'shushi', privateFaction: 'tea', assigned: null, age: 39, alive: true, bio: 'ロシア使節とも対等に渡り合える清廉な実務の達人。', hidden: { skill: 9, edoOs: 4, loyalty: 9, greed: 1, coverup: 2, autonomy: 6 } },
    { id: 'konoike', name: '鴻池 善右衛門', title: '大阪金融王', origin: 'merchant', school: 'rangaku', privateFaction: 'sweet', assigned: null, age: 44, alive: true, bio: '金銭経済を熟知するが、株式会社を東インド会社・独占株仲間へ曲解しがち。', hidden: { skill: 9, edoOs: 4, loyalty: 5, greed: 9, coverup: 6, autonomy: 7 } },
    { id: 'iwakura_envoy', name: '岩倉 具視', title: '朝廷出向・地下家', origin: 'kuge', school: 'kokugaku', privateFaction: 'sake', assigned: null, age: 22, alive: true, bio: '野心溢れる下級公家。外交の建前をクリアできるが、組織内に尊王思想を猛烈に感染させる。', hidden: { skill: 9, edoOs: 4, loyalty: 1, greed: 5, coverup: 4, autonomy: 9 } },
    { id: 'sakuma', name: '佐久間 象山', title: '洋学の奇才', origin: 'tozama', school: 'rangaku', awakensToEifutsu: true, privateFaction: 'sweet', assigned: null, age: 29, alive: true, bio: '電信・砲術の天才だが傲慢で空気を読まない。開国後に洋学（英式・仏式）へ覚醒する。', hidden: { skill: 9, edoOs: 1, loyalty: 5, greed: 2, coverup: 1, autonomy: 9 } }
  ];

  // 方針カード定義（1840〜1870年30年間：出身×学派による「19世紀ピント外し」含む曲解テーブル！）
  const POLICIES = [
    {
      id: 'ringi_format', name: '文書稟議制（様式統一）', line: 'tec',
      needsSurvey: false, needsTest: false, surveyCost: 0, testCost: 0, cost: 70,
      intent: '帳票と報告書の様式を統一し、重要案件の自動分類と要点抽出を実現する。',
      unlockDesc: '【UI進化】受信トレイに重要度フィルタ＆要点抽出が付与、全部署容量+20%',
      successName: '近代稟議フォーマット確立',
      halfName: 'やや煩雑な書式統一令',
      failName: 'ハンコ12連打・形式主義地獄',
      biasTexts: {
        shushi:  '「書式を統一？ よし、筆の太さと和紙の折り方まで厳格な儒教作法を定めよう！」',
        kokugaku:'「公文書に漢文を使うな！ すべて古事記風の万葉仮名で書かせよ！」',
        merchant:'「様式変更の申請書に、1枚あたり冥加金（手数料）を徴収する仕組みを足そう」',
        eifutsu: '「ナポレオン法典式の超厳格な中央監視台帳を導入し、現場の裁量を全廃しよう！」'
      }
    },
    {
      id: 'double_entry', name: '複式簿記・統計局（金銭経済把握）', line: 'fin',
      needsSurvey: true, needsTest: true, surveyCost: 50, testCost: 60, cost: 110,
      intent: '米の「総石高」だけでなく、商工業を含む純生産力（実質GDP）と実測財政を正確に把握する。',
      unlockDesc: '【UI進化】グラフに「実質GDP＆実測収支（赤線）」が開示！勘定奉行の粉飾が暴かれる！',
      successName: '複式簿記・全国統計網の確立',
      halfName: '天領限定の現金出納帳',
      failName: '石高水増し・大本営発表台帳',
      biasTexts: {
        shushi:  '「金勘定など町人の卑しい技！ あくまで由緒正しき“米の石高”で換算し直せ！」',
        kokugaku:'「統計など異人の技。全国の神社へ祈願して豊作を数えれば十分！」',
        merchant:'「赤字がバレると拙いので、勘定奉行所の帳尻を合わせて黒字に見せておこう」',
        rangaku: '「オランダ東インド会社風の貿易収支だけ計上し、国内の農民は雑費扱いにした」'
      }
    },
    {
      id: 'joint_stock', name: '株式会社制度（民間資本結集）', line: 'fin',
      needsSurvey: true, needsTest: true, surveyCost: 60, testCost: 70, cost: 140,
      intent: '広く民間から出資を募り、造船・製鉄などの近代産業を成長させる。',
      unlockDesc: '実質GDPと商工業税収が大幅上昇、庶民の景気安定',
      successName: '近代株式会社・商社法成立',
      halfName: '東インド会社型・国策独占商社（19C蘭学バイアス）',
      failName: '超・特権株仲間＆御用金強制徴収',
      biasTexts: {
        fudai:   '「大名家の威信に関わるゆえ、出資枠は御三家と譜代大名のみに限定せよ！」',
        merchant:'「“株”という言葉が出た！ 大店に独占権を売る“株仲間”の復活＆上納金増額だ！」',
        rangaku: '「なるほど、オランダ東インド会社ですね！ 軍隊と外交権まで持つ国策独占会社を作ろう！」',
        eifutsu: '「19C初期資本主義だ！ 貧民を労役場（ワークハウス）に強制収容して工場で働かせよう！」'
      }
    },
    {
      id: 'currency_reform', name: '貨幣改鋳・近代通貨（米本位脱却）', line: 'fin',
      needsSurvey: true, needsTest: true, surveyCost: 60, testCost: 70, cost: 150,
      intent: '金銀流出と米価暴騰を止め、米本位制から近代通貨体制へ移行する。',
      unlockDesc: '【経済革新】開国インフレ＆米価暴騰を構造的に鎮静化！',
      successName: '新貨条例・近代通貨制度確立',
      halfName: '万延小判の応急改鋳',
      failName: '悪貨乱造・ハイパーインフレ地獄',
      biasTexts: {
        shushi:  '「由緒正しき小判の品位を変えるなど許されぬ！ 元のまま据え置け！」',
        merchant:'「金貨の含有量を半分にして、差額（出目）を勘定奉行と金座の懐に入れよう！」',
        kokugaku:'「異国の金銀比価に合わせるなど屈辱！ 皇朝十二銭の古式に戻せ！」',
        eifutsu: '「強引な金本位制を一晩で導入し、両替商が連鎖倒産するデフレ恐慌が起きた！」'
      }
    },
    {
      id: 'modern_army', name: '国軍化・洋式軍制（近代兵制）', line: 'dom',
      requiresOpen: true, needsSurvey: true, needsTest: true, surveyCost: 60, testCost: 80, cost: 160,
      intent: '身分軍から脱却し、近代装備と統一指揮系統による防衛軍を整備する。',
      unlockDesc: '幕府実質軍事力+35＆組織率大幅UP、列強への抑止力向上',
      successName: '近代洋式常備軍の創設',
      halfName: '諸藩領軍を残したドイツ帝国型連邦軍（大名バイアス）',
      failName: '見栄えだけの洋装パレード隊',
      biasTexts: {
        fudai:   '「大名から軍権を取り上げるな！ 諸藩の領軍を残した神聖ローマ風の連邦軍にしよう！」',
        kokugaku:'「国軍だと？ ならば将軍ではなく“錦の御旗”のもとの天皇親衛隊として編成せよ！」',
        shushi:  '「武士の魂たる刀を捨てるとは何事か！ 銃は飾りで、突撃は槍と刀にせよ！」',
        eifutsu: '「ナポレオンの大陸軍（グランダルメ）だ！ 全土総力戦で近隣諸国へ侵略する気満々の編成にした！」'
      }
    },
    {
      id: 'telegraph_clock', name: '電信網・西洋時計（定時法）', line: 'tec',
      requiresOpen: true, needsSurvey: true, needsTest: true, surveyCost: 70, testCost: 80, cost: 170,
      intent: '飛脚と不定時法を廃し、電信と定時法で国家の情報処理速度を革新する。',
      unlockDesc: '【UI進化】ついに「戦術ポーズ（Space）」解放！＆全部署容量+35%',
      successName: '全国電信網・西洋定時法確立',
      halfName: '江戸―横浜間の限定電信線',
      failName: 'お城のからくり大時計（観賞用）',
      biasTexts: {
        shushi:  '「一刻の長さが季節で変わらぬなど天の理に反する！ 城の飾り時計だけにせよ！」',
        merchant:'「電信柱の建設工事を懇意の普請屋に丸投げし、銅線を半分抜いておいた！」',
        kokugaku:'「異人の電信は言霊を汚す！ 緊急連絡はやはり早馬と狼煙に限る！」',
        eifutsu: '「電信網を全土の秘密警察・検閲ネットワークとして敷設し、庶民が震え上がった！」'
      }
    },
    {
      id: 'patent_law', name: '近代特許法・国際法整備', line: 'fin',
      requiresOpen: true, needsSurvey: true, needsTest: true, surveyCost: 70, testCost: 70, cost: 150,
      intent: '技術発明を法で保護し、国際法を盾に列強商人の技術独占に対抗する。',
      unlockDesc: '列強の対日認識UP＆不平等条約圧力を大幅軽減',
      successName: '大日本特許条例・国際法宣言',
      halfName: 'ウィーン体制型・勢力圏分割協定（19C外交バイアス）',
      failName: 'お上への珍品献上・お墨付き制度',
      biasTexts: {
        shushi:  '「新規発明の奨励？ 異端の奇術が流行っては困るので届出禁止にしよう！」',
        merchant:'「特許料と称して、町人の商売すべてに高額のライセンス料を課してしまえ！」',
        eifutsu: '「諸国協調＝ウィーン会議ですね！ 血縁を送って列強と同君連合・勢力圏分割を提案しよう！」',
        kokugaku:'「万国公法など夷狄の理屈！ 朝廷の律令こそ天下の法なり！」'
      }
    },
    {
      id: 'ezo_survey', name: '蝦夷地測量・北方防衛（箱館開庁）', line: 'dom',
      needsSurvey: false, needsTest: false, surveyCost: 0, testCost: 0, cost: 130,
      intent: '蘭学による蝦夷地測量でロシア南下の公式証拠を掴み、北方防衛体制を築く。',
      unlockDesc: '【北方防衛】ロシア圧力を抑止＆蝦夷地の開拓・資源獲得！',
      successName: '蝦夷地測量完了・北方防衛線確立',
      halfName: '箱館周辺の限定警備',
      failName: '「そもそも『ひのもと』の範囲とは」神学論争で決裁停止',
      biasTexts: {
        kokugaku:'「そもそも蝦夷地は朝廷の『ひのもと』の範囲に含まれるのか？ まず神学論争から始めよう！」',
        shushi:  '「ロシア船を見かけ次第、問答無用で打ち払え！（対露開戦リスク急上昇！）」',
        eifutsu: '「欧米の植民地経営モデルだ！ 蝦夷に総督府を置いて本国から直接搾取する植民地にしよう！」',
        merchant:'「蝦夷の海産物（昆布・鮭）の独占交易権だけを場所請負商人に売り渡した！」'
      }
    },
    {
      id: 'lift_ship_ban', name: '大船建造の禁・段階的緩和', line: 'dom',
      needsSurvey: false, needsTest: false, surveyCost: 0, testCost: 0, cost: 120,
      intent: '大型船禁止令を解き、自前の蒸気船・海軍と近代海運を興す。',
      unlockDesc: '幕府海軍力+28＆GDP増（※副作用：薩長も大型軍艦を買い始める！）',
      successName: '大船建造解禁・幕府蒸気艦隊創設',
      halfName: '幕府限定・帆船建造許可',
      failName: '荷船に大砲を載せただけの沈没船団',
      biasTexts: {
        fudai:   '「外様大名に大型船を持たせれば謀反の元！ 帆柱は1本まで、外洋航行禁止！」',
        merchant:'「造船所の木材発注を懇意の材木商に水増し発注して中抜きしよう！」',
        eifutsu: '「海軍力増強＝海外植民地獲得ですね！ いきなり南洋遠征艦隊を設計した！」',
        shushi:  '「祖法を破るなど言語道断。御座船の飾り付けだけ豪華にしておいた！」'
      }
    },
    {
      id: 'railroad', name: '蒸気鉄道・東海道幹線敷設', line: 'tec',
      requiresOpen: true, requiresFullOpen: true, needsSurvey: true, needsTest: true, surveyCost: 70, testCost: 90, cost: 200,
      intent: '東海道へ蒸気鉄道を敷設し、物流・兵站・全国統治の速度を飛躍的に高める。',
      unlockDesc: '実質生産力+320・全国制御率+8・全部署処理容量+15%（開国後解禁）',
      successName: '東海道蒸気鉄道・全国幹線開通！',
      halfName: '箱根関所で降車・手形改め付き蒸気鉄道',
      failName: '豪商土地転がし＆駕籠かき一揆で建設頓挫',
      biasTexts: {
        shushi:  '「東海道の宿場町と駕籠かきが路頭に迷う！ 機関車は箱根の関所で毎回止めて手形改めをせよ！」',
        kokugaku:'「異国の鉄の龍が御所の近くを走るとは何事か！ 伊勢と京都を避けて山奥を大迂回せよ！」',
        merchant:'「沿線の土地を先に買い占め、運賃を駕籠の3倍に吊り上げておきました！」',
        eifutsu: '「英国資本へ運賃権を丸投げして、国内の物流インフラを外国証券化しました！」'
      }
    },
    {
      id: 'modern_law', name: '近代法典・大足高の制（身分再編）', line: 'fin',
      requiresOpen: true, requiresFullOpen: true, needsSurvey: true, needsTest: true, surveyCost: 65, testCost: 75, cost: 180,
      intent: '吉宗公の足高の制を拡張して階級間の行き来を緩和し、列強が認める近代法典を整備する。',
      unlockDesc: '全列強の対日認識UP・条約改正の歪み-4ボーナス・庶民支持+10（開国後解禁）',
      successName: '大足高法典・近代司法制度確立！',
      halfName: '全国民・帯刀義務化令（全員武士格上げ）',
      failName: '金次第の免罪符法典（示談金無罪制度）',
      biasTexts: {
        fudai:   '「四民平等だと？ ならば全員を武士の格に引き上げ、百姓町人にも帯刀を義務付けよ！」',
        kokugaku:'「異国のナポレオン法典など不要！ 大宝律令の戸籍法をそのまま現代語訳して公布せよ！」',
        merchant:'「罰金刑をすべて『幕府公認の示談金（金さえ払えば無罪）』へ書き換えておきました！」',
        eifutsu: '「ナポレオン法典を丸写しし、家族制度も藩法も一夜で全廃して大暴動になりました！」'
      }
    },
    {
      id: 'public_school', name: '国民皆学・寺子屋近代化（公教育網）', line: 'tec',
      requiresOpen: true, requiresFullOpen: true, needsSurvey: true, needsTest: false, surveyCost: 60, testCost: 0, cost: 150,
      intent: '全国に広がる寺子屋・藩校を近代学校網へ接続し、技術者と近代人材を育成する。',
      unlockDesc: '技術水準+14・毎月の技術成長ブースト・庶民支持+8（開国後解禁）',
      successName: '全国公教育網・寺子屋近代学制確立！',
      halfName: '四書五経・正座三時間義務教育令',
      failName: '月謝高騰で豪商の子弟専用サロン化',
      biasTexts: {
        shushi:  '「読み書き算盤の前にまず『四書五経の丸暗記と正座3時間』を義務教育にせよ！」',
        merchant:'「教科書の出版権を御用達本屋に独占させ、月謝を5倍に吊り上げておきました！」',
        kokugaku:'「異国の理数より古事記と和歌の暗唱を最優先科目に据えました！」',
        eifutsu: '「仏国流の中央集権画一教育で、全国すべての児童が同じ時刻に同じ頁を開く統制学校にしました！」'
      }
    },
    {
      id: 'treaty_revision', name: '不平等条約改正・近代国家OS移行', line: 'dip',
      requiresOpen: true, needsSurvey: false, needsTest: false, surveyCost: 0, testCost: 0, cost: 260,
      intent: '近代法典・外交組織・国力を盾に不平等条約を撤廃し、対等な独立国家へ至る。',
      unlockDesc: '【前提：1860年以降・外国奉行・貨幣改鋳(完全)・洋式常備軍・特許法・英国文明国認定】対等外交＆OS移行！',
      successName: '不平等条約完全改正・近代国家OS稼働！',
      halfName: '関税率の部分改定',
      failName: '鹿鳴館の舞踏会だけ派手な外交敗北',
      biasTexts: {
        shushi:  '「異人の法典など真似できるか！ 江戸のお白洲（拷問）をそのまま残せ！」',
        merchant:'「外交交渉と称して豪華な洋館パーティーばかり開いて予算を溶かした！」',
        kokugaku:'「条約改正ではなく、列強に朝貢を命じる文書を送りつけて大炎上した！」',
        eifutsu: '「19C帝国主義らしく、列強と秘密軍事同盟を結んで東アジア分割を提案した！」'
      }
    }
  ];

  // 通常施政コマンド（江戸の治安＝暗殺防止の盾＋米価介入）
  const ADMIN_ACTIONS = [
    { id: 'rice_release', name: '備蓄米放出（米価抑制）', line: 'fin', cost: 45, desc: '蔵米を放出して米価を下げる。庶民支持UP・打ちこわし防止！' },
    { id: 'rice_buy',     name: '買米令（米価吊り上げ）', line: 'fin', cost: 55, desc: '米を買い上げて米価を上げる。武士・幕府収入UP＆反発DOWN。' },
    { id: 'relief',       name: '御救米・減税（飢饉救済）', line: 'dom', cost: 70, desc: '天領の庶民を救済。庶民支持大幅UP（※強欲奉行の中抜き注意）。' },
    { id: 'patrol',       name: '江戸市中取締り（暗殺防止）', line: 'fin', cost: 55, desc: '江戸の治安を強化し、潜伏浪士を一掃して「桜田門外の変」を防ぐ！' },
    { id: 'kenyaku',      name: '倹約令（天保の改革）', line: 'fin', cost: 0,  desc: '譜代保守派の反発-14＆支出減。ただし庶民支持と商業が冷え込む。' },
    { id: 'tax_hike',     name: '御用金徴収（緊急増税）', line: 'fin', cost: 0,  desc: '幕府金庫+110両。ただし庶民支持と江戸治安が悪化！' }
  ];

  // 列強6ヶ国（蘭・英・仏・米・露・清 — 各国の明確なキャラ付け！）
  const INITIAL_POWERS = [
    { id: 'nl', name: 'オランダ王国', short: '蘭', flag: '🇳🇱', nationalPower: 45, treatyStatus: '出島独占', treatyStyle: '出し惜しみ型（浦賀限定開放で軍事・重工業を少し緩める）', pressure: 8, parliament: 65, military: 25, merchant: 80, perceptionIdx: 2, status: '出島貿易を独占。浦賀入港と関税優遇を要求中。', perceivedBias: '出島商館長：「浦賀を開けば、少しだけ近代技術を教えてやろう」' },
    { id: 'uk', name: '大英帝国', short: '英', flag: '🇬🇧', nationalPower: 145, treatyStatus: '未締結', treatyStyle: '帝国主義・自由貿易型（議会派バイアス＆薩長接近）', pressure: 18, parliament: 40, military: 68, merchant: 65, perceptionIdx: 0, status: '清国とアヘン戦争中。極東市場を狙う。', perceivedBias: 'オランダ風説書：「英国は極めて凶暴な海賊国家ゆえ近づくな」' },
    { id: 'fr', name: 'フランス帝国', short: '仏', flag: '🇫🇷', nationalPower: 115, treatyStatus: '未締結', treatyStyle: 'ナポレオン中央集権型（幕府へ軍事顧問団＆借款オファー）', pressure: 10, parliament: 50, military: 60, merchant: 55, perceptionIdx: 0, status: '英国に対抗し、極東での影響力拡大を模索。', perceivedBias: 'オランダ風説書：「ナポレオンの血を引く軍事大国」' },
    { id: 'us', name: 'アメリカ合衆国', short: '米', flag: '🇺🇸', nationalPower: 95, treatyStatus: '未締結', treatyStyle: '型落ち現物売り型（技術はくれないが旧式蒸気船・銃を即売）', pressure: 14, parliament: 50, military: 55, merchant: 78, perceptionIdx: 0, status: '太平洋捕鯨船の寄港地を探索中。', perceivedBias: 'オランダ風説書：「黒船艦隊を編成中との噂あり」' },
    { id: 'ru', name: 'ロシア帝国', short: '露', flag: '🇷🇺', nationalPower: 120, treatyStatus: '未締結', treatyStyle: '純粋な領土泥棒型（見返りゼロで蝦夷地・樺太へ南下）', pressure: 16, parliament: 45, military: 70, merchant: 20, perceptionIdx: 0, status: '極東へ南下し蝦夷地・千島を窺う。', perceivedBias: '松前藩報告：「北の海に不審な大型船が出没しております」' },
    { id: 'qing', name: '大清帝国', short: '清', flag: '🐉', nationalPower: 65, treatyStatus: '通商のみ', treatyStyle: '朝貢認定地雷型（弱腰に出ると勝手に朝貢国認定し国内炎上！）', pressure: 6, parliament: 80, military: 30, merchant: 45, perceptionIdx: 2, status: 'アヘン戦争で英国に大敗中（だが体面を保ちたがる）。', perceivedBias: '清国商人：「我が中華帝国は英夷を撃退し泰平なり（大嘘）」' }
  ];

  // 国内諸藩（御三家＋薩長土肥・会津＋加賀・仙台＋中小諸藩）
  const INITIAL_DOMAINS = [
    { id: 'gosanke_d', name: '御三家（尾張・紀伊・水戸）', group: 'gosanke', koku: 152, hiddenCash: 80, hiddenArmy: 25, loyalty: 62, lieLevel: 20, exposed: false },
    { id: 'kaga',      name: '加賀藩（中立大藩）',         group: 'neutral', koku: 102, hiddenCash: 110, hiddenArmy: 22, loyalty: 52, lieLevel: 15, exposed: false },
    { id: 'sendai',    name: '仙台藩（中立大藩）',         group: 'neutral', koku: 62,  hiddenCash: 75,  hiddenArmy: 20, loyalty: 54, lieLevel: 15, exposed: false },
    { id: 'satsuma',   name: '薩摩藩（外様・密貿易）',     group: 'tozama',  koku: 77,  hiddenCash: 240, hiddenArmy: 45, loyalty: 28, lieLevel: 85, exposed: false },
    { id: 'choshu',    name: '長州藩（外様・過激派）',     group: 'tozama',  koku: 37,  hiddenCash: 160, hiddenArmy: 38, loyalty: 22, lieLevel: 75, exposed: false },
    { id: 'tosa',      name: '土佐藩（公議政体派）',       group: 'tozama',  koku: 24,  hiddenCash: 90,  hiddenArmy: 24, loyalty: 42, lieLevel: 40, exposed: false },
    { id: 'hizen',     name: '肥前佐賀藩（蘭学・反射炉）', group: 'tozama',  koku: 36,  hiddenCash: 150, hiddenArmy: 36, loyalty: 45, lieLevel: 50, exposed: false },
    { id: 'aizu',      name: '会津藩（佐幕の守護神）',     group: 'fudai',   koku: 23,  hiddenCash: 40,  hiddenArmy: 35, loyalty: 85, lieLevel: 5,  exposed: false },
    { id: 'others',    name: 'その他中小諸藩（合算）',     group: 'others',  koku: 1690,hiddenCash: 850, hiddenArmy: 85, loyalty: 55, lieLevel: 30, exposed: false }
  ];

  // 武装ステップアップ
  const ARMY_TIERS = [
    { tier: 0, name: '火縄銃・刀槍（旗本八万騎）', powerBonus: 0, orgRate: 18, cost: 0 },
    { tier: 1, name: 'ゲベール銃・洋式歩兵調練', powerBonus: 18, orgRate: 42, cost: 140 },
    { tier: 2, name: 'ミニエー施条銃・近代大隊', powerBonus: 42, orgRate: 70, cost: 240 },
    { tier: 3, name: 'スナイドル後装銃・蒸気艦隊', powerBonus: 75, orgRate: 95, cost: 360 }
  ];

  // 予算配分項目
  const BUDGET_ITEMS = [
    { id: 'ooku',     name: '大奥・儀礼費',     defaultVal: 55, min: 20, max: 100, desc: '削りすぎると大奥の横やり＆保守反発！' },
    { id: 'security', name: '江戸治安・町方費', defaultVal: 45, min: 10, max: 100, desc: '潜伏浪士を監視し「桜田門外の変（暗殺）」を防ぐ命の盾！' },
    { id: 'academy',  name: '学問所・開成所費', defaultVal: 35, min: 0,  max: 100, desc: '技術テスト速度と若手推薦の質を底上げ。' },
    { id: 'military', name: '海防・軍事費',     defaultVal: 45, min: 10, max: 100, desc: '実戦力維持と列強砲艦外交への抑止力。' },
    { id: 'oniwaban', name: '御庭番・諜報費',   defaultVal: 30, min: 0,  max: 100, desc: '諸藩潜入網の速度と、隠蔽報告の看破率UP！' }
  ];

  // 閻魔帳のカラー付き付箋タグ（組織図・掛け合いログにリアルタイム反映！）
  const ENMA_TAGS = [
    { label: '有能・即決', color: '#0284c7' },
    { label: '江戸OS魔', color: '#d97706' },
    { label: '19C過激洋学', color: '#059669' },
    { label: '利権・粉飾', color: '#dc2626' },
    { label: '事なかれ隠蔽', color: '#f97316' },
    { label: '尊王感染注意', color: '#9333ea' },
    { label: '独断暴走', color: '#e11d48' },
    { label: '要監視', color: '#991b1b' }
  ];

  // 西暦を江戸〜幕末元号へ変換（幕府存続IFのため1868年以降も慶応を継続）
  function toEdoEra(year) {
    if (year >= 1865) return `慶応${year - 1864}年`;
    if (year >= 1864) return '元治元年';
    if (year >= 1861) return `文久${year - 1860}年`;
    if (year >= 1860) return '万延元年';
    if (year >= 1854) return `安政${year - 1853}年`;
    if (year >= 1848) return `嘉永${year - 1847}年`;
    if (year >= 1844) return `弘化${year - 1843}年`;
    return `天保${Math.max(1, year - 1829)}年`;
  }

  // 由緒書（過去役職・SABCDE査定・賞罰・前任上官の建前評）を生成
  function generateCareerProfile(off, baseYear = 1840) {
    const h = off.hidden;
    const grades = ['S', 'A', 'B', 'C', 'D', 'E'];
    const posts = off.origin === 'kuge'
      ? ['朝廷議奏補佐', '禁裏御用掛', '京都連絡役']
      : ['勘定組頭', '遠国代官所', '江戸城目付方', '大名留守居役', '町方与力'];
    const records = [];
    for (let i = 0; i < 3; i++) {
      const post = posts[(off.id.length + i * 2) % posts.length];
      const sc = h.skill * 7 + (10 - h.greed) * 2 + ((off.id.charCodeAt(0) + i * 19) % 22) - 11;
      const gIdx = sc >= 76 ? 0 : (sc >= 64 ? 1 : (sc >= 50 ? 2 : (sc >= 38 ? 3 : (sc >= 26 ? 4 : 5))));
      const recYear = Math.max(1831, baseYear - 5 + i * 2);
      records.push({ era: toEdoEra(recYear), post, grade: grades[gIdx], award: sc >= 66 ? 1 : 0, penalty: (h.autonomy >= 8 || h.greed >= 8) && i === 1 ? 1 : 0 });
    }
    const notes = [
      '「先例を重んじ、波風を立てぬ模範的な役人である。」',
      '「処理は極めて速いが、独自の見解を挟みたがる癖がある。」',
      '「数字の辻褄合わせが巧みで、常に平穏無事と報告してくる。」',
      '「正義感は強いが、時折ド正論で上役と衝突するのが玉に瑕。」'
    ];
    const bossNote = notes[(off.id.charCodeAt(0) + h.edoOs) % notes.length];
    return { records, bossNote };
  }

  // 3派閥からの「3案推薦人事」候補を生成（江戸風の実在幕臣・一般武士名プールで違和感を解消！）
  const REC_SUR = ['本多', '榊原', '酒井', '牧野', '土屋', '青山', '板倉', '大久保', '永井', '岩瀬', '栗本', '木村', '浅野', '山口', '竹内', '内藤'];
  const REC_GIV = ['正弘', '忠民', '政敬', '忠寛', '尚志', '忠震', '鋤雲', '喜毅', '氏祐', '直毅', '保徳', '康直', '義行', '重信', '信睦', '正誠'];

  function generateThreeRecommendations(node, state, excludeIds) {
    if (!state.recSeq) state.recSeq = 1;
    const excl = new Set(excludeIds || []);
    const isOpen = state.openState !== 'sakoku';
    const idlePool = state.officials.filter(o => o.alive && !o.retired && !o.dismissed && !o.assigned && !excl.has(o.id));
    const makeFresh = (sponsor, origin, school) => {
      const seq = state.recSeq++;
      const id = `rec_${seq}`;
      const sName = REC_SUR[(state.year + seq * 3) % REC_SUR.length];
      const gName = REC_GIV[(state.year + seq * 5) % REC_GIV.length];
      const pfKeys = Object.keys(PRIVATE_FACTIONS);
      const acBoost = Math.round((state.budget?.academy || 35) * 0.03);
      const skill = Math.min(10, 4 + ((seq * 3) % 6) + (acBoost >= 2 ? 1 : 0));
      const edoOs = school === 'shushi' ? 7 + (seq % 3) : (school === 'kokugaku' ? 6 + (seq % 3) : Math.max(1, 5 - acBoost));
      const off = {
        id, name: `${sName} ${gName}`, title: `${sponsor}推挙`,
        origin, school, privateFaction: pfKeys[seq % pfKeys.length],
        assigned: null, age: 21 + (seq % 16), alive: true, retired: false, dismissed: false, grudge: 0,
        bio: `${sponsor}より${node.short}候補として推挙された人物。`,
        hidden: {
          skill, edoOs,
          loyalty: origin === 'kuge' ? 2 : (origin === 'tozama' ? 4 : 5 + (seq % 5)),
          greed: 1 + ((seq * 7) % 9),
          coverup: 2 + ((seq * 5) % 8),
          autonomy: 2 + ((seq * 3) % 8)
        },
        enma: { memo: '', tags: [] }
      };
      const prof = generateCareerProfile(off, state.year || 1840);
      off.career = prof.records; off.bossNote = prof.bossNote;
      return off;
    };

    // 案1：譜代・老中派推薦（家格適合・江戸OS高め・選ぶと保守反発-5）
    const orig1 = node.requiredOrigins.includes('fudai') ? 'fudai' : node.requiredOrigins[0];
    const cand1 = idlePool.find(o => o.origin === orig1 && o.school === 'shushi') || makeFresh('譜代・老中派', orig1, 'shushi');

    // 案2：御三家・朝廷派推薦（親藩/公家・国学寄り・選ぶと朝廷支持+5）
    const orig2 = node.id === 'gaikoku_kuge' ? 'kuge' : (node.requiredOrigins.includes('gosanke') ? 'gosanke' : (node.requiredOrigins.includes('kuge') ? 'kuge' : 'fudai'));
    const cand2 = idlePool.find(o => o.id !== cand1.id && (o.school === 'kokugaku' || o.origin === orig2)) || makeFresh('御三家・朝廷派', orig2, 'kokugaku');

    // 案3：改革・実務派推薦（鎖国中は蘭学のみ！ 全面開国後は英式 vs 仏式の流入比率に応じて分岐！）
    const isFullOpen = state.openState === 'unequal' || state.openState === 'equal';
    const wi = state.westernInfluence || { uk: 50, fr: 50 };
    const ukProb = wi.uk / Math.max(1, wi.uk + wi.fr);
    const sch3 = isFullOpen ? (Math.random() < ukProb ? 'eigaku' : 'futsugaku') : 'rangaku';
    const orig3 = node.requiredOrigins.includes('merchant') ? 'merchant' : (node.requiredOrigins.includes('hatamoto') ? 'hatamoto' : node.requiredOrigins[0]);
    const isWestSch = (s) => s === 'eigaku' || s === 'futsugaku' || s === 'eifutsu';
    const cand3 = idlePool.find(o => o.id !== cand1.id && o.id !== cand2.id && (isFullOpen ? (o.school === sch3 || isWestSch(o.school) || o.school === 'rangaku') : o.school === 'rangaku')) || makeFresh('改革・実務派', orig3, sch3);

    return [
      { sponsor: '譜代・老中派の推挙', politicalEffect: '保守反発 -5（無難だが江戸OS高め）', backlashDelta: -5, official: cand1 },
      { sponsor: '御三家・朝廷派の推挙', politicalEffect: '朝廷・親藩の顔が立つ（国学・尊王バイアス注意）', backlashDelta: -2, official: cand2 },
      { sponsor: '改革・実務派の推挙', politicalEffect: `保守反発 +6（実務・${isFullOpen ? (cand3.school === 'futsugaku' ? '🇫🇷 洋学・仏式' : '🇬🇧 洋学・英式') : '蘭学'}寄り）`, backlashDelta: 6, official: cand3 }
    ];
  }

  // === 伝言ゲーム曲解エンジン（階層×性格・出身・学派で「前の人の言い換え」を受けて3段オチ！） ===
  const RELAY_SCRIPTS = {
    double_entry: {
      t1: {
        shushi:   { text: '「複式……出納管理？ なるほど、蔵に入れる米の石高を“二人以上”で検分すべし、ということだな！」', phrase: '米蔵の二人検分' },
        kokugaku: { text: '「異国の算術など不要！ 全国の神社で“氏子数と初穂米の奉納帳”を集計すれば国の実力はすべて分かる！」', phrase: '全国の氏子・初穂米集計' },
        rangaku:  { text: '「オランダ式の貸借対照表か……まずは出島と商人の“貿易収支”だけ別帳面にまとめよう。」', phrase: '貿易収支の別帳化' },
        eifutsu:  { text: '「英国式の近代予算編成か！ よし、全国の諸藩から“強制資産申告”を徴収する仕組みにしよう！」', phrase: '全国強制資産申告' },
        greed:    { text: '「複式……つまりお上に見せる帳簿と、実務の帳簿を“二冊”作れという思し召しか！」', phrase: '表裏二冊の帳簿' }
      },
      t2: {
        rangaku:  { text: '「大老は出納管理をお望みか……{prevPost}殿の『{prevPhrase}』のご意向もある。ならば“貿易の帳簿と国内の帳簿”を分ければよかろう！」', phrase: '帳簿の二分割' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 大店の商いと同じく“表帳と内証帳”の二本立てに整えます！」', phrase: '表帳と内証帳の二本立て' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』か……ふふ、帳簿が二つあるなら“赤字を裏帳簿へ逃がして常に黒字”にすれば角が立たんな！」', phrase: '黒字調整の二冊運用' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を重んじ、すべての米勘定に“奉行と組頭の相判（ハンコ二個）”を義務付けよう！」', phrase: '相判ハンコ二個規則' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』……よし、全国の神社へ豊作祈願の報告帳を二重に納めさせよう！」', phrase: '神社への二重奉納' },
        eifutsu:  { text: '「{prevPost}殿の『{prevPhrase}』では生ぬるい！ 欧州流に“全町人の懐具合を毎日監査する徴税局”に格上げしよう！」', phrase: '町人毎日監査局' }
      },
      t3: {
        greed:    { text: '「{prevPost}様の『{prevPhrase}』……複式……なるほど！ “二重帳簿で裏金を作れ”というお上の粋な暗号ですな！ お任せください！」', phrase: '二重帳簿と裏金' },
        merchant: { text: '「{prevPost}様の『{prevPhrase}』、心得ました！ 勘定所提出用と金座用の“二重帳簿”をバッチリ仕立て上げます！」', phrase: '金座流・二重帳簿' },
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』は現場には重すぎます……去年の数字をそのまま書き写して“ハンコだけ二個”押しておきましょう！」', phrase: '前年コピー＆ハンコ二個' },
        shushi:   { text: '「{prevPost}様の『{prevPhrase}』を現場で回すには……和紙に毛筆で“まったく同じ帳面を二部清書”するしかありませんな！（徹夜確定）」', phrase: '毛筆二部清書地獄' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』を承知しました！ 現場では“二人がかりで算盤を弾き直す”運用にしておきます！」', phrase: '二人算盤リレー' }
      }
    },
    ringi_format: {
      t1: {
        shushi:   { text: '「書式を統一せよ？ つまり上申書の“筆の太さと和紙の折り方”に厳格な礼法を定めよ、ということだな！」', phrase: '和紙の折り方礼法' },
        kokugaku: { text: '「様式統一だと？ 公文書から漢文を追い出し“万葉仮名・和文”に揃えよとの思し召しか！」', phrase: '万葉仮名への統一' },
        rangaku:  { text: '「西洋の公文書様式か……よし、すべての稟議を“左横書き＆蘭語ローマ字の通し番号”に改めさせよう！」', phrase: '蘭語ローマ字通し番号' },
        eifutsu:  { text: '「ナポレオン法典式の中央集権フォーマットか！ 現場の自由記述を一切禁じ“定型文のみ”に統制せよ！」', phrase: '定型文の完全統制' },
        greed:    { text: '「統一書式を作るなら、指定の“公認和紙”を幕府御用達の紙問屋から買わせる仕組みにしよう！」', phrase: '公認和紙の独占販売' }
      },
      t2: {
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を徹底するため、書式に1ミリでもズレがあれば“即座に差し戻す検閲係”を置こう！」', phrase: '1ミリ検閲・即差し戻し' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』だと？ 異国の文字など論外！ 文字は大和の“イロハ順の通し番号”に改めよ！」', phrase: 'イロハ順の通し番号' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』か……よし、新書式の審査を通すたびに“冥加金（ハンコ代）”を徴収する規定を足そう！」', phrase: 'ハンコ代の徴収' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』ですね！ ならば“書式代書屋（有料）”を奉行所前に並ばせれば一儲けできますな！」', phrase: '有料代書屋システム' },
        coverup:  { text: '「{prevPost}殿の『{prevPhrase}』……責任を分散させるため、必ず“関係部署すべての相判（ハンコ12個）”を貰う決まりにしよう！」', phrase: '相判ハンコ12連打' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を現場へ降ろすには……“様式チェック用の別紙（添付3枚）”を付けるのが確実だな！」', phrase: '添付チェック表3枚増' }
      },
      t3: {
        kokugaku: { text: '「{prevPost}様の『{prevPhrase}』、大和の文字たる“イロハ順”に揃えました！ ……おや、全員一目で読めて整理が爆速になりましたぞ！」', phrase: 'イロハ順インデックス（実害なし！）' },
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』……要するに“中身よりハンコの角度と枚数が命”ですな！ 上司に向けて少し斜めに押しておきます！」', phrase: 'お辞儀ハンコ文化' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』承知！ 袖の下をくれた案件だけ“書式合格”にする運用で回します！」', phrase: '袖の下スピード審査' },
        shushi:   { text: '「{prevPost}様の『{prevPhrase}』に従い、まず“書式を提出するための事前伺書”を3部作らせます！」', phrase: '事前伺書3部地獄' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』のおかげで、本来の用件より“添え状とハンコ”の方が厚くなりました！」', phrase: 'ハンコ12連打地獄' }
      }
    },
    joint_stock: {
      t1: {
        shushi:   { text: '「株式会社……“株”を広く募る？ つまり御三家と譜代大名から“家格に応じて出資”させる講（互助会）だな！」', phrase: '譜代大名の出資講' },
        rangaku:  { text: '「なるほど、オランダ東インド会社（VOC）ですね！ 軍隊と外交権まで持つ“国策独占商社”を建てよう！」', phrase: '東インド会社型・独占商社' },
        eifutsu:  { text: '「19C英国の初期資本主義か！ 資本を集めて工場を建て、貧民を“強制労役場”で働かせる仕組みだな！」', phrase: '工場と強制労役場' },
        kokugaku: { text: '「西洋の資本結集？ 民が力を合わせて富を生むのは我が国古来の『産霊（むすひ）』の道なり！ 全国の豪農を束ねて“新田開発・相互扶助講”を興そう！」', phrase: '産霊・新田開発の相互扶助講' },
        greed:    { text: '「おお、“株”で民間資本を束ねよとの思し召しか！ ならば田沼流に“株仲間を全国公認・強化”して『運上金・冥加金』をガッツリ納めさせよう！（多少の袖の下は景気の潤滑油だ！）」', phrase: '田沼流・株仲間公認と運上金' }
      },
      t2: {
        merchant: { text: '「大老は“株”をお望みか……{prevPost}殿の『{prevPhrase}』もある。ならば大店だけに株札を売り“新規参入を完全禁止”しよう！」', phrase: '新規参入禁止の株札' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』、実に見事！ 株札の公認料と運上金で幕府の懐を潤しつつ、奉行所にも“景気の潤滑油”を少々いただきましょう！」', phrase: '運上金と潤滑油の株仲間' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 広く民から少額を集めるなら“全国・伊勢講（氏子ファンド）”を国営化し、全国の神社で初穂料を集めましょう！」', phrase: '全国・伊勢講ファンド' },
        rangaku:  { text: '「{prevPost}殿の『{prevPhrase}』を具体化し、幕府が8割の特権株を握る“官営貿易独占会社”といたしましょう！」', phrase: '官営独占貿易会社' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』か。町人が利潤を貪らぬよう、“儲けの半分は幕府へ上納”させる義理の掟を入れよう！」', phrase: '利潤半分上納の掟' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を承りました！ まずは株札の発行権を奉行所の認可制にいたします！」', phrase: '株札の認可利権' }
      },
      t3: {
        merchant_mid: { text: '「{prevPost}様の『{prevPhrase}』ですね！ ならば大阪両替商の仲間内で“筆頭株と航路の専売権”を押さえさせていただきます！」', phrase: '豪商独占の特許船団' },
        kokugaku: { text: '「{prevPost}様の『{prevPhrase}』で集まった資金ですが、まずは“社殿の修復と大祭礼の神酒代”に全部充てておきました！」', phrase: '祭礼と神酒に溶けた出資' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』……つまり“ショバ代を払わぬ新興商人を叩き潰せ”ということですな！ 腕が鳴ります！」', phrase: '新興商人の締め出し' },
        merchant: { text: '「{prevPost}様の『{prevPhrase}』、大歓迎です！ 株仲間の値上げ協定で江戸の物価を吊り上げてみせます！」', phrase: '株仲間カルテル' },
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』ですが、誰も出資したがらないので“名簿だけ架空の名前で埋めて”報告しておきます！」', phrase: '架空名簿の株式会社' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』を現場で回した結果……ただの“御用金取り立て”になりました！」', phrase: '御用金取り立て' }
      }
    },
    currency_reform: {
      t1: {
        shushi:   { text: '「貨幣改鋳で近代通貨？ いや、祖法たる“慶長小判の品位”に戻すことこそ王道！ 余計な紙幣など許さん！」', phrase: '古式小判への回帰' },
        greed:    { text: '「おお、貨幣改鋳のお許しが出たぞ！ 金の含有量を薄めて“出目（改鋳益）”で財政を潤せという思し召しだ！」', phrase: '出目狙いの薄め改鋳' },
        rangaku:  { text: '「洋銀（メキシコドル）と金銀比価を合わせる改革か……まずは“開港場限定の洋銀引換券”を出そう！」', phrase: '開港場限定の引換券' },
        eifutsu:  { text: '「英国流の厳格な金本位制を一晩で断行しよう！ 銀遣いの大阪商人が潰れても知ったことか！」', phrase: '強行・一晩金本位制' },
        kokugaku: { text: '「異国の金銀比価に合わせるなど屈辱！ “皇朝十二銭”の古式に則った新貨を鋳造せよ！」', phrase: '皇朝十二銭の復活' }
      },
      t2: {
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』……表向きは拝承しつつ、裏で銅を混ぜて“見た目だけ立派な小判”を倍量鋳造すればバレまい！」', phrase: '銅混ぜ小判の倍量鋳造' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』ですね！ 両替商と組んで“交換手数料を2割”いただく仕組みに整えました！」', phrase: '両替手数料2割徴収' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』を承り、奈良時代の“和同開珎にならった大銅貨”を大量鋳造いたします！」', phrase: '和同開珎風の大銅貨' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を守るため、町人が金貨を異人へ渡すのを禁じ“物価統制令”を併せて出そう！」', phrase: '物価統制と取引禁止' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を実務へ落とし込み、旧貨と新貨を混ぜて流通させる折衷案にしました！」', phrase: '新旧貨幣のごちゃ混ぜ流通' }
      },
      t3: {
        kokugaku: { text: '「{prevPost}様の『{prevPhrase}』を市中へ配りましたが、“重すぎて財布が破れる”と両替屋が逃げ出しました！」', phrase: '重すぎる古代銅貨' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』……へへっ、金座の釜で“さらに金を1割抜いて”懐へ入れときますぜ！」', phrase: '金座の1割中抜き悪貨' },
        merchant: { text: '「{prevPost}様の『{prevPhrase}』のおかげで良貨は全部タンスに隠されました！ 市中は“ペラペラの悪貨”だらけです！」', phrase: '悪貨乱造インフレ' },
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』で物価が暴騰しておりますが、報告帳には“米価安定”と書いておきました！」', phrase: 'インフレ隠蔽報告' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、両替屋の前が大行列でパニックになっております！」', phrase: '両替パニック' }
      }
    },
    modern_army: {
      t1: {
        shushi:   { text: '「洋式軍制？ 横一列に整然と並ぶ“戦列歩兵”は礼節に適うゆえ認める！ だが地面に這いつくばる“散兵（伏射）”など卑怯千万ゆえ厳禁とする！」', phrase: '戦列OK・散兵厳禁' },
        fudai:    { text: '「大名から軍権を奪えば謀反が起きる！ “諸藩の領軍を残したまま名前だけ統一”する連邦軍にしよう！」', phrase: '諸藩領軍の連邦編成' },
        kokugaku: { text: '「国軍だと？ ならば幕府の兵ではなく“錦の御旗を奉じる天皇親衛隊”として名目を立てよ！」', phrase: '錦の御旗・親衛隊' },
        eifutsu:  { text: '「ナポレオンの大陸軍（グランダルメ）ですね！ 防衛などと言わず“全土総力戦・大陸遠征”を想定した軍制にしよう！」', phrase: '大陸遠征・総力戦軍制' },
        rangaku:  { text: '「オランダ式歩兵操典か……よし、まずは号令をすべて“オランダ語（マルス！ ハルト！）”に統一させよう！」', phrase: 'オランダ語号令の徹底' }
      },
      t2: {
        hatamoto: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ ならば“旗本・武士は士官、徴兵した農民・足軽は兵卒”と厳格に分け、身分制度を温存しましょう！」', phrase: '武士士官・農民兵卒の身分軍' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』に従い、陣羽織の上から“洋式ズボン”を履かせる和洋折衷の礼装を定めた！」', phrase: '陣羽織＋洋ズボン礼装' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』の装備調達か……欧州の“型落ち不良銃”を新品価格で仕入れれば差額が美味いな！」', phrase: '型落ち不良銃の利権調達' },
        eifutsu:  { text: '「{prevPost}殿の『{prevPhrase}』を徹底するため、旗本の家禄を没収して“徴兵令”を即日布告しよう！」', phrase: '旗本家禄没収＆徴兵' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ まずは見栄えの良い“洋式鼓笛隊パレード”から整備します！」', phrase: '鼓笛隊パレード優先' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』ですが、実弾は危ないので“空砲と行進の練習”だけで満点評価を出しておきました！」', phrase: '空砲パレード隊' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の火薬予算、半分を“祝勝会の酒代”に回しておきました！」', phrase: '火薬代の中抜き' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、オランダ語号令が誰も聞き取れず“全員逆方向に突撃”しております！」', phrase: '号令混乱パレード隊' }
      }
    },
    telegraph_clock: {
      t1: {
        fudai:    { text: '「通信の高速化？ ならば各藩お抱えの健脚足軽を競わせ、東海道の難所・箱根を襷リレーで駆け上がる“諸大名対抗・箱根駅伝”を毎年正月に開催しよう！」', phrase: '諸大名対抗・箱根駅伝' },
        shushi:   { text: '「西洋時計の定時法？ 昼夜の長さが季節で変わらぬなど天の理に反する！ “お城の観賞用からくり時計”に留めよ！」', phrase: '観賞用からくり時計' },
        kokugaku: { text: '「西洋時計の定時法だと！？ 暦と時を定めるのは朝廷（陰陽寮）の特権なり！ 勅許もなく太陰太陽暦を弄るなど朝敵の所業、不定時法を死守せよ！」', phrase: '朝廷頒暦権の死守（太陰太陽暦）' },
        rangaku:  { text: '「モールス電信か……まずは江戸城の奥と表を結ぶ“お殿様呼び出しベル”として試用しよう！」', phrase: '城内呼び出しベル' },
        eifutsu:  { text: '「全国電信網！ 素晴らしい、全土の言論を監視する“秘密警察・検閲ネットワーク”として敷設しよう！」', phrase: '全土検閲ネットワーク' },
        greed:    { text: '「電信柱を全国に立てる大普請だ！ 懇意の材木商と銅問屋に“随意契約”で丸投げしよう！」', phrase: '電信柱の随意契約利権' }
      },
      t2: {
        rangaku:  { text: '「{prevPost}殿の『{prevPhrase}』で朝廷を刺激しては拙い……太陰太陽暦のまま季節ごとに目盛りが動く“超精密・和時計（万年自鳴鐘）”で折衷しましょう！」', phrase: '不定時法対応の超精密和時計' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 高い銅線より、大阪・堂島米市場の“旗振り通信”と五街道の“駅伝・継飛脚”を幕府直営で増強した方が速くて安いですぞ！」', phrase: '堂島式・旗振り＆五街道駅伝網' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』を承知！ 銅線の太さを半分にして“浮いた銅を転売”しておきました！」', phrase: '銅線半減・中抜き工事' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』か。電報といえども格式が大事、“受取時に奉行のハンコ”が要る規則にしよう！」', phrase: '電報受取のハンコ規則' },
        coverup:  { text: '「{prevPost}殿の『{prevPhrase}』ですが、故障が怖いので“電報の写しを飛脚にも同時に運ばせる”二重運用にしましょう！」', phrase: '電報＋飛脚の二重運用' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を現場へ指示しました！ ただし夜間は火の元が危ないので“通信停止”とします！」', phrase: '夜間通信停止ルール' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』ですが、結局“電報を和紙に清書して飛脚が走る”のが一番確実でした！」', phrase: '飛脚が運ぶ電報' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の電信線、夜のうちに屑鉄屋へ少し流れてしまいましたが“異常なし”と報告しておきます！」', phrase: '銅線盗難の隠蔽' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』を実装した結果、時計の鐘が鳴るたびに“お辞儀する儀式”が増えました！」', phrase: '観賞用大時計' }
      }
    },
    patent_law: {
      t1: {
        shushi:   { text: '「優れた技術発明を保護せよ？ なるほど、腕利きの職人を幕府の“お抱え職人”として召し抱え、扶持米を与えて他所へ漏れぬよう囲い込めとの思し召しだな！」', phrase: 'お抱え職人の召し抱え' },
        kokugaku: { text: '「万国公法など夷狄の理屈！ 朝廷の“大宝律令こそ万国に冠たる法”と列強へ通告せよ！」', phrase: '大宝律令の国際布告' },
        eifutsu:  { text: '「国際法・諸国協調＝ウィーン体制ですね！ 列強と“東アジア勢力圏の秘密分割協定”を結びましょう！」', phrase: '勢力圏の秘密分割' },
        rangaku:  { text: '「なるほど、オランダの専売特許状か！ 外国商人に“関税と引き換えに独占権”を与える条約にしよう！」', phrase: '外商への専売権付与' },
        greed:    { text: '「“特許料”という良い響きだ！ 町人の商売すべてに“お墨付きライセンス料”を課す新税にしよう！」', phrase: 'お墨付きライセンス課税' }
      },
      t2: {
        rangaku:  { text: '「{prevPost}殿の『{prevPhrase}』だけでは職人が怠けるゆえ、御城将棋にならって毎年“御城からくり合戦（公式戦）”を開き、技術競争を促しましょう！」', phrase: '御城からくり合戦（公式戦）' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 古来より我が国には“秘伝・一子相伝・暖簾分け”という立派な知財の道がございます！」', phrase: '一子相伝・暖簾分け保護令' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を承知！ 豪商が金を積めば“他人の発明でも横取り登録できる”抜け道を用意しました！」', phrase: '発明横取り登録制度' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 他藩や異国へ漏れぬよう、技術公開を禁じて“幕府秘伝・門外不出”の掟を定めましょう！」', phrase: '幕府秘伝・門外不出の掟' },
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』の審査料を1件50両に設定すれば、奉行所の懐がホクホクですな！」', phrase: '高額審査料ビジネス' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を条文化しましたが、国際法の部分は難しいので“従来の御触書”を流用しました！」', phrase: '御触書流用の特許令' }
      },
      t3: {
        merchant: { text: '「{prevPost}様の『{prevPhrase}』、大歓迎です！ 両国広小路で“大江戸からくり対決（江戸版ロボコン・賭博あり）”を興行したら、賞金目当てに天才職人が殺到しておりますぜ！」', phrase: '大江戸からくり対決（賭博ロボコン）' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』を興行化して“賭博つきの江戸版ロボコン”を開帳しました！ 寺銭で儲かるうえに謎の新技術が次々生まれております！」', phrase: '賭博ロボコンで謎の技術革新' },
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』ですが、扶持米（終身固定給）が保証された途端に職人衆が安心してしまい、新しい発明を一切しなくなりました！」', phrase: '固定給で発明停止' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、ただの“珍品献上・お墨付き制度”になりました！」', phrase: '珍品献上制度' }
      }
    },
    ezo_survey: {
      t1: {
        kokugaku: { text: '「蝦夷地測量？ 待て、そもそも蝦夷は朝廷の『ひのもと』の範囲に含まれるのか？ まず“神学論争”から始めよ！」', phrase: 'ひのもと定義論争' },
        shushi:   { text: '「測量など悠長な！ ロシア船を見かけ次第“問答無用で打ち払え”と松前藩へ厳命せよ！」', phrase: '対露・無二念打払令' },
        eifutsu:  { text: '「欧米流の植民地経営ですね！ 蝦夷に総督府を置き“本国から直接搾取する植民地”として開発しよう！」', phrase: '蝦夷植民地総督府' },
        greed:    { text: '「蝦夷地開発か！ ならば昆布と鮭の“独占交易権”を場所請負商人へ高値で売り渡そう！」', phrase: '昆布・鮭の独占請負' },
        rangaku:  { text: '「伊能忠敬流の実測地図か……よし、まずは箱館の港周辺だけ“簡易見取り図”を作らせよう！」', phrase: '箱館周辺の簡易見取り図' }
      },
      t2: {
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』を承り、京の公家衆と“古事記における北方の解釈”を半年かけて往復書簡中です！」', phrase: '古事記解釈の往復書簡' },
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』ですね！ 測量隊の予算を削り、“海産物の買付け船”だけ増やしておきました！」', phrase: '海産物買付け優先' },
        coverup:  { text: '「{prevPost}殿の『{prevPhrase}』ですが、北の海は寒いので“松前藩の古い絵地図を書き写して”完了報告にしましょう！」', phrase: '古地図の書き写し報告' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 冬の前に箱館の番所だけ少し見回っておきます！」', phrase: '箱館番所の形だけ巡回' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』で議論ばかり進み、気づけばロシア船が樺太に小屋を建てておりましたが“異常なし”と報告します！」', phrase: 'ロシア南下の見過ごし' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の測量費、現地の番屋で“鮭鍋の宴会費”に消えてしまいました！」', phrase: '測量費の宴会消滅' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、神学論争だけで1年が溶けました！」', phrase: '神学論争で決裁停止' }
      }
    },
    lift_ship_ban: {
      t1: {
        fudai:    { text: '「大船建造の禁を解く？ 外様大名に軍艦を持たせれば謀反の元だ！ “帆柱は1本まで・外洋禁止”の骨抜き緩和にせよ！」', phrase: '帆柱1本・外洋禁止' },
        kokugaku: { text: '「異国の黒船など真似るな！ 遣唐使船や神功皇后の古式に則った“超巨大な和船（千石船の特大版）”を建造せよ！」', phrase: '古式・超巨大和船' },
        shushi:   { text: '「家光公の祖法を破るなど言語道断！ ただし“将軍の御座船の飾り付け”だけ豪華にすることを許そう！」', phrase: '御座船の豪華装飾' },
        eifutsu:  { text: '「海軍力増強＝海外植民地獲得ですね！ 防衛船ではなく“南洋遠征用の巨大戦列艦”をいきなり設計しよう！」', phrase: '南洋遠征・巨大戦列艦' },
        greed:    { text: '「大型造船の解禁だ！ これ、民間や諸藩に造船免許を売れば無茶苦茶儲かるぞ！ 1隻限定のつもりを“免許制で量産販売”に広げよう！」', phrase: '造船免許の民間量産販売' },
        rangaku:  { text: '「オランダの設計図を真似て“幕府限定の洋式帆船”を1隻作ろう！」', phrase: '幕府限定の試作帆船' }
      },
      t2: {
        greed:    { text: '「{prevPost}殿の『{prevPhrase}』、これ無茶苦茶儲かりますぞ！ 幕府1隻だけのつもりを“民間から出資を募って市中・諸藩へ横流し販売”しましょう！（懐あったか＆薩長へ流出！）」', phrase: '合いの子船の民間・薩長流出' },
        rangaku:  { text: '「{prevPost}殿の『{prevPhrase}』ですが、西洋船の“竜骨（キール）”は絵図を見ても分かりませぬ！ 和船の平底船体に帆だけ西洋風の“合いの子船”で仕立てましょう！」', phrase: '和船船体＋西洋帆の合いの子船' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』に従い、船首に“徳川葵の巨大な金箔彫刻”を載せたため前が重くなりました！」', phrase: '金箔彫刻で前傾の船' },
        coverup:  { text: '「{prevPost}殿の『{prevPhrase}』ですが、海に出すと沈みそうなので“品川沖に浮かべて見せるだけ”にします！」', phrase: '品川沖の張りぼて艦隊' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を造船所へ伝えましたが、竜骨構造が作れず“和船船体＋西洋帆の合いの子船”になりました！」', phrase: '和船船体＋西洋帆の合いの子船' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』に無理やり大砲を積んで撃ったところ、竜骨がないため“反動で船底が抜けて沈没”しました！（試運転良好と報告）」', phrase: '竜骨なしで沈没した合いの子船' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の設計図ごと薩摩・長州の商人へ高値で売り払っておきました！ 懐はホクホクですぜ！」', phrase: '薩長への設計図・船体流出' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、外洋へ出られない張りぼて船団が完成しました！」', phrase: '張りぼて船団の完成' }
      }
    },
    treaty_revision: {
      t1: {
        shushi:   { text: '「不平等条約の撤廃は大賛成だ！ だが異人の法典など不要、我が国には名奉行の“公事方御定書（お白洲と自白重視）”がある！ 異人もお白洲で裁けばよかろう！」', phrase: '公事方御定書・お白洲の堅持' },
        kokugaku: { text: '「不平等条約は断固撤廃すべし！ ならば異人の法を真似る必要なし、“大宝律令と神祇官”を復活させて神国の格式を列強へ示せ！」', phrase: '大宝律令復活による条約交渉' },
        eifutsu:  { text: '「条約改正のため文明国と認めさせるには、法典だけでなく“欧米式の洋館舞踏会と服装洋装化”まで一晩で丸パクリして見せつけましょう！」', phrase: '見た目丸パクリ・鹿鳴館外交' },
        greed:    { text: '「条約改正の外交交渉か！ ならば列強公使を接待する“超豪華な洋館パーティー”の建設と輸入利権を懇意の商社へ回そう！」', phrase: '超豪華・洋館接待利権' },
        rangaku:  { text: '「法典の全面改定は時間がかかりすぎる……まずは治外法権は妥協し、“外国人判事を入れる混合裁判所”と関税の一部見直しで手を打ちましょう！」', phrase: '外国人判事の混合裁判所案' }
      },
      t2: {
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ フランス製シャンパンとドレスの輸入利権で“外交接待費を3倍”に膨らませました！」', phrase: '接待費3倍の舞踏会' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を守るため、条約交渉の席でも“お白洲の拷問制度と格式の序列”は一歩も譲らぬよう指示しました！」', phrase: '拷問制度温存の硬直交渉' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』の意気を汲み、条約文の冒頭で“皇国の万世一系と夷狄への訓戒”を3ページ付け加えました！」', phrase: '夷狄訓戒の前文追加' },
        rangaku:  { text: '「{prevPost}殿の『{prevPhrase}』を英訳しましたが、外国人判事の任用案が漏れて国内の攘夷派が大炎上しております！」', phrase: '混合裁判所案の漏洩炎上' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を英訳させましたが、肝心の治外法権撤廃の条項が抜けてしまいました！」', phrase: '肝心の条項抜け英訳' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』を列強公使へ渡したところ“中世の法廷か！”と一蹴されましたが、報告書には“和やかに歓談”と記しておきました！」', phrase: '和やかに歓談（交渉決裂）' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の舞踏会は大盛況でした！ 条約改正の話は誰も切り出しませんでしたが！」', phrase: '舞踏会だけの外交敗北' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、列強に法制度の不備を突かれて交渉決裂しました！」', phrase: '法典不備で交渉決裂' }
      }
    },
    railroad: {
      t1: {
        shushi:   { text: '「蒸気鉄道？ 宿場町と駕籠かきが潰れては一大事！ 機関車は箱根の関所で毎回降車して手形改めを受けよ！」', phrase: '箱根関所の手形改め鉄道' },
        kokugaku: { text: '「異国の鉄の龍が御所の近くを走るなど不敬千万！ 伊勢と京都を避けて山奥を大迂回せよ！」', phrase: '聖地大迂回の山岳鉄道' },
        merchant: { text: '「蒸気鉄道ですな！ ならば沿線の土地を先に買い占め、運賃を駕籠の3倍で徴収いたしましょう！」', phrase: '沿線土地転がし高運賃鉄道' },
        default:  { text: '「東海道へ鉄路を敷く？ 参勤交代の行列と鉢合わせしたら大変ゆえ、昼間は運行禁止にしよう！」', phrase: '参勤交代優先の夜間限定鉄道' }
      },
      t2: {
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ レールと石炭の調達を懇意の問屋へ独占発注し、工費を2倍に盛っておきました！」', phrase: '工費2倍の談合鉄路' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を厳守し、一等車は譜代大名専用・町人は貨車へ押し込む身分客車制としました！」', phrase: '身分厳格・大名専用客車制' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』に加え、機関車の先頭にしめ縄と御札を掲げる神式運行規則を定めました！」', phrase: 'しめ縄付き神式蒸気機関車' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を現場へ通達しましたが、諸藩が『領内通過料』を要求して線路が寸断されました！」', phrase: '諸藩通過料で寸断された鉄路' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』は箱根の坂を登れず止まりましたが、報告書には『風雅な観光徐行運転』と記しておきました！」', phrase: '坂を登れぬ観光徐行鉄道' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』の用地買収で莫大な口利き料が入りました！ 線路はまだ3里しか敷けておりませんが！」', phrase: '3里で頓挫した利権鉄道' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、東海道が関所渋滞と駕籠かき一揆で大混乱しております！」', phrase: '関所渋滞と駕籠かき一揆' }
      }
    },
    modern_law: {
      t1: {
        fudai:    { text: '「身分差を緩めよと？ ならば全員を武士の格に引き上げ、百姓町人にも苗字と帯刀を義務付ければ文句はあるまい！」', phrase: '全国民・帯刀義務化令' },
        shushi:   { text: '「四民の別は天の秩序なり！ 近代法典と称しつつも、武士への無礼討ち権だけは条文の筆頭に残せ！」', phrase: '無礼討ち温存の身分法典' },
        kokugaku: { text: '「異人の法典など無用！ 大宝律令の戸籍法と冠位十二階をそのまま現代語訳して公布せよ！」', phrase: '大宝律令・現代語訳法典' },
        merchant: { text: '「法の下の平等ですな！ ならば罰則をすべて『金で解決できる公認示談金制度』へ改めましょう！」', phrase: '金次第の公認示談金法典' },
        default:  { text: '「吉宗公の『足高の制』を広げよと？ 家格と役職の折り合いがつかず、但し書きが三百条に膨れ上がりました！」', phrase: '但し書き三百条の折衷法典' }
      },
      t2: {
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 訴訟の印紙代と代言人免許を豪商ギルドの独占利権にしておきました！」', phrase: '豪商独占の訴訟利権法典' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を守るため、町人と武士の裁判所を別々にして格式の序列を死守しました！」', phrase: '身分別の二重法廷制度' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』の精神を重んじ、判決文はすべて万葉仮名の雅文で書く規則にしました！」', phrase: '万葉仮名・雅文判決ルール' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を諸藩へ通達しましたが、各藩が独自法を主張して全国統一が進みませぬ！」', phrase: '諸藩独自法で不統一な法典' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』は庶民にも列強にも意味不明でしたが、報告書には『法整備完了』と印を押しておきました！」', phrase: '名ばかりの法整備完了報告' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』のおかげで示談金の仲介手数料が大繁盛です！ 金持ちは誰も捕まりませぬが！」', phrase: '金持ち無罪の示談金法廷' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、江戸市中が帯刀した町人同士の喧嘩で大騒ぎになっております！」', phrase: '全国民帯刀の市中大混乱' }
      }
    },
    public_school: {
      t1: {
        shushi:   { text: '「国民皆学？ 結構！ ならば読み書き算盤の前にまず『四書五経の丸暗記と正座3時間』を義務教育にせよ！」', phrase: '四書五経・正座三時間義務教育' },
        kokugaku: { text: '「異国の理数より、まず全国の児童へ古事記と和歌の暗唱を徹底させる皇学塾へ改組せよ！」', phrase: '古事記暗唱・皇学義務塾' },
        merchant: { text: '「全国に学校を建てるのですな！ 教科書の出版権を御用達本屋へ独占させ、月謝で稼ぎましょう！」', phrase: '御用本屋独占の高月謝学制' },
        default:  { text: '「寺子屋を幕府直轄に？ まずは全国の師匠へ礼儀作法と門閥の資格試験を課すのが先決ですな！」', phrase: '資格試験だらけの寺子屋統制' }
      },
      t2: {
        merchant: { text: '「{prevPost}殿の『{prevPhrase}』を拝承！ 教科書と墨筆の指定販売網を張り、庶民の学費を5倍に引き上げました！」', phrase: '学費5倍の指定教材利権' },
        shushi:   { text: '「{prevPost}殿の『{prevPhrase}』を厳格化し、武士の子弟と町人の子弟は別の校舎で学ぶ身分制学区にしました！」', phrase: '身分別の分離学区制度' },
        kokugaku: { text: '「{prevPost}殿の『{prevPhrase}』に加え、毎朝校庭で京の都へ遥拝する儀式を1時間組み込みました！」', phrase: '毎朝1時間の遥拝儀式学校' },
        default:  { text: '「{prevPost}殿の『{prevPhrase}』を全国へ下ろしましたが、農繁期の子どもたちが通えず空室が目立ちます！」', phrase: '農繁期に通えぬ画一学校' }
      },
      t3: {
        coverup:  { text: '「{prevPost}様の『{prevPhrase}』で寺子屋が閑古鳥ですが、名簿上の就学率だけは『百パーセント』と報告しておきました！」', phrase: '名簿上100%の幽霊就学率' },
        greed:    { text: '「{prevPost}様の『{prevPhrase}』で豪商の息子だけが集まる高級サロンが完成しました！ 庶民は締め出しましたが！」', phrase: '豪商子弟専用の高級サロン' },
        default:  { text: '「{prevPost}様の『{prevPhrase}』の結果、正座で足が痺れた児童が続出して寺子屋の評判がガタ落ちです！」', phrase: '正座地獄で不評の義務教育' }
      }
    }
  };

  // 方針ごとのスッキリした原案短語・蘭学17〜19C限界（東インド会社/特許船団）・玉虫色細則
  const CLEAN_PHRASES = {
    ringi_format:    { clean: '近代稟議フォーマット', voc: 'オランダ商館式の公文書台帳', patentFleet: '先例書式を残した要点抜粋ルール', compromise: '「別紙の要点欄だけ統一する」という実務細則' },
    double_entry:    { clean: '複式簿記と実測財政', voc: 'オランダ東インド会社式の貿易出納帳', patentFleet: '蔵米検分に金銭控えを併記する二本立て帳簿', compromise: '「検分控えを金銭換算でも残す」という但し書き' },
    joint_stock:     { clean: '近代株式会社の原案', voc: 'オランダ東インド会社（VOC）型の武装特許商社', patentFleet: '親藩・譜代大名と御用達商人の特許船団（北前船式）', compromise: '「親藩・譜代と御用達商人が共同出資する特許船団」という折衷' },
    currency_reform: { clean: '近代通貨への改鋳原案', voc: '洋銀（メキシコドル）連動の開港場通貨', patentFleet: '慶長小判の名を残した幕府保証の改鋳小判', compromise: '「古式小判の名を残しつつ実質は新貨比価で流通させる」運用' },
    modern_army:     { clean: '洋式常備軍の原案', voc: 'オランダ式歩兵操典の幕府直轄洋式隊', patentFleet: '譜代諸藩の兵を洋式調練する連合防備軍', compromise: '「弾薬と指揮通信だけは幕府統一規格にする」という実務細則' },
    telegraph_clock: { clean: '電信網と西洋定時法', voc: 'オランダ献上機による江戸―横浜間の限定電信', patentFleet: '城内時計と早馬中継を組み合わせた定時連絡網', compromise: '「城内時計の時刻合わせ名目で全国電信を通す」という建前' },
    patent_law:      { clean: '近代特許法・国際法', voc: 'オランダ流の専売特許状（モノポリー免許）', patentFleet: '幕府お墨付きの職人専売免許制度', compromise: '「献上品の控えを発明者の専売証明として扱う」という運用' },
    ezo_survey:      { clean: '蝦夷地測量と北方防衛', voc: '蘭学測量隊による箱館・沿岸の実測海図', patentFleet: '松前藩の顔を立てた蝦夷地共同警備体制', compromise: '「定義論争と並行して現場の地図作成だけ先行させる」という段取り' },
    lift_ship_ban:   { clean: '大船建造解禁の原案', voc: '和船船体＋西洋帆の合いの子船（竜骨なし）', patentFleet: '親藩・幕府限定の大型御用廻船（合いの子船）', compromise: '「海運御用船の名目で事実上の大型帆船を建造する」という細則' },
    railroad:        { clean: '東海道蒸気鉄道の原案', voc: 'オランダ技師設計の江戸―横浜間・試験短距離鉄道', patentFleet: '宿場町の組合と共同出資する東海道折衷鉄路', compromise: '「宿場町の茶屋を駅舎へ併設する」という共存細則' },
    modern_law:      { clean: '大足高法典・近代司法の原案', voc: 'オランダ法典を翻訳した開港場限定の特例法', patentFleet: '吉宗公の足高の制を拡張した階級往来・折衷法典', compromise: '「武家の格式を残しつつ実務法廷は平等に裁く」という運用' },
    public_school:   { clean: '全国公教育・寺子屋近代化の原案', voc: '長崎・江戸限定の蘭学伝習所拡張案', patentFleet: '既存寺子屋へ算術・理数を併設する緩やかな学制', compromise: '「農繁期は休校可とし既存の寺子屋師匠をそのまま任用する」細則' },
    treaty_revision: { clean: '不平等条約改正の原案', voc: 'オランダ領事と協議した関税部分改定案', patentFleet: '幕府の格式を保ちつつ関税のみ見直す折衷条約', compromise: '「格式を重んじつつ条文の実務部分は国際法へ書き換える」という折衷' }
  };

  // 担当者プロファイルと階層・時代OS上限から「伝言ゲーム曲解テキスト＋次へ渡すフレーズ＋軌道修正効果」を解決
  function resolveRelayStep(policy, node, off, stepIndex, prevPost, prevPhrase, prevWasClean, delta, eraCapped) {
    const cp = CLEAN_PHRASES[policy.id] || { clean: policy.name, voc: policy.halfName, patentFleet: policy.halfName, compromise: '実務細則による軌道修正' };
    const h = off.hidden;

    // 0. 奇跡の和風ローカライズ（化学反応シナジー！ ※実務有能 skill>=8 かつ強欲でない greed<=5 の厳選人材＆65%確率で発動！）
    const canMiracle = h.skill >= 8 && h.greed <= 5 && Math.random() < 0.65;
    const isKokuOrR2 = off.school === 'kokugaku' || off.school === 'ritsuryo2';
    // ★律令v2.0（高能力 skill>=8 かつ私心極小 greed<=3 の賢人限定）による現代化ウルトラC！
    if (off.school === 'ritsuryo2' && h.skill >= 8 && h.greed <= 3) {
      if (policy.id === 'ringi_format' || policy.id === 'double_entry' || policy.id === 'joint_stock') {
        return {
          text: `「西洋の真似ではない！ 聖徳太子の古法『冠位十二階』へ復古し、家格（最低限の名誉）と役職（一代限りの実力・職務給）を分離するのだ！ 一門を養い贅沢したければ高い役職で働け！ ……おや、名門ほど激務を背負うようになり、江戸の庶民から『お偉い方々は大変だなあ』と同情されて支持が爆上がりしましたぞ！」`,
          phrase: '冠位十二階v2.0（家格と職務給の分離！）',
          isClean: true, distortAdjust: -(delta + 16), backlashDelta: -4,
          fixLabel: '⛩ 冠位十二階ウルトラC！'
        };
      }
      if (policy.id === 'modern_army') {
        return {
          text: `「武士身分だけの戦は古い！ 律令本来の『防人（さきもり）』を復活させ、全国の民から精鋭を募る“防人蒸気軍団”へ再起動せよ！ 朝廷も譜代も古法ゆえ反対できませぬぞ！」`,
          phrase: '防人v2.0（古法復古・国民皆兵！）',
          isClean: true, distortAdjust: -(delta + 14), backlashDelta: -2,
          fixLabel: '⛩ 律令v2.0・防人復活！'
        };
      }
      if (policy.id === 'treaty_revision') {
        return {
          text: `「平安の外交迎賓館『鴻臚館（こうろかん）』をv2.0として再起動し、大宝律令の“天下の公法”と万国公法を完全接続しました！ 列強公使も千年の法統に敬意を表しておりますぞ！」`,
          phrase: '鴻臚館v2.0（千年法統の対等外交！）',
          isClean: true, distortAdjust: -(delta + 14), backlashDelta: -2,
          fixLabel: '⛩ 律令v2.0・鴻臚館再起動！'
        };
      }
    }
    if (canMiracle && policy.id === 'ringi_format' && isKokuOrR2 && prevPhrase && (prevPhrase.includes('蘭語') || prevPhrase.includes('イロハ'))) {
      return {
        text: `「${prevPost}殿の『${prevPhrase}』だと？ 異国の文字など読めん！ 大和の文字たる“イロハ順の通し番号”に改めよ！ ……おや、全員一目で読めて整理が爆速になりましたぞ！」`,
        phrase: 'イロハ順の通し番号（和風ローカライズ）',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '奇跡の和風ローカライズ！'
      };
    }
    if (canMiracle && policy.id === 'modern_army' && isKokuOrR2 && prevPhrase && prevPhrase.includes('オランダ語号令')) {
      return {
        text: `「${prevPost}殿の『${prevPhrase}』だと？ 異国の掛け声などけしからん！ “前へ進め！ 止まれ！”と大和言葉に直せ！ ……おお、兵士全員が一発で動けるようになったぞ！」`,
        phrase: '大和言葉の近代号令（和風ローカライズ）',
        isClean: true, distortAdjust: -(delta + 10), backlashDelta: 0,
        fixLabel: '奇跡の大和言葉号令！'
      };
    }
    if (policy.id === 'modern_army' && stepIndex >= 3 && h.coverup >= 6 && prevPhrase && prevPhrase.includes('オランダ語号令')) {
      return {
        text: `「${prevPost}様の『${prevPhrase}』は現場で覚えにくいので、古来の“陣太鼓と笛のリズム”に合図を置き換えておきました！（※意外と統制が取れてそこそこ機能！）」`,
        phrase: '陣太鼓リズムの洋式調練',
        isClean: false, distortAdjust: -6, backlashDelta: 0,
        fixLabel: '現場工夫・陣太鼓 -6'
      };
    }
    if (policy.id === 'patent_law' && stepIndex >= 3 && (off.origin === 'merchant' || h.greed >= 7) && prevPhrase && (prevPhrase.includes('召し抱え') || prevPhrase.includes('からくり合戦'))) {
      return {
        text: `「${prevPost}様の『${prevPhrase}』を両国広小路で興行化し、“大江戸からくり対決（江戸版ロボコン・賭博あり）”を開帳しました！ 賞金目当てに全国から天才職人が殺到しておりますぜ！」`,
        phrase: '大江戸ロボコン（賭博あり・技術爆伸び！）',
        isClean: false, distortAdjust: -8, backlashDelta: 0,
        fixLabel: '江戸版ロボコン革新 -8'
      };
    }
    if (policy.id === 'ezo_survey' && off.school === 'kokugaku' && h.autonomy >= 7) {
      return {
        text: `「江戸の大樹は『征夷大将軍』である以上、蝦夷の平定は大伴弟麻呂から続く律令本来の職務なり！ 悠長な測量など待たず、直ちに奥羽諸藩を動員して“北方大征討・蝦夷直轄軍”を送り込め！」`,
        phrase: '征夷大将軍の本職・蝦夷大征討',
        isClean: false, distortAdjust: -8, backlashDelta: 5,
        fixLabel: '征夷の本職発動 -8 (反発+5)'
      };
    }
    if (canMiracle && policy.id === 'currency_reform' && (off.school === 'shushi' || isKokuOrR2) && prevPhrase && (prevPhrase.includes('洋銀') || prevPhrase.includes('金本位') || prevPhrase.includes('引換券') || prevPhrase.includes('近代通貨'))) {
      return {
        text: `「${prevPost}殿の『${prevPhrase}』……つまり紙の手形で決済する仕組みか！ 異国の金ではなく我が国古来の米蔵で裏打ちする“幕府保証の米引換手形（全国おこめ券）”に改めよ！ ……おや、庶民が絶大な信用を寄せたうえ、おこめ券は海外へ流出しても日本の米しか買えず痛くも痒くもありませんぞ！」`,
        phrase: '全国おこめ券本位制（海外流出しても無傷！）',
        isClean: true, distortAdjust: -(delta + 14), backlashDelta: 0,
        fixLabel: '🍚 奇跡のおこめ券本位制！'
      };
    }
    if (canMiracle && policy.id === 'double_entry' && (off.origin === 'merchant' || off.school === 'shushi') && stepIndex >= 2 && prevPhrase && !prevWasClean) {
      return {
        text: `「${prevPost}殿の『${prevPhrase}』で揉めておるなら、三井越後屋や近江商人が二百年前から完成させていた“大福帳・棚卸し和式複式決算”をそのまま幕府標準に据えましょう！ ……おや、西洋簿記と一分の狂いもなく帳尻が合いましたぞ！」`,
        phrase: '越後屋流・和式複式簿記（奇跡の互換！）',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '📒 奇跡の越後屋式複式簿記！'
      };
    }
    if (canMiracle && policy.id === 'joint_stock' && (off.origin === 'merchant' || off.school === 'rangaku') && stepIndex >= 2 && prevPhrase && (prevPhrase.includes('株仲間') || prevPhrase.includes('出資講') || prevPhrase.includes('東インド'))) {
      return {
        text: `「${prevPost}殿の『${prevPhrase}』を江戸庶民の“無尽講（頼母子講）”と大坂堂島の“米先物取引”へ合体させました！ ……おお、町人から大名まで小口出資が殺到し、世界最先端の和式クラウドファンディング株式会社が爆誕しましたぞ！」`,
        phrase: '無尽講×堂島先物の和式株式会社',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '💴 奇跡の無尽講・和式株式会社！'
      };
    }
    if (canMiracle && policy.id === 'telegraph_clock' && (off.school === 'rangaku' || off.school === 'eigaku' || off.school === 'futsugaku' || off.origin === 'merchant' || isKokuOrR2)) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』を汲み、` : '江戸の不定時法と西洋定時法の溝を埋めるべく、';
      return {
        text: `「${lead}からくり儀右衛門（田中久重）流の“万年自鳴鐘（太陰太陽暦と24時間定時法を自動換算する超精密和時計）”と電信機を連動させました！ 朝廷も庶民も納得し江戸の時計が完全に同期しましたぞ！」`,
        phrase: '万年自鳴鐘×電信ハイブリッド同期',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '⏰ 奇跡の万年自鳴鐘ハイブリッド！'
      };
    }
    if (canMiracle && policy.id === 'lift_ship_ban' && (off.school === 'rangaku' || off.school === 'eigaku' || off.school === 'futsugaku' || off.origin === 'tozama' || off.origin === 'merchant')) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』の規制を逆手に取り、` : '既存の造船技術を最大限に活かし、';
      return {
        text: `「${lead}国内最強の千石船（弁才船）の船腹へ蒸気外輪をボルトオンした“和洋折衷・蒸気北前船”を建造しました！ ……おや、日本近海の浅瀬でも爆速で走れますぞ！」`,
        phrase: '和洋折衷・蒸気北前船団',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '🚢 奇跡の蒸気北前船！'
      };
    }
    if (canMiracle && policy.id === 'railroad' && (off.origin === 'merchant' || off.school === 'rangaku' || off.school === 'eigaku' || off.school === 'shushi')) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』で揉める宿場町を味方につけるべく、` : '東海道五十三次の宿場町と共存すべく、';
      return {
        text: `「${lead}宿場の旅籠と茶屋をそのまま“駅前旅館＆駅弁売店”へ転換させ、駕籠かき衆を駅員へ登用しました！ ……おお、反対していた宿場町が大賛成へひっくり返り、沿線景気が爆発しておりますぞ！」`,
        phrase: '東海道五十三次・宿場駅前開発',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '🚂 奇跡の東海道・宿場駅前開発！'
      };
    }
    if (canMiracle && policy.id === 'modern_law' && (off.school === 'shushi' || isKokuOrR2 || off.origin === 'fudai' || off.origin === 'hatamoto')) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』の角を丸めるべく、` : '身分秩序を壊さずに実力抜擢と法の平等を叶えるべく、';
      return {
        text: `「${lead}吉宗公の『足高の制』を全階級へ拡張し、在任・功績中は家格を超えて登用できる“大足高の制”と大岡裁きの判例集を条文化しました！ ……おお、欧米公使が『極東に独自の高水準コモンローあり！』と驚嘆しておりますぞ！」`,
        phrase: '拡張・足高の制×大岡裁き和風法典',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '⚖ 奇跡の拡張・足高の制×大岡裁き！'
      };
    }
    if (canMiracle && policy.id === 'public_school' && (off.school === 'shushi' || off.school === 'rangaku' || off.origin === 'merchant' || isKokuOrR2)) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』を現場へ馴染ませるべく、` : 'すでに世界最高水準の識字率を誇る江戸の寺子屋網を活かすべく、';
      return {
        text: `「${lead}全国の寺子屋と藩校へそのまま算術・理数・蘭学を接ぎ木した“寺子屋×蘭学塾ハイブリッド学制”を敷きました！ ……おや、わずか数年で庶民の理数水準が欧米列強を追い抜きつつありますぞ！」`,
        phrase: '寺子屋×蘭学塾ハイブリッド学制',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '🏫 奇跡の寺子屋ハイブリッド学制！'
      };
    }
    if (canMiracle && policy.id === 'treaty_revision' && (off.school === 'kokugaku' || off.school === 'ritsuryo2' || off.origin === 'kuge' || off.origin === 'fudai')) {
      const lead = prevPhrase ? `${prevPost}殿の『${prevPhrase}』を` : '我が国の近代法整備を';
      return {
        text: `「${lead}大宝律令以来の“天下の公法”の理念へ翻訳し直して列強公使へ突きつけました！ ……おお、『極東に千年続く成文法帝国あり』と英仏公使が感服し、対等条約へ傾きましたぞ！」`,
        phrase: '和魂洋才・大宝律令モダン憲章',
        isClean: true, distortAdjust: -(delta + 12), backlashDelta: 0,
        fixLabel: '📜 奇跡の律令モダン外交！'
      };
    }

    // 0-B. 開国後の19世紀欧米OS（洋学・英式 vs 洋学・仏式）による派生曲解！
    if ((off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'eifutsu') && delta > 6) {
      const isFrench = off.school === 'futsugaku' ? true : (off.school === 'eigaku' ? false : (h.autonomy >= 7 || off.origin === 'fudai' || off.origin === 'gosanke'));
      const EIFUTSU_STYLES = {
        ringi_format: {
          fr: { text: `「${prevPost || '大老'}殿、ナポレオン法典流の超中央集権『国家統制・全戸監視台帳』として再構築し、現場の裁量を全廃しました！」`, phrase: '仏国式・ナポレオン中央監視台帳' },
          uk: { text: `「${prevPost || '大老'}殿、英国ヴィクトリア朝流の『帝国官僚・試験等級シート』を導入し、書類すべてを英語とラテン語で書式化しました！」`, phrase: '英国式・帝国官僚ラテン語書式' }
        },
        double_entry: {
          fr: { text: `「${prevPost || '大老'}殿、フランス大蔵省式の『全国直接税・中央徴税局』へ改組し、諸藩の独自会計を強制吸収します！」`, phrase: '仏国式・中央強制徴税局' },
          uk: { text: `「${prevPost || '大老'}殿、シティ・オブ・ロンドン流の『国債市場＆投機金融ボード』を開設し、幕府財政を国際金融市場へ連動させました！」`, phrase: '英国式・ロンドン投機金融ボード' }
        },
        joint_stock: {
          fr: { text: `「${prevPost || '大老'}殿、ナポレオン三世流の『国家主導・国策巨大コンツェルン（官営独占）』として再設計しました！」`, phrase: '仏国式・国策官営コンツェルン' },
          uk: { text: `「${prevPost || '大老'}殿、19C英国マンチェスター流の『完全自由放任＆救貧院（ワークハウス）強制労働工場』として実装しました！」`, phrase: '英国式・自由放任＆救貧院工場' }
        },
        currency_reform: {
          fr: { text: `「${prevPost || '大老'}殿、フランス・ラテン通貨同盟に倣い『仏フラン連動・中央銀行専売紙幣』へ強制切替します！」`, phrase: '仏国式・フラン連動中央銀行券' },
          uk: { text: `「${prevPost || '大老'}殿、大英帝国流の『厳格な金本位制・ポンド連動』を強行し、国内の小判・銀貨を容赦なくデフレ整理します！」`, phrase: '英国式・厳格金本位デフレ令' }
        },
        modern_army: {
          fr: { text: `「${prevPost || '大老'}殿、フランス帝国陸軍流の『国民皆兵・中央直轄ナポレオン師団』を編成し、諸藩の武士身分を解体します！」`, phrase: '仏国式・ナポレオン中央直轄師団' },
          uk: { text: `「${prevPost || '大老'}殿、大英帝国流の『傭兵＋インド・セポイ型植民地警備隊』方式で、外様浪人を金で雇う海軍重視編成にしました！」`, phrase: '英国式・傭兵＆ロイヤル海軍重視' }
        },
        telegraph_clock: {
          fr: { text: `「${prevPost || '大老'}殿、フランス内務省流の『全国電信・秘密警察リアルタイム検閲網』として敷設しました！」`, phrase: '仏国式・電信秘密警察検閲網' },
          uk: { text: `「${prevPost || '大老'}殿、英国グリニッジ標準時と海底ケーブル網へ直結させ、江戸の時刻をロンドン市場の開場時間へ合わせました！」`, phrase: '英国式・ロンドン市場同期電信' }
        },
        patent_law: {
          fr: { text: `「${prevPost || '大老'}殿、フランス科学アカデミー流の『国家認定・官僚審査制の発明統制令』へ組み直しました！」`, phrase: '仏国式・官僚審査制の発明統制' },
          uk: { text: `「${prevPost || '大老'}殿、19C英国特許法流の『超高額出願料・大資本独占パテント』とし、貧乏職人を市場から締め出しました！」`, phrase: '英国式・大資本独占パテント' }
        },
        ezo_survey: {
          fr: { text: `「${prevPost || '大老'}殿、フランス植民地省流の『蝦夷総督府・同化開拓軍政』を敷き、北方へ巴里風の直線要塞都市を設計しました！」`, phrase: '仏国式・蝦夷総督府と直線要塞' },
          uk: { text: `「${prevPost || '大老'}殿、英国ハドソン湾会社流の『北方勅許開拓会社』へ蝦夷地の統治と毛皮貿易を丸ごと委託しました！」`, phrase: '英国式・蝦夷勅許開拓会社' }
        },
        lift_ship_ban: {
          fr: { text: `「${prevPost || '大老'}殿、フランス海軍大臣流の『横須賀官営ドック・鋼鉄装甲艦の国家独占建造』へ切り替えました！」`, phrase: '仏国式・官営装甲艦独占建造' },
          uk: { text: `「${prevPost || '大老'}殿、英国自由海運流に『民間武装商船・私掠船免許』を解禁し、太平洋の通商権を力ずくで奪いに行きます！」`, phrase: '英国式・民間武装商船＆私掠免許' }
        },
        railroad: {
          fr: { text: `「${prevPost || '大老'}殿、フランス帝国鉄道省流の『パリ一点集中型・中央直轄官営鉄路』として諸藩の分岐線を禁止しました！」`, phrase: '仏国式・中央直轄官営鉄路' },
          uk: { text: `「${prevPost || '大老'}殿、英国鉄道バブル流に『民間鉄道会社へ運賃権と沿線開発権を丸投げ』し、ロンドン資本を呼び込みました！」`, phrase: '英国式・民間鉄道バブル投資線' }
        },
        modern_law: {
          fr: { text: `「${prevPost || '大老'}殿、ナポレオン法典をそのまま日本語訳し、藩法も慣習法も一夜で全廃する中央集権法典を公布します！」`, phrase: '仏国式・ナポレオン法典直輸入' },
          uk: { text: `「${prevPost || '大老'}殿、英国コモンロー＆マグナカルタ流に『大名・豪商の財産権を絶対視する陪審制裁判所』を新設しました！」`, phrase: '英国式・財産権絶対の陪審法廷' }
        },
        public_school: {
          fr: { text: `「${prevPost || '大老'}殿、フランス文部省流に『全国すべての児童が同じ時刻に同じ教科書を開く中央統制学校』へ改組しました！」`, phrase: '仏国式・全国画一統制学校' },
          uk: { text: `「${prevPost || '大老'}殿、英国パブリックスクール流に『名門寄宿舎エリートの養成校』を整備し、庶民教育は慈善事業へ任せました！」`, phrase: '英国式・名門寄宿舎エリート校' }
        },
        treaty_revision: {
          fr: { text: `「${prevPost || '大老'}殿、フランス帝国と『対英牽制の秘密軍事同盟』を結び、外交を欧州パワーバランスへ直結させました！」`, phrase: '仏国式・対英牽制の秘密軍事同盟' },
          uk: { text: `「${prevPost || '大老'}殿、英国流の『極東自由貿易・無関税特区（香港モデル）』を逆提案し、関税を捨てて金融覇権を狙います！」`, phrase: '英国式・極東無関税特区（香港モデル）' }
        }
      };
      const stPack = EIFUTSU_STYLES[policy.id];
      if (stPack) {
        const chosen = isFrench ? stPack.fr : stPack.uk;
        return {
          text: chosen.text,
          phrase: chosen.phrase,
          isClean: false,
          distortAdjust: 0,
          backlashDelta: isFrench ? 3 : 0,
          fixLabel: isFrench ? '🇫🇷 19C仏国式バイアス' : '🇬🇧 19C英国式バイアス'
        };
      }
    }

    // 0-C. 開国後の大名朱子学アップデート「🇩🇪 独逸式（プロイセン流）」バイアス！
    if (off.school === 'doitsugaku' && delta > 6) {
      const DE_STYLES = {
        ringi_format:    { text: `「${prevPost || '大老'}殿、プロイセン官僚制に倣い『欽定官等序列・超然内閣フォーマット』を制定し、議会や町人の口出しを遮断しました！」`, phrase: '独逸式・超然官僚序列書式' },
        double_entry:    { text: `「${prevPost || '大老'}殿、ビスマルク流の『領邦分担金＆軍事優先・官僚予算』として再構築し、大名の面目と国庫を両立させます！」`, phrase: '独逸式・領邦分担プロイセン予算' },
        joint_stock:     { text: `「${prevPost || '大老'}殿、ドイツ帝国流の『大名ユンカー＆国家保護カルテル（財閥協調）』とし、無秩序な自由競争を抑え込みました！」`, phrase: '独逸式・国家保護カルテル' },
        currency_reform: { text: `「${prevPost || '大老'}殿、ドイツ関税同盟（ツォルフェライン）に倣い『諸藩関税統一＆帝国ライヒスマルク型金貨』へ再編します！」`, phrase: '独逸式・諸藩関税同盟通貨' },
        modern_army:     { text: `「${prevPost || '大老'}殿、プロイセン参謀本部流に『諸藩の領軍を温存しつつ参謀本部が統括する連邦帝国軍』へ仕立てました！」`, phrase: '独逸式・領邦連邦プロイセン軍' },
        telegraph_clock: { text: `「${prevPost || '大老'}殿、プロイセン陸軍鉄道・電信隊に倣い『動員令最優先の軍事定時電信網』として敷設します！」`, phrase: '独逸式・参謀本部軍事電信網' },
        patent_law:      { text: `「${prevPost || '大老'}殿、ドイツ工業規格流の『重化学・兵器技術優先の国家特許庁』として再設計しました！」`, phrase: '独逸式・重工業優先の国家特許' },
        ezo_survey:      { text: `「${prevPost || '大老'}殿、プロイセン東方植民に倣い『譜代・奥羽諸藩による北方武装屯田領』として再編します！」`, phrase: '独逸式・北方武装屯田領' },
        lift_ship_ban:   { text: `「${prevPost || '大老'}殿、キール軍港モデルに倣い『重装甲・大艦巨砲主義の帝国艦隊法』として議会へ押し通します！」`, phrase: '独逸式・大艦巨砲の艦隊法' },
        railroad:        { text: `「${prevPost || '大老'}殿、プロイセン参謀本部鉄道隊に倣い『有事の軍団輸送を最優先する戦略軍事幹線』として敷設します！」`, phrase: '独逸式・参謀本部戦略軍事鉄道' },
        modern_law:      { text: `「${prevPost || '大老'}殿、プロイセン一般ラント法に倣い『身分秩序を法文化しつつ官僚の公正を保つ欽定法典』へ仕立てました！」`, phrase: '独逸式・身分秩序温存の欽定法典' },
        public_school:   { text: `「${prevPost || '大老'}殿、プロイセン国民学校＆工業大学モデルに倣い『実科・工学・規律を徹底する富国強兵学制』を敷きます！」`, phrase: '独逸式・実科工学の規律学制' },
        treaty_revision: { text: `「${prevPost || '大老'}殿、ビスマルク流の『鉄血＆現実主義（レアルポリティーク）二国間条約』で列強の利害を分断します！」`, phrase: '独逸式・ビスマルク現実主義外交' }
      };
      const de = DE_STYLES[policy.id];
      if (de) {
        return { text: de.text, phrase: de.phrase, isClean: false, distortAdjust: 0, backlashDelta: -2, fixLabel: '🇩🇪 19C独逸プロイセン式' };
      }
    }

    // 1. 時代OSの「歴史的限界（鎖国・低技術期）」：学派ごとに「これこそ最適解だ！」と本気で信じる落とし所へ着地
    if (eraCapped) {
      const sameVoc = prevPhrase && prevPhrase === cp.voc;
      const samePatent = prevPhrase && prevPhrase === cp.patentFleet;
      if (off.school === 'rangaku') {
        if (h.autonomy >= 8) {
          const text = prevPhrase && !prevWasClean
            ? (sameVoc
              ? `「${prevPost}の『${prevPhrase}』、まさに我が意を得たり！ さらに蘭書の実務細則を詰めて押し通しますぞ！」`
              : `「${prevPost}の『${prevPhrase}』では時代遅れですな！ 世界最先端のオランダ流『${cp.voc}』こそが最適解ですぞ！」`)
            : `「なるほど、合点がいきました！ 世界最先端たるオランダの流儀に倣い、『${cp.voc}』として仕立てるのが一番ですな！」`;
          return { text, phrase: cp.voc, isClean: false, distortAdjust: prevPhrase && !prevWasClean && !sameVoc ? -8 : 0, backlashDelta: prevPhrase && !prevWasClean && !sameVoc ? 4 : 0, fixLabel: prevPhrase && !prevWasClean && !sameVoc ? '蘭学独断修正 -8 (反発+4)' : '17-19C蘭学OS限界' };
        } else {
          const text = prevPhrase && !prevWasClean
            ? (samePatent
              ? `「${prevPost}殿の『${prevPhrase}』に異存ございませぬ。このまま蘭書の控えを添えて進達いたします！」`
              : `「${prevPost}殿の『${prevPhrase}』の御意向を汲みつつ……蘭書の教え通り『${cp.patentFleet}』へ整えるのが最善ですな！」`)
            : `「大老のご意向、承知いたしました！ 西洋の最新事例に倣い、『${cp.patentFleet}』として整えるのが最善の策にございます！」`;
          return { text, phrase: cp.patentFleet, isClean: false, distortAdjust: prevPhrase && !prevWasClean && !samePatent ? -6 : 0, backlashDelta: 0, fixLabel: prevPhrase && !prevWasClean && !samePatent ? '蘭学玉虫色修正 -6' : '17-19C蘭学OS限界' };
        }
      } else if (isKokuOrR2) {
        // 国学派・公家（岩倉具視など）：オランダ流ではなく「和魂・古法折衷」で独自に解釈！
        const kokuPhrase = cp.patentFleet;
        const text = prevPhrase && !prevWasClean
          ? (prevPhrase === kokuPhrase
            ? `「${prevPost}殿の『${prevPhrase}』は悪くない。朝廷の古式と大義に反せぬよう、私が文言を整えておこう！」`
            : `「ふむ、${prevPost}殿の『${prevPhrase}』では異国かぶれが過ぎるな。皇国の体面と実利を両立する『${kokuPhrase}』へ仕立て直すのが筋というものよ！」`)
          : `「なるほど、大老の狙いは見えたぞ。異国の猿真似ではなく、古法と折り合いをつけた『${kokuPhrase}』として整えておこう！」`;
        return { text, phrase: kokuPhrase, isClean: false, distortAdjust: prevPhrase && !prevWasClean && prevPhrase !== kokuPhrase ? -6 : 0, backlashDelta: h.autonomy >= 8 ? 2 : 0, fixLabel: '⛩ 国学流・独自折衷' };
      } else {
        // 朱子学派・商人など：幕府の先例と実務の折衷
        const shushiPhrase = cp.patentFleet;
        const text = prevPhrase && !prevWasClean
          ? (prevPhrase === shushiPhrase
            ? `「${prevPost}殿の『${prevPhrase}』、先例にも叶っておりますな。実務の細則を添えて通しましょう！」`
            : `「${prevPost}殿の『${prevPhrase}』の趣旨を汲みつつ、祖法と現実の折り合いをつけた『${shushiPhrase}』へ整えるのが穏当にございます！」`)
          : `「大老のご意向は承知仕りました。まずは祖法を崩さぬ『${shushiPhrase}』として現場へ下ろすのが無難にございます！」`;
        return { text, phrase: shushiPhrase, isClean: false, distortAdjust: prevPhrase && !prevWasClean && prevPhrase !== shushiPhrase ? -5 : 0, backlashDelta: 0, fixLabel: '幕府流・現実折衷' };
      }
    }

    // 2. 歪みが極小（近代OS突破済み）の場合：
    if (delta <= 6) {
      if (!prevPhrase || prevWasClean) {
        const text = prevPhrase
          ? `「${prevPost}殿のお見立て通りですな！ 大老の意図（${cp.clean}）通り、滞りなく実務へ実装いたします。」`
          : `「極めて合理的な近代制度ですな！ 大老の意図（${cp.clean}）通りにそのまま実務へ落とし込みます。」`;
        return { text, phrase: cp.clean, isClean: true, distortAdjust: 0, backlashDelta: 0, fixLabel: '' };
      }
      // 直前が曲解していた場合：独断性（autonomy）で「独断突破型」vs「玉虫色・老獪軌道修正型」に分岐！
      if (h.autonomy >= 8) {
        const text = `「${prevPost}の『${prevPhrase}』は本旨からズレておりますな！ 構わず大老の真意（${cp.clean}）へ引き戻して実装します！」`;
        return { text, phrase: cp.clean, isClean: true, distortAdjust: -10, backlashDelta: 4, fixLabel: '独断修正 -10 (反発+4)' };
      } else {
        const text = `「${prevPost}殿の『${prevPhrase}』の御意向を尊重しつつ……${cp.compromise}を添えて、実質的に『${cp.clean}』へ寄せておきましょう。」`;
        return { text, phrase: `${cp.clean}（玉虫色細則）`, isClean: true, distortAdjust: -6, backlashDelta: 0, fixLabel: '玉虫色修正 -6' };
      }
    }

    const script = RELAY_SCRIPTS[policy.id];
    const tierKey = stepIndex <= 1 ? 't1' : (stepIndex === 2 ? 't2' : 't3');
    const pool = (script && script[tierKey]) ? script[tierKey] : {};

    // キャラ矛盾＆中ズレ/大曲解のトーン一致：末端で歪み中程度（<=14）の豪商・蘭学は「財閥・専売権独占」トーンへ！
    const candidates = [];
    if (tierKey === 't3' && off.origin === 'merchant' && delta <= 14 && pool.merchant_mid) candidates.push('merchant_mid');
    if (tierKey === 't3' && h.greed >= 7) candidates.push('greed');
    if (tierKey === 't3' && h.coverup >= 7) candidates.push('coverup');
    if (tierKey === 't2' && off.origin === 'hatamoto' && pool.hatamoto) candidates.push('hatamoto');
    if (tierKey === 't2' && (off.school === 'rangaku' || off.school === 'eifutsu')) candidates.push(off.school);
    if (off.origin === 'merchant') candidates.push('merchant', 'greed');
    if (h.greed >= 8) candidates.push('greed');
    if (h.coverup >= 8) candidates.push('coverup');
    if (off.origin === 'fudai' && tierKey === 't1') candidates.push('fudai');
    candidates.push(off.school, off.origin, 'shushi', 'default');

    let picked = null;
    for (const key of candidates) {
      if (pool[key]) { picked = pool[key]; break; }
    }
    if (!picked) {
      const fallbackText = policy.biasTexts[off.school] || policy.biasTexts[off.origin] || '「よく分からんが前例通りに書き直しておいた！」';
      return { text: fallbackText, phrase: '前例通りの書き直し', isClean: false, distortAdjust: 0, backlashDelta: 0, fixLabel: '' };
    }

    const renderedText = picked.text
      .replace(/\{prevPost\}/g, prevPost || '上役')
      .replace(/\{prevPhrase\}/g, prevPhrase || cp.clean);
    return { text: renderedText, phrase: picked.phrase, isClean: false, distortAdjust: 0, backlashDelta: 0, fixLabel: '' };
  }

  // ノード間の物理距離（江戸城内=1.0、関東=1.8、京都=3.2、長崎・出島=5.8！ 電信網実装で大幅短縮）
  const NODE_DISTANCES = {
    tairou: 1.0, roju_fin: 1.0, roju_dom: 1.0, roju_pol: 1.0, wakadoshi: 1.0,
    kanjo: 1.0, machi: 1.1, kita_machi: 1.1, ometsuke: 1.1, tenmon: 1.1, oniwaban: 1.1, kinza: 1.2,
    kaiseisho: 1.1, gaikoku: 1.1, gaikoku_kuge: 1.3, kobusho: 1.2, tokkyo: 1.1,
    daikan: 1.8, uraga: 2.0, hakodate: 4.4,
    shoshidai: 3.4, machikata: 3.4,
    nagasaki: 5.8, dejima: 6.2
  };

  // 最下層の庶民・現場発生源（全末端へ接続し、暇人ノードをゼロにする！）
  const GRASSROOTS_SOURCES = [
    { id: 'src_merch',  label: '🪙 豪商・両替', x: 0.08, targets: ['kinza'],                 color: '#f59e0b' },
    { id: 'src_town',   label: '🏘 江戸町人',   x: 0.20, targets: ['machi', 'kita_machi'],   color: '#ec4899' },
    { id: 'src_coast',  label: '⛵ 開港・異国', x: 0.35, targets: ['dejima', 'uraga', 'hakodate'], color: '#ef4444' },
    { id: 'src_farm',   label: '🌾 天領農村',   x: 0.49, targets: ['daikan'],                color: '#10b981' },
    { id: 'src_kyoto',  label: '🏯 朝廷・京',   x: 0.61, targets: ['machikata'],             color: '#8b5cf6' },
    { id: 'src_daimyo', label: '⚔ 諸藩・寺社', x: 0.74, targets: ['ometsuke'],              color: '#a855f7' },
    { id: 'src_rumor',  label: '👁 風説・蘭書', x: 0.89, targets: ['tenmon', 'oniwaban'],    color: '#0ea5e9' }
  ];

  // 異国船の漂着先バリエーション（越後だけでなく日本各地へランダム漂着！）
  const SHIP_DRIFT_PLACES = ['越後', '常陸', '伊豆下田', '対馬', '松前', '能登'];

  // 部署横断・たらい回し実務案件（物理距離ベースで移動し、通過ノードのキャパを食い、長崎奉行を出張不在にする！）
  const RELAY_INCIDENTS = [
    {
      id: 'echigo_ship', shortLabel: '異国漂着', docType: 'dip',
      title: '諸国海岸に異国船が漂着！',
      getRoute: (s) => {
        if (s.builtBypasses.gaikoku) return ['daikan', 'roju_dom', 'tairou', 'gaikoku'];
        if (s.builtBypasses.gaikoku_kuge) return ['daikan', 'roju_dom', 'tairou', 'gaikoku_kuge'];
        if (s.builtBypasses.hakodate) return ['daikan', 'roju_dom', 'hakodate'];
        return ['daikan', 'roju_dom', 'nagasaki'];
      },
      loadPerHop: 2,
      nagasakiAwayMonths: 2,
      chatterTag: '遠隔たらい回し',
      linesA: [
        '{place}沖に異国船が漂着しました！ 漁民が騒いでおります、どう対処しましょう！？',
        '{place}の海岸へ黒塗りの異国捕鯨船が薪水を求めて上陸しました！',
        '{place}の代官所より急報！ 言葉の通じぬ異人が浜に居座っております！'
      ],
      linesB_nagasaki: [
        '異国船は祖法により長崎奉行の管轄だ！ 長崎へ回せ！ → 長崎奉行「えっ、長崎から{place}に対応するんですか！？」（出張不在2ヶ月！）',
        '海防案件はすべて長崎で裁く決まりだ！ 長崎奉行を出張させよ！ → 長崎奉行「{place}まで片道何日かかると思ってるんですか！？」'
      ],
      linesB_bypass: [
        '外国奉行へ直通で回したぞ！ 長崎まで往復させずに{place}へ即応できる！',
        '専門の外交窓口が稼働しておるゆえ、長崎を煩わせずに{place}案件を処理できるな！'
      ]
    },
    {
      id: 'nagasaki_infiltrator', shortLabel: '外様潜入', docType: 'dip',
      title: '外様藩士が長崎・出島へ潜入！',
      getRoute: (s) => {
        if (s.builtBypasses.gaikoku) return ['dejima', 'nagasaki', 'roju_dom', 'tairou', 'gaikoku'];
        return ['dejima', 'nagasaki', 'roju_dom', 'tairou', 'roju_pol', 'ometsuke'];
      },
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '長崎潜入事件',
      linesA: [
        '薩摩・長州の外様藩士が町人に変装して長崎へ潜り込み、蘭商人と洋式銃の密談をしております！',
        '出島の通詞から密告！ 土佐と肥前の浪人が禁制の蘭書と蒸気船図面を買い漁っております！',
        '長崎の丸山遊廓にて、外様藩の密使が英国商人に接触しているのを確認しました！'
      ],
      linesB_nagasaki: [
        '大目付と諸藩老中へ急報せよ！ 長崎奉行所は直ちに潜入藩士を取り調べよ！',
        'また外様藩の密貿易か！ 大目付へ引き渡すため江戸へ護送手続きを取れ！'
      ],
      linesB_bypass: [
        '外国奉行と連携して出島の出入りを封鎖したぞ！'
      ]
    },
    {
      id: 'river_flood', shortLabel: '川氾濫', docType: 'pet',
      title: '河川氾濫・堤防修繕の緊急予算！',
      getRoute: () => ['daikan', 'roju_dom', 'tairou', 'roju_fin', 'kanjo', 'roju_fin', 'tairou', 'roju_dom', 'daikan'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '予算たらい回し',
      linesA: [
        '利根川が氾濫し田畑が水没！ 堤防修繕の緊急予算をお願いします！',
        '長雨で大井川の堤が決壊しました！ 宿場の往来が止まっております！',
        '関東天領の用水路が崩落！ 農民が普請金の払い下げを嘆願しております！'
      ],
      linesB_nagasaki: [
        '予算を使う案件だ！ 勝手掛老中と勘定奉行のハンコを取ってから出直せ！（部署横断の大迂回発生！）',
        '天領普請といえども金が動く以上、勘定奉行の査定を通さねば決裁できぬ！'
      ],
      linesB_bypass: [
        '勘定奉行へ予算稟議を回したぞ！'
      ]
    },
    {
      id: 'bad_harvest', shortLabel: '年貢減免', docType: 'pet',
      title: '関東農村が不作のため年貢減免を請願！',
      getRoute: () => ['daikan', 'roju_dom', 'tairou', 'roju_fin', 'kanjo'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '農村請願',
      linesA: [
        '冷害で不作につき、今年の年貢を下げてくだされと百姓が押し寄せております！',
        'イナゴの大発生で収穫が半減！ 村々の庄屋が連判状で検見（年貢減免）を求めております！',
        '日照り続きで畑作が全滅寸前です！ 種籾の貸し付けをお願いします！'
      ],
      linesB_nagasaki: [
        '年貢減免は勘定奉行の査定が必須だ！ 勝手掛老中経由で勘定奉行へ回せ！',
        '勝手に年貢を負けたら幕府財政が吹き飛ぶ！ 勘定方と突き合わせよ！'
      ],
      linesB_bypass: [
        '勘定奉行へ査定を回した。'
      ]
    },
    {
      id: 'edo_rice_pet', shortLabel: '町人陳情', docType: 'pet',
      title: '江戸町人より物価・暮らしの救済陳情！',
      getRoute: () => ['machi', 'roju_fin', 'kanjo', 'roju_fin', 'machi'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '町人陳情',
      linesA: [
        '江戸の米屋に町人が殺到しております！ 蔵米放出の許可を！',
        '両国橋の商人が物価高騰で店を畳み始めました！ 救済策をお願いします！',
        '長屋の店賃滞納が急増し、奉行所前に不穏な落首が貼られております！',
        '材木と油の相場が吊り上げられ、職人衆が打ちこわし寸前です！'
      ],
      linesB_nagasaki: [
        '蔵米の払い下げは勘定奉行の管轄だ！ 勝手掛老中を通して勘定奉行の判断を仰げ！',
        '町方の訴えとはいえ予算が絡む。勘定奉行の帳簿と照合してから回答せよ！',
        'まずは相場統制の是非を勘定奉行と協議中だ。軽率に動くな！'
      ],
      linesB_bypass: [
        '勘定奉行と蔵米放出の段取りを調整しておる。'
      ]
    },
    {
      id: 'ronin_rumor', shortLabel: '浪士密報', docType: 'tec',
      title: '御庭番が過激浪士の潜伏を察知！',
      getRoute: () => ['oniwaban', 'wakadoshi', 'tairou', 'roju_fin', 'machi'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '隠密密報',
      linesA: [
        '品川宿に水戸・長州の脱藩浪士が潜伏しております！ 急ぎ捕縛を！',
        '神田の道場に怪しい尊王派浪士が集結し、大老襲撃の噂を囁いております！',
        '深川の船宿で不審な刀剣と火薬の受け渡しを目撃しました！'
      ],
      linesB_nagasaki: [
        '捕縛は南町奉行の管轄だ！ 縦割り手順通り大老・勝手掛老中経由で南町へ回せ！',
        '御庭番に捕縛権はない！ 正式に町奉行所へ手配書を回送せよ！'
      ],
      linesB_bypass: [
        '南町奉行へ手配書を回した！'
      ]
    },
    {
      id: 'daimyo_dispute', shortLabel: '諸藩紛争', docType: 'pol',
      title: '諸藩の境界争い・参勤交代免除願が殺到！',
      getRoute: () => ['ometsuke', 'roju_pol', 'tairou', 'roju_fin', 'kanjo'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '諸藩監察',
      linesA: [
        '有力諸藩から参勤交代の猶予願と手伝普請の減免嘆願が山積みです！',
        '隣り合う譜代藩と外様藩が河川の境界を巡って一触即発です！',
        '複数の中小大名より「財政難につき江戸屋敷の維持費を拝借したい」と嘆願が来ております！'
      ],
      linesB_nagasaki: [
        '普請金や拝借金は勘定奉行の決裁が要る！ 勝手掛老中へ回して協議させよ！',
        '一藩だけ特例を認めれば他藩も黙っておらぬ！ 勘定方と前例を精査せよ！'
      ],
      linesB_bypass: [
        '勘定奉行へ査定を回した。'
      ]
    },
    {
      id: 'fudai_petition', shortLabel: '親藩軍役願', docType: 'pol',
      title: '会津藩・御三家より洋式銃配備・軍役手当の陳情が到着！',
      getRoute: () => ['ometsuke', 'roju_pol', 'tairou'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '親藩・譜代陳情',
      linesA: [
        '会津藩および御三家より「京都守護と江戸警備のため洋式銃配備と軍資金の御下賜を」と陳情が上がっております！',
        '佐幕の譜代・親藩衆より「幕府の盾となるべく軍制改革の許可と火薬払下げを願う」と上申が参りました！'
      ],
      linesB_nagasaki: [
        '譜代親藩の軍備強化は幕府の命綱だ。諸藩老中から大老殿へ速やかに決裁を仰げ！',
        '御三家・会津の面目に関わる案件だ。手抜かりなく上申せよ！'
      ],
      linesB_bypass: [
        '大老本部へ直接上申した。'
      ]
    },
    {
      id: 'neutral_petition', shortLabel: '大藩嘆願', docType: 'pol',
      title: '加賀・仙台・中小諸藩より拝借金・治水支援の嘆願！',
      getRoute: () => ['machikata', 'shoshidai', 'roju_pol', 'kanjo'],
      loadPerHop: 2,
      nagasakiAwayMonths: 0,
      chatterTag: '中立諸藩陳情',
      linesA: [
        '加賀百万石・仙台藩をはじめとする中立大藩より「領内治水と海防費の拝借金を認めてほしい」と嘆願が届いております！',
        '諸国の中小大名衆より「参勤交代と海防の二重負担が限界。公儀の御慈悲を」と陳情書が上がっております！'
      ],
      linesB_nagasaki: [
        '中立諸藩の離反は命取りになる。勘定奉行へ回して融通をつけられるか精査させよ！',
        '加賀・仙台の機嫌を損ねぬよう、老中と勘定方で丁重に裁定を下せ！'
      ],
      linesB_bypass: [
        '勘定奉行へ査定を回した。'
      ]
    }
  ];

  // === Step 2：統治体制（独裁 → 御三家合議 → 大名議会 → 安政の大獄パージ） ===
  const GOVERNANCE_NODES = {
    gosanke_council: {
      id: 'gosanke_council', name: '御三家合議所（尾張・紀伊・水戸）', short: '御三家合議', tier: 1,
      x: 0.50, y: 0.34, parent: 'tairou', line: 'pol',
      baseCap: 44, requiredOrigins: ['gosanke'], isBypass: false, isGovernanceNode: true,
      desc: '大老と本流老中の間に割り込む合議関所。資金と正統性をもたらすが、すべての本流稟議に御三家の守旧意向が割り込む！'
    },
    daimyo_diet: {
      id: 'daimyo_diet', name: '大名議会（公議政体・多数決）', short: '大名議会', tier: 1,
      x: 0.50, y: 0.34, parent: 'tairou', line: 'pol',
      baseCap: 48, requiredOrigins: ['gosanke', 'tozama', 'fudai'], isBypass: false, isGovernanceNode: true,
      desc: '挙国一致の国力ブーストと暗殺リスク激減をもたらすが、ほぼ全方針が「議会の根回し・多数決」を通過する巨大ボトルネックになる！'
    }
  };

  // === Step 2：大評定での幕閣重点方針（老中割り振り） ===
  const MANDATES = [
    { id: 'balanced', name: '⚖ 均衡維持（標準）', desc: '特定部署へ偏らせず標準運用する。' },
    { id: 'fiscal',   name: '💰 財政再建（勝手掛老中へ集中）', desc: '月次歳入+15%・勝手掛/勘定の容量+3（ただし庶民支持やや低下）' },
    { id: 'defense',  name: '⚓ 海防・外交優先（海防老中へ集中）', desc: '海外調査速度+35%・列強圧力抑止UP（ただし維持費+8両/月）' },
    { id: 'security', name: '🛡 江戸治安・民心（町奉行・代官へ集中）', desc: '江戸治安+1.4/月・庶民支持+1.0/月で暗殺を強力抑止（研究やや減速）' },
    { id: 'industry', name: '⚙ 殖産興業・開成所（若年寄・技術へ集中）', desc: '実質生産力UP＆開成所テスト+35%（ただし保守反発+0.6/月）' }
  ];

  // === Step 2：突発イベント（A案 / B案 / 🙈 担当部署へ丸投げ放置！） ===
  const RANDOM_EVENTS = [
    {
      id: 'edo_fire', minYear: 1843, nodeId: 'machi',
      title: '【突発事案】江戸・日本橋で大火発生！ 町屋三千戸が延焼！',
      body: '乾いた北風に煽られ江戸の中心部で大火が発生！ 復興資金と被災民の救済をどう裁きますか？',
      choiceA: { label: 'A案：幕府金庫から即座に100両拠出して救済（財政-100両 / 庶民+14・江戸治安+8）' },
      choiceB: { label: 'B案：豪商へ御用金を課して復興させる（財政+20両 / 庶民-6・保守反発+6）' },
      choiceC: { label: '🙈 放置：南町奉行へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'cholera', minYear: 1855, nodeId: 'nagasaki',
      title: '【突発事案】長崎経由で「コロリ（コレラ）」が江戸へ大流行！',
      body: '異国船から持ち込まれた疫病が江戸市中で猛威を振るい、「異人の毒だ！」と攘夷の噂が広まっています。',
      choiceA: { label: 'A案：蘭方医を動員し隔離・衛生令を布告（財政-80両 / 庶民+10・保守反発+8）' },
      choiceB: { label: 'B案：寺社で大規模な疫病退散祈祷を実施（財政-40両 / 保守反発-8・庶民-8）' },
      choiceC: { label: '🙈 放置：長崎奉行へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'foreigner_clash', minYear: 1859, requireOpen: true, nodeId: 'roju_dom',
      title: '【突発事案】街道で過激浪士が英国商人を斬りつける事件が発生！',
      body: '大英帝国公使が激怒し、賠償金と犯人引き渡しを要求！ 国内の攘夷派は「天誅だ！」と喝采しています。',
      choiceA: { label: 'A案：直ちに賠償金120両を支払い謝罪（財政-120両 / 英国圧力-15・保守反発+14）' },
      choiceB: { label: 'B案：犯人捜索を名目に時間稼ぎする（英国圧力+18 / 保守反発-6）' },
      choiceC: { label: '🙈 放置：海防老中へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'ooku_demand', minYear: 1848, nodeId: 'kanjo',
      title: '【突発事案】大奥総取締より「御台所様の御殿改修費」の増額要求！',
      body: '財政逼迫の折、大奥から豪華な御殿改修と儀礼費100両の追加要求が届きました。',
      choiceA: { label: 'A案：満額承認して大奥の顔を立てる（財政-100両 / 保守反発-12）' },
      choiceB: { label: 'B案：財政難を理由にきっぱり却下する（保守反発+14・大奥の横やり警戒）' },
      choiceC: { label: '🙈 放置：勘定奉行へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'satsuma_smuggle', minYear: 1847, nodeId: 'oniwaban',
      title: '【薩摩の暗躍】薩摩藩が琉球経由で英国の蒸気船・洋式銃を密貿易！',
      body: '御庭番の急報！ 薩摩藩が幕府の目を盗み、琉球王国を窓口にして英国商人から大量の近代兵器を買い付けています。',
      choiceA: { label: 'A案：薩摩藩へ厳重抗議＆密輸品の没収を命じる（薩摩親幕-15・薩摩密輸軍備-18 / 保守反発+8）' },
      choiceB: { label: 'B案：今は刺激を避け、関税上納と引き換えに黙認（財政+70両 / 薩摩密輸軍備+12）' },
      choiceC: { label: '🙈 放置：御庭番へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'court_secret_edict', minYear: 1854, nodeId: 'shoshidai',
      title: '【朝廷の介入】京都朝廷より「異国船即時打払」の密勅が諸藩へ下る！',
      body: '幕府の頭越しに、朝廷の過激な公家衆が水戸藩・長州藩へ「攘夷の密勅」を直接降下させました！ 律令制OSが直接暴走を始めています！',
      choiceA: { label: 'A案：京都所司代へ厳命し関係公家を処罰・弾圧する（朝廷圧殺 / 保守反発+16・江戸治安-8）' },
      choiceB: { label: 'B案：朝廷へ献金110両を贈り公武合体で密勅を撤回させる（財政-110両 / 保守反発-10・朝廷支持+14）' },
      choiceC: { label: '🙈 放置：京都所司代へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'choshu_shimonoseki', minYear: 1861, requireOpen: true, nodeId: 'roju_dom',
      title: '【長州の暴走】長州藩が下関海峡で外国商船へ無断砲撃！',
      body: '尊王攘夷に沸く長州藩が、幕府の命令を無視して英仏米蘭の商船へ砲撃を開始！ 列強艦隊が報復攻撃の構えを見せています！',
      choiceA: { label: 'A案：幕府軍を動員し長州征伐を断行する（財政-90両 / 長州密輸軍備-20・列強圧力-12・保守反発+10）' },
      choiceB: { label: 'B案：幕府が列強へ賠償金100両を肩代わりして鎮静化（財政-100両 / 列強圧力-14・長州親幕-10）' },
      choiceC: { label: '🙈 放置：海防老中へ丸投げする（現担当者の能力・性格で自動処理！）' }
    },
    {
      id: 'satsuei_war', minYear: 1863, requireOpen: true, nodeId: 'nagasaki',
      title: '【号外！ 薩英戦争勃発】英国艦隊が鹿児島湾へ砲撃、薩摩藩が猛反撃！',
      body: '生麦事件の報復で英国艦隊が鹿児島を砲撃するも、薩摩藩が近代砲台で旗艦に命中弾を浴びせ引き分けに！ 幕府としてどう介入しますか？',
      choiceA: { label: 'A案：幕府が英国へ仲介＆賠償肩代わり（財政-90両 / 薩英癒着を阻止・英圧力-12 だが「弱腰外交！」と反発+10・朝廷+8）' },
      choiceB: { label: 'B案：薩摩が叩かれるのを高みの見物（無料 / だが「幕府は守らぬ、朝廷を仰ぐしか！」＆薩英電撃和解で薩摩軍備+18・尊王+8！）' },
      choiceC: { label: '🙈 丸投げ：外交担当（外国奉行／長崎奉行）へ一任する（担当者の学派・性格で曲解自動処理！）' }
    },
    {
      id: 'satcho_alliance', minYear: 1865, nodeId: 'ometsuke',
      title: '【薩長密約】御庭番が「薩摩・長州の秘密軍事同盟」の密書を傍受！',
      body: '犬猿の仲だった薩摩藩と長州藩が、英国の仲介で倒幕に向けた秘密同盟を結んだとの確証を掴みました！',
      choiceA: { label: 'A案：諸藩・大名へ密書を公表し薩長を政治的に孤立させる（財政-60両 / 中立諸藩親幕+16・薩長密輸軍備抑制）' },
      choiceB: { label: 'B案：江戸の薩摩・長州藩邸へ先制包囲を仕掛ける（江戸治安+12 / 保守反発+15・薩長親幕-18）' },
      choiceC: { label: '🙈 放置：大目付へ丸投げする（現担当者の能力・性格で自動処理！）' }
    }
  ];

  // === 大評定：老中・奉行からの施政起案プロポーザル（毎回5案提示 → 大老が3案選んで採択！） ===
  const COUNCIL_PROPOSALS = [
    { id: 'prop_rice_stab',   nodeId: 'roju_fin',  name: '備蓄米放出＆米価安定令',   cost: 40,  tag: '財政・物価', desc: '米価 -0.25両・庶民支持 +12（打ちこわし防止）' },
    { id: 'prop_austerity',   nodeId: 'roju_fin',  name: '天保流・財政緊縮＆御用金', cost: 0,   tag: '財政再建',   desc: '幕府金庫 +130両・保守反発 -8（ただし庶民 -8）' },
    { id: 'prop_commerce',    nodeId: 'kanjo',     name: '田沼流・商業冥加金の整備', cost: 30,  tag: '商業振興',   desc: '実質生産力 +90・金庫 +70両（保守反発 +6）' },
    { id: 'prop_coastal',     nodeId: 'roju_dom',  name: '品川台場・海防砲台増強',   cost: 70,  tag: '海防・軍事', desc: '幕府軍事力 +16・列強圧力 -8' },
    { id: 'prop_diplomacy',   nodeId: 'nagasaki',  name: '諸外国への親善使節・情報収集', cost: 50, tag: '外交緩和',  desc: '全列強の圧力 -10・進行中の海外調査 +25%' },
    { id: 'prop_court_gift',  nodeId: 'roju_pol',  name: '朝廷献金・公武合体工作',   cost: 60,  tag: '朝廷・政治', desc: '保守反発 -14・朝廷支持 +12・尊王感染抑制' },
    { id: 'prop_sankin_ease', nodeId: 'ometsuke',  name: '参勤交代の一時緩和（諸藩懐柔）', cost: 30, tag: '諸藩統制', desc: '全諸藩の親幕度 +10・保守反発 -6' },
    { id: 'prop_edo_sweep',   nodeId: 'machi',     name: '江戸市中・浪士一斉大捕物', cost: 45,  tag: '江戸治安',   desc: '江戸治安 +20・保守反発 -6（暗殺リスク大幅減！）' },
    { id: 'prop_flood_work',  nodeId: 'daikan',    name: '関東治水・新田開発事業',   cost: 65,  tag: '天領・農村', desc: '実質生産力 +110・庶民支持 +10・滞留軽減' },
    { id: 'prop_academy',     nodeId: 'wakadoshi', name: '蘭書翻訳＆開成所特別予算', cost: 55,  tag: '技術・調査', desc: '技術水準 +6・進行中の調査＆実験 +30%' },
    { id: 'prop_spy_surge',   nodeId: 'oniwaban',  name: '御庭番・全国一斉潜入捜査', cost: 35,  tag: '諜報・裏取り', desc: '潜入中の全藩の潜入度 +35%・江戸治安 +8' }
  ];

  // 現在の盤面から老中・奉行らの5案をピックアップ生成
  function generateCouncilProposals(state) {
    const pool = [...COUNCIL_PROPOSALS];
    // 状況に応じた優先枠（財政難なら緊縮、治安悪化なら大捕物、黒船後なら海防/外交を優先混入）
    const picked = [];
    const pickById = (id) => {
      const idx = pool.findIndex(p => p.id === id);
      if (idx >= 0) picked.push(pool.splice(idx, 1)[0]);
    };
    if (state.ricePrice > 1.28) pickById('prop_rice_stab');
    if (state.treasury < 250) pickById('prop_austerity');
    if (state.edoSecurity < 58 || state.backlash > 60) pickById('prop_edo_sweep');
    if (state.blackShipsArrived) pickById('prop_coastal');
    // 残りを5案になるまでランダム抽選
    while (picked.length < 5 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked.slice(0, 5);
  }

  // ※ 律令v2.0 隠し真エンド特典『21世紀・律令2.0日本 社会科資料集』は js/archive.js (RitsuryoArchive) へ完全一本化済み

  return {
    OPEN_STATES, PERCEPTION_LEVELS, DOC_TYPES, ORIGINS, SCHOOLS, PRIVATE_FACTIONS,
    INITIAL_NODES, BYPASS_NODES, INITIAL_OFFICIALS, POLICIES, ADMIN_ACTIONS,
    INITIAL_POWERS, INITIAL_DOMAINS, ARMY_TIERS, BUDGET_ITEMS, ENMA_TAGS,
    NODE_DISTANCES, GRASSROOTS_SOURCES, SHIP_DRIFT_PLACES, RELAY_INCIDENTS,
    GOVERNANCE_NODES, MANDATES, RANDOM_EVENTS, COUNCIL_PROPOSALS,
    generateCareerProfile, generateThreeRecommendations, resolveRelayStep, generateCouncilProposals
  };
})();
window.GameData = GameData;
