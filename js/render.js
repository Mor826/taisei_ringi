// 描画エンジン（Ver 2.2）：段階的OS移行・Imperial BIOS・3分岐アーキテクチャ変形・ROOT国外双方向通信
const GameRender = (() => {
  const NODE_H = 54;
  let lastNodeRects = [];
  let dispPosMap = {}; // Lerp補間用の現在正規化座標 { [nodeId]: { x, y } }

  // OS移行段階の判定（段階1:レガシーApp / 段階2:過渡期 / 段階3:ModernStateOS または RitsuryoOS v2.0）
  function getOsStage(state) {
    const isModern = state.openState === 'equal' || !!state.treatyRevised;
    const isRitsuryoV2 = isModern && !!state.ritsuryoV2Adopted;
    const isBios = isModern || !!state.boshinWon || ((state.governanceMode === 'diet' || state.governanceMode === 'gosanke') && state.court && state.court.upper >= 70);
    const sudoWarn = !isBios && !!state.builtBypasses.gaikoku;
    const isOpen = state.openState !== 'sakoku';
    return { isModern, isRitsuryoV2, isBios, sudoWarn, isOpen };
  }

  // 段階3（ModernStateOS）移行時の3分岐アーキテクチャ目標座標
  function getTargetNormPos(n, state, isModern) {
    if (!isModern) return { x: n.x, y: n.y };
    const mode = state.governanceMode || 'dictatorship';
    const ministryX = { tokkyo: 0.16, gaikoku: 0.39, gaikoku_kuge: 0.39, kobusho: 0.62, kaiseisho: 0.84 };

    if (mode === 'diet') {
      // 🗳 大名議会ルート：連邦分散クラスター型
      if (n.id === 'tairou') return { x: 0.50, y: 0.10 };
      if (n.id === 'daimyo_diet') return { x: 0.50, y: 0.24 };
      if (ministryX[n.id] !== undefined) return { x: ministryX[n.id], y: 0.42 };
      if (n.tier === 1 && !n.isBypass) return { x: n.x, y: 0.59 };
      if (n.tier === 2) return { x: n.x, y: n.y > 0.72 ? 0.80 : 0.73 };
      return { x: n.x, y: 0.89 };
    }
    if (mode === 'gosanke') {
      // 🏛 御三家合議ルート：ツインコア立憲型
      if (n.id === 'tairou') return { x: 0.34, y: 0.13 };
      if (n.id === 'gosanke_council') return { x: 0.66, y: 0.13 };
      if (ministryX[n.id] !== undefined) return { x: ministryX[n.id], y: 0.35 };
      if (n.tier === 1 && !n.isBypass) return { x: n.x, y: 0.56 };
      if (n.tier === 2) return { x: n.x, y: n.y > 0.72 ? 0.79 : 0.72 };
      return { x: n.x, y: 0.89 };
    }
    // 👑 大老独裁ルート：フランス式中央集権型
    if (n.id === 'tairou') return { x: 0.50, y: 0.11 };
    if (ministryX[n.id] !== undefined) return { x: ministryX[n.id], y: 0.33 };
    if (n.tier === 1 && !n.isBypass) return { x: n.x, y: 0.55 };
    if (n.tier === 2) return { x: n.x, y: n.y > 0.72 ? 0.79 : 0.72 };
    return { x: n.x, y: 0.89 };
  }

  // 直交（オルソゴナル）パス上の補間座標を計算
  function getOrthogonalPoint(from, to, midY, t) {
    const d1 = Math.abs(midY - from.y);
    const d2 = Math.abs(to.x - from.x);
    const d3 = Math.abs(to.y - midY);
    const total = Math.max(1, d1 + d2 + d3);
    const dist = t * total;

    if (dist <= d1) {
      const r = d1 === 0 ? 0 : dist / d1;
      return { x: from.x, y: from.y + (midY - from.y) * r };
    } else if (dist <= d1 + d2) {
      const r = d2 === 0 ? 0 : (dist - d1) / d2;
      return { x: from.x + (to.x - from.x) * r, y: midY };
    } else {
      const r = d3 === 0 ? 0 : (dist - d1 - d2) / d3;
      return { x: to.x, y: midY + (to.y - midY) * r };
    }
  }

  // 閻魔帳タグ名から色を取得
  function getEnmaTagColor(label) {
    const found = GameData.ENMA_TAGS.find(t => t.label === label);
    return found ? found.color : '#b45309';
  }

  function renderOrgChart(canvas, state, timeSec) {
    if (!canvas || !state) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const os = getOsStage(state);
    const topBarH = 26;
    const usableH = h - topBarH - 26; // 上部OSバー(26px)と下部庶民帯(26px)の間

    // 背景と方眼グリッド（ModernStateOS時はシアン系グリッドへ進化！）
    ctx.fillStyle = os.isModern ? '#0a1424' : '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = os.isModern ? 'rgba(56, 189, 248, 0.08)' : 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, topBarH); ctx.lineTo(gx, h); ctx.stroke(); }
    for (let gy = topBarH; gy < h; gy += 36) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

    // 階層レーン背景帯（段階1〜2:バイパスレーン / 段階3:ModernStateOS並列省庁アーキテクチャ）
    if (os.isModern) {
      const laneTop = topBarH + usableH * (state.governanceMode === 'diet' ? 0.33 : 0.24);
      const laneH = usableH * 0.18;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.075)';
      ctx.fillRect(0, laneTop, w, laneH);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.beginPath(); ctx.moveTo(0, laneTop); ctx.lineTo(w, laneTop); ctx.moveTo(0, laneTop + laneH); ctx.lineTo(w, laneTop + laneH); ctx.stroke();
      ctx.fillStyle = 'rgba(110, 231, 183, 0.72)';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      const archLabel = os.isRitsuryoV2
        ? '▶ RitsuryoOS v2.0 (Kernel 1870 / 二官八省・冠位十二階モダン省庁レーン)'
        : (state.governanceMode === 'diet'
          ? '▶ ModernStateOS v1870 [連邦分散クラスター / 並列省庁レーン]'
          : (state.governanceMode === 'gosanke' ? '▶ HybridStateOS v1870 [ツインコア立憲 / 並列省庁レーン]' : '▶ TaikunOS v1870 [中央集権フラット直轄 / 並列省庁レーン]'));
      ctx.fillText(archLabel, 10, laneTop + 5);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.fillText('▶ 地方行政・諮問レイヤー（旧幕府機構統合済）', 10, topBarH + usableH * 0.50);
    } else {
      const laneTop = topBarH + usableH * 0.17;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.045)';
      ctx.fillRect(0, laneTop, w, usableH * 0.14);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('▶ 大老直轄バイパスレーン（2段階・高速・低曲解）', 10, laneTop + 5);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.fillText('▶ 本流ピラミッド（老中ボトルネック・最大4段階ハンコリレー）', 10, topBarH + usableH * 0.35);
    }

    // ノードのピクセル座標（Lerp補間による滑らかなトランスフォーム！）
    const posMap = {};
    lastNodeRects = [];
    const baseNodeW = Math.min(122, Math.max(84, Math.floor(w / 10.2)));
    const nodeH = Math.min(NODE_H, Math.max(42, Math.floor(usableH * 0.11)));

    for (const n of state.nodes) {
      const target = getTargetNormPos(n, state, os.isModern);
      if (!dispPosMap[n.id]) dispPosMap[n.id] = { x: target.x, y: target.y };
      dispPosMap[n.id].x += (target.x - dispPosMap[n.id].x) * 0.08;
      dispPosMap[n.id].y += (target.y - dispPosMap[n.id].y) * 0.08;
      const curX = dispPosMap[n.id].x;
      const curY = dispPosMap[n.id].y;

      const nw = n.isGovernanceNode ? Math.min(186, baseNodeW * 1.55) : (n.tier === 0 ? Math.min(164, baseNodeW * 1.35) : (n.isBypass ? Math.min(134, baseNodeW * 1.15) : baseNodeW));
      const cx = Math.max(nw / 2 + 6, Math.min(w - nw / 2 - 6, curX * w));
      const cy = Math.max(topBarH + nodeH / 2 + 6, Math.min(h - nodeH / 2 - 30, topBarH + curY * usableH));
      posMap[n.id] = { x: cx, y: cy, w: nw, h: nodeH };
      lastNodeRects.push({ id: n.id, x: cx - nw / 2, y: cy - nodeH / 2, w: nw, h: nodeH });
    }

    // 0-A. 最上部OSレイヤー ＆ 国際ネットワーク帯（RitsuryoOS → Imperial BIOS → ROOT直結 / RitsuryoOS v2.0！）
    ctx.fillStyle = os.isRitsuryoV2 ? 'rgba(131, 24, 67, 0.86)' : (os.isModern ? 'rgba(6, 78, 59, 0.82)' : (os.isBios ? 'rgba(30, 27, 75, 0.88)' : 'rgba(15, 23, 42, 0.94)'));
    ctx.fillRect(0, 0, w, topBarH);
    ctx.strokeStyle = os.isRitsuryoV2 ? '#f472b6' : (os.isModern ? '#34d399' : (os.isBios ? '#818cf8' : (os.sudoWarn ? '#ef4444' : '#334155')));
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, topBarH); ctx.lineTo(w, topBarH); ctx.stroke();

    // 右側：外部国際ネットワーク接続ピルの位置を先に確定し、左側テキストとの衝突を完全防止！
    const extNetW = Math.min(210, Math.max(130, w * 0.27));
    const extNetX = w - extNetW - 8;
    const extPortX = extNetX + extNetW * 0.5;
    const compactBar = w < 780;

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = compactBar ? 'bold 9.5px monospace' : 'bold 10.5px monospace';
    const leftMaxW = Math.max(120, extNetX - (os.sudoWarn ? 148 : 18));
    if (os.isRitsuryoV2) {
      ctx.fillStyle = '#fbcfe8';
      ctx.fillText(compactBar ? '⛩ RitsuryoOS v2.0 [ROOT:太政官]' : '⛩ RitsuryoOS v2.0 (Kernel 1870 / 二官八省) ▸ [ROOT:太政官マージ済]', 10, topBarH / 2, leftMaxW);
    } else if (os.isModern) {
      const osName = state.governanceMode === 'diet' ? 'ModernStateOS [ROOT:連邦立憲]' : (state.governanceMode === 'gosanke' ? 'HybridStateOS [ROOT:公武合体]' : 'TaikunOS [ROOT:中央集権]');
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(compactBar ? `⛩ BIOS署名済 ▸ ${osName}` : `⛩ Imperial BIOS [Secure Boot:署名済] ▸ ${osName}`, 10, topBarH / 2, leftMaxW);
    } else if (os.isBios) {
      ctx.fillStyle = '#c7d2fe';
      ctx.fillText(compactBar ? '⛩ Imperial BIOS [署名済] ▸ 移行中' : '⛩ Imperial BIOS [Secure Boot:署名済] ▸ 近代国家OS移行準備中...', 10, topBarH / 2, leftMaxW);
    } else {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(compactBar ? '⛩ RitsuryoOS 701 ▸ [幕府:非root]' : '⛩ RitsuryoOS (Kernel 701 / root:朝廷) ▸ [幕府: 特権App / 非root]', 10, topBarH / 2, leftMaxW);
      if (os.sudoWarn) {
        const blink = Math.sin(timeSec * 8) > 0;
        const wx = Math.max(10 + leftMaxW + 4, extNetX - 134);
        roundRect(ctx, wx, 4, 126, 18, 4);
        ctx.fillStyle = blink ? '#dc2626' : '#7f1d1d';
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('⚠ sudo(勅許)未承認', wx + 6, topBarH / 2, 114);
      }
    }

    roundRect(ctx, extNetX, 3, extNetW, 20, 10);
    ctx.fillStyle = os.isModern ? '#0284c7' : (os.isOpen ? '#78350f' : '#3f1d2e');
    ctx.fill();
    ctx.strokeStyle = os.isModern ? '#38bdf8' : (os.isOpen ? '#f59e0b' : '#f43f5e');
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    const extLabel = os.isModern
      ? (compactBar ? '🌐 国際ネット[ROOT]' : '🌐 国際ネット [対等直結・ROOT通信]')
      : (os.isOpen ? (compactBar ? '🌐 国際ネット[制限]' : '🌐 国際ネット [不平等帯域制限]') : (compactBar ? '🧱 鎖国FW[長崎単線]' : '🧱 鎖国FW [遮断中・長崎単線]'));
    ctx.fillText(extLabel, extPortX, topBarH / 2, extNetW - 10);
    ctx.textBaseline = 'top';

    // 外部ネットワークとの通信ライン＆双方向パケット描画
    const extNodeId = state.builtBypasses.gaikoku ? 'gaikoku' : (state.builtBypasses.gaikoku_kuge ? 'gaikoku_kuge' : (os.isModern ? 'tairou' : 'nagasaki'));
    const extNodePos = posMap[extNodeId];
    if (extNodePos) {
      ctx.beginPath();
      if (os.isModern) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([]);
      } else if (os.isOpen) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
      } else {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 5]);
      }
      const midExtY = topBarH + 10;
      ctx.moveTo(extPortX, topBarH);
      ctx.lineTo(extPortX, midExtY);
      ctx.lineTo(extNodePos.x, midExtY);
      ctx.lineTo(extNodePos.x, extNodePos.y - extNodePos.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 対等外交(Modern)時はシアン/エメラルドの双方向パケットが高速往復！ 開国時はアンバー1個
      const extPackets = os.isModern
        ? [{ label: '外', col: '#38bdf8', spd: 0.42, rev: false, off: 0 }, { label: '商', col: '#34d399', spd: 0.36, rev: true, off: 0.33 }, { label: '技', col: '#a78bfa', spd: 0.48, rev: false, off: 0.66 }]
        : (os.isOpen ? [{ label: '外', col: '#f59e0b', spd: 0.20, rev: false, off: 0 }] : []);
      for (const ep of extPackets) {
        const rawT = (timeSec * ep.spd + ep.off) % 1;
        const t = ep.rev ? 1 - rawT : rawT;
        const pt = getOrthogonalPoint({ x: extNodePos.x, y: extNodePos.y - extNodePos.h / 2 }, { x: extPortX, y: topBarH }, midExtY, t);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = ep.col;
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ep.label, pt.x, pt.y + 0.5);
        ctx.textBaseline = 'top';
      }
    }

    // 0. 最下層：庶民・現場発生源レーン（江戸町人・諸国海岸・天領農村・諸藩）
    if (GameData.GRASSROOTS_SOURCES) {
      const footY = h - 14;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(0, h - 26, w, 26);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath(); ctx.moveTo(0, h - 26); ctx.lineTo(w, h - 26); ctx.stroke();

      for (const src of GameData.GRASSROOTS_SOURCES) {
        const sx = src.x * w;
        const targets = src.targets || (src.targetNode ? [src.targetNode] : []);
        for (const tid of targets) {
          const target = posMap[tid];
          if (!target) continue;
          ctx.beginPath();
          ctx.strokeStyle = src.color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.3;
          ctx.setLineDash([3, 3]);
          ctx.moveTo(sx, h - 24);
          ctx.lineTo(target.x, target.y + target.h / 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1.0;
        }
        ctx.font = 'bold 9.5px sans-serif';
        const tw = ctx.measureText(src.label).width + 12;
        roundRect(ctx, sx - tw / 2, footY - 9, tw, 18, 9);
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = src.color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(src.label, sx, footY);
      }
      ctx.textBaseline = 'top';
    }

    // 1. 直交エッジ描画
    const edgeMidYMap = {};
    for (const n of state.nodes) {
      if (!n.parent || !posMap[n.parent]) continue;
      const from = posMap[n.parent];
      const to = posMap[n.id];

      let midY = (from.y + to.y) * 0.5;
      if (os.isModern) {
        midY = from.y + (to.y - from.y) * 0.52;
      } else if (n.isGovernanceNode) {
        midY = (from.y + to.y) * 0.5;
      } else if (n.parent === 'gosanke_council' || n.parent === 'daimyo_diet') {
        midY = from.y + (to.y - from.y) * 0.52;
      } else if (n.parent === 'tairou' && n.isBypass) {
        midY = topBarH + usableH * 0.165;
      } else if (n.parent === 'tairou' && !n.isBypass) {
        midY = topBarH + usableH * 0.345;
      } else {
        midY = from.y + (to.y - from.y) * 0.52;
      }
      edgeMidYMap[`${n.parent}->${n.id}`] = midY;
      edgeMidYMap[`${n.id}->${n.parent}`] = midY;

      ctx.beginPath();
      const isRerouted = !!(n.defaultParent && n.parent !== n.defaultParent && !n.isGovernanceNode && n.parent !== 'gosanke_council' && n.parent !== 'daimyo_diet');
      if (os.isModern && n.isBypass) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.90)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([]);
      } else if (isRerouted) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 3]);
      } else if (n.isBypass) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.80)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([5, 3]);
      } else {
        ctx.strokeStyle = n.overloaded ? 'rgba(239, 68, 68, 0.78)' : 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = n.overloaded ? 2.2 : 1.5;
        ctx.setLineDash([]);
      }
      if (Math.abs(from.y - to.y) < 14) {
        // 御三家ツインコア横並び時：横直結ラインで密結合を表現
        const x1 = from.x < to.x ? from.x + from.w / 2 : from.x - from.w / 2;
        const x2 = from.x < to.x ? to.x - to.w / 2 : to.x + to.w / 2;
        ctx.moveTo(x1, from.y);
        ctx.lineTo(x2, to.y);
      } else {
        ctx.moveTo(from.x, from.y + from.h / 2);
        ctx.lineTo(from.x, midY);
        ctx.lineTo(to.x, midY);
        ctx.lineTo(to.x, to.y - to.h / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 遠距離エッジ（長崎・京都）の通信遅延ラベル表示（電信実装で⚡へ変化！）
      if (n.id === 'nagasaki' || n.id === 'shoshidai') {
        const label = state.canPause
          ? '⚡ 電信直結'
          : (n.id === 'nagasaki' ? '🐎 往復30日(超遅延)' : '🐎 往復12日');
        const lx = to.x;
        const ly = midY - 2;
        ctx.font = 'bold 8.5px sans-serif';
        const lw = ctx.measureText(label).width + 8;
        roundRect(ctx, lx - lw / 2, ly - 7, lw, 13, 4);
        ctx.fillStyle = state.canPause ? '#065f46' : '#451a03';
        ctx.fill();
        ctx.fillStyle = state.canPause ? '#6ee7b7' : '#fcd34d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly);
        ctx.textBaseline = 'top';
      }
    }

    // 2. 書類パケット描画（直交ライン上を直角に移動）
    for (const p of state.packets) {
      const a = posMap[p.fromId];
      const b = posMap[p.toId];
      if (!a || !b) continue;

      const key = `${p.fromId}->${p.toId}`;
      const midY = edgeMidYMap[key] !== undefined ? edgeMidYMap[key] : (a.y + b.y) * 0.5;
      const pt = getOrthogonalPoint(a, b, midY, p.progress);
      const docDef = GameData.DOC_TYPES[p.docType] || GameData.DOC_TYPES.fin;

      if (p.policyRunId || p.envoyId) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = p.envoyId
          ? (p.docType === 'pol' ? 'rgba(124, 58, 237, 0.35)' : 'rgba(220, 38, 38, 0.35)')
          : 'rgba(234, 88, 12, 0.30)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (p.policyRunId || p.envoyId) ? 8.5 : 6.5, 0, Math.PI * 2);
      ctx.fillStyle = docDef.color;
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(docDef.label, pt.x, pt.y + 0.5);

      // たらい回し実務案件のラベルピル（例：[越後漂着] [川氾濫]）
      if (p.incidentLabel) {
        ctx.font = 'bold 9px sans-serif';
        const iw = ctx.measureText(p.incidentLabel).width + 10;
        roundRect(ctx, pt.x - iw / 2, pt.y - 22, iw, 14, 5);
        ctx.fillStyle = p.envoyId
          ? (p.docType === 'pol' ? '#6d28d9' : '#0369a1')
          : (p.docType === 'dip' ? '#b91c1c' : '#be185d');
        ctx.fill();
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(p.incidentLabel, pt.x, pt.y - 15);
      }
    }

    // 3. ノードカード描画
    for (const n of state.nodes) {
      const pos = posMap[n.id];
      const rx = pos.x - pos.w / 2;
      const ry = pos.y - pos.h / 2;
      const off = GameSim.getOfficialAt(n.id);
      const isSelected = state.selectedNodeId === n.id;
      const isEmpty = !off;
      const isYellow = !isEmpty && !n.overloaded && n.capacity > 0 && (n.processed / n.capacity >= 0.8 || n.queue > 0);
      const pulse = Math.sin(timeSec * 6) * 0.5 + 0.5;

      let bg = n.isGovernanceNode ? '#231942' : (n.isBypass ? '#1e293b' : '#172033');
      let border = n.isGovernanceNode ? '#c084fc' : (n.isBypass ? '#f59e0b' : '#475569');
      if (isEmpty) {
        bg = `rgba(127, 29, 29, ${0.65 + pulse * 0.3})`;
        border = '#ef4444';
      } else if (n.overloaded) {
        bg = '#2d161c';
        border = '#f87171';
      } else if (isYellow) {
        bg = '#2b2112';
        border = '#f59e0b';
      } else if (n.flashTimer > 0) {
        bg = '#1e3a5f';
        border = '#fbbf24';
      }
      if (isSelected) border = '#38bdf8';

      roundRect(ctx, rx, ry, pos.w, pos.h, 6);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.4 : (isEmpty || n.overloaded ? 2 : (isYellow ? 1.8 : 1.2));
      ctx.strokeStyle = border;
      ctx.stroke();

      // 部署名（ModernStateOS時は近代省庁バッジ、RitsuryoOS v2.0時は二官八省バッジ表示！）
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const modernRoleMap = os.isRitsuryoV2
        ? { tairou: '太政', tokkyo: '民部', gaikoku: '鴻臚', gaikoku_kuge: '鴻臚', kobusho: '兵部', kaiseisho: '工部' }
        : { tairou: 'ROOT', tokkyo: '大蔵', gaikoku: '外務', gaikoku_kuge: '外務', kobusho: '陸海', kaiseisho: '工部' };
      const modTag = os.isModern ? modernRoleMap[n.id] : null;
      ctx.fillStyle = os.isRitsuryoV2 && n.isBypass ? '#f9a8d4' : (os.isModern && n.isBypass ? '#6ee7b7' : (n.isBypass ? '#fbbf24' : '#f1f5f9'));
      ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText(modTag ? `[${modTag}]${n.short}` : n.short, rx + 6, ry + 5, Math.max(36, pos.w - 42));

      // 容量（処理済/最大）
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px monospace';
      ctx.fillText(`${n.processed}/${n.capacity}`, rx + pos.w - 5, ry + 6);

      // 担当者名・出身ドット・学派バッジ or 空席警告
      ctx.textAlign = 'left';
      if (isEmpty) {
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('⚠ 空席停止', rx + 6, ry + 21);
      } else {
        const orig = GameData.ORIGINS[off.origin] || { color: '#94a3b8' };
        const sch = GameData.SCHOOLS[off.school] || { badge: '儒', color: '#64748b' };
        const pf = GameData.PRIVATE_FACTIONS[off.privateFaction] || { icon: '' };

        ctx.beginPath();
        ctx.arc(rx + 10, ry + 26, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = orig.color;
        ctx.fill();

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '9.5px sans-serif';
        const shortName = off.name.split(' ')[0];
        ctx.fillText(`${shortName}${pf.icon}`, rx + 17, ry + 21);

        // 右端に学派バッジ（儒/国/蘭/洋）
        const sx = rx + pos.w - 13;
        const sy = ry + 26;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = sch.color;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sch.badge, sx, sy + 0.5);
        ctx.textBaseline = 'top';
      }

      // 負荷バー
      const barX = rx + 6;
      const barY = ry + pos.h - 11;
      const barW = pos.w - 12;
      const barH = 6;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(barX, barY, barW, barH);
      const loadRatio = n.capacity > 0 ? Math.min(1, (n.processed + n.queue) / n.capacity) : 1;
      ctx.fillStyle = isEmpty || n.overloaded ? '#ef4444' : (loadRatio > 0.75 ? '#f59e0b' : '#10b981');
      ctx.fillRect(barX, barY, barW * loadRatio, barH);

      // 閻魔帳のカラー付き付箋タグ（ノード上辺左寄りに描画！）
      if (off && off.enma && off.enma.tags && off.enma.tags.length > 0) {
        const tagLabel = off.enma.tags[0];
        const tagColor = getEnmaTagColor(tagLabel);
        const tagText = tagLabel.length > 6 ? tagLabel.slice(0, 6) : tagLabel;
        ctx.font = 'bold 8.5px sans-serif';
        const tw = Math.min(pos.w - 20, Math.max(38, ctx.measureText(tagText).width + 10));
        const tx = rx + 2;
        const ty = ry - 10;
        roundRect(ctx, tx, ty, tw, 14, 4);
        ctx.fillStyle = tagColor;
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(tagText, tx + tw / 2, ty + 2.5);
      }

      // 滞留バッジ（ノード上辺右寄り）
      if (n.queue > 0) {
        const bx = rx + pos.w - 38;
        const by = ry - 10;
        roundRect(ctx, bx, by, 40, 14, 6);
        ctx.fillStyle = '#dc2626';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 8.5px sans-serif';
        ctx.fillText(`滞${n.queue}`, bx + 20, by + 2.5);
      }

      // 出張不在バッジ（越後対応中の長崎奉行など：キャパ半減中！）
      if (n.awayMonths > 0) {
        const ax = rx + 2;
        const ay = ry + pos.h - 2;
        const txt = `✈ ${n.awayReason || '出張中'}(${n.awayMonths}m)`;
        ctx.font = 'bold 8.5px sans-serif';
        const aw = Math.max(pos.w - 4, ctx.measureText(txt).width + 8);
        roundRect(ctx, ax, ay, aw, 13, 4);
        ctx.fillStyle = '#ea580c';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(txt, ax + aw / 2, ay + 2);
      } else if (n.sidelinedMonths >= 1) {
        // 管轄移管で仕事を全て奪われた「干され老中」の不満・内通警告バッジ！
        const ax = rx + 2;
        const ay = ry + pos.h - 2;
        const txt = n.sidelinedMonths >= 3 ? '🔥 干され・内通警戒!' : '💢 干され不満';
        ctx.font = 'bold 8.5px sans-serif';
        const aw = Math.max(pos.w - 4, ctx.measureText(txt).width + 8);
        roundRect(ctx, ax, ay, aw, 13, 4);
        ctx.fillStyle = n.sidelinedMonths >= 3 ? '#991b1b' : '#b45309';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(txt, ax + aw / 2, ay + 2);
      }
    }

    ctx.restore();
  }

  // 経済・米価・財政グラフ（Ver 2.0 3段構成！）
  function renderEconomyGraph(canvas, state) {
    if (!canvas || !state) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const hist = state.history;
    if (hist.length < 2) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px sans-serif';
      ctx.fillText('データ収集中（数ヶ月経過するとグラフが描画されます）...', 24, 40);
      ctx.restore();
      return;
    }

    const gap = 36;
    const chartH = Math.max(70, Math.floor((h - 48 - gap * 2) / 3));

    // ① 米本位制：米価推移
    drawSubChart(ctx, {
      x: 58, y: 26, w: w - 82, h: chartH,
      title: `① 米本位制・米価推移（現在 ${state.ricePrice.toFixed(2)}両/石 ｜ 緑帯: 適正 0.80〜1.30両）`,
      hist, safeBand: { min: 0.80, max: 1.30 },
      series: [{ key: 'ricePrice', color: '#fbbf24', dash: [] }],
      minVal: 0.4, maxVal: 3.0, decimals: 2
    });

    // ② 公称・総石高 vs 実質GDP（米価と分離した純生産力）
    const maxGdp = Math.max(4400, ...hist.map(p => p.realGdp || 0)) + 200;
    drawSubChart(ctx, {
      x: 58, y: 26 + (chartH + gap), w: w - 82, h: chartH,
      title: state.uiEconomyUnlocked
        ? `② 公称・総石高（灰） vs 実質GDP・純生産力（赤：現在 ${state.realGdp.toLocaleString()}万石相当）`
        : '② 日本国 公称・総石高（万石）※複式簿記の導入で実質GDPの赤線が開示されます',
      hist,
      series: state.uiEconomyUnlocked
        ? [{ key: 'nominalKoku', color: '#94a3b8', dash: [5, 4] }, { key: 'realGdp', color: '#f43f5e', dash: [] }]
        : [{ key: 'nominalKoku', color: '#cbd5e1', dash: [] }],
      minVal: 2000, maxVal: maxGdp, decimals: 0
    });

    // ③ 勘定奉行の報告財政 vs 実測・幕府金庫
    const showRealFin = state.uiEconomyUnlocked || state.fudgeExposed;
    const minFin = Math.min(-400, ...hist.map(p => Math.min(p.reportedTreasury || 0, p.realTreasury || 0))) - 50;
    const maxFin = Math.max(1200, ...hist.map(p => Math.max(p.reportedTreasury || 0, p.realTreasury || 0))) + 100;
    drawSubChart(ctx, {
      x: 58, y: 26 + (chartH + gap) * 2, w: w - 82, h: chartH,
      title: showRealFin
        ? '③ 勘定奉行の報告帳簿（青） vs 実測・幕府金庫（赤：真実の残高！）'
        : '③ 幕府財政推移（勘定奉行の報告値 ※強欲な奉行は粉飾します）',
      hist,
      series: showRealFin
        ? [{ key: 'reportedTreasury', color: '#38bdf8', dash: [5, 4] }, { key: 'realTreasury', color: '#ef4444', dash: [] }]
        : [{ key: 'reportedTreasury', color: '#38bdf8', dash: [] }],
      minVal: minFin, maxVal: maxFin, decimals: 0
    });

    ctx.restore();
  }

  function drawSubChart(ctx, cfg) {
    const { x, y, w, h, title, hist, series, minVal, maxVal, decimals, safeBand } = cfg;
    ctx.fillStyle = '#172033';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    if (safeBand) {
      const yTop = y + h - ((safeBand.max - minVal) / (maxVal - minVal)) * h;
      const yBot = y + h - ((safeBand.min - minVal) / (maxVal - minVal)) * h;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(x, yTop, w, yBot - yTop);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText(title, x, y - 7);

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 3; i++) {
      const val = minVal + (maxVal - minVal) * (1 - i / 3);
      const gy = y + (h * i) / 3;
      ctx.fillText(decimals ? val.toFixed(decimals) : String(Math.round(val)), x - 6, gy + 3);
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
      ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }

    for (const s of series) {
      ctx.beginPath();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.dash.length ? 1.8 : 2.4;
      ctx.setLineDash(s.dash);
      hist.forEach((pt, idx) => {
        const px = x + (idx / Math.max(1, hist.length - 1)) * w;
        const norm = Math.max(0, Math.min(1, (pt[s.key] - minVal) / (maxVal - minVal)));
        const py = y + h - norm * h;
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(hist[0].label, x + 2, y + h + 12);
    ctx.textAlign = 'right';
    ctx.fillText(hist[hist.length - 1].label, x + w, y + h + 12);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hitTestNode(canvasX, canvasY) {
    for (let i = lastNodeRects.length - 1; i >= 0; i--) {
      const r = lastNodeRects[i];
      if (canvasX >= r.x && canvasX <= r.x + r.w && canvasY >= r.y && canvasY <= r.y + r.h) return r.id;
    }
    return null;
  }

  function resetViewCache() {
    dispPosMap = {};
    lastNodeRects = [];
  }

  return { renderOrgChart, renderEconomyGraph, hitTestNode, resetViewCache };
})();
window.GameRender = GameRender;
