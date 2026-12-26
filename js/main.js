// メインUIコントローラ（Ver 2.0）：起動ログ・3案推薦人事・木のブランコ究極二択・閻魔帳リアルタイム反映・表vs裏AAR
(() => {
  let activeLeftTab = 'policies';
  let activeCenterTab = 'org';
  let activeRightTab = 'chatter';
  let activeCouncilTab = 'briefing';
  let selectedDifficulty = 'normal';
  let activeArchiveTab = 'intro';
  let inboxUrgentOnly = false;
  let enmaSelectedId = null;

  let lastUiRefresh = 0;
  let lastSimStamp = '';
  let lastTickTime = performance.now();
  const domHtmlCache = new WeakMap();

  // HTML内容が変わったときだけDOMを更新（定期更新によるボタンクリック不発・スクロール飛びを100%防止！）
  function setHtmlIfChanged(el, html) {
    if (!el) return false;
    if (domHtmlCache.get(el) === html) return false;
    domHtmlCache.set(el, html);
    el.innerHTML = html;
    return true;
  }
  let lastOpenedDecisionId = null;
  let lastOpenedPopupId = null;
  let councilModalShown = false;
  let aarModalShown = false;
  let toastTimer = null;
  let archiveLoadPromise = null;
  let guideDismissedInRun = false;
  let inboxCheckedInTut = false;
  let lastTutStepKey = '';

  const $ = id => document.getElementById(id);

  // 軽量マルチバース＆番付フラグ管理（137KBの archive.js を開く瞬間まで遅延ロードするため）
  const MV_KEY = 'mor826_multiverse_v1';
  const ARCHIVE_SCRIPT_URL = 'js/archive.js?v=20261226v27';

  function loadArchiveScript() {
    if (window.RitsuryoArchive) return Promise.resolve(window.RitsuryoArchive);
    if (archiveLoadPromise) return archiveLoadPromise;
    archiveLoadPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = ARCHIVE_SCRIPT_URL;
      sc.onload = () => resolve(window.RitsuryoArchive);
      sc.onerror = (err) => { archiveLoadPromise = null; reject(err); };
      document.body.appendChild(sc);
    });
    return archiveLoadPromise;
  }

  function isTaiseiRankedLocal() {
    if (window.RitsuryoArchive && RitsuryoArchive.isTaiseiRanked) return RitsuryoArchive.isTaiseiRanked();
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('debug') === '1' || sp.get('multiverse') === 'all') return true;
      if (localStorage.getItem('taisei_ringi_rank_submitted') === '1') return true;
      const raw = localStorage.getItem(MV_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.taisei && d.taisei.ranked) return true;
      }
    } catch (e) {}
    return false;
  }

  function getMultiverseStateLocal() {
    if (window.RitsuryoArchive && RitsuryoArchive.getMultiverseState) return RitsuryoArchive.getMultiverseState();
    let forcedAll = false;
    try {
      const sp = new URLSearchParams(window.location.search);
      forcedAll = sp.get('multiverse') === 'all' || sp.get('debug') === '1';
    } catch (e) {}
    if (forcedAll) {
      return {
        taisei: { cleared: true, trueEnd: true, ranked: true },
        td: { cleared: true, hardCleared: true },
        cic: { cleared: true, hardCleared: true },
        clearedCount: 3, allCleared: true, forcedAll: true
      };
    }
    let d = { taisei: { cleared: false, trueEnd: false }, td: { cleared: false, hardCleared: false }, cic: { cleared: false, hardCleared: false } };
    try {
      const raw = localStorage.getItem(MV_KEY);
      if (raw) d = { ...d, ...JSON.parse(raw) };
      if (localStorage.getItem('taisei_ringi_r2_unlocked') === '1') {
        d.taisei = { ...(d.taisei || {}), cleared: true, trueEnd: true };
      }
      if (localStorage.getItem('taisei_ringi_rank_submitted') === '1') {
        d.taisei = { ...(d.taisei || {}), ranked: true };
      }
      localStorage.setItem(MV_KEY, JSON.stringify(d));
    } catch (e) {}
    const c = (d.taisei?.cleared ? 1 : 0) + (d.td?.cleared ? 1 : 0) + (d.cic?.cleared ? 1 : 0);
    return { ...d, clearedCount: c, allCleared: c >= 3, forcedAll: false };
  }

  function markTaiseiClearedLocal(isTrueEnd) {
    if (window.RitsuryoArchive && RitsuryoArchive.markTaiseiCleared) {
      RitsuryoArchive.markTaiseiCleared(isTrueEnd);
      return;
    }
    try {
      const d = getMultiverseStateLocal();
      const next = {
        taisei: { ...(d.taisei || {}), cleared: true, trueEnd: Boolean(d.taisei?.trueEnd || isTrueEnd), updatedAt: Date.now() },
        td: d.td || { cleared: false, hardCleared: false },
        cic: d.cic || { cleared: false, hardCleared: false }
      };
      localStorage.setItem(MV_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function markTaiseiRankedLocal() {
    if (window.RitsuryoArchive && RitsuryoArchive.markTaiseiRanked) {
      RitsuryoArchive.markTaiseiRanked();
      return;
    }
    try {
      localStorage.setItem('taisei_ringi_rank_submitted', '1');
      const d = getMultiverseStateLocal();
      const next = {
        taisei: { ...(d.taisei || {}), ranked: true, updatedAt: Date.now() },
        td: d.td || { cleared: false, hardCleared: false },
        cic: d.cic || { cleared: false, hardCleared: false }
      };
      localStorage.setItem(MV_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function renderMultiverseBadgeHtmlLocal() {
    if (window.RitsuryoArchive && RitsuryoArchive.renderMultiverseBadgeHtml) return RitsuryoArchive.renderMultiverseBadgeHtml();
    const mv = getMultiverseStateLocal();
    const pill = (ok, label, color) => ok
      ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${color};color:#fff;border:1px solid rgba(255,255,255,0.25)">✓ ${label}</span>`
      : `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;background:rgba(30,41,59,0.7);color:#64748b;border:1px dashed #475569">・ ${label}</span>`;
    const titleBanner = mv.allCleared
      ? `<div style="margin-top:5px;font-size:11.5px;color:#fde68a;font-weight:700">🌌 称号解放：『三世界線・統治OS観測者』— 社会科資料集に『3世界統合補遺』が出現！</div>`
      : '';
    return `
      <div style="margin:6px 0 8px;padding:7px 10px;background:rgba(15,23,42,0.72);border:1px solid ${mv.allCleared ? '#f59e0b' : 'rgba(148,163,184,0.25)'};border-radius:8px;text-align:center">
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:5px;font-weight:700">🌌 マルチバース3世界線 踏破記録（${mv.clearedCount}/3）${mv.forcedAll ? ' [PREVIEW]' : ''}</div>
        <div style="display:flex;justify-content:center;gap:6px;flex-wrap:wrap">
          ${pill(mv.taisei?.cleared, mv.taisei?.trueEnd ? 'ERE［律令v2.0］' : 'ERE［大政稟議］', '#991b1b')}
          ${pill(mv.td?.cleared, 'JPN［TacticalCommand］', '#0369a1')}
          ${pill(mv.cic?.cleared, 'CIC［CIC司令室］', '#7e22ce')}
        </div>
        ${titleBanner}
      </div>
    `;
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // 閻魔帳タグ名から色を取得
  function getTagColor(label) {
    const t = GameData.ENMA_TAGS.find(x => x.label === label);
    return t ? t.color : '#b45309';
  }

  // 閻魔帳付箋ピルHTMLを生成
  function renderEnmaPills(off, maxCount = 2) {
    if (!off || !off.enma || !off.enma.tags || off.enma.tags.length === 0) return '';
    return off.enma.tags.slice(0, maxCount).map(tag =>
      `<span class="enma-pill" style="background:${getTagColor(tag)}">${tag}</span>`
    ).join('');
  }

  // 閻魔帳タグのトグル（どこから押しても即反映＋セーブ）
  function toggleEnmaTag(officialId, tagLabel) {
    const s = GameSim.getState();
    const off = s.officials.find(o => o.id === officialId);
    if (!off) return;
    if (!off.enma) off.enma = { memo: '', tags: [] };
    const idx = off.enma.tags.indexOf(tagLabel);
    if (idx >= 0) off.enma.tags.splice(idx, 1);
    else off.enma.tags.push(tagLabel);
    GameSim.saveIronman();
    if (window.GameAudio) GameAudio.playStamp();
    refreshAllUI();
  }

  // === 初期化・イベントバインド ===
  function init() {
    if (window.GameOnline) GameOnline.initAnalytics();
    GameSim.createInitialState();

    // アイアンマンセーブがあれば再開ボタンを表示
    if (GameSim.hasIronmanSave()) {
      $('btnResumeGame').classList.remove('hidden');
    }

    const syncSpeedBtns = (spd) => {
      document.querySelectorAll('.btn-ctrl.spd').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === spd));
    };

    const syncDiffBtns = () => {
      if ($('btnDiffEasy')) $('btnDiffEasy').classList.toggle('active', selectedDifficulty === 'easy');
      if ($('btnDiffNormal')) $('btnDiffNormal').classList.toggle('active', selectedDifficulty === 'normal');
      if ($('btnDiffHard')) $('btnDiffHard').classList.toggle('active', selectedDifficulty === 'hard');
    };
    const isDebugMode = (() => {
      try {
        const sp = new URLSearchParams(window.location.search);
        return sp.get('debug') === '1' || sp.get('multiverse') === 'all';
      } catch (e) { return false; }
    })();
    const isArchiveFullUnlocked = () => {
      if (isDebugMode) return true;
      try { return localStorage.getItem('taisei_ringi_r2_unlocked') === '1'; } catch (e) { return false; }
    };
    const isArchivePreviewUnlocked = () => {
      if (isArchiveFullUnlocked()) return true;
      const mv = getMultiverseStateLocal();
      if (mv && mv.taisei && mv.taisei.cleared) return true;
      return false;
    };
    const isArchiveRankBonus = () => isTaiseiRankedLocal();
    const syncArchiveUnlockBtn = () => {
      const btn = $('btnStartArchive');
      if (!btn) return;
      const full = isArchiveFullUnlocked();
      const preview = isArchivePreviewUnlocked();
      const rankBonus = isArchiveRankBonus();
      btn.disabled = !preview;
      btn.textContent = full
        ? (isDebugMode ? '📖 21世紀・律令2.0資料集 [DEBUG]' : '📖 21世紀・律令2.0資料集')
        : (preview ? (rankBonus ? '📖 律令2.0資料集（第0〜1章 解放済）' : '📖 律令2.0資料集（第0章 試し読み）') : '🔒 ？？？（クリアで第0章解放 / 真エンドで全解放）');
      btn.title = full
        ? '律令v2.0隠し真エンド特典『21世紀・律令2.0日本 社会科資料集』を開く'
        : (preview ? (rankBonus ? '番付登録特典により第0〜1章が閲覧できます（隠し真エンド到達で全章解放）' : '第0章（イントロ）を試し読みできます（番付登録で第1章解放／隠し真エンドで全章解放）') : 'エンディング到達で第0章試し読み、隠し真エンド到達で全章解放されます');
      if ($('multiverseStatusBar')) {
        $('multiverseStatusBar').innerHTML = renderMultiverseBadgeHtmlLocal();
      }
    };
    syncArchiveUnlockBtn();

    if ($('btnDiffEasy')) $('btnDiffEasy').addEventListener('click', () => { selectedDifficulty = 'easy'; syncDiffBtns(); });
    if ($('btnDiffNormal')) $('btnDiffNormal').addEventListener('click', () => { selectedDifficulty = 'normal'; syncDiffBtns(); });
    if ($('btnDiffHard')) $('btnDiffHard').addEventListener('click', () => { selectedDifficulty = 'hard'; syncDiffBtns(); });
    if ($('btnStartArchive')) $('btnStartArchive').addEventListener('click', () => openArchiveModal('intro'));
    if ($('linkSisterTdTitle')) {
      $('linkSisterTdTitle').addEventListener('click', () => {
        if (window.GameOnline) GameOnline.trackEvent('worldline_link_click', { target: 'td', source: 'title' });
      });
    }
    if ($('linkSisterCicTitle')) {
      $('linkSisterCicTitle').addEventListener('click', () => {
        if (window.GameOnline) GameOnline.trackEvent('worldline_link_click', { target: 'cic', source: 'title' });
      });
    }
    if ($('btnPrintArchivePdf')) {
      $('btnPrintArchivePdf').addEventListener('click', () => {
        if (window.RitsuryoArchive) {
          const ok = RitsuryoArchive.openPrintablePdf();
          if (!ok) showToast('⚠ ポップアップがブロックされました。ブラウザ設定で許可してからお試しください。');
        }
      });
    }
    if ($('btnBackToTitle')) {
      $('btnBackToTitle').addEventListener('click', () => {
        $('aarModal').classList.add('hidden');
        syncArchiveUnlockBtn();
        syncDiffBtns();
        $('startOverlay').classList.remove('hidden');
      });
    }

    $('btnStartGame').addEventListener('click', () => {
      GameSim.clearIronman();
      const s = GameSim.createInitialState({ difficulty: selectedDifficulty });
      s.started = true;
      if (GameRender.resetViewCache) GameRender.resetViewCache();
      resetModalTrackers();
      syncSpeedBtns(s.speed);
      $('startOverlay').classList.add('hidden');
      let dismissed = false;
      try { dismissed = localStorage.getItem('taisei_ringi_guide_dismissed') === '1'; } catch (e) {}
      guideDismissedInRun = dismissed && selectedDifficulty !== 'easy';
      inboxCheckedInTut = false;
      lastTutStepKey = '';
      if (window.GameAudio) { GameAudio.setBgmMode('edo'); GameAudio.playHyoshigi(); }
      if (window.GameOnline) GameOnline.trackEvent('game_start', { mode: 'new', difficulty: selectedDifficulty });
      GameSim.startIntroTutorial();
      refreshAllUI();
      showToast(selectedDifficulty === 'hard'
        ? '🔥 1840年1月【ハード：幕末激動】開始！ 薩長と列強の猛攻を凌ぎ切れ！'
        : (selectedDifficulty === 'easy'
          ? '🌸 1840年1月【入門モード】開始！ 焦ったら上の「🏛 評定」でいつでも時間停止できます。'
          : '1840年1月 大政開始！ まずは最初の方針を指示してみましょう。'));
    });

    $('btnResumeGame').addEventListener('click', () => {
      if (GameSim.loadIronman()) {
        const s = GameSim.getState();
        s.started = true;
        if (GameRender.resetViewCache) GameRender.resetViewCache();
        resetModalTrackers();
        syncSpeedBtns(s.speed || 1);
        $('startOverlay').classList.add('hidden');
        if (window.GameAudio) { GameAudio.setBgmMode('edo'); GameAudio.playHyoshigi(); }
        if (window.GameOnline) GameOnline.trackEvent('game_start', { mode: 'resume', year: s.year });
        refreshAllUI();
        showToast(`アイアンマン記録（${s.year}年${s.month}月）から再開しました！`);
      } else {
        showToast('セーブデータの読み込みに失敗しました');
      }
    });

    $('btnRestart').addEventListener('click', () => {
      const prevDiff = GameSim.getState()?.difficulty || selectedDifficulty;
      selectedDifficulty = prevDiff;
      GameSim.clearIronman();
      const s = GameSim.createInitialState({ difficulty: selectedDifficulty });
      s.started = true;
      if (GameRender.resetViewCache) GameRender.resetViewCache();
      resetModalTrackers();
      syncSpeedBtns(s.speed);
      $('aarModal').classList.add('hidden');
      if (window.GameAudio) GameAudio.playHyoshigi();
      if (window.GameOnline) GameOnline.trackEvent('game_start', { mode: 'restart' });
      refreshAllUI();
      showToast('1840年1月から再挑戦します！');
    });

    // ポーズ・速度・大評定・遊び方・ミュート
    $('btnPause').addEventListener('click', () => {
      const s = GameSim.getState();
      if (!s.canPause) {
        showToast('🔒 ポーズ不可：『電信・西洋時計』を実装すると時間停止が解放されます！');
        if (window.GameAudio) GameAudio.playWarning();
        return;
      }
      GameSim.togglePause();
      if (window.GameAudio) GameAudio.playStamp();
      updateTopbar();
    });

    document.querySelectorAll('.btn-ctrl.spd').forEach(btn => {
      btn.addEventListener('click', () => {
        const spd = Number(btn.dataset.speed);
        GameSim.setSpeed(spd);
        document.querySelectorAll('.btn-ctrl.spd').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('btnOpenCouncil').addEventListener('click', () => {
      const s = GameSim.getState();
      if (!s.started || s.ended || s.pendingDecision || s.activePopup) return;
      if (!s.councilActive) {
        const res = GameSim.openCouncil(false);
        if (res && res.ok === false) { showToast(res.msg); return; }
      }
      refreshAllUI();
    });

    $('btnOpenManual').addEventListener('click', () => {
      $('manualModal').classList.remove('hidden');
    });

    const openRankHandler = () => openRankingModal();
    if ($('btnOpenRanking')) $('btnOpenRanking').addEventListener('click', openRankHandler);
    if ($('btnStartRanking')) $('btnStartRanking').addEventListener('click', openRankHandler);
    if ($('btnRefreshRanking')) $('btnRefreshRanking').addEventListener('click', () => openRankingModal(true));

    // 音量・ミュート初期同期＆スライダーイベント
    if (window.GameAudio) {
      const initMode = GameAudio.getAudioMode ? GameAudio.getAudioMode() : 'all';
      $('btnMute').textContent = initMode === 'all' ? '🔊' : (initMode === 'se_only' ? '🔉' : '🔇');
      const volSlider = $('volSlider');
      if (volSlider && GameAudio.getVolume) {
        volSlider.value = String(Math.round(GameAudio.getVolume() * 100));
        volSlider.addEventListener('input', () => {
          GameAudio.setVolume(Number(volSlider.value) / 100);
        });
      }
    }
    if ($('btnDismissGuide')) {
      $('btnDismissGuide').addEventListener('click', () => {
        guideDismissedInRun = true;
        if ($('onboardingGuide')) $('onboardingGuide').classList.add('hidden');
        clearTutorialHighlights();
        try { localStorage.setItem('taisei_ringi_guide_dismissed', '1'); } catch (e) {}
      });
    }

    $('btnMute').addEventListener('click', () => {
      if (!window.GameAudio) return;
      const mode = GameAudio.cycleAudioMode();
      const icon = mode === 'all' ? '🔊' : (mode === 'se_only' ? '🔉' : '🔇');
      const label = mode === 'all' ? 'BGM＋効果音 ON' : (mode === 'se_only' ? '効果音のみ ON（BGM消音）' : '全ミュート');
      $('btnMute').textContent = icon;
      showToast(label);
    });

    // キーボードショートカット（Escで補助モーダルを閉じる / Spaceでポーズ）
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape') {
        for (const mid of ['archiveModal', 'rankingModal', 'manualModal', 'recommendModal', 'enmaModal']) {
          const el = $(mid);
          if (el && !el.classList.contains('hidden')) { el.classList.add('hidden'); return; }
        }
        return;
      }
      if (e.code === 'Space' && !['TEXTAREA', 'INPUT', 'BUTTON', 'SELECT'].includes(e.target.tagName)) {
        const anySubModal = ['archiveModal', 'rankingModal', 'manualModal', 'recommendModal', 'enmaModal'].some(id => $(id) && !$(id).classList.contains('hidden'));
        const s = GameSim.getState();
        if (!anySubModal && s && s.started && !s.ended && !s.councilActive && !s.pendingDecision && !s.activePopup) {
          e.preventDefault();
          $('btnPause').click();
        }
      }
    });

    // タブ切り替え
    document.querySelectorAll('[data-left-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeLeftTab = btn.dataset.leftTab;
        document.querySelectorAll('[data-left-tab]').forEach(b => b.classList.toggle('active', b === btn));
        $('leftPolicies').classList.toggle('hidden', activeLeftTab !== 'policies');
        $('leftAdmin').classList.toggle('hidden', activeLeftTab !== 'admin');
        $('leftBypasses').classList.toggle('hidden', activeLeftTab !== 'bypasses');
        refreshLeftPane();
      });
    });

    function switchCenterTab(tabName) {
      activeCenterTab = tabName;
      document.querySelectorAll('[data-center-tab]').forEach(b => b.classList.toggle('active', b.dataset.centerTab === tabName));
      $('viewOrg').classList.toggle('hidden', activeCenterTab !== 'org');
      $('viewWorld').classList.toggle('hidden', activeCenterTab !== 'world');
      $('viewBudget').classList.toggle('hidden', activeCenterTab !== 'budget');
      $('viewGraph').classList.toggle('hidden', activeCenterTab !== 'graph');
      refreshCenterPane();
    }

    document.querySelectorAll('[data-center-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        switchCenterTab(btn.dataset.centerTab);
      });
    });

    document.querySelectorAll('[data-right-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeRightTab = btn.dataset.rightTab;
        if (activeRightTab === 'inbox') {
          GameSim.clearUnreadInbox();
          const st = GameSim.getState();
          if (st && st.uiFormatUnlocked) inboxCheckedInTut = true;
        }
        document.querySelectorAll('[data-right-tab]').forEach(b => b.classList.toggle('active', b === btn));
        $('chatterList').classList.toggle('hidden', activeRightTab !== 'chatter');
        $('inboxList').classList.toggle('hidden', activeRightTab !== 'inbox');
        $('inboxFilterBar').classList.toggle('hidden', activeRightTab !== 'inbox');
        refreshRightPane();
        updateOnboardingTutorial();
      });
    });

    document.querySelectorAll('[data-council-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCouncilTab = btn.dataset.councilTab;
        document.querySelectorAll('[data-council-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderCouncilBody();
      });
    });

    $('btnCloseCouncil').addEventListener('click', () => {
      GameSim.closeCouncil();
      councilModalShown = false;
      $('councilModal').classList.add('hidden');
      refreshAllUI();
    });

    $('btnOpenEnmaList').addEventListener('click', () => openEnmaModal(null));

    // モーダル閉じるボタン共通
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.close;
        $(targetId).classList.add('hidden');
      });
    });

    // 組織図キャンバスのクリック判定
    $('orgCanvas').addEventListener('click', e => {
      const rect = e.target.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const hitId = GameRender.hitTestNode(x, y);
      if (hitId) {
        GameSim.getState().selectedNodeId = hitId;
        if (window.GameAudio) GameAudio.playPaper();
        renderInspector();
      }
    });

    refreshAllUI();
    requestAnimationFrame(loop);
  }

  function resetModalTrackers() {
    lastOpenedDecisionId = null;
    lastOpenedPopupId = null;
    councilModalShown = false;
    aarModalShown = false;
  }

  // === メインループ ===
  function loop(now) {
    const dt = Math.min(0.1, (now - lastTickTime) / 1000);
    lastTickTime = now;

    GameSim.update(dt);
    const s = GameSim.getState();

    // BGM時代切替
    if (window.GameAudio && s && s.started) {
      const mode = s.councilActive ? 'council'
        : (s.openState === 'equal' ? 'modern' : (s.blackShipsArrived ? 'crisis' : 'edo'));
      GameAudio.setBgmMode(mode);
    }

    // キャンバス描画
    if (activeCenterTab === 'org') {
      GameRender.renderOrgChart($('orgCanvas'), s, now / 1000);
    } else if (activeCenterTab === 'graph') {
      GameRender.renderEconomyGraph($('graphCanvas'), s);
    }

    // 自動モーダル監視（木のブランコ決裁待ち・緊急事案・大評定・ゲーム終了AAR）
    if (s && s.started) {
      if (s.ended && !aarModalShown) {
        aarModalShown = true;
        openAarModal();
      } else if (s.pendingDecision && lastOpenedDecisionId !== s.pendingDecision.id) {
        lastOpenedDecisionId = s.pendingDecision.id;
        openBlancoModal(s.pendingDecision, true);
      } else if (s.activePopup && lastOpenedPopupId !== s.activePopup.id) {
        lastOpenedPopupId = s.activePopup.id;
        openPopupModal(s.activePopup);
      } else if (s.councilActive && !councilModalShown) {
        councilModalShown = true;
        openCouncilModal();
      }
    }

    // UI定期更新（月次進行や状態変化があったときのみ再描画！ クリック中のボタン破壊を完全防止）
    if (now - lastUiRefresh > 250) {
      lastUiRefresh = now;
      updateTopbar();
      const simStamp = s ? `${s.year}-${s.month}-${s.activePolicyRuns.length}-${(s.activeEnvoys || []).length}-${s.inbox.length}-${s.chatterLog[0]?.id || 0}-${Math.round(GameSim.getDisplayTreasury())}` : '';
      if (simStamp !== lastSimStamp) {
        lastSimStamp = simStamp;
        if (activeLeftTab === 'policies') renderPolicies();
        else if (activeLeftTab === 'admin') renderAdmin();
        else if (activeLeftTab === 'bypasses') renderBypasses();
        if (activeCenterTab === 'org') renderInspector();
        else if (activeCenterTab === 'world') renderWorld();
        else if (activeCenterTab === 'budget') renderBudget();
        refreshRightPane();
      }
    }

    requestAnimationFrame(loop);
  }

  // 実践ハイライト・チュートリアル（STEP 1: 文書稟議制 → STEP 2: UI進化した帳票ログ確認 → STEP 3: 裏タブ開成所 → STEP 4: 海外調査）
  function clearTutorialHighlights() {
    document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
    document.querySelectorAll('.tut-card-highlight').forEach(el => el.classList.remove('tut-card-highlight'));
  }

  function updateOnboardingTutorial() {
    const guideEl = $('onboardingGuide');
    const stepsEl = $('onboardingSteps');
    const s = GameSim.getState();
    if (!guideEl || !stepsEl || !s || !s.started || s.ended || guideDismissedInRun) {
      if (guideEl) guideEl.classList.add('hidden');
      clearTutorialHighlights();
      return;
    }
    const ringiRunning = s.activePolicyRuns.some(r => r.policyId === 'ringi_format');
    const ringiDone = Boolean(s.uiFormatUnlocked || s.completedPolicies.ringi_format);
    const kaiseishoBuilt = Boolean(s.builtBypasses && s.builtBypasses.kaiseisho);
    const anySurveyStarted = Object.values(s.policyTech || {}).some(pt => pt && (pt.phase === 'surveying' || pt.phase === 'surveyed' || pt.phase === 'testing'));

    let step = 'done';
    if (!ringiDone && !ringiRunning) step = '1_issue';
    else if (!ringiDone && ringiRunning) step = '1_wait';
    else if (s.uiFormatUnlocked && !inboxCheckedInTut && !kaiseishoBuilt) step = '2_inbox';
    else if (!kaiseishoBuilt) step = '3_kaiseisho';
    else if (!anySurveyStarted) step = '4_survey';

    guideEl.classList.remove('hidden');
    clearTutorialHighlights();

    let targetBtn = null;
    let html = '';
    if (step === '1_issue') {
      html = `<span class="ob-title">🔰 STEP 1/4：</span><span>まずは保守派も納得しやすい <strong>『文書稟議制（様式統一）』</strong> を緊急上程しましょう！ 全部署の容量が+20%されます（焦ったら上の <strong>🏛 評定</strong> でいつでも時間停止OK）</span>`;
      if (activeLeftTab !== 'policies') {
        targetBtn = document.querySelector('[data-left-tab="policies"]');
      } else {
        targetBtn = document.querySelector('#leftPolicies button[data-act="issue"][data-id="ringi_format"]');
      }
    } else if (step === '1_wait') {
      html = `<span class="ob-title">📨 STEP 1/4（稟議中）：</span><span>『文書稟議制』の書類が組織図を下降中です！ 決裁完了すると自動で時間が止まり、施行するか選べます。</span>`;
    } else if (step === '2_inbox') {
      html = `<span class="ob-title">✨ STEP 2/4（UI進化！）：</span><span>「おお、これで報告が見やすくなりましたな！」右ペインの <strong>『📨 帳票ログ』</strong> に重要度フィルタ＆要点抽出が解禁されました。押して確認してみましょう！（※改革を通すとUI自体が近代化します）</span>`;
      targetBtn = document.querySelector('[data-right-tab="inbox"]');
    } else if (step === '3_kaiseisho') {
      html = `<span class="ob-title">🔰 STEP 3/4：</span><span>次は新技術の実用化に必須な研究所 <strong>『開成所』</strong> を建てましょう！ 裏タブ <strong>『🏛 組織新設』</strong> を開き、<strong>『開成所（140両）』</strong> を新設してください</span>`;
      if (activeLeftTab !== 'bypasses') {
        targetBtn = document.querySelector('[data-left-tab="bypasses"]');
      } else {
        targetBtn = document.querySelector('#leftBypasses button[data-bypass="kaiseisho"]');
      }
    } else if (step === '4_survey') {
      html = `<span class="ob-title">🔰 STEP 4/4：</span><span>開成所の設立完了！ <strong>『📜 改革』</strong> タブへ戻り、<strong>『複式簿記・統計局』</strong> などの海外調査（🔍）を始めましょう（複式簿記を通すと、今度は経済グラフに真の実測収支が開示されます！）</span>`;
      if (activeLeftTab !== 'policies') {
        targetBtn = document.querySelector('[data-left-tab="policies"]');
      } else {
        targetBtn = document.querySelector('#leftPolicies button[data-act="survey"][data-id="double_entry"]')
          || document.querySelector('#leftPolicies button[data-act="survey"]:not(:disabled)');
      }
    } else {
      html = `<span class="ob-title">🎉 導入完了！</span><span>「改革→UIの進化」と基本サイクルは完璧です！ あとは組織図をクリックして空席補充や <strong>📓 閻魔帳</strong> タグ付けを行い、1870年を目指しましょう。</span>`;
    }

    setHtmlIfChanged(stepsEl, html);
    const stepKey = `${step}:${activeLeftTab}:${activeRightTab}`;
    if (targetBtn) {
      targetBtn.classList.add('tut-highlight');
      const card = targetBtn.closest('.card');
      if (card) card.classList.add('tut-card-highlight');
      if (stepKey !== lastTutStepKey && targetBtn.closest('.pane-body')) {
        targetBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    lastTutStepKey = stepKey;
  }

  function refreshAllUI() {
    updateTopbar();
    refreshLeftPane();
    refreshCenterPane();
    refreshRightPane();
  }

  function refreshLeftPane() {
    if (activeLeftTab === 'policies') renderPolicies();
    else if (activeLeftTab === 'admin') renderAdmin();
    else renderBypasses();
    updateOnboardingTutorial();
  }

  function refreshCenterPane() {
    if (activeCenterTab === 'org') renderInspector();
    else if (activeCenterTab === 'world') renderWorld();
    else if (activeCenterTab === 'budget') renderBudget();
    else GameRender.renderEconomyGraph($('graphCanvas'), GameSim.getState());
  }

  function refreshRightPane() {
    const s = GameSim.getState();
    const badgeEl = $('inboxUnreadBadge');
    if (activeRightTab === 'inbox') {
      GameSim.clearUnreadInbox();
      if (badgeEl) badgeEl.classList.add('hidden');
      renderInbox();
    } else {
      const cnt = s ? (s.unreadUrgentInbox || 0) : 0;
      if (badgeEl) {
        badgeEl.textContent = cnt > 9 ? '9+' : String(cnt);
        badgeEl.classList.toggle('hidden', cnt <= 0);
      }
      renderChatter();
    }
  }

  // === 上部バー更新 ===
  function updateTopbar() {
    const s = GameSim.getState();
    if (!s) return;

    $('dateDisplay').textContent = `${s.year}年 ${s.month}月`;
    const diffBadge = $('diffBadge');
    if (diffBadge) {
      if (s.difficulty === 'hard') {
        diffBadge.classList.remove('hidden');
        diffBadge.className = 'badge badge-bad';
        diffBadge.textContent = '🔥 激動';
      } else if (s.difficulty === 'easy') {
        diffBadge.classList.remove('hidden');
        diffBadge.className = 'badge badge-ok';
        diffBadge.textContent = '🌸 入門';
      } else {
        diffBadge.classList.add('hidden');
      }
    }
    if ($('onboardingGuide') && s.year >= 1844) {
      guideDismissedInRun = true;
      $('onboardingGuide').classList.add('hidden');
    }

    const os = GameData.OPEN_STATES[s.openState] || GameData.OPEN_STATES.sakoku;
    const badge = $('openStateBadge');
    badge.textContent = os.label;
    badge.style.background = os.color;
    badge.style.color = '#0f172a';

    const btnPause = $('btnPause');
    if (s.canPause) {
      btnPause.classList.remove('locked');
      btnPause.classList.toggle('unlocked-pause', s.paused);
      btnPause.textContent = s.paused ? '▶ 再開' : '⏸ ポーズ';
      btnPause.title = 'Spaceキーで時間停止/再開';
    } else {
      btnPause.classList.add('locked');
      btnPause.classList.remove('unlocked-pause');
      btnPause.textContent = '🔒 ポーズ不可';
    }

    // 米価
    const riceEl = $('kpiRiceVal');
    riceEl.textContent = `${s.ricePrice.toFixed(2)}両`;
    riceEl.className = 'kpi-val ' + (s.ricePrice > 1.38 || s.ricePrice < 0.78 ? 'danger' : (s.ricePrice > 1.25 ? 'warn' : 'good'));

    // 石高 vs 実質GDP
    $('kpiEconLabel').textContent = s.uiEconomyUnlocked ? '実質GDP(純生産)' : '公称・総石高';
    $('kpiEconVal').textContent = s.uiEconomyUnlocked ? `${s.realGdp.toLocaleString()}万` : `${s.nominalKoku.toLocaleString()}万石`;

    // 報告財政 vs 実測金庫
    const showRealFin = s.uiEconomyUnlocked || s.fudgeExposed;
    const finVal = Math.round(GameSim.getDisplayTreasury());
    $('kpiFinLabel').textContent = showRealFin ? '実測・幕府金庫' : '報告財政(勘定)';
    const finEl = $('kpiFinVal');
    finEl.textContent = `${finVal}両`;
    finEl.className = 'kpi-val ' + (finVal < 0 ? 'danger' : (finVal < 150 ? 'warn' : 'good'));

    // 庶民支持
    const moodEl = $('kpiMoodVal');
    moodEl.textContent = Math.round(s.commonerMood);
    moodEl.className = 'kpi-val ' + (s.commonerMood < 45 ? 'danger' : (s.commonerMood < 58 ? 'warn' : 'good'));

    // 江戸治安（表の報告値）
    const secEl = $('kpiSecVal');
    secEl.textContent = Math.round(s.reportedSecurity);
    secEl.className = 'kpi-val ' + (s.reportedSecurity < 45 ? 'danger' : (s.reportedSecurity < 60 ? 'warn' : 'good'));

    // 保守反発（暗殺警戒）
    const blEl = $('kpiBacklashVal');
    blEl.textContent = Math.round(s.backlash);
    blEl.className = 'kpi-val ' + (s.backlash >= 75 ? 'danger' : (s.backlash >= 55 ? 'warn' : 'good'));
  }

  // === 左ペイン①：改革方針 ===
  function renderPolicies() {
    const s = GameSim.getState();
    const wrap = $('leftPolicies');
    let r2HintHtml = '';
    if (s.ritsuryoV2RouteUnlocked && !s.ritsuryoV2Adopted && !s.triggeredPopups.toba_fushimi && !s.boshinWar) {
      const r2Count = s.officials.filter(o => o.alive && !o.retired && o.assigned && o.school === 'ritsuryo2').length;
      const sageStatus = r2Count >= 2 ? '<span style="color:#4ade80;font-weight:700">✅ 達成</span>' : (r2Count === 1 ? '<span style="color:#fde047;font-weight:700">🌱 萌芽中</span>' : '<span style="color:#94a3b8">未達</span>');
      const treatyStatus = s.openState === 'equal' ? '<span style="color:#4ade80;font-weight:700">✅ 達成</span>' : '<span style="color:#94a3b8">未達</span>';
      const courtStatus = (s.court && s.court.upper >= 80) ? '<span style="color:#4ade80;font-weight:700">✅ 達成</span>' : '<span style="color:#94a3b8">未達</span>';
      r2HintHtml = `
        <div class="card" style="border-color:#ec4899;background:rgba(46,10,30,0.72);margin-bottom:8px;padding:8px 10px">
          <div style="font-size:12px;font-weight:700;color:#fbcfe8;margin-bottom:4px">⛩ 律令再興の極秘要件（上様内諾済）</div>
          <div style="font-size:11px;color:#e2e8f0;line-height:1.65">
            ・賢人覚醒（清廉な国学実務家）：${sageStatus}<br/>
            ・無血の対等外交（条約改正）：${treatyStatus}<br/>
            ・朝廷との深き調和（公武合体）：${courtStatus}
          </div>
        </div>
      `;
    }
    const html = r2HintHtml + GameData.POLICIES.map(pol => {
      const pt = s.policyTech[pol.id];
      const status = s.completedPolicies[pol.id];
      const running = s.activePolicyRuns.some(r => r.policyId === pol.id);
      const doc = GameData.DOC_TYPES[pol.line] || GameData.DOC_TYPES.fin;
      const cardCls = status === 'success' ? 'card done' : (running ? 'card running' : (status === 'fail' ? 'card failed-once' : 'card'));

      let badgeHtml = '';
      if (status === 'success') badgeHtml = '<span class="badge badge-ok">✅ 実装済</span>';
      else if (running) badgeHtml = '<span class="badge badge-warn">📨 稟議中</span>';
      else if (status === 'half') badgeHtml = '<span class="badge badge-warn">⚠ 19C曲解</span>';
      else if (status === 'fail') badgeHtml = '<span class="badge badge-bad">💥 曲解済</span>';
      else if (pt.phase === 'surveying') badgeHtml = `<span class="badge badge-info">調査 ${Math.round(pt.progress)}%</span>`;
      else if (pt.phase === 'testing') badgeHtml = `<span class="badge badge-info">実験 ${Math.round(pt.progress)}%</span>`;

      let btnHtml = '';
      if (status === 'success') {
        btnHtml = `<button class="btn-action" disabled>完全実装済み</button>`;
      } else if (running) {
        btnHtml = `<button class="btn-action" disabled>組織図を稟議下降中...</button>`;
      } else if (pt.phase === 'locked') {
        const lockedByFullOpen = (pol.requiresFullOpen || pol.id === 'patent_law' || pol.id === 'modern_army') && s.openState !== 'unequal' && s.openState !== 'equal';
        const lockedBySakoku = !lockedByFullOpen && pol.requiresOpen && s.openState === 'sakoku' && !s.dutchBondBought;
        const lockLabel = lockedByFullOpen ? '🔒 全面開国後に調査可能' : '🔒 浦賀開放/開国/蘭国債が必要';
        btnHtml = `<button class="btn-action" data-act="survey" data-id="${pol.id}" ${(lockedByFullOpen || lockedBySakoku) ? 'disabled' : ''}>${(lockedByFullOpen || lockedBySakoku) ? lockLabel : `🔍 海外調査 (${pol.surveyCost}両)`}</button>`;
      } else if (pt.phase === 'surveying') {
        btnHtml = `<button class="btn-action" disabled>調査中 (${Math.round(pt.progress)}%)...</button>`;
      } else if (pt.phase === 'surveyed') {
        btnHtml = `<button class="btn-action gold" data-act="test" data-id="${pol.id}">🧪 開成所テスト (${pol.testCost}両)</button>`;
      } else if (pt.phase === 'testing') {
        btnHtml = `<button class="btn-action" disabled>実用化テスト中 (${Math.round(pt.progress)}%)...</button>`;
      } else if (pol.id === 'lift_ship_ban' && s.openState === 'sakoku' && !s.dutchBondBought) {
        btnHtml = `<button class="btn-action" disabled>🔒 浦賀開放/開国/蘭国債が必要</button>`;
      } else if (pol.id === 'ezo_survey' && !s.ezoThreatDetected) {
        btnHtml = `<button class="btn-action" disabled>🔒 北方の異常未検知（1845年〜／露圧力35%で解禁）</button>`;
      } else if (pol.id === 'treaty_revision' && GameSim.checkTreatyRevisionRequirements().length > 0) {
        const firstMiss = GameSim.checkTreatyRevisionRequirements()[0];
        btnHtml = `<button class="btn-action" disabled>🔒 条件不足（${firstMiss}）</button>`;
      } else {
        const label = status ? `🔁 緊急再発令 (${pol.cost}両・反発+4)` : `📜 緊急上程 (${pol.cost}両・反発+4)`;
        btnHtml = `<button class="btn-action" data-act="issue" data-id="${pol.id}">${label}</button>`;
      }

      return `
        <div class="${cardCls}">
          <div class="card-title">
            <span><span class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${doc.color};margin-right:4px"></span>${pol.name}</span>
            ${badgeHtml}
          </div>
          <div class="card-desc">${pol.unlockDesc}</div>
          ${btnHtml}
        </div>
      `;
    }).join('');

    if (!setHtmlIfChanged(wrap, html)) return;
    wrap.querySelectorAll('button[data-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const { act, id } = btn.dataset;
        let res;
        if (act === 'survey') res = GameSim.startSurvey(id);
        else if (act === 'test') res = GameSim.startTest(id);
        else res = GameSim.issuePolicy(id);
        if (!res.ok) showToast(res.msg);
        else showToast(act === 'issue' ? '改革方針を稟議へ流しました！ 組織図をご覧ください。' : '技術パイプラインを開始しました！');
        refreshAllUI();
      });
    });
  }

  // === 左ペイン②：通常施政・治安 ===
  function renderAdmin() {
    const s = GameSim.getState();
    const wrap = $('leftAdmin');
    const adminHtml = `
      <div class="card" style="border-color:#0284c7;background:#0c1e33">
        <div class="card-title" style="color:#7dd3fc">🛡 暗殺警戒ステータス</div>
        <div class="card-desc">
          保守反発が <strong>85以上</strong> かつ江戸治安・庶民支持が崩れると<strong>「桜田門外の変」</strong>が発生します。<br/>
          現在の反発：<strong>${Math.round(s.backlash)}/100</strong> ｜ 江戸治安(報)：<strong>${Math.round(s.reportedSecurity)}</strong>
        </div>
      </div>
    ` + GameData.ADMIN_ACTIONS.map(act => {
      const cd = s.cooldowns[act.id] || 0;
      const can = cd === 0 && GameSim.canAfford(act.cost);
      return `
        <div class="card">
          <div class="card-title">
            <span>${act.name}</span>
            <span class="badge ${act.cost > 0 ? 'badge-warn' : 'badge-info'}">${act.cost > 0 ? act.cost + '両' : '無料'}</span>
          </div>
          <div class="card-desc">${act.desc}</div>
          <button class="btn-action" data-admin="${act.id}" ${can ? '' : 'disabled'}>
            ${cd > 0 ? `準備中（あと${cd}ヶ月）` : '実行する'}
          </button>
        </div>
      `;
    }).join('');
    if (!setHtmlIfChanged(wrap, adminHtml)) return;

    wrap.querySelectorAll('button[data-admin]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameSim.executeAdminAction(btn.dataset.admin);
        showToast(res.msg);
        refreshAllUI();
      });
    });
  }

  // === 左ペイン③：統治体制改編 ＆ 組織新設 ===
  function renderBypasses() {
    const s = GameSim.getState();
    const wrap = $('leftBypasses');
    const govLabel = s.governanceMode === 'diet' ? '🗳 大名議会（公議政体）'
      : (s.governanceMode === 'gosanke' ? '🏛 御三家合議制' : '👑 大老独裁（高速・高リスク）');

    const gosCheck = GameSim.canAdoptGovernance('gosanke');
    const dietCheck = GameSim.canAdoptGovernance('diet');
    const gosLabel = gosCheck.ok
      ? `🏛 御三家を運営へ引き入れる (${s.gosankeBonusClaimed ? '反発-6 / 初回献金済' : '初回+180両 / 反発-22'})`
      : `🔒 御三家合議（${gosCheck.reason}）`;
    const dietLabel = dietCheck.ok
      ? `🗳 大名議会（公議政体）へ移行 (120両 / ${s.dietBonusClaimed ? '反発-8' : '反発-35'}・歪み+10)`
      : `🔒 大名議会（${dietCheck.reason}）`;

    const govHtml = `
      <div class="card" style="border-color:#c084fc;background:#1a1333">
        <div class="card-title">
          <span style="color:#e9d5ff">⚖ 統治体制（ツリー変貌）</span>
          <span class="badge badge-info">${govLabel}</span>
        </div>
        <div class="card-desc">
          独裁から合議へ移行すると正統性が増え暗殺リスクが下がる代わりに、組織図へ<strong>合議関所ノード</strong>が物理的に割り込みます！
        </div>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${s.governanceMode === 'dictatorship' ? `<button class="btn-action gold" data-gov="gosanke" ${gosCheck.ok ? '' : 'disabled'}>${gosLabel}</button>` : ''}
          ${s.governanceMode !== 'diet' ? `<button class="btn-action" data-gov="diet" ${dietCheck.ok ? '' : 'disabled'}>${dietLabel}</button>` : ''}
          ${s.governanceMode !== 'dictatorship' ? `<button class="btn-action" style="background:#991b1b" data-gov="purge">🔥 安政の大獄（合議を強硬パージ / 反発+30・治安-18）</button>` : ''}
        </div>
      </div>
    `;

    const bypassHtml = govHtml + Object.values(GameData.BYPASS_NODES).map(def => {
      const built = !!s.builtBypasses[def.id];
      const superseded = def.id === 'gaikoku_kuge' && s.builtBypasses.gaikoku;
      const lockedEzo = !!def.requiresEzoSurvey && !s.ezoSurveyed;
      return `
        <div class="card ${built ? 'done' : ''}">
          <div class="card-title">
            <span>${def.short}</span>
            <span class="badge ${built ? 'badge-ok' : (lockedEzo ? 'badge-bad' : 'badge-warn')}">${built ? '稼働中' : (lockedEzo ? '🔒 未確認' : def.cost + '両')}</span>
          </div>
          <div class="card-desc">${def.desc}</div>
          <div class="card-meta">
            <span>初期容量: ${def.baseCap}</span>
            <span>反発 +${def.backlash}</span>
          </div>
          <button class="btn-action gold" data-bypass="${def.id}" ${(built || superseded || lockedEzo || !GameSim.canAfford(def.cost)) ? 'disabled' : ''}>
            ${built ? '開設済み' : (superseded ? '外国奉行へ統合済' : (lockedEzo ? '🔒 『蝦夷地測量』完了で解禁' : `🏛 新設する (${def.cost}両)`))}
          </button>
        </div>
      `;
    }).join('');
    if (!setHtmlIfChanged(wrap, bypassHtml)) return;

    wrap.querySelectorAll('button[data-gov]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = btn.dataset.gov;
        const res = g === 'purge' ? GameSim.purgeGovernance() : GameSim.adoptGovernance(g);
        showToast(res.msg);
        refreshAllUI();
      });
    });
    wrap.querySelectorAll('button[data-bypass]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameSim.buildBypass(btn.dataset.bypass);
        if (!res.ok) showToast(res.msg);
        else showToast('新組織を開設しました！ 組織図を確認してください。');
        refreshAllUI();
      });
    });
  }

  // === 中央ペイン①：ノードインスペクタ ===
  function renderInspector() {
    const s = GameSim.getState();
    const node = GameSim.getNode(s.selectedNodeId) || s.nodes[0];
    const off = GameSim.getOfficialAt(node.id);
    const wrap = $('nodeInspector');

    const staffCost = 75 + (node.staffLv || 0) * 45;
    const canAssign = node.id !== 'tairou' && GameSim.canChangeOfficialAt(node.id);
    const nextAgendaYear = s.lastAgendaYear < 0 ? s.year : s.lastAgendaYear + 3;
    const validParents = GameSim.getValidParents(node.id);

    const rerouteHtml = validParents.length > 0 ? `
      <div class="assign-row" style="margin-bottom:0">
        <select id="selRerouteParent" class="assign-select" title="上申先（親ノード）を付け替えて書類の流れと稟議ルートを変更します">
          ${validParents.map(p => {
            const isCur = p.id === node.parent;
            const isDef = p.id === node.defaultParent;
            const costTag = isCur ? '（現管轄）' : (isDef ? '（元へ戻す・無料）' : (p.id === 'tairou' ? '（直結:40両・反発+10）' : '（移管:20両・反発+4）'));
            return `<option value="${p.id}" ${isCur ? 'selected' : ''}>🔀 ${p.short}${costTag}</option>`;
          }).join('')}
        </select>
        <button id="btnDoReroute" class="btn-mini" style="background:#0284c7;border-color:#38bdf8;white-space:nowrap">移管実行</button>
      </div>
    ` : '';

    let officialHtml = '';
    if (!off) {
      officialHtml = `
        <div class="insp-current" style="border-color:#ef4444;background:#26161b">
          <strong style="color:#fca5a5">⚠ 空席停止中（処理容量 0）</strong><br/>
          右の「👤 3案推薦で人事異動」から後任を選んでください！
        </div>
      `;
    } else {
      const orig = GameData.ORIGINS[off.origin];
      const sch = GameData.SCHOOLS[off.school];
      const pf = GameData.PRIVATE_FACTIONS[off.privateFaction];
      officialHtml = `
        <div class="insp-current" style="display:flex;gap:10px;align-items:center">
          ${GamePortraits.getSvg(off, 46)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;font-size:12.5px">
              ${off.name}（${off.age}歳） ${pf.icon}
              ${renderEnmaPills(off, 2)}
            </div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:2px">
              <span style="color:${orig.color};font-weight:700">${orig.label}</span> ｜
              <span style="color:${sch.color};font-weight:700">${sch.label}</span>
            </div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
              ${off.bossNote || off.bio}
            </div>
          </div>
          <button id="btnInspEnma" class="btn-mini">📓 閻魔帳</button>
        </div>
      `;
    }

    const inspHtml = `
      <div>
        <div class="insp-title">
          ${node.name}
          <span class="badge ${node.overloaded ? 'badge-bad' : 'badge-info'}">容量 ${node.processed}/${node.capacity} (滞留 ${node.queue})</span>
          <span class="badge badge-ok">下役Lv.${node.staffLv || 0}</span>
        </div>
        <div class="insp-desc">${node.desc}</div>
        ${officialHtml}
      </div>
      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:6px">
        <div class="eval-box" style="padding:5px 8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">
            <span style="font-weight:700;color:#fde68a;white-space:nowrap">👤 3案推薦人事</span>
            <span style="color:#94a3b8;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
              ${!off ? '<span style="color:#34d399">空席につき無料任命OK</span>' : `現職交代は定期大評定(${nextAgendaYear}年)限定`}
            </span>
          </div>
          <button id="btnOpenRecommend" class="btn-action" style="padding:5px 8px" ${canAssign ? '' : 'disabled'}>
            ${node.id === 'tairou' ? '大老本部（あなた直轄）' : (!off ? '👤 空席へ後任を任命（3案推薦）' : `🔒 現職交代は定期大評定(${nextAgendaYear}年)で`)}
          </button>
        </div>
        ${rerouteHtml}
        <div class="btn-row" style="margin-top:0">
          <button id="btnExpandStaff" class="btn-action gold" ${(node.staffLv || 0) >= 3 ? 'disabled' : ''}>
            ${(node.staffLv || 0) >= 3 ? '下役最大' : `➕ 下役増員 (${staffCost}両)`}
          </button>
          <button id="btnOvertime" class="btn-action" ${node.queue <= 0 ? 'disabled' : ''}>🌙 徹夜 (35両)</button>
          <button id="btnShredQueue" class="btn-mini" style="background:#7f1d1d;border-color:#ef4444" ${node.queue <= 0 ? 'disabled' : ''}>🔥 握り潰し</button>
        </div>
      </div>
    `;
    if (!setHtmlIfChanged(wrap, inspHtml)) return;

    const btnEnma = $('btnInspEnma');
    if (btnEnma && off) btnEnma.addEventListener('click', () => openEnmaModal(off.id));

    const btnRec = $('btnOpenRecommend');
    if (btnRec && node.id !== 'tairou') {
      btnRec.addEventListener('click', () => openRecommendModal(node.id));
    }
    const btnReroute = $('btnDoReroute');
    if (btnReroute) {
      btnReroute.addEventListener('click', () => {
        const targetId = $('selRerouteParent').value;
        const res = GameSim.rerouteNode(node.id, targetId);
        showToast(res.msg);
        refreshAllUI();
      });
    }

    $('btnExpandStaff').addEventListener('click', () => {
      const res = GameSim.expandNodeStaff(node.id);
      showToast(res.msg); refreshAllUI();
    });
    $('btnOvertime').addEventListener('click', () => {
      const res = GameSim.emergencyOvertime(node.id);
      showToast(res.msg); refreshAllUI();
    });
    $('btnShredQueue').addEventListener('click', () => {
      const res = GameSim.shredNodeQueue(node.id);
      showToast(res.msg); refreshAllUI();
    });
  }

  // === 中央ペイン②：勢力・外交・御庭番 ===
  function renderWorld() {
    const s = GameSim.getState();
    const wrap = $('worldContent');
    const os = GameData.OPEN_STATES[s.openState];
    const missing = GameSim.checkTreatyRevisionRequirements();
    const army = GameSim.getArmyStatus();
    const nextTier = GameData.ARMY_TIERS[s.armyTier + 1];

    const worldHtml = `
      <div>
        <div class="section-title">🌐 外交体制 ＆ 幕府軍備</div>
        <div class="world-cards">
          <div class="card">
            <div class="card-title"><span>現在の外交体制</span><span class="badge badge-info">${os.label}</span></div>
            <div class="card-desc">${os.desc}</div>
            ${s.openState === 'sakoku' ? `
              <div class="btn-row">
                <button id="btnUragaOpen" class="btn-action gold">⚓ 浦賀限定開放(蘭)</button>
                <button id="btnDeclareOpen" class="btn-action">📜 自主開国宣言</button>
              </div>
            ` : (s.openState === 'uraga_nl' ? `
              <button id="btnDeclareOpen" class="btn-action">📜 全面開国を宣言（洋学・英式/仏式解禁）</button>
            ` : (s.openState === 'unequal' ? `
              <div class="card-desc" style="color:#fde68a">
                条約改正の残条件：${missing.length ? missing.join(' / ') : '✅ 全達成！左タブから発令可能！'}
              </div>
            ` : `<div class="badge badge-ok">👑 対等外交・完全独立達成済み！</div>`))}
          </div>
          <div class="card">
            <div class="card-title"><span>⚔ 幕府軍備：${army.nominalLabel}</span><span class="badge badge-warn">実戦力 ${army.effectivePower}</span></div>
            <div class="card-desc">
              装備：<strong>${army.tierDef.name}</strong><br/>
              即応率：${army.orgRate}% ｜ 指揮：${army.commander}${s.shinsengumiLevel > 0 ? `<br/><span style="color:#38bdf8">⚔ 新選組（Lv${s.shinsengumiLevel}）編成済</span>` : ''}
            </div>
            <div class="btn-row">
              ${nextTier ? `<button id="btnUpgradeArmy" class="btn-action gold">⬆ ${nextTier.name} (${nextTier.cost}両)</button>` : '<button class="btn-action" disabled>最上位近代軍備</button>'}
              ${(() => {
                const cdReinf = s.cooldowns.reinforce_army || 0;
                return `<button id="btnReinforceArmy" class="btn-action" ${cdReinf > 0 ? 'disabled' : ''}>${cdReinf > 0 ? `増強準備(${cdReinf}m)` : '⚔ 緊急軍備増強(160両)'}</button>`;
              })()}
            </div>
          </div>
          <div class="card">
            <div class="card-title"><span>⛩ 京都朝廷（律令制OS本丸）</span><span class="badge ${s.court.lower >= 55 ? 'badge-bad' : 'badge-info'}">公武合体 ${Math.round(s.court.upper)}%</span></div>
            <div class="card-desc">
              過激地下家（尊王攘夷派）：<strong>${Math.round(s.court.lower)}%</strong><br/>
              幕府内の尊王感染度：<strong>${Math.round(s.sonnoSpread)}%</strong>
            </div>
          </div>
          ${(s.openState === 'unequal' || s.openState === 'equal') ? (() => {
            const wi = s.westernInfluence || { uk: 50, fr: 50 };
            return `
              <div class="card" style="border-color:#059669;background:#0e1f26">
                <div class="card-title">
                  <span>🌐 洋学流入バランス（貿易居留地）</span>
                  <span class="badge badge-info">英${wi.uk}% : 仏${wi.fr}%</span>
                </div>
                <div style="display:flex;height:9px;border-radius:5px;overflow:hidden;margin:6px 0;background:#1e293b">
                  <div style="width:${wi.uk}%;background:#10b981" title="🇬🇧 洋学・英式（自由貿易・議会）"></div>
                  <div style="width:${wi.fr}%;background:#6366f1" title="🇫🇷 洋学・仏式（中央集権・官営）"></div>
                </div>
                <div class="card-desc" style="margin:0;font-size:10.5px">
                  <span style="color:#34d399">🇬🇧 英式 ${wi.uk}%</span>（貿易居留地・英国工作・商業改革）<br/>
                  <span style="color:#a5b4fc">🇫🇷 仏式 ${wi.fr}%</span>（仏借款・講武所・中央集権改革）
                </div>
              </div>
            `;
          })() : ''}
        </div>
      </div>

      <div>
        <div class="section-title">🚢 列強6ヶ国（対日認識 ＆ 外圧）</div>
        <div class="world-cards">
          ${s.powers.map(p => {
            const perc = GameData.PERCEPTION_LEVELS[p.perceptionIdx] || GameData.PERCEPTION_LEVELS[0];
            const cdNeg = s.cooldowns[`dip_${p.id}_negotiate`] || 0;
            const cdSpec = s.cooldowns[`dip_${p.id}_special`] || 0;
            const waitingEv = (s.activeEnvoys || []).find(e => e.kind === 'dip' && e.targetId === p.id && (e.actionType === 'nl_bond' || e.actionType === 'qing_intel') && (e.phase === 'waiting' || e.phase === 'routing'));
            let specLabel = '🔫 兵器(110両)';
            if (p.id === 'nl') {
              if (waitingEv && waitingEv.actionType === 'nl_bond') specLabel = waitingEv.phase === 'routing' ? '📜 蘭国債稟議中…' : `⏳ 蘭国債交渉中(あと${waitingEv.monthsLeft}m)`;
              else if (s.dutchDebtKnown && !s.dutchBondBought) specLabel = `💴 蘭国債引受(180両${s.builtBypasses.uraga ? '・浦賀半減!' : ''})`;
              else specLabel = `📚 蘭書買付(${(s.openState === 'uraga_nl' || s.builtBypasses.uraga) ? 55 : 80}両)`;
            }
            else if (p.id === 'us') specLabel = '🔫 型落ち即買(100両)';
            else if (p.id === 'fr') specLabel = '💰 仏借款+90両(英圧↑)';
            else if (p.id === 'uk') specLabel = '🎩 議会工作(90両)';
            else if (p.id === 'ru') specLabel = '🧭 北方交渉(80両)';
            else if (p.id === 'qing') {
              if (waitingEv && waitingEv.actionType === 'qing_intel') specLabel = waitingEv.phase === 'routing' ? '📜 風説稟議中…' : `⏳ 風説調査中(あと${waitingEv.monthsLeft}m)`;
              else specLabel = (s.year >= 1844 && !s.dutchDebtKnown) ? '🐉 唐船情報収集(50両)' : '🐉 唐船通商(50両)';
            }
            const isBondHighlight = (p.id === 'nl' && s.dutchDebtKnown && !s.dutchBondBought && !waitingEv);
            const isDipLocked = (s.openState === 'sakoku' || s.openState === 'uraga_nl') && p.id !== 'nl' && p.id !== 'qing';
            return `
              <div class="card" style="${isBondHighlight ? 'border-color:#34d399;background:#0f2922' : ''}">
                <div class="card-title">
                  <span>${p.flag} ${p.name}</span>
                  <span class="badge" style="background:${perc.color};color:#fff">${perc.label}</span>
                </div>
                <div class="card-meta" style="margin-top:4px">
                  <span>条約: ${p.treatyStatus}</span>
                  <span>圧力: <strong>${Math.round(p.pressure)}%</strong></span>
                </div>
                <div class="meter"><div class="meter-fill" style="width:${Math.min(100, p.pressure)}%;background:${p.pressure > 70 ? '#ef4444' : '#f59e0b'}"></div></div>
                <div class="card-desc">${p.treatyStyle}<br/><span style="color:#94a3b8">${p.perceivedBias}</span></div>
                <div class="btn-row">
                  ${isDipLocked
                    ? `<button class="btn-action" disabled>🔒 全面開国後に外交解禁（鎖国中は清・蘭のみ）</button>`
                    : `
                      <button class="btn-action" data-dip="${p.id}" data-type="negotiate" ${cdNeg > 0 ? 'disabled' : ''}>${cdNeg > 0 ? `折衝(${cdNeg}m)` : '🤝 折衝(70両)'}</button>
                      <button class="btn-action ${isBondHighlight ? '' : 'gold'}" style="${isBondHighlight ? 'background:#059669' : ''}" data-dip="${p.id}" data-type="special" ${(cdSpec > 0 || waitingEv) ? 'disabled' : ''}>${waitingEv ? specLabel : (cdSpec > 0 ? `準備(${cdSpec}m)` : specLabel)}</button>
                    `
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="section-title">
          🏯 国内諸藩 ＆ 御庭番潜入網（実質制御率：${s.controlRate}%）
          ${s.hakoneEkidenActive ? '<span class="badge badge-warn" style="margin-left:8px">🏃 箱根駅伝開催中（順位＝実軍事力）</span>' : ''}
        </div>
        <div class="world-cards">
          ${(() => {
            const ekidenOrder = s.hakoneEkidenActive
              ? [...s.domains].filter(x => x.id !== 'others').sort((a, b) => b.hiddenArmy - a.hiddenArmy).map(x => x.id)
              : [];
            return s.domains.map(d => {
              const cdLob = s.cooldowns[`lobby_${d.id}`] || 0;
              const cdStrike = s.cooldowns[`strike_${d.id}`] || 0;
              const isFriendlyOpen = d.group === 'fudai' || d.group === 'gosanke' || d.loyalty >= 55;
              const ekidenRank = ekidenOrder.indexOf(d.id) + 1;
              let intelHtml = '表向きは平穏を装っている（御庭番潜入で裏取り可能）';
              if (d.exposed && !isFriendlyOpen) {
                intelHtml = `<span style="color:#f87171">🚨 密輸兵力 ${d.hiddenArmy} / 隠し資金 ${d.hiddenCash}両 の証拠を看破！</span>`;
              } else if (isFriendlyOpen) {
                intelHtml = `<span style="color:#34d399">⚔ 藩軍備 ${d.hiddenArmy} / 藩資金 ${d.hiddenCash}両（幕府へ報告済）</span>`;
              }
              const strikeBtnHtml = (d.exposed && d.lieLevel >= 25)
                ? `<button class="btn-mini" style="background:#991b1b" data-strike="${d.id}" ${cdStrike > 0 ? 'disabled' : ''}>${cdStrike > 0 ? `摘発(${cdStrike}m)` : '⚡ 摘発'}</button>`
                : '';
              return `
                <div class="card">
                  <div class="card-title">
                    <span>${d.name}</span>
                    <span class="badge ${d.loyalty >= 60 ? 'badge-ok' : (d.loyalty < 35 ? 'badge-bad' : 'badge-warn')}">親幕 ${Math.round(d.loyalty)}%${(typeof d.maxLoyalty === 'number' && d.maxLoyalty < 100) ? ` (上限${d.maxLoyalty}%)` : ''}</span>
                  </div>
                  <div class="card-meta" style="margin-top:4px">
                    <span>石高: ${d.koku}万石</span>
                    <span>${ekidenRank > 0 ? `<strong style="color:#fbbf24">🏃 箱根駅伝 ${ekidenRank}位</strong> ｜ ` : ''}潜入度: ${Math.round(d.spyLevel)}% ${d.spyActive ? '👁' : ''}</span>
                  </div>
                  <div class="card-desc">${intelHtml}</div>
                  <div class="btn-row">
                    <button class="btn-action" data-lobby="${d.id}" ${cdLob > 0 ? 'disabled' : ''}>${cdLob > 0 ? `工作(${cdLob}m)` : '🍶 工作(60両)'}</button>
                    ${(() => {
                      const cdLoan = s.cooldowns[`loan_${d.id}`] || 0;
                      return `<button class="btn-action gold" data-loan="${d.id}" ${cdLoan > 0 ? 'disabled' : ''}>${cdLoan > 0 ? `貸付(${cdLoan}m)` : '💰 軍資貸付(150両)'}</button>`;
                    })()}
                    <button class="btn-mini" data-spy="${d.id}">${d.spyActive ? '潜入解除' : '👁 潜入'}</button>
                    ${strikeBtnHtml}
                  </div>
                </div>
              `;
            }).join('');
          })()}
        </div>
      </div>
    `;
    if (!setHtmlIfChanged(wrap, worldHtml)) return;

    const btnUraga = $('btnUragaOpen');
    if (btnUraga) btnUraga.addEventListener('click', () => { const r = GameSim.openUragaForDutch(); showToast(r.msg); refreshAllUI(); });
    const btnOpen = $('btnDeclareOpen');
    if (btnOpen) btnOpen.addEventListener('click', () => { const r = GameSim.declareOpenCountry(); if (!r.ok) showToast(r.msg); refreshAllUI(); });
    const btnArmy = $('btnUpgradeArmy');
    if (btnArmy) btnArmy.addEventListener('click', () => { const r = GameSim.upgradeArmyTier(); showToast(r.msg); refreshAllUI(); });
    const btnReinf = $('btnReinforceArmy');
    if (btnReinf) btnReinf.addEventListener('click', () => { const r = GameSim.reinforceBakufuArmy(); showToast(r.msg); refreshAllUI(); });

    wrap.querySelectorAll('button[data-dip]').forEach(b => {
      b.addEventListener('click', () => {
        const r = GameSim.diplomacyAction(b.dataset.dip, b.dataset.type);
        showToast(r.msg);
        if (r.ok && r.switchedToOrg) {
          const orgBtn = document.querySelector('[data-center-tab="org"]');
          if (orgBtn) orgBtn.click();
        }
        refreshAllUI();
      });
    });
    wrap.querySelectorAll('button[data-lobby]').forEach(b => {
      b.addEventListener('click', () => {
        const r = GameSim.lobbyDomain(b.dataset.lobby);
        showToast(r.msg);
        if (r.ok && r.switchedToOrg) {
          const orgBtn = document.querySelector('[data-center-tab="org"]');
          if (orgBtn) orgBtn.click();
        }
        refreshAllUI();
      });
    });
    wrap.querySelectorAll('button[data-loan]').forEach(b => {
      b.addEventListener('click', () => {
        const r = GameSim.fundDomainLoan(b.dataset.loan);
        showToast(r.msg);
        if (r.ok && r.switchedToOrg) {
          const orgBtn = document.querySelector('[data-center-tab="org"]');
          if (orgBtn) orgBtn.click();
        }
        refreshAllUI();
      });
    });
    wrap.querySelectorAll('button[data-spy]').forEach(b => {
      b.addEventListener('click', () => { const r = GameSim.toggleSpyNetwork(b.dataset.spy); if (!r.ok) showToast(r.msg); refreshAllUI(); });
    });
    wrap.querySelectorAll('button[data-strike]').forEach(b => {
      b.addEventListener('click', () => { const r = GameSim.strikeExposedDomain(b.dataset.strike); showToast(r.msg); refreshAllUI(); });
    });
  }

  // 予算スライダーからリアルタイム支出額＆効果ラベルを計算（Cities: Skylines風 近代編成表用）
  function computeLiveBudgetRow(s, id) {
    const val = s.budget[id];
    if (id === 'ooku') {
      const cost = Math.round(val * 0.16);
      const eff = val < 40 ? '<span style="color:#f87171">⚠ 反発増</span>' : (val >= 65 ? '<span style="color:#34d399">✨ 反発減</span>' : '<span style="color:#cbd5e1">平穏</span>');
      return { val, cost, eff };
    }
    if (id === 'security') {
      const cost = Math.round(val * 0.15);
      const d = (val - 40) * 0.04;
      const eff = `<span style="color:${d >= 0 ? '#34d399' : '#f87171'}">治安 ${d >= 0 ? '+' : ''}${d.toFixed(1)}/m</span>`;
      return { val, cost, eff };
    }
    if (id === 'academy') {
      const cost = Math.round(val * 0.14);
      return { val, cost, eff: `<span style="color:#38bdf8">実験 +${(val * 0.12).toFixed(1)}/m</span>` };
    }
    if (id === 'military') {
      const cost = Math.round(val * 0.16) + (s.activeMandate === 'defense' ? 8 : 0);
      return { val, cost, eff: `<span style="color:#fbbf24">軍備維持${s.activeMandate === 'defense' ? '(海防+8)' : ''}</span>` };
    }
    const cost = Math.round(val * 0.12);
    return { val, cost, eff: `<span style="color:#c084fc">潜入 +${(val * 0.14).toFixed(1)}%/m</span>` };
  }

  // === 中央ペイン③：予算・歳入歳出（複式簿記導入で Cities: Skylines 風「近代・予算編成表」へUI進化！） ===
  function renderBudget() {
    const s = GameSim.getState();
    const wrap = $('budgetContent');
    const L = s.ledger;
    const totalIn = L.incomeRice + L.incomeCommerce + L.incomeTariff;
    const liveOutSliders = GameData.BUDGET_ITEMS.reduce((sum, b) => sum + computeLiveBudgetRow(s, b.id).cost, 0);
    const totalOut = liveOutSliders + L.expOrg;
    const net = totalIn - totalOut;
    const showDetail = s.uiEconomyUnlocked || s.fudgeExposed;

    const diagItems = [];
    if (L.goldDrain > 0) diagItems.push(`<span style="color:#f87171">🚨 開国・金銀比価(1:5)による小判流出中（-${L.goldDrain}両/月・インフレ加速）！ 『貨幣改鋳』を急げ！</span>`);
    if (s.ricePrice > 1.32) diagItems.push(`<span style="color:#fbbf24">⚠ 米価高騰（${s.ricePrice.toFixed(2)}両）：江戸町民の不満・打ちこわしリスク上昇中（備蓄米放出を検討）</span>`);
    else if (s.ricePrice < 0.82) diagItems.push(`<span style="color:#fbbf24">⚠ 米価暴落（${s.ricePrice.toFixed(2)}両）：旗本・御家人の収入激減で保守反発上昇中！（買米令を検討）</span>`);
    else diagItems.push(`<span style="color:#34d399">✅ 米価は適正帯（0.82〜1.32両）で安定しています。</span>`);
    if (s.budget.ooku < 40) diagItems.push(`<span style="color:#f87171">⚠ 大奥費削減（${s.budget.ooku}%）：大奥の恨みで毎月保守反発が上昇中！</span>`);

    if (s.uiEconomyUnlocked) {
      // ★UI進化：Cities: Skylines / シムシティ風「近代・歳入歳出 予算編成ダッシュボード」
      const monthsToBankrupt = net < 0 ? Math.max(1, Math.floor((s.treasury + 350) / Math.abs(net))) : null;
      const fixedOrgBase = Math.max(0, L.expOrg - (L.goldDrain || 0) - (L.treatyLoss || 0));
      const budgetHtml = `
        <div class="card" style="border-color:#0284c7;background:#0c192c">
          <div class="card-title">
            <span style="color:#7dd3fc">🏛 近代・幕府予算編成表（複式簿記UI稼働中）</span>
            <span class="badge ${L.goldDrain > 0 ? 'badge-bad' : 'badge-ok'}">インフレ指数 ${Math.round(s.inflation)} ｜ ${L.goldDrain > 0 ? '小判流出中' : '通貨安定'}</span>
          </div>
          <div class="modern-budget-summary" style="margin-top:8px">
            <div class="mb-kpi">
              <span class="mb-kpi-lbl">月次歳入（計）</span>
              <span class="mb-kpi-val" style="color:#34d399">+${totalIn}両</span>
            </div>
            <div class="mb-kpi">
              <span class="mb-kpi-lbl">月次歳出（編成即時計算）</span>
              <span class="mb-kpi-val" style="color:#f87171">-${totalOut}両</span>
            </div>
            <div class="mb-kpi" style="border-color:${net >= 0 ? '#10b981' : '#ef4444'}">
              <span class="mb-kpi-lbl">月次純収支 ${monthsToBankrupt ? `（破綻まで約${monthsToBankrupt}m）` : '（黒字運用）'}</span>
              <span class="mb-kpi-val" style="color:${net >= 0 ? '#34d399' : '#f87171'}">${net >= 0 ? '+' : ''}${net}両/月</span>
            </div>
          </div>
          <div style="font-size:11.5px;line-height:1.55;margin-bottom:10px;padding:6px 8px;background:#0f172a;border-radius:5px;border:1px solid #1e293b">
            ${diagItems.join('<br/>')}
          </div>
          <div class="modern-budget-grid">
            <div>
              <table class="budget-table">
                <thead><tr><th>歳入・固定費項目</th><th class="num">月額</th></tr></thead>
                <tbody>
                  <tr><td>🌾 年貢米収入</td><td class="num" style="color:#34d399">+${L.incomeRice}両</td></tr>
                  <tr><td>🏪 商業・冥加金${s.dutchBondBought ? '(蘭利子含)' : ''}</td><td class="num" style="color:#34d399">+${L.incomeCommerce}両</td></tr>
                  <tr><td>⚓ 関税収入</td><td class="num" style="color:#34d399">+${L.incomeTariff}両</td></tr>
                  <tr><td>🏛 組織・バイパス維持費</td><td class="num" style="color:#f87171">-${fixedOrgBase}両</td></tr>
                  ${L.treatyLoss > 0 ? `<tr><td>📜 不平等条約損失</td><td class="num" style="color:#f87171">-${L.treatyLoss}両</td></tr>` : ''}
                  ${L.goldDrain > 0 ? `<tr><td>💸 金銀比価・小判流出</td><td class="num" style="color:#ef4444">-${L.goldDrain}両</td></tr>` : ''}
                </tbody>
              </table>
            </div>
            <div>
              ${renderBudgetSlidersHtml(s)}
            </div>
          </div>
        </div>
      `;
      if (!setHtmlIfChanged(wrap, budgetHtml)) return;
      bindBudgetSliders(wrap);
      return;
    }

    const budgetHtml = `
      <div class="card">
        <div class="card-title">
          <span>📊 幕府経済・物価診断（インフレ指数：${Math.round(s.inflation)}）</span>
          <span class="badge ${L.goldDrain > 0 ? 'badge-bad' : 'badge-ok'}">${L.goldDrain > 0 ? '小判流出中' : '通貨安定'}</span>
        </div>
        <div class="card-desc" style="line-height:1.6">
          ${showDetail ? diagItems.join('<br/>') : '🔒 勘定奉行：「米価・金銀とも概ね平穏にございます（複式簿記の導入で正確な経済診断が開示されます）」'}
        </div>
      </div>
      <div class="card">
        <div class="card-title">
          <span>💰 月次歳入歳出（${showDetail ? '粉飾発覚・実測値' : '勘定奉行の概算報告'}）</span>
          <span class="badge ${net >= 0 ? 'badge-ok' : 'badge-bad'}">月次収支 ${net >= 0 ? '+' : ''}${net}両</span>
        </div>
        ${showDetail ? `
          <div class="card-desc" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">
            <div>
              <strong style="color:#34d399">【歳入計：+${totalIn}両/月】</strong><br/>
              ・年貢米収入：+${L.incomeRice}両<br/>
              ・商業・冥加金${s.dutchBondBought ? '(蘭利子含)' : ''}：+${L.incomeCommerce}両<br/>
              ・関税収入：+${L.incomeTariff}両
            </div>
            <div>
              <strong style="color:#f87171">【歳出計：-${totalOut}両/月】</strong><br/>
              ・大奥費：-${L.expOoku}両 ｜ 治安費：-${L.expSecurity}両<br/>
              ・開成所：-${L.expAcademy}両 ｜ 軍事費：-${L.expMilitary}両<br/>
              ・御庭番：-${L.expOniwaban}両 ｜ 組織・流出：-${L.expOrg}両
            </div>
          </div>
        ` : `
          <div class="card-desc" style="color:#fbbf24">
            🔒 複式簿記が未導入のため、どんぶり勘定スライダーのみ表示されます。<br/>
            改革方針<strong>『複式簿記・統計局』</strong>を実装すると<strong>近代・予算編成表UI</strong>へ進化し、リアルタイム歳入歳出が開示されます！
          </div>
        `}
      </div>
      <div>
        <div class="section-title">⚖ 江戸・どんぶり勘定スライダー（即時反映）</div>
        ${renderBudgetSlidersHtml(s)}
      </div>
    `;
    if (!setHtmlIfChanged(wrap, budgetHtml)) return;
    bindBudgetSliders(wrap);
  }

  function renderBudgetSlidersHtml(s) {
    if (s.uiEconomyUnlocked) {
      // 複式簿記導入後：表形式の近代予算編成テーブル（大評定の予算タブでも共通進化！）
      return `
        <table class="budget-table">
          <thead>
            <tr>
              <th>歳出項目</th>
              <th>配分</th>
              <th class="num">%</th>
              <th class="num">支出/月</th>
              <th>効果</th>
            </tr>
          </thead>
          <tbody>
            ${GameData.BUDGET_ITEMS.map(b => {
              const r = computeLiveBudgetRow(s, b.id);
              return `
                <tr title="${b.desc}">
                  <td style="font-weight:700;white-space:nowrap">${b.name}</td>
                  <td class="slider-cell"><input type="range" class="budget-slider" data-budget="${b.id}" min="${b.min}" max="${b.max}" value="${r.val}" /></td>
                  <td class="num" style="color:#fbbf24">${r.val}%</td>
                  <td class="num" style="color:#f87171">-${r.cost}両</td>
                  <td style="font-size:10.5px;white-space:nowrap">${r.eff}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }
    return GameData.BUDGET_ITEMS.map(b => `
      <div class="budget-row">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:12px">
          <span>${b.name}</span>
          <span style="color:#fbbf24">${s.budget[b.id]}%</span>
        </div>
        <div style="font-size:11px;color:#94a3b8">${b.desc}</div>
        <input type="range" class="budget-slider" data-budget="${b.id}" min="${b.min}" max="${b.max}" value="${s.budget[b.id]}" />
      </div>
    `).join('');
  }

  function bindBudgetSliders(container) {
    container.querySelectorAll('input[data-budget]').forEach(inp => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.budget;
        GameSim.setBudget(key, inp.value);
        const s = GameSim.getState();
        // 旧カード形式(.budget-row)と複式簿記テーブル形式(tr)の双方で安全にリアルタイム更新！
        const tr = inp.closest('tr');
        if (tr) {
          const r = computeLiveBudgetRow(s, key);
          const cells = tr.querySelectorAll('td');
          if (cells[2]) cells[2].textContent = `${r.val}%`;
          if (cells[3]) cells[3].textContent = `-${r.cost}両`;
          if (cells[4]) cells[4].innerHTML = r.eff;
        } else {
          const sp = inp.closest('.budget-row')?.querySelector('span[style*="color:#fbbf24"]');
          if (sp) sp.textContent = `${inp.value}%`;
        }
      });
      inp.addEventListener('change', () => {
        if (activeCenterTab === 'budget') renderBudget();
        if (GameSim.getState().councilActive && activeCouncilTab === 'budget') renderCouncilBody();
      });
    });
  }

  // === 右ペイン①：城内掛け合い（SVGポートレート＆閻魔帳タグ反映！ 差分更新でスクロール保持） ===
  function renderChatter() {
    const s = GameSim.getState();
    const wrap = $('chatterList');
    if (s.chatterLog.length === 0) {
      setHtmlIfChanged(wrap, '<div style="color:#64748b;font-size:11.5px;padding:8px">月が進むと、城内の老中・奉行たちの生々しい掛け合いが流れます...</div>');
      return;
    }
    const html = s.chatterLog.slice(0, 22).map(c => {
      const offA = s.officials.find(o => o.id === c.aId);
      const offB = s.officials.find(o => o.id === c.bId);
      return `
        <div class="chatter-card">
          <div class="chatter-meta">
            <span>${c.year}年${c.month}月</span>
            <span class="chatter-tag">${c.tag}</span>
          </div>
          <div class="chatter-bubble">
            <div class="chatter-row">
              ${GamePortraits.getSvg(offA, 28)}
              <div style="flex:1;min-width:0">
                <span class="chatter-speaker" ${c.aId ? `data-enma-id="${c.aId}"` : 'style="cursor:default;text-decoration:none"'}>${c.aName}（${c.aPost}）</span>${renderEnmaPills(offA, 1)}
                <div>${c.lineA}</div>
              </div>
            </div>
          </div>
          <div class="chatter-bubble reply">
            <div class="chatter-row">
              ${GamePortraits.getSvg(offB, 28)}
              <div style="flex:1;min-width:0">
                <span class="chatter-speaker" ${c.bId ? `data-enma-id="${c.bId}"` : 'style="cursor:default;text-decoration:none"'}>${c.bName}（${c.bPost}）</span>${renderEnmaPills(offB, 1)}
                <div>${c.lineB}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
    if (!setHtmlIfChanged(wrap, html)) return;

    wrap.querySelectorAll('[data-enma-id]').forEach(el => {
      el.addEventListener('click', () => {
        if (!el.dataset.enmaId || el.dataset.enmaId === 'null') return;
        openEnmaModal(el.dataset.enmaId);
      });
    });
  }

  // === 右ペイン②：帳票ログ（文書稟議制で重要のみフィルタ解放！ 差分更新でスクロール保持） ===
  function renderInbox() {
    const s = GameSim.getState();
    const bar = $('inboxFilterBar');
    if (s.uiFormatUnlocked) {
      const barHtml = `
        <span style="color:#34d399;font-weight:700">✅ 稟議フィルタ稼働</span>
        <div style="display:flex;gap:4px">
          <button class="btn-mini" id="btnFilterAll" style="${!inboxUrgentOnly ? 'background:#0284c7;color:#fff' : ''}">すべて</button>
          <button class="btn-mini" id="btnFilterUrgent" style="${inboxUrgentOnly ? 'background:#dc2626;color:#fff' : ''}">⚠ 重要のみ</button>
        </div>
      `;
      if (setHtmlIfChanged(bar, barHtml)) {
        $('btnFilterAll').addEventListener('click', () => { inboxUrgentOnly = false; renderInbox(); });
        $('btnFilterUrgent').addEventListener('click', () => { inboxUrgentOnly = true; renderInbox(); });
      }
    } else {
      setHtmlIfChanged(bar, `<span style="color:#94a3b8">🔒 『文書稟議制』導入で重要度フィルタ＆要点抽出が解放</span>`);
    }

    const list = inboxUrgentOnly && s.uiFormatUnlocked
      ? s.inbox.filter(m => m.urgent || m.priority === 'urgent')
      : s.inbox;

    const wrap = $('inboxList');
    const listHtml = list.slice(0, 28).map(m => `
      <div class="inbox-item ${m.urgent ? 'urgent' : (m.category === 'blanco' ? 'blanco' : '')}" data-report="${m.reportId || ''}">
        <div class="inbox-date">${m.year}年${m.month}月 ${m.urgent ? '<span class="badge badge-bad">重要</span>' : ''}</div>
        <div class="inbox-title">${m.title}</div>
        <div class="inbox-summary">${m.summary}</div>
        ${m.reportId ? '<span class="inbox-highlight">🔍 クリックで木のブランコ詳細を再確認</span>' : ''}
      </div>
    `).join('');
    if (!setHtmlIfChanged(wrap, listHtml)) return;

    wrap.querySelectorAll('[data-report]').forEach(el => {
      const rid = Number(el.dataset.report);
      if (!rid) return;
      el.addEventListener('click', () => {
        const rep = s.policyReports.find(r => r.id === rid);
        if (rep) openBlancoModal(rep, false);
      });
    });
  }

  // === モーダル①：木のブランコ自動ポップアップ（施行 vs 怒りの握り潰し ＋ ワンクリック閻魔帳） ===
  function openBlancoModal(dec, isPending) {
    const s = GameSim.getState();
    const gradeLabel = dec.grade === 'success' ? '✅ 意図通り' : (dec.grade === 'half' ? '⚠ 19C曲解（半分ズレ）' : '💥 木のブランコ大曲解！');
    $('blancoTitle').textContent = `${isPending ? '【決裁待ち】' : '【記録】'}${dec.policyName} → ${gradeLabel}`;
    $('btnCloseBlanco').classList.toggle('hidden', isPending);

    const quickTags = GameData.ENMA_TAGS.slice(0, 5);
    const stepsHtml = dec.steps.map((st, idx) => {
      const off = st.officialId ? s.officials.find(o => o.id === st.officialId) : null;
      const quickHtml = off ? `
        <div class="quick-enma-row">
          <span style="font-size:10px;color:#94a3b8">📓 即タグ付け:</span>
          ${quickTags.map(t => {
            const active = off.enma && off.enma.tags.includes(t.label);
            return `<button class="quick-tag-chip ${active ? 'active' : ''}" style="${active ? `background:${t.color}` : ''}" data-q-off="${off.id}" data-q-tag="${t.label}">${t.label}</button>`;
          }).join('')}
        </div>
      ` : '';

      return `
        ${idx > 0 ? '<div class="blanco-arrow">⬇</div>' : ''}
        <div class="blanco-step ${st.delta >= 12 ? 'distorted' : ''}">
          <div style="display:flex;gap:8px;align-items:center">
            ${off ? GamePortraits.getSvg(off, 34) : ''}
            <div style="flex:1">
              <div style="font-weight:700;font-size:12px">
                ${st.stage}：${st.actor}
                ${st.fixLabel ? `<span class="badge badge-ok">${st.fixLabel}</span>` : ''}
                ${st.delta > 0 ? `<span class="badge ${st.delta >= 12 ? 'badge-bad' : 'badge-warn'}">歪み +${st.delta}</span>` : ''}
              </div>
              <div style="font-size:12px;color:#e2e8f0;margin-top:3px;line-height:1.5">${st.text}</div>
              ${st.phrase ? `<div style="margin-top:4px;font-size:10.5px;color:#fbbf24">↳ 伝言ワード変換：<strong>『${st.phrase}』</strong></div>` : ''}
            </div>
          </div>
          ${quickHtml}
        </div>
      `;
    }).join('');

    const bannerCls = dec.grade === 'success' ? 'ok' : (dec.grade === 'half' ? 'warn' : 'fail');
    const resultTag = dec.grade === 'success' ? '完成' : '爆誕';
    $('blancoBody').innerHTML = `
      <div class="blanco-banner ${bannerCls}">
        <span class="ba-tag" style="background:#334155;color:#cbd5e1">元案</span>${dec.policyName}
        <span class="ba-arrow">➔</span>
        <span class="ba-tag" style="background:${dec.grade === 'success' ? '#059669' : (dec.grade === 'half' ? '#d97706' : '#dc2626')};color:#fff">${resultTag}</span>『${dec.resultTitle}』
      </div>
      <div class="card" style="margin-bottom:10px;border-color:${dec.grade === 'success' ? '#10b981' : (dec.grade === 'half' ? '#f59e0b' : '#ef4444')}">
        <div class="card-title">
          <span>決裁評価：${gradeLabel}</span>
          <span class="badge ${dec.grade === 'success' ? 'badge-ok' : (dec.grade === 'half' ? 'badge-warn' : 'badge-bad')}">累積歪み ${dec.distortion}</span>
        </div>
        ${dec.effectDesc ? `<div class="card-desc" style="color:#fde68a">${dec.effectDesc}</div>` : '<div class="card-desc">このまま施行するか、関係派閥のメンツを潰して握り潰すか決断してください！</div>'}
      </div>
      <div class="blanco-flow">${stepsHtml}</div>
    `;

    $('blancoBody').querySelectorAll('[data-q-off]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevScroll = $('blancoBody').scrollTop;
        toggleEnmaTag(btn.dataset.qOff, btn.dataset.qTag);
        openBlancoModal(dec, isPending);
        $('blancoBody').scrollTop = prevScroll;
      });
    });

    const actionsEl = $('blancoActions');
    if (isPending) {
      const shredLabel = dec.isTutorial
        ? '🔥 怒りの握り潰し（反発+12・白紙化）'
        : (dec.isTenpoSpecial ? '🔥 怒りの握り潰し（反発+14・庶民+6）' : '🔥 怒りの握り潰し（反発+16・白紙化）');
      actionsEl.classList.remove('hidden');
      actionsEl.innerHTML = `
        <button id="btnBlancoShred" class="btn-danger">${shredLabel}</button>
        <button id="btnBlancoEnact" class="btn-success">✅ このまま施行する</button>
      `;
      $('btnBlancoEnact').addEventListener('click', () => {
        GameSim.decidePolicy('enact');
        $('blancoModal').classList.add('hidden');
        refreshAllUI();
      });
      $('btnBlancoShred').addEventListener('click', () => {
        GameSim.decidePolicy('shred');
        $('blancoModal').classList.add('hidden');
        refreshAllUI();
      });
    } else {
      actionsEl.classList.add('hidden');
      actionsEl.innerHTML = '';
    }

    $('blancoModal').classList.remove('hidden');
  }

  // === モーダル②：3派閥からの3案推薦人事 ===
  function openRecommendModal(nodeId) {
    const rec = GameSim.openRecommendations(nodeId);
    if (!rec) return;
    const s = GameSim.getState();
    const node = GameSim.getNode(nodeId);
    const prev = GameSim.getOfficialAt(nodeId);
    const isEmergency = !s.councilActive && !!prev;

    const transferCandidates = s.officials.filter(o =>
      o.alive && !o.retired && o.assigned && o.assigned !== nodeId && o.assigned !== 'tairou' &&
      (s.councilActive || (o.assigned !== 'gosanke_council' && o.assigned !== 'daimyo_diet'))
    );
    const transferHtml = transferCandidates.length ? `
      <div style="margin-top:12px;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:6px">
        <div style="font-size:12px;font-weight:700;color:#7dd3fc;margin-bottom:6px">🔀 現職官僚から横滑り異動${prev ? '（両部署の担当を入れ替え）' : `（移動元は空席${s.councilActive ? '' : '・通常時異動につき反発+2'}）`}</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <select id="selTransferOfficial" style="flex:1;min-width:220px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:12px">
            ${transferCandidates.map(o => {
              const fromN = GameSim.getNode(o.assigned);
              const fit = !node.requiredOrigins || node.requiredOrigins.includes(o.origin);
              const sch = GameData.SCHOOLS[o.school];
              return `<option value="${o.id}">${o.name}（現：${fromN ? fromN.short : '配属済'} / ${sch ? sch.label : o.school}）${fit ? ' ✅家格適格' : ' ⚠家格不適合(反発+4)'}</option>`;
            }).join('')}
          </select>
          <button id="btnDoTransferOfficial" class="btn-secondary" style="border-color:#38bdf8;color:#bae6fd;padding:6px 12px;font-size:12px">${prev ? '🔀 入れ替え異動' : '🔀 ここへ異動'}</button>
        </div>
      </div>
    ` : '';

    $('recommendTitle').textContent = `👤 ${node.name} — 3派閥からの推薦人事`;
    $('recommendBody').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#cbd5e1;margin-bottom:8px">
        <span>${prev ? `現任：<strong>${prev.name}</strong>（定期大評定につき無料交代）` : '<strong style="color:#fca5a5">現在空席（無料配属可能）</strong>'}</span>
        <button id="btnRerollRec" class="btn-secondary" style="padding:4px 10px;font-size:11.5px;border-color:#f59e0b;color:#fde68a" ${rec.rerolled ? 'disabled' : ''}>${rec.rerolled ? '🔄 今年の再選考済み' : '🔄 候補を再選考（反発+2・年1回）'}</button>
      </div>
      <div class="rec-grid">
        ${rec.choices.map((ch, idx) => {
          const o = ch.official;
          const orig = GameData.ORIGINS[o.origin];
          const sch = GameData.SCHOOLS[o.school];
          const pf = GameData.PRIVATE_FACTIONS[o.privateFaction];
          return `
            <div class="rec-card">
              <div class="badge badge-info" style="align-self:flex-start">${ch.sponsor}</div>
              <div class="rec-head">
                ${GamePortraits.getSvg(o, 44)}
                <div>
                  <div style="font-weight:700;font-size:13px">${o.name}（${o.age}歳）${pf.icon}</div>
                  <div style="font-size:10.5px;color:${orig.color};font-weight:700">${orig.label}</div>
                  <div style="font-size:10.5px;color:${sch.color};font-weight:700">${sch.label}</div>
                </div>
              </div>
              <div style="font-size:11px;color:#fde68a;background:#0f172a;padding:5px 7px;border-radius:4px">
                <strong>政治効果：</strong>${ch.politicalEffect}
              </div>
              <div style="font-size:11px;color:#cbd5e1;line-height:1.45">
                <strong>曲解傾向：</strong>${sch.bias}<br/>
                <strong>前任評：</strong>${o.bossNote}
              </div>
              <table class="career-table">
                <tr><th>年次</th><th>役職</th><th>査定</th></tr>
                ${(o.career || []).map(r => `<tr><td>${r.era}</td><td>${r.post}</td><td><strong>${r.grade}</strong></td></tr>`).join('')}
              </table>
              <button class="btn-action" data-rec-idx="${idx}" style="margin-top:auto">この人物を任命する</button>
            </div>
          `;
        }).join('')}
      </div>
      ${transferHtml}
    `;

    $('recommendBody').querySelectorAll('[data-rec-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameSim.selectRecommendation(nodeId, Number(btn.dataset.recIdx));
        showToast(res.msg);
        if (res.ok) {
          $('recommendModal').classList.add('hidden');
          if (GameSim.getState().councilActive) renderCouncilBody();
        }
        refreshAllUI();
      });
    });
    const btnReroll = $('btnRerollRec');
    if (btnReroll) {
      btnReroll.addEventListener('click', () => {
        const res = GameSim.rerollRecommendations(nodeId);
        showToast(res.msg);
        if (res.ok) openRecommendModal(nodeId);
        refreshAllUI();
      });
    }
    const btnTransfer = $('btnDoTransferOfficial');
    if (btnTransfer) {
      btnTransfer.addEventListener('click', () => {
        const selEl = $('selTransferOfficial');
        if (!selEl || !selEl.value) return;
        const res = GameSim.transferOfficialToNode(selEl.value, nodeId);
        showToast(res.msg);
        if (res.ok) {
          $('recommendModal').classList.add('hidden');
          if (GameSim.getState().councilActive) renderCouncilBody();
        }
        refreshAllUI();
      });
    }

    $('recommendModal').classList.remove('hidden');
  }

  // === モーダル③：閻魔帳（人物プロファイリング＆カラー付き付箋タグ） ===
  function openEnmaModal(targetOfficialId) {
    const s = GameSim.getState();
    const list = s.officials.filter(o => o.alive && !o.retired);
    enmaSelectedId = targetOfficialId || enmaSelectedId || (list[0] && list[0].id);
    renderEnmaModalBody();
    $('enmaModal').classList.remove('hidden');
  }

  function renderEnmaModalBody() {
    const s = GameSim.getState();
    const list = s.officials.filter(o => o.alive && !o.retired);
    const sel = list.find(o => o.id === enmaSelectedId) || list[0];
    if (!sel) return;
    const orig = GameData.ORIGINS[sel.origin];
    const sch = GameData.SCHOOLS[sel.school];
    const pf = GameData.PRIVATE_FACTIONS[sel.privateFaction];
    const post = sel.assigned ? (GameSim.getNode(sel.assigned)?.short || '配置済') : '待機中';

    $('enmaBody').innerHTML = `
      <div class="roster-split">
        <div class="roster-list">
          ${list.map(o => {
            const pName = o.assigned ? (GameSim.getNode(o.assigned)?.short || '') : '待機';
            return `
              <button class="roster-item ${o.id === sel.id ? 'active' : ''}" data-pick-enma="${o.id}">
                <div style="display:flex;align-items:center;gap:6px">
                  ${GamePortraits.getSvg(o, 26)}
                  <div style="min-width:0">
                    <div style="font-weight:700">${o.name}</div>
                    <div style="font-size:10px;color:#94a3b8">${pName} ${renderEnmaPills(o, 1)}</div>
                  </div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
        <div class="roster-detail">
          <div style="display:flex;gap:12px;align-items:center">
            ${GamePortraits.getSvg(sel, 56)}
            <div>
              <div style="font-size:16px;font-weight:700">${sel.name}（${sel.age}歳） ${pf.icon} ${pf.label}</div>
              <div style="font-size:12px;margin-top:2px">
                現職：<strong>${post}</strong> ｜
                <span style="color:${orig.color};font-weight:700">${orig.label}</span> ｜
                <span style="color:${sch.color};font-weight:700">${sch.label}</span>
              </div>
              <div style="font-size:11.5px;color:#cbd5e1;margin-top:3px">${sel.bio}</div>
            </div>
          </div>

          <div class="card">
            <div class="card-title">🏷 閻魔帳・付箋タグ（組織図＆掛け合いログへ即時反映！）</div>
            <div class="enma-tags">
              ${GameData.ENMA_TAGS.map(t => {
                const active = sel.enma && sel.enma.tags.includes(t.label);
                return `<button class="enma-tag-btn ${active ? 'active' : ''}" style="${active ? `background:${t.color};border-color:#f8fafc` : ''}" data-enma-tag="${t.label}">${t.label}</button>`;
              }).join('')}
            </div>
            <textarea id="enmaMemoInput" class="enma-textarea" placeholder="この人物の怪しい言動・曲解癖・粉飾疑惑などを自由にメモ...">${escapeHtml(sel.enma?.memo || '')}</textarea>
          </div>

          <div class="card">
            <div class="card-title">📜 由緒書（過去査定 ＆ 前任上官の建前評）</div>
            <div class="card-desc">
              <strong>学派バイアス：</strong>${sch.bias}<br/>
              <strong>出身バイアス：</strong>${orig.bias}<br/>
              <strong>前任上官評：</strong>${sel.bossNote}
            </div>
            <table class="career-table">
              <tr><th>年次</th><th>役職</th><th>査定</th><th>賞</th><th>罰</th></tr>
              ${(sel.career || []).map(r => `<tr><td>${r.era}</td><td>${r.post}</td><td><strong>${r.grade}</strong></td><td>${r.award || '-'}</td><td>${r.penalty || '-'}</td></tr>`).join('')}
            </table>
          </div>

          <div class="card">
            <div class="card-title">💬 この人物の直近の掛け合い発言ログ（推理の証拠）</div>
            ${(() => {
              const logs = s.chatterLog.filter(c => c.aId === sel.id || c.bId === sel.id).slice(0, 6);
              if (!logs.length) return '<div class="card-desc">まだ発言ログがありません。</div>';
              return logs.map(c => {
                const isA = c.aId === sel.id;
                return `
                  <div style="font-size:11px;border-left:3px solid ${isA ? '#38bdf8' : '#f59e0b'};padding:4px 7px;margin-top:5px;background:#0f172a;border-radius:4px">
                    <span style="color:#94a3b8">${c.year}/${c.month} [${c.tag}]</span><br/>
                    <strong>${sel.name}</strong>：「${isA ? c.lineA : c.lineB}」
                  </div>
                `;
              }).join('');
            })()}
          </div>
        </div>
      </div>
    `;

    $('enmaBody').querySelectorAll('[data-pick-enma]').forEach(btn => {
      btn.addEventListener('click', () => { enmaSelectedId = btn.dataset.pickEnma; renderEnmaModalBody(); });
    });
    $('enmaBody').querySelectorAll('[data-enma-tag]').forEach(btn => {
      btn.addEventListener('click', () => { toggleEnmaTag(sel.id, btn.dataset.enmaTag); renderEnmaModalBody(); });
    });
    const memoEl = $('enmaMemoInput');
    if (memoEl) {
      memoEl.addEventListener('input', () => { sel.enma.memo = memoEl.value; GameSim.saveIronman(); });
    }
  }

  // === モーダル④：大評定（3年ごと自動＋任意招集：毎回必ず最初の「3年まとめ・決裁起案」タブへジャンプ！） ===
  function openCouncilModal() {
    const s = GameSim.getState();
    activeCouncilTab = 'briefing';
    document.querySelectorAll('[data-council-tab]').forEach(b => b.classList.toggle('active', b.dataset.councilTab === 'briefing'));
    $('councilTitle').textContent = `🏛 大評定（${s.year}年${s.month}月）— 時間停止中`;
    renderCouncilBody();
    $('councilModal').classList.remove('hidden');
  }

  function renderCouncilBody() {
    const s = GameSim.getState();
    const body = $('councilBody');
    const closeBtn = $('btnCloseCouncil');
    if (closeBtn) {
      const selCount = (s.councilSelectedIds || []).length;
      closeBtn.textContent = (s.councilProposals && s.councilProposals.length > 0)
        ? (selCount > 0 ? `選択した ${selCount} 案を採択して執務に戻る ▶` : '起案を採択せず執務に戻る ▶')
        : '評定終了・執務に戻る ▶';
    }

    if (activeCouncilTab === 'briefing') {
      const danger = s.backlash >= 70 && s.edoSecurity < 55;
      const hasProps = s.councilProposals && s.councilProposals.length > 0;
      const selIds = s.councilSelectedIds || [];
      const toriiStillKanjo = s.councilPersonnelUnlocked && GameSim.getOfficialAt('kanjo')?.id === 'torii';

      const toriiBannerHtml = toriiStillKanjo ? `
        <div class="card" style="margin-bottom:10px;border-color:#ef4444;background:#2b1218">
          <div class="card-title">
            <span style="color:#fca5a5">🚨 【特別懸案】妖怪・鳥居耀蔵（勘定奉行）の更迭チャンス！</span>
            <span class="badge badge-bad">無料人事解禁中</span>
          </div>
          <div class="card-desc">
            帳簿粉飾と過料取り立てを繰り返す鳥居耀蔵がまだ勘定奉行に居座っています！ 定期大評定中の今なら<strong>無料＆ペナルティなし</strong>で3案推薦による交代が可能です！
          </div>
          <button id="btnCouncilReplaceTorii" class="btn-action" style="background:#dc2626">👤 今すぐ勘定奉行（鳥居耀蔵）を3案推薦で交代させる！</button>
        </div>
      ` : '';

      const propsHtml = hasProps ? `
        <div class="card" style="margin-bottom:10px;border-color:#f59e0b;background:#1e1910">
          <div class="card-title">
            <span style="color:#fde68a">📜 老中・奉行からの決裁起案（5案から最大3案を選択！）</span>
            <span class="badge badge-warn">選択中 ${selIds.length} / 3 案</span>
          </div>
          <div class="card-desc">老中・奉行らから5つの施政起案が届いています。向こう3年間で実行する案を最大3つ選んでください。</div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
            ${s.councilProposals.map(p => {
              const checked = selIds.includes(p.id);
              const off = GameSim.getOfficialAt(p.nodeId);
              const post = GameSim.getNode(p.nodeId)?.short || '幕閣';
              return `
                <button class="choice-btn" style="margin-top:0;padding:8px 10px;display:flex;align-items:center;gap:10px;${checked ? 'border-color:#34d399;background:#064e3b' : ''}" data-cprop="${p.id}">
                  ${GamePortraits.getSvg(off, 36)}
                  <div style="flex:1;min-width:0">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                      <span>${checked ? '✅ ' : '⬜ '}<strong>${p.name}</strong> <span class="badge badge-info">${p.tag}</span></span>
                      <span class="badge ${p.cost > 0 ? 'badge-warn' : 'badge-ok'}">${p.cost > 0 ? p.cost + '両' : '無料'}</span>
                    </div>
                    <div style="font-size:11px;font-weight:400;color:#cbd5e1;margin-top:2px">
                      起案：${post} ${off ? off.name : '代理'} ｜ ${p.desc}
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      ` : `
        <div class="card" style="margin-bottom:10px">
          <div class="card-title" style="color:#94a3b8">📜 老中・奉行からの決裁起案（今期採択済み）</div>
          <div class="card-desc">次回の老中5案起案ドラフトは <strong>${(s.lastAgendaYear || s.year) + 3}年</strong> の大評定で復活します。</div>
        </div>
      `;

      // 定期大評定中の「改革方針・正式起案（反発0・歪み-4優遇！）」セクション
      const readyPols = s.councilPersonnelUnlocked ? GameData.POLICIES.filter(pol => {
        const pt = s.policyTech[pol.id];
        if (pol.id === 'ezo_survey' && !s.ezoThreatDetected) return false;
        if (pol.id === 'lift_ship_ban' && s.openState === 'sakoku' && !s.dutchBondBought) return false;
        if (pol.id === 'treaty_revision' && GameSim.checkTreatyRevisionRequirements().length > 0) return false;
        return pt && pt.phase === 'ready' && s.completedPolicies[pol.id] !== 'success' && !s.activePolicyRuns.some(r => r.policyId === pol.id);
      }) : [];
      const formalPolsHtml = readyPols.length > 0 ? `
        <div class="card" style="margin-bottom:10px;border-color:#10b981;background:#0c241d">
          <div class="card-title">
            <span style="color:#6ee7b7">📜 改革方針の正式起案（大評定優遇：反発0・初期歪み-4！）</span>
          </div>
          <div class="card-desc">通常時に左ペインから出すと緊急上程（反発+4）になりますが、定期大評定中の今なら正式決議として優遇発令できます！</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">
            ${readyPols.map(pol => `
              <button class="btn-mini" style="background:#047857;border-color:#34d399;padding:5px 9px" data-formal-pol="${pol.id}" ${GameSim.canAfford(pol.cost) ? '' : 'disabled'}>
                📜 ${pol.name} (${pol.cost}両)
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      // 直近3年間のまとめ報告カード（前回大評定からの差分ハイライト！）
      const sum = s.councilSummary;
      const fmtDelta = (v, invertColor = false) => {
        if (!v) return '<span style="color:#94a3b8">(±0)</span>';
        const good = invertColor ? v < 0 : v > 0;
        const col = good ? '#34d399' : '#f87171';
        return `<span style="color:${col};font-weight:700">(${v > 0 ? '+' : ''}${v})</span>`;
      };
      const summaryHtml = sum ? `
        <div class="card" style="margin-bottom:10px;border-color:#38bdf8;background:#0f1d33">
          <div class="card-title">
            <span style="color:#7dd3fc">📊 幕政まとめ報告（${sum.fromYear}年 ➔ ${sum.toYear}年）</span>
            <span class="badge badge-info">${s.councilPersonnelUnlocked ? '定期大評定（人事刷新OK）' : '臨時評定'}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px;font-size:11.5px">
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">${sum.finLabel}：<strong>${sum.fin}両</strong> ${fmtDelta(sum.finDelta)}</div>
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">技術水準：<strong>${sum.tech}</strong> ${fmtDelta(sum.techDelta)}</div>
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">幕府実戦力：<strong>${sum.army}</strong> ${fmtDelta(sum.armyDelta)}</div>
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">実質制御率：<strong>${sum.ctrl}%</strong> ${fmtDelta(sum.ctrlDelta)}</div>
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">庶民支持：<strong>${sum.mood}</strong> ${fmtDelta(sum.moodDelta)}</div>
            <div style="background:#0f172a;padding:5px 7px;border-radius:4px">保守反発：<strong>${sum.backlash}</strong> ${fmtDelta(sum.backlashDelta, true)}</div>
          </div>
          ${sum.recentEvents && sum.recentEvents.length > 0 ? `
            <div style="margin-top:7px;padding-top:6px;border-top:1px dashed #334155;font-size:11px;color:#cbd5e1;line-height:1.5">
              <strong style="color:#fde68a">主な出来事（直近）：</strong><br/>
              ${sum.recentEvents.map(ev => `・[${ev.year}/${ev.month}] ${ev.surface}`).join('<br/>')}
            </div>
          ` : ''}
        </div>
      ` : '';

      body.innerHTML = `
        ${summaryHtml}
        ${toriiBannerHtml}
        ${formalPolsHtml}
        ${propsHtml}
        <div class="report-card ${danger ? 'spy' : 'praise'}">
          <strong>🛡 桜田門外の変（暗殺）リスク評価</strong><br/>
          現在の保守反発：<strong>${Math.round(s.backlash)}/100</strong>（85以上で危険域） ｜
          庶民支持：<strong>${Math.round(s.commonerMood)}</strong><br/>
          ${danger ? '<span style="color:#fca5a5">⚠ 極めて危険です！ 江戸市中取締り・治安予算増額・保守懐柔を急いでください！</span>' : '現時点では暗殺の差し迫った危機は抑え込まれています。'}
        </div>
        ${(s.councilNotes || []).map(n => `<div class="report-card">${n}</div>`).join('')}
        <div class="card" style="margin-bottom:10px">
          <div class="card-title" style="color:#fde68a">🎯 幕閣重点方針（老中割り振り・即時切替）</div>
          <div class="card-desc">どのラインの老中へ権限とリソースを集中させるか選択してください。</div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">
            ${GameData.MANDATES.map(m => {
              const active = s.activeMandate === m.id;
              return `
                <button class="choice-btn" style="margin-top:0;padding:7px 10px;${active ? 'border-color:#34d399;background:#064e3b' : ''}" data-mandate="${m.id}">
                  <div>${active ? '✅ ' : ''}${m.name}</div>
                  <div style="font-size:11px;font-weight:400;color:#cbd5e1;margin-top:2px">${m.desc}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
      const btnTorii = $('btnCouncilReplaceTorii');
      if (btnTorii) btnTorii.addEventListener('click', () => openRecommendModal('kanjo'));
      body.querySelectorAll('[data-formal-pol]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = GameSim.issuePolicy(btn.dataset.formalPol);
          if (!res.ok) showToast(res.msg);
          else showToast('大評定の正式起案として改革方針を発令しました！（反発0・歪み-4優遇）');
          renderCouncilBody();
          refreshAllUI();
        });
      });
      body.querySelectorAll('[data-cprop]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = GameSim.toggleCouncilProposal(btn.dataset.cprop);
          if (!res.ok && res.msg) showToast(res.msg);
          renderCouncilBody();
        });
      });
      body.querySelectorAll('[data-mandate]').forEach(btn => {
        btn.addEventListener('click', () => {
          GameSim.setMandate(btn.dataset.mandate);
          showToast('幕閣の重点方針を切り替えました！');
          renderCouncilBody();
        });
      });
    } else if (activeCouncilTab === 'personnel') {
      const editableNodes = s.nodes.filter(n => n.id !== 'tairou');
      const nextAgendaYear = s.lastAgendaYear < 0 ? s.year : s.lastAgendaYear + 3;
      body.innerHTML = `
        <div style="font-size:12px;color:${s.councilPersonnelUnlocked ? '#34d399' : '#fbbf24'};margin-bottom:8px">
          ${s.councilPersonnelUnlocked
            ? '✨ 定期大評定中！ すべてのポストの「3案推薦人事（交代・補充）」が<strong>無料</strong>で行えます！'
            : `ℹ 臨時評定中：空席ポストの補充のみ可能です（全ポストの現職交代は次回定期大評定：<strong>${nextAgendaYear}年</strong>で解禁）。`
          }
        </div>
        <div class="world-cards">
          ${editableNodes.map(n => {
            const o = GameSim.getOfficialAt(n.id);
            const sch = o ? GameData.SCHOOLS[o.school] : null;
            const canEdit = GameSim.canChangeOfficialAt(n.id);
            return `
              <div class="card" style="display:flex;flex-direction:column;gap:6px;${!o ? 'border-color:#ef4444;background:#26161b' : ''}">
                <div style="display:flex;gap:8px;align-items:center">
                  ${GamePortraits.getSvg(o, 38)}
                  <div style="flex:1;min-width:0">
                    <div style="font-weight:700;font-size:12px;color:${n.isBypass ? '#fbbf24' : '#f8fafc'}">${n.short}</div>
                    ${o
                      ? `<div style="font-size:11.5px;font-weight:700">${o.name}（${o.age}歳）</div>
                         <div style="font-size:10px;color:${sch.color}">${sch.label} ${renderEnmaPills(o, 1)}</div>`
                      : `<div style="font-size:11.5px;color:#fca5a5;font-weight:700">⚠ 空席停止中</div>`
                    }
                  </div>
                </div>
                <div class="btn-row" style="margin-top:auto">
                  <button class="btn-action" style="padding:4px 6px;font-size:11px" data-council-rec="${n.id}" ${canEdit ? '' : 'disabled'}>
                    ${!o ? '👤 空席補充（無料）' : (canEdit ? '👤 無料3案推薦' : `🔒 ${nextAgendaYear}年評定まで不可`)}
                  </button>
                  ${o ? `<button class="btn-mini" data-council-enma="${o.id}">📓</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('[data-council-rec]').forEach(btn => {
        btn.addEventListener('click', () => openRecommendModal(btn.dataset.councilRec));
      });
      body.querySelectorAll('[data-council-enma]').forEach(btn => {
        btn.addEventListener('click', () => openEnmaModal(btn.dataset.councilEnma));
      });
    } else if (activeCouncilTab === 'chatter') {
      const logs = s.chatterLog.slice(0, 24);
      body.innerHTML = `
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px">
          💬 発言者の名前をクリックすると、その場で<strong>閻魔帳モーダル</strong>を開いて付箋タグやメモを残せます。
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${logs.length ? logs.map(c => {
            const offA = s.officials.find(o => o.id === c.aId);
            const offB = s.officials.find(o => o.id === c.bId);
            return `
              <div class="chatter-card">
                <div class="chatter-meta">
                  <span>${c.year}年${c.month}月</span>
                  <span class="chatter-tag">${c.tag}</span>
                </div>
                <div class="chatter-bubble">
                  <div class="chatter-row">
                    ${GamePortraits.getSvg(offA, 28)}
                    <div style="flex:1;min-width:0">
                      <span class="chatter-speaker" ${c.aId ? `data-c-enma="${c.aId}"` : 'style="cursor:default;text-decoration:none"'}>${c.aName}（${c.aPost}）</span>${renderEnmaPills(offA, 2)}
                      <div>${c.lineA}</div>
                    </div>
                  </div>
                </div>
                <div class="chatter-bubble reply">
                  <div class="chatter-row">
                    ${GamePortraits.getSvg(offB, 28)}
                    <div style="flex:1;min-width:0">
                      <span class="chatter-speaker" ${c.bId ? `data-c-enma="${c.bId}"` : 'style="cursor:default;text-decoration:none"'}>${c.bName}（${c.bPost}）</span>${renderEnmaPills(offB, 2)}
                      <div>${c.lineB}</div>
                    </div>
                  </div>
                </div>
              </div>
            `;
          }).join('') : '<div class="card-desc">まだ掛け合いログがありません。</div>'}
        </div>
      `;
      body.querySelectorAll('[data-c-enma]').forEach(el => {
        el.addEventListener('click', () => {
          if (!el.dataset.cEnma || el.dataset.cEnma === 'null') return;
          openEnmaModal(el.dataset.cEnma);
        });
      });
    } else {
      body.innerHTML = renderBudgetSlidersHtml(s);
      bindBudgetSliders(body);
    }
  }

  // === モーダル⑤：緊急事案・歴史ポップアップ ===
  function openPopupModal(pop) {
    $('popupTitle').textContent = pop.title;
    $('popupBody').innerHTML = `
      <p style="font-size:13px;line-height:1.65;margin-bottom:12px">${pop.body}</p>
      ${pop.choices.map((ch, idx) => `<button class="choice-btn" data-pop-choice="${idx}">${ch.label}</button>`).join('')}
    `;
    $('popupBody').querySelectorAll('[data-pop-choice]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameSim.resolvePopup(Number(btn.dataset.popChoice));
        $('popupModal').classList.add('hidden');
        refreshAllUI();
      });
    });
    $('popupModal').classList.remove('hidden');
  }

  // === モーダル⑤-B：律令2.0 隠し真エンド特典『21世紀・律令2.0日本 社会科資料集』（動的ロード対応） ===
  async function openArchiveModal(tabId) {
    const modal = $('archiveModal');
    const tabsEl = $('archiveTabs');
    const bodyEl = $('archiveBody');
    if (!modal || !tabsEl || !bodyEl) return;
    if (!window.RitsuryoArchive) {
      tabsEl.innerHTML = '';
      bodyEl.innerHTML = '<div class="arch-card" style="text-align:center;padding:24px;color:#57534e">📖 社会科資料集を読み込み中...</div>';
      modal.classList.remove('hidden');
      try {
        await loadArchiveScript();
      } catch (e) {
        bodyEl.innerHTML = '<div class="arch-card" style="text-align:center;padding:24px;color:#991b1b">⚠ 資料集の読み込みに失敗しました。再読み込みをお試しください。</div>';
        return;
      }
    }
    const chapters = (window.RitsuryoArchive && (RitsuryoArchive.getChapters ? RitsuryoArchive.getChapters() : RitsuryoArchive.CHAPTERS)) || [];
    if (!chapters || chapters.length === 0) return;
    const isFull = (() => {
      try {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get('debug') === '1' || sp.get('multiverse') === 'all') return true;
        return localStorage.getItem('taisei_ringi_r2_unlocked') === '1';
      } catch (e) { return false; }
    })();
    const hasRankBonus = (window.RitsuryoArchive && RitsuryoArchive.isTaiseiRanked) ? RitsuryoArchive.isTaiseiRanked() : false;
    const isChapterAllowed = (cid) => isFull || cid === 'intro' || cid === 'multiverse_bonus' || (hasRankBonus && (cid === 'history' || cid === 'bear_warfare'));
    if (tabId) activeArchiveTab = tabId;
    const cur = chapters.find(c => c.id === activeArchiveTab) || chapters[0];
    activeArchiveTab = cur.id;

    tabsEl.innerHTML = chapters.map(c => {
      const locked = !isChapterAllowed(c.id);
      return `<button class="sub-tab ${c.id === activeArchiveTab ? 'active' : ''}" data-arch-tab="${c.id}" style="${locked ? 'opacity:0.65' : ''}">${locked ? '🔒 ' : ''}${c.tab}</button>`;
    }).join('');
    tabsEl.querySelectorAll('[data-arch-tab]').forEach(btn => {
      btn.addEventListener('click', () => openArchiveModal(btn.dataset.archTab));
    });
    const pdfBtn = $('btnPrintArchivePdf');
    if (pdfBtn) {
      pdfBtn.disabled = !isFull;
      pdfBtn.title = isFull ? '全章をA4印刷・PDF保存します' : '隠し真エンド到達で全章PDF保存が解放されます';
    }

    const editionNote = (window.RitsuryoArchive && RitsuryoArchive.EDITION_NOTE) || '皇紀二千六百八十六年 文部省（大学寮）検定済';
    const curIdx = chapters.findIndex(c => c.id === cur.id);
    const prevCh = curIdx > 0 ? chapters[curIdx - 1] : null;
    const nextCh = curIdx >= 0 && curIdx < chapters.length - 1 ? chapters[curIdx + 1] : null;
    const navHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:14px 0 8px;flex-wrap:wrap">
        ${prevCh ? `<button class="btn-secondary" data-arch-nav="${prevCh.id}" style="border-color:#8c6d46;color:#57534e;background:#f5efe0">◀ ${prevCh.tab}</button>` : '<span></span>'}
        ${nextCh ? `<button class="btn-primary" data-arch-nav="${nextCh.id}" style="background:#991b1b;color:#fff">次の章へ：${nextCh.tab} ▶</button>` : '<span style="font-size:11.5px;color:#78716c">―― 最終章・了 ――</span>'}
      </div>
    `;
    const isCurLocked = !isChapterAllowed(cur.id);
    const cardsHtml = isCurLocked
      ? `
        <div class="arch-card" style="text-align:center;padding:24px 16px">
          <div class="arch-card-head" style="justify-content:center;color:#991b1b">🔒 この章は隠し真エンド到達で解放されます</div>
          <p style="font-size:13px;color:#44403c;line-height:1.75;margin:10px 0">
            現在は<strong>${hasRankBonus ? '第0〜1章 解放モード（番付登録特典適用中）' : '第0章（イントロ）試し読みモード'}</strong>です。<br/>
            ${hasRankBonus ? '' : '🏆 <strong>歴代大老番付へ1回登録すると第1章（五京制＆20-21C史）が即時先行解放されます！</strong><br/>'}
            開国前に和風奇跡改革（江戸ウルトラC）を複数成し遂げ、上様の御前問答から<strong>「新律令・太政官制（RitsuryoOS v2.0）」</strong>へ到達すると、全10章＋PDF保存が完全解放されます。
          </p>
        </div>
      `
      : cur.cards.map(card => `
        <div class="arch-card">
          <div class="arch-card-head">${card.head}</div>
          <div>${card.body}</div>
        </div>
      `).join('');
    bodyEl.innerHTML = `
      <div class="arch-chapter-title">${cur.title}</div>
      ${cardsHtml}
      ${navHtml}
      <div class="archive-colophon">
        <div><strong>${editionNote}</strong></div>
        <div>発行：正京・平安京 文部省大学寮出版局 ／ 印刷：東京・江戸 駅逓寮印刷所</div>
      </div>
    `;
    bodyEl.scrollTop = 0;
    bodyEl.querySelectorAll('[data-arch-nav]').forEach(btn => {
      btn.addEventListener('click', () => openArchiveModal(btn.dataset.archNav));
    });
    modal.classList.remove('hidden');
  }

  // === モーダル⑥：オンライン歴代大老番付 ===
  async function openRankingModal(isRefresh = false) {
    const modal = $('rankingModal');
    const body = $('rankingBody');
    if (!modal || !body) return;
    modal.classList.remove('hidden');

    if (!window.GameOnline || !GameOnline.isRankingEnabled()) {
      body.innerHTML = `
        <div class="card" style="border-color:#475569">
          <div class="card-title" style="color:#fde68a">📜 オンライン番付は現在未接続（ローカルモード）です</div>
          <p class="card-desc" style="line-height:1.65">
            Google スプレッドシート（GAS）の公開 URL を <code>js/online.js</code> の <code>RANKING_API_URL</code> に設定すると、全プレイヤーの歴代大老番付（TOP 20）とエンディング到達統計がここに表示されます。<br/>
            詳しい手順はリポジトリ内の <code>docs/ONLINE_SETUP.md</code> をご覧ください。
          </p>
        </div>
      `;
      return;
    }

    body.innerHTML = `<div class="card" style="text-align:center;padding:24px;color:#94a3b8">${isRefresh ? '🔄 最新の番付を取得中...' : '📜 江戸城御記録所より番付を取得中...'}</div>`;

    const res = await GameOnline.fetchRanking(20);
    if (!res.ok) {
      const msg = res.reason === 'timeout'
        ? '通信がタイムアウトしました（GASの初回起動時は数秒かかることがあります）。「最新に更新」をお試しください。'
        : '番付サーバーへ接続できませんでした。ネットワーク状況をご確認のうえ「最新に更新」をお試しください。';
      body.innerHTML = `<div class="card" style="border-color:#dc2626"><div class="card-title" style="color:#fca5a5">⚠ 取得エラー</div><p class="card-desc">${msg}</p></div>`;
      return;
    }

    const myClientId = GameOnline.getClientId();
    const items = res.items || [];
    const stats = res.stats;

    let statsHtml = '';
    if (stats && stats.totalPlays > 0) {
      const topPolities = Object.entries(stats.polityCounts || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([k, v]) => `<span class="ranking-stat-pill">${escapeHtml(k)}: ${Number(v) || 0}件</span>`)
        .join('');
      statsHtml = `
        <div class="ranking-stats">
          <span style="font-weight:700;color:#fde68a">📊 累計登録：${Number(stats.totalPlays) || 0}件</span>
          ${topPolities}
        </div>
      `;
    }

    if (items.length === 0) {
      body.innerHTML = `${statsHtml}<div class="card" style="text-align:center;padding:20px;color:#cbd5e1">まだ番付への登録がありません。最初の歴代大老として名を刻みましょう！</div>`;
      return;
    }

    const rowsHtml = items.map((row, idx) => {
      const pos = idx + 1;
      const medal = pos === 1 ? '🥇' : (pos === 2 ? '🥈' : (pos === 3 ? '🥉' : pos));
      const rankCls = pos <= 3 ? `rank-${pos}` : '';
      const selfCls = (row.isSelf || (row.clientId && row.clientId === myClientId)) ? 'ranking-self' : '';
      return `
        <tr class="${selfCls}">
          <td class="rank-num ${rankCls}">${medal}</td>
          <td><strong>${escapeHtml(row.name || '名無しの大老')}</strong></td>
          <td style="font-weight:700;color:#fde68a;white-space:nowrap">${Number(row.score || 0)}点</td>
          <td>${escapeHtml(row.polity || '-')}</td>
          <td style="color:#94a3b8">${escapeHtml(row.rank || '-')}</td>
          <td style="color:#fca5a5">${row.villain ? escapeHtml(row.villain) : '-'}</td>
          <td style="color:#64748b;white-space:nowrap">${escapeHtml(GameOnline.formatDate(row.timestamp))}</td>
        </tr>
      `;
    }).join('');

    body.innerHTML = `
      ${statsHtml}
      <div style="overflow-x:auto">
        <table class="ranking-table">
          <thead>
            <tr>
              <th style="text-align:center">順位</th>
              <th>大老名</th>
              <th>スコア</th>
              <th>最終国体</th>
              <th>称号</th>
              <th>最大戦犯</th>
              <th>登録日</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  // === モーダル⑦：終了後AAR（最終国体＋架空歴史＋表vs裏の対比年表＋スコア＋オンライン番付登録） ===
  function openAarModal() {
    const s = GameSim.getState();
    const sc = GameSim.computeScore();
    const polity = GameSim.determineFinalPolity();
    const altHistory = GameSim.generateAltHistoryText();
    const distEntries = Object.values(s.officialDistortionMap || {}).sort((a, b) => b.totalDelta - a.totalDelta);
    const topVillainShort = distEntries.length > 0 && distEntries[0].totalDelta >= 20
      ? `${distEntries[0].name}(+${distEntries[0].totalDelta})`
      : '';
    const runId = `${s.year}-${s.month}-${sc.score}-${polity.id}`;

    if (window.GameOnline) {
      GameOnline.trackEvent('ending_reached', {
        polity_id: polity.id,
        polity_name: polity.name,
        score: sc.score,
        rank: sc.rank,
        year: s.year,
        survived: sc.survived ? 1 : 0
      });
    }

    const rankingEnabled = window.GameOnline && GameOnline.isRankingEnabled();
    const savedName = window.GameOnline ? GameOnline.getSavedPlayerName() : '';
    const alreadySent = window.GameOnline && GameOnline.isRunSubmitted(runId);

    const rankingBoxHtml = `
      <div class="ranking-submit-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div style="font-weight:700;color:#fde68a;font-size:13px">🏆 歴代大老番付（オンラインランキング）</div>
          <button id="btnAarViewRanking" class="btn-secondary" style="padding:4px 10px;font-size:11.5px">📜 現在の番付を見る</button>
        </div>
        ${rankingEnabled ? `
          <div style="font-size:11.5px;color:#fde68a;background:rgba(153,27,27,0.28);border:1px dashed #f59e0b;border-radius:5px;padding:5px 8px;margin:6px 0">
            🎁 <strong>番付登録特典：</strong>1回登録で<strong>番付限定付録『🐻 ERE対熊戦史 ＆ 現代巻狩り教範』</strong>＆ 資料集第1章を即時解放！（低スコア・匿名大歓迎）
          </div>
          <div id="rankingSubmitArea" class="ranking-submit-row">
            <input id="inpRankingName" class="ranking-input" type="text" maxlength="14" placeholder="大老名（空欄なら仮名で自動登録）" value="${escapeHtml(savedName)}" ${alreadySent ? 'disabled' : ''} />
            <button id="btnSubmitRanking" class="btn-primary" style="padding:7px 14px;font-size:12.5px" ${alreadySent ? 'disabled' : ''}>${alreadySent ? '✅ 番付へ登録済み' : '🏆 ワンクリック番付登録'}</button>
          </div>
          <div id="rankingSubmitMsg" style="font-size:11.5px;color:#94a3b8;margin-top:6px">
            登録内容：${sc.score}点 / ${escapeHtml(polity.name)} / ${escapeHtml(sc.rank)}${topVillainShort ? ' / 戦犯:' + escapeHtml(topVillainShort) : ''}
          </div>
        ` : `
          <div style="font-size:11.5px;color:#94a3b8;margin-top:6px">
            ※ オンライン番付 API 未設定のためローカルモードで動作中（<code>js/online.js</code> で有効化可能）
          </div>
        `}
      </div>
    `;

    const isR2TrueEnd = polity.id === 'ritsuryo_v2';
    if (isR2TrueEnd) {
      try { localStorage.setItem('taisei_ringi_r2_unlocked', '1'); } catch (e) {}
    }
    markTaiseiClearedLocal(isR2TrueEnd);

    const rankBonusNow = isTaiseiRankedLocal();
    const r2ArchiveBtnHtml = isR2TrueEnd
      ? `<div style="margin-top:8px"><button id="btnAarOpenArchive" class="btn-primary" style="background:#be185d;border-color:#f472b6">📖 隠し真エンド特典：『21世紀・律令2.0日本 社会科資料集』を読む</button></div>`
      : `<div style="margin-top:8px"><button id="btnAarOpenArchive" class="btn-secondary" style="border-color:#db2777;color:#fbcfe8">${rankBonusNow ? '📖 律令2.0資料集（第0〜1章 解放済）' : '📖 律令2.0資料集（第0章 試し読み）'}</button><div style="font-size:11px;color:#f9a8d4;margin-top:4px">※噂：開国前に「江戸ウルトラC（和風奇跡改革）」を複数成し遂げると、上様から特別な御前問答が……</div></div>`;

    const worldlineLead = isR2TrueEnd
      ? 'あなたが守り抜いた律令OS［分岐A：ERE］の150年後は上の『社会科資料集』に記されている。もし歴史が別の道——プロイセン流の近代軍制・官僚国家［分岐B：JPN］や、幕府も朝廷も廃した急進革命の高度ポピュリズム社会［分岐C：CIC］——へ分岐していたら、150年後の現場はどうなっていたのか？'
      : '幕末30年の選択は、150年後の現代の「国家OS」を決定づける。もし歴史が別の分岐——プロイセン流の近代軍制［分岐B：JPN］や、徳を捨て契約と支持率が支配する急進革命社会［分岐C：CIC］——へ進んだ150年後の戦場を、姉妹作で体験できます。';

    const worldlineBoxHtml = `
      <div style="margin:12px 0;padding:11px 13px;background:rgba(15,23,42,0.88);border:1px solid #334155;border-left:3px solid #38bdf8;border-radius:8px;text-align:left">
        <div style="color:#7dd3fc;font-weight:700;font-size:12.5px;margin-bottom:4px">🌐 150年後のIF世界線 — マルチバース姉妹作</div>
        <div style="font-size:11.5px;color:#cbd5e1;line-height:1.6;margin-bottom:9px">${worldlineLead}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a id="linkSisterTdAar" href="https://mor826.github.io/tactical-command-td/" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="text-decoration:none;border-color:#38bdf8;color:#bae6fd;background:rgba(14,165,233,0.16);padding:6px 12px;font-size:11.5px">🎖 分岐B・150年後の戦場『TacticalCommand』へ →</a>
          <a id="linkSisterCicAar" href="https://mor826.github.io/tactical-command-cic/" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="text-decoration:none;border-color:#a855f7;color:#e9d5ff;background:rgba(168,85,247,0.16);padding:6px 12px;font-size:11.5px">📡 分岐C・150年後の司令室『TacticalCommand:CIC』へ →</a>
        </div>
      </div>
    `;

    $('aarBody').innerHTML = `
      <div class="card" style="border-color:${polity.color};background:#121826;margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
          <span class="badge" style="background:${polity.color};color:#fff;font-size:12px;padding:3px 10px">最終国体：${polity.badge}</span>
          <span class="badge ${sc.survived ? 'badge-ok' : 'badge-bad'}" style="font-size:13px;padding:3px 10px">${sc.score} 点</span>
        </div>
        <div style="font-size:19px;font-weight:700;color:#fde68a;margin-bottom:4px">🏛 ${polity.name}</div>
        <div style="font-size:12px;color:#cbd5e1">${s.endReason}</div>
        <div style="font-size:13px;color:#34d399;font-weight:700;margin-top:6px">称号：${sc.rank}</div>
        ${r2ArchiveBtnHtml}
      </div>

      ${rankingBoxHtml}

      <div class="section-title">📖 後世の歴史書が記した「あなたの幕末」</div>
      <div class="alt-history-box">${altHistory}</div>

      ${worldlineBoxHtml}

      <div class="section-title">🕵 表の公文書 vs 裏の真実（答え合わせ年表）</div>
      <table class="dual-table">
        <thead>
          <tr><th>年月</th><th>📜 表の報告（幕府公文書）</th><th>🔥 裏の真実（後世の歴史研究）</th></tr>
        </thead>
        <tbody>
          ${s.dualChronicle.map(row => `
            <tr>
              <td class="col-date">${row.year}/${row.month}</td>
              <td class="col-surface">${row.surface}</td>
              <td class="col-truth">${row.truth}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    $('aarModal').classList.remove('hidden');

    const btnAarOpenArchive = $('btnAarOpenArchive');
    if (btnAarOpenArchive) {
      btnAarOpenArchive.onclick = () => openArchiveModal('intro');
    }

    const linkSisterTdAar = $('linkSisterTdAar');
    if (linkSisterTdAar) {
      linkSisterTdAar.onclick = () => {
        if (window.GameOnline) GameOnline.trackEvent('worldline_link_click', { target: 'td', source: 'aar', polity_id: polity.id });
      };
    }
    const linkSisterCicAar = $('linkSisterCicAar');
    if (linkSisterCicAar) {
      linkSisterCicAar.onclick = () => {
        if (window.GameOnline) GameOnline.trackEvent('worldline_link_click', { target: 'cic', source: 'aar', polity_id: polity.id });
      };
    }

    const btnAarViewRanking = $('btnAarViewRanking');
    if (btnAarViewRanking) {
      btnAarViewRanking.onclick = () => openRankingModal();
    }

    const btnSubmitRanking = $('btnSubmitRanking');
    let submittedRankPos = null;
    if (btnSubmitRanking && rankingEnabled) {
      btnSubmitRanking.onclick = async () => {
        const inp = $('inpRankingName');
        const msgEl = $('rankingSubmitMsg');
        const autoNames = ['名無しの大老', '黒船監視役', '江戸城宿直', '稟議の達人', '開成所居候'];
        const finalName = (inp && inp.value.trim()) ? inp.value.trim() : autoNames[Math.floor(Math.random() * autoNames.length)];
        if (inp && !inp.value.trim()) inp.value = finalName;
        btnSubmitRanking.disabled = true;
        btnSubmitRanking.textContent = '⏳ 登録中...';
        const res = await GameOnline.submitScore({
          runId,
          name: finalName,
          score: sc.score,
          rank: sc.rank,
          polity: polity.name,
          year: s.year,
          survived: sc.survived,
          villain: topVillainShort
        });
        if (res.ok) {
          if (inp) inp.disabled = true;
          btnSubmitRanking.textContent = '✅ 番付へ登録完了！';
          submittedRankPos = res.rankPosition || null;
          markTaiseiRankedLocal();
          const aarArchBtn = $('btnAarOpenArchive');
          if (aarArchBtn && !isR2TrueEnd) aarArchBtn.textContent = '📖 律令2.0資料集（第0〜1章 解放済！）';
          const posText = res.rankPosition
            ? `全国 第 ${res.rankPosition} 位${res.totalEntries ? `（全${res.totalEntries}件中）` : ''}`
            : '番付登載完了';
          if (msgEl) {
            msgEl.style.color = '#fef3c7';
            msgEl.innerHTML = `
              <div style="margin-top:6px;padding:8px 10px;background:rgba(127,29,29,0.35);border:1px solid #f59e0b;border-radius:6px;line-height:1.55">
                <strong style="color:#fde68a">📜 【太政官 歴代大老番付 登載証】</strong> ${escapeHtml(finalName)} 殿 — <strong style="color:#4ade80">${posText}</strong><br/>
                <span style="color:#fbcfe8">🎁 特典解放：番付限定付録<strong>『🐻 ERE対熊戦史 ＆ 現代巻狩り教範』</strong>＆ 資料集第1章が閲覧可能になりました！</span>
              </div>
            `;
          }
          showToast(`🎉 ${posText}！ 番付登録特典（資料集第1章）を解放しました！`);
          if (window.GameAudio) GameAudio.playStamp();
        } else {
          btnSubmitRanking.disabled = false;
          btnSubmitRanking.textContent = '🏆 ワンクリック番付登録';
          const errText = res.reason === 'rate_limit'
            ? '⚠ 短時間での連続登録はできません。少し時間を置いてお試しください。'
            : '⚠ 登録に失敗しました。通信状況をご確認のうえ再度お試しください。';
          if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = errText; }
          showToast(errText);
        }
      };
    }

    const copyToClipboard = (text, toastMsg) => {
      const done = () => showToast(toastMsg);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    };

    const baseShareLines = [
      `【大政稟議 1840-1870】`,
      `🏛 最終国体：${polity.name}（${polity.badge}）`,
      `🏆 スコア：${sc.score} 点 ｜ 称号：${sc.rank}`,
      `📖 後世の歴史書：`,
      altHistory
    ];

    const btnCopyX = $('btnCopyAarX');
    if (btnCopyX) {
      btnCopyX.onclick = () => {
        const topVillain = topVillainShort ? `戦犯:${topVillainShort}` : '';
        const gameUrl = window.GameOnline && GameOnline.CONFIG.GAME_URL ? GameOnline.CONFIG.GAME_URL : '';
        const xText = [
          `【大政稟議 1840-1870】`,
          `国体:${polity.name}（${sc.score}点）`,
          `称号:${sc.rank}`,
          topVillain,
          `#大政稟議 ${gameUrl}`.trim()
        ].filter(Boolean).join('\n');
        if (window.GameOnline) GameOnline.trackEvent('share_click', { method: 'x_digest' });
        copyToClipboard(xText, '🐦 X（140字）用ダイジェストをコピーしました！');
      };
    }

    const btnCopy = $('btnCopyAar');
    if (btnCopy) {
      btnCopy.onclick = () => {
        copyToClipboard(baseShareLines.join('\n'), '📋 スコアと偽歴史をクリップボードへコピーしました！');
      };
    }

    const btnCopyFull = $('btnCopyAarFull');
    if (btnCopyFull) {
      btnCopyFull.onclick = () => {
        const chronicleLines = (s.dualChronicle || []).map(row =>
          `- [${row.year}/${row.month}] 表：${row.surface} ／ 裏：${row.truth}`
        );
        const fullText = [
          ...baseShareLines,
          ``,
          `🕵 表の公文書 vs 裏の真実（答え合わせ年表）：`,
          ...chronicleLines
        ].join('\n');
        copyToClipboard(fullText, '📜 スコア・偽歴史・表vs裏年表をすべてコピーしました！');
      };
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  window.addEventListener('DOMContentLoaded', init);
})();
