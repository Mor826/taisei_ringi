// シミュレーションエンジン（Ver 2.0）：全バグ修正・律令制OS・6軸性格＆履歴書曲解・木のブランコ握り潰し・3案推薦・アイアンマンセーブ
const GameSim = (() => {
  const SAVE_KEY = 'taisei_ringi_v2_ironman';
  let state = null;
  let packetSeq = 1;
  let inboxSeq = 1;
  let policyRunSeq = 1;
  let chatterSeq = 1;
  let envoySeq = 1;

  function createInitialState(opts = {}) {
    const isHard = !!(opts && opts.difficulty === 'hard');
    const isEasy = !!(opts && opts.difficulty === 'easy');
    packetSeq = 1; inboxSeq = 1; policyRunSeq = 1; chatterSeq = 1; envoySeq = 1;

    const nodes = GameData.INITIAL_NODES.map(n => ({
      ...n, defaultParent: n.parent, queue: 0, processed: 0, capacity: n.baseCap, staffLv: 0, overloaded: false, overloadMonths: 0, flashTimer: 0, awayMonths: 0, awayReason: '', sidelinedMonths: 0
    }));

    const officials = GameData.INITIAL_OFFICIALS.map(o => {
      const prof = GameData.generateCareerProfile(o);
      return {
        ...o,
        career: prof.records,
        bossNote: prof.bossNote,
        hidden: { ...o.hidden },
        retired: false,
        dismissed: false,
        studying: null,
        studiedNagasaki: false,
        studiedAbroad: false,
        grudge: 0,
        enma: { memo: '', tags: [] }
      };
    });

    const powers = GameData.INITIAL_POWERS.map(p => ({ ...p }));
    const domains = GameData.INITIAL_DOMAINS.map(d => {
      const dom = { ...d, spyActive: false, spyLevel: 0, maxLoyalty: 100 };
      if (isHard && (dom.id === 'satsuma' || dom.id === 'choshu')) {
        dom.hiddenArmy += 15;
        dom.hiddenCash += 40;
      }
      return dom;
    });

    const policyTech = {};
    for (const p of GameData.POLICIES) {
      policyTech[p.id] = { phase: p.needsSurvey ? 'locked' : 'ready', progress: p.needsSurvey ? 0 : 100 };
    }

    const budget = {};
    for (const b of GameData.BUDGET_ITEMS) budget[b.id] = b.defaultVal;

    state = {
      version: 2,
      difficulty: isHard ? 'hard' : (isEasy ? 'easy' : 'normal'),
      sakuradamonThreat: 0,
      recSeq: 1,
      started: false,
      ended: false,
      isAssassinated: false,
      isOverthrown: false,
      boshinWar: false,
      boshinWon: false,
      tobaFushimiWon: false,
      boshinGraceMonths: 0,
      bloodlessSurrender: false,
      seppukuNames: [],
      shredCount: 0,               // 怒りの握り潰し回数（AAR『破り大老』用）
      officialDistortionMap: {},   // 役人ごとの累積歪み（AAR『最大の曲解戦犯』用）
      unreadUrgentInbox: 0,        // 右ペイン帳票ログの未読重要件数
      endReason: '',
      year: 1840,
      month: 1,
      endYear: 1870, // 30年間に凝縮！
      monthProgress: 0,
      monthDuration: 2.6,
      speed: 1,
      paused: false,

      // 外交体制・統治体制・重点方針・UIメタ近代化フラグ
      openState: 'sakoku', // sakoku | uraga_nl | unequal | equal
      governanceMode: 'dictatorship', // dictatorship | gosanke | diet
      gosankeBonusClaimed: false,     // 御三家合議の初回ボーナス受領済みフラグ
      dietBonusClaimed: false,        // 大名議会の初回ボーナス受領済みフラグ
      activeMandate: 'balanced',      // balanced | fiscal | defense | security | industry
      canPause: false,
      telegraphFull: false,           // 電信・時鐘の完全実装（容量+35%）フラグ
      uiFormatUnlocked: false,
      uiEconomyUnlocked: false,
      fudgeExposed: false,
      patentUnlocked: false,
      currencyReformed: false,
      ezoThreatDetected: false,   // ロシアの蝦夷地接近を検知したか（『蝦夷地測量』の解禁トリガー）
      ezoSurveyed: false,
      shipBanLifted: false,
      treatyRevised: false,
      railroadBuilt: false,
      modernLawBuilt: false,
      publicSchoolBuilt: false,
      miraclePolicies: [],         // 施行済みの「江戸ウルトラC（奇跡の和風ローカライズ）」実績リスト
      miracleCountAtOpen: -1,      // 開国時点での江戸ウルトラC達成数（2個以上で上様の御前問答が解禁！）
      ritsuryoV2RouteUnlocked: false, // 上様の御前問答で「古来の教えを信じる(A)」を選んだか（律令v2.0ルートON）
      r2AwakenPity: 0, // 律令v2.0賢人覚醒の漸増ピティ（基本9%＋未覚醒ごとに+3%）
      ritsuryoV2Adopted: false,  // 律令v2.0（新律令・徳川太政官制）正式布告フラグ
      hakoneEkidenActive: false, // 「諸大名対抗・箱根駅伝」成立フラグ（各藩の軍事力順位が可視化！）
      armyTier: 0,

      // ポップアップ・評定所・木のブランコ決裁待ち（自動一時停止！）
      councilActive: false,
      councilYear: 1840,
      councilNotes: [],
      councilProposals: [],        // 大評定で老中らから提示される5案
      councilSelectedIds: [],      // プレイヤーが選んだ最大3案のID
      councilPersonnelUnlocked: false, // 定期大評定（3年ごと：1843年〜）中のみ現職交代OK！
      lastAgendaYear: 1840,        // 初回定期大評定は1843年1月！（最初の3年間は初期メンバーで観察＆やりくり）
      lastRetiredCheckYear: 1840,  // 67歳以上の隠居チェックを年1回のみに制限（任意大評定ガチャ防止）
      lastCouncilSnapshot: { year: 1840, treasury: 680, reportedTreasury: 760, techLevel: 5, controlRate: 48, armyPower: 54, commonerMood: 64, backlash: 12 },
      councilSummary: null,        // 3年間のまとめ報告（前回大評定からの差分）
      dutchDebtKnown: false,       // 清国経由で「オランダはベルギー独立戦争で金欠」の裏情報を入手したか
      dutchBondBought: false,      // オランダ国債を引き受けて技術出し惜しみを完全解除したか
      dutchDebtStage: 0,           // 0:未開始 1:清情報調査中 2:情報入手済 3:蘭国債交渉中 4:引受完了
      envoyGuideShown: false,      // Ver2.5: 外交・諸藩稟議の初回案内ポップアップを表示したか
      envoyDispatchCount: 0,       // Ver2.5: 発遣回数（最初の2回だけ組織図へ自動遷移）
      shinsengumiFormed: false,    // Ver2.5: 会津藩・新選組（壬生浪士組）結成済みか
      shinsengumiLevel: 0,         // Ver2.5: 新選組強化レベル（0〜2）
      activeEnvoys: [],            // Ver2.5: 進行中の外交・諸藩稟議キュー
      pendingDecision: null,       // 木のブランコ完了時の「施行 vs 握り潰し」自動ポップアップ！
      pendingDecisionQueue: [],    // 同時完了した方針決裁の上書き消失を防ぐ待機キュー
      activePopup: null,
      triggeredPopups: {},
      tutorialDone: false,
      activeRecommendations: null, // { nodeId, choices: [...] }
      recCache: {},                // 3案推薦の無限リロール防止キャッシュ（キー: `${year}_${nodeId}`）
      seqs: { inbox: 1, policyRun: 1, chatter: 1 },

      // 経済・治安・国力（GDPは米価と分離した純生産力！）
      treasury: isEasy ? 880 : 680,
      reportedTreasury: isEasy ? 960 : 760,
      nominalKoku: 2603,
      realProduction: 320,  // 商工業・近代産業の純生産力
      realGdp: 2923,        // = nominalKoku + realProduction（米価暴騰で増えない正しい実質GDP！）
      ricePrice: 1.02,
      inflation: 8,
      techLevel: 5,
      commonerMood: 64,
      edoSecurity: 68,      // 江戸市中の真の治安（低い＋反発高＝桜田門外の変！）
      reportedSecurity: 78, // 町奉行が事なかれ隠蔽する「表の治安」
      backlash: 12,         // 派閥反発（暗殺ヘイト）
      sonnoSpread: 5,
      controlRate: 48,
      treatyPenalty: 0,
      militaryPower: 35,
      blackShipsArrived: false,
      qingTributeMarked: false, // 清に勝手な朝貢国認定されたか
      westernInfluence: { uk: 50, fr: 50 }, // 開国後の洋学アクセス流入比率（英式 vs 仏式）

      budget,
      ledger: { incomeRice: 26, incomeCommerce: 8, incomeTariff: 0, expOoku: 10, expSecurity: 7, expAcademy: 5, expMilitary: 8, expOniwaban: 4, expOrg: 10 },
      court: { upper: 62, lower: 26 },
      cooldowns: {}, // すべての外交・工作・施政にクールダウンを導入！

      nodes,
      officials,
      powers,
      domains,
      builtBypasses: {},
      policyTech,
      completedPolicies: {},
      activePolicyRuns: [],
      packets: [],
      inbox: [],
      chatterLog: [],
      history: [],
      dualChronicle: [], // { year, month, surface: '表の公文書', truth: '裏の真実' }
      policyReports: [],
      selectedNodeId: 'nagasaki'
    };

    recalcAllCapacities();
    recordHistoryPoint();
    addDualLog('大老着任。江戸幕府組織は平穏無事に稼働中と報告。', '律令制OS上の特権アプリ「江戸幕府.app」が限界寸前。海の向こうでアヘン戦争が迫る。');

    pushInbox({
      category: 'briefing',
      priority: 'urgent',
      title: '【1840年1月】大老着任：律令制OSの延命と近代化移行',
      summary: '外交APIは未実装。まずは『文書稟議制』や『開成所』を整え、13年後の黒船に備えよ！',
      body: '組織図のノードをクリックすると、空席はいつでも「3案推薦人事」で無料補充できます（現職の交代は3年ごとの定期大評定［初回1843年］で解禁）。方針が完了すると自動停止し、曲解された法度を「施行するか握り潰すか」決断できます。',
      urgent: true
    });

    return state;
  }

  function getState() { return state; }
  function getNode(id) { return state.nodes.find(n => n.id === id); }
  function getOfficialAt(nodeId) {
    return state.officials.find(o => o.alive && !o.dismissed && !o.retired && !o.studying && o.assigned === nodeId) || null;
  }

  // === アイアンマン自動上書きセーブ（activePopup表示中は上書き保留し、イベント消失ソフトロックを完全防止！） ===
  function saveIronman() {
    if (!state || !state.started || state.ended || state.activePopup) return;
    try {
      state.seqs = { inbox: inboxSeq, policyRun: policyRunSeq, chatter: chatterSeq };
      const copy = { ...state, packets: [], activeRecommendations: null, activePopup: null };
      localStorage.setItem(SAVE_KEY, JSON.stringify(copy));
    } catch (e) {}
  }

  function hasIronmanSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }

  function loadIronman() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const loaded = JSON.parse(raw);
      if (!loaded || loaded.version !== 2) return false;
      state = loaded;
      state.packets = [];
      state.activeRecommendations = null;
      if (!state.recCache) state.recCache = {};
      if (typeof state.shredCount !== 'number') state.shredCount = 0;
      if (!state.officialDistortionMap) state.officialDistortionMap = {};
      if (typeof state.unreadUrgentInbox !== 'number') state.unreadUrgentInbox = 0;
      if (typeof state.ezoThreatDetected !== 'boolean') state.ezoThreatDetected = (state.year >= 1845 || !!state.ezoSurveyed);
      if (!Array.isArray(state.miraclePolicies)) state.miraclePolicies = [];
      if (typeof state.miracleCountAtOpen !== 'number') state.miracleCountAtOpen = -1;
      if (typeof state.ritsuryoV2RouteUnlocked !== 'boolean') state.ritsuryoV2RouteUnlocked = !!state.ritsuryoV2Adopted;
      if (typeof state.ritsuryoV2Adopted !== 'boolean') state.ritsuryoV2Adopted = false;
      if (typeof state.dietBonusClaimed !== 'boolean') state.dietBonusClaimed = (state.governanceMode === 'diet');
      if (typeof state.lastRetiredCheckYear !== 'number') state.lastRetiredCheckYear = state.year || 1840;
      if (!Array.isArray(state.pendingDecisionQueue)) state.pendingDecisionQueue = [];
      if (!state.westernInfluence) state.westernInfluence = { uk: 50, fr: 50 };
      if (typeof state.gosankeBonusClaimed !== 'boolean') state.gosankeBonusClaimed = (state.governanceMode === 'gosanke');
      if (typeof state.difficulty !== 'string') state.difficulty = 'normal';
      if (typeof state.tobaFushimiWon !== 'boolean') state.tobaFushimiWon = false;
      if (typeof state.dutchDebtStage !== 'number') state.dutchDebtStage = state.dutchBondBought ? 4 : (state.dutchDebtKnown ? 2 : 0);
      if (typeof state.envoyGuideShown !== 'boolean') state.envoyGuideShown = false;
      if (typeof state.envoyDispatchCount !== 'number') state.envoyDispatchCount = state.envoyGuideShown ? 2 : 0;
      if (typeof state.shinsengumiFormed !== 'boolean') state.shinsengumiFormed = false;
      if (typeof state.shinsengumiLevel !== 'number') state.shinsengumiLevel = 0;
      if (!Array.isArray(state.activeEnvoys)) state.activeEnvoys = [];
      envoySeq = (state.activeEnvoys || []).reduce((m, x) => Math.max(m, (x.id || 0) + 1), 1);
      (state.domains || []).forEach(d => { if (typeof d.maxLoyalty !== 'number') d.maxLoyalty = 100; });
      if (typeof state.telegraphFull !== 'boolean') state.telegraphFull = (state.completedPolicies?.telegraph_clock === 'success');
      if (typeof state.railroadBuilt !== 'boolean') state.railroadBuilt = (state.completedPolicies?.railroad === 'success');
      if (typeof state.modernLawBuilt !== 'boolean') state.modernLawBuilt = (state.completedPolicies?.modern_law === 'success' || state.completedPolicies?.modern_law === 'half');
      if (typeof state.publicSchoolBuilt !== 'boolean') state.publicSchoolBuilt = (state.completedPolicies?.public_school === 'success');
      if (!state.policyTech) state.policyTech = {};
      GameData.POLICIES.forEach(p => {
        if (!state.policyTech[p.id]) state.policyTech[p.id] = { phase: p.needsSurvey ? 'locked' : 'ready', progress: 0 };
      });
      if (state.seqs) {
        inboxSeq = Math.max(1, state.seqs.inbox || 1);
        policyRunSeq = Math.max(1, state.seqs.policyRun || 1);
        chatterSeq = Math.max(1, state.seqs.chatter || 1);
      } else {
        inboxSeq = (state.inbox || []).reduce((m, x) => Math.max(m, (x.id || 0) + 1), 1);
        policyRunSeq = (state.activePolicyRuns || []).reduce((m, x) => Math.max(m, (x.id || 0) + 1), 1);
        chatterSeq = (state.chatterLog || []).reduce((m, x) => Math.max(m, (x.id || 0) + 1), 1);
      }
      // 未完了の方針稟議パケットを現在ステップから自動再生成（リロードによる永久ソフトロックを防止）
      if (Array.isArray(state.activePolicyRuns)) {
        for (const run of state.activePolicyRuns) {
          if (run && Array.isArray(run.route) && run.stepIndex < run.route.length - 1) {
            spawnPacket('ord', run.route[run.stepIndex], run.route[run.stepIndex + 1], 'down', run.id);
          }
        }
      }
      // 未完了の外交・諸藩稟議パケットも安全に再生成
      if (Array.isArray(state.activeEnvoys)) {
        for (const ev of state.activeEnvoys) {
          if (ev && ev.phase === 'routing' && Array.isArray(ev.route) && ev.routeIdx < ev.route.length - 1) {
            state.packets.push({
              id: packetSeq++, docType: ev.docType, fromId: ev.route[ev.routeIdx], toId: ev.route[ev.routeIdx + 1],
              progress: 0, direction: 'envoy', envoyId: ev.id, incidentLabel: ev.label
            });
          }
        }
      }
      recalcAllCapacities();
      return true;
    } catch (e) { return false; }
  }

  function clearIronman() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }

  // 表vs裏の答え合わせ年表ログ追加
  function addDualLog(surface, truth) {
    state.dualChronicle.push({ year: state.year, month: state.month, surface, truth });
  }

  // 統一収支関数（粉飾財政と実測財政の矛盾を完全解消！）
  function getDisplayTreasury() {
    return state.uiEconomyUnlocked || state.fudgeExposed ? state.treasury : state.reportedTreasury;
  }

  function canAfford(cost) {
    // 複式簿記前は「報告財政」基準でボタンを押せてしまう！（裏金庫が赤字に突入すると粉飾発覚イベント！）
    return getDisplayTreasury() >= cost;
  }

  function spendMoney(amount) {
    state.treasury -= amount;
    state.reportedTreasury -= amount;
    // 裏の金庫が赤字に突入した瞬間、勘定奉行の粉飾が発覚！
    if (state.treasury < 0 && !state.uiEconomyUnlocked && !state.fudgeExposed) {
      state.fudgeExposed = true;
      state.reportedTreasury = state.treasury;
      addDualLog('勘定奉行より「御金庫は黒字安泰」との定例報告。', `【粉飾発覚！】実は勘定奉行が帳簿を改竄しており、実際の幕府金庫は ${Math.round(state.treasury)}両の赤字だった！`);
      pushInbox({
        category: 'crisis', priority: 'urgent',
        title: '【粉飾発覚！】勘定奉行の帳簿は真っ赤な嘘だった！',
        summary: `黒字と報告されていた幕府金庫が実は ${Math.round(state.treasury)}両の赤字！ 実測値に切り替わりました！`,
        body: '強欲な勘定奉行による帳尻合わせが破綻しました。即座に勘定奉行の交代か増税・緊縮が必要です！',
        urgent: true
      });
      if (window.GameAudio) GameAudio.playAlert();
    }
  }

  function addMoney(amount) {
    state.treasury += amount;
    state.reportedTreasury += amount;
  }

  function recalcAllCapacities() {
    const techMult = 1 + (state.uiFormatUnlocked ? 0.20 : 0) + (state.telegraphFull ? 0.35 : 0) + (state.railroadBuilt ? 0.15 : 0) + (state.techLevel * 0.003);
    for (const node of state.nodes) {
      const off = getOfficialAt(node.id);
      if (!off) { node.capacity = 0; continue; }
      const effectiveBase = node.baseCap + (node.staffLv || 0) * 5;
      let cap = effectiveBase * (0.55 + off.hidden.skill * 0.075) * techMult;
      if (node.parent) {
        const boss = getOfficialAt(node.parent);
        if (boss && boss.privateFaction === off.privateFaction) cap *= 1.15;
      }
      if (state.sonnoSpread > 35) cap *= Math.max(0.72, 1 - (state.sonnoSpread - 35) * 0.004);
      if (node.awayMonths > 0) cap *= 0.45; // 遠隔出張（越後対応など）で不在中はキャパ激減！
      // 大評定・重点方針による部署容量ブースト
      if (state.activeMandate === 'fiscal' && (node.id === 'roju_fin' || node.id === 'kanjo')) cap += 3;
      if (state.activeMandate === 'defense' && (node.id === 'roju_dom' || node.id === 'nagasaki' || node.id === 'gaikoku')) cap += 3;
      if (state.activeMandate === 'security' && (node.id === 'machi' || node.id === 'kita_machi' || node.id === 'daikan')) cap += 3;
      if (state.activeMandate === 'industry' && (node.id === 'wakadoshi' || node.id === 'kaiseisho' || node.id === 'tenmon')) cap += 3;
      node.capacity = Math.max(2, Math.round(cap));
    }
  }

  // === 3案推薦人事（通常時は空席補充のみ！ 現職交代は3年ごとの定期大評定限定！） ===
  function canChangeOfficialAt(nodeId) {
    const prev = getOfficialAt(nodeId);
    if (!prev) return true; // 空席補充はいつでもOK！
    return !!(state.councilActive && state.councilPersonnelUnlocked);
  }

  function openRecommendations(nodeId) {
    const node = getNode(nodeId);
    if (!node) return null;
    if (!canChangeOfficialAt(nodeId)) return null;
    if (!state.recCache) state.recCache = {};
    if (!state.recRerolled) state.recRerolled = {};
    const cacheKey = `${state.year}_${nodeId}`;
    let choices = state.recCache[cacheKey];
    if (!choices) {
      choices = GameData.generateThreeRecommendations(node, state);
      state.recCache[cacheKey] = choices;
    }
    state.activeRecommendations = { nodeId, choices, rerolled: !!state.recRerolled[cacheKey] };
    return state.activeRecommendations;
  }

  // 推薦候補の年1回リロール（反発+2で別候補を再選考）
  function rerollRecommendations(nodeId) {
    const node = getNode(nodeId);
    if (!node || !canChangeOfficialAt(nodeId)) return { ok: false, msg: '再選考できません' };
    if (!state.recCache) state.recCache = {};
    if (!state.recRerolled) state.recRerolled = {};
    const cacheKey = `${state.year}_${nodeId}`;
    if (state.recRerolled[cacheKey]) return { ok: false, msg: 'この部署の推薦再選考は今年すでに実施済みです' };
    const prevChoices = state.recCache[cacheKey] || [];
    const excludeIds = prevChoices.map(c => c.official && c.official.id).filter(Boolean);
    const nextChoices = GameData.generateThreeRecommendations(node, state, excludeIds);
    state.recCache[cacheKey] = nextChoices;
    state.recRerolled[cacheKey] = true;
    state.backlash = Math.min(100, state.backlash + 2);
    state.activeRecommendations = { nodeId, choices: nextChoices, rerolled: true };
    saveIronman();
    return { ok: true, msg: `🔄 ${node.short}の推薦候補を再選考しました（保守反発 +2）` };
  }

  // 既任官僚の横滑り異動（対象ノードに現任がいれば入れ替え、空席なら移動元を空席化）
  function transferOfficialToNode(officialId, targetNodeId) {
    const targetNode = getNode(targetNodeId);
    const mover = state.officials.find(o => o.id === officialId && o.alive && !o.retired);
    if (!targetNode || !mover) return { ok: false, msg: '異動対象が見つかりません' };
    if (!canChangeOfficialAt(targetNodeId)) return { ok: false, msg: '🔒 通常時は空席補充のみ可能です（現職交代は定期大評定で！）' };
    if (mover.assigned === targetNodeId) return { ok: false, msg: 'すでにその部署へ配属済みです' };
    if (mover.assigned === 'tairou') return { ok: false, msg: '大老自身は異動できません' };
    const isOffCouncil = !state.councilActive;
    if (isOffCouncil && (mover.assigned === 'gosanke_council' || mover.assigned === 'daimyo_diet')) {
      return { ok: false, msg: '🔒 通常時は御三家合議所・大名議会の議長を引き抜けません（定期大評定で！）' };
    }

    const fromNodeId = mover.assigned;
    const fromNode = fromNodeId ? getNode(fromNodeId) : null;
    const prevAtTarget = getOfficialAt(targetNodeId);

    // 入れ替え（スワップ）または空席移動
    if (prevAtTarget) {
      prevAtTarget.assigned = fromNode ? fromNode.id : null;
      if (fromNode) {
        fromNode.overloadMonths = 0;
        fromNode.graceMonths = 3;
      }
    }
    mover.assigned = targetNodeId;
    targetNode.overloadMonths = 0;
    targetNode.graceMonths = 3;

    const originFit = !targetNode.requiredOrigins || targetNode.requiredOrigins.includes(mover.origin);
    let backlashAdd = 0;
    const notes = [];
    if (isOffCouncil) {
      backlashAdd += 2;
      notes.push('通常時横滑り +2');
    }
    if (!originFit) {
      backlashAdd += 4;
      notes.push('家格不適合 +4');
    }
    if (backlashAdd > 0) state.backlash = Math.min(100, state.backlash + backlashAdd);
    const backlashNote = backlashAdd > 0 ? `（保守反発 +${backlashAdd}：${notes.join('・')}）` : '';
    if (state.recCache) delete state.recCache[`${state.year}_${targetNodeId}`];
    state.activeRecommendations = null;
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playStamp();

    const swapMsg = prevAtTarget && fromNode
      ? `🔀 ${mover.name}を${targetNode.short}へ異動し、${prevAtTarget.name}を${fromNode.short}へ入れ替えました${backlashNote}`
      : `🔀 ${mover.name}を${fromNode ? fromNode.short + 'から' : ''}${targetNode.short}へ横滑り異動しました${backlashNote}`;
    pushInbox({
      category: 'personnel', priority: 'normal',
      title: `【横滑り異動】${targetNode.short} ← ${mover.name}`,
      summary: swapMsg,
      body: prevAtTarget && fromNode
        ? `${fromNode.short}と${targetNode.short}の担当官僚を入れ替え、両部署へ着任猶予（3ヶ月）を付与しました。`
        : `${fromNode ? fromNode.short + 'は空席となりました。必要に応じて補充してください。' : '待機中から配属されました。'}`
    });
    return { ok: true, msg: swapMsg };
  }

  function selectRecommendation(nodeId, choiceIdx) {
    if (!state.activeRecommendations || state.activeRecommendations.nodeId !== nodeId) return { ok: false, msg: '推薦データなし' };
    if (!canChangeOfficialAt(nodeId)) return { ok: false, msg: '🔒 通常時は空席補充のみ可能です（現職交代は定期大評定で！）' };
    const ch = state.activeRecommendations.choices[choiceIdx];
    const node = getNode(nodeId);
    if (!ch || !node) return { ok: false, msg: '選択エラー' };

    const prev = getOfficialAt(nodeId);
    if (prev) prev.assigned = null;

    // 新規候補ならofficialsへ正式登録
    let off = state.officials.find(o => o.id === ch.official.id);
    if (!off) {
      off = ch.official;
      state.officials.push(off);
    }
    off.assigned = nodeId;
    node.overloadMonths = 0;
    node.graceMonths = 3; // 新任者の着任猶予（前任の滞留で着任即切腹する理不尽を防止！）
    state.backlash = Math.max(0, Math.min(100, state.backlash + ch.backlashDelta));
    if (ch.sponsor.includes('朝廷')) state.court.upper = Math.min(100, state.court.upper + 5);

    if (state.recCache) delete state.recCache[`${state.year}_${nodeId}`];
    state.activeRecommendations = null;
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playStamp();

    pushInbox({
      category: 'personnel', priority: 'normal',
      title: `【3案人事決定】${node.short} ← ${off.name}`,
      summary: `${ch.sponsor}を採用（${GameData.ORIGINS[off.origin].label} / ${GameData.SCHOOLS[off.school].label}）`,
      body: ch.politicalEffect
    });
    return { ok: true, msg: `${node.short}に${off.name}（${ch.sponsor}）を任命しました` };
  }

  // バイパス・増設部署の新設
  function buildBypass(bypassId) {
    if (!state || state.ended) return { ok: false, msg: '終了済み' };
    if (state.builtBypasses[bypassId]) return { ok: false, msg: '既に新設済み' };
    const def = GameData.BYPASS_NODES[bypassId];
    if (!def) return { ok: false, msg: '定義エラー' };
    if (bypassId === 'gaikoku_kuge' && state.builtBypasses.gaikoku) return { ok: false, msg: 'すでに外国奉行が稼働中' };
    if (def.requiresEzoSurvey && !state.ezoSurveyed) {
      return { ok: false, msg: '🔒 幕府OSに却下：「北の果てに新ポストとか何の意味があるの？」（先に『蝦夷地測量』を完了してください！）' };
    }
    if (!canAfford(def.cost)) return { ok: false, msg: `予算不足（${def.cost}両必要）` };

    spendMoney(def.cost);
    state.backlash = Math.min(100, state.backlash + def.backlash);
    state.builtBypasses[bypassId] = true;

    if (bypassId === 'gaikoku') {
      state.court.lower = Math.min(100, state.court.lower + 12);
      if (state.builtBypasses.gaikoku_kuge) {
        const oldOff = getOfficialAt('gaikoku_kuge');
        if (oldOff) oldOff.assigned = null;
        state.nodes = state.nodes.filter(n => n.id !== 'gaikoku_kuge');
        // 進行中の稟議ルートに旧ノードが残っていたら新設の外国奉行へ安全に差し替え
        for (const run of state.activePolicyRuns || []) {
          if (Array.isArray(run.route)) run.route = run.route.map(id => id === 'gaikoku_kuge' ? 'gaikoku' : id);
        }
        for (const ev of state.activeEnvoys || []) {
          if (Array.isArray(ev.route)) ev.route = ev.route.map(id => id === 'gaikoku_kuge' ? 'gaikoku' : id);
        }
      }
    }

    const newNode = { ...def, defaultParent: def.parent, queue: 0, processed: 0, capacity: def.baseCap, staffLv: 0, overloaded: false, overloadMonths: 0, flashTimer: 1.5, awayMonths: 0, awayReason: '', sidelinedMonths: 0 };
    // 大名議会体制なら新設バイパスも議会配下に接続
    if (state.governanceMode === 'diet' && newNode.parent === 'tairou') {
      newNode.parent = 'daimyo_diet';
    }
    state.nodes.push(newNode);
    const cand = state.officials.find(o => o.alive && !o.dismissed && !o.retired && !o.assigned && def.requiredOrigins.includes(o.origin));
    if (cand) cand.assigned = newNode.id;

    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playBuild();
    addDualLog(`幕政改革により『${def.name}』を新設。`, `${def.short}新設により保守反発が+${def.backlash}上昇。既存本流の不満がくすぶり始める。`);
    pushInbox({ category: 'reform', priority: 'urgent', title: `【組織新設】『${def.short}』開設！`, summary: `${cand ? cand.name + 'を仮配属' : '担当者を3案推薦で選んでください！'}`, body: def.desc, urgent: true });
    return { ok: true };
  }

  // === Step 2：統治体制改編（御三家合議／大名議会の段階的解禁・往復エクスプロイト防止・物理ツリー割り込み ＆ 安政の大獄パージ） ===
  function canAdoptGovernance(mode) {
    if (!state || state.ended) return { ok: false, reason: '終了済み' };
    if (state.governanceMode === mode) return { ok: false, reason: 'すでに導入済み' };
    if ((state.cooldowns.governance || 0) > 0) return { ok: false, reason: `体制再編クールダウン中（あと${state.cooldowns.governance}ヶ月）` };
    if (mode === 'gosanke') {
      if (state.governanceMode === 'diet') return { ok: false, reason: '大名議会からの後退は「安政の大獄」パージが必要' };
      const unlocked = state.year >= 1846 || state.backlash >= 45 || state.treasury < 250;
      if (!unlocked) return { ok: false, reason: '1846年以降、または危機時（反発45%以上／財政250両未満）に解禁' };
      return { ok: true, reason: '' };
    }
    if (mode === 'diet') {
      const unlocked = state.blackShipsArrived || state.openState !== 'sakoku';
      if (!unlocked) return { ok: false, reason: '黒船来航後、または開国（浦賀開放含む）後に解禁' };
      if (!canAfford(120)) return { ok: false, reason: '設立準備費120両が不足' };
      return { ok: true, reason: '' };
    }
    return { ok: false, reason: '不明な体制' };
  }

  function adoptGovernance(mode) {
    const check = canAdoptGovernance(mode);
    if (!check.ok) return { ok: false, msg: `🔒 ${check.reason}` };

    if (mode === 'diet') spendMoney(120);

    // 既存の合議ノードを一旦撤去 ＆ 進行中稟議ルートからも安全除去
    const removedGov = ['gosanke_council', 'daimyo_diet'];
    state.nodes = state.nodes.filter(n => !removedGov.includes(n.id));
    state.officials.forEach(o => { if (removedGov.includes(o.assigned)) o.assigned = null; });
    for (const run of state.activePolicyRuns || []) {
      if (Array.isArray(run.route)) {
        run.route = run.route.filter(id => !removedGov.includes(id));
        if (run.stepIndex >= run.route.length - 1) run.stepIndex = Math.max(0, run.route.length - 2);
      }
    }
    for (const ev of state.activeEnvoys || []) {
      if (Array.isArray(ev.route)) {
        ev.route = ev.route.filter(id => !removedGov.includes(id));
        if (ev.routeIdx >= ev.route.length - 1) ev.routeIdx = Math.max(0, ev.route.length - 2);
      }
    }
    for (const p of state.packets || []) {
      if (removedGov.includes(p.fromId)) p.fromId = 'tairou';
      if (removedGov.includes(p.toId)) p.toId = 'tairou';
      if (Array.isArray(p.customRoute)) {
        p.customRoute = p.customRoute.filter(id => !removedGov.includes(id));
        if (p.routeIdx >= p.customRoute.length - 1) p.routeIdx = Math.max(0, p.customRoute.length - 2);
      }
    }

    const defKey = mode === 'gosanke' ? 'gosanke_council' : 'daimyo_diet';
    const def = GameData.GOVERNANCE_NODES[defKey];
    if (!def) return { ok: false, msg: '定義エラー' };

    const govNode = { ...def, queue: 0, processed: 0, capacity: def.baseCap, staffLv: 0, overloaded: false, overloadMonths: 0, flashTimer: 2.0, awayMonths: 0, awayReason: '', sidelinedMonths: 0 };
    state.nodes.push(govNode);

    // 物理ツリーの配線を動的組み替え！
    const mainRojuIds = ['roju_fin', 'roju_dom', 'roju_pol', 'wakadoshi'];
    for (const n of state.nodes) {
      if (mode === 'gosanke') {
        if (mainRojuIds.includes(n.id)) n.parent = 'gosanke_council';
        else if (n.isBypass) n.parent = 'tairou';
      } else if (mode === 'diet') {
        if (mainRojuIds.includes(n.id) || n.isBypass) n.parent = 'daimyo_diet';
      }
    }

    // 議長役を自動配属（いなければ生成）
    let chair = state.officials.find(o => o.alive && !o.retired && !o.assigned && def.requiredOrigins.includes(o.origin));
    if (!chair) {
      chair = {
        id: `chair_${mode}_${state.year}`, name: mode === 'gosanke' ? '徳川 斉昭' : '松平 春嶽（議長）',
        title: mode === 'gosanke' ? '御三家筆頭' : '大名議会議長',
        origin: 'gosanke', school: mode === 'gosanke' ? 'kokugaku' : 'rangaku',
        privateFaction: 'tea', assigned: govNode.id, age: 42, alive: true, retired: false, dismissed: false, grudge: 0,
        bio: mode === 'gosanke' ? '烈公の異名を持つ水戸藩主。守旧・攘夷の意向を強く押し通す。' : '諸藩の合議を取りまとめる公議政体の立役者。',
        hidden: { skill: 7, edoOs: mode === 'gosanke' ? 8 : 4, loyalty: 7, greed: 2, coverup: 3, autonomy: 8 },
        enma: { memo: '', tags: [] }
      };
      const prof = GameData.generateCareerProfile(chair, state.year || 1840);
      chair.career = prof.records; chair.bossNote = prof.bossNote;
      state.officials.push(chair);
    } else {
      chair.assigned = govNode.id;
    }

    state.governanceMode = mode;
    state.cooldowns.governance = 36; // 3年間の体制再編クールダウン（往復エクスプロイト完全封鎖！）
    if (mode === 'gosanke') {
      const gotBonus = !state.gosankeBonusClaimed;
      if (gotBonus) {
        addMoney(180);
        state.backlash = Math.max(0, state.backlash - 22);
        state.domains.forEach(d => { if (d.group === 'gosanke' || d.group === 'fudai') d.loyalty = Math.min(100, d.loyalty + 14); });
        state.gosankeBonusClaimed = true;
      } else {
        state.backlash = Math.max(0, state.backlash - 6);
      }
      const bonusNote = gotBonus ? '初回献金+180両と保守反発-22を得た' : '御三家合議を再開した（※初回ボーナスは受領済み）';
      addDualLog('幕政改革により『御三家合議所』を創設。', `${bonusNote}代わりに、本流ツリーへ御三家の守旧バイアスが物理的に割り込んだ！`);
      pushInbox({ category: 'reform', priority: 'urgent', title: '【体制移行】御三家合議制へ移行！', summary: `${gotBonus ? '初回献金+180両・反発-22。' : '反発-6（初回ボーナス済）。'}本流稟議は御三家合議所を経由します。`, body: '独裁のスピードと引き換えに正統性と御三家の結束を獲得しました。', urgent: true });
    } else {
      const gotDietBonus = !state.dietBonusClaimed;
      if (gotDietBonus) {
        state.backlash = Math.max(0, state.backlash - 35);
        state.domains.forEach(d => { d.loyalty = Math.min(100, d.loyalty + 16); });
        state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 10); });
        state.dietBonusClaimed = true;
      } else {
        state.backlash = Math.max(0, state.backlash - 8);
      }
      addDualLog('公議政体への大転換：『大名議会』を開設！', '設立費120両と引き換えに挙国一致の正統性と暗殺リスク激減を得たが、全政務が議会の根回し・多数決を通過する巨大ボトルネック（妥協歪み+10）に！');
      pushInbox({ category: 'reform', priority: 'urgent', title: '【体制移行】大名議会（公議政体）を開設！', summary: `${gotDietBonus ? '設立費120両・反発-35・諸藩親幕度大幅UP！' : '大名議会を再開設（初回ボーナス済）。'} 全決裁ルートに議会が割り込みます。`, body: 'ソフトランディングへの道が開けました。', urgent: true });
    }
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playBuild();
    return { ok: true, msg: mode === 'gosanke' ? '🏛 御三家合議所をツリーへ組み込みました！' : '🗳 大名議会（公議政体）へ移行しました（設立費120両）！' };
  }

  function purgeGovernance() {
    if (!state || state.governanceMode === 'dictatorship') return { ok: false, msg: 'すでに大老独裁体制です' };
    const oldMode = state.governanceMode;
    const removedGov = ['gosanke_council', 'daimyo_diet'];
    state.nodes = state.nodes.filter(n => !removedGov.includes(n.id));
    state.officials.forEach(o => { if (removedGov.includes(o.assigned)) o.assigned = null; });
    for (const run of state.activePolicyRuns || []) {
      if (Array.isArray(run.route)) {
        run.route = run.route.filter(id => !removedGov.includes(id));
        if (run.stepIndex >= run.route.length - 1) run.stepIndex = Math.max(0, run.route.length - 2);
      }
    }
    for (const ev of state.activeEnvoys || []) {
      if (Array.isArray(ev.route)) {
        ev.route = ev.route.filter(id => !removedGov.includes(id));
        if (ev.routeIdx >= ev.route.length - 1) ev.routeIdx = Math.max(0, ev.route.length - 2);
      }
    }
    for (const p of state.packets || []) {
      if (removedGov.includes(p.fromId)) p.fromId = 'tairou';
      if (removedGov.includes(p.toId)) p.toId = 'tairou';
      if (Array.isArray(p.customRoute)) {
        p.customRoute = p.customRoute.filter(id => !removedGov.includes(id));
        if (p.routeIdx >= p.customRoute.length - 1) p.routeIdx = Math.max(0, p.customRoute.length - 2);
      }
    }
    for (const n of state.nodes) {
      if (n.parent === 'gosanke_council' || n.parent === 'daimyo_diet') n.parent = 'tairou';
    }
    state.governanceMode = 'dictatorship';
    state.backlash = Math.min(100, state.backlash + 30);
    state.edoSecurity = Math.max(0, state.edoSecurity - 18);
    addDualLog('大老の独断により合議機関を解散（安政の大獄）。', `邪魔な${oldMode === 'gosanke' ? '御三家合議所' : '大名議会'}を強硬パージ！ 独裁スピードは戻ったが、保守反発+30・江戸治安-18で暗殺リスクが臨界寸前！`);
    pushInbox({ category: 'crisis', priority: 'urgent', title: '【安政の大獄】合議機関を強硬パージ！', summary: '大老独裁へ復帰。代償として保守反発+30・江戸治安-18！ 暗殺警戒！', body: '直ちに江戸市中取締りと民心安定を図らねば桜田門外の変が起きます！', urgent: true });
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playAlert();
    return { ok: true, msg: '🔥 安政の大獄を断行！ 合議ノードを排除（反発+30・江戸治安-18）' };
  }

  function setMandate(mandateId) {
    if (!GameData.MANDATES.some(m => m.id === mandateId)) return;
    state.activeMandate = mandateId;
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playStamp();
  }

  // === 動的ルーティング（管轄移管：ノードの親配線を自由に付け替える！） ===
  function getValidParents(nodeId) {
    const node = getNode(nodeId);
    if (!node || node.tier <= 1 || node.isGovernanceNode) return [];
    return state.nodes.filter(cand => {
      if (cand.id === node.id) return false;
      // 循環防止＆自分より上位の階層（tier < node.tier）のみ許可
      if (cand.tier >= node.tier) return false;
      // 合議ノード配下へ直接ぶら下げるのは老中のみ（tier2は老中・バイパス・大老へ）
      if (cand.isGovernanceNode) return false;
      return true;
    });
  }

  function rerouteNode(nodeId, newParentId) {
    const node = getNode(nodeId);
    const newParent = getNode(newParentId);
    if (!node || !newParent) return { ok: false, msg: '不明な部署です' };
    if (node.parent === newParentId) return { ok: false, msg: 'すでにその上申先に接続されています' };

    const isRevert = (newParentId === node.defaultParent);
    const isDirectTairou = (newParentId === 'tairou');
    const cost = isRevert ? 0 : (isDirectTairou ? 40 : 20);
    const blDelta = isRevert ? 0 : (isDirectTairou ? 10 : 4);

    if (cost > 0 && !canAfford(cost)) return { ok: false, msg: `移管手続き費不足（${cost}両必要）` };
    if (cost > 0) spendMoney(cost);
    if (blDelta > 0) state.backlash = Math.min(100, state.backlash + blDelta);

    const oldParent = getNode(node.parent);
    node.parent = newParentId;
    node.flashTimer = 1.2;
    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playBuild();

    const msg = isRevert
      ? `${node.short}の管轄を元の『${newParent.short}』へ戻しました`
      : `${node.short}の上申先を『${oldParent ? oldParent.short : '旧管轄'}』→『${newParent.short}』へ移管！（反発+${blDelta}）`;
    pushInbox({ category: 'reform', priority: 'normal', title: `【管轄移管】${node.short} → ${newParent.short}`, summary: msg, body: msg });
    return { ok: true, msg };
  }

  // 起点ノードから大老本部（tairou）まで、現在の動的 parent 配線を辿ってルート配列を生成！
  function buildChainToRoot(startNodeId) {
    const chain = [];
    let cur = getNode(startNodeId);
    const visited = new Set();
    while (cur && !visited.has(cur.id)) {
      visited.add(cur.id);
      chain.push(cur.id);
      if (cur.id === 'tairou' || !cur.parent) break;
      cur = getNode(cur.parent);
    }
    return chain;
  }

  // 部署個別リカバリー（下役増員・徹夜処理・握り潰し）
  function expandNodeStaff(nodeId) {
    const node = getNode(nodeId);
    if (!node) return { ok: false, msg: '不明' };
    const lv = node.staffLv || 0;
    if (lv >= 3) return { ok: false, msg: '下役は最大（Lv.3）です' };
    const cost = 75 + lv * 45;
    if (!canAfford(cost)) return { ok: false, msg: `増員費不足（${cost}両）` };
    spendMoney(cost);
    node.staffLv = lv + 1;
    recalcAllCapacities();
    if (window.GameAudio) GameAudio.playBuild();
    return { ok: true, msg: `${node.short}の下役を増員（Lv.${node.staffLv}：基礎容量+5枚）` };
  }

  function emergencyOvertime(nodeId) {
    const node = getNode(nodeId);
    if (!node || node.queue <= 0) return { ok: false, msg: '滞留書類はありません' };
    if (!canAfford(35)) return { ok: false, msg: '手当費不足（35両）' };
    spendMoney(35);
    const cleared = Math.max(4, Math.ceil(node.queue * 0.6));
    node.queue = Math.max(0, node.queue - cleared);
    node.overloaded = node.queue > 2;
    state.backlash = Math.min(100, state.backlash + 3);
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true, msg: `${node.short}で緊急徹夜処理！ 滞留${cleared}枚を一掃（反発+3）` };
  }

  function shredNodeQueue(nodeId) {
    const node = getNode(nodeId);
    if (!node || node.queue <= 0) return { ok: false, msg: '滞留書類はありません' };
    const dumped = node.queue;
    node.queue = 0; node.overloaded = false;
    state.commonerMood = Math.max(0, state.commonerMood - 6);
    state.edoSecurity = Math.max(0, state.edoSecurity - 4);
    if (window.GameAudio) GameAudio.playPaper();
    return { ok: true, msg: `${node.short}の滞留${dumped}枚を握り潰し（庶民-6・江戸治安-4）` };
  }

  // === 3段階技術パイプライン ＆ 木のブランコ自動ポップアップ（施行 vs 握り潰し） ===
  function startSurvey(policyId) {
    const pol = GameData.POLICIES.find(p => p.id === policyId);
    const pt = state.policyTech[policyId];
    if (!pol || !pt || pt.phase !== 'locked') return { ok: false, msg: '調査不可' };
    if ((pol.requiresFullOpen || pol.id === 'patent_law' || pol.id === 'modern_army') && state.openState !== 'unequal' && state.openState !== 'equal') {
      return { ok: false, msg: `🔒 ${pol.name}は全面開国後に調査可能です（浦賀開放・オランダ国債でも鎖国中は不可）` };
    }
    if (pol.requiresOpen && state.openState === 'sakoku' && !state.dutchBondBought) {
      return { ok: false, msg: '🔒 鎖国中はオランダが技術を出し惜しみ中！（浦賀開放・開国・またはオランダ国債引受が必要）' };
    }
    if (!canAfford(pol.surveyCost)) return { ok: false, msg: `調査費不足（${pol.surveyCost}両）` };
    spendMoney(pol.surveyCost);
    pt.phase = 'surveying'; pt.progress = 0;
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true };
  }

  function startTest(policyId) {
    const pol = GameData.POLICIES.find(p => p.id === policyId);
    const pt = state.policyTech[policyId];
    if (!pol || !pt || pt.phase !== 'surveyed') return { ok: false, msg: '先に海外調査を完了してください' };
    if (!state.builtBypasses.kaiseisho) return { ok: false, msg: '🔒 既存組織に実験場がありません！ 『開成所』を新設してください' };
    if (!getOfficialAt('kaiseisho')) return { ok: false, msg: '開成所が空席です！' };
    if (!canAfford(pol.testCost)) return { ok: false, msg: `実験費不足（${pol.testCost}両）` };
    spendMoney(pol.testCost);
    pt.phase = 'testing'; pt.progress = 0;
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true };
  }

  function issuePolicy(policyId) {
    if (state.completedPolicies[policyId] === 'success') return { ok: false, msg: '完全実装済み' };
    if (state.activePolicyRuns.some(r => r.policyId === policyId)) return { ok: false, msg: '稟議下降中' };
    const pol = GameData.POLICIES.find(p => p.id === policyId);
    const pt = state.policyTech[policyId];
    if (!pol || !pt || pt.phase !== 'ready') return { ok: false, msg: '実用化テスト未完了' };
    if (pol.id === 'lift_ship_ban' && state.openState === 'sakoku' && !state.dutchBondBought) {
      return { ok: false, msg: '🔒 鎖国中は大型蒸気船の造船ノウハウ不足！（浦賀開放・開国・またはオランダ国債引受で解禁）' };
    }
    if (pol.id === 'ezo_survey' && !state.ezoThreatDetected) {
      return { ok: false, msg: '🔒 北方の異常未検知（幕閣：「北の果てに金を使う理由がない」／1845年以降または露圧力35%以上で解禁）' };
    }
    if (pol.id === 'treaty_revision') {
      const missing = checkTreatyRevisionRequirements();
      if (missing.length > 0) return { ok: false, msg: `🔒 条件不足：${missing[0]}` };
    }
    if (!canAfford(pol.cost)) return { ok: false, msg: `予算不足（${pol.cost}両）` };
    spendMoney(pol.cost);

    // ★改革方針の決裁ルートも現在の動的配線（node.parent）を逆順に辿る！（管轄移管でポンコツ老中を迂回できる！）
    let leafId = 'kinza';
    if (pol.line === 'fin') leafId = state.builtBypasses.tokkyo ? 'tokkyo' : 'kinza';
    else if (pol.line === 'dip') leafId = state.builtBypasses.gaikoku ? 'gaikoku' : (state.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : 'dejima');
    else if (pol.line === 'dom') leafId = state.builtBypasses.kobusho ? 'kobusho' : 'dejima';
    else leafId = state.builtBypasses.kaiseisho ? 'kaiseisho' : 'tenmon';

    const route = buildChainToRoot(leafId).reverse();
    if (route[0] !== 'tairou') route.unshift('tairou');

    // ★案B：定期大評定中の発令＝正式起案（反発0・初期歪み-4優遇）／ 通常時の発令＝緊急上程（反発+4・帯域+2）
    const isFormalCouncil = !!(state.councilActive && state.councilPersonnelUnlocked);
    if (!isFormalCouncil) {
      state.backlash = Math.min(100, state.backlash + 4);
      const firstLineNode = getNode(route[1]);
      if (firstLineNode) { firstLineNode.queue = Math.min(40, firstLineNode.queue + 2); firstLineNode.overloaded = firstLineNode.queue > 2; }
    }

    const runId = policyRunSeq++;
    state.activePolicyRuns.push({
      id: runId, policyId: pol.id, name: pol.name, route, stepIndex: 0, distortion: isFormalCouncil ? -4 : 0,
      lastPost: '大老', lastPhrase: '', lastWasClean: true,
      involvedIds: [],
      steps: [{
        stage: isFormalCouncil ? '大評定・正式起案' : '大老の緊急上程',
        actor: '現代脳・大老（あなた）', officialId: null, text: pol.intent, phrase: '', delta: 0,
        fixLabel: isFormalCouncil ? '大評定正式起案 -4' : ''
      }]
    });
    spawnPacket('ord', route[0], route[1], 'down', runId);
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true, isFormalCouncil };
  }

  // === 案C：開始直後の強制曲解ミニチュートリアル（1回だけ「このゲームのヤバさ」を実体験！） ===
  function startIntroTutorial() {
    if (!state || state.tutorialDone) return;
    state.activePopup = {
      id: 'tutorial_step1',
      title: '【大老就任・最初の稟議】勝手掛老中・水野忠邦よりご挨拶',
      body: '「大老殿、ご就任おめでとうございます！ さっそく最初の方針をご指示ください。まずは手始めに、商売を盛んにして国を富ませる案などいかがでしょう？」',
      choices: [
        {
          label: '[A] 広く民間から出資を募る「株式会社制度」を導入しよう（無料体験）',
          apply: () => { launchTutorialPolicy('株式会社制度の導入', '広く民間から出資を募り、造船・製鉄などの近代産業を成長させる。'); return '最初の方針『株式会社制度の導入』を組織図へ流した！ 書類の動きを見守ろう…'; }
        },
        {
          label: '[B] 独占を廃して「自由競争」を促し、新興商人を育てよう（無料体験）',
          apply: () => { launchTutorialPolicy('自由競争・新興商人の育成', '旧来の特権を廃し、誰でも自由に商売へ参入できる開かれた市場を作る。'); return '最初の方針『自由競争・新興商人の育成』を組織図へ流した！ 書類の動きを見守ろう…'; }
        },
        {
          label: '⏭ チュートリアルをスキップしてすぐ1840年本編を始める',
          apply: (s) => { s.tutorialDone = true; return 'チュートリアルをスキップし、1840年1月の執務を開始した！'; }
        }
      ]
    };
  }

  function launchTutorialPolicy(title, intent) {
    const route = ['tairou', 'roju_fin', 'kanjo', 'kinza'];
    const runId = policyRunSeq++;
    state.activePolicyRuns.push({
      id: runId, policyId: '__tutorial__', isTutorial: true, name: title, route, stepIndex: 0, distortion: 0,
      lastPost: '大老', lastPhrase: '', lastWasClean: true,
      involvedIds: [],
      steps: [{ stage: '大老の元案', actor: '現代脳・大老（あなた）', officialId: null, text: intent, phrase: '', delta: 0, fixLabel: '' }]
    });
    spawnPacket('ord', route[0], route[1], 'down', runId);
    if (window.GameAudio) GameAudio.playStamp();
  }

  function launchTenpoSpecialRun() {
    const route = ['tairou', 'roju_fin', 'machi', 'kanjo', 'machi'];
    const runId = policyRunSeq++;
    state.activePolicyRuns.push({
      id: runId, policyId: '__tenpo__', isTenpoSpecial: true, name: '天保の改革（現場さじ加減運用）', route, stepIndex: 0, distortion: 0,
      lastPost: '大老', lastPhrase: '', lastWasClean: true,
      involvedIds: [],
      steps: [{ stage: '大老の元案', actor: '現代脳・大老（あなた）', officialId: null, text: '水野老中の天保の改革案を、江戸町民の暮らしを壊さぬよう南町奉行のさじ加減で柔軟に運用せよ。', phrase: '', delta: 0, fixLabel: '' }]
    });
    spawnPacket('ord', route[0], route[1], 'down', runId);
    if (window.GameAudio) GameAudio.playStamp();
  }

  // 履歴書属性（出身×学派：19世紀洋学バイアス含む）による多段曲解！
  function advancePolicyRun(runId) {
    const idx = state.activePolicyRuns.findIndex(r => r.id === runId);
    if (idx === -1) return;
    const run = state.activePolicyRuns[idx];
    const pol = run.isTutorial
      ? { id: '__tutorial__', name: run.name, successName: run.name, halfName: '御用株仲間・冥加金強化令', failName: '御用株仲間・冥加金強化令', biasTexts: {} }
      : (run.isTenpoSpecial
        ? { id: '__tenpo__', name: run.name, successName: '遠山の桜吹雪・粋な天保骨抜き令', halfName: '遠山の桜吹雪・粋な天保骨抜き令', failName: '天保・遠山骨抜き＆鳥居過料取り立て令', biasTexts: {} }
        : GameData.POLICIES.find(p => p.id === run.policyId));

    run.stepIndex++;
    const currentNodeId = run.route[run.stepIndex];
    const node = getNode(currentNodeId);
    const off = getOfficialAt(currentNodeId);

    let delta = 0, comment = '', phrase = '', actorName = '', offId = null, isClean = false, fixLabel = '';
    if (run.isTutorial) {
      offId = off ? off.id : null;
      if (off) run.involvedIds.push(off.id);
      actorName = off ? `${node.short}：${off.name}（${GameData.ORIGINS[off.origin].label} / ${GameData.SCHOOLS[off.school].label}）` : node.short;
      if (run.stepIndex === 1) {
        delta = 18;
        comment = '「商売を盛んにせよ？ 大名家の威信に関わるゆえ、まずは御三家と譜代大名から出資させる『譜代出資講』に整えよ！」';
        phrase = '譜代大名の出資講';
      } else if (run.stepIndex === 2) {
        delta = 22;
        comment = '「勝手掛老中殿の『譜代大名の出資講』……ふふ、つまり大店に独占権を売る“株仲間”を強化し、冥加金（賄賂）を増額すれば財政も潤いますな！」';
        phrase = '株仲間強化＆冥加金増額';
      } else {
        delta = 20;
        comment = '「勘定奉行様の『株仲間強化＆冥加金増額』……つまり“ショバ代を払わぬ新興商人を叩き潰せ”という暗号ですな！ お任せください！」';
        phrase = '新興商人の締め出し';
      }
    } else if (run.isTenpoSpecial) {
      offId = off ? off.id : null;
      if (off) run.involvedIds.push(off.id);
      actorName = off ? `${node.short}：${off.name}（${GameData.ORIGINS[off.origin].label} / ${GameData.SCHOOLS[off.school].label}）` : node.short;
      if (run.stepIndex === 1) {
        delta = 18;
        comment = '「贅沢品・芝居小屋・株仲間をすべて厳禁とし、江戸の風紀を根底から引き締めよ！ 妥協は一切許さぬ！」';
        phrase = '徹底緊縮・芝居と贅沢の厳禁';
      } else if (run.stepIndex === 2) {
        delta = 0;
        run.distortion = Math.max(0, run.distortion - 10);
        fixLabel = '遠山流・粋な骨抜き -10';
        comment = '「水野老中殿の『徹底緊縮』の御意向を重んじつつ……“江戸の華たる芝居小屋は浅草猿若町へ移すだけで存続させ、町人の暮らしは守る”という粋な細則に整えましょう！」';
        phrase = '浅草移転で芝居存続（遠山の骨抜き）';
      } else if (run.stepIndex === 3) {
        delta = 26;
        comment = '「遠山殿の『浅草移転で芝居存続』だと！？ 甘すぎる！ 私の密偵（妖怪の手勢）で浅草の芝居茶屋と贅沢町人を片っ端から摘発し、過料（罰金）を幕府と私の懐へガッツリ吸い上げてやろう！」';
        phrase = '妖怪・鳥居の過料取り立て地獄';
      } else {
        delta = 0;
        isClean = true;
        run.distortion = 0;
        actorName = '浅草現場：謎の遊び人・金さん ＆ 八丁堀同心衆';
        fixLabel = '🌸 桜吹雪で一件落着！ -34';
        comment = '「浅草の芝居茶屋で無茶な過料をゆする鳥居の密偵へ、謎の遊び人が片肌脱いで乱入！ 『この桜吹雪が目に入らぬか！ これにて一件落着！』と密偵を痛快成敗し、江戸町民の暮らしを守り抜いた！」';
        phrase = '桜吹雪で一件落着（大逆転！）';
      }
    } else if (currentNodeId === 'gosanke_council') {
      offId = off ? off.id : null;
      if (off) run.involvedIds.push(off.id);
      const h = off ? off.hidden : null;
      const chairMod = h
        ? Math.round((h.edoOs - 5) * 0.7 + (h.greed - 4) * 0.5 - (h.skill - 6) * 0.7) + (off.school === 'ritsuryo2' ? -3 : (off.school === 'rangaku' || off.school === 'eigaku' ? -1 : 0))
        : 0;
      delta = Math.max(3, Math.min(14, 8 + chairMod));
      actorName = `御三家合議所：${off ? off.name : '尾張・紀伊・水戸三家'}`;
      comment = `「御三家合議所にて議長・${off ? off.name : '三家代表'}が協議を取りまとめ……『徳川宗家の格式と先例を損ねぬよう慎重に』と守旧の付帯条件を付けた！（議長調整により歪み+${delta}）」`;
      phrase = '御三家の守旧付帯条件';
    } else if (currentNodeId === 'daimyo_diet') {
      offId = off ? off.id : null;
      if (off) run.involvedIds.push(off.id);
      const h = off ? off.hidden : null;
      const chairMod = h
        ? Math.round((h.edoOs - 5) * 0.7 + (h.greed - 4) * 0.5 - (h.skill - 6) * 0.7) + (off.school === 'ritsuryo2' ? -3 : (off.school === 'rangaku' || off.school === 'eigaku' ? -1 : 0))
        : 0;
      delta = Math.max(4, Math.min(16, 10 + chairMod));
      const loyalGain = (h && h.skill >= 7) ? 3 : 2;
      actorName = `大名議会：${off ? off.name : '諸藩代表議会'}`;
      comment = `「大名議会にて議長・${off ? off.name : '諸藩代表'}のもと激論＆根回し……『諸藩の利害を折衷する妥協修正案』を多数決で可決した！（議長調整により歪み+${delta}・諸藩親幕+${loyalGain}）」`;
      phrase = '大名議会の折衷修正案';
      state.domains.forEach(d => { d.loyalty = Math.min(100, d.loyalty + loyalGain); });
    } else if (!off) {
      delta = 38; actorName = `${node.short}（空席！）`;
      comment = `「責任者不在のため、${run.lastPost}の『${run.lastPhrase || pol.name}』を下役が前例丸写しで処理した…」`;
      phrase = '責任者不在の前例丸写し';
    } else {
      offId = off.id;
      run.involvedIds.push(off.id);
      actorName = `${node.short}：${off.name}（${GameData.ORIGINS[off.origin].label} / ${GameData.SCHOOLS[off.school].label}）`;
      const h = off.hidden;
      // 江戸OS度・利権欲・左遷恨み ＋ 開国後の19世紀洋学(英式・仏式・独式)は帝国主義バイアスが必ず乗る（ただし条約改正外交では専門家として軽減！）
      const isWestSch = off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'doitsugaku' || off.school === 'eifutsu';
      const nineteenthBias = isWestSch
        ? (pol.id === 'treaty_revision' ? (h.autonomy >= 7 ? 5 : 3) : (h.autonomy >= 7 ? 12 : 8))
        : 0;
      const rawDistort = (h.edoOs * 2.6 + h.greed * 1.8 - h.skill * 1.4 - state.techLevel * 0.12) + (off.grudge || 0) * 8 + nineteenthBias + (node.overloaded ? 10 : 0);
      delta = Math.max(0, Math.round(rawDistort));

      // 17〜19C蘭学OSの「歴史的限界」：鎖国中（かつ低技術水準）の間、高度近代制度は通常ルートでは完全現代化できず半曲解止まり！
      const advancedPols = ['ringi_format', 'double_entry', 'joint_stock', 'currency_reform', 'modern_army', 'telegraph_clock', 'patent_law'];
      const eraCapped = (delta <= 6 && advancedPols.includes(pol.id) && (state.openState === 'sakoku' || state.techLevel < 35));
      if (eraCapped) delta = 8;

      // 奇跡の和風ローカライズが直前のステップまでに発動していれば、完成度の高さで後続の歪みを半減！（「これは手が出しにくいな…」）
      const miracleShielded = !!run.miracleTriggered && delta > 0;
      if (miracleShielded) {
        delta = Math.max(0, Math.round(delta * 0.5));
      }

      // 伝言ゲーム曲解エンジンで「前の人の言い換え」を受けた階層別セリフ＋軌道修正効果を解決！
      const relay = GameData.resolveRelayStep(pol, node, off, run.stepIndex, run.lastPost, run.lastPhrase, run.lastWasClean, delta, eraCapped);
      comment = relay.text;
      phrase = relay.phrase;
      isClean = relay.isClean;
      fixLabel = relay.fixLabel || '';
      if (miracleShielded && !fixLabel && delta > 0) {
        fixLabel = '🛡 奇跡案に手が出せず歪み半減';
      }
      if (fixLabel && (fixLabel.includes('奇跡') || fixLabel.includes('ウルトラC') || fixLabel.includes('律令v2.0'))) {
        run.miracleTriggered = true;
      }
      if (isClean && relay.distortAdjust < 0) {
        // 和風ローカライズ奇跡など意図通りへ逆転着地したステップは自身歪み0にする
        delta = 0;
      }
      if (relay.distortAdjust < 0) {
        run.distortion = Math.max(0, run.distortion + relay.distortAdjust);
      }
      if (relay.backlashDelta) {
        state.backlash = Math.min(100, state.backlash + relay.backlashDelta);
      }
    }

    run.distortion += delta;
    if (off && delta > 0) {
      if (!state.officialDistortionMap) state.officialDistortionMap = {};
      const cur = state.officialDistortionMap[off.id] || { name: off.name, totalDelta: 0 };
      cur.totalDelta += delta;
      state.officialDistortionMap[off.id] = cur;
    }
    run.lastPost = node.short;
    run.lastPhrase = phrase;
    run.lastWasClean = isClean;
    run.steps.push({ stage: `第${run.stepIndex}決裁`, actor: actorName, officialId: offId, text: comment, phrase, delta, fixLabel });

    if (run.stepIndex < run.route.length - 1) {
      spawnPacket('ord', currentNodeId, run.route[run.stepIndex + 1], 'down', run.id);
    } else {
      // ★決裁完了！ 累積歪み＋最終アンカー判定（条約改正は前提6条件クリア済みのため累積歪み14以下で対等外交達成！）
      let grade = 'success', resultTitle = pol.successName;
      const lastStep = run.steps[run.steps.length - 1];
      const miracleEscaped = !!run.miracleTriggered && run.distortion < 16 && (!lastStep || lastStep.delta <= 10);
      const treatySuccess = pol.id === 'treaty_revision' && (run.distortion - (state.modernLawBuilt ? 4 : 0)) <= 14;
      if (run.distortion >= 52) {
        grade = 'fail'; resultTitle = pol.failName;
      } else if (!miracleEscaped && !treatySuccess && (run.distortion >= 24 || !run.lastWasClean || (lastStep && lastStep.delta >= 7))) {
        grade = 'half';
        // 最終決裁者が国学流・独自折衷などで別ワードへ着地させた場合は、固定のhalfName（19C蘭学バイアス等）との矛盾を防ぐため最終変換ワードを採用
        if (lastStep && lastStep.fixLabel && lastStep.fixLabel.includes('国学') && lastStep.phrase) {
          resultTitle = `${lastStep.phrase}（国学折衷）`;
        } else {
          resultTitle = pol.halfName;
        }
      }

      const decObj = {
        id: run.id, policyId: pol.id, isTutorial: !!run.isTutorial, isTenpoSpecial: !!run.isTenpoSpecial, policyName: pol.name,
        grade, distortion: run.distortion, resultTitle,
        involvedIds: run.involvedIds, steps: run.steps
      };
      if (state.pendingDecision) {
        if (!Array.isArray(state.pendingDecisionQueue)) state.pendingDecisionQueue = [];
        state.pendingDecisionQueue.push(decObj);
      } else {
        state.pendingDecision = decObj;
      }
      state.activePolicyRuns.splice(idx, 1);
      if (window.GameAudio) {
        if (grade === 'success') GameAudio.playKabukiFanfare();
        else if (grade === 'half') GameAudio.playShamisenOchi();
        else GameAudio.playBlancoFail();
      }
    }
  }

  // 木のブランコ自動ポップアップの究極二択（'enact': このまま施行 / 'shred': 怒りの握り潰し）
  function decidePolicy(action) {
    const dec = state.pendingDecision;
    if (!dec) return;
    state.pendingDecision = (state.pendingDecisionQueue && state.pendingDecisionQueue.length > 0)
      ? state.pendingDecisionQueue.shift()
      : null;

    if (action === 'shred') {
      state.shredCount = (state.shredCount || 0) + 1;
    }

    if (dec.isTutorial) {
      state.tutorialDone = true;
      if (action === 'shred') {
        state.backlash = Math.min(100, state.backlash + 12);
        addDualLog('着任初の法度『御用株仲間・冥加金強化令』を大老が怒りの握り潰し。', '曲解に激怒した大老が法度を白紙化（保守反発+12）。ここから30年の戦いが始まった。');
        if (window.GameAudio) GameAudio.playAlert();
      } else {
        addMoney(60);
        state.commonerMood = Math.max(0, state.commonerMood - 6);
        addDualLog('着任初の法度『御用株仲間・冥加金強化令』を妥協して施行。', '曲解された株仲間令を呑み込み幕府金庫+60両を得たが、江戸の庶民支持-6。');
        if (window.GameAudio) GameAudio.playWarning();
      }
      state.activePopup = {
        id: 'tutorial_finale',
        title: '……お分かりいただけただろうか。',
        body: 'この時代の人間は、あなたの言葉をそのまま理解しません。<br/><br/>組織図の配線（<strong>管轄移管・直轄バイパス</strong>）を書き換え、<strong>定期大評定</strong>で人を選び、怪しい役人へ<strong>閻魔帳タグ</strong>を貼り、時には妥協し、時には握り潰しながら――1870年までの30年間を生き延びてください！',
        choices: [{ label: '理解した！ 1840年1月・大政本番スタート ▶', apply: () => '大政稟議・1840年本編スタート！' }]
      };
      saveIronman();
      return;
    }

    if (dec.isTenpoSpecial) {
      if (action === 'shred') {
        state.backlash = Math.min(100, state.backlash + 14);
        state.commonerMood = Math.min(100, state.commonerMood + 6);
        addDualLog('天保の改革（現場運用案）を大老の独断で握り潰し。', '鳥居耀蔵の過料取り立てに激怒した大老が法度を白紙化！（保守反発+14・庶民支持+6）');
        pushInbox({ category: 'blanco', priority: 'urgent', title: '【握り潰し】鳥居の過料取り立て令を却下！', summary: '保守反発+14・江戸の庶民支持+6！', body: '妖怪・鳥居の暴走を止めた！', urgent: true });
        if (window.GameAudio) GameAudio.playAlert();
      } else {
        addMoney(60);
        state.backlash = Math.max(0, state.backlash - 4);
        state.commonerMood = Math.min(100, state.commonerMood + 12);
        state.edoSecurity = Math.min(100, state.edoSecurity + 10);
        addDualLog('法度『遠山の桜吹雪・粋な天保骨抜き令』を施行。', '鳥居耀蔵の密偵を謎の遊び人・金さんが痛快成敗！ 金庫+60両・庶民支持+12・江戸治安+10・反発-4の大逆転プラス着地！');
        pushInbox({ category: 'blanco', priority: 'urgent', title: '【一件落着！】遠山の桜吹雪・粋な天保骨抜き令', summary: '金庫+60両・庶民+12・江戸治安+10・反発-4！（※鳥居耀蔵の横暴は閻魔帳へ！）', body: '鳥居の密偵を成敗し江戸の粋を守り抜いた！', urgent: true });
        if (window.GameAudio) GameAudio.playSuccess();
      }
      saveIronman();
      return;
    }

    if (action === 'shred') {
      // 怒りの握り潰し：関係派閥のメンツ丸潰れで反発+16＆白紙化！
      state.backlash = Math.min(100, state.backlash + 16);
      // 独断性の高い担当者がいると勝手に既成事実化するブラックユーモア！
      const rogue = dec.involvedIds.map(id => state.officials.find(o => o.id === id)).find(o => o && o.hidden.autonomy >= 9);
      let msg = `『${dec.resultTitle}』を怒りの握り潰し！ 白紙に戻したが、関係老中・奉行のメンツが潰れ保守反発+16！`;
      if (rogue && dec.grade !== 'success') {
        applyPolicyEffect(dec.policyId, 'fail');
        msg = `握り潰したはずが、独断性の高い${rogue.name}が「お上の本音は別にある」と現場で既成事実化してしまった！（反発+16）`;
      }
      addDualLog(`方針『${dec.policyName}』を大老の独断で差し戻し・白紙化。`, msg);
      pushInbox({ category: 'blanco', priority: 'urgent', title: `【握り潰し】『${dec.resultTitle}』を却下！`, summary: msg, body: msg, urgent: true });
      if (window.GameAudio) GameAudio.playAlert();
    } else {
      // このまま施行！
      if (dec.grade === 'success') state.completedPolicies[dec.policyId] = 'success';
      else if (state.completedPolicies[dec.policyId] !== 'success') state.completedPolicies[dec.policyId] = dec.grade;

      // 改革の方向性による洋学（英式 vs 仏式）アクセス流入シフト
      if (state.openState === 'unequal' || state.openState === 'equal') {
        if (dec.policyId === 'joint_stock' || dec.policyId === 'patent_law' || dec.policyId === 'double_entry') shiftWesternInfluence(10, 0);
        else if (dec.policyId === 'modern_army' || dec.policyId === 'ringi_format') shiftWesternInfluence(0, 10);
      }

      // 「諸大名対抗・箱根駅伝」が経由・施行されたら毎年開催フラグをON（各藩の軍事力順位がバレる！）
      if (Array.isArray(dec.steps) && dec.steps.some(st => st.phrase && st.phrase.includes('箱根駅伝'))) {
        state.hakoneEkidenActive = true;
        addDualLog('毎年正月の『諸大名対抗・箱根駅伝』が正式開催決定！', '通信高速化のはずが駅伝大会になったが、各藩の足軽（＝軍事力）の順位だけは勢力図で丸裸になった！');
      }

      // 江戸ウルトラC（奇跡の和風ローカライズ）が発動し、最終的にも「✅ 意図通り（success）」で着地した改革のみ実績として記録！
      const miracleStep = dec.grade === 'success' && Array.isArray(dec.steps)
        ? dec.steps.find(st => st.fixLabel && (st.fixLabel.includes('奇跡') || st.fixLabel.includes('ウルトラC') || st.fixLabel.includes('律令v2.0')))
        : null;
      if (miracleStep) {
        if (!Array.isArray(state.miraclePolicies)) state.miraclePolicies = [];
        if (!state.miraclePolicies.some(m => m.policyId === dec.policyId)) {
          const cleanLabel = miracleStep.fixLabel.replace(/^[^\u3040-\u30ff\u4e00-\u9fffA-Za-z0-9]+/, '').replace(/[！!]+$/, '');
          state.miraclePolicies.push({
            policyId: dec.policyId,
            policyName: dec.policyName,
            label: cleanLabel || dec.resultTitle,
            year: state.year
          });
          // 鎖国中に1個目の江戸ウルトラCを達成した際の微かな予兆ログ
          if (state.openState !== 'unequal' && state.openState !== 'equal' && state.miraclePolicies.length === 1) {
            pushInbox({
              category: 'reform', priority: 'normal',
              title: '【城内の囁き】和風ローカライズ改革への注目',
              summary: `『${cleanLabel || dec.resultTitle}』の成功を受け、城内で「西洋の猿真似より、古来の知恵を活かした方が上手く回るのでは？」という声が上がり始めました。御簾の奥の上様も関心を寄せているようです……（鎖国中に和風奇跡をもう1件達成すると？）。`,
              body: '和風ローカライズ奇跡は開国時点での達成数が2件以上になると、開国後の特別な御前問答に繋がります。'
            });
          }
        }
      }

      const effectDesc = applyPolicyEffect(dec.policyId, dec.grade);
      const badge = dec.grade === 'success' ? '✅ 意図通り' : (dec.grade === 'half' ? '⚠ 19C曲解' : '💥 木のブランコ');
      const dispDistort = Math.max(0, dec.distortion);
      state.policyReports.unshift({ ...dec, distortion: dispDistort, year: state.year, month: state.month, effectDesc });
      addDualLog(`法度『${dec.resultTitle}』を正式施行。`, `元案『${dec.policyName}』が歪み${dispDistort}で${badge}化。${effectDesc}`);
      pushInbox({ category: 'blanco', priority: dec.grade === 'fail' ? 'urgent' : 'normal', title: `【施行】${badge} → 『${dec.resultTitle}』`, summary: effectDesc, body: effectDesc, reportId: dec.id, urgent: dec.grade === 'fail' });
      if (window.GameAudio) { dec.grade === 'success' ? GameAudio.playSuccess() : GameAudio.playWarning(); }
    }
    saveIronman();
  }

  function applyPolicyEffect(policyId, grade) {
    if (policyId === 'ringi_format') {
      if (grade === 'success') { state.uiFormatUnlocked = true; recalcAllCapacities(); return '【UI進化】帳票の重要度フィルタ＆要点抽出解放、全部署容量+20%！'; }
      if (grade === 'half') { state.uiFormatUnlocked = true; return '帳票フィルタ解放（容量は据え置き）。'; }
      state.nodes.forEach(n => { n.queue += 2; }); return 'ハンコ12連打地獄に曲解！ 全部署で滞留発生！';
    }
    if (policyId === 'double_entry') {
      if (grade === 'success' || grade === 'half') { state.uiEconomyUnlocked = true; state.reportedTreasury = state.treasury; addMoney(grade === 'success' ? 90 : 30); return '【UI進化】実質GDP・実測財政（赤線）＆歳入歳出内訳が開示！'; }
      state.reportedTreasury += 180; state.treasury -= 50; return '大本営発表台帳に曲解！ 見かけの黒字だけ増えた…。';
    }
    if (policyId === 'joint_stock') {
      if (grade === 'success') { state.realProduction += 360; addMoney(140); state.commonerMood = Math.min(100, state.commonerMood + 8); return '近代株式会社成立！ 実質生産力+360・税収増！'; }
      if (grade === 'half') { state.realProduction += 200; state.backlash = Math.min(100, state.backlash + 8); return '東インド会社型の国策独占商社が爆誕（生産+200だが反発+8）。'; }
      state.realProduction = Math.max(100, state.realProduction - 80); state.commonerMood = Math.max(0, state.commonerMood - 12); return '特権株仲間＆御用金に曲解！ 庶民の不満爆発！';
    }
    if (policyId === 'currency_reform') {
      if (grade === 'success') { state.currencyReformed = true; state.ricePrice = Math.min(state.ricePrice, 1.12); state.inflation = Math.max(4, state.inflation - 16); return '【経済革新】新貨条例確立！ 米価暴騰＆開国インフレを構造的に鎮静化！'; }
      if (grade === 'half') { state.ricePrice = Math.max(0.85, state.ricePrice - 0.30); return '万延小判の応急改鋳に成功。'; }
      state.ricePrice = Math.min(2.9, state.ricePrice + 0.35); return '悪貨乱造でハイパーインフレ発生！';
    }
    if (policyId === 'modern_army') {
      if (grade === 'success') { state.militaryPower += 35; state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 8); }); return '近代洋式常備軍創設！ 軍事力+35・外圧抑止！'; }
      if (grade === 'half') { state.militaryPower += 20; state.domains.forEach(d => { if (d.group === 'tozama') d.hiddenArmy += 10; }); return '大名の領軍を残したドイツ帝国型連邦軍に曲解（薩長の軍備も強化！）。'; }
      spendMoney(60); return '見栄えだけの洋装パレード隊が完成（予算浪費）。';
    }
    if (policyId === 'telegraph_clock') {
      if (grade === 'success') { state.canPause = true; state.telegraphFull = true; recalcAllCapacities(); return '【UI進化】ついに「戦術ポーズ（Space）」解放！＆全部署処理容量+35%！'; }
      if (grade === 'half') { state.canPause = true; return '【部分進化】「戦術ポーズ（Space）」解放！（※処理容量+35%は完全実装時のみ）'; }
      spendMoney(60); return '電報を飛脚が運ぶ謎運用が完成…。ポーズ未解放！';
    }
    if (policyId === 'patent_law') {
      if (grade === 'success') { state.patentUnlocked = true; state.techLevel = Math.min(100, state.techLevel + 12); state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 12); }); return '国際特許法宣言！ 列強商人派閥が狼狽＆外圧大幅低下！'; }
      if (grade === 'half') { state.patentUnlocked = true; return 'ウィーン体制型の勢力圏協定に曲解されたが、一応の国際法枠組みを獲得。'; }
      state.commonerMood = Math.max(0, state.commonerMood - 8); return 'お上への珍品献上・お墨付き制度に曲解された…。';
    }
    if (policyId === 'ezo_survey') {
      if (grade === 'success') { state.ezoSurveyed = true; state.realProduction += 180; const ru = state.powers.find(p => p.id === 'ru'); if (ru) ru.pressure = Math.max(5, ru.pressure - 22); return '【北方防衛】蝦夷地測量＆防衛線確立！ ロシア南下を強力に抑止！'; }
      if (grade === 'half') { state.ezoSurveyed = true; return '箱館周辺の限定警備に留まった。'; }
      return '国学派の「ひのもと定義論争」で1年溶かした…。ロシア南下継続！';
    }
    if (policyId === 'lift_ship_ban') {
      if (grade === 'success') { state.shipBanLifted = true; state.militaryPower += 28; state.realProduction += 200; state.domains.forEach(d => { if (d.group === 'tozama') d.hiddenArmy += 14; }); return '大船建造解禁！ 海軍力+28＆海運生産+200（※薩長も軍艦購入開始！）'; }
      if (grade === 'half') { state.militaryPower += 12; return '幕府限定の帆船建造に留まった。'; }
      spendMoney(50); return '荷船に大砲を載せた沈没船団が完成…。';
    }
    if (policyId === 'railroad') {
      if (grade === 'success') { state.railroadBuilt = true; state.realProduction += 320; state.controlRate = Math.min(100, state.controlRate + 8); recalcAllCapacities(); return '東海道蒸気鉄道開通！ 実質生産力+320・制御率+8・全部署容量+15%！'; }
      if (grade === 'half') { state.realProduction += 160; state.controlRate = Math.min(100, state.controlRate + 4); return '箱根関所の手形改め付き鉄道が完成（生産+160・制御+4）。'; }
      spendMoney(80); state.backlash = Math.min(100, state.backlash + 8); return '沿線の土地転がしと駕籠かき一揆で建設が頓挫した…。';
    }
    if (policyId === 'modern_law') {
      if (grade === 'success') {
        state.modernLawBuilt = true;
        state.commonerMood = Math.min(100, state.commonerMood + 10);
        state.powers.forEach(p => { if (p.perceptionIdx < 4) p.perceptionIdx = Math.min(4, p.perceptionIdx + 1); p.pressure = Math.max(5, p.pressure - 10); });
        return '大足高法典・近代司法確立！ 全列強の対日認識UP・条約改正の歪み-4ボーナス＆庶民+10！';
      }
      if (grade === 'half') { state.modernLawBuilt = true; state.commonerMood = Math.min(100, state.commonerMood + 4); state.backlash = Math.min(100, state.backlash + 6); return '全国民帯刀令に曲解されたが一応の法典整備（条約改正の歪み-4・反発+6）。'; }
      state.backlash = Math.min(100, state.backlash + 10); state.edoSecurity = Math.max(0, state.edoSecurity - 6); return '金次第の示談金法典に曲解され市中が荒れた…。';
    }
    if (policyId === 'public_school') {
      if (grade === 'success') { state.publicSchoolBuilt = true; state.techLevel = Math.min(100, state.techLevel + 14); state.commonerMood = Math.min(100, state.commonerMood + 8); return '全国公教育網・寺子屋近代学制確立！ 技術水準+14・毎月の技術成長UP＆庶民+8！'; }
      if (grade === 'half') { state.techLevel = Math.min(100, state.techLevel + 6); state.backlash = Math.max(0, state.backlash - 4); return '四書五経・正座三時間義務教育に曲解（技術+6・保守反発-4）。'; }
      state.commonerMood = Math.max(0, state.commonerMood - 6); return '月謝高騰で豪商専用サロンと化し、庶民の反感を買った…。';
    }
    if (policyId === 'treaty_revision') {
      if (grade === 'success') { state.treatyRevised = true; state.openState = 'equal'; state.treatyPenalty = 0; state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 25); p.treatyStatus = '対等条約'; }); return '【完全独立！】不平等条約撤廃＆近代国家OSへのマイグレーション達成！'; }
      if (grade === 'half') { state.treatyPenalty = Math.max(0, state.treatyPenalty - 12); return '関税率の部分改定に成功！'; }
      spendMoney(100); return '鹿鳴館の舞踏会だけ派手な外交敗北に終わった…。';
    }
    return '完了';
  }

  // === 外交（クールダウン付き！ 連打ゲー廃止） ===
  function openUragaForDutch() {
    if (state.openState !== 'sakoku') return { ok: false, msg: 'すでに鎖国解除済みです' };
    if (!state.builtBypasses.uraga) return { ok: false, msg: '🔒 先に『浦賀奉行』を新設してください！' };
    state.openState = 'uraga_nl';
    state.backlash = Math.min(100, state.backlash + 10);
    state.treatyPenalty += 5;
    const nl = state.powers.find(p => p.id === 'nl');
    if (nl) nl.treatyStatus = '浦賀限定開放・関税優遇';
    addDualLog('浦賀港をオランダ船に限定開放。', '全面開国を粘りつつオランダの出し惜しみを緩和！ ただし攘夷派の反発+10。');
    if (window.GameAudio) GameAudio.playHyoshigi();
    saveIronman();
    return { ok: true, msg: '⚓ 浦賀をオランダへ限定開放！ 電信の先行調査＆大船建造の緩和が解禁されました！' };
  }

  // 開国後の洋学アクセス流入比率（英式 vs 仏式）をシフト＆正規化（各15〜85%の範囲）
  function shiftWesternInfluence(ukDelta, frDelta) {
    if (!state) return;
    if (!state.westernInfluence) state.westernInfluence = { uk: 50, fr: 50 };
    const nextUk = Math.max(15, Math.min(85, state.westernInfluence.uk + ukDelta - frDelta * 0.6));
    state.westernInfluence = { uk: Math.round(nextUk), fr: Math.round(100 - nextUk) };
  }

  // 開国時の「出島→貿易居留地改編 ＆ 洋学（英式・仏式）2派分岐流入」演出！
  function triggerWesternIdeologyInflow() {
    // 開国時点での「江戸ウルトラC（奇跡の和風ローカライズ）」達成数を確定記録
    if (state.miracleCountAtOpen < 0) {
      state.miracleCountAtOpen = (state.miraclePolicies || []).length;
    }

    // 1. 出島商館を「貿易居留地（横浜・長崎）」へ改編！
    const dejima = getNode('dejima');
    if (dejima && dejima.short !== '貿易居留地') {
      dejima.name = '貿易居留地（横浜・長崎）';
      dejima.short = '貿易居留地';
      dejima.baseCap = Math.max(dejima.baseCap, 13);
      dejima.desc = '開国により出島から改編された国際貿易・洋学流入の窓口。庶民・商人のアクセスから英式／仏式思想が伝播する！';
      dejima.flashTimer = 2.0;
    }

    // 2. 蘭学の逸材が英式・仏式の2派へ分岐覚醒！
    const wi = state.westernInfluence || { uk: 50, fr: 50 };
    const ukProb = wi.uk / Math.max(1, wi.uk + wi.fr);
    const awakened = [];
    for (const o of state.officials) {
      if (o.alive && !o.retired && (o.awakensToEifutsu || (o.school === 'rangaku' && o.hidden.skill >= 9 && o.hidden.edoOs <= 2))) {
        if (o.school !== 'eigaku' && o.school !== 'futsugaku') {
          // 小栗忠順は史実通り仏式中央集権派、その他は流入比率で英式／仏式へ分岐！
          const nextSch = o.id === 'oguri' ? 'futsugaku' : (Math.random() < ukProb ? 'eigaku' : 'futsugaku');
          o.school = nextSch;
          awakened.push(`${o.name}(${nextSch === 'futsugaku' ? '仏式' : '英式'})`);
        }
      }
    }
    if (awakened.length > 0) {
      addDualLog(`出島が『貿易居留地』へ改編され、英仏の書物と公使団が大量流入。`, `【洋学分岐】開国により蘭学が「🇬🇧 洋学・英式（自由貿易）」と「🇫🇷 洋学・仏式（中央集権）」の2派へ分岐！ ${awakened.join('・')}らが覚醒！`);
      pushInbox({
        category: 'reform', priority: 'urgent',
        title: '【出島改編＆洋学分岐！】貿易居留地開設・英式／仏式の2派が流入！',
        summary: `${awakened.join('・')}らが覚醒！ 外交・民間改革のアクセス比率で英式と仏式の勢力図が変化します。`,
        body: '英国外交・商業改革で「英式（自由貿易・議会）」が、仏国借款・中央集権改革で「仏式（ナポレオン官営）」が拡大します！',
        urgent: true
      });
    }
  }

  function declareOpenCountry() {
    if (state.openState === 'unequal' || state.openState === 'equal') return { ok: false, msg: 'すでに開国済み' };
    state.openState = 'unequal';
    state.treatyPenalty += 16;
    state.backlash = Math.min(100, state.backlash + 18);
    state.powers.forEach(p => { if (p.perceptionIdx < 1) p.perceptionIdx = 1; });
    addDualLog('【号外】幕府、二百年の鎖国を解き開国を宣言！', '不平等条約と引き換えに洋学（英式・仏式）と高度技術が流入。国内の暗殺ヘイトが急上昇！');
    triggerWesternIdeologyInflow();
    state.activePopup = {
      id: 'news_open', title: '【号外！ 開国宣言】オフライン（鎖国）終了、国際ネットワークへ接続！',
      body: '不平等条約と引き換えに、出島が『貿易居留地』へ改編され、洋学（🇬🇧 英式・🇫🇷 仏式）と高度技術調査が解禁されました！ 同時に国内の保守反発（+18）と開国インフレが始まります。',
      choices: [{ label: '新時代へ突入する！', apply: () => '外交体制が【開国（不平等条約）】へ移行した！' }]
    };
    if (window.GameAudio) GameAudio.playHyoshigi();
    saveIronman();
    return { ok: true };
  }

  // === Ver 2.5：外交・諸藩稟議パケット＆先方返書エンジン ===
  function getEnvoyRoute(kind, targetId) {
    let leafId = 'nagasaki';
    if (kind === 'dom') {
      leafId = 'ometsuke';
    } else {
      if (targetId === 'ru' && state.builtBypasses.hakodate) leafId = 'hakodate';
      else if (state.builtBypasses.gaikoku) leafId = 'gaikoku';
      else if (state.builtBypasses.gaikoku_kuge) leafId = 'gaikoku_kuge';
      else if (targetId === 'nl' && state.builtBypasses.uraga) leafId = 'uraga';
      else leafId = 'nagasaki';
    }
    const chain = buildChainToRoot(leafId).reverse();
    return chain.length >= 2 ? chain : ['tairou', 'nagasaki'];
  }

  function dispatchEnvoy(cfg) {
    const route = getEnvoyRoute(cfg.kind, cfg.targetId);
    const ev = {
      id: envoySeq++,
      kind: cfg.kind, // 'dip' | 'dom'
      actionType: cfg.actionType,
      targetId: cfg.targetId,
      targetName: cfg.targetName,
      label: cfg.label,
      docType: cfg.kind === 'dom' ? 'pol' : 'dip',
      route,
      routeIdx: 0,
      phase: 'routing', // 'routing' | 'waiting'
      monthsLeft: cfg.delayMonths || 0,
      totalMonths: cfg.delayMonths || 0,
      midChatterDone: false,
      biasType: 'clean', // 'clean' | 'preach' | 'joi' | 'sonno_formal' | 'skim' | 'western'
      biasActor: null,
      biasNote: '',
      uragaBoost: !!cfg.uragaBoost
    };
    state.activeEnvoys.push(ev);
    state.packets.push({
      id: packetSeq++,
      docType: ev.docType,
      fromId: route[0],
      toId: route[1],
      progress: 0,
      direction: 'envoy',
      envoyId: ev.id,
      incidentLabel: ev.label
    });
    const routeNames = route.slice(1).map(id => getNode(id)?.short || id).join(' → ');
    // 初回のみポップアップで案内
    if (!state.envoyGuideShown && !state.activePopup) {
      state.envoyGuideShown = true;
      state.activePopup = {
        id: 'envoy_first_guide',
        title: `📜 【稟議発遣】${routeNames} を通じて書状を届けますぞ！`,
        body: `大老殿の外交・諸藩指令は、組織図の<strong>『${routeNames}』</strong>を経由して先方へ届けられます！<br><br>・通過する老中・大目付・奉行の<strong>学派（朱子学・国学・洋学）や私欲</strong>によって書状が曲解されることがあります。<br>・浦賀奉行・外国奉行・箱館奉行を新設していれば、経路が短縮され曲解も防げます。<br>・先方からの<strong>『返書』と掛け合いログ</strong>は右ペインでご確認くだされ！（※御庭番の潜入・摘発は隠密直轄のため即時発動です）`,
        choices: [{ label: '承知した！ 書状の動きを見守ろう', apply: () => `${routeNames}経由で『${ev.label}』の書状を発遣した！` }]
      };
    }
    state.envoyDispatchCount = (state.envoyDispatchCount || 0) + 1;
    const shouldSwitchToOrg = state.envoyDispatchCount <= 2;
    if (window.GameAudio) GameAudio.playStamp();
    return {
      ok: true,
      switchedToOrg: shouldSwitchToOrg,
      msg: shouldSwitchToOrg
        ? `📜 ${routeNames}経由で『${ev.label}』を稟議発遣！ 組織図と書状の動きを見守れ！`
        : `📜 ${routeNames}経由で『${ev.label}』を稟議発遣！（組織図タブで書状の動きを確認可能）`
    };
  }

  function applyEnvoyNodeFilter(ev, nodeId) {
    const n = getNode(nodeId);
    if (!n) return;
    n.queue = Math.min(40, n.queue + 1);
    n.overloaded = n.queue > 2 || n.capacity === 0;
    n.flashTimer = 0.7;
    const off = getOfficialAt(nodeId);
    if (!off) {
      ev.biasType = 'skim';
      ev.biasActor = '不在代行';
      ev.biasNote = `${n.short}が空席のため下役が雑に代筆してしまった！`;
      return;
    }
    // バイパス（浦賀・外国・箱館）かつ有能ならクリーンに通りやすい
    const isModernBypass = (nodeId === 'uraga' || nodeId === 'gaikoku' || nodeId === 'hakodate');
    if (off.school === 'ritsuryo2' || (isModernBypass && off.hidden.skill >= 6 && off.hidden.greed <= 5)) {
      ev.biasType = 'clean';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}）が要点を押さえた格調高い書状へ仕上げた！`;
      return;
    }
    // 後段の悪質フィルター（強欲中抜き・攘夷・朱子学お説教）は前段の 'western' も上書きして曲解する！
    if (off.hidden.greed >= 7) {
      ev.biasType = 'skim';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}）が「道中の諸経費」と称して予算を三割ほど中抜きした！`;
    } else if (ev.kind === 'dip' && off.school === 'kokugaku' && !isModernBypass) {
      ev.biasType = 'joi';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}／国学）が「異人に頭を下げるな！」と強硬な攘夷調の啖呵へ書き換えた！`;
    } else if (ev.kind === 'dom' && off.school === 'kokugaku') {
      ev.biasType = 'sonno_formal';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}／国学）が「勅許・尊王の大義」を前面に立てた格調高い書状へ仕立て直した！`;
    } else if (off.school === 'shushi' && off.hidden.edoOs >= 6 && ev.biasType !== 'skim' && ev.biasType !== 'joi') {
      ev.biasType = 'preach';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}／朱子学）が「礼儀と上下の分を弁えよ」と上から目線のお説教を書き足した！`;
    } else if (ev.kind === 'dip' && (off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'rangaku') && off.hidden.skill >= 6 && ev.biasType === 'clean') {
      ev.biasType = 'western';
      ev.biasActor = off.name;
      ev.biasNote = `${off.name}（${n.short}）が西洋外交儀礼に則った洗練された書簡へ翻訳した！`;
    }
  }

  function advanceEnvoyPacket(p) {
    const idx = state.activeEnvoys.findIndex(e => e.id === p.envoyId);
    if (idx < 0) return;
    const ev = state.activeEnvoys[idx];
    applyEnvoyNodeFilter(ev, p.toId);
    ev.routeIdx += 1;
    if (ev.routeIdx < ev.route.length - 1) {
      state.packets.push({
        id: packetSeq++,
        docType: ev.docType,
        fromId: ev.route[ev.routeIdx],
        toId: ev.route[ev.routeIdx + 1],
        progress: 0,
        direction: 'envoy',
        envoyId: ev.id,
        incidentLabel: ev.label
      });
    } else if (ev.monthsLeft > 0) {
      // 清情報収集・オランダ国債など段階的遅延フェーズへ移行（通過役人の曲解も交渉期間へ反映！）
      ev.phase = 'waiting';
      let biasSuffix = '';
      if (ev.biasType === 'skim') {
        ev.monthsLeft += 3; ev.totalMonths += 3;
        biasSuffix = '（※中抜きにより交渉が難航：+3ヶ月遅延！）';
      } else if (ev.biasType === 'joi') {
        ev.monthsLeft += 4; ev.totalMonths += 4;
        const tp = state.powers.find(x => x.id === ev.targetId);
        if (tp) tp.pressure = Math.min(98, tp.pressure + 6);
        biasSuffix = '（※攘夷調の文面に先方が憤慨：+4ヶ月遅延＆圧力+6！）';
      } else if (ev.biasType === 'western' || ev.biasType === 'clean') {
        ev.monthsLeft = Math.max(2, ev.monthsLeft - 1);
        biasSuffix = '（※洗練された書簡により交渉短縮：-1ヶ月！）';
      }
      const lastNode = getNode(ev.route[ev.route.length - 1]);
      const lastOff = getOfficialAt(ev.route[ev.route.length - 1]);
      const actor = lastOff ? lastOff.name : (lastNode ? lastNode.short : '担当奉行');
      state.chatterLog.unshift({
        id: chatterSeq++, year: state.year, month: state.month,
        tag: `🚢 外交交渉開始(${ev.label})`,
        aId: lastOff ? lastOff.id : null, aName: actor, aPost: lastNode ? lastNode.short : '外交窓口',
        bId: null, bName: ev.targetName, bPost: '先方窓口',
        lineA: (ev.biasNote ? `${ev.biasNote} ` : '') + (ev.actionType === 'nl_bond'
          ? `オランダ商館長殿！ 大老殿より貴国国債180両引受の極秘稟議が下りましたぞ！${ev.uragaBoost ? '（浦賀奉行連携で特使を急派！）' : '（長崎経由で本国へ照会中…）'}`
          : `清国商船の船主殿、唐船風説書の裏事情――欧州の戦乱について詳しく聞かせてくだされ！`),
        lineB: (ev.actionType === 'nl_bond'
          ? `な、なんですと！？ 鎖国中の江戸幕府が我が王国の国債を引き受けるというのか！？ 至急バタヴィア経由で本国へ確認します！（約${ev.monthsLeft}ヶ月）`
          : `ふふ、お目が高い。欧州のオランダ本国で起きている騒動の詳報、次の便で揃えて参りましょう（約${ev.monthsLeft}ヶ月）`) + biasSuffix
      });
      if (state.chatterLog.length > 50) state.chatterLog.pop();
    } else {
      resolveEnvoyImmediate(ev);
      state.activeEnvoys.splice(idx, 1);
    }
  }

  function resolveEnvoyImmediate(ev) {
    const lastNodeId = ev.route[ev.route.length - 1];
    const lastNode = getNode(lastNodeId);
    const lastOff = getOfficialAt(lastNodeId);
    const senderName = lastOff ? lastOff.name : (lastNode ? lastNode.short : '幕閣');
    const senderPost = lastNode ? lastNode.short : '幕閣';

    if (ev.kind === 'dom') {
      const dom = state.domains.find(d => d.id === ev.targetId);
      if (!dom) return;
      const isSonnoDomain = (dom.id === 'choshu' || dom.id === 'satsuma' || (dom.id === 'gosanke_d' && state.sonnoSpread >= 35));
      const isProBakufu = (dom.group === 'fudai' || dom.loyalty >= 65);
      let replyLine = '';
      let summary = '';

      if (ev.actionType === 'lobby') {
        let gain = (dom.group === 'neutral' || dom.group === 'gosanke') ? 15 : 8;
        if (ev.biasType === 'preach') {
          if (isSonnoDomain) {
            gain = -4;
            replyLine = `「礼儀を弁えよ」だと！？ 幕府の上から目線の説教など聞き飽きたわ！ 返書は不要！（親幕-4%）`;
          } else if (isProBakufu) {
            gain = Math.round(gain * 1.1);
            replyLine = `大老殿ならびに${senderPost}殿の有り難きご教示、藩中一同身が引き締まる思いにござる！（親幕+${gain}%）`;
          } else {
            gain = Math.max(3, Math.round(gain * 0.5));
            replyLine = `むう……いささか説教がましい書状だが、公儀のご意向ゆえ承っておこう。（親幕+${gain}%）`;
          }
        } else if (ev.biasType === 'sonno_formal') {
          if (isSonnoDomain) {
            gain = Math.round(gain * 1.6);
            replyLine = `ほう……幕閣にも尊王の大義を弁えた仁がおるのか。これならば公武一和の協議に応じてもよい！（親幕+${gain}%・尊王軟化！）`;
          } else {
            gain = Math.round(gain * 1.15);
            replyLine = `格調高きご書状、拝受いたした。朝廷と幕府の調和のため微力を尽くそう。（親幕+${gain}%）`;
          }
        } else if (ev.biasType === 'skim') {
          gain = Math.max(2, Math.round(gain * 0.45));
          replyLine = `……お遣いの品、目録より随分と軽いようですな？ まあ体面だけは立てておきましょう。（親幕+${gain}%・中抜き発覚）`;
        } else {
          replyLine = `大老殿の誠意あるご書状、しかと拝受いたした！ 今後の幕政にも協力いたそう。（親幕+${gain}%）`;
        }
        addDomainLoyalty(dom, gain);
        summary = `${dom.name}への工作稟議が着地（親幕${gain >= 0 ? '+' : ''}${gain}%）${ev.biasNote ? ' ／ ' + ev.biasNote : ''}`;
      } else if (ev.actionType === 'loan') {
        let gain = 24;
        let armyBoost = 12;
        if (ev.biasType === 'skim') {
          gain = 12; armyBoost = 5;
          replyLine = `軍資金貸付は有り難いが、中抜きが酷すぎませぬか……？（親幕+${gain}%・藩軍備+${armyBoost}）`;
        } else if (ev.biasType === 'preach' && isSonnoDomain) {
          gain = 10; armyBoost = 10;
          replyLine = `金は頂戴するが、説教まで添えるとは幕府も余裕がないな……（親幕+${gain}%・藩軍備+${armyBoost}）`;
        } else {
          replyLine = `莫大な軍資金のご融通、感謝の極み！ いざという時は必ずや公儀のお味方をいたす！（親幕+${gain}%・藩軍備+${armyBoost}）`;
        }
        addDomainLoyalty(dom, gain);
        dom.hiddenArmy += armyBoost;
        summary = `${dom.name}への軍資金貸付（150両）が着地（親幕+${gain}%・藩軍備+${armyBoost}）`;
      }

      state.chatterLog.unshift({
        id: chatterSeq++, year: state.year, month: state.month,
        tag: `📨 諸藩返書(${dom.name})`,
        aId: lastOff ? lastOff.id : null, aName: senderName, aPost: senderPost,
        bId: null, bName: `${dom.name}家老`, bPost: '先方返書',
        lineA: ev.biasNote || `${dom.name}へ大老殿の書状をお届けいたした！`,
        lineB: replyLine
      });
      if (state.chatterLog.length > 50) state.chatterLog.pop();
      pushInbox({ category: 'reform', priority: 'normal', title: `【諸藩返書】${dom.name}`, summary, body: `${ev.biasNote ? ev.biasNote + '\n' : ''}先方返書：${replyLine}` });
      if (window.GameAudio) GameAudio.playStamp();
      return;
    }

    // === 外交稟議の着地＆列強からの返書 ===
    const p = state.powers.find(x => x.id === ev.targetId);
    if (!p) return;
    let replyLine = '';
    let summary = '';

    if (ev.actionType === 'negotiate') {
      let drop = p.parliament >= 60 ? 18 : 11;
      if (ev.biasType === 'joi') {
        drop = -6;
        state.backlash = Math.max(0, state.backlash - 7);
        replyLine = p.id === 'qing'
          ? `東夷の分際で生意気な書簡を寄越しおって！ 礼を欠いておるぞ！（圧力+6 / 国内保守反発-7）`
          : `ほう、極東のサムライが我が帝国へ攘夷の啖呵を切るとは面白い。艦隊を増派しようか？（圧力+6 / 国内保守反発-7）`;
      } else if (ev.biasType === 'western' || ev.biasType === 'clean') {
        drop += 4;
        replyLine = p.perceptionIdx >= 3
          ? `文明国に相応しい見事な外交書簡だ。貴国の誠意を評価しよう。（圧力-${drop}）`
          : `ふむ、極東にしては話の分かる担当官が出てきたな。ひとまず圧力を緩めよう。（圧力-${drop}）`;
      } else if (ev.biasType === 'skim') {
        drop = Math.max(4, Math.round(drop * 0.5));
        replyLine = `接待費がずいぶん簡素だが……まあ、一応話は聞いておこう。（圧力-${drop}）`;
      } else {
        replyLine = `回りくどい漢文調の書簡だが、譲歩の意図は理解した。（圧力-${drop}）`;
      }
      p.pressure = Math.max(5, Math.min(98, p.pressure - drop));
      if (drop > 0 && state.treatyPenalty > 0) state.treatyPenalty = Math.max(0, state.treatyPenalty - 3);
      summary = `${p.flag}${p.name}との外交折衝が着地（圧力${drop >= 0 ? '-' + drop : '+' + Math.abs(drop)}）`;
    } else if (ev.actionType === 'nl_books') {
      let techGain = ev.uragaBoost ? 4 : 3;
      let surveyBoost = ev.uragaBoost ? 42 : 35;
      if (ev.biasType === 'skim') { techGain = 2; surveyBoost = 20; replyLine = `予算が削られていたので古い蘭書しか揃えられませんでしたよ。（調査+${surveyBoost}%・技術+${techGain}）`; }
      else if (ev.biasType === 'joi') { techGain = 1; surveyBoost = 15; replyLine = `ずいぶん無礼な注文書でしたが、商売なので一応お売りします。（調査+${surveyBoost}%・技術+${techGain}）`; }
      else { replyLine = `最新の蘭書と技術図面をお届けします！${ev.uragaBoost ? ' 浦賀経由で迅速にお渡しできました！' : ''}（調査+${surveyBoost}%・技術+${techGain}）`; }
      Object.values(state.policyTech).forEach(pt => { if (pt.phase === 'surveying') pt.progress = Math.min(99, pt.progress + surveyBoost); });
      state.techLevel = Math.min(100, state.techLevel + techGain);
      summary = `蘭書買付稟議が着地（技術+${techGain}・進行中調査+${surveyBoost}%）`;
    } else if (ev.actionType === 'us_arms') {
      let milGain = 18;
      if (ev.biasType === 'skim') { milGain = 10; replyLine = `へっへっへ、担当官殿へのリベート込みで「訳あり旧式銃」を納品したぜ！（軍事+${milGain}）`; }
      else if (ev.biasType === 'joi') { milGain = 12; replyLine = `威勢はいいが武器は買うんだな？ まあドルと小判さえ払えば売ってやるよ！（軍事+${milGain}）`; }
      else { replyLine = `南北戦争余剰の蒸気船とライフルを即納したぞ！ ビジネスは最高だ！（軍事+${milGain}・米圧力-6）`; }
      state.militaryPower += milGain;
      p.pressure = Math.max(5, p.pressure - 6);
      summary = `米国武器購入稟議が着地（幕府軍事力+${milGain}）`;
    } else if (ev.actionType === 'fr_loan') {
      const cashGain = ev.biasType === 'skim' ? 65 : 90;
      const milGain = ev.biasType === 'joi' ? 6 : 12;
      addMoney(cashGain); state.militaryPower += milGain;
      state.backlash = Math.min(100, state.backlash + 4);
      shiftWesternInfluence(0, 14);
      const uk = state.powers.find(x => x.id === 'uk');
      if (uk) uk.pressure = Math.min(98, uk.pressure + 14);
      const sat = state.domains.find(d => d.id === 'satsuma');
      if (sat) sat.hiddenArmy += 6;
      replyLine = ev.biasType === 'skim'
        ? `借款90両を拠出したが、貴国担当官の「手数料」が随分と引かれたようだな……（実受取+${cashGain}両・軍事+${milGain} / 英圧力+14）`
        : (ev.biasType === 'joi'
          ? `ずいぶん無礼な書簡だが、英国を牽制するため借款だけは認めてやろう（+${cashGain}両・軍事+${milGain} / 英圧力+14）`
          : `ナポレオン三世陛下の名において${cashGain}両と軍事顧問団を派遣する！（※英国公使が激怒・英圧力+14）`);
      addDualLog(`フランス帝国より軍事顧問・借款${cashGain}両を受け入れ。`, `即座に+${cashGain}両・軍事+${milGain}を得たが、保守反発+4・英国激怒（英圧力+14）し薩摩への武器支援を加速させた！`);
      summary = `仏国借款稟議が着地（+${cashGain}両・軍事+${milGain} / 英圧力+14）`;
    } else if (ev.actionType === 'uk_lobby') {
      const drop = ev.biasType === 'joi' ? 6 : (ev.biasType === 'western' || ev.biasType === 'clean' ? 22 : 16);
      shiftWesternInfluence(14, 0);
      p.pressure = Math.max(5, p.pressure - drop);
      const sat = state.domains.find(d => d.id === 'satsuma');
      const cho = state.domains.find(d => d.id === 'choshu');
      if (sat) sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 6);
      if (cho) cho.hiddenArmy = Math.max(10, cho.hiddenArmy - 5);
      replyLine = ev.biasType === 'joi'
        ? `挑発的な文面だったが、まあ貿易の利益は大事なので薩長への武器横流しは少し控えてやろう。（英圧力-${drop}）`
        : `ロンドン議会も江戸幕府の統治能力を評価した。薩長への密輸船取締りを強化しよう。（英圧力-${drop}・薩長軍備抑制）`;
      summary = `英国議会工作稟議が着地（英圧力-${drop}・薩長密輸抑制）`;
    } else if (ev.actionType === 'ru_border') {
      let drop = state.ezoSurveyed ? 30 : 18;
      if (state.builtBypasses.hakodate) drop += 6;
      if (ev.biasType === 'joi') drop = Math.max(6, drop - 10);
      p.pressure = Math.max(5, p.pressure - drop);
      replyLine = state.ezoSurveyed
        ? `むう……蝦夷地の精密測量図を突きつけられては強硬に出られぬな。国境協議に応じよう。（露圧力-${drop}）`
        : `北方国境の主張は聞き置いた。まずは一時撤収しよう。（露圧力-${drop}）`;
      summary = `北方国境交渉稟議が着地（露圧力-${drop}）`;
    } else if (ev.actionType === 'qing_trade') {
      const prodGain = ev.biasType === 'skim' ? 25 : 45;
      state.realProduction += prodGain;
      p.pressure = Math.max(5, p.pressure - 10);
      replyLine = `長崎での唐船通商、滞りなく完了いたした。貴国との商いは実り多きものですな。（生産+${prodGain}・清圧力-10）`;
      summary = `唐船通商稟議が着地（商業生産+${prodGain}・清圧力-10）`;
    }

    state.chatterLog.unshift({
      id: chatterSeq++, year: state.year, month: state.month,
      tag: `📨 外交返書(${p.flag}${p.name})`,
      aId: lastOff ? lastOff.id : null, aName: senderName, aPost: senderPost,
      bId: null, bName: `${p.flag}${p.name}代表`, bPost: '先方返書',
      lineA: ev.biasNote || `${p.name}へ大老殿の書簡を伝達いたした！`,
      lineB: replyLine
    });
    if (state.chatterLog.length > 50) state.chatterLog.pop();
    pushInbox({ category: 'tech', priority: 'normal', title: `【外交返書】${p.flag}${p.name}`, summary, body: `${ev.biasNote ? ev.biasNote + '\n' : ''}先方返書：${replyLine}` });
    if (window.GameAudio) GameAudio.playStamp();
  }

  // 毎月の遅延外交（清情報収集・オランダ国債交渉）進行＆途中掛け合い
  function processMonthlyEnvoys() {
    for (let i = state.activeEnvoys.length - 1; i >= 0; i--) {
      const ev = state.activeEnvoys[i];
      if (ev.phase !== 'waiting') continue;
      ev.monthsLeft = Math.max(0, (ev.monthsLeft || 0) - 1);

      // 折り返し地点で途中掛け合いログを流す！
      if (!ev.midChatterDone && ev.totalMonths >= 4 && ev.monthsLeft <= Math.floor(ev.totalMonths / 2) && ev.monthsLeft > 0) {
        ev.midChatterDone = true;
        if (ev.actionType === 'nl_bond') {
          const finRoju = getOfficialAt('roju_fin');
          state.chatterLog.unshift({
            id: chatterSeq++, year: state.year, month: state.month,
            tag: '💬 蘭国債交渉中',
            aId: finRoju ? finRoju.id : null, aName: finRoju ? finRoju.name : '勝手掛老中', aPost: '勝手掛老中',
            bId: null, bName: 'オランダ商館長', bPost: '蘭交渉団',
            lineA: `大老殿、異国に180両も貸し付けて踏み倒されませぬか！？ 勘定方も肝を冷やしておりますぞ！`,
            lineB: `ご安心を！ ベルギー戦費の苦境を救って頂ければ、鎖国中でも電信と大船建造の極秘技術を必ずお渡しします！（あと${ev.monthsLeft}ヶ月）`
          });
        } else if (ev.actionType === 'qing_intel') {
          const nagOff = getOfficialAt('nagasaki');
          state.chatterLog.unshift({
            id: chatterSeq++, year: state.year, month: state.month,
            tag: '💬 唐船風説調査中',
            aId: nagOff ? nagOff.id : null, aName: nagOff ? nagOff.name : '長崎奉行', aPost: '長崎奉行',
            bId: null, bName: '清国商船主', bPost: '唐人屋敷',
            lineA: `ほう……オランダ本国がベルギーの独立戦争で戦費に窮しているという噂、確かな裏付けが取れそうだな！`,
            lineB: `ええ、もう一息で確たる風説書が揃います。あと${ev.monthsLeft}ヶ月ほどお待ちを！`
          });
        }
        if (state.chatterLog.length > 50) state.chatterLog.pop();
      }

      if (ev.monthsLeft <= 0) {
        if (ev.actionType === 'qing_intel') {
          state.dutchDebtKnown = true;
          state.dutchDebtStage = 2;
          state.realProduction += 40;
          const q = state.powers.find(x => x.id === 'qing');
          if (q) q.pressure = Math.max(5, q.pressure - 10);
          addDualLog('清国商船との通商協議により唐船風説書を入手。', '【極秘情報！】ベルギー独立戦争の戦費でオランダ王国が財政難との報！ オランダ国債を引き受ければ電信の先行調査と大船建造を解放させられる！');
          pushInbox({ category: 'tech', priority: 'urgent', title: '【清国経由の極秘情報！】オランダがベルギー戦費で金欠！', summary: 'オランダの外交欄に『💴 オランダ国債引受(180両)』が出現！ 浦賀奉行があれば交渉期間が半減＆利子UP！', body: '数ヶ月の裏取りの末、オランダ本国の財政危機を掴みました！', urgent: true });
          if (window.GameAudio) GameAudio.playSuccess();
        } else if (ev.actionType === 'nl_bond') {
          state.dutchBondBought = true;
          state.dutchDebtStage = 4;
          const nl = state.powers.find(x => x.id === 'nl');
          if (nl) { nl.pressure = 5; nl.treatyStatus = '国債引受・技術全面提携'; }
          const interest = state.builtBypasses.uraga ? 4 : 3;
          addDualLog('幕府、オランダ王国の国債180両を引き受け完了。', `【ベルギー独立戦争の隙を突いた！】財政難のオランダが感謝感激し、鎖国中でも電信の先行調査と大船建造の緩和を解禁！（毎月利子+${interest}両${state.builtBypasses.uraga ? '：浦賀奉行ボーナス！' : ''}）`);
          pushInbox({ category: 'reform', priority: 'urgent', title: '【外交大金星！】オランダ国債引受が正式調印！', summary: `鎖国中でも電信の海外調査と大船建造の緩和が解禁！ さらに毎月利子+${interest}両！`, body: '長い交渉と掛け合いの末、見事な金融外交を成し遂げました！', urgent: true });
          if (window.GameAudio) GameAudio.playSuccess();
        }
        state.activeEnvoys.splice(i, 1);
      }
    }
  }

  function diplomacyAction(powerId, type) {
    const cdKey = `dip_${powerId}_${type}`;
    if ((state.cooldowns[cdKey] || 0) > 0) return { ok: false, msg: `外交使節の準備中（あと${state.cooldowns[cdKey]}ヶ月）` };
    if (state.activeEnvoys.some(e => e.kind === 'dip' && e.targetId === powerId && e.actionType !== 'negotiate' && type === 'special')) {
      return { ok: false, msg: 'すでにこの国への特別外交稟議が進行中です！' };
    }
    const p = state.powers.find(x => x.id === powerId);
    if (!p) return { ok: false, msg: '不明' };
    const isClosedForPower = (state.openState === 'sakoku' || state.openState === 'uraga_nl') && p.id !== 'nl' && p.id !== 'qing';
    if (isClosedForPower) return { ok: false, msg: '🔒 全面開国するまで清・蘭以外とは直接外交できません' };

    if (type === 'negotiate') {
      if (!canAfford(70)) return { ok: false, msg: '使節費不足（70両）' };
      spendMoney(70); state.cooldowns[cdKey] = 4;
      return dispatchEnvoy({ kind: 'dip', actionType: 'negotiate', targetId: p.id, targetName: p.name, label: `${p.flag}折衝` });
    }

    // === 6ヶ国それぞれの固有外交コマンド（Ver 2.5：すべて稟議パケット化！） ===
    if (type === 'special') {
      if (p.id === 'nl') {
        if (state.dutchDebtKnown && !state.dutchBondBought) {
          if (state.dutchDebtStage === 3) return { ok: false, msg: 'オランダ国債の交渉がすでに進行中です！' };
          if (!canAfford(180)) return { ok: false, msg: 'オランダ国債の引受には180両が必要です' };
          spendMoney(180);
          state.dutchDebtStage = 3;
          const hasUraga = !!state.builtBypasses.uraga;
          const delayMonths = hasUraga ? 8 : 16; // 浦賀奉行で交渉期間半減！
          return dispatchEnvoy({ kind: 'dip', actionType: 'nl_bond', targetId: 'nl', targetName: p.name, label: '🇳🇱蘭国債', delayMonths, uragaBoost: hasUraga });
        }
        const cost = (state.openState === 'uraga_nl' || state.builtBypasses.uraga) ? 55 : 80;
        if (!canAfford(cost)) return { ok: false, msg: `買付費不足（${cost}両）` };
        spendMoney(cost); state.cooldowns[cdKey] = 4;
        return dispatchEnvoy({ kind: 'dip', actionType: 'nl_books', targetId: 'nl', targetName: p.name, label: '📚蘭書買付', uragaBoost: !!state.builtBypasses.uraga });
      }
      if (p.id === 'us') {
        if (!canAfford(100)) return { ok: false, msg: '購入費不足（100両）' };
        spendMoney(100); state.cooldowns[cdKey] = 5;
        return dispatchEnvoy({ kind: 'dip', actionType: 'us_arms', targetId: 'us', targetName: p.name, label: '🇺🇸武器調達' });
      }
      if (p.id === 'fr') {
        state.cooldowns[cdKey] = 8;
        return dispatchEnvoy({ kind: 'dip', actionType: 'fr_loan', targetId: 'fr', targetName: p.name, label: '🇫🇷仏借款' });
      }
      if (p.id === 'uk') {
        if (!canAfford(90)) return { ok: false, msg: '工作費不足（90両）' };
        spendMoney(90); state.cooldowns[cdKey] = 5;
        return dispatchEnvoy({ kind: 'dip', actionType: 'uk_lobby', targetId: 'uk', targetName: p.name, label: '🇬🇧議会工作' });
      }
      if (p.id === 'ru') {
        if (!canAfford(80)) return { ok: false, msg: '交渉費不足（80両）' };
        spendMoney(80); state.cooldowns[cdKey] = 5;
        return dispatchEnvoy({ kind: 'dip', actionType: 'ru_border', targetId: 'ru', targetName: p.name, label: '🇷🇺北方交渉' });
      }
      if (p.id === 'qing') {
        if (!canAfford(50)) return { ok: false, msg: '通商費不足（50両）' };
        spendMoney(50); state.cooldowns[cdKey] = 5;
        if (!state.dutchDebtKnown && state.dutchDebtStage === 0 && state.year >= 1844) {
          state.dutchDebtStage = 1;
          const delayMonths = state.builtBypasses.uraga ? 5 : 8;
          return dispatchEnvoy({ kind: 'dip', actionType: 'qing_intel', targetId: 'qing', targetName: p.name, label: '🐉風説調査', delayMonths, uragaBoost: !!state.builtBypasses.uraga });
        }
        return dispatchEnvoy({ kind: 'dip', actionType: 'qing_trade', targetId: 'qing', targetName: p.name, label: '🐉唐船通商' });
      }
    }
    return { ok: false, msg: '不明' };
  }

  function checkTreatyRevisionRequirements() {
    const missing = [];
    if (state.openState !== 'unequal') missing.push('開国（不平等条約）状態であること');
    if (state.year < 1860) missing.push('1860年以降であること（国際信用の蓄積が必要）');
    if (!state.builtBypasses.gaikoku) missing.push('『外国奉行』新設');
    if (!state.currencyReformed) missing.push('『貨幣改鋳・近代通貨』完全実装');
    if (state.completedPolicies.modern_army !== 'success' && state.completedPolicies.modern_army !== 'half') missing.push('『洋式常備軍』実装');
    if (!state.patentUnlocked) missing.push('『近代特許法・国際法』実装');
    const uk = state.powers.find(p => p.id === 'uk');
    if (uk && uk.perceptionIdx < 3) missing.push('英国から『文明国』認定（特許法・複式簿記・実戦力70+）');
    return missing;
  }

  function getArmyStatus() {
    const tierDef = GameData.ARMY_TIERS[state.armyTier] || GameData.ARMY_TIERS[0];
    const cmdNode = state.builtBypasses.kobusho ? getNode('kobusho') : getNode('roju_dom');
    const cmdOff = cmdNode ? getOfficialAt(cmdNode.id) : null;
    const milBudgetBonus = Math.round(((state.budget?.military ?? 45) - 30) * 0.35);
    const orgRate = Math.min(100, Math.round(tierDef.orgRate + (state.builtBypasses.kobusho ? 18 : 0) + (cmdOff ? cmdOff.hidden.skill * 2 : 0)));
    const effectivePower = Math.max(10, Math.round(state.militaryPower + tierDef.powerBonus + milBudgetBonus + (cmdOff ? cmdOff.hidden.skill * 2 : 0)));
    let nominalLabel = '公称・旗本八万騎（即応性低）';
    if (state.armyTier >= 2 || state.builtBypasses.kobusho) nominalLabel = '幕府洋式常備軍（講武所編成）';
    else if (state.armyTier >= 1) nominalLabel = '洋式歩兵調練隊';
    return { nominalLabel, tierDef, orgRate, commander: cmdOff ? cmdOff.name : '不在', effectivePower, isExact: !!state.builtBypasses.kobusho || state.uiEconomyUnlocked };
  }

  function upgradeArmyTier() {
    const nextIdx = state.armyTier + 1;
    if (nextIdx >= GameData.ARMY_TIERS.length) return { ok: false, msg: '最上位装備です' };
    if (nextIdx >= 2 && !state.builtBypasses.kobusho) return { ok: false, msg: '🔒 ミニエー銃以上は『講武所』新設が必要です' };
    const nextDef = GameData.ARMY_TIERS[nextIdx];
    if (!canAfford(nextDef.cost)) return { ok: false, msg: `装備費不足（${nextDef.cost}両）` };
    spendMoney(nextDef.cost);
    state.armyTier = nextIdx; state.militaryPower += 14;
    if (window.GameAudio) GameAudio.playBuild();
    return { ok: true, msg: `装備を『${nextDef.name}』へ刷新！` };
  }

  function executeAdminAction(actionId) {
    const act = GameData.ADMIN_ACTIONS.find(a => a.id === actionId);
    if (!act) return { ok: false, msg: '不明' };
    if ((state.cooldowns[actionId] || 0) > 0) return { ok: false, msg: `再実行まであと${state.cooldowns[actionId]}ヶ月` };
    if (!canAfford(act.cost)) return { ok: false, msg: `予算不足（${act.cost}両）` };
    spendMoney(act.cost);
    state.cooldowns[actionId] = 3;

    const targetNodeId = actionId === 'patrol' ? 'machi' : (act.line === 'fin' ? 'kanjo' : 'daikan');
    const targetNode = getNode(targetNodeId);
    const midOff = getOfficialAt(targetNodeId);
    const skimming = midOff && midOff.hidden.greed >= 7;

    // ★都度指示（緊急介入）の帯域消費：担当部署へ緊急書類が割り込む！
    if (targetNode) {
      targetNode.queue = Math.min(40, targetNode.queue + 3);
      targetNode.overloaded = targetNode.queue > 2 || targetNode.capacity === 0;
      targetNode.flashTimer = 0.7;
    }

    // ★老中への頭越し口出しペナルティ（前作CICの魂！）：同ラインで改革方針が稟議中なら老中が不満！
    const lineRojuId = act.line === 'fin' ? 'roju_fin' : 'roju_dom';
    const hasRunningOnLine = state.activePolicyRuns.some(r => r.route && r.route.includes(lineRojuId));
    let meddleNote = '';
    if (hasRunningOnLine) {
      state.backlash = Math.min(100, state.backlash + 3);
      const rojuOff = getOfficialAt(lineRojuId);
      if (rojuOff) {
        meddleNote = `（※稟議中の頭越し介入に${rojuOff.name}が不満：反発+3！）`;
        state.chatterLog.unshift({
          id: chatterSeq++, year: state.year, month: state.month, tag: '💢 頭越し介入',
          aId: rojuOff.id, aName: rojuOff.name, aPost: getNode(lineRojuId)?.short || '老中',
          bId: midOff ? midOff.id : rojuOff.id, bName: midOff ? midOff.name : '現場', bPost: targetNode?.short || '奉行',
          lineA: `大老殿！ 改革稟議をお任せいただいたはずなのに、現場へ直接緊急指示を出されては老中の面目が立ちませぬぞ！`,
          lineB: `申し訳ございませぬ！ 書類が山積みで現場もパンク寸前です！`
        });
        if (state.chatterLog.length > 50) state.chatterLog.pop();
      }
    }
    if (window.GameAudio) GameAudio.playStamp();

    let msg = '';
    if (actionId === 'rice_release') {
      const drop = skimming ? 0.14 : 0.28;
      state.ricePrice = Math.max(0.60, state.ricePrice - drop);
      state.commonerMood = Math.min(100, state.commonerMood + (skimming ? 5 : 11));
      msg = skimming ? `米価-${drop.toFixed(2)}両（※${midOff.name}の横流し疑惑！）` : `米価-${drop.toFixed(2)}両・庶民支持+11`;
    } else if (actionId === 'rice_buy') {
      state.ricePrice = Math.min(2.6, state.ricePrice + 0.22);
      state.backlash = Math.max(0, state.backlash - 8); state.commonerMood = Math.max(0, state.commonerMood - 5);
      msg = '米価+0.22両・反発-8（庶民-5）';
    } else if (actionId === 'relief') {
      const g = skimming ? 6 : 15;
      state.commonerMood = Math.min(100, state.commonerMood + g);
      msg = skimming ? `庶民+${g}（※${midOff.name}が中抜き！）` : `庶民支持+${g}！`;
    } else if (actionId === 'patrol') {
      state.edoSecurity = Math.min(100, state.edoSecurity + 16);
      state.backlash = Math.max(0, state.backlash - 6);
      msg = '江戸治安+16！ 潜伏浪士を検挙し暗殺リスクを抑制！';
    } else if (actionId === 'kenyaku') {
      state.backlash = Math.max(0, state.backlash - 14); addMoney(40);
      state.commonerMood = Math.max(0, state.commonerMood - 7);
      msg = '保守反発-14・財政+40両（庶民-7）';
    } else if (actionId === 'tax_hike') {
      addMoney(110); state.commonerMood = Math.max(0, state.commonerMood - 11); state.edoSecurity = Math.max(0, state.edoSecurity - 6);
      msg = '幕府金庫+110両（庶民-11・江戸治安-6）';
    }
    pushInbox({ category: 'admin', priority: 'normal', title: `【通常施政】${act.name}`, summary: msg + meddleNote, body: msg + meddleNote });
    return { ok: true, msg: msg + meddleNote };
  }

  // 藩の親幕度を増減する共通ヘルパー（摘発による親幕上限 maxLoyalty を常に尊重）
  function addDomainLoyalty(dom, delta) {
    if (!dom) return;
    const cap = typeof dom.maxLoyalty === 'number' ? dom.maxLoyalty : 100;
    dom.loyalty = Math.max(0, Math.min(cap, dom.loyalty + delta));
  }

  function lobbyDomain(domainId) {
    const cdKey = `lobby_${domainId}`;
    if ((state.cooldowns[cdKey] || 0) > 0) return { ok: false, msg: `工作準備中（あと${state.cooldowns[cdKey]}ヶ月）` };
    const dom = state.domains.find(d => d.id === domainId);
    if (!dom || !canAfford(60)) return { ok: false, msg: '資金不足（60両）' };
    const cap = typeof dom.maxLoyalty === 'number' ? dom.maxLoyalty : 100;
    if (dom.loyalty >= cap) {
      return { ok: false, msg: `${dom.name}の親幕度は上限（${cap}%）に達しています${cap < 100 ? '（過去の摘発による遺恨が残っています）' : ''}` };
    }
    spendMoney(60); state.cooldowns[cdKey] = 4;
    const shortDom = dom.name.replace(/（.*）/, '');
    return dispatchEnvoy({ kind: 'dom', actionType: 'lobby', targetId: dom.id, targetName: dom.name, label: `🍶${shortDom}` });
  }

  // Ver 2.5：後半の資金シンク＆裏切り防止（大藩への軍資金貸付・軍備支援：150両）
  function fundDomainLoan(domainId) {
    const cdKey = `loan_${domainId}`;
    if ((state.cooldowns[cdKey] || 0) > 0) return { ok: false, msg: `軍資金貸付の準備中（あと${state.cooldowns[cdKey]}ヶ月）` };
    const dom = state.domains.find(d => d.id === domainId);
    if (!dom || !canAfford(150)) return { ok: false, msg: '軍資金貸付には150両が必要です' };
    spendMoney(150); state.cooldowns[cdKey] = 8;
    const shortDom = dom.name.replace(/（.*）/, '');
    return dispatchEnvoy({ kind: 'dom', actionType: 'loan', targetId: dom.id, targetName: dom.name, label: `💰${shortDom}貸付` });
  }

  // Ver 2.5：後半の資金シンク（幕府直轄・緊急洋式軍備＆伝習隊増強：160両）
  function reinforceBakufuArmy() {
    if ((state.cooldowns.reinforce_army || 0) > 0) return { ok: false, msg: `臨時軍備調達の手配中（あと${state.cooldowns.reinforce_army}ヶ月）` };
    if (!canAfford(160)) return { ok: false, msg: '緊急洋式軍備調達には160両が必要です' };
    spendMoney(160);
    state.cooldowns.reinforce_army = 6;
    const bonus = state.builtBypasses.kobusho ? 26 : 18;
    state.militaryPower += bonus;
    addDualLog('幕府金庫より緊急洋式軍備・伝習隊増強（160両）を実施。', `潤沢な財政を投じて最新鋭ライフル・砲隊を緊急調達！ 幕府実戦力+${bonus}${state.builtBypasses.kobusho ? '（講武所ブースト！）' : ''}！`);
    if (window.GameAudio) GameAudio.playBuild();
    return { ok: true, msg: `⚔ 緊急洋式軍備・伝習隊を増強！（幕府軍事力+${bonus}）` };
  }

  function toggleSpyNetwork(domainId) {
    const d = state.domains.find(x => x.id === domainId);
    if (!d) return { ok: false, msg: '不明' };
    if (!d.spyActive && state.domains.filter(x => x.spyActive).length >= 2) return { ok: false, msg: '同時潜入は最大2藩までです' };
    d.spyActive = !d.spyActive;
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true };
  }

  function strikeExposedDomain(domainId) {
    const d = state.domains.find(x => x.id === domainId);
    if (!d) return { ok: false, msg: '対象藩が見つかりません' };
    const cdKey = `strike_${domainId}`;
    if ((state.cooldowns[cdKey] || 0) > 0) {
      return { ok: false, msg: `御庭番が潜入網を再構築中です（あと${state.cooldowns[cdKey]}ヶ月）` };
    }
    if (!d.exposed || d.lieLevel < 25) {
      return { ok: false, msg: '御庭番が不正の証拠（兆候）を掴んだときのみ摘発できます（潜入度60%以上で看破）' };
    }
    d.exposed = false;
    d.spyLevel = 0;
    d.hiddenArmy = Math.max(10, Math.round(d.hiddenArmy * 0.75));
    d.hiddenCash = Math.max(0, Math.round(d.hiddenCash * 0.7));
    d.lieLevel = Math.max(5, d.lieLevel - 40);
    d.maxLoyalty = Math.max(20, (typeof d.maxLoyalty === 'number' ? d.maxLoyalty : 100) - 15);
    d.loyalty = Math.min(d.maxLoyalty, Math.max(0, d.loyalty - 12));
    state.backlash = Math.min(100, state.backlash + 4);
    state.cooldowns[cdKey] = 18;
    addMoney(60);
    addDualLog(`${d.name}の密貿易・不正軍備を御庭番が摘発、過料60両を徴収。`, `${d.name}の密輸軍備を25%没収し痛打を与えたが、面目を潰された藩は激怒し深い遺恨が残った（親幕-12・親幕上限→${d.maxLoyalty}%・反発+4）。潜入網も露見！`);
    if (window.GameAudio) GameAudio.playSuccess();
    return { ok: true, msg: `${d.name}の不正を摘発！ 軍備没収＆過料+60両（親幕-12 / 上限→${d.maxLoyalty}%・反発+4）` };
  }

  function setBudget(key, val) { if (state.budget[key] !== undefined) state.budget[key] = Math.max(0, Math.min(100, Number(val))); }

  // === 大評定（3年ごと自動 ＋ 任意招集は6ヶ月クールダウン付き！） ===
  function openCouncil(isScheduled = false) {
    if (!isScheduled && (state.cooldowns.council || 0) > 0) {
      return { ok: false, msg: `臨時大評定は招集準備中です（あと${state.cooldowns.council}ヶ月）` };
    }
    if (!isScheduled) state.cooldowns.council = 6;
    state.councilActive = true;
    state.councilYear = state.year;
    state.councilNotes = [];
    // 隠居処理（同じ年に1回のみ実施し、任意大評定開閉による隠居ガチャを完全防止！）
    const retired = [];
    if ((state.lastRetiredCheckYear || 1840) < state.year) {
      state.lastRetiredCheckYear = state.year;
      for (const o of state.officials) {
        if (!o.alive || o.dismissed || o.retired) continue;
        if (o.age >= 67 && o.id !== 'player_deputy' && Math.random() < 0.38) {
          o.retired = true; const p = o.assigned ? getNode(o.assigned)?.short : '待機'; o.assigned = null;
          retired.push(`${o.name}（${o.age}歳・前任:${p}）`);
        }
      }
    }
    if (retired.length) state.councilNotes.push(`🍵 勇退・隠居：${retired.join('、')} — 組織図から無料の3案推薦で後任を選んでください。`);

    // 町奉行の事なかれ隠蔽ヒント
    const machiOff = getOfficialAt('machi');
    if (machiOff && machiOff.hidden.coverup >= 7 && state.edoSecurity < 55) {
      state.councilNotes.push(`⚠ 匿名落首（川柳）：「南町『市中ハ平穏ナリ』と申せど、品川宿に怪しき浪士の影絶えず…」`);
    } else {
      state.councilNotes.push(`📜 江戸市中治安（実態推定）：${state.edoSecurity >= 60 ? '概ね良好' : '不穏な浪士潜伏の気配あり！ 取締り強化を推奨'}`);
    }
    // 3年間のまとめ報告（前回大評定スナップショットとの差分）を生成！
    const prevSnap = state.lastCouncilSnapshot || { year: 1840, treasury: 680, reportedTreasury: 760, techLevel: 5, controlRate: 48, armyPower: 54, commonerMood: 64, backlash: 12 };
    const curArmy = getArmyStatus().effectivePower;
    const showReal = !!(state.uiEconomyUnlocked || state.fudgeExposed);
    const curFin = Math.round(getDisplayTreasury());
    const prevFin = Math.round(showReal ? prevSnap.treasury : prevSnap.reportedTreasury);
    const recentEvents = (state.dualChronicle || []).filter(c => c.year >= prevSnap.year).slice(-4).reverse();
    state.councilSummary = {
      fromYear: prevSnap.year,
      toYear: state.year,
      finLabel: showReal ? '実測金庫' : '報告財政',
      fin: curFin, finDelta: curFin - prevFin,
      tech: Math.round(state.techLevel), techDelta: Math.round(state.techLevel - prevSnap.techLevel),
      army: curArmy, armyDelta: curArmy - prevSnap.armyPower,
      ctrl: state.controlRate, ctrlDelta: state.controlRate - prevSnap.controlRate,
      mood: Math.round(state.commonerMood), moodDelta: Math.round(state.commonerMood - prevSnap.commonerMood),
      backlash: Math.round(state.backlash), backlashDelta: Math.round(state.backlash - prevSnap.backlash),
      recentEvents
    };

    // 3年に1回（および初年度）の定期大評定では、老中5案起案＆全ポストの人事刷新が解禁！
    if (state.lastAgendaYear < 0 || (state.year - state.lastAgendaYear) >= 3) {
      state.councilProposals = GameData.generateCouncilProposals(state);
      state.councilSelectedIds = [];
      state.councilPersonnelUnlocked = true;
    } else {
      state.councilProposals = [];
      state.councilSelectedIds = [];
      state.councilPersonnelUnlocked = false;
    }

    recalcAllCapacities();
    saveIronman();
    if (window.GameAudio) GameAudio.playHyoshigi();
  }

  function toggleCouncilProposal(propId) {
    if (!state.councilActive || !state.councilProposals.length) return { ok: false };
    const idx = state.councilSelectedIds.indexOf(propId);
    if (idx >= 0) {
      state.councilSelectedIds.splice(idx, 1);
      if (window.GameAudio) GameAudio.playPaper();
      return { ok: true };
    }
    if (state.councilSelectedIds.length >= 3) {
      return { ok: false, msg: '採択できるのは最大3案までです（他を外してから選んでください）' };
    }
    // 残高チェック（選択済み合計＋新規案コスト）
    const curCost = state.councilSelectedIds.reduce((sum, id) => sum + (state.councilProposals.find(p => p.id === id)?.cost || 0), 0);
    const addCost = state.councilProposals.find(p => p.id === propId)?.cost || 0;
    if (!canAfford(curCost + addCost)) {
      return { ok: false, msg: `予算不足です（選択合計 ${curCost + addCost}両が必要）` };
    }
    state.councilSelectedIds.push(propId);
    if (window.GameAudio) GameAudio.playStamp();
    return { ok: true };
  }

  function executeCouncilProposals() {
    if (!state.councilProposals.length || !state.councilSelectedIds.length) return [];
    const results = [];
    for (const pid of state.councilSelectedIds) {
      const prop = state.councilProposals.find(p => p.id === pid);
      if (!prop) continue;
      if (prop.cost > 0) spendMoney(prop.cost);
      if (pid === 'prop_rice_stab') {
        state.ricePrice = Math.max(0.65, state.ricePrice - 0.25);
        state.commonerMood = Math.min(100, state.commonerMood + 12);
      } else if (pid === 'prop_austerity') {
        addMoney(130); state.backlash = Math.max(0, state.backlash - 8); state.commonerMood = Math.max(0, state.commonerMood - 8);
      } else if (pid === 'prop_commerce') {
        state.realProduction += 90; addMoney(70); state.backlash = Math.min(100, state.backlash + 6);
      } else if (pid === 'prop_coastal') {
        state.militaryPower += 16; state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 8); });
      } else if (pid === 'prop_diplomacy') {
        state.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 10); });
        Object.values(state.policyTech).forEach(pt => { if (pt.phase === 'surveying') pt.progress = Math.min(99, pt.progress + 25); });
      } else if (pid === 'prop_court_gift') {
        state.backlash = Math.max(0, state.backlash - 14); state.court.upper = Math.min(100, state.court.upper + 12); state.sonnoSpread = Math.max(0, state.sonnoSpread - 8);
      } else if (pid === 'prop_sankin_ease') {
        state.domains.forEach(d => { const cap = typeof d.maxLoyalty === 'number' ? d.maxLoyalty : 100; d.loyalty = Math.min(cap, d.loyalty + 10); }); state.backlash = Math.max(0, state.backlash - 6);
      } else if (pid === 'prop_edo_sweep') {
        state.edoSecurity = Math.min(100, state.edoSecurity + 20); state.backlash = Math.max(0, state.backlash - 6);
      } else if (pid === 'prop_flood_work') {
        state.realProduction += 110; state.commonerMood = Math.min(100, state.commonerMood + 10);
        const daikan = getNode('daikan'); if (daikan) daikan.queue = Math.max(0, daikan.queue - 5);
      } else if (pid === 'prop_academy') {
        state.techLevel = Math.min(100, state.techLevel + 6);
        Object.values(state.policyTech).forEach(pt => { if (pt.phase === 'surveying' || pt.phase === 'testing') pt.progress = Math.min(99, pt.progress + 30); });
      } else if (pid === 'prop_spy_surge') {
        state.domains.forEach(d => { if (d.spyActive) d.spyLevel = Math.min(100, d.spyLevel + 35); });
        state.edoSecurity = Math.min(100, state.edoSecurity + 8);
      }
      results.push(prop.name);
    }
    state.lastAgendaYear = state.year;
    if (results.length > 0) {
      addDualLog(`大評定にて施政起案（${results.join('・')}）を採択・施行。`, `老中・奉行らの5案から大老が${results.length}案を選び、向こう3年間の幕政アジェンダを確定した。`);
      pushInbox({ category: 'admin', priority: 'urgent', title: `【大評定採択】${results.join(' / ')}`, summary: `${results.length}件の老中起案を一括施行しました！`, body: results.join('、'), urgent: true });
    }
    state.councilProposals = [];
    state.councilSelectedIds = [];
    return results;
  }

  function closeCouncil() {
    executeCouncilProposals();
    if (state.councilPersonnelUnlocked) {
      state.lastAgendaYear = state.year;
      state.lastCouncilSnapshot = {
        year: state.year,
        treasury: Math.round(state.treasury),
        reportedTreasury: Math.round(state.reportedTreasury),
        techLevel: state.techLevel,
        controlRate: state.controlRate,
        armyPower: getArmyStatus().effectivePower,
        commonerMood: state.commonerMood,
        backlash: state.backlash
      };
    }
    state.councilPersonnelUnlocked = false;
    state.councilActive = false;
    saveIronman();
    if (window.GameAudio) GameAudio.playSuccess();
  }

  function resolvePopup(choiceIdx) {
    if (!state.activePopup) return;
    const ch = state.activePopup.choices[choiceIdx];
    const res = ch ? ch.apply(state) : '';
    addDualLog(`${state.activePopup.title}`, res);
    pushInbox({ category: 'event', priority: 'urgent', title: `【決断】${state.activePopup.title}`, summary: res, body: res });
    state.activePopup = null;
    saveIronman();
    if (window.GameAudio) GameAudio.playStamp();
  }

  // ノード間の物理距離ベース通信速度（長崎は超低速！ 電信網実装で一気に高速化！）
  function getEdgeSpeed(fromId, toId, isPolicy, isIncident, isEnvoy = false) {
    const d1 = (GameData.NODE_DISTANCES && GameData.NODE_DISTANCES[fromId]) || 1.0;
    const d2 = (GameData.NODE_DISTANCES && GameData.NODE_DISTANCES[toId]) || 1.0;
    const dist = Math.max(d1, d2);
    const effectiveDist = state.canPause ? (1.0 + (dist - 1.0) * 0.18) : dist;
    const base = isPolicy ? 0.72 : (isEnvoy ? 0.85 : (isIncident ? 0.95 : 1.15));
    return Math.max(0.14, base / effectiveDist);
  }

  // 部署横断・たらい回し実務案件を発火！（漂着地＆セリフをランダム変動させてマンネリ解消！）
  function spawnIncident(inc) {
    if (!inc) return;
    const route = inc.getRoute(state);
    if (!route || route.length < 2) return;
    if (state.packets.some(p => p.incidentId === inc.id)) return;

    const places = GameData.SHIP_DRIFT_PLACES || ['越後', '常陸', '伊豆下田', '対馬'];
    const place = places[Math.floor(Math.random() * places.length)];
    const label = inc.id === 'echigo_ship' ? `${place}漂着` : inc.shortLabel;

    state.packets.push({
      id: packetSeq++, docType: inc.docType, fromId: route[0], toId: route[1],
      progress: 0, direction: 'relay', policyRunId: null,
      customRoute: route, routeIdx: 0,
      incidentId: inc.id, incidentLabel: label, incidentPlace: place,
      loadPerHop: inc.loadPerHop || 2, nagasakiAwayMonths: inc.nagasakiAwayMonths || 0
    });

    const pickStr = (arr, fb) => {
      const s = (arr && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : fb;
      return (s || '').replace(/\{place\}/g, place);
    };
    const offA = getOfficialAt(route[0]);
    const offB = getOfficialAt(route[1]);
    if (offA && offB) {
      const usedBypass = !route.includes('nagasaki');
      const lineA = pickStr(inc.linesA, inc.lineA);
      const lineB = usedBypass ? pickStr(inc.linesB_bypass, inc.lineB_bypass) : pickStr(inc.linesB_nagasaki, inc.lineB_nagasaki);
      state.chatterLog.unshift({
        id: chatterSeq++, year: state.year, month: state.month, tag: inc.chatterTag,
        aId: offA.id, aName: offA.name, aPost: getNode(route[0])?.short || '現場',
        bId: offB.id, bName: offB.name, bPost: getNode(route[1])?.short || '上役',
        lineA, lineB
      });
      if (state.chatterLog.length > 50) state.chatterLog.pop();
    }
  }

  // 庶民・現場たらい回し案件の「最終決裁」：最終到着ノードの担当者性格で治安・庶民支持・薩長軍備が変動！
  function resolveIncidentAtFinalNode(p, finalNode) {
    if (!finalNode) return;
    const off = getOfficialAt(finalNode.id);
    if (!off) {
      state.commonerMood = Math.max(0, state.commonerMood - 4);
      state.edoSecurity = Math.max(0, state.edoSecurity - 3);
      return;
    }
    const h = off.hidden;
    let outcome = '';
    if (p.incidentId === 'ronin_rumor') {
      if (h.skill >= 7 && h.coverup <= 5) {
        state.edoSecurity = Math.min(100, state.edoSecurity + 5);
        state.backlash = Math.max(0, state.backlash - 2);
        outcome = `${off.name}（${finalNode.short}）が潜伏浪士を迅速に捕縛！（江戸治安+5・反発-2）`;
      } else if (h.coverup >= 7) {
        state.edoSecurity = Math.max(0, state.edoSecurity - 5);
        outcome = `${off.name}が責任を恐れて浪士潜伏を揉み消し「市中ハ平穏ナリ」と報告…（江戸治安-5！）`;
      } else {
        state.edoSecurity = Math.min(100, state.edoSecurity + 2);
        outcome = `${off.name}が町方同心へ見回りを増強させた。（江戸治安+2）`;
      }
    } else if (p.incidentId === 'nagasaki_infiltrator') {
      const sat = state.domains.find(d => d.id === 'satsuma');
      const cho = state.domains.find(d => d.id === 'choshu');
      if (h.greed >= 7 && h.skill >= 7) {
        // ★有能な強欲のダークヒーロー活躍！「俺のシノギを薩長に渡すか！」と隠し資金を根こそぎ巻き上げ！
        if (sat) { sat.hiddenCash = Math.max(10, sat.hiddenCash - 40); sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 5); sat.exposed = true; }
        if (cho) { cho.hiddenCash = Math.max(10, cho.hiddenCash - 20); }
        addMoney(50);
        outcome = `【悪徳の凄腕！】${off.name}（${finalNode.short}）が「俺の利権に薩長が手を出すな！」と密輸資金を丸ごと巻き上げ！（薩長資金-60・薩摩軍備-5・幕府金庫+50両！）`;
      } else if (h.skill >= 7 && h.greed <= 5 && h.loyalty >= 5) {
        if (sat) sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 3);
        addMoney(20);
        outcome = `${off.name}（${finalNode.short}）が潜入藩士を摘発し密輸品を押収！（薩摩の密輸軍備-3・+20両）`;
      } else if (h.greed >= 7 || h.loyalty <= 3) {
        if (sat) sat.hiddenArmy += 4;
        outcome = `${off.name}が袖の下（あるいは尊王への同情）で外様藩士の密談を目こぼし！（薩摩の密輸軍備+4！）`;
      } else {
        outcome = `${off.name}が長崎の出入り改めを先例通り実施した。`;
      }
    } else if (p.incidentId === 'river_flood' || p.incidentId === 'bad_harvest' || p.incidentId === 'edo_rice_pet') {
      if (h.skill >= 7 && h.greed <= 4) {
        state.commonerMood = Math.min(100, state.commonerMood + 3);
        state.edoSecurity = Math.min(100, state.edoSecurity + 2);
        outcome = `${off.name}（${finalNode.short}）が機転を利かせて迅速に救済決裁！（庶民+3・治安+2）`;
      } else if (h.greed >= 7) {
        state.commonerMood = Math.max(0, state.commonerMood - 4);
        state.edoSecurity = Math.max(0, state.edoSecurity - 2);
        outcome = `${off.name}が救済・普請予算をこっそり中抜き＆御用達へ横流し！（庶民-4・治安-2！）`;
      } else if (h.coverup >= 7) {
        state.commonerMood = Math.max(0, state.commonerMood - 3);
        state.edoSecurity = Math.max(0, state.edoSecurity - 3);
        outcome = `${off.name}が陳情を握り潰して「異常なし」と処理！（庶民-3・治安-3！）`;
      } else if (h.edoOs >= 8) {
        state.backlash = Math.max(0, state.backlash - 2);
        state.commonerMood = Math.max(0, state.commonerMood - 2);
        outcome = `${off.name}が「贅沢を控えよ」と倹約説教して陳情を追い返した（反発-2・庶民-2）`;
      }
    } else if (p.incidentId === 'fudai_petition') {
      // 譜代・親藩（会津・御三家）の軍備・資金陳情 → 鳥羽・伏見／戊辰戦争の味方戦力へ直結！
      const targetDom = state.domains.find(d => d.id === (Math.random() < 0.5 ? 'aizu' : 'gosanke_d'));
      if (targetDom) {
        if (h.skill >= 7 && h.greed <= 5) {
          targetDom.hiddenArmy += 4;
          targetDom.hiddenCash += 15;
          targetDom.loyalty = Math.min(100, targetDom.loyalty + 4);
          outcome = `${off.name}（${finalNode.short}）が${targetDom.name}の軍備増強を迅速認可！（軍備+4・資金+15・親幕+4）`;
        } else if (h.greed >= 7) {
          targetDom.hiddenCash = Math.max(10, targetDom.hiddenCash - 15);
          targetDom.loyalty = Math.max(10, targetDom.loyalty - 5);
          outcome = `${off.name}が${targetDom.name}への軍役手当を中抜き＆賄賂要求！（${targetDom.name}資金-15・親幕-5！）`;
        } else if (h.edoOs >= 8) {
          targetDom.hiddenArmy = Math.max(10, targetDom.hiddenArmy - 2);
          targetDom.loyalty = Math.min(100, targetDom.loyalty + 2);
          outcome = `${off.name}が「洋式銃は祖法違反」と旧式槍隊を強要した（${targetDom.name}軍備-2・親幕+2）`;
        } else {
          targetDom.hiddenArmy += 2;
          targetDom.loyalty = Math.min(100, targetDom.loyalty + 2);
          outcome = `${off.name}が${targetDom.name}の軍役陳情を先例通り承認した（軍備+2・親幕+2）`;
        }
      }
    } else if (p.incidentId === 'neutral_petition') {
      // 加賀・仙台・中小諸藩の拝借金・治水嘆願 → 戊辰戦争の去就＆戦力へ直結！
      const pool = ['kaga', 'sendai', 'others'];
      const targetDom = state.domains.find(d => d.id === pool[Math.floor(Math.random() * pool.length)]);
      if (targetDom) {
        if (h.skill >= 7 && h.greed <= 5) {
          targetDom.loyalty = Math.min(100, targetDom.loyalty + 5);
          targetDom.hiddenCash += 20;
          targetDom.hiddenArmy += 3;
          outcome = `${off.name}（${finalNode.short}）が${targetDom.name}へ公正な治水・拝借金裁定！（親幕+5・資金+20・軍備+3）`;
        } else if (h.greed >= 7) {
          addMoney(25);
          targetDom.loyalty = Math.max(10, targetDom.loyalty - 6);
          targetDom.hiddenCash = Math.max(10, targetDom.hiddenCash - 15);
          outcome = `${off.name}が${targetDom.name}へ法外な手伝普請・冥加金を押し付けた！（幕府+25両 / ${targetDom.name}親幕-6！）`;
        } else if (h.coverup >= 7) {
          targetDom.loyalty = Math.max(10, targetDom.loyalty - 4);
          outcome = `${off.name}が${targetDom.name}の嘆願書を塩漬け放置！（${targetDom.name}親幕-4！）`;
        } else {
          targetDom.loyalty = Math.min(100, targetDom.loyalty + 2);
          outcome = `${off.name}が${targetDom.name}の嘆願を無難に処理した（親幕+2）`;
        }
      }
    } else if (p.incidentId === 'daimyo_dispute') {
      // 諸藩紛争の裁定 → 譜代強化 vs 薩長肥大化！
      const aizu = state.domains.find(d => d.id === 'aizu');
      const sat = state.domains.find(d => d.id === 'satsuma');
      const cho = state.domains.find(d => d.id === 'choshu');
      const others = state.domains.find(d => d.id === 'others');
      if (h.skill >= 7 && h.loyalty >= 6 && h.greed <= 5) {
        if (aizu) { aizu.hiddenArmy += 3; aizu.loyalty = Math.min(100, aizu.loyalty + 3); }
        if (sat) sat.hiddenCash = Math.max(20, sat.hiddenCash - 15);
        outcome = `${off.name}（${finalNode.short}）が幕府の威信を保つ公正裁定！（会津軍備+3・薩摩資金-15）`;
      } else if (off.school === 'kokugaku' || h.loyalty <= 4) {
        const rebel = Math.random() < 0.5 ? sat : cho;
        if (rebel) { rebel.hiddenCash += 20; rebel.hiddenArmy += 4; }
        outcome = `${off.name}が尊王への同情から${rebel ? rebel.name : '外様藩'}に甘い裁定を下した！（密輸軍備+4・資金+20！）`;
      } else if (h.greed >= 7) {
        if (others) others.loyalty = Math.max(10, others.loyalty - 4);
        state.backlash = Math.min(100, state.backlash + 3);
        outcome = `${off.name}が紛争両藩から賄賂を取り幕府の威信が失墜！（中小諸藩親幕-4・反発+3！）`;
      } else {
        if (others) others.loyalty = Math.min(100, others.loyalty + 2);
        outcome = `${off.name}が諸藩の境界争いを先例通り仲裁した（中小諸藩親幕+2）`;
      }
    }
    if (outcome) {
      // 掛け合いログに実務決裁の証拠として記録（閻魔帳プロファイリングの最強ヒント！）
      state.chatterLog.unshift({
        id: chatterSeq++, year: state.year, month: state.month, tag: `📋 実務決裁(${p.incidentLabel})`,
        aId: off.id, aName: off.name, aPost: finalNode.short,
        bId: off.id, bName: '現場報告', bPost: p.incidentLabel,
        lineA: outcome,
        lineB: (h.greed >= 7 || h.coverup >= 7) ? '（※この人物の怪しい実務処理は閻魔帳へメモ推奨！）' : '（※現場の実務が処理されました）'
      });
      if (state.chatterLog.length > 50) state.chatterLog.pop();
    }
  }

  // パケット生成（★二重計上バグ修正：通常パケットは視覚移動のみ、処理計算は月次tickで1対1に厳密管理！）
  function spawnPacket(docType, fromId, toId, direction, policyRunId = null, customRoute = null) {
    state.packets.push({ id: packetSeq++, docType, fromId, toId, progress: 0, direction, policyRunId, customRoute, routeIdx: 0 });
  }

  function pushInbox(item) {
    state.inbox.unshift({ id: inboxSeq++, year: state.year, month: state.month, ...item });
    if (state.inbox.length > 45) state.inbox.pop();
    if (item.urgent || item.priority === 'urgent') {
      state.unreadUrgentInbox = (state.unreadUrgentInbox || 0) + 1;
    }
  }

  function clearUnreadInbox() {
    if (state) state.unreadUrgentInbox = 0;
  }

  // 城内掛け合いログ（性格6軸の掛け合わせ・思想布教・薩長/朝廷の動き・現場悲鳴など15パターン以上！）
  function generateAgentChatter() {
    const active = state.officials.filter(o => o.alive && !o.retired && o.assigned);
    if (active.length < 2) return;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const postOf = o => getNode(o.assigned)?.short || '幕閣';

    let a = pick(active), b = pick(active.filter(x => x.id !== a.id));
    let tag = '城内会話', lineA = '', lineB = '';
    const r = Math.random();

    const over = state.nodes.find(n => n.overloaded && n.queue >= 3 && n.parent && getOfficialAt(n.id) && getOfficialAt(n.parent));
    const yellowSos = state.nodes.find(n => !n.overloaded && n.capacity > 0 && (n.processed / n.capacity >= 0.8 || n.queue > 0) && n.parent && getOfficialAt(n.id) && getOfficialAt(n.parent) && !(state.cooldowns[`sos_${n.id}`] > 0));
    const kokugakuOff = active.find(o => o.school === 'kokugaku');
    const kokugakuSage = (state.openState === 'unequal' || state.openState === 'equal')
      ? active.find(o => o.school === 'kokugaku' && o.hidden.skill >= 7 && o.hidden.greed <= 4)
      : null;
    const ritsuryo2List = active.filter(o => o.school === 'ritsuryo2');
    const ritsuryo2Off = ritsuryo2List[0] || null;
    const doitsuOff = active.find(o => o.school === 'doitsugaku');
    const eigakuOff = active.find(o => o.school === 'eigaku');
    const futsugakuOff = active.find(o => o.school === 'futsugaku');
    const eifutsuOff = eigakuOff || futsugakuOff || active.find(o => o.school === 'eifutsu');
    const greedyOff = active.find(o => o.hidden.greed >= 7);
    const coverupOff = active.find(o => o.hidden.coverup >= 7);
    const rogueOff = active.find(o => o.hidden.autonomy >= 8);

    // 干された老中（管轄移管で部下ノードがゼロになった老中）の不満チェック！
    const mainRojus = ['roju_fin', 'roju_dom', 'roju_pol', 'wakadoshi'];
    const sidelinedNode = state.nodes.find(n => mainRojus.includes(n.id) && (n.sidelinedMonths || 0) >= 1 && getOfficialAt(n.id));
    if (yellowSos) {
      // 黄色信号（稼働率80%以上・パンク寸前）の現場SOSを最優先で掛け合い上申！（3ヶ月クールダウン付き）
      state.cooldowns[`sos_${yellowSos.id}`] = 3;
      a = getOfficialAt(yellowSos.id);
      b = getOfficialAt(yellowSos.parent);
      tag = '🆘 現場SOS';
      const loadStr = `${yellowSos.processed}/${yellowSos.capacity}枚${yellowSos.queue > 0 ? `・滞留${yellowSos.queue}枚` : ''}`;
      if (yellowSos.id === 'nagasaki' || yellowSos.id === 'dejima') {
        lineA = `${b.name}殿！ 異国船と外交書簡が急増し、${yellowSos.short}（${loadStr}）はもう仕事が回りませぬ！ パンクする前に浦賀奉行・外国奉行の新設か下役増員を！`;
      } else {
        lineA = `${b.name}殿！ ${yellowSos.short}の書類が限界寸前（${loadStr}）で仕事が回りませぬ！ 切腹沙汰になる前に下役増員か管轄分散をご具申願います！`;
      }
      if (b.hidden.coverup >= 7) {
        lineB = `弱音を吐くな！ まだ滞留が溢れておらぬなら「平穏ナリ」と報告しておけ！ 大老殿の耳に入れるな！`;
      } else if (b.hidden.edoOs >= 7) {
        lineB = `先例通り気合と毛筆で乗り切れ！ 役人を増やすなど祖法に反するぞ！`;
      } else if (b.hidden.skill >= 7) {
        lineB = `分かった、確かに黄色信号だな！ 大老殿へ下役増員かバイパス部署の新設を急ぎ具申しよう！`;
      } else {
        lineB = `むう……確かに逼迫してきたな。黒船や大事件が重なったら一気に詰むかもしれんぞ。`;
      }
    } else if (sidelinedNode && r < 0.24) {
      a = getOfficialAt(sidelinedNode.id);
      b = pick(active.filter(x => x.id !== a.id));
      tag = '💢 干され不満';
      if (sidelinedNode.sidelinedMonths >= 3) {
        lineA = `${b.name}殿、大老は私から部下を全部取り上げて窓際へ追いやったぞ！ ……こうなれば薩長や京都の公家衆と手を組むしかあるまい！`;
        lineB = `お、落ち着かれよ${a.name}殿！ 幕府の機密を漏らしては一族破滅ですぞ！`;
      } else {
        lineA = `おかしいな……最近、私の所へ一切書類が上がってこないのだが。大老は私を干すつもりか！？`;
        lineB = `管轄移管で別の部署へ回されたようですな……。御機嫌を損ねねば良いのですが。`;
      }
    } else if (over && r < 0.18) {
      a = getOfficialAt(over.id); b = getOfficialAt(over.parent); tag = '現場悲鳴';
      lineA = `${b.name}殿！ ${over.short}に書類が${over.queue}枚も山積みで回りませぬ！`;
      lineB = b.hidden.edoOs >= 7 ? `先例通り1枚ずつ毛筆で写せ！ 規則を曲げてはならぬ！` : `分かった、下役増員か直轄バイパスを大老殿へ具申しよう。`;
    } else if (state.ritsuryoV2RouteUnlocked && kokugakuSage && ritsuryo2List.length === 0 && r < 0.34) {
      // ⓪ 開国後、高能力・無私な国学派が洋書を読んで「冠位十二階・朝議・国司の再解釈」を閃く前段階！
      a = kokugakuSage; b = pick(active.filter(x => x.id !== a.id)); tag = '💡 新律令の萌芽';
      const sparkPatterns = [
        {
          lineA: `${b.name}殿、西洋の『議会』とは、かしこきところの『朝議（公卿合議）』と何が違うのだ……？ 貴族院など公卿会議そのものではないか！`,
          lineB: `左様ですな！ しかも農村にだって『寄合（よりあい）』はありますし、八代将軍・吉宗公の『目安箱』を常設の評議へ広げれば、それこそ『庶民院』になりましょうぞ！`,
          log: `【新律令の萌芽】${a.name}と${b.name}の対話から「公卿の朝議＝貴族院」「農村の寄合＋吉宗公の目安箱＝庶民院」という和風二院制の着想が生まれた！`
        },
        {
          lineA: `${b.name}殿、貿易居留地から取り寄せた西洋の「公務員制」を読んでみたのだが……世襲を廃して一代限りの実力で位を授ける仕組みは、聖徳太子の『冠位十二階』と本質が同じではないか！？`,
          lineB: `ほ、本当ですな！ 家格と役職を分ける『冠位十二階』の再興ならば、朝廷も譜代も文句は言えませぬぞ……！`,
          log: `【新律令の萌芽】${a.name}が「西洋の公務員制は聖徳太子の『冠位十二階』と本質が同じだ！」と閃き、排外国学から新律令構想への第一歩を踏み出した！`
        },
        {
          lineA: `${b.name}殿、西洋の「国民皆兵」に「中央派遣知事」だと？ ……待てよ、それは我が国千年の『防人（さきもり）』と『国司（守・介）』そのものではないか！？`,
          lineB: `なんと……！ 異国の新制度に見えて、実は大宝律令にすべて先例が書かれておったとは……！`,
          log: `【新律令の萌芽】${a.name}が「西洋の国民皆兵も中央派遣知事も、大宝律令の『防人』と『国司』そのものだ！」と閃き、新律令構想の礎を築いた！`
        }
      ];
      const sp = pick(sparkPatterns);
      lineA = sp.lineA;
      lineB = sp.lineB;
      if (!state.triggeredPopups.ritsuryo2_spark) {
        state.triggeredPopups.ritsuryo2_spark = true;
        addDualLog(`${a.name}が貿易居留地の洋書と古典『日本書紀・大宝律令』を比較研究。`, sp.log);
      }
    } else if (kokugakuOff && r < 0.32) {
      // 国学・尊王思想の布教シーン！
      a = kokugakuOff; b = pick(active.filter(x => x.id !== a.id)); tag = '⛩ 尊王布教';
      lineA = `${b.name}殿、平田篤胤先生の書をお読みか？ 幕府への忠義より先に“帝（みかど）”への大義があるはずですぞ！`;
      lineB = b.hidden.loyalty <= 5
        ? `……むう、確かに今の幕閣の弱腰を見ていると、京都の御意向こそ重んじるべきかもしれませぬな…。`
        : `何を申すか！ 我らは徳川家のご恩に報いる身、過激な尊王論は控えられよ！`;
    } else if (ritsuryo2List.length >= 2 && r < 0.36) {
      // ⛩ 律令再興の賢人2名同士の構想対話（新律令・太政官制への道！）
      a = ritsuryo2List[0]; b = ritsuryo2List[1]; tag = '⛩ 新律令構想';
      if (!state.ritsuryoV2Adopted && Math.random() < 0.5) {
        lineA = `${b.name}殿、新たな冠位十二階と公議の二院（庶民院・貴族院）の草案が固まりましたぞ！ 地方は国司四等官を復活させましょう！`;
        lineB = `見事なり${a.name}殿！ 徳川宗家より将軍職を奉還し太政大臣へお就き願う――あとは対等条約さえ成れば、朝廷より新律令の大詔を仰ぐのみですな！`;
        if (!state.triggeredPopups.ritsuryo2_draft_log) {
          state.triggeredPopups.ritsuryo2_draft_log = true;
          addDualLog(`${a.name}・${b.name}が江戸城奥にて古法研究の私的会合を開催。`, `【新律令草案完成】${a.name}と${b.name}が「冠位十二階・二院制（庶民院/貴族院）・国司四等官」の極秘草案を書き上げた！`);
        }
      } else {
        lineA = `新たな冠位十二階のおかげで家格と役職が分離され、譜代名門ほど重責を背負って深夜まで激務ですぞ……！`;
        lineB = `先ほど江戸の町人から「お偉いお武家様も大変だなあ」と同情されて、団子を差し入れられましたわい！`;
      }
    } else if (ritsuryo2Off && kokugakuOff && r < 0.36) {
      // ⛩ ただの国学から律令再興へ進歩していく思想伝播の掛け合い！
      a = ritsuryo2Off; b = kokugakuOff; tag = '⛩ 国学→新律令';
      lineA = `${b.name}殿、ただ夷狄を打ち払うだけの国学では国が滅びますぞ！ 聖徳太子の冠位十二階と大宝律令を今の世へ再解釈し、古法をもって西洋を飲み込むのだ！`;
      lineB = `……むう！ 西洋の猿真似ではなく古法の再興ならば、朝廷も譜代も納得させられますな！ 目から鱗が落ちましたぞ！`;
      if (!state.triggeredPopups.ritsuryo2_spread_log) {
        state.triggeredPopups.ritsuryo2_spread_log = true;
        addDualLog(`${a.name}が${b.name}と国学のあり方について意見交換。`, `【思想伝播】${a.name}が排外国学派の${b.name}へ「古法をもって西洋を飲み込む新律令」を説き、城内に新律令の同志が広がり始めた！`);
      }
    } else if (ritsuryo2Off && r < 0.36) {
      // ⛩ 律令再興（お目見え以下の不安→「だからこそ冠位十二階なのだ！」 ＆ ノブレスオブリージュ）の掛け合い！
      const hatamotoB = active.find(x => x.id !== ritsuryo2Off.id && x.origin === 'hatamoto');
      if (hatamotoB && Math.random() < 0.6) {
        a = hatamotoB; b = ritsuryo2Off; tag = '⛩ 冠位十二階の真意';
        lineA = `${b.name}殿、公卿の評定と庶民の評定に分けるのですか……では我らのように武家でありながら身分の低い「お目見え以下」はどうなるのでしょう？`;
        lineB = `だからこそ『冠位十二階』なのだ${a.name}殿！ 生まれの家格に関わらず、実務の功で冠位を授け、お目見え以下であろうと貴族院の議席や省庁の要職へ登れる道を開くのだ！`;
        if (!state.triggeredPopups.ritsuryo2_kanii_speech) {
          state.triggeredPopups.ritsuryo2_kanii_speech = true;
          addDualLog(
            `${b.name}が城内にて御家人・旗本衆へ新制度の趣旨を説明。`,
            `【冠位十二階の真意】「お目見え以下はどうなるのか」と問う${a.name}へ、${b.name}が「だからこそ家格に拠らず実力で登れる冠位十二階なのだ！」と力説し、下級武士層の支持を一気に掴んだ！`
          );
        }
      } else {
        a = ritsuryo2Off; b = pick(active.filter(x => x.id !== a.id)); tag = '⛩ 新律令';
        lineA = `新たな冠位十二階のおかげで家格と役職が分離され、譜代名門ほど重責を背負って深夜まで激務ですぞ……！`;
        lineB = `先ほど江戸の町人から「お偉いお武家様も大変だなあ」と同情されて、団子を差し入れられましたわい！`;
      }
    } else if (doitsuOff && r < 0.40) {
      // 🇩🇪 独逸式（プロイセン流）の掛け合い！（Ver 2.5：分岐B［JPN］マルチバース匂わせ追加）
      a = doitsuOff; b = pick(active.filter(x => x.id !== a.id)); tag = '🇩🇪 独逸式';
      if (Math.random() < 0.5) {
        lineA = `${b.name}殿、もし我らが敗れて賊軍になれば、勝った雄藩が新しい幕府（中央閥）を牛耳り、今度は我らが外様のように冷遇され続ける羽目になるぞ……！`;
        lineB = `ぞっとせぬ話ですな……。だからこそ、我らの手でプロイセン流の近代軍制と秩序を先に整えねばなりませぬ！`;
      } else {
        lineA = `${b.name}殿、英国流の議会は下剋上、仏国流の革命は危険です！ プロイセン独逸式こそ朱子学の名分論と富国強兵を両立する完成形ですぞ！`;
        lineB = b.school === 'eigaku' ? `それでは藩閥と官僚の独善になりませぬか？ 議会の監査が必要ですぞ！` : `なるほど……大名の格式を保ったまま強兵できるなら、譜代衆も納得しますな！`;
      }
    } else if (eigakuOff && futsugakuOff && r < 0.44) {
      // 開国後の「🇬🇧 英式派 vs 🇫🇷 仏式派」イデオロギー論争！（Ver 2.5：分岐C［CIC］マルチバース匂わせ追加）
      a = eigakuOff; b = futsugakuOff; tag = '⚔ 英式vs仏式';
      if (Math.random() < 0.5) {
        lineA = `${b.name}殿、フランス流の急進革命など真似てみろ！ 幕府も朝廷も古法も焼き払った末に、民は移り気だ、その場の気分で政をするなど許されんぞ！`;
        lineB = `極論を申すな${a.name}殿！ 私が申しているのはナポレオン流の中央集権官僚と精鋭養成（グランゼコール）であって、無責任な暴民政治ではないわ！`;
      } else {
        lineA = `${b.name}殿、フランス流の官営独占では国が硬直しますぞ！ 英国流の自由貿易と議会政治こそ19世紀の覇道です！`;
        lineB = `甘いぞ${a.name}殿！ 列強に呑まれぬためには、ナポレオン流の中央集権と官営軍需工場で一気に国を固めるしかないのだ！`;
      }
    } else if (eifutsuOff && r < 0.48) {
      // 開国後の洋学（英式・仏式）布教シーン！
      a = eifutsuOff; b = pick(active.filter(x => x.id !== a.id)); tag = a.school === 'futsugaku' ? '🇫🇷 仏式布教' : '🇬🇧 英式布教';
      lineA = a.school === 'futsugaku'
        ? `${b.name}殿、蘭学はもう旧式ですぞ！ 仏蘭西ナポレオン法典と中央集権陸軍を今すぐ導入しましょう！`
        : `${b.name}殿、蘭学はもう旧式ですぞ！ 英国の自由貿易・議会制度・金融市場を今すぐ学びましょう！`;
      lineB = b.school === 'shushi'
        ? `夷狄の理屈を城内に持ち込むな！ 四書五経に書かれておらぬ制度など邪道なり！`
        : (b.school === 'rangaku' ? `むっ、蘭学を旧式とは聞き捨てならんが……確かに貿易居留地からの英仏の勢いは凄まじいですな。` : `同感です！ 19世紀の帝国システムを一気に導入しましょう！`);
    } else if ((state.openState === 'unequal' || state.openState === 'equal') && r < 0.60) {
      // 開国後の4大イデオロギー掛け合い：「⚖ いくいてぃ」「🔭 近代化」「🏯 四民平等」「📜 こんすてぃとーしょん」
      a = pick(active);
      const othersForTopic = active.filter(x => x.id !== a.id);
      const keySchoolOthers = othersForTopic.filter(x => ['ritsuryo2', 'doitsugaku', 'futsugaku', 'eigaku'].includes(x.school));
      b = (keySchoolOthers.length > 0 && Math.random() < 0.70) ? pick(keySchoolOthers) : pick(othersForTopic);
      const topicRoll = Math.random();
      if (topicRoll < 0.25) {
        tag = '⚖ いくいてぃ論争';
        const eqPrompts = [
          `${b.name}殿、貿易居留地の洋書に『いくおりてぃ』『いくいてぃ』なる横文字が頻出するのだが……いったい何のことでござろうな？`,
          `${b.name}殿、異国人は口を開けば『いくいてぃ』『いがりて』と騒ぎ立てるが、あれは我らの言う“公明正大”とどう違うのだ？`,
          `${b.name}殿、西洋の『いくいてぃ』とやらは、要するに漢の末に曹操が出した『唯才令（出自も徳行も問わず才覚だけで採る）』と同じことではござらぬか？`
        ];
        const eqIdx = Math.floor(Math.random() * eqPrompts.length);
        lineA = eqPrompts[eqIdx];
        const isCao = eqIdx === 2;
        if (b.school === 'ritsuryo2') {
          lineB = isCao
            ? `出自を問わぬ点は曹操の『唯才令』に通じましょうが、徳なき才は国を腐らせますぞ！ 我らの『いくいてぃ』とは、出自を問わず元服と開拓で務めを果たした者を等しく公民と認め、上に立つ者ほど重い徳と切腹の責を負う「分に応じた釣合い」のことなり！`
            : `『いくいてぃ』とは、出自を問わず元服と開拓で務めを果たした者を等しく公民と認め、上に立つ者ほど重い徳と切腹の責を負う「分に応じた釣合い」のことでしょうな！ 務めなき分け隔てなしなど不徳に過ぎませぬ！`;
        } else if (b.school === 'doitsugaku') {
          lineB = `法と戸籍の上では皆分け隔てなく扱い、敗者も殺さず枠内へ収める――だが実際の政と軍は規律ある中央の秩序と序列で回す。それが国を割らぬための『いくいてぃ』というものでござるよ！`;
        } else if (b.school === 'futsugaku') {
          lineB = `仏蘭西の『いがりて』とは、家格も戸籍も資格も一切問わず、生まれた者すべてへ無条件に同じ権利と一票を配ることぞ！ 古い身分と門地を焼き払ってこそ真の『いがりて』なのだ！`;
        } else if (b.school === 'eigaku') {
          lineB = isCao
            ? `英国の『いくいてぃ』とは、商いと法の土俵を誰に対しても揃えることでござる。乱世に才覚と努力で稼いだ者が勝つ――ある意味では曹操の『唯才令』に一番近いやもしれませぬな！`
            : `英国の『いくいてぃ』とは、商いと法の土俵を誰に対しても揃えることでござる。あとは才覚と努力で稼いだ者が勝つのが筋というものよ！`;
        } else if (b.school === 'kokugaku') {
          lineB = `異国の横文字など借りずとも、帝のもと一君万民、みな等しく民草として仕えるのが古来の姿！ ……もっとも、務めを果たさぬ遊民まで甘やかす謂れはありませぬがな。`;
        } else if (b.school === 'rangaku') {
          lineB = `蘭書で調べたところ『釣合い・衡平』と訳すようですな。……ただ異国人同士でも、英吉利と仏蘭西では真逆の意味で使っているらしく、通詞も頭を抱えておりましたぞ。`;
        } else {
          lineB = isCao
            ? `めっそうもない！ 徳を問わぬ曹操の『唯才令』など乱世の覇道ぞ！ 家格の秩序を保ちつつ、才と徳ある者へ在任中だけ役高を補う吉宗公の『足高の制』こそ、我が国古来の最も粋な『いくいてぃ』ではござらぬか！`
            : `家格の秩序を保ちつつ、才と徳ある者へ在任中だけ役高を補う吉宗公の『足高の制』こそ、我が国古来の最も粋な『いくいてぃ』ではござらぬか！`;
        }
      } else if (topicRoll < 0.50) {
        tag = '🔭 近代化とは何ぞや';
        const modPrompts = [
          `${b.name}殿、大老は盛んに『近代化』と仰るが……そもそも何が成されれば近代化なのでござろうな？ 蒸気船と洋服を揃えれば済む話でもござるまい？`,
          `${b.name}殿、欧米と同じ制度へ塗り替えるのが近代化なのか、それとも我が国の積年の病を治すのが近代化なのか……貴殿はどう思われる？`
        ];
        lineA = pick(modPrompts);
        if (b.school === 'ritsuryo2') {
          lineB = `欧米の猿真似など近代化ではござらぬ！ 「千年の法統を止めず、飢饉でも民を誰一人飢えさせず、上に立つ者の腐敗を根絶する」――それこそが真の近代化であり、西洋の技術はそのための道具に過ぎませぬ！`;
        } else if (b.school === 'doitsugaku') {
          lineB = `列強に喰われず独立を守り抜くことこそ近代化の第一義よ！ 内戦で国を割らず、敗者も殺さず連邦の枠内へ収め、自前の製鉄所と精強な正規軍を築いてこそ、初めて欧米と対等に渡り合えるのだ！`;
        } else if (b.school === 'futsugaku') {
          lineB = `古い身分と家門の鎖から一人ひとりの個人を解き放ち、知性と行政効率を極限まで高めることこそ近代化よ！ 欧米の先進文明と寸分違わぬ基準へ刷新せねば、いつまでも封建の暗黒から抜け出せぬぞ！`;
        } else if (b.school === 'eigaku') {
          lineB = `世界標準の法と商いの仕組みへ合わせ、港と市場を世界へ開くことこそ近代化でござるよ。孤立して独自の流儀に閉じこもっていては、いずれ世界の富から取り残されますぞ！`;
        } else if (b.school === 'kokugaku') {
          lineB = `異国かぶれの『近代化』など本末転倒よ！ 帝のもと古来の道義を正し、夷狄に侮られぬ国の背骨を立て直すことこそ肝要でござる！`;
        } else if (b.school === 'rangaku') {
          lineB = `まずは測量・医学・造船・簿記といった実学を泥臭く積み上げることでしょうな。理屈より先に、飢えと疫病と黒船を防ぐ実務の道具を揃えるのが近代化と心得ますぞ！`;
        } else {
          lineB = `『近代化』と申しても、二百六十年の太平を壊しては元も子もありませぬ。先例と仁政の土台を崩さず、蔵を充たして民を安んじることこそ政の根本ではござらぬか？`;
        }
      } else if (topicRoll < 0.75) {
        tag = '🏯 四民平等の本音';
        const classPrompts = [
          `${b.name}殿、近ごろ『四民平等』などと威勢のよい言葉が流行っておるが……我ら武家や御用達衆が、本当に百姓・町人と全く同じ身分になって世が治まるものかのう？`,
          `${b.name}殿、もし身分制度を解いて『四民平等』にしたら、いざ黒船や内乱が起きたとき、誰が命を張って国と民を守るのだ？`
        ];
        lineA = pick(classPrompts);
        if (b.school === 'ritsuryo2') {
          lineB = `勘違いなさるな！ 我らの四民平等とは武士を落とすことではなく、学識・開拓・技能で元服を果たした農工商を「農士・技術士・学士」として武士と対等な公民へ引き上げることよ！ もちろん重い責務と家門の徳は一生背負ってもらうがな！`;
        } else if (b.school === 'doitsugaku') {
          lineB = `列強と戦うには百姓・町人からも兵と税を徴収せねば足りませぬゆえ、法と戸籍の上では『四民平等』と掲げるほかありませぬ。……もっとも、中央の参謀と官僚の座は我ら旧武家と学閥が握っておけば秩序は揺らぎませぬよ。`;
        } else if (b.school === 'futsugaku') {
          lineB = `古い家禄と門地など重荷でしかありませぬ！ 身分制度を丸ごと廃し、仏蘭西流の高等学院を出た一握りの精鋭が平等な市民を導く――その方がよほど我ら有能な者の才覚が活きますぞ！`;
        } else if (b.school === 'eigaku') {
          lineB = `身分で商いや出世を縛るから国が富まぬのですよ！ 身分を解いて自由競争にすれば、結局は資本と教養を持つ我ら武家・豪商が議会と商社を率いることになる――何も恐れることはござらぬ！`;
        } else if (b.school === 'kokugaku') {
          lineB = `帝から見れば公家も武家も百姓もひとしく赤子よ！ ……とはいえ、読み書きも礼節も知らぬ者にいきなり国政を任せるわけにもいかず、やはり修養と元服の筋目は要りましょうな。`;
        } else if (b.school === 'rangaku') {
          lineB = `西洋とて『平等』を謳いながら、実態は貴族院と資産家の選挙権でしっかり線引きをしておるようですぞ。……まあ、我ら武家が食禄だけで遊んでいられる時代が終わるのは確かでしょうな。`;
        } else {
          lineB = `武士が帯刀と家禄を許されておるのは、いざという時に真っ先に命を捨てる務めがあるからこそよ！ 責務もなしに権利だけ『四民平等』と申されては、我ら武門の立つ瀬がござらぬわ！`;
        }
      } else {
        tag = '📜 こんすてぃとーしょん';
        const constPrompts = [
          `${b.name}殿、異国公使が「近代国家には『こんすてぃとーしょん』が必須だ」と説いておったが……要するに我が国の『武家諸法度』や『御定書』とは何が違うのだ？`,
          `${b.name}殿、『こんすてぃとーしょん』とは「国の根本の理」だそうだが……そんなものを紙に書いて縛ったら、いざという時に将軍家や幕閣の手足が縛られはせぬか？`
        ];
        lineA = pick(constPrompts);
        if (b.school === 'ritsuryo2') {
          lineB = `何を今さら異国から教わる必要がありましょうや！ 我が国には聖徳太子の『十七条憲法』と七百一年製の『大宝律令』がすでに千年無停止で動いておりますぞ！ 古法へ省令を当てて刷新すれば、それが世界最古の『こんすてぃとーしょん』なり！`;
        } else if (b.school === 'doitsugaku') {
          lineB = `プロイセン流の『欽定の大法』こそが答えでござる！ 民衆が勝手に作る契約書ではなく、君主が国の秩序として下賜し、皇室を最終調停の要に据えつつ宰相と参謀本部が国を守る――これなら国体も軍制も揺るぎませぬ！`;
        } else if (b.school === 'futsugaku') {
          lineB = `古臭い律令も武家諸法度も今すぐ焼き捨て、仏蘭西流の「市民の契約書」として白紙から『こんすてぃとーしょん』を書き起こすのです！ 君主の大権も特権階級もすべて廃し、民の意思で書き換えられる大法こそ近代の証ぞ！`;
        } else if (b.school === 'eigaku') {
          lineB = `面白いことに、英吉利には一冊にまとめた『こんすてぃとーしょん』すらないそうでござるよ！ 『マグナ・カルタ』以来の古法と議会の判例を積み重ねて王権を縛り、商いと自由を守るのだとか。`;
        } else if (b.school === 'kokugaku') {
          lineB = `異国のように王と民が疑い合って紙に誓約書を書くなど浅ましい話よ！ 我が国は神代より続く皇統そのものが国体であり、一片の紙切れで書き尽くせるものではござらぬ！`;
        } else if (b.school === 'rangaku') {
          lineB = `蘭書では「国の大法・根本の掟」と訳しますな。……要は「時の権力者が気まぐれで法を曲げぬための約束事」だそうですが、なるほど、それがないと西洋の銀行は国債を買ってくれぬらしいですぞ！`;
        } else {
          lineB = `異国の紙切れで国を縛るまでもござらぬ！ 「天は上にあり、地は下にあり」という上下定分の理を守り、上に立つ者が『克己復礼』を貫けば、東照神君の諸法度のもと世はおのずから治まるのでござるよ！`;
        }
      }
    } else if (greedyOff && r < 0.66) {
      // 強欲キャラの密談・賄賂シーン（閻魔帳『利権・粉飾』の推理ヒント！）
      a = greedyOff; b = pick(active.filter(x => x.id !== a.id)); tag = '💰 利権密談';
      if (b.hidden.greed >= 7) {
        lineA = `${b.name}殿、御用達商人から底に山吹色の菓子折が届きましたぞ。今度の普請予算、少し“調整”しますかな？`;
        lineB = `ふふふ、${a.name}殿も悪よのう……。帳簿の辻褄は勘定方でうまく合わせておきますぞ。`;
      } else {
        lineA = `${b.name}殿、株仲間や運上金の件、少し融通を利かせれば互いの懐が温まりますぞ？`;
        lineB = `馬鹿者！ 賄賂など受け取れば大老の閻魔帳に記されるぞ！ 今すぐ突き返せ！`;
      }
    } else if (coverupOff && r < 0.72) {
      // 事なかれ隠蔽キャラの会話（閻魔帳『事なかれ隠蔽』のヒント！）
      a = coverupOff; b = pick(active.filter(x => x.id !== a.id)); tag = '🙈 事なかれ';
      lineA = `品川宿に怪しい浪士が潜伏しているとの噂ですが、わざわざ大老へ上げず“市中ハ平穏ナリ”で済ませましょうぞ。`;
      lineB = b.hidden.coverup >= 7
        ? `それが賢明ですな。余計な警報を出して責任を問われてはかないませぬ。`
        : `ふざけるな！ 治安悪化を隠蔽したら、雪の登城途中に大老が浪士へ襲われるぞ！`;
    } else if (rogueOff && r < 0.82) {
      // 独断突破キャラ vs 慎重派の衝突（自分が老中なら「他の老中方の根回し」、奉行以下なら「老中方のハンコリレー」へ役職分岐！）
      a = rogueOff; b = pick(active.filter(x => x.id !== a.id)); tag = '⚡ 独断衝突';
      const aNode = getNode(a.assigned);
      const isRoju = aNode && aNode.tier <= 1;
      lineA = isRoju
        ? `他の老中方の根回しなど待っておれるか！ 大老の決裁を待たずに私の独断で布告してしまうぞ！`
        : `老中方のハンコリレーなど待っておれるか！ 現場の判断でさっさと進めて既成事実にしてしまうぞ！`;
      lineB = b.hidden.edoOs >= 7
        ? `先例と合議を無視するとは何事か！ 独断専行は切腹ものだぞ！`
        : `気持ちは分かりますが、やりすぎると保守派の反発が爆発しますぞ…。`;
    } else if (r < 0.91) {
      // 薩長・朝廷の暗躍に関する城内トーク！
      const satsuma = state.domains.find(d => d.id === 'satsuma');
      const choshu = state.domains.find(d => d.id === 'choshu');
      tag = '🏯 薩長・朝廷';
      if (Math.random() < 0.5) {
        lineA = satsuma?.exposed
          ? `噂では薩摩（密造兵力${satsuma.hiddenArmy}相当）と長州が英国商人から密かに洋式銃を買い集めているとか…。`
          : `噂では薩摩と長州が英国商人から密かに洋式銃を買い集めているとか…。`;
        lineB = `御庭番を潜入させて証拠を掴まねば、いつか幕府がひっくり返されますぞ！`;
      } else {
        lineA = `京都の朝廷では地下家（下級公家）たちが過激な攘夷論を煽っているようですな。`;
        lineB = `律令制OSの本丸である朝廷を敵に回せば、錦の御旗を奪われますぞ！`;
      }
    } else if (a.privateFaction === b.privateFaction) {
      const pf = GameData.PRIVATE_FACTIONS[a.privateFaction];
      tag = `${pf.icon}${pf.label}`;
      lineA = `${b.name}殿、執務の合間に${pf.label}の談義でもいかがかな？`;
      lineB = `おお！ 政策では対立しても${a.name}殿とは趣味が合いますな！`;
    } else {
      tag = '📜 蘭書・時事';
      lineA = `近頃の${state.openState === 'sakoku' ? 'オランダ風説書' : '横浜の英字新聞'}、お読みになりましたか？`;
      lineB = b.school === 'rangaku' ? `ええ、蒸気船と電信の技術は驚異的です。早く開成所で実験したいものですな！` : `異国の話ばかりで頭が痛いですわい。まずは江戸の米価を安定させねば。`;
    }

    state.chatterLog.unshift({
      id: chatterSeq++, year: state.year, month: state.month, tag,
      aId: a.id, aName: a.name, aPost: postOf(a),
      bId: b.id, bName: b.name, bPost: postOf(b),
      lineA, lineB
    });
    if (state.chatterLog.length > 50) state.chatterLog.pop();
  }

  function update(dt) {
    if (!state || !state.started || state.ended) return;
    // マニュアル・閻魔帳・推薦・番付・資料集など閲覧系モーダルが開いている間は電信開通前でも自動ポーズ
    const hasOpenUiModal = typeof document !== 'undefined' && ['manualModal', 'enmaModal', 'recommendModal', 'rankingModal', 'archiveModal'].some((id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    });
    if (state.councilActive || state.activePopup || state.pendingDecision || hasOpenUiModal) return;
    if (state.paused && state.canPause) return;

    const scaledDt = dt * state.speed;
    for (const n of state.nodes) { if (n.flashTimer > 0) n.flashTimer = Math.max(0, n.flashTimer - dt); }

    for (let i = state.packets.length - 1; i >= 0; i--) {
      const p = state.packets[i];
      const spd = getEdgeSpeed(p.fromId, p.toId, !!p.policyRunId, !!p.incidentId, !!p.envoyId);
      p.progress += scaledDt * spd;
      if (p.progress >= 1) {
        if (p.policyRunId) {
          advancePolicyRun(p.policyRunId);
        } else if (p.direction === 'envoy' && p.envoyId) {
          advanceEnvoyPacket(p);
        } else if (p.direction === 'relay' && p.customRoute) {
          // 実務たらい回し案件がノードへ到達 → その部署のキャパを物理的に消費！
          if (p.incidentId) {
            const arrived = getNode(p.toId);
            if (arrived) {
              arrived.queue = Math.min(40, arrived.queue + (p.loadPerHop || 2));
              arrived.overloaded = arrived.queue > 2 || arrived.capacity === 0;
              arrived.flashTimer = 0.7;
              // 遠隔異国船漂着が長崎奉行へ到達 → 各地（越後・常陸・対馬等）へ出張不在でパンク！
              if (arrived.id === 'nagasaki' && p.nagasakiAwayMonths > 0) {
                const pl = p.incidentPlace || '遠国';
                arrived.awayMonths = Math.max(arrived.awayMonths || 0, p.nagasakiAwayMonths);
                arrived.awayReason = `${pl}出張中`;
                recalcAllCapacities();
                pushInbox({
                  category: 'crisis', priority: 'urgent',
                  title: `【たらい回しパンク】長崎奉行が${pl}対応へ出張不在！`,
                  summary: `${pl}漂着の異国船を祖法通り長崎へ回した結果、長崎奉行が2ヶ月間出張不在（処理容量半減）に！`,
                  body: '『外国奉行』を新設すれば、大老直轄で即応でき長崎のパンクを防げます。',
                  urgent: true
                });
                if (window.GameAudio) GameAudio.playWarning();
              }
            }
          }
          const nextIdx = p.routeIdx + 1;
          if (nextIdx < p.customRoute.length - 1) {
            state.packets.push({
              id: packetSeq++, docType: p.docType, fromId: p.customRoute[nextIdx], toId: p.customRoute[nextIdx + 1],
              progress: 0, direction: 'relay', customRoute: p.customRoute, routeIdx: nextIdx,
              incidentId: p.incidentId, incidentLabel: p.incidentLabel, incidentPlace: p.incidentPlace,
              loadPerHop: p.loadPerHop, nagasakiAwayMonths: p.nagasakiAwayMonths
            });
          } else if (p.incidentId) {
            // ★最終決裁者へ到達！ 担当者の性格によって治安・庶民支持・薩長軍備へ実影響が発生！
            resolveIncidentAtFinalNode(p, getNode(p.toId));
          }
        } else if (p.direction === 'up') {
          const target = getNode(p.toId);
          // 空席停止中（capacity === 0）のノードでは視覚パケットもそこでピタッと止める！
          if (target && target.parent && target.capacity > 0) {
            spawnPacket(p.docType, target.id, target.parent, 'up');
          }
        }
        state.packets.splice(i, 1);
      }
    }

    state.monthProgress += scaledDt / state.monthDuration;
    if (state.monthProgress >= 1) {
      state.monthProgress -= 1;
      processMonthlyTick();
    }
  }

  // 単一経路の厳密流量計算（二重計上ゼロ＋空席停止ノードでは視覚パケットも完全停止！）
  function pushFlowChain(docType, chainIds, count) {
    const startNode = getNode(chainIds[0]);
    if (chainIds.length >= 2 && startNode && startNode.capacity > 0) {
      spawnPacket(docType, chainIds[0], startNode.parent || chainIds[1], 'up');
    }
    let passing = count;
    for (const nid of chainIds) {
      const n = getNode(nid);
      if (!n) continue;
      const rem = Math.max(0, n.capacity - n.processed);
      const handled = Math.min(passing, rem);
      n.processed += handled;
      const overflow = passing - handled;
      if (overflow > 0) {
        n.queue = Math.min(40, n.queue + overflow);
        n.overloaded = true;
      }
      passing = handled; // 処理できた分だけが親へ上がる！（空席ならここで0になり完全停止）
      if (passing <= 0) break;
    }
  }

  function processMonthlyTick() {
    state.month++;
    if (state.month > 12) {
      state.month = 1; state.year++;
      state.recCache = {};
      // 加齢＆開成所学習
      state.officials.forEach(o => {
        if (!o.alive || o.retired) return;
        o.age++;
        if (o.assigned === 'kaiseisho' || o.assigned === 'tenmon') o.hidden.edoOs = Math.max(1, o.hidden.edoOs - 1);
        if (o.age >= 60 && o.id !== 'player_deputy') o.hidden.edoOs = Math.min(10, o.hidden.edoOs + 1);
      });
      saveIronman();
      // 3年ごとの「大評定」自動招集（40回割り込みストレスを解消！）
      if ((state.year - 1840) % 3 === 0 && state.year < state.endYear) openCouncil(true);
    }

    for (const k of Object.keys(state.cooldowns)) { if (state.cooldowns[k] > 0) state.cooldowns[k]--; }
    // 出張不在（越後対応など）＆新任着任猶予のカウントダウン
    for (const n of state.nodes) {
      if (n.awayMonths > 0) {
        n.awayMonths--;
        if (n.awayMonths === 0) n.awayReason = '';
      }
      if (n.graceMonths > 0) n.graceMonths--;
    }
    recalcAllCapacities();

    // 1. 歴史イベント＆ポップアップ（開国・第二部開幕ブリーフィング／上様御前問答／天保の改革・鳥居汚職・ペリー・清・仏！）
    if (!state.activePopup && !state.councilActive && !state.pendingDecision) {
      if (state.ritsuryoV2RouteUnlocked && state.openState === 'equal' && !state.ritsuryoV2Adopted && !state.triggeredPopups.ritsuryo_v2_proclaim && !state.triggeredPopups.toba_fushimi && !state.boshinWar && !state.boshinWon && state.court && state.court.upper >= 80) {
        const r2Active = state.officials.filter(o => o.alive && !o.retired && o.assigned && o.school === 'ritsuryo2');
        if (r2Active.length >= 2) {
          state.triggeredPopups.ritsuryo_v2_proclaim = true;
          const names = r2Active.slice(0, 2).map(o => o.name).join('・');
          state.activePopup = {
            id: 'ritsuryo_v2_proclaim',
            title: `⛩ 【歴史的転換・${state.year}年】新律令・太政官制（RitsuryoOS v2.0）奏上！`,
            body: `
              <div style="font-family:monospace;font-size:11.5px;background:#2e0a1e;border:1px solid #f472b6;border-radius:6px;padding:8px 10px;margin-bottom:10px;color:#fbcfe8;line-height:1.5">
                [UPGRADE] RitsuryoOS Kernel 701.Taiho-LTS ➔ Kernel 1870.Ritsuryo-v2.0<br/>
                [MERGE] Privileged App "EdoBakufu.app" ready to merge into Daijokan Core.
              </div>
              律令再興の賢人 <strong>${names}</strong> らが、朝廷・徳川宗家の双方と極秘に根回しを整えました。<br/><br/>
              「大老殿！ 西洋の憲法を丸借りするのではなく、千年の法統たる<strong>大宝律令</strong>を今の世に合わせて刷新いたしましょう！<br/>
              徳川宗家より征夷大将軍の職を朝廷へ奉還し、帝の大詔をもって<strong>徳川宗家を太政大臣</strong>、大老殿を実務の筆頭たる<strong>左大臣（一の上）</strong>へ任じ、<strong>新たな冠位十二階・二官八省・公議の二院（庶民院・貴族院）</strong>を朝廷より布告していただくのです！」
            `,
            choices: [
              {
                label: '⛩ 朝廷へ奏上し、新律令・太政官制の大詔を仰ぐ！（RitsuryoOS v2.0へ進化＆隠し真エンド確定！）',
                apply: (s) => {
                  s.ritsuryoV2Adopted = true;
                  s.backlash = Math.max(0, s.backlash - 25);
                  s.commonerMood = Math.min(100, s.commonerMood + 12);
                  return '朝廷より新律令・太政官制の大詔が発せられた！ 組織図が二官八省スキン（RitsuryoOS v2.0）へ進化した！';
                }
              },
              {
                label: '🌐 奏上を見送り、このまま幕府主導の近代国家路線を維持する',
                apply: () => '賢人らの奏上案を丁重に保留し、現在の近代国家路線を維持した。'
              }
            ]
          };
          if (window.GameAudio) GameAudio.playKabukiFanfare();
        }
      } else if ((state.openState === 'unequal' || state.openState === 'equal') && state.triggeredPopups.phase2_open_briefing && !state.triggeredPopups.shogun_dialogue_r2 && state.miracleCountAtOpen >= 2) {
        state.triggeredPopups.shogun_dialogue_r2 = true;
        const mNames = (state.miraclePolicies || []).slice(0, 3).map(m => `『${m.label}』`).join('や');
        const aoiCrestSvg = `
          <svg viewBox="0 0 80 80" width="60" height="60" style="flex-shrink:0;filter:drop-shadow(0 2px 6px rgba(234,179,8,0.45))">
            <circle cx="40" cy="40" r="37" fill="#0b1120" stroke="#eab308" stroke-width="3.5"/>
            <circle cx="40" cy="40" r="31" fill="none" stroke="#ca8a04" stroke-width="1.4"/>
            <g fill="#eab308" stroke="#0b1120" stroke-width="1">
              <g transform="rotate(0 40 40)">
                <path d="M40 38 C32 32 28 19 34 14 C37 11.5 40 15 40 18 C40 15 43 11.5 46 14 C52 19 48 32 40 38 Z"/>
                <path d="M40 36 L40 20 M40 28 L35 23 M40 28 L45 23" fill="none" stroke="#0b1120" stroke-width="1.2" stroke-linecap="round"/>
              </g>
              <g transform="rotate(120 40 40)">
                <path d="M40 38 C32 32 28 19 34 14 C37 11.5 40 15 40 18 C40 15 43 11.5 46 14 C52 19 48 32 40 38 Z"/>
                <path d="M40 36 L40 20 M40 28 L35 23 M40 28 L45 23" fill="none" stroke="#0b1120" stroke-width="1.2" stroke-linecap="round"/>
              </g>
              <g transform="rotate(240 40 40)">
                <path d="M40 38 C32 32 28 19 34 14 C37 11.5 40 15 40 18 C40 15 43 11.5 46 14 C52 19 48 32 40 38 Z"/>
                <path d="M40 36 L40 20 M40 28 L35 23 M40 28 L45 23" fill="none" stroke="#0b1120" stroke-width="1.2" stroke-linecap="round"/>
              </g>
            </g>
            <circle cx="40" cy="40" r="3.5" fill="#fde047"/>
          </svg>`;
        state.activePopup = {
          id: 'shogun_dialogue_r2',
          title: `【御前問答・${state.year}年】大樹（上様）の問い`,
          body: `
            <div style="display:flex;align-items:center;gap:14px;background:linear-gradient(135deg,#111827,#1e1b2e);border:1px solid #eab308;border-radius:10px;padding:12px 14px;margin-bottom:12px">
              ${aoiCrestSvg}
              <div>
                <div style="font-size:11px;color:#eab308;letter-spacing:0.12em;font-weight:700">江戸城・御座之間（御簾越し）</div>
                <div style="font-size:15px;font-weight:700;color:#fef08a;margin-top:2px">征夷大将軍（上様）</div>
                <div style="font-size:12.5px;color:#e2e8f0;margin-top:5px;line-height:1.6">
                  「大老よ……黒船の威容と異国の条約を前にして、腹を割って申してみよ。<br/>
                  <strong>この国は、西洋に劣っておるのか？</strong>」
                </div>
              </div>
            </div>
            開国前夜までにあなたが積み上げた和風改革（<strong>${mNames}</strong>）の報せは、御簾の奥の上様にも届いていました。<br/>
            幕府の行く末——古来の法統を磨き上げるか、西洋の制度に徹するか——その答えが今、問われています。
          `,
          choices: [
            {
              label: `⛩ 「確かに個別の技術では遅れておるやもしれませぬ。されど${mNames}のごとく、古来よりのならわしと教えによってより良い制度ができている面もございます」`,
              apply: (s) => {
                s.ritsuryoV2RouteUnlocked = true;
                s.backlash = Math.max(0, s.backlash - 8);
                if (s.court) s.court.upper = Math.min(100, s.court.upper + 6);
                addDualLog('御座之間にて、上様と大老が国体の行く末について長時間密議。', `【隠しルート解禁】上様の御前問答にて「古来の教えを活かした独自近代化」を言上！ 城内の国学派碩学たちの間に「律令の再解釈」の機運が静かに芽生え始めた！`);
                return '上様は深く頷かれ、「ならば古来の法統を捨てずにこの国を新しくせよ」と内諾された！（保守反発-8 / 朝廷支持+6）';
              }
            },
            {
              label: '🌐 「今は臥薪嘗胆の時にございます。攘夷をするにも交易をするにも、まずは西洋に学ばねばなりませぬ」',
              apply: (s) => {
                s.ritsuryoV2RouteUnlocked = false;
                s.techLevel = Math.min(100, s.techLevel + 6);
                s.powers.forEach(p => { p.pressure = Math.max(0, p.pressure - 4); });
                addDualLog('御座之間にて、上様が「西洋の学術を広く採り入れよ」とご沙汰。', '【西洋近代化路線】御前問答にて臥薪嘗胆・西洋学習路線を選択。律令OSは1.1の延命に留め、外国ベースの近代国家OS構築へ舵を切った！');
                return '上様は静かに頷かれ、洋学の積極導入をご裁可された！（技術水準+6 / 列強圧力-4）';
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playHyoshigi();
      } else if ((state.openState === 'unequal' || state.openState === 'equal') && !state.triggeredPopups.phase2_open_briefing) {
        state.triggeredPopups.phase2_open_briefing = true;
        const armyNow = getArmyStatus();
        const bypassCnt = Object.keys(state.builtBypasses || {}).length;
        const polDoneCnt = Object.values(state.completedPolicies || {}).filter(v => v === 'success').length;
        const seppukuCnt = (state.seppukuNames || []).length;
        const finLabel = (state.uiEconomyUnlocked || state.fudgeExposed) ? '実測金庫' : '報告財政';
        const finDisp = Math.round(getDisplayTreasury());
        state.activePopup = {
          id: 'phase2_open_briefing',
          title: `⚓ 【第二部・開幕】鎖国ファイアウォール解除（${state.year}年・開国ブリーフィング）`,
          body: `
            <div style="font-family:monospace;font-size:11.5px;background:#020617;border:1px solid #0284c7;border-radius:6px;padding:8px 10px;margin-bottom:10px;color:#7dd3fc;line-height:1.5">
              [PHASE 2] 鎖国FWを解除し19世紀世界ネットワークへ接続完了。<br/>
              &gt; ここから幕末激動編（〜1870年）へ突入します。
            </div>
            <div style="background:#1e293b;border:1px solid #334155;border-radius:6px;padding:8px 10px;margin-bottom:10px;font-size:12px">
              <div style="font-weight:700;color:#fde68a;margin-bottom:4px">📊 第一部（鎖国期）の成果サマリー</div>
              ・${finLabel}：<strong>${finDisp}両</strong> ｜ 技術水準：<strong>${Math.round(state.techLevel)}</strong> ｜ 幕府実戦力：<strong>${armyNow.effectivePower}</strong><br/>
              ・実質制御率：<strong>${state.controlRate}%</strong> ｜ 新設組織：<strong>${bypassCnt}局</strong> ｜ 意図通り実装方針：<strong>${polDoneCnt}件</strong>${seppukuCnt > 0 ? ` ｜ 切腹者：<strong>${seppukuCnt}名</strong>` : ''}
            </div>
            <div style="font-size:12px;line-height:1.6">
              <strong style="color:#f87171">① 経済激変（小判大流出）：</strong>金銀比価差により毎月小判が流出しインフレが加速します。<strong>『貨幣改鋳・近代通貨』</strong>の実装が急務です！<br/>
              <strong style="color:#34d399">② 外交・体制アンロック：</strong>全6ヶ国の<strong>固有外交コマンド</strong>、<strong>洋学（🇬🇧 英式・🇫🇷 仏式）</strong>、および<strong>『大名議会（公議政体）』</strong>が解禁されました！<br/>
              <strong style="color:#38bdf8">③ 第二部の最終目標：</strong>1860年以降に『外国奉行』『貨幣改鋳』『洋式常備軍』『近代特許法』『英国文明国認定』を揃えて<strong>不平等条約改正（ModernStateOS [ROOT] 移行）</strong>を達成するか、1866年以降の<strong>鳥羽・伏見〜戊辰戦争</strong>を制して1870年を迎えよ！
            </div>
          `,
          choices: [
            { label: '⚓ 了解！ 第二部『幕末開国・近代国家OS移行編』を開始する ▶', apply: () => '第二部・幕末開国編が開幕！ 不平等条約改正と近代国家OS移行を目指せ！' }
          ]
        };
        if (window.GameAudio) GameAudio.playHyoshigi();
      } else if (state.year === 1841 && state.month === 5 && !state.triggeredPopups.tenpo_reform && getOfficialAt('roju_fin')?.id === 'mizuno') {
        state.triggeredPopups.tenpo_reform = true;
        state.activePopup = {
          id: 'tenpo_reform',
          title: '【歴史事案・1841年】勝手掛老中・水野忠邦が『天保の改革』を強硬提案！',
          body: '「大老殿！ 幕府財政の立て直しと風紀粛正のため、今こそ享保・寛政に倣う<strong>『天保の改革（贅沢禁止・芝居小屋制限・株仲間解散・人返し令）』</strong>を断行すべきです！」',
          choices: [
            {
              label: 'A案：水野の『天保の改革』を全面承認する（金庫+120両・保守反発-18 / だが景気冷え込み庶民-18・治安-10・生産-90）',
              apply: (s) => {
                addMoney(120);
                s.backlash = Math.max(0, s.backlash - 18);
                s.commonerMood = Math.max(0, s.commonerMood - 18);
                s.edoSecurity = Math.max(0, s.edoSecurity - 10);
                s.realProduction = Math.max(150, s.realProduction - 90);
                s.ricePrice = Math.min(2.9, s.ricePrice + 0.14);
                return '天保の改革を断行！ 保守派は喝采したが、株仲間解散で流通が混乱し江戸の庶民が凍りついた！';
              }
            },
            {
              label: 'B案：「時代遅れの緊縮だ！」と水野案を却下する（庶民+8・生産+40 / 保守反発+18！）',
              apply: (s) => {
                s.commonerMood = Math.min(100, s.commonerMood + 8);
                s.realProduction += 40;
                s.backlash = Math.min(100, s.backlash + 18);
                return '水野の天保の改革を一蹴！ 江戸の商人は喜んだが、譜代保守派の恨みを買った（反発+18）！';
              }
            },
            {
              label: '🙈 C案：南町奉行（遠山景元）へ「現場のさじ加減（骨抜き運用）」を命じる（特殊3段曲解ルート発生！）',
              apply: () => {
                launchTenpoSpecialRun();
                return '天保の改革の柔軟運用を水野→遠山→鳥居ラインへ流した！ 組織図のパケットを見守ろう…';
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playHyoshigi();
      } else if (state.year === 1842 && state.month === 5 && !state.triggeredPopups.torii_corruption && getOfficialAt('kanjo')?.id === 'torii') {
        state.triggeredPopups.torii_corruption = true;
        state.activePopup = {
          id: 'torii_corruption',
          title: '【目安箱密告！】妖怪・鳥居耀蔵（勘定奉行）の巨額汚職疑惑！',
          body: '目安箱に衝撃の密告状が投函されました！ 勘定奉行・鳥居耀蔵と金座頭取・後藤三右衛門が裏で組み、改鋳の利益と帳簿を粉飾して巨額の賄賂を懐に入れているとのこと！<br/><br/>（※通常時は現職の更迭不可。1843年1月の初定期大評定でクビにできます！）',
          choices: [
            { label: '🔍 直ちに帳簿監査を入れる（勘定の粉飾を早期暴露！ 実測金庫開示 / 保守反発+10）', apply: (s) => { s.fudgeExposed = true; s.reportedTreasury = s.treasury; s.backlash = Math.min(100, s.backlash + 10); return '鳥居耀蔵の帳簿改竄を暴き、実測の幕府金庫を開示した！ 1843年の大評定で必ず更迭せよ！'; } },
            { label: '🤫 波風を立てず1843年の定期大評定まで泳がせる（保守反発-4 / 裏金庫-50両）', apply: (s) => { s.treasury -= 50; s.backlash = Math.max(0, s.backlash - 4); return '今は黙認して1843年の大評定を待つことにした（鳥居が裏で50両抜き取った…）。'; } },
            { label: '🙈 放置：御庭番へ内偵を丸投げする（現任の御庭番頭の能力で自動処理！）', apply: (s) => { const spy = getOfficialAt('oniwaban'); if (spy && spy.hidden.skill >= 7) { addMoney(60); s.fudgeExposed = true; s.reportedTreasury = s.treasury; return `【丸投げ大成功！】有能な${spy.name}が鳥居の隠し蔵を突き止め60両を回収＆粉飾を暴露した！`; } s.treasury -= 40; return '御庭番の内偵が鳥居に察知され、証拠を隠滅されてしまった…。'; } }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      } else if (!state.triggeredPopups.ezo_russia_alert && (state.year >= 1845 || (state.powers.find(p => p.id === 'ru')?.pressure || 0) >= 35)) {
        state.triggeredPopups.ezo_russia_alert = true;
        state.ezoThreatDetected = true;
        state.activePopup = {
          id: 'ezo_russia_alert',
          title: `【北方異常検知・${state.year}年】蝦夷地方面に未定義の外部トラフィック急増！`,
          body: `
            <div style="font-family:monospace;font-size:11.5px;background:#020617;border:1px solid #ef4444;border-radius:6px;padding:8px 10px;margin-bottom:10px;color:#fca5a5;line-height:1.5">
              [ALERT] Northern Border (Ezo/Sakhalin) — Unauthorized Traffic Spike Detected!<br/>
              [WARN] Foreign origin: Russian_Empire (Kamchatka / Okhotsk)<br/>
              &gt; 律令制OSの北端境界に未知の外部アクセスが急増中！
            </div>
            「大老殿！ 松前藩から妙な飛脚が届きましてな……<br/>
            <strong>『どうも、“おろしあ”？なる異国の民が、蝦夷の北の方へ勝手に入り込んで住み着き始めたらしいですぞ』</strong>とのこと！<br/><br/>
            これを受け、幕閣もようやく<strong>『蝦夷地測量・北方防衛』</strong>の起案を認める構えです。初動をいかがいたしましょう？」
          `,
          choices: [
            {
              label: '🧭 了解！ 直ちに測量計画を立てよ（『蝦夷地測量・北方防衛』を方針リストへ解禁）',
              apply: () => 'おろしあ（ロシア帝国）の南下を正式認知！ 『蝦夷地測量・北方防衛』が発令可能になりました！'
            },
            {
              label: '💰 まずは松前藩へ警戒費を送って時間稼ぎする（財政-40両 / 露圧力-8・方針解禁）',
              apply: (s) => {
                spendMoney(40);
                const ru = s.powers.find(p => p.id === 'ru');
                if (ru) ru.pressure = Math.max(5, ru.pressure - 8);
                return '松前藩へ40両の警戒費を送りロシアの南下を一時牽制した！（『蝦夷地測量』解禁）';
              }
            },
            {
              label: '🙈 「北の果てなど放っておけ」と先送りする（保守反発-5 / 露圧力+10・方針解禁）',
              apply: (s) => {
                s.backlash = Math.max(0, s.backlash - 5);
                const ru = s.powers.find(p => p.id === 'ru');
                if (ru) ru.pressure = Math.min(95, ru.pressure + 10);
                return '北方問題を先送りしたことで保守派は安心したが、ロシアの南下が加速した！（※『蝦夷地測量』は解禁済み）';
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      } else if (state.ezoSurveyed && state.builtBypasses.hakodate && state.year >= 1848 && !state.triggeredPopups.ezo_development) {
        state.triggeredPopups.ezo_development = true;
        state.activePopup = {
          id: 'ezo_development',
          title: `【北方開拓・${state.year}年】箱館奉行より「奥羽諸藩・蝦夷地分領開拓」の上申！`,
          body: '蝦夷地測量と箱館奉行の開設を受け、広大な北方領土の警備・開拓案が上がってきました。<br/>経済的な見返りはすぐには出ませんが、<strong>仙台藩（伊達家）や会津藩など奥羽諸藩へ新領地を分与</strong>すれば、北方防衛の要かつ強固な味方として取り込めます！',
          choices: [
            {
              label: '🏯 A案：仙台藩（伊達）・会津藩へ蝦夷地の新領地・警備権を分与する（財政-80両 / 仙台親幕+22・軍備+12・資金+40、会津軍備+6、露圧力-10）',
              apply: (s) => {
                spendMoney(80);
                const sendai = s.domains.find(d => d.id === 'sendai');
                const aizu = s.domains.find(d => d.id === 'aizu');
                if (sendai) { sendai.loyalty = Math.min(100, sendai.loyalty + 22); sendai.hiddenArmy += 12; sendai.hiddenCash += 40; }
                if (aizu) { aizu.loyalty = Math.min(100, aizu.loyalty + 10); aizu.hiddenArmy += 6; }
                s.realProduction += 50;
                const ru = s.powers.find(p => p.id === 'ru');
                if (ru) ru.pressure = Math.max(5, ru.pressure - 10);
                return '奥羽諸藩へ蝦夷地の新領地を分与！ 仙台藩（伊達家）が幕府への信頼と軍備を大きく高めた！';
              }
            },
            {
              label: '⭐ B案：幕府直轄の屯田開拓と「五稜郭」築城に専念する（財政-90両 / 幕府軍事+14・露圧力-16・技術+3）',
              apply: (s) => {
                spendMoney(90);
                s.militaryPower += 14;
                s.techLevel = Math.min(100, s.techLevel + 3);
                const ru = s.powers.find(p => p.id === 'ru');
                if (ru) ru.pressure = Math.max(5, ru.pressure - 16);
                return '箱館に洋式星形要塞『五稜郭』を築城！ 北方防衛力とロシアへの抑止力が飛躍的に高まった！';
              }
            },
            {
              label: '🙈 C案：箱館奉行へ開拓方針を一任する（現任の箱館奉行の能力・性格で自動処理！）',
              apply: (s) => {
                const off = getOfficialAt('hakodate');
                const sendai = s.domains.find(d => d.id === 'sendai');
                if (!off) return '【丸投げ失敗】箱館奉行が空席だったため、開拓計画は雪に埋もれて立ち消えになった…。';
                const h = off.hidden;
                if (h.skill >= 7 && h.greed <= 5) {
                  if (sendai) { addDomainLoyalty(sendai, 16); sendai.hiddenArmy += 8; }
                  s.realProduction += 60;
                  return `【丸投げ大成功！】有能な${off.name}（箱館奉行）が伊達家と巧みに協定を結び、ノーコストで蝦夷開拓と仙台藩の親幕化を達成した！`;
                } else if (h.greed >= 7 && h.skill >= 7) {
                  addMoney(45);
                  const ru = s.powers.find(p => p.id === 'ru');
                  if (ru) ru.pressure = Math.max(5, ru.pressure - 10);
                  if (sendai) addDomainLoyalty(sendai, 6);
                  return `【毒をもって毒を制す！】${off.name}（箱館奉行）が「北方の利権を露助に渡すか！」とロシア密漁船と場所請負商人から法外な関税を巻き上げた！（幕府+45両・露圧力-10・仙台親幕+6！）`;
                } else if (h.greed >= 7) {
                  addMoney(40);
                  if (sendai) sendai.loyalty = Math.max(10, sendai.loyalty - 8);
                  return `【強欲中抜き！】${off.name}が蝦夷地の昆布・鮭漁業権を御用商人に売り払い懐を肥やした！（幕府+40両 / 仙台藩が不信感で親幕-8）`;
                } else {
                  s.realProduction += 20;
                  return `${off.name}が松前藩の顔を立てつつ先例通り小規模な開拓を進めた（生産+20）。`;
                }
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playHyoshigi();
      } else if (!state.ezoSurveyed && state.year >= 1854 && !state.triggeredPopups.putyatin_arrival) {
        state.triggeredPopups.putyatin_arrival = true;
        state.ezoThreatDetected = true;
        const ru = state.powers.find(p => p.id === 'ru');
        if (ru) ru.pressure = Math.min(92, ru.pressure + 18);
        state.activePopup = {
          id: 'putyatin_arrival',
          title: `【号外！ ${state.year}年・プチャーチン艦隊来航】蝦夷地放置のツケ！ ロシアが国境画定を強硬要求！`,
          body: '蝦夷地の測量・防衛を放置していた結果、ロシア帝国プチャーチン提督の艦隊が来航！<br/>「境界の曖昧な樺太・千島・北蝦夷は我が帝国の領土である！」と強硬な国境交渉を迫ってきました！',
          choices: [
            {
              label: '📜 A案：不利な国境案を呑んで軍事衝突を避ける（露圧力-14 / 保守反発+16・朝廷+12・仙台藩親幕-10）',
              apply: (s) => {
                if (ru) ru.pressure = Math.max(5, ru.pressure - 14);
                s.backlash = Math.min(100, s.backlash + 16);
                s.court.lower = Math.min(100, s.court.lower + 12);
                const sendai = s.domains.find(d => d.id === 'sendai');
                if (sendai) sendai.loyalty = Math.max(10, sendai.loyalty - 10);
                return '北方領土での譲歩により開戦は免れたが、朝廷・保守派・奥羽諸藩の失望を買った！';
              }
            },
            {
              label: '⚔ B案：強硬要求を突っぱね、緊急で北方へ軍費を投じる（財政-100両 / 露圧力+12・幕府軍事+8・保守反発-6）',
              apply: (s) => {
                spendMoney(100);
                if (ru) ru.pressure = Math.min(95, ru.pressure + 12);
                s.militaryPower += 8;
                s.backlash = Math.max(0, s.backlash - 6);
                return '100両を投じてプチャーチンの要求を一蹴！ 国内の威信は保ったがロシアの圧力がさらに高まった！';
              }
            },
            {
              label: '🙈 C案：外交担当（外国奉行／長崎奉行）へ国境交渉を一任する（学派・能力で分岐！）',
              apply: (s) => {
                const dipId = s.builtBypasses.gaikoku ? 'gaikoku' : (s.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : 'nagasaki');
                const off = getOfficialAt(dipId);
                if (off && (off.school === 'rangaku' || off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'eifutsu') && off.hidden.skill >= 7) {
                  if (ru) ru.pressure = Math.max(5, ru.pressure - 12);
                  return `【名外交！】${off.name}が国際法と誠意ある粘り腰でプチャーチンを感服させ、対等に近い国境合意を引き出した！（露圧力-12）`;
                }
                if (ru) ru.pressure = Math.min(95, ru.pressure + 16);
                s.backlash = Math.min(100, s.backlash + 12);
                return `【交渉難航】${off ? off.name : '担当者'}が前例論で押し切ろうとして交渉決裂！ ロシアの圧力が急増した！（露圧力+16・反発+12）`;
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      } else if (state.year === 1853 && state.month === 6 && !state.triggeredPopups.perry) {
        state.triggeredPopups.perry = true;
        state.blackShipsArrived = true;
        state.ricePrice = Math.min(2.6, state.ricePrice + 0.42);
        const usP = state.powers.find(p => p.id === 'us');
        const ukP = state.powers.find(p => p.id === 'uk');
        if (usP) usP.pressure = Math.min(92, usP.pressure + 28);
        if (ukP) ukP.pressure = Math.min(92, ukP.pressure + 16);
        if (state.openState !== 'unequal') {
          state.activePopup = {
            id: 'perry_black_ships',
            title: `【号外！ ${state.year}年・黒船来航】ペリー艦隊が強制ネットワーク接続を要求！`,
            body: '米国ペリー艦隊4隻が浦賀沖に出現！ 祖法『鎖国』を破って開国すれば洋学（🇬🇧 英式・🇫🇷 仏式）と高度技術が解禁されますが、不平等条約と国内の暗殺ヘイトが急増します！',
            choices: [
              { label: '📜 不平等条約を呑んで【開国】する（洋学・英式/仏式＆高度技術解禁 / 反発+18）', apply: (s) => { s.openState = 'unequal'; s.treatyPenalty += 16; s.backlash = Math.min(100, s.backlash + 18); s.powers.forEach(p => { if (p.perceptionIdx < 1) p.perceptionIdx = 1; }); triggerWesternIdeologyInflow(); return '二百年の鎖国が終わり、開国（不平等条約）へ移行！ 貿易居留地から洋学（英式・仏式）の流入が始まった！'; } },
              { label: '🔒 鎖国（または浦賀限定）で粘る（英米圧力+28 / 攘夷反発-8）', apply: (s) => { s.backlash = Math.max(0, s.backlash - 8); s.powers.forEach(p => { if (p.id === 'uk' || p.id === 'us') p.pressure = Math.min(98, p.pressure + 28); }); return 'ペリーを突っぱねて時間稼ぎを選んだ！ だが英米の砲撃圧力が急騰！'; } }
            ]
          };
          if (window.GameAudio) GameAudio.playAlert();
        }
      } else if (state.year === 1858 && state.month === 5 && !state.triggeredPopups.qing_tribute) {
        state.triggeredPopups.qing_tribute = true;
        state.activePopup = {
          id: 'qing_tribute',
          title: `【外交地雷・${state.year}年】清国が琉球問題で「日本は朝貢国」と宣言！`,
          body: '琉球の帰属をめぐり、大清帝国が「日本は中華の属国なり」と一方的に通告してきました！ 事なかれ主義でスルーすれば朝廷・国学派がブチ切れます！',
          choices: [
            { label: '毅然と抗議・拒絶する（財政 -60両 / 清国圧力+12・国内威信維持）', apply: (s) => { spendMoney(60); const q = s.powers.find(p => p.id === 'qing'); if (q) q.pressure += 12; return '清国の朝貢認定を一蹴し、独立の面目を保った！'; } },
            { label: '名目だけと割り切って黙認（保守反発 +22・朝廷地下家 +18！）', apply: (s) => { s.qingTributeMarked = true; s.backlash = Math.min(100, s.backlash + 22); s.court.lower = Math.min(100, s.court.lower + 18); return '「清の属国にされた！」と京都と江戸の攘夷派が大炎上した！'; } },
            {
              label: '🙈 放置：長崎奉行へ処理を一任する（担当者の事なかれ度・能力で分岐！）',
              apply: (s) => {
                const off = getOfficialAt('nagasaki');
                if (off && off.hidden.skill >= 7 && off.hidden.coverup <= 5) {
                  return `【丸投げ成功！】有能な${off.name}（長崎奉行）が清国使節の書簡を巧みに突っ返し、ノーコストで面目を保った！`;
                }
                s.qingTributeMarked = true;
                s.backlash = Math.min(100, s.backlash + 24);
                s.court.lower = Math.min(100, s.court.lower + 20);
                return `【事なかれ大事故！】${off ? off.name : '長崎奉行所'}が「まあ名目だけですから」と勝手に朝貢認定を受け入れてしまい、江戸へ戻った途端に朝廷・国学派が大炎上した！（反発+24・朝廷+20！）`;
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      } else if (state.year === 1864 && state.month === 4 && !state.triggeredPopups.french_offer) {
        state.triggeredPopups.french_offer = true;
        state.activePopup = {
          id: 'french_offer',
          title: `【列強外交・${state.year}年】仏公使ロッシュより借款＆軍事顧問団オファー！`,
          body: '英国が薩長に接近する中、フランスが「幕府へナポレオン流の軍事顧問団と製鉄所を提供する」と提案してきました。',
          choices: [
            { label: '仏軍事顧問団を受け入れる（軍事+24・財政+120両 / 英国圧力+12・仏式流入UP）', apply: (s) => { s.militaryPower += 24; addMoney(120); shiftWesternInfluence(0, 16); const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.min(95, uk.pressure + 12); return '仏国顧問団と横須賀製鉄所の支援を獲得！ 城内で洋学・仏式派が勢いを増した！'; } },
            { label: '借金漬けを警戒し自主独立で断る（反発 -8）', apply: (s) => { s.backlash = Math.max(0, s.backlash - 8); return 'フランスの借款提案を丁重に辞退した。'; } }
          ]
        };
        if (window.GameAudio) GameAudio.playHyoshigi();
      } else if (GameData.RANDOM_EVENTS && Math.random() < 0.14) {
        // Step 2：突発イベント（A案 / B案 / 🙈 担当部署へ丸投げ放置！）
        const ev = GameData.RANDOM_EVENTS.find(e => state.year >= e.minYear && (!e.requireOpen || state.openState !== 'sakoku') && !state.triggeredPopups[e.id]);
        if (ev) {
          state.triggeredPopups[ev.id] = true;
          const buildLeaveApply = (eventDef) => (s) => {
            const targetNode = getNode(eventDef.nodeId);
            const off = getOfficialAt(eventDef.nodeId);
            if (!off) {
              s.commonerMood = Math.max(0, s.commonerMood - 12);
              s.edoSecurity = Math.max(0, s.edoSecurity - 10);
              return `【放置失敗】${targetNode?.short || '担当部署'}が空席だったため完全放置され、庶民支持-12・江戸治安-10！`;
            }
            const h = off.hidden;
            if (h.greed >= 7 && h.skill >= 7 && (eventDef.id === 'foreigner_clash' || eventDef.id === 'satsuma_smuggle' || eventDef.id === 'choshu_shimonoseki')) {
              // ★有能な強欲のダークヒーロー活躍：異国のタカリや薩長の密輸資金を逆に巻き上げる！
              if (eventDef.id === 'satsuma_smuggle') {
                const sat = s.domains.find(d => d.id === 'satsuma');
                if (sat) { sat.hiddenCash = Math.max(10, sat.hiddenCash - 50); sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 12); sat.exposed = true; }
                addMoney(65);
                return `【悪徳の凄腕！】${off.name}（${targetNode.short}）が「俺が抜く利権を薩摩ごときに渡すか！」と密輸船を丸ごと差し押さえ！（薩摩資金-50・軍備-12・幕府金庫+65両！）`;
              }
              const uk = s.powers.find(p => p.id === 'uk');
              if (uk) uk.pressure = Math.max(5, uk.pressure - 12);
              addMoney(45);
              return `【悪徳外交の極み！】${off.name}（${targetNode.short}）が「俺の懐に入る金を異国にやれるか！」と法外な港湾料と裏帳簿で列強のタカリを逆に論破・徴収！（幕府金庫+45両・英圧力-12！）`;
            } else if (h.skill >= 8 && h.greed <= 4) {
              s.commonerMood = Math.min(100, s.commonerMood + 6);
              s.edoSecurity = Math.min(100, s.edoSecurity + 4);
              return `【丸投げ大成功！】有能な${off.name}（${targetNode.short}）が現場の機転でノーコスト解決！（庶民+6・治安+4）`;
            } else if (h.greed >= 7) {
              s.commonerMood = Math.max(0, s.commonerMood - 12);
              s.backlash = Math.min(100, s.backlash + 8);
              return `【強欲曲解！】丸投げされた${off.name}が対策費をこっそり中抜き＆御用達商人へ横流し！ 庶民激怒（庶民-12・反発+8）！`;
            } else if (h.coverup >= 7) {
              s.edoSecurity = Math.max(0, s.edoSecurity - 12);
              return `【事なかれ隠蔽！】丸投げされた${off.name}が「被害軽微・平穏ナリ」と揉み消した結果、現場が悪化（江戸治安-12）！`;
            } else {
              spendMoney(50);
              return `【前例処理】丸投げされた${off.name}が先例通りに50両を使って無難に処理した。`;
            }
          };

          const targetNode = getNode(ev.nodeId);
          const off = getOfficialAt(ev.nodeId);
          const isEdoBias = !off || off.school === 'shushi' || off.school === 'kokugaku' || off.hidden.edoOs >= 7;
          const isWestBias = off && (off.school === 'rangaku' || off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'eifutsu') && !isEdoBias;
          const schLabel = off ? (GameData.SCHOOLS[off.school]?.label || '') : '空席';
          const biasNotice = isWestBias
            ? `<div style="margin-bottom:8px;padding:6px 8px;border-radius:5px;background:#0f2922;border:1px solid #10b981;font-size:11.5px;color:#6ee7b7">🌐 担当（${off.name}・${schLabel}）より<strong>19世紀欧米流の過激案</strong>が上がってきました！</div>`
            : `<div style="margin-bottom:8px;padding:6px 8px;border-radius:5px;background:#2b161b;border:1px solid #ef4444;font-size:11.5px;color:#fca5a5">⚠ 担当（${off ? off.name : '空席'}・${schLabel}）の<strong>江戸OSバイアス</strong>で偏った2案が上がってきました！</div>`;

          const addModernOverride = (label, cost, applyFn) => {
            choices.push({
              label: `⚡ [大老独断] 現場案を却下し「${label}」をねじ込む（${cost > 0 ? `財政-${cost}両・` : ''}反発+12・${targetNode?.short || '現場'}滞留+5）`,
              apply: (s) => {
                if (cost > 0) spendMoney(cost);
                s.backlash = Math.min(100, s.backlash + 12);
                if (targetNode) { targetNode.queue = Math.min(40, targetNode.queue + 5); targetNode.overloaded = true; }
                return applyFn(s);
              }
            });
          };

          const choices = [];
          if (ev.id === 'edo_fire') {
            if (isWestBias) {
              choices.push({ label: 'A案（19C巴里改造流）：焼け跡の裏長屋を強制収用し、大砲が通る「大広小路（巴里式直線大通り）」へ区画整理！（生産+110・治安+10 / 庶民-14）', apply: (s) => { s.realProduction += 110; s.edoSecurity = Math.min(100, s.edoSecurity + 10); s.commonerMood = Math.max(0, s.commonerMood - 14); return '仏蘭西・巴里の大改修に倣い大広小路を強行！ 近代都市化と治安は進んだが立ち退かされた町民が激怒した！'; } });
              choices.push({ label: 'B案（19C救貧法流）：英国の救貧法に倣い、石川島の「人足寄場」を大拡張して被災民を収容・無償労役させる！（財政+40両・生産+60 / 庶民-16）', apply: (s) => { addMoney(40); s.realProduction += 60; s.commonerMood = Math.max(0, s.commonerMood - 16); return '英国ワークハウス流の「大・人足寄場」へ被災民を収容！ 財政は浮いたが江戸中から怨嗟の声が上がった！'; } });
            } else {
              choices.push({ label: 'A案（江戸OS流）：豪商へ強制御用金を課し、町人には「火の用心と倹約」を説教する（財政+30両・反発-6 / 庶民-12）', apply: (s) => { addMoney(30); s.backlash = Math.max(0, s.backlash - 6); s.commonerMood = Math.max(0, s.commonerMood - 12); return '御用金と倹約説教で済ませた結果、被災した江戸町民の不満が爆発した！'; } });
              choices.push({ label: 'B案（江戸OS流）：火消し組の面目を立て、芝居小屋を禁じて自粛令を出す（反発-8 / 庶民-10・生産-40）', apply: (s) => { s.backlash = Math.max(0, s.backlash - 8); s.commonerMood = Math.max(0, s.commonerMood - 10); s.realProduction = Math.max(150, s.realProduction - 40); return '自粛令で保守派は満足したが、江戸の景気が冷え込んだ…。'; } });
            }
            addModernOverride('幕府金庫100両で迅速救済＆防火建築補助', 100, (s) => { s.commonerMood = Math.min(100, s.commonerMood + 14); s.edoSecurity = Math.min(100, s.edoSecurity + 8); return '大老の独断で現代流の迅速救済を断行！ 江戸市民の信頼を獲得した！'; });
          } else if (ev.id === 'cholera') {
            if (isWestBias) {
              choices.push({ label: 'A案（19C悪気説流）：西洋最先端の「悪気（ミアズマ）説」に基づき、毒気の源たる裏長屋を焼き払って火除地にする！（流行即鎮静・治安+6 / 庶民-16）', apply: (s) => { s.edoSecurity = Math.min(100, s.edoSecurity + 6); s.commonerMood = Math.max(0, s.commonerMood - 16); return '西洋の悪気説で裏長屋を焼き払った！ 疫病は収まったが焼け出された庶民が暴動寸前！'; } });
              choices.push({ label: 'B案（19C兵隊封鎖流）：洋式歩兵で貧民町を完全封鎖し、患者を「石川島・隔離寄場」へ強制収容する！（財政-40両・庶民-10・反発+8）', apply: (s) => { spendMoney(40); s.commonerMood = Math.max(0, s.commonerMood - 10); s.backlash = Math.min(100, s.backlash + 8); return '洋式歩兵による強権封鎖と隔離寄場で流行は止めたが、江戸市中は恐怖に包まれた！'; } });
            } else {
              choices.push({ label: 'A案（江戸OS流）：寺社で大規模な疫病退散祈祷を実施し、お札を配る（財政-40両・反発-8 / 庶民-10）', apply: (s) => { spendMoney(40); s.backlash = Math.max(0, s.backlash - 8); s.commonerMood = Math.max(0, s.commonerMood - 10); return '大祈祷で保守派は喜んだが、コレラの被害は止まらなかった…。'; } });
              choices.push({ label: 'B案（攘夷OS流）：「異人が井戸に毒を投げた！」と外国人居留地を封鎖する（反発-10 / 英米圧力+16！）', apply: (s) => { s.backlash = Math.max(0, s.backlash - 10); s.powers.forEach(p => { if (p.id === 'uk' || p.id === 'us') p.pressure = Math.min(98, p.pressure + 16); }); return '居留地封鎖で攘夷派は歓喜したが、英米公使が激怒した！'; } });
            }
            addModernOverride('蘭方医による近代衛生令＆煮沸消毒の徹底', 80, (s) => { s.commonerMood = Math.min(100, s.commonerMood + 10); s.edoSecurity = Math.min(100, s.edoSecurity + 6); return '大老の独断で煮沸消毒と近代隔離を徹底！ 最小被害でコレラを鎮圧した！'; });
          } else if (ev.id === 'foreigner_clash') {
            if (isWestBias) {
              choices.push({ label: 'A案（19C帝国主義流）：万国公法に倣い、犯人の属する藩の港を英国へ一時租借地として差し出す！（英圧力-22 / 朝廷+18・反発+16！）', apply: (s) => { const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.max(5, uk.pressure - 22); s.court.lower = Math.min(100, s.court.lower + 18); s.backlash = Math.min(100, s.backlash + 16); return '19C流の租借地提供で英国は大満足したが、国内の尊王攘夷派が大爆発した！'; } });
              choices.push({ label: 'B案（19C列強均衡流）：英国の宿敵フランスへ軍事同盟を打診し、英艦隊を牽制する！（英圧力-6・仏軍事+10 / 財政-60両）', apply: (s) => { spendMoney(60); const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.max(5, uk.pressure - 6); s.militaryPower += 10; return '英仏対立を逆手に取ったマキャベリ外交で英国の砲撃を牽制した！'; } });
            } else {
              choices.push({ label: 'A案（攘夷OS流）：「無礼な異人を斬ったのは天誅！」と犯人を庇って時間稼ぎ（反発-8 / 英国圧力+20！）', apply: (s) => { s.backlash = Math.max(0, s.backlash - 8); const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.min(98, uk.pressure + 20); return '攘夷派の拍手と引き換えに、英国艦隊の砲撃圧力が臨界寸前へ！'; } });
              choices.push({ label: 'B案（事なかれ流）：「街道に異人はいなかった」と揉み消しを図る（英国圧力+14・江戸治安-6）', apply: (s) => { const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.min(98, uk.pressure + 14); s.edoSecurity = Math.max(0, s.edoSecurity - 6); return '見え透いた隠蔽に英国公使が激怒した！'; } });
            }
            addModernOverride('国際法に則り賠償金100両＆厳正捜査を約す', 100, (s) => { const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.max(5, uk.pressure - 18); return '大老の独断で近代外交の筋を通し、英国との戦争危機を回避した！'; });
          } else if (ev.id === 'satsuma_smuggle') {
            if (isWestBias) {
              choices.push({ label: 'A案（19C自由貿易流）：薩摩の琉球貿易を幕府公認の「南方特区」へ格上げし、関税3割を召し上げる！（財政+110両・生産+60 / 薩摩軍備+14・反発+10）', apply: (s) => { addMoney(110); s.realProduction += 60; const d = s.domains.find(x => x.id === 'satsuma'); if (d) d.hiddenArmy += 14; s.backlash = Math.min(100, s.backlash + 10); return '19C自由貿易論で琉球特区を公認！ 幕府の税収は潤ったが薩摩の洋式軍備も増強された！'; } });
              choices.push({ label: 'B案（19C砲艦封鎖流）：幕府蒸気船で琉球航路を海上封鎖し、密輸船を国際法上の海賊として拿捕する！（薩摩軍備-22・親幕-18 / 英国圧力+12）', apply: (s) => { const d = s.domains.find(x => x.id === 'satsuma'); if (d) { d.loyalty = Math.max(5, d.loyalty - 18); d.hiddenArmy = Math.max(10, d.hiddenArmy - 22); d.exposed = true; } const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.min(98, uk.pressure + 12); return '海上封鎖で薩摩の密輸網を粉砕したが、英国商人と薩摩の激しい怒りを買った！'; } });
            } else {
              choices.push({ label: ev.choiceA.label, apply: (s) => { const d = s.domains.find(x => x.id === 'satsuma'); if (d) { d.loyalty = Math.max(5, d.loyalty - 15); d.hiddenArmy = Math.max(10, d.hiddenArmy - 18); d.exposed = true; } s.backlash = Math.min(100, s.backlash + 8); return '薩摩の密貿易を厳重摘発！ 軍備を削いだが薩摩との対立が決定的になった！'; } });
              choices.push({ label: ev.choiceB.label, apply: (s) => { addMoney(70); const d = s.domains.find(x => x.id === 'satsuma'); if (d) d.hiddenArmy += 12; return '関税上納と引き換えに薩摩の琉球密貿易を黙認した（薩摩軍備+12）。'; } });
            }
            addModernOverride('御庭番の内偵証拠で密輸商人のみ摘発し薩摩の面目を保つ', 80, (s) => { const d = s.domains.find(x => x.id === 'satsuma'); if (d) { d.hiddenArmy = Math.max(10, d.hiddenArmy - 14); d.exposed = true; } return '大老の独断で密輸ルートだけを精密摘発！ 薩摩との全面衝突を避けつつ密輸軍備を削いだ！'; });
          } else if (ev.id === 'court_secret_edict') {
            choices.push({ label: ev.choiceA.label, apply: (s) => { s.court.lower = Math.max(5, s.court.lower - 14); s.backlash = Math.min(100, s.backlash + 16); s.edoSecurity = Math.max(0, s.edoSecurity - 8); return '過激公家を弾圧して密勅を封じたが、攘夷派の恨みと暗殺リスクが急増した！'; } });
            choices.push({ label: ev.choiceB.label, apply: (s) => { spendMoney(110); s.backlash = Math.max(0, s.backlash - 10); s.court.upper = Math.min(100, s.court.upper + 14); return '朝廷への献金と公武合体工作により、密勅の撤回に成功した！'; } });
          } else if (ev.id === 'choshu_shimonoseki') {
            choices.push({ label: ev.choiceA.label, apply: (s) => { spendMoney(90); const d = s.domains.find(x => x.id === 'choshu'); if (d) d.hiddenArmy = Math.max(10, d.hiddenArmy - 20); s.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 12); }); s.backlash = Math.min(100, s.backlash + 10); return '第一次長州征伐を断行し、列強の報復を未然に防いだ！'; } });
            choices.push({ label: ev.choiceB.label, apply: (s) => { spendMoney(100); s.powers.forEach(p => { p.pressure = Math.max(5, p.pressure - 14); }); const d = s.domains.find(x => x.id === 'choshu'); if (d) d.loyalty = Math.max(5, d.loyalty - 10); return '下関事件の賠償金を幕府が肩代わりして列強を宥めた…。'; } });
          } else if (ev.id === 'satsuei_war') {
            choices.push({
              label: ev.choiceA.label,
              apply: (s) => {
                spendMoney(90);
                const uk = s.powers.find(p => p.id === 'uk'); if (uk) uk.pressure = Math.max(5, uk.pressure - 12);
                s.backlash = Math.min(100, s.backlash + 10);
                s.court.lower = Math.min(100, s.court.lower + 8);
                return '幕府が賠償を肩代わりして薩英の直接癒着を阻止！ だが国内からは「弱腰外交だ！」と反発+10・朝廷過激化+8！';
              }
            });
            choices.push({
              label: ev.choiceB.label,
              apply: (s) => {
                const sat = s.domains.find(d => d.id === 'satsuma'); if (sat) { sat.hiddenArmy += 18; sat.loyalty = Math.max(5, sat.loyalty - 10); }
                s.court.lower = Math.min(100, s.court.lower + 12);
                s.sonnoSpread = Math.min(100, s.sonnoSpread + 8);
                return '高みの見物を決め込んだ結果、薩英が互いを認め合って電撃和解＆軍事提携！ 「やはり朝廷を仰ぐしか！」と尊王論が爆発した！';
              }
            });
            // C案：外交担当（外国奉行がいれば外国奉行、いなければ長崎奉行）の学派・性格による固有曲解処理！
            choices.push({
              label: ev.choiceC.label,
              apply: (s) => {
                const dipNodeId = s.builtBypasses.gaikoku ? 'gaikoku' : (s.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : 'nagasaki');
                const off = getOfficialAt(dipNodeId);
                const post = getNode(dipNodeId)?.short || '外交窓口';
                const sat = s.domains.find(d => d.id === 'satsuma');
                const uk = s.powers.find(p => p.id === 'uk');
                if (!off) {
                  if (sat) sat.hiddenArmy += 18;
                  return `【丸投げ失敗】${post}が空席だったため完全放置され、薩英が電撃同盟を結んだ！（薩摩の密輸軍備+18）`;
                }
                const h = off.hidden;
                if ((off.school === 'eigaku' || off.school === 'futsugaku' || off.school === 'eifutsu' || off.school === 'rangaku') && h.skill >= 8 && h.greed <= 5) {
                  if (sat) sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 8);
                  if (uk) uk.pressure = Math.max(5, uk.pressure - 10);
                  return `【神債権スキーム！】${off.name}（${post}）が「薩摩の領地を担保に賠償金を債権化」して英国を満足させつつ薩摩を借金漬けにした！（幕府負担ゼロ・薩摩軍備-8・英圧力-10！）`;
                } else if (off.school === 'kokugaku') {
                  s.court.lower = Math.min(100, s.court.lower + 15);
                  if (sat) sat.loyalty = Math.min(100, sat.loyalty + 10);
                  if (uk) uk.pressure = Math.min(98, uk.pressure + 15);
                  return `【国学曲解！】${off.name}（${post}）が薩摩の攘夷の勇戦を絶賛し、勝手に朝廷へ戦勝報告＆薩摩へ感状を送ってしまった！（朝廷+15・英圧力+15！）`;
                } else if (h.greed >= 7 && h.skill >= 7) {
                  addMoney(45);
                  if (sat) { sat.hiddenCash = Math.max(0, sat.hiddenCash - 30); sat.hiddenArmy = Math.max(10, sat.hiddenArmy - 6); }
                  if (uk) uk.pressure = Math.max(5, uk.pressure - 6);
                  return `【悪徳外交の凄腕！】${off.name}（${post}）が「俺のシノギに薩英が勝手に手を組むな！」と賠償仲介の利ざやを双方から巻き上げつつ密約を潰した！（幕府+45両・薩摩軍備-6・英圧力-6！）`;
                } else if (h.greed >= 7) {
                  spendMoney(60);
                  if (sat) sat.hiddenArmy += 10;
                  s.backlash = Math.min(100, s.backlash + 6);
                  return `【強欲中抜き！】${off.name}（${post}）が賠償金名目で60両を引き出し、薩摩と英国の双方から仲介手数料を中抜きした！（財政-60両・薩摩軍備+10）`;
                } else {
                  if (sat) sat.hiddenArmy += 16;
                  s.edoSecurity = Math.max(0, s.edoSecurity - 6);
                  return `【事なかれ放置】${off.name}（${post}）が「鹿児島ハ平穏ナリ」と報告して放置した結果、裏で薩英同盟が成立してしまった！（薩摩軍備+16）`;
                }
              }
            });
            state.activePopup = { id: ev.id, title: ev.title, body: ev.body, choices };
            if (window.GameAudio) GameAudio.playAlert();
          } else if (ev.id === 'satcho_alliance') {
            choices.push({ label: ev.choiceA.label, apply: (s) => { spendMoney(60); s.domains.forEach(d => { if (d.group === 'neutral' || d.group === 'others') addDomainLoyalty(d, 16); if (d.id === 'satsuma' || d.id === 'choshu') d.hiddenArmy = Math.max(10, d.hiddenArmy - 10); }); return '薩長密約を天下へ公表し、中立大藩を幕府側へ引き寄せつつ薩長の軍備増強を牽制した！'; } });
            choices.push({ label: ev.choiceB.label, apply: (s) => { s.edoSecurity = Math.min(100, s.edoSecurity + 12); s.backlash = Math.min(100, s.backlash + 15); s.domains.forEach(d => { if (d.id === 'satsuma' || d.id === 'choshu') d.loyalty = Math.max(5, d.loyalty - 18); }); return '江戸の薩長藩邸を先制包囲！ 江戸の治安は保ったが倒幕派との全面対決が迫る！'; } });
          } else {
            // ooku_demand（大奥増額要求）にも担当バイアス2案＋大老独断を横展開！
            if (isWestBias) {
              choices.push({ label: 'A案（19C王室費法流）：欧州立憲君主制に倣い「大奥費を公私分離・上限固定化」する法度を布告！（財政+60両・技術+3 / 反発+16！）', apply: (s) => { addMoney(60); s.techLevel = Math.min(100, s.techLevel + 3); s.backlash = Math.min(100, s.backlash + 16); return '西洋式の王室費分離を強行！ 幕府財政は健全化したが大奥と譜代が大激怒した！'; } });
              choices.push({ label: 'B案（19C社交界流）：増額を認める代わりに、大奥女中へ洋装＆外交晩餐会の接客役を命じる！（財政-80両・英米圧力-8 / 反発+8）', apply: (s) => { spendMoney(80); s.powers.forEach(p => { if (p.id === 'uk' || p.id === 'us') p.pressure = Math.max(5, p.pressure - 8); }); s.backlash = Math.min(100, s.backlash + 8); return '大奥を鹿鳴館風の外交社交界へ改造！ 列強公使には好評だったが城内の保守派が目を剥いた！'; } });
            } else {
              choices.push({ label: ev.choiceA.label, apply: (s) => { spendMoney(100); s.backlash = Math.max(0, s.backlash - 12); return '大奥の顔を立て、城内の保守反発を鎮めた。'; } });
              choices.push({ label: ev.choiceB.label, apply: (s) => { s.backlash = Math.min(100, s.backlash + 14); return '大奥の要求を却下し財政を守ったが、城内の反発が強まった！'; } });
            }
            addModernOverride('半額の50両だけ認めつつ、予算使途の透明化を約束させる', 50, (s) => { s.backlash = Math.max(0, s.backlash - 6); return '大老の独断で折衷案を押し通し、財政と城内融和のバランスを守った！'; });
          }
          if (ev.id !== 'satsuei_war') {
            choices.push({ label: ev.choiceC.label, apply: buildLeaveApply(ev) });
            const biasedIds = ['edo_fire', 'cholera', 'foreigner_clash', 'satsuma_smuggle', 'ooku_demand'];
            const bodyWithNotice = biasedIds.includes(ev.id) ? (biasNotice + ev.body) : ev.body;
            state.activePopup = { id: ev.id, title: ev.title, body: bodyWithNotice, choices };
            if (window.GameAudio) GameAudio.playAlert();
          }
        }
      }
    }

    // 2. 滞留消化＆過負荷連続月カウント＆技術調査・テスト進捗
    for (const n of state.nodes) {
      const digest = Math.min(n.queue, n.capacity);
      n.queue -= digest; n.processed = digest; n.overloaded = n.queue > 2 || n.capacity === 0;
      if (n.overloaded && getOfficialAt(n.id)) n.overloadMonths = (n.overloadMonths || 0) + 1;
      else n.overloadMonths = 0;
    }

    let surveyExtra = 0;
    for (const pol of GameData.POLICIES) {
      const pt = state.policyTech[pol.id];
      if (pt.phase === 'surveying') {
        const dipId = state.builtBypasses.gaikoku ? 'gaikoku' : (state.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : null);
        const nNode = dipId ? getNode(dipId) : getNode('nagasaki');
        const nOff = getOfficialAt(nNode.id);
        if (!dipId) surveyExtra += 3;
        const spdBase = dipId ? (16 + (nOff ? nOff.hidden.skill : 4)) : (nNode.overloaded ? 2 : (6 + (nOff ? nOff.hidden.skill * 0.7 : 2)));
        const spd = spdBase * (state.activeMandate === 'defense' ? 1.35 : (state.activeMandate === 'security' ? 0.85 : 1.0));
        pt.progress = Math.min(100, pt.progress + spd);
        if (pt.progress >= 100) {
          pt.phase = pol.needsTest ? 'surveyed' : 'ready';
          state.techLevel = Math.min(100, state.techLevel + 4);
          pushInbox({ category: 'tech', priority: 'urgent', title: `【調査完了】『${pol.name}』`, summary: pol.needsTest ? '開成所で実用化テストを行ってください！' : '発令可能です！', body: '資料収集完了。', urgent: true });
        }
      } else if (pt.phase === 'testing') {
        const kNode = getNode('kaiseisho');
        const kOff = kNode ? getOfficialAt('kaiseisho') : null;
        if (kNode && kOff && !kNode.overloaded) {
          const tSpd = (11 + kOff.hidden.skill + state.budget.academy * 0.12) * (state.activeMandate === 'industry' ? 1.35 : 1.0);
          pt.progress = Math.min(100, pt.progress + tSpd);
          if (pt.progress >= 100) {
            pt.phase = 'ready'; state.techLevel = Math.min(100, state.techLevel + 6);
            pushInbox({ category: 'tech', priority: 'urgent', title: `【実用化成功】『${pol.name}』`, summary: '全国方針として発令可能です！', body: '開成所テスト合格。', urgent: true });
          }
        }
      }
    }

    // 3. ★動的ルーティング対応の書類フロー（現在の node.parent 配線に沿って実務とパケットが流れる！）
    const finCount = 5 + (state.inflation > 25 ? 2 : 0);
    if (state.builtBypasses.tokkyo) {
      pushFlowChain('fin', buildChainToRoot('tokkyo'), Math.ceil(finCount * 0.55));
      pushFlowChain('fin', buildChainToRoot('kinza'), Math.max(3, Math.floor(finCount * 0.55)));
    } else {
      pushFlowChain('fin', buildChainToRoot('kinza'), finCount);
    }

    if (state.builtBypasses.kita_machi) {
      pushFlowChain('fin', buildChainToRoot('machi'), 3);
      pushFlowChain('fin', buildChainToRoot('kita_machi'), 3);
    } else {
      pushFlowChain('fin', buildChainToRoot('machi'), 5 + (state.ricePrice > 1.35 ? 2 : 0));
    }

    const domCount = 5 + (state.commonerMood < 45 ? 3 : 0);
    if (state.builtBypasses.kobusho) {
      pushFlowChain('dom', buildChainToRoot('kobusho'), Math.ceil(domCount * 0.50));
      pushFlowChain('dom', buildChainToRoot('daikan'), Math.max(3, Math.ceil(domCount * 0.60)));
    } else {
      pushFlowChain('dom', buildChainToRoot('daikan'), domCount);
    }

    const maxPrevPressure = Math.max(...state.powers.map(p => p.pressure || 0));
    const dipCount = (state.blackShipsArrived ? 13 : (state.year >= 1850 ? 8 : (state.year >= 1846 ? 5 : 2))) + surveyExtra + (maxPrevPressure >= 80 ? 4 : (maxPrevPressure >= 60 ? 2 : 0));
    const dipBypassId = state.builtBypasses.gaikoku ? 'gaikoku' : (state.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : null);
    if (dipBypassId) {
      pushFlowChain('dip', buildChainToRoot(dipBypassId), Math.ceil(dipCount * 0.60));
      const portLoad = Math.max(3, Math.ceil(dipCount * 0.40));
      if (state.builtBypasses.uraga) {
        pushFlowChain('dip', buildChainToRoot('dejima'), Math.ceil(portLoad / 2));
        pushFlowChain('dip', buildChainToRoot('uraga'), Math.max(2, Math.floor(portLoad / 2)));
      } else {
        pushFlowChain('dip', buildChainToRoot('dejima'), portLoad);
      }
    } else if (state.builtBypasses.uraga) {
      pushFlowChain('dip', buildChainToRoot('dejima'), Math.ceil(dipCount / 2));
      pushFlowChain('dip', buildChainToRoot('uraga'), Math.floor(dipCount / 2));
    } else {
      pushFlowChain('dip', buildChainToRoot('dejima'), dipCount);
    }

    if (state.builtBypasses.hakodate) {
      pushFlowChain('dip', buildChainToRoot('hakodate'), 3);
    }
    pushFlowChain('pol', buildChainToRoot('machikata'), 4 + Math.round(state.court.lower * 0.05));
    pushFlowChain('pol', buildChainToRoot('ometsuke'), 4 + (state.backlash > 45 ? 2 : 0));

    if (state.builtBypasses.kaiseisho) {
      pushFlowChain('tec', buildChainToRoot('kaiseisho'), 4);
      pushFlowChain('tec', buildChainToRoot('tenmon'), 2);
    } else {
      pushFlowChain('tec', buildChainToRoot('tenmon'), 3);
    }
    pushFlowChain('tec', buildChainToRoot('oniwaban'), 3 + (state.edoSecurity < 60 ? 2 : 0));

    // ★「干された老中」チェック（管轄移管で部下がゼロになった老中が不満を溜め、薩長・朝廷へ内通する！）
    for (const rid of ['roju_fin', 'roju_dom', 'roju_pol', 'wakadoshi']) {
      const rNode = getNode(rid);
      if (!rNode) continue;
      const hasSubordinate = state.nodes.some(n => n.parent === rid);
      const rOff = getOfficialAt(rid);
      if (!hasSubordinate && rOff) {
        rNode.sidelinedMonths = (rNode.sidelinedMonths || 0) + 1;
        if (rNode.sidelinedMonths >= 3) {
          state.backlash = Math.min(100, state.backlash + 3);
          if (rNode.sidelinedMonths % 4 === 0) {
            // 干されすぎて薩長・朝廷へ内通！
            const satsuma = state.domains.find(d => d.id === 'satsuma');
            if (satsuma) satsuma.hiddenArmy += 8;
            state.sonnoSpread = Math.min(100, state.sonnoSpread + 6);
            addDualLog(`${rNode.short}（${rOff.name}）は執務少なく静養中と報告。`, `【干され老中の内通！】仕事を奪われた${rOff.name}が恨みから薩長・京都へ幕府の機密を漏洩！（反発+3・薩摩軍備+8・尊王+6）`);
            pushInbox({
              category: 'crisis', priority: 'urgent',
              title: `【内通疑惑！】干された${rNode.short}（${rOff.name}）が裏で暗躍！`,
              summary: '管轄を全て奪われた不満から、薩長・朝廷へ機密を漏らしている気配があります！ 仕事を戻すか更迭を！',
              body: '老中に1つでも部下部署を戻せば不満は解消します。',
              urgent: true
            });
            if (window.GameAudio) GameAudio.playWarning();
          }
        }
      } else {
        rNode.sidelinedMonths = 0;
      }
    }

    // 庶民・農村・諸国海岸・長崎・諸藩・隠密からの「部署横断たらい回し案件」を発火！
    if (GameData.RELAY_INCIDENTS && GameData.RELAY_INCIDENTS.length > 0) {
      const incRoll = Math.random();
      if (incRoll < 0.18) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'echigo_ship'));
      } else if (incRoll < 0.33) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'nagasaki_infiltrator'));
      } else if (incRoll < 0.48) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === (state.month >= 6 && state.month <= 9 ? 'river_flood' : 'bad_harvest')));
      } else if (incRoll < 0.61) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'ronin_rumor'));
      } else if (incRoll < 0.74) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'fudai_petition'));
      } else if (incRoll < 0.86) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'neutral_petition'));
      } else if (incRoll < 0.94) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'daimyo_dispute'));
      } else if (state.ricePrice > 1.15 || state.commonerMood < 65) {
        spawnIncident(GameData.RELAY_INCIDENTS.find(x => x.id === 'edo_rice_pet'));
      }
    }

    // 4. 経済・米価・インフレ・大奥費・全ノード過負荷・切腹・江戸治安・鳥羽伏見・暗殺チェック
    const domOver = getNode('nagasaki').overloaded || getNode('roju_dom').overloaded;
    const finOver = getNode('kanjo').overloaded || getNode('roju_fin').overloaded;
    const machiOver = getNode('machi').overloaded || (getNode('kita_machi') && getNode('kita_machi').overloaded);
    const polOver = getNode('ometsuke').overloaded || getNode('shoshidai').overloaded || getNode('roju_pol').overloaded;
    const tairouOver = getNode('tairou').overloaded;

    // 開国ショック：金銀比価（1:5 vs 1:15）による小判大流出！
    // ★有能な強欲役人（skill>=7 & greed>=7）が勘定奉行または外国奉行にいると、「異人に抜かせるか！」と裏為替操作で流出・条約損を半減！
    const kanjoGuard = getOfficialAt('kanjo');
    const gaikokuGuard = getOfficialAt('gaikoku');
    const greedyShield = (kanjoGuard && kanjoGuard.hidden.greed >= 7 && kanjoGuard.hidden.skill >= 7)
      || (gaikokuGuard && gaikokuGuard.hidden.greed >= 7 && gaikokuGuard.hidden.skill >= 7);
    const rawGoldDrain = (state.openState === 'unequal' && !state.currencyReformed)
      ? (state.completedPolicies.currency_reform === 'half' ? 6 : 12)
      : 0;
    const goldDrain = greedyShield ? Math.floor(rawGoldDrain * 0.5) : rawGoldDrain;

    // インフレ率の実体化（開国小判流出・米価高騰で急騰、新貨条例で沈静化）
    if (state.currencyReformed) state.inflation = Math.max(4, state.inflation - 1.5);
    else state.inflation = Math.max(5, Math.min(65, state.inflation + (state.ricePrice > 1.35 ? 1.5 : -0.4) + (goldDrain > 0 ? goldDrain * 0.18 : 0)));

    const seasonal = Math.sin((state.month / 12) * Math.PI * 2) * 0.03;
    const drainDrift = goldDrain >= 12 ? 0.030 : (goldDrain >= 6 ? 0.014 : 0);
    const drift = state.currencyReformed
      ? (1.05 - state.ricePrice) * 0.12
      : (state.blackShipsArrived ? 0.014 : 0.004) + drainDrift + (Math.random() - 0.5) * 0.05;
    state.ricePrice = Math.max(0.55, Math.min(2.90, state.ricePrice + seasonal + drift));

    // ★正しい実質GDP（米価暴騰で増えない！ 米価高騰時はむしろ経済停滞！）
    state.nominalKoku = Math.max(2500, state.nominalKoku + Math.round(Math.sin(state.year * 0.5) * 2));
    const prodDelta = (state.openState !== 'sakoku' ? 9 : 3) + (state.completedPolicies.joint_stock === 'success' ? 8 : 0) - (state.ricePrice > 1.5 ? 6 : 0);
    state.realProduction = Math.max(150, Math.round(state.realProduction + prodDelta));
    state.realGdp = state.nominalKoku + state.realProduction;

    processMonthlyEnvoys();
    // 歳入歳出（重点方針ボーナス ＆ 不平等条約損失 ＆ 小判流出を実体化！）
    const fiscalMult = state.activeMandate === 'fiscal' ? 1.15 : 1.0;
    const incomeRice = Math.max(8, Math.round((22 + (state.ricePrice - 1.0) * 18 + state.controlRate * 0.22) * fiscalMult));
    const incomeCommerce = Math.round((6 + state.realProduction * 0.018) * fiscalMult) + (state.dutchBondBought ? (state.builtBypasses.uraga ? 4 : 3) : 0);
    const incomeTariff = state.openState === 'sakoku' ? 0 : (state.treatyRevised ? 22 : (state.patentUnlocked ? 9 : 3));
    const expOoku = Math.round(state.budget.ooku * 0.16);
    const expSecurity = Math.round(state.budget.security * 0.15);
    const expAcademy = Math.round(state.budget.academy * 0.14);
    const expMilitary = Math.round(state.budget.military * 0.16) + (state.activeMandate === 'defense' ? 8 : 0);
    const expOniwaban = Math.round(state.budget.oniwaban * 0.12);
    const rawTreatyLoss = state.openState === 'unequal' ? Math.round(state.treatyPenalty * 0.25) : 0;
    const treatyLoss = greedyShield ? Math.floor(rawTreatyLoss * 0.55) : rawTreatyLoss;
    const expOrg = 15 + Object.keys(state.builtBypasses).length * 4 + (finOver ? 8 : 0) + treatyLoss + goldDrain;
    state.ledger = { incomeRice, incomeCommerce, incomeTariff, expOoku, expSecurity, expAcademy, expMilitary, expOniwaban, expOrg, goldDrain, treatyLoss };

    const realDelta = (incomeRice + incomeCommerce + incomeTariff) - (expOoku + expSecurity + expAcademy + expMilitary + expOniwaban + expOrg);
    state.treasury += realDelta;
    const kanjoOff = getOfficialAt('kanjo');
    const fudge = (kanjoOff && kanjoOff.hidden.greed >= 7 && !state.uiEconomyUnlocked && !state.fudgeExposed) ? 10 : 0;
    state.reportedTreasury += (realDelta + fudge);

    // ★大奥費スライダーの実体化！（40%未満に削ると大奥の恨みで保守反発が毎月上昇！）
    if (state.budget.ooku < 40) state.backlash = Math.min(100, state.backlash + (40 - state.budget.ooku) * 0.08);
    else if (state.budget.ooku >= 65) state.backlash = Math.max(0, state.backlash - 0.3);

    // ★米本位制の板挟み：米価が安すぎる（0.82両未満）と旗本・御家人が困窮し保守反発上昇！
    if (state.ricePrice < 0.82) {
      state.backlash = Math.min(100, state.backlash + (0.82 - state.ricePrice) * 6.5);
    }

    // 庶民支持 ＆ 江戸治安 ＆ 全ノード過負荷ペナルティ
    const ricePen = state.ricePrice > 1.32 ? (state.ricePrice - 1.32) * 5.0 : 0;
    const moodMandate = state.activeMandate === 'security' ? 1.0 : (state.activeMandate === 'fiscal' ? -0.5 : 0);
    state.commonerMood = Math.max(0, Math.min(100, state.commonerMood + (domOver ? -1.8 : 0.6) - ricePen + moodMandate));
    const secMandate = state.activeMandate === 'security' ? 1.4 : 0;
    const secDelta = (state.budget.security - 40) * 0.04 + (state.builtBypasses.kita_machi ? 0.6 : 0) + secMandate - (machiOver ? 2.2 : 0) - (state.backlash > 55 ? 1.1 : 0) - (state.commonerMood < 45 ? 1.0 : 0);
    state.edoSecurity = Math.max(0, Math.min(100, state.edoSecurity + secDelta));
    if (polOver) {
      state.court.lower = Math.min(100, state.court.lower + 1.2);
      state.domains.forEach(d => { if (d.group === 'others') d.loyalty = Math.max(10, d.loyalty - 0.6); });
    }
    if (tairouOver) state.backlash = Math.min(100, state.backlash + 1.2);
    if (state.activeMandate === 'industry') {
      state.realProduction += 6;
      state.backlash = Math.min(100, state.backlash + 0.6);
    }
    if (state.publicSchoolBuilt) state.techLevel = Math.min(100, state.techLevel + 0.35);
    if (state.railroadBuilt) state.realProduction += 5;
    if (state.governanceMode === 'gosanke') state.backlash = Math.max(0, state.backlash - 0.35);
    if (state.governanceMode === 'diet') state.backlash = Math.max(0, state.backlash - 0.75);

    // ★初回限定：パンク寸前（切腹警戒）のポップアップ通知！
    if (!state.activePopup && !state.councilActive && !state.pendingDecision && !state.triggeredPopups.overload_first_warn) {
      const warnNode = state.nodes.find(n => n.id !== 'tairou' && getOfficialAt(n.id) && (n.queue >= 10 || (n.overloadMonths || 0) >= 3) && n.queue < 20 && (n.overloadMonths || 0) < 6);
      if (warnNode) {
        state.triggeredPopups.overload_first_warn = true;
        state.selectedNodeId = warnNode.id;
        const warnOff = getOfficialAt(warnNode.id);
        const staffLv = warnNode.staffLv || 0;
        const staffCost = 75 + staffLv * 45;
        const warnChoices = [
          {
            label: `🌙 今すぐ${warnNode.short}へ緊急徹夜処理を命じる（35両・保守反発+3）`,
            apply: () => {
              const res = emergencyOvertime(warnNode.id);
              return res.ok ? res.msg : `徹夜処理できず：${res.msg}`;
            }
          }
        ];
        if (staffLv < 3) {
          warnChoices.push({
            label: `➕ ${warnNode.short}の下役を増員して処理容量を底上げする（${staffCost}両）`,
            apply: () => {
              const res = expandNodeStaff(warnNode.id);
              return res.ok ? res.msg : `下役増員できず：${res.msg}`;
            }
          });
        }
        warnChoices.push({
          label: '📋 了解した（組織図から管轄移管・バイパス新設で対処する）',
          apply: () => `${warnNode.short}（${warnOff.name}）の過負荷警戒を確認した。`
        });
        state.activePopup = {
          id: `overload_warn_${warnNode.id}`,
          title: `【過負荷警戒！】${warnNode.short}・${warnOff.name}が書類パンク寸前！`,
          body: `${warnNode.name}に書類が <strong>${warnNode.queue}枚</strong> 滞留しており（連続過負荷 ${warnNode.overloadMonths || 0}ヶ月）、${warnOff.name}が過労と責任感で追い詰められています。<br/><br/>このまま<strong>滞留20枚以上</strong>または<strong>6ヶ月連続パンク</strong>に達すると、担当者が責任を取って<strong>切腹（空席停止＆保守反発+10）</strong>してしまいます！（※この警戒ポップアップは初回1回のみ表示されます）`,
          choices: warnChoices
        };
        if (window.GameAudio) GameAudio.playWarning();
      }
    }

    // ★仕事溜めすぎ担当者の「切腹」ギミック！（滞留20枚以上 or 6ヶ月連続パンクで責任を感じて切腹！ ※新任着任3ヶ月猶予中は発生しない）
    if (!state.activePopup && !state.councilActive && !state.pendingDecision) {
      const brokenNode = state.nodes.find(n => n.id !== 'tairou' && !(n.graceMonths > 0) && getOfficialAt(n.id) && (n.queue >= 20 || (n.overloadMonths || 0) >= 6));
      if (brokenNode) {
        const victim = getOfficialAt(brokenNode.id);
        victim.alive = false;
        victim.assigned = null;
        brokenNode.overloadMonths = 0;
        brokenNode.queue = Math.max(0, brokenNode.queue - 8);
        if (!state.seppukuNames) state.seppukuNames = [];
        state.seppukuNames.push(`${victim.name}(${brokenNode.short})`);
        state.backlash = Math.min(100, state.backlash + 10);
        recalcAllCapacities();
        state.activePopup = {
          id: `seppuku_${victim.id}_${state.year}_${state.month}`,
          title: `【悲報・切腹】${brokenNode.short}・${victim.name}、書類パンクの責任を取り切腹！`,
          body: `${brokenNode.name}の書類滞留を捌ききれず、${victim.name}が「お上へ申し訳が立たぬ」と遺書を残して切腹しました……。<br/><br/><strong>${brokenNode.short}は空席停止状態</strong>となり、城内の動揺で保守反発が+10上昇！ 組織図から早急に後任を補充してください！`,
          choices: [{ label: '合掌……早急に後任を手配する', apply: () => `${brokenNode.short}・${victim.name}が書類パンクの責任を取り切腹した（空席停止・反発+10）。` }]
        };
        if (window.GameAudio) GameAudio.playAlert();
      }
    }
    const machiOff = getOfficialAt('machi');
    const kitaOff = getOfficialAt('kita_machi');
    const hasSecCoverup = (machiOff && machiOff.hidden.coverup >= 7) || (kitaOff && kitaOff.hidden.coverup >= 7);
    state.reportedSecurity = hasSecCoverup ? Math.min(95, Math.round(state.edoSecurity) + 22) : Math.round(state.edoSecurity);

    // 尊王感染（公家出向者がいると組織内に広がる。ただし朝廷上層部と良好なら抑制＆反発微減）
    for (const n of state.nodes) {
      const off = getOfficialAt(n.id);
      if (off && off.school === 'kokugaku' && off.origin === 'kuge') state.sonnoSpread = Math.min(100, state.sonnoSpread + 0.9);
    }
    if (state.court.upper >= 70) {
      state.sonnoSpread = Math.max(0, state.sonnoSpread - 0.4);
      state.backlash = Math.max(0, state.backlash - 0.3);
    }

    // ★開国後：外交ノード＆貿易居留地からのアクセス流入による「洋学・英式 vs 洋学・仏式」の動的比率変動＆蘭学からの分岐！
    if (state.openState === 'unequal' || state.openState === 'equal') {
      const ukP = state.powers.find(p => p.id === 'uk')?.pressure || 20;
      const frP = state.powers.find(p => p.id === 'fr')?.pressure || 15;
      const dejimaActive = getOfficialAt('dejima') ? 1.5 : 0;
      const ukFlow = (ukP * 0.03) + dejimaActive + (state.completedPolicies.joint_stock === 'success' ? 1.2 : 0) + (state.governanceMode === 'diet' ? 1.2 : 0);
      const frFlow = (frP * 0.03) + (state.builtBypasses.kobusho ? 1.5 : 0) + (state.governanceMode === 'dictatorship' ? 1.0 : 0);
      shiftWesternInfluence(ukFlow * 0.35, frFlow * 0.35);

      // 緩やかな思想伝播：開国後、蘭学→英式/仏式、譜代朱子学→独逸式、高能力＆無私な国学→律令v2.0 へアップデート！
      if (Math.random() < 0.09) {
        const rangakuCand = state.officials.find(o => o.alive && !o.retired && o.assigned && o.school === 'rangaku' && o.hidden.edoOs <= 5);
        if (rangakuCand) {
          const wi = state.westernInfluence || { uk: 50, fr: 50 };
          const toSch = Math.random() < (wi.uk / Math.max(1, wi.uk + wi.fr)) ? 'eigaku' : 'futsugaku';
          rangakuCand.school = toSch;
          addDualLog(`${rangakuCand.name}が貿易居留地より最新の洋書を取り寄せ研鑽。`, `【思想伝播】${rangakuCand.name}が蘭学から「${toSch === 'futsugaku' ? '🇫🇷 洋学・仏式' : '🇬🇧 洋学・英式'}」へ転向！`);
        }
      }
      if (state.year >= 1856 && Math.random() < 0.07) {
        // 大名・譜代層の有能な朱子学者 → 🇩🇪 独逸式（プロイセン流）へアップデート！
        const deCand = state.officials.find(o => o.alive && !o.retired && o.assigned && o.school === 'shushi' && (o.origin === 'fudai' || o.origin === 'gosanke') && o.hidden.skill >= 7);
        if (deCand) {
          deCand.school = 'doitsugaku';
          addDualLog(`${deCand.name}が欧州の君主制・プロイセン憲法を研究し新境地へ。`, `【思想進化】譜代朱子学派の${deCand.name}が「🇩🇪 独逸式（プロイセン流）」へアップデート！ 身分秩序を守りつつ富国強兵を唱え始めた！`);
          pushInbox({ category: 'reform', priority: 'normal', title: `【思想進化】${deCand.name}が「🇩🇪 独逸式（プロイセン流）」へ覚醒！`, summary: '英国議会や仏国革命を嫌い、大名の格式と官僚秩序を保つプロイセン流の近代化を掲げ始めました。', body: '領邦連邦軍・国家保護カルテルなど独逸式バイアスで決裁します。' });
        }
      }
      if (state.ritsuryoV2RouteUnlocked && state.year >= 1856) {
        // 上様の御前問答で「古来の教えを信じる」を選びルートON済みの場合のみ覚醒！
        // 1人目：高能力(skill>=7)かつ無私(greed<=4)な国学賢人 → ⛩ 律令v2.0 へ覚醒！
        // 2人目以降：1人目の律令v2.0賢人に触発され、skill>=7 && greed<=5 の国学派も進歩覚醒！
        // 漸増ピティ：対象者が配属中の月は基本9%＋外れるごとに毎月+3%累積（最大100%）
        const existingR2 = state.officials.filter(o => o.alive && !o.retired && o.assigned && o.school === 'ritsuryo2');
        const r2Cand = existingR2.length === 0
          ? state.officials.find(o => o.alive && !o.retired && o.assigned && o.school === 'kokugaku' && o.hidden.skill >= 7 && o.hidden.greed <= 4)
          : state.officials.find(o => o.alive && !o.retired && o.assigned && o.school === 'kokugaku' && o.hidden.skill >= 7 && o.hidden.greed <= 5);
        if (r2Cand) {
          const pity = state.r2AwakenPity || 0;
          const prob = Math.min(1.0, 0.09 + pity * 0.03);
          if (Math.random() < prob) {
            state.r2AwakenPity = 0;
            r2Cand.school = 'ritsuryo2';
            const isSecond = existingR2.length >= 1;
            addDualLog(`${r2Cand.name}が聖徳太子の冠位十二階と大宝律令の再解釈論を上申。`, `【賢人覚醒！】${isSecond ? `${existingR2[0].name}に触発された` : '上様の御前問答と和風改革の実績に感銘を受けた'}国学派${r2Cand.name}が「⛩ 律令v2.0（復古モダン）」へ覚醒！（現在 ${existingR2.length + 1}名）`);
            pushInbox({ category: 'reform', priority: 'urgent', title: `【賢人覚醒！】${r2Cand.name}が「⛩ 律令v2.0（復古モダン）」へ進化！（${existingR2.length + 1}名目）`, summary: isSecond ? '律令v2.0を掲げる賢人が2名揃いました！ 戦火なき対等外交と朝廷との深き調和（公武合体80+）が整えば、古来の法統を刷新する歴史的奏上が叶うかもしれません……！' : '高能力かつ無私な国学派が「冠位十二階v2.0」に開眼！ 志を同じくするもう1名の賢人が現れれば、大宝律令そのものを現代へ蘇らせる道が拓けそうです。', body: '文書稟議・複式簿記・株式会社・洋式軍制・条約改正で律令v2.0の奇跡逆転が発動します！', urgent: true });
          } else {
            state.r2AwakenPity = pity + 1;
          }
        }
      }
    }

    // 御庭番潜入網
    const spyOff = getOfficialAt('oniwaban');
    const spyGain = (spyOff ? spyOff.hidden.skill * 1.1 : 2) + state.budget.oniwaban * 0.14;
    for (const d of state.domains) {
      if (d.spyActive) {
        d.spyLevel = Math.min(100, d.spyLevel + spyGain);
        if (d.spyLevel >= 60 && !d.exposed && d.lieLevel >= 30) {
          d.exposed = true;
          addDualLog(`${d.name}より「凶作のため手伝普請の免除を願う」と上申。`, `御庭番が潜入調査で${d.name}の密貿易・隠し兵力(${d.hiddenArmy})の証拠を完全に把握！`);
        }
      }
    }

    // 列強認識＆圧力
    const army = getArmyStatus();
    let targetPerc = state.openState === 'sakoku' ? 0 : 1;
    if (state.openState !== 'sakoku' && (state.builtBypasses.gaikoku || state.builtBypasses.kobusho) && army.effectivePower >= 50) targetPerc = 2;
    if (state.openState !== 'sakoku' && state.patentUnlocked && state.uiEconomyUnlocked && army.effectivePower >= 70) targetPerc = 3;
    if (state.openState === 'equal' && army.effectivePower >= 90) targetPerc = 4;

    let maxPressure = 0;
    for (const p of state.powers) {
      const effectiveTarget = p.id === 'qing' ? Math.max(0, targetPerc - 1) : targetPerc;
      if (effectiveTarget > p.perceptionIdx) {
        p.perceptionIdx = effectiveTarget;
        const lv = GameData.PERCEPTION_LEVELS[effectiveTarget];
        addDualLog(`${p.name}公使館より外交書簡が到着。`, `${p.name}が日本に対する国際認識を【${lv.label}】へ引き上げた！`);
      }
      if (p.id === 'uk' || p.id === 'us' || p.id === 'ru' || (p.id === 'fr' && state.openState !== 'sakoku')) {
        const diffPressMult = state.difficulty === 'hard' ? 1.3 : (state.difficulty === 'easy' ? 0.78 : 1.0);
        const mult = GameData.PERCEPTION_LEVELS[p.perceptionIdx].pressureMult * diffPressMult;
        const basePush = (p.id === 'uk' || p.id === 'ru') ? 0.08 : (p.id === 'us' && state.year >= 1848 ? 0.12 : 0);
        const push = ((p.military - p.parliament) * 0.014 + basePush + (domOver && state.blackShipsArrived ? 1.2 : 0)) * mult;
        const deter = (army.effectivePower * 0.0065) + (state.builtBypasses.gaikoku ? 0.4 : 0) + (p.id === 'ru' && state.ezoSurveyed ? 0.8 : 0) + (p.id === 'ru' && state.builtBypasses.hakodate ? 0.9 : 0);
        p.pressure = Math.max(5, Math.min(100, p.pressure + push - deter));
      } else if (p.id === 'qing' && state.year >= 1848) {
        p.pressure = Math.min(80, p.pressure + 0.15);
      }
      if (p.pressure > maxPressure) maxPressure = p.pressure;
    }

    // ★列強圧力（60%/80%）と京都朝廷・国内攘夷パニックの連動！
    const hardMult = state.difficulty === 'hard' ? 1.3 : (state.difficulty === 'easy' ? 0.75 : 1.0);
    if (maxPressure >= 80) {
      state.court.lower = Math.min(100, state.court.lower + 2.2 * hardMult);
      state.backlash = Math.min(100, state.backlash + 1.4 * hardMult);
      state.sonnoSpread = Math.min(100, state.sonnoSpread + 0.8 * hardMult);
      state.ricePrice = Math.min(2.90, state.ricePrice + 0.025);
    } else if (maxPressure >= 60) {
      state.court.lower = Math.min(100, state.court.lower + 1.0 * hardMult);
      state.backlash = Math.min(100, state.backlash + 0.7 * hardMult);
      state.ricePrice = Math.min(2.90, state.ricePrice + 0.012);
    } else if (maxPressure < 35) {
      state.court.upper = Math.min(100, state.court.upper + 0.4);
      state.court.lower = Math.max(10, state.court.lower - 0.3);
    }

    // 諸藩＆実質制御率（薩長の隠し資金が毎年の密輸軍備へ転化！ ハードモードでは年2回・1.6倍ペース！）
    const isHard = state.difficulty === 'hard';
    let totalKoku = 400, ctrlKoku = 400;
    for (const d of state.domains) {
      const cap = typeof d.maxLoyalty === 'number' ? d.maxLoyalty : 100;
      totalKoku += d.koku;
      if (d.group === 'others') d.loyalty = Math.max(10, Math.min(Math.min(95, cap), d.loyalty + (state.commonerMood - 55) * 0.05));
      const rebelTickMonth = isHard ? (state.month === 6 || state.month === 12) : (state.month === 6);
      const rebelLoyaltyThresh = isHard ? 55 : 45;
      if ((d.id === 'satsuma' || d.id === 'choshu') && rebelTickMonth && d.loyalty < rebelLoyaltyThresh) {
        if (state.year >= 1856 || (isHard && state.year >= 1850)) d.hiddenCash = Math.min(350, d.hiddenCash + (isHard ? 28 : 18));
        if (d.hiddenCash >= 25) { d.hiddenCash -= 20; d.hiddenArmy += (isHard ? 8 : 5); }
      }
      if ((d.id === 'aizu' || d.id === 'gosanke_d') && state.month === 6 && d.loyalty >= 60 && d.hiddenCash >= 40) {
        d.hiddenCash -= 15; d.hiddenArmy += 2;
      }
      if (d.loyalty > cap) d.loyalty = cap;
      ctrlKoku += d.koku * (d.loyalty / 100);
    }
    state.controlRate = Math.round((ctrlKoku / totalKoku) * 100);

    // ★Ver 2.5：1863年・会津藩＆新選組（壬生浪士組）結成＆資金投入イベント！
    if (state.year >= 1863 && !state.triggeredPopups.aizu_shinsengumi && !state.activePopup && !state.councilActive && !state.pendingDecision) {
      state.triggeredPopups.aizu_shinsengumi = true;
      const aizu = state.domains.find(d => d.id === 'aizu');
      state.activePopup = {
        id: 'aizu_shinsengumi',
        title: `【京都守護職・${state.year}年】会津藩より『新選組（壬生浪士組）』編成の上申！`,
        body: `京都の治安悪化と過激尊王浪士の暗躍に対し、京都守護職・会津藩（松平容保）より「幕府軍資金を投じて精鋭の浪士隊『新選組』を編成・洋式武装させたい」との上申が届きました。<br>潤沢な幕府財政を投じれば、京都の治安と鳥羽・伏見での幕府・会津戦力を劇的に底上げできます！`,
        choices: [
          {
            label: '🔥 200両を特例投入！ 会津藩配下に精鋭『新選組（洋式武装＋剣客隊）』を全力編成！（会津軍備+26・幕府軍事+14・京過激-15・決戦+28 / 反発+4）',
            apply: (s) => {
              spendMoney(200);
              s.shinsengumiFormed = true;
              s.shinsengumiLevel = 2;
              if (aizu) { aizu.hiddenArmy += 26; addDomainLoyalty(aizu, 12); }
              s.militaryPower += 14;
              s.court.lower = Math.max(5, s.court.lower - 15);
              s.edoSecurity = Math.min(100, s.edoSecurity + 8);
              s.backlash = Math.min(100, s.backlash + 4);
              addDualLog('京都守護職・会津藩配下に精鋭警備隊『新選組』を正式編成（200両投入）。', '誠の旗印のもと最強の治安・戦闘部隊が誕生！ 京都の過激派を制圧し、決戦時の会津・幕府戦力が強化された！');
              return '【誠の旗印！】200両を投じて精鋭『新選組』を編成！ 会津軍備+26・幕府軍事+14・京都過激派-15（保守反発+4）！';
            }
          },
          {
            label: '⚔ 80両で『壬生浪士組』を小規模に組織する（会津軍備+14・幕府軍事+6・京過激-8・決戦+14）',
            apply: (s) => {
              spendMoney(80);
              s.shinsengumiFormed = true;
              s.shinsengumiLevel = 1;
              if (aizu) { aizu.hiddenArmy += 14; addDomainLoyalty(aizu, 6); }
              s.militaryPower += 6;
              s.court.lower = Math.max(5, s.court.lower - 8);
              addDualLog('会津藩配下に『壬生浪士組（新選組）』を編成（80両投入）。', '限られた予算ながら京都の浪士取締りと会津藩の戦力強化に成功した！');
              return '80両で『壬生浪士組』を編成！ 会津軍備+14・幕府軍事+6・京都過激派-8！';
            }
          },
          {
            label: '🚫 浪士に武力を預けるのは危険！ 既存の京都所司代のみで対応（資金温存・保守反発-4）',
            apply: (s) => {
              s.backlash = Math.max(0, s.backlash - 4);
              return '浪士隊の編成を見送り、予算を温存した（保守反発-4）。';
            }
          }
        ]
      };
      if (window.GameAudio) GameAudio.playHyoshigi();
    }

    // ★Ver 2.5：保守反発高騰時の「民衆支持・治安低下」突発イベント（ハード時のヒリヒリ感！）
    const unrestThresh = isHard ? 52 : 64;
    if (state.backlash >= unrestThresh && !(state.cooldowns.backlash_unrest > 0) && !state.activePopup && !state.councilActive && !state.pendingDecision) {
      const chance = isHard ? 0.24 : 0.12;
      if (Math.random() < chance) {
        state.cooldowns.backlash_unrest = isHard ? 9 : 14;
        const isFakeNews = Math.random() < 0.55;
        if (isFakeNews) {
          const moodDrop = isHard ? 13 : 10;
          state.activePopup = {
            id: `backlash_fake_${state.year}_${state.month}`,
            title: `【保守反発の余波】江戸市中に「幕府は異国へ国を売った！」のフェイク瓦版が大流行！`,
            body: `保守派の反発（現在 ${Math.round(state.backlash)}）が限界に近づき、何者かが「大老が異人へ米と金座を売り渡した」という悪質な怪文書（瓦版）を江戸中にばら撒きました！ 放置すれば庶民支持が大きく崩れます！`,
            choices: [
              {
                label: '💰 60両で町奉行と火消しを総動員し、瓦版屋を一斉摘発＆正確な御触書を配布する（庶民支持-3で鎮火）',
                apply: (s) => {
                  spendMoney(60);
                  s.commonerMood = Math.max(0, s.commonerMood - 3);
                  return '60両を投じて怪文書を迅速に押収！ 庶民支持の低下を最小限（-3）に食い止めた！';
                }
              },
              {
                label: `🙈 予算を惜しんで静観する（庶民支持-${moodDrop}・江戸治安-5）`,
                apply: (s) => {
                  s.commonerMood = Math.max(0, s.commonerMood - moodDrop);
                  s.edoSecurity = Math.max(0, s.edoSecurity - 5);
                  return `怪文書が江戸中に広まり、町民の幕府不信が一気に噴出した！（庶民支持-${moodDrop}・江戸治安-5）`;
                }
              }
            ]
          };
        } else {
          const hasShin = state.shinsengumiLevel > 0;
          const secDrop = isHard ? 12 : 9;
          const moodDrop = isHard ? 9 : 7;
          state.activePopup = {
            id: `backlash_riot_${state.year}_${state.month}`,
            title: `【保守反発の余波】過激攘夷浪士が江戸市中で焼き討ち・狼藉事件！`,
            body: `高まる保守派の不満（現在 ${Math.round(state.backlash)}）に煽られた過激浪士の一団が、横浜貿易商の江戸出店を襲撃・放火しました！${hasShin ? '<br><strong style="color:#38bdf8">⚔ 新選組（壬生浪士組）の分遣隊が即座に急行可能です！</strong>' : ''}`,
            choices: [
              {
                label: hasShin
                  ? '⚔ 新選組の精鋭を投入して即時鎮圧！（無料・治安-3・庶民支持-2で制圧！）'
                  : '💰 70両で江戸市中へ臨時警備隊を急派し鎮圧する（治安-4・庶民支持-3）',
                apply: (s) => {
                  if (!hasShin) spendMoney(70);
                  s.edoSecurity = Math.max(0, s.edoSecurity - (hasShin ? 3 : 4));
                  s.commonerMood = Math.max(0, s.commonerMood - (hasShin ? 2 : 3));
                  return hasShin
                    ? '【新選組の電光石火！】誠の羽織が過激浪士を一網打尽にし、江戸の被害を最小限に食い止めた！'
                    : '70両の臨時警備で浪士団を鎮圧した！（江戸治安-4・庶民支持-3）';
                }
              },
              {
                label: `🙈 事なかれ主義で被害届をもみ消す（江戸治安-${secDrop}・庶民支持-${moodDrop}）`,
                apply: (s) => {
                  s.edoSecurity = Math.max(0, s.edoSecurity - secDrop);
                  s.commonerMood = Math.max(0, s.commonerMood - moodDrop);
                  return `浪士の狼藉を放置した結果、江戸市中の治安と庶民の信頼が大きく傷ついた！（治安-${secDrop}・庶民支持-${moodDrop}）`;
                }
              }
            ]
          };
        }
        if (window.GameAudio) GameAudio.playWarning();
      }
    }

    // ★1866年以降の薩長倒幕クライマックス『鳥羽・伏見の戦い』！（ハードモードでは挙兵ラインが大幅上昇！）
    if (state.year >= 1866 && !state.triggeredPopups.toba_fushimi && !state.activePopup && !state.councilActive && !state.pendingDecision) {
      const sat = state.domains.find(d => d.id === 'satsuma');
      const cho = state.domains.find(d => d.id === 'choshu');
      const aizu = state.domains.find(d => d.id === 'aizu');
      const rebelArmy = (sat ? sat.hiddenArmy : 0) + (cho ? cho.hiddenArmy : 0);
      const avgLoyalty = ((sat ? sat.loyalty : 50) + (cho ? cho.loyalty : 50)) / 2;
      const rebelPowerThresh = isHard ? army.effectivePower * 0.85 : army.effectivePower;
      const rebelLoyaltyMax = isHard ? 48 : 38;
      if (rebelArmy > rebelPowerThresh && avgLoyalty < rebelLoyaltyMax) {
        state.triggeredPopups.toba_fushimi = true;
        const gosankeD = state.domains.find(d => d.id === 'gosanke_d');
        const aizuPower = aizu ? Math.round(aizu.hiddenArmy * 0.45 + aizu.loyalty * 0.12) : 15;
        const shinsengumiPower = (state.shinsengumiLevel || 0) * 14;
        const gosankePower = (gosankeD && (gosankeD.loyalty >= 65 || state.governanceMode === 'gosanke' || state.governanceMode === 'diet')) ? Math.round(gosankeD.hiddenArmy * 0.35) : 0;
        const bakufuTotal = army.effectivePower + aizuPower + shinsengumiPower + gosankePower;
        state.activePopup = {
          id: 'toba_fushimi',
          title: state.ritsuryoV2Adopted
            ? `【緊急決戦！ ${state.year}年・薩長武装蜂起（鳥羽・伏見）】薩長連合軍が京都で反乱挙兵！`
            : `【緊急決戦！ ${state.year}年・鳥羽・伏見の戦い】薩長倒幕軍が京都で挙兵！`,
          body: state.ritsuryoV2Adopted
            ? `御庭番の警戒も及ばず、新律令政府に反発した薩摩・長州の連合軍（推定戦力 ${rebelArmy}）が京都で武装蜂起しました！（太政官軍 ${army.effectivePower} ＋ 会津藩 ${aizuPower}${shinsengumiPower > 0 ? ` ＋ 新選組精鋭 ${shinsengumiPower}` : ''}${gosankePower > 0 ? ` ＋ 御三家支援 ${gosankePower}` : ''} ＝ 総戦力 ${bakufuTotal}）`
            : `御庭番の警戒も及ばず、薩摩・長州の連合軍（推定戦力 ${rebelArmy}）が錦の御旗を掲げて倒幕挙兵しました！（幕府軍 ${army.effectivePower} ＋ 会津藩 ${aizuPower}${shinsengumiPower > 0 ? ` ＋ 新選組精鋭 ${shinsengumiPower}` : ''}${gosankePower > 0 ? ` ＋ 御三家支援 ${gosankePower}` : ''} ＝ 総戦力 ${bakufuTotal}）`,
          choices: [
            {
              label: `⚔ 幕府軍＋会津藩で正面迎撃する（幕府戦力 ${bakufuTotal} vs 薩長 ${rebelArmy}）`,
              apply: (s) => {
                if (bakufuTotal >= rebelArmy) {
                  s.tobaFushimiWon = true;
                  if (sat) { sat.hiddenArmy = 15; addDomainLoyalty(sat, 15); }
                  if (cho) { cho.hiddenArmy = 15; addDomainLoyalty(cho, 15); }
                  return '【鳥羽・伏見の大勝利！】幕府洋式軍が薩長連合軍を撃破！ 倒幕の野望を粉砕した！（スコア+300点ボーナス！）';
                } else {
                  s.boshinWar = true;
                  s.boshinGraceMonths = 8; // 8ヶ月後に江戸城決戦（戊辰戦争クライマックス）！
                  spendMoney(120);
                  s.backlash = Math.min(100, s.backlash + 18);
                  s.edoSecurity = Math.max(0, s.edoSecurity - 14);
                  return '【鳥羽・伏見敗走→戊辰戦争突入！】幕府軍は京都で敗れたがまだ終わっていない！ 官軍が江戸へ迫るまでの8ヶ月間、軍備を増強して逆転するか、無血開城へ備えよ！';
                }
              }
            },
            {
              label: state.governanceMode === 'diet'
                ? '🗳 大名議会（公議政体）を盾に諸藩を結束させ、薩長の挙兵を政治的に封じる！（無血回避！）'
                : '💰 緊急賠償・大幅譲歩で休戦を買い取る（財政-200両・実質制御率低下）',
              apply: (s) => {
                if (s.governanceMode === 'diet') {
                  const neutrals = s.domains.filter(d => d.group === 'neutral' || d.group === 'others');
                  const avgNeutral = neutrals.length ? neutrals.reduce((sum, d) => sum + d.loyalty, 0) / neutrals.length : 50;
                  if (s.difficulty === 'hard' && (avgNeutral < 55 || s.controlRate < 55)) {
                    s.boshinWar = true;
                    s.boshinGraceMonths = 8;
                    s.backlash = Math.min(100, s.backlash + 14);
                    return '【ハード激動：議会決裂！】中立諸藩の結束（平均親幕55%・制御率55%）が足りず、薩長が大名議会を蹴って強行挙兵した！ 8ヶ月後の江戸城決戦へ備えよ！';
                  }
                  if (sat) addDomainLoyalty(sat, 15);
                  if (cho) addDomainLoyalty(cho, 15);
                  return '大名議会の圧倒的正統性により諸藩が幕府側へ結集！ 薩長は孤立し内戦を回避した！';
                } else {
                  spendMoney(200);
                  if (sat) sat.hiddenArmy = Math.max(20, sat.hiddenArmy - 20);
                  if (cho) cho.hiddenArmy = Math.max(20, cho.hiddenArmy - 20);
                  return '200両の莫大な譲歩と引き換えに薩長挙兵を一時押し留めた！';
                }
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      }
    }

    generateAgentChatter();
    recordHistoryPoint();

    // ★戊辰戦争クライマックス（鳥羽・伏見敗北から8ヶ月後：江戸城無血開城 vs 徹底抗戦・奥羽越列藩同盟！）
    if (state.boshinWar && !state.ended && !state.activePopup && !state.councilActive && !state.pendingDecision) {
      state.boshinGraceMonths = Math.max(0, (state.boshinGraceMonths || 0) - 1);
      if (state.boshinGraceMonths === 0 && !state.triggeredPopups.boshin_climax) {
        state.triggeredPopups.boshin_climax = true;
        const sat = state.domains.find(d => d.id === 'satsuma');
        const cho = state.domains.find(d => d.id === 'choshu');
        const aizu = state.domains.find(d => d.id === 'aizu');
        const sendai = state.domains.find(d => d.id === 'sendai');
        const kaga = state.domains.find(d => d.id === 'kaga');
        const others = state.domains.find(d => d.id === 'others');
        const gosanke = state.domains.find(d => d.id === 'gosanke_d');

        let rebelArmy = (sat ? sat.hiddenArmy : 40) + (cho ? cho.hiddenArmy : 40);
        const aizuPow = aizu ? Math.round(aizu.hiddenArmy * 0.45 + aizu.loyalty * 0.10) : 15;
        const sendaiPow = sendai && sendai.loyalty >= 45 ? Math.round(sendai.hiddenArmy * 0.40 + sendai.loyalty * 0.08) : 0;
        const shinsengumiPow = (state.shinsengumiLevel || 0) * 14;
        let allyBonus = aizuPow + sendaiPow + shinsengumiPow + (state.builtBypasses.hakodate ? 18 : 0);

        // ★御三家（運営引入れなら100%幕府方／独裁時は水戸公次第で分裂・寝返り！ 育成済み軍事力も反映！）
        const gArmy = gosanke ? gosanke.hiddenArmy : 25;
        let gosankeText = '尾張・紀伊と水戸が揉めて静観';
        if (state.governanceMode === 'gosanke' || state.governanceMode === 'diet') {
          const gAdd = Math.round(gArmy * 0.70);
          allyBonus += gAdd;
          gosankeText = `運営参画の絆で100%幕府方へ結束参戦！（幕府+${gAdd}）`;
        } else {
          const gLoy = gosanke ? gosanke.loyalty : 55;
          if (gLoy >= 65 && state.sonnoSpread < 35) { const gAdd = Math.round(gArmy * 0.55); allyBonus += gAdd; gosankeText = `水戸公も納得し幕府方へ参戦！（幕府+${gAdd}）`; }
          else if (gLoy < 45 || state.sonnoSpread >= 45) { const gSub = Math.round(gArmy * 0.55); rebelArmy += gSub; gosankeText = `水戸公が「尊王の大義」で官軍へ寝返り！（御三家分裂・官軍+${gSub}）`; }
        }

        // ★加賀百万石 ＆ 中小中立諸藩の去就判定（育成済み軍事力を反映！）
        const kagaLoy = kaga ? kaga.loyalty : 50;
        const kagaArmy = kaga ? kaga.hiddenArmy : 22;
        const othersLoy = others ? others.loyalty : 50;
        const othersArmy = others ? others.hiddenArmy : 85;
        let kagaText = '中立静観';
        if (kagaLoy >= 55) { const kAdd = Math.round(kagaArmy * 0.80); allyBonus += kAdd; kagaText = `幕府方へ堂々参戦！（幕府+${kAdd}）`; }
        else if (kagaLoy < 40) { const kSub = Math.round(kagaArmy * 0.75); rebelArmy += kSub; kagaText = `薩長官軍へ寝返り！（官軍+${kSub}）`; }
        let othersText = '日和見・静観';
        if (othersLoy >= 55) { const oAdd = Math.round(othersArmy * 0.22); allyBonus += oAdd; othersText = `幕府支持へ結集！（幕府+${oAdd}）`; }
        else if (othersLoy < 45) { const oSub = Math.round(othersArmy * 0.24); rebelArmy += oSub; othersText = `雪崩を打って官軍へ寝返り！（官軍+${oSub}）`; }

        const finalBakufu = army.effectivePower + allyBonus;
        state.activePopup = {
          id: 'boshin_climax',
          title: `【戊辰戦争・最終決戦！ ${state.year}年】薩長官軍が品川・江戸城へ迫る！`,
          body: `鳥羽・伏見の敗戦からついに官軍（総戦力 <strong>${rebelArmy}</strong>）が江戸目前へ到達！<br/>・御三家の去就：<strong>${gosankeText}</strong><br/>・加賀百万石の去就：<strong>${kagaText}</strong><br/>・中小諸藩の去就：<strong>${othersText}</strong><br/>幕府洋式軍＋同盟諸藩＋箱館拠点の総戦力は <strong>${finalBakufu}</strong> です。大老として最後の決断を下せ！`,
          choices: [
            {
              label: `⚔ 徹底抗戦！ 幕府洋式軍＆奥羽越列藩同盟で起死回生の決戦を挑む！（幕府総戦力 ${finalBakufu} vs 官軍 ${rebelArmy}）`,
              apply: (s) => {
                s.boshinWar = false;
                if (finalBakufu >= rebelArmy) {
                  s.boshinWon = true;
                  if (sat) { sat.hiddenArmy = 10; sat.loyalty = 60; }
                  if (cho) { cho.hiddenArmy = 10; cho.loyalty = 60; }
                  s.backlash = Math.max(0, s.backlash - 20);
                  return '【戊辰戦争・奇跡の大逆転勝利！】幕府洋式軍と奥羽越列藩同盟が品川沖・上野で官軍を撃破！ 薩長を改易し徳川近代帝国の威信を天下に示した！';
                } else {
                  s.ended = true; s.isOverthrown = true;
                  s.endReason = `【戊辰戦争敗北・幕府崩壊】${s.year}年、江戸城・箱館の決戦に敗れ徳川幕府は完全崩壊した…（ゲームオーバー）`;
                  clearIronman();
                  return '徹底抗戦の末、幕府軍は力尽きて崩壊した…。';
                }
              }
            },
            {
              label: '🕊 勝海舟流「江戸城無血開城」を断行し、江戸の町を戦火から守って新政府へ軟着陸する（歴史的ソフトランディング・エンディング）',
              apply: (s) => {
                s.boshinWar = false;
                s.bloodlessSurrender = true;
                s.ended = true;
                s.endReason = `【江戸城無血開城エンド】${s.year}年、江戸を戦火から守り抜き、新政府へ大政を譲ってソフトランディングを果たした！`;
                clearIronman();
                return '江戸百万の民を戦火から救い、大老の家と近代化の礎を次世代へ託した！';
              }
            }
          ]
        };
        if (window.GameAudio) GameAudio.playAlert();
      }
    }

    // ★桜田門外の変（3段階警戒クッション：1/3不穏→2/3最終警告→3/3襲撃判定！ 入門は閾値・確率緩和）
    const isEasyDiff = state.difficulty === 'easy';
    const killBacklashMin = isEasyDiff ? 90 : 85;
    const killSecMax = isEasyDiff ? 45 : 52;
    const killMoodMax = isEasyDiff ? 45 : 50;
    if (typeof state.sakuradamonThreat !== 'number') state.sakuradamonThreat = 0;

    if (state.backlash < (killBacklashMin - 5) || (state.edoSecurity >= 55 && state.commonerMood >= 55)) {
      if (state.sakuradamonThreat > 0) state.sakuradamonThreat = 0;
      state.triggeredPopups.sakuradamon_warn = false;
    }
    if (state.backlash >= killBacklashMin && (state.edoSecurity < killSecMax || state.commonerMood < killMoodMax)) {
      state.sakuradamonThreat = Math.min(3, (state.sakuradamonThreat || 0) + 1);
      if (state.sakuradamonThreat === 1) {
        state.triggeredPopups.sakuradamon_warn = true;
        pushInbox({
          category: 'crisis', priority: 'urgent',
          title: '【暗殺警戒 1/3】桜田門外に不穏な浪士の影！',
          summary: `保守反発 ${Math.round(state.backlash)}%・江戸治安 ${Math.round(state.edoSecurity)}・庶民支持 ${Math.round(state.commonerMood)}。危険水域に入りました！`,
          body: 'あと2ヶ月以内に保守反発を下げるか、江戸治安・庶民支持を立て直してください（施政タブの『江戸市中取締り』や米価対策が有効です）。',
          urgent: true
        });
        if (window.GameAudio) GameAudio.playAlert();
      } else if (state.sakuradamonThreat === 2) {
        pushInbox({
          category: 'crisis', priority: 'urgent',
          title: '【暗殺最終警告 2/3】過激派浪士が江戸市中へ集結！',
          summary: `翌月も危険水域（反発${killBacklashMin}%以上＆治安/支持低迷）が続くと、いよいよ桜田門外での襲撃が発生します！`,
          body: '直ちに「🏛 評定」で時間停止して状況を確認し、反発低下・治安回復の手を打ってください！',
          urgent: true
        });
        if (window.GameAudio) GameAudio.playAlert();
      } else {
        let killChance = Math.min(0.65, 0.15 + Math.max(0, 55 - state.edoSecurity) * 0.012 + Math.max(0, 50 - state.commonerMood) * 0.008);
        if (isEasyDiff) killChance *= 0.5;
        if (Math.random() < killChance) {
          state.ended = true;
          state.isAssassinated = true;
          state.endReason = `【桜田門外の変・大老暗殺】${state.year}年${state.month}月、雪の登城途中に過激派浪士の襲撃を受け落命…（ゲームオーバー）`;
          clearIronman();
          if (window.GameAudio) GameAudio.playAlert();
          return;
        }
      }
    }

    if (maxPressure >= 100) {
      state.ended = true; state.endReason = '列強の砲艦外交に屈し、事実上の保護国化（ゲームオーバー）'; clearIronman();
    } else if (state.treasury <= -350) {
      state.ended = true; state.endReason = '幕府財政が完全破綻し、大政維持不能（ゲームオーバー）'; clearIronman();
    } else if (state.year > state.endYear || (state.year === state.endYear && state.month >= 12)) {
      state.ended = true; state.endReason = '1870年末到達！ 律令制OSの危機を乗り越え、近代国家OSへの移行を完遂した！'; clearIronman();
      if (window.GameAudio) GameAudio.playSuccess();
    }
  }

  // === 最終国体エンディング判定（全11種！） ===
  function determineFinalPolity() {
    if (state.isAssassinated) {
      return { id: 'assassinated', badge: '暗殺バッド', color: '#dc2626', name: '桜田門外の変・暗黒の幕末分裂', summary: `${state.year}年、大老の暗殺により江戸幕府の統制は一夜にして崩壊した。` };
    }
    if (state.isOverthrown) {
      return { id: 'overthrown', badge: '武力倒幕バッド', color: '#dc2626', name: '焦土の江戸・薩長武力倒幕', summary: `${state.year}年、戊辰戦争の徹底抗戦に敗北し、江戸は戦火に包まれて徳川幕府は完全崩壊した。` };
    }
    if (state.endReason.includes('ゲームオーバー')) {
      return { id: 'collapse', badge: '従属・破綻バッド', color: '#dc2626', name: '列強保護国化・旧体制クラッシュ', summary: `${state.year}年、${state.endReason.replace('（ゲームオーバー）', '')}という悲劇的結末を迎えた。` };
    }
    if (state.bloodlessSurrender) {
      return { id: 'meiji_soft', badge: '史実ビターエンド', color: '#0284c7', name: '大政奉還・江戸城無血開城（徳川と運命を共に失脚）', summary: `${state.year}年、江戸百万の民を戦火から救うため無血開城を断行。大老自身は徳川宗家と運命を共にして政治的に完全失脚し、駿府（静岡）へ隠棲した。` };
    }
    if (state.openState === 'sakoku' || state.openState === 'uraga_nl') {
      return { id: 'galapagos', badge: '奇蹟の鎖国', color: '#f59e0b', name: '極東ガラパゴス・鎖国延命幕府', summary: '1870年、黒船の荒波の中で奇跡的に鎖国を貫き通した。独立は保ったが、世界から取り残された謎の孤立帝国として語り継がれる。' };
    }
    if (state.ritsuryoV2Adopted) {
      return { id: 'ritsuryo_v2', badge: '隠し真エンド・律令v2.0', color: '#db2777', name: '新律令・徳川太政官帝国（RitsuryoOS v2.0）', summary: '1870年、徳川宗家は特権App「征夷大将軍」を自ら閉じて初代太政大臣へ就き、2代目以降は太政大臣を律令本来の「則闕の官」として原則空位に戻しつつ「永世貴族院議長」の座を確保。あなた（初代左大臣）が主導した冠位十二階v2.0と二官八省のもと、民政優越の庶民院と軍事・外交優越の冠位貴族院による二院制が成立した。廃藩置県では国司四等官が復活（守・介は中央出向、掾・目は地方採用）し、統一国軍も各軍団の指揮官層が旧藩出身者で固定化されるという絶妙な和風妥協のまま、701年製OSを自力で19世紀仕様へ刷新した世界唯一の千年法治帝国となった！' };
    }
    if (state.boshinWon) {
      return { id: 'keio_empire', badge: '覇道・大逆転', color: '#a855f7', name: '慶応維新・徳川近代帝国（郡県制断行）', summary: '鳥羽・伏見の敗戦から戊辰戦争を奇跡の大逆転で制覇！ 薩長を改易し、小栗忠順が夢見た「徳川大君を元首とする中央集権・郡県制の近代帝国」を樹立した！' };
    }
    if (state.openState !== 'equal') {
      return { id: 'unequal_survive', badge: '不完全独立', color: '#d97706', name: '不平等条約下の延命幕府', summary: '1870年まで倒幕も植民地化も免れたが、治外法権と関税自主権を奪われたまま列強の顔色を窺う苦しい延命国家となった。' };
    }
    if (state.governanceMode === 'diet') {
      return { id: 'federal_diet', badge: '公議政体・真エンド', color: '#10b981', name: '日本連邦・大名議会立憲国家', summary: '1870年、不平等条約を完全撤廃！ 朝廷を「Imperial BIOS（象徴）」へ隔離しつつ、徳川宗家を筆頭議長・あなたを連邦宰相として諸藩が議会で合議する内戦なき「連邦立憲型の近代日本」へと軟着陸した。諸藩は連邦構成州として高い自治を保ちながら鉄道・電信で結ばれ、欧米列強からは「極東のスイス・連邦立憲の奇跡」と評された！' };
    }
    if (state.governanceMode === 'gosanke') {
      return { id: 'kobu_gattai', badge: '公武合体エンド', color: '#059669', name: '御三家連立・律令ハイブリッド国家', summary: '1870年、不平等条約を撤廃し対等外交を勝ち取った！ 朝廷（Imperial BIOS）と御三家枢密院・行政府のツインコアが密結合し、譜代・親藩を核とするプロイセン型の領邦連邦・官僚立憲国家が成立。大名の格式を保ったまま重工業と近代常備軍を育て上げ、東アジア最強の保守近代帝国として列強の仲間入りを果たした！' };
    }
    return { id: 'taikun_empire', badge: '徳川中央集権・真エンド', color: '#0ea5e9', name: '大君近代帝国（フランス式中央集権）', summary: '1870年、大老独裁の暗殺リスクを乗り切り不平等条約を完全撤廃！ 徳川宗家を「日本大君」、あなたを帝国宰相とするフランス式の中央集権官僚帝国が完成した。幕府直轄の近代省庁と横須賀製鉄所・仏式常備軍が段階的に郡県制へ移行させ、幕府そのものが近代国家OSへ進化した「大君近代帝国」として世界に名を轟かせた！' };
  }

  // 暗殺・敗北・完走時にその時点の盤面から「後世の歴史書」を自動生成！
  function generateAltHistoryText() {
    const polity = determineFinalPolity();
    const parts = [polity.summary];

    if (state.seppukuNames && state.seppukuNames.length > 0) {
      parts.push(`なお在任中、過酷な書類パンクの責任を取り ${state.seppukuNames.slice(0, 3).join('・')} が切腹した悲劇は「ブラック幕府」として語り草になった。`);
    }

    // ★その周回だけの「最大の曲解戦犯」＆「破り大老」をAARに刻む！
    const distEntries = Object.values(state.officialDistortionMap || {}).sort((a, b) => b.totalDelta - a.totalDelta);
    if (distEntries.length > 0 && distEntries[0].totalDelta >= 20) {
      const top = distEntries[0];
      parts.push(`なお、数々の近代化案を江戸流へ捻じ曲げた${top.name}の暗躍（累積歪み+${top.totalDelta}）は、後世の官僚論で必ず引き合いに出される。`);
    }
    if ((state.shredCount || 0) >= 2) {
      parts.push(`また、在任中に大老が部下の稟議書を怒りの握り潰しにした回数は${state.shredCount}回に及び、後世『破り大老』の異名で呼ばれた。`);
    }

    if (!state.ezoSurveyed) parts.push('北方の蝦夷地は測量・防衛が間に合わず、ロシア帝国の勢力圏へと組み込まれた。');
    if (state.qingTributeMarked) parts.push('清国の朝貢認定を黙認した失態は後世の教科書に「外交的大屈辱」として刻まれた。');
    const failedPols = state.policyReports.filter(r => r.grade === 'fail').map(r => `『${r.resultTitle}』`);
    if (failedPols.length > 0) parts.push(`さらに曲解された悪法 ${failedPols.slice(0, 2).join('・')} が放置され、庶民を苦しめ続けた。`);
    if (state.openState === 'equal' && !state.bloodlessSurrender && !state.endReason.includes('ゲームオーバー')) parts.push('後世の歴史家は「1000年モノの律令制OSをクラッシュさせずに近代国家へ移行させた奇跡の官僚劇」と称賛している。');

    // ★21世紀の現代まで残ってしまった「シュールな1行オチ」（その周回の実績から1つ自動選出！）
    const mIds = new Set((state.miraclePolicies || []).map(m => m.policyId));
    const punchlines = [];
    if (mIds.has('currency_reform')) {
      punchlines.push('なお、21世紀の現在に至ってもこの国の法定通貨は全国共通『おこめ券』であり、毎年秋に新米レートが公示されている。');
    }
    if (state.hakoneEkidenActive) {
      punchlines.push('なお、21世紀の現在に至っても毎年正月の『諸大名対抗・箱根駅伝』は全国民が熱狂する軍事パレード兼スポーツ中継として続いている。');
    }
    if (mIds.has('double_entry')) {
      punchlines.push('なお、21世紀の現在に至っても日本の国際会計基準は『越後屋流・大福帳方式』であり、世界中の公認会計士が縦書きの帳簿に頭を悩ませている。');
    }
    if (mIds.has('joint_stock')) {
      punchlines.push('なお、21世紀の現在に至っても東京証券取引所の正式名称は『江戸大無尽講・出資会所』であり、株主総会は全員で茶を啜ってから始まる。');
    }
    if (mIds.has('telegraph_clock')) {
      punchlines.push('なお、21世紀の現在に至っても日本の標準時は季節ごとに昼の長さが微調整される『和風ハイブリッド時刻』であり、海外製スマホの開発者を毎年泣かせている。');
    }
    if (mIds.has('ringi_format')) {
      punchlines.push('なお、21世紀の現在に至っても省庁の公文書番号は『イ・ロ・ハ・ニ』順であり、海外のシステムエンジニアを絶句させている。');
    }
    if (mIds.has('modern_army')) {
      punchlines.push('なお、21世紀の現在に至っても国防軍の閲兵式では『いざ進め、右へ倣え、撃ち方始め！』と雅な大和言葉の号令が響き渡っている。');
    }
    if (mIds.has('lift_ship_ban')) {
      punchlines.push('なお、21世紀の現在に至っても日本の巨大コンテナ船はすべて『北前丸』の屋号と帆柱の飾りを掲げて太平洋を横断している。');
    }
    if (mIds.has('railroad')) {
      punchlines.push('なお、21世紀の現在に至っても東海道新幹線の各駅は五十三次の宿場名で呼ばれ、車内販売の駅弁と茶汲みは国指定の伝統芸能になっている。');
    }
    if (mIds.has('modern_law')) {
      punchlines.push('なお、大足高法典は21世紀の現在も原文のまま有効だが、江戸据え置きレートの家禄はインフレで価値が低下し、今日では祖霊を祭る義務に対するフードチケット程度の位置づけとなっている。');
    }
    if (mIds.has('public_school')) {
      punchlines.push('なお、21世紀の現在に至っても日本の小中学校の正式名称は『寺子屋』であり、担任の住職・和尚が読み書きそろばんを認めれば修業年数不定で卒業できる。');
    }
    const isR2Ending = polity.id === 'ritsuryo_v2';
    if (isR2Ending) {
      const r2BonusOchi = [
        'また、冠位十二階は21世紀の現在も中央官庁の国家公務員のネクタイ色規定として生きており、廃刀令の代わりに旧武家へ与えられた大型タイピンの細目が今も銃刀法に残っている。',
        'また、21世紀の大企業には公的官位と社内職位を調整する『典礼奉行（宴会部長）』が公式に存在し、席次表の作成は高度専門職として裁量労働制のモデルケースに挙げられている。',
        'また、律令2.0発布と同時に『後宮十二司』が復活して女性が勅任官へ任官されたため、21世紀の今も宮廷席次では中央省庁の課長級（奏任官）より上位に位置づけられている。'
      ];
      punchlines.push(r2BonusOchi[(state.year + state.month + (state.shredCount || 0)) % r2BonusOchi.length]);
    }
    if (punchlines.length === 0) {
      if (state.modernLawBuilt && !state.endReason.includes('ゲームオーバー')) {
        punchlines.push('なお、廃刀令の際に武士へ特権的に与えられた大型タイピンの名残で、21世紀の現在も銃刀法には刃渡り以外にタイピンに関する細目が定められている。');
      } else if (!state.currencyReformed && !state.endReason.includes('ゲームオーバー')) {
        punchlines.push('なお、21世紀の現在に至ってもこの国の給与明細は『石高』と『小判』で表記され、世界最後の米本位制国家として経済学者の研究対象になっている。');
      } else if (!state.canPause && !state.endReason.includes('ゲームオーバー')) {
        punchlines.push('なお、21世紀の現在に至っても霞が関の決裁は『飛脚と木版刷り』が基本であり、定時は日の出と日没で毎日ズレている。');
      } else {
        punchlines.push('なお、21世紀の現在に至ってもこの国の公文書には『ハンコを斜めにお辞儀させて押す』謎の伝統が、律令制OSの互換レイヤーとして脈々と受け継がれている。');
      }
    }
    parts.push(punchlines[0]);
    if (isR2Ending && punchlines.length > 1) {
      parts.push(punchlines[punchlines.length - 1]);
    }
    if (isR2Ending) {
      parts.push('科学技術以外は一切世界標準に合わせる気のないスーパーガラパゴス大国となったが、ともあれ701年製OSの大型アップデートは無事に完了した。——それでは、また1000年後にメンテナンスしましょう。');
    }
    return parts.join(' ');
  }

  function recordHistoryPoint() {
    state.history.push({
      label: `${state.year}/${state.month}`,
      nominalKoku: state.nominalKoku,
      realGdp: state.realGdp,
      ricePrice: Number(state.ricePrice.toFixed(2)),
      reportedTreasury: Math.round(state.reportedTreasury),
      realTreasury: Math.round(state.treasury)
    });
    if (state.history.length > 370) state.history.shift();
  }

  function computeScore() {
    const survived = !state.endReason.includes('ゲームオーバー');
    let score = state.bloodlessSurrender ? 700 : (survived ? 1200 : 250);
    score -= Math.round(state.treatyPenalty * 14);
    score += Math.round(state.controlRate * 6) + Math.round(state.techLevel * 8) + Math.round(state.commonerMood * 4);
    if (state.canPause) score += 250;
    if (state.uiEconomyUnlocked) score += 200;
    if (state.currencyReformed) score += 250;
    if (state.patentUnlocked) score += 250;
    if (state.ezoSurveyed) score += 200;
    if (state.treatyRevised) score += 500;
    if (state.railroadBuilt) score += 150;
    if (state.modernLawBuilt) score += 150;
    if (state.publicSchoolBuilt) score += 150;
    if (state.difficulty === 'hard' && survived) score += 800;
    if (state.boshinWon) score += 400;
    else if (state.tobaFushimiWon) score += 300;
    const finalPolity = determineFinalPolity();
    const hasR2 = finalPolity.id === 'ritsuryo_v2';
    if (hasR2) score += 450;
    if (state.governanceMode === 'diet') score += 350;
    else if (state.governanceMode === 'gosanke') score += 150;
    if (state.qingTributeMarked) score -= 250;

    let rank = '幕末の迷走官僚';
    if (state.isAssassinated) rank = '桜田門外の露と消えた大老';
    else if (!survived) rank = '律令制OSごとクラッシュした旧体制';
    else if (hasR2) rank = '律令OSをv2.0へ昇華させた左大臣（チーフシステムアーキテクト）';
    else if (state.boshinWon) rank = '慶応維新を成し遂げし不敗の大老';
    else if (state.bloodlessSurrender) rank = '江戸を救い駿府へ隠棲した元大老';
    else if (state.openState === 'sakoku' || state.openState === 'uraga_nl') rank = '極東ガラパゴスを守り抜きし鎖国大老';
    else if (state.openState === 'equal') {
      if (score >= 3000) rank = '近代国家OSを創りし伝説の大老';
      else if (score >= 2200) rank = '大政稟議の立役者（完全独立）';
      else rank = '条約改正を成し遂げし改革大老';
    } else {
      if (score >= 3000) rank = '律令OSを延命させ続けた老練大老（不完全独立）';
      else if (score >= 2200) rank = '幕末を凌ぎ切った延命大老（不完全独立）';
      else rank = '木のブランコ量産奉行';
    }
    const finalRank = (state.difficulty === 'hard' && survived) ? `🔥激動・${rank}` : rank;
    return { score: Math.max(0, score), rank: finalRank, survived };
  }

  function togglePause() { if (!state.canPause) return false; state.paused = !state.paused; return true; }
  function setSpeed(spd) { state.speed = spd; }

  return {
    createInitialState, getState, getNode, getOfficialAt, getArmyStatus,
    getDisplayTreasury, canAfford, saveIronman, hasIronmanSave, loadIronman, clearIronman,
    openRecommendations, rerollRecommendations, selectRecommendation, transferOfficialToNode, canChangeOfficialAt, getValidParents, rerouteNode, buildBypass, canAdoptGovernance, adoptGovernance, purgeGovernance, setMandate, expandNodeStaff, emergencyOvertime, shredNodeQueue,
    startSurvey, startTest, issuePolicy, decidePolicy, startIntroTutorial, executeAdminAction,
    openUragaForDutch, declareOpenCountry, diplomacyAction, checkTreatyRevisionRequirements, upgradeArmyTier, reinforceBakufuArmy,
    lobbyDomain, fundDomainLoan, toggleSpyNetwork, strikeExposedDomain, setBudget,
    openCouncil, closeCouncil, toggleCouncilProposal, resolvePopup, clearUnreadInbox, update, togglePause, setSpeed, computeScore, determineFinalPolity, generateAltHistoryText
  };
})();
window.GameSim = GameSim;
