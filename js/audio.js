// Web Audio API プロシージャルBGM＆SEエンジン（時代連動：江戸陰旋法 → 黒船動乱 → 明治文明開化 / 評定所推理）
const GameAudio = (() => {
  let ctx = null;
  let audioMode = 'all'; // 'all' | 'se_only' | 'mute'
  let currentBgm = null; // 'edo' | 'crisis' | 'modern' | 'council' | null
  let bgmTimer = null;
  let stepIdx = 0;

  function ensureCtx() {
    if (audioMode === 'mute') return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // 基本トーン（エンベロープ付き）
  function playTone(freq, duration, type = 'sine', vol = 0.07, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ノイズバースト（和紙・スネア・太鼓アタック用）
  function playNoise(duration, filterFreq = 1200, vol = 0.04, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  // === SE（効果音） ===
  // 印鑑・決裁（ポンッ＋和紙）
  function playStamp() {
    playNoise(0.04, 1800, 0.03, 0);
    playTone(170, 0.08, 'triangle', 0.13, 0, 95);
    playTone(110, 0.09, 'sine', 0.10, 0.02, 70);
  }

  // 和紙・帳票めくり
  function playPaper() {
    playNoise(0.07, 2600, 0.035, 0);
  }

  // 拍子木（カンッ！カンッ！— 評定所・号外・開国宣言）
  function playHyoshigi() {
    playTone(1480, 0.07, 'square', 0.06, 0, 1320);
    playNoise(0.03, 3200, 0.05, 0);
    playTone(1520, 0.08, 'square', 0.06, 0.16, 1360);
    playNoise(0.03, 3200, 0.05, 0.16);
  }

  // 大太鼓（ドォン！— 黒船・暗殺・内戦警報）
  function playTaiko() {
    playTone(108, 0.36, 'sine', 0.18, 0, 48);
    playTone(145, 0.18, 'triangle', 0.10, 0, 62);
    playNoise(0.08, 420, 0.07, 0);
  }

  // バイパス新設・殖産・装備刷新
  function playBuild() {
    playTone(293.7, 0.10, 'triangle', 0.09, 0);
    playTone(392.0, 0.10, 'triangle', 0.09, 0.07);
    playTone(440.0, 0.12, 'triangle', 0.10, 0.14);
    playTone(587.3, 0.22, 'sine', 0.10, 0.21);
  }

  // 方針成功・人狼摘発・帰国覚醒
  function playSuccess() {
    playTone(523.25, 0.10, 'sine', 0.09, 0);
    playTone(659.25, 0.10, 'sine', 0.09, 0.08);
    playTone(783.99, 0.12, 'sine', 0.10, 0.16);
    playTone(1046.5, 0.28, 'triangle', 0.09, 0.24);
  }

  // 電信モールス音（ポーズ解放後）
  function playMorse() {
    playTone(880, 0.05, 'sine', 0.06, 0);
    playTone(880, 0.13, 'sine', 0.06, 0.08);
    playTone(880, 0.05, 'sine', 0.06, 0.24);
  }

  // 警告・半曲解
  function playWarning() {
    playTone(310, 0.12, 'sawtooth', 0.045, 0);
    playTone(255, 0.18, 'sawtooth', 0.045, 0.11);
  }

  // 緊急警報（大太鼓＋警告）
  function playAlert() {
    playTaiko();
    playTone(130, 0.24, 'sawtooth', 0.06, 0.14, 98);
  }

  // ★幕末・和風ファンファーレ（意図通り・一件落着！：拍子木＋大太鼓＋三味線ヨナ抜き上昇＋篠笛！）
  function playKabukiFanfare() {
    // カッ・カッ！（拍子木）
    playTone(1520, 0.05, 'square', 0.055, 0, 1380);
    playNoise(0.025, 3400, 0.045, 0);
    playTone(1580, 0.06, 'square', 0.06, 0.11, 1420);
    playNoise(0.025, 3400, 0.045, 0.11);
    // ドォン！（大太鼓）
    playTone(112, 0.42, 'sine', 0.18, 0.18, 50);
    playNoise(0.08, 460, 0.07, 0.18);
    // ペン・ペン・ペン・ペーン！（三味線風ヨナ抜き長調上昇：D4, E4, G4, A4, D5）
    playTone(293.7, 0.09, 'sawtooth', 0.055, 0.22);
    playTone(329.6, 0.09, 'sawtooth', 0.055, 0.30);
    playTone(392.0, 0.09, 'sawtooth', 0.060, 0.38);
    playTone(440.0, 0.10, 'sawtooth', 0.065, 0.46);
    playTone(587.3, 0.38, 'triangle', 0.11, 0.54);
    // ピーヒャラ〜！（篠笛の高音ロングトーン）
    playTone(880.0, 0.14, 'sine', 0.065, 0.46, 920);
    playTone(1174.7, 0.46, 'sine', 0.08, 0.56, 1185);
  }

  // ★19C曲解・小粋な三味線オチ（ポンッ・テケテン♪）
  function playShamisenOchi() {
    // 小鼓（ポンッ！）
    playTone(260, 0.09, 'triangle', 0.11, 0, 175);
    // 三味線オチ（G4 → A4 → Bb4 → G4）
    playTone(392.0, 0.08, 'sawtooth', 0.055, 0.12);
    playTone(440.0, 0.08, 'sawtooth', 0.055, 0.21);
    playTone(466.2, 0.10, 'sawtooth', 0.055, 0.30);
    playTone(392.0, 0.24, 'triangle', 0.08, 0.40, 382);
  }

  // ★木のブランコ大曲解（カーン！ ベベベン…ドヨヨ〜ン！）
  function playBlancoFail() {
    // 拍子木単発（カーン！）
    playTone(1480, 0.07, 'square', 0.055, 0, 1300);
    playNoise(0.03, 3000, 0.04, 0);
    // 三味線急降下（E4 → Eb4 → D4 → Bb3）
    playTone(329.6, 0.09, 'sawtooth', 0.055, 0.12);
    playTone(311.1, 0.09, 'sawtooth', 0.055, 0.21);
    playTone(293.7, 0.10, 'sawtooth', 0.055, 0.30);
    playTone(233.1, 0.28, 'sawtooth', 0.060, 0.40, 210);
    // ズッコケ和太鼓
    playTone(115, 0.38, 'sine', 0.16, 0.40, 42);
  }

  // === 時代連動プロシージャルBGM ===
  const BGM_PATTERNS = {
    // 江戸鎖国（都節音階：D4, Eb4, G4, A4, Bb4, D5）
    edo: {
      intervalMs: 420,
      melody: [293.7, 0, 311.1, 392.0, 440.0, 0, 392.0, 311.1, 293.7, 0, 440.0, 466.2, 587.3, 0, 440.0, 0],
      bass:   [146.8, 0, 0, 0, 146.8, 0, 0, 0, 116.5, 0, 0, 0, 110.0, 0, 0, 0],
      wave: 'triangle', vol: 0.055
    },
    // 黒船・幕末動乱（緊迫の和太鼓＋三味線風高速パルス）
    crisis: {
      intervalMs: 250,
      melody: [293.7, 311.1, 440.0, 0, 466.2, 440.0, 392.0, 0, 293.7, 392.0, 466.2, 587.3, 466.2, 440.0, 311.1, 0],
      bass:   [146.8, 0, 146.8, 0, 116.5, 0, 116.5, 0, 130.8, 0, 130.8, 0, 110.0, 0, 146.8, 0],
      wave: 'sawtooth', vol: 0.040
    },
    // 明治・文明開化（ヨナ抜き長調マーチ：C4, D4, E4, G4, A4, C5）
    modern: {
      intervalMs: 280,
      melody: [523.3, 0, 440.0, 392.0, 329.6, 392.0, 523.3, 0, 587.3, 523.3, 440.0, 392.0, 329.6, 293.7, 261.6, 0],
      bass:   [130.8, 0, 196.0, 0, 130.8, 0, 196.0, 0, 174.6, 0, 130.8, 0, 196.0, 0, 130.8, 0],
      wave: 'triangle', vol: 0.050
    },
    // 年末・評定所（静かな人狼・推理タイム）
    council: {
      intervalMs: 520,
      melody: [220.0, 0, 0, 261.6, 0, 246.9, 0, 0, 220.0, 0, 329.6, 0, 293.7, 0, 0, 0],
      bass:   [110.0, 0, 0, 0, 98.0, 0, 0, 0, 110.0, 0, 0, 0, 82.4, 0, 0, 0],
      wave: 'sine', vol: 0.048
    }
  };

  function tickBgm() {
    if (audioMode !== 'all' || !currentBgm || (typeof document !== 'undefined' && document.hidden)) return;
    const pat = BGM_PATTERNS[currentBgm];
    if (!pat) return;
    const i = stepIdx % pat.melody.length;
    stepIdx++;

    const m = pat.melody[i];
    const b = pat.bass[i];
    if (m > 0) playTone(m, pat.intervalMs / 1000 * 0.9, pat.wave, pat.vol, 0);
    if (b > 0) playTone(b, pat.intervalMs / 1000 * 1.4, 'sine', pat.vol * 1.2, 0);

    // リズム装飾（危機時は太鼓、近代時は軽快マーチスネア）
    if (currentBgm === 'crisis' && (i % 4 === 0 || i === 14)) {
      playTone(95, 0.12, 'sine', 0.055, 0, 52);
    } else if (currentBgm === 'modern' && (i % 2 === 1)) {
      playNoise(0.03, 2400, 0.015, 0);
    } else if (currentBgm === 'edo' && i === 0) {
      playTone(88, 0.22, 'sine', 0.04, 0, 55);
    }
  }

  function setBgmMode(mode) {
    if (currentBgm === mode) return;
    currentBgm = mode;
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    if (!mode || audioMode !== 'all') return;
    stepIdx = 0;
    const pat = BGM_PATTERNS[mode];
    if (pat) {
      bgmTimer = setInterval(tickBgm, pat.intervalMs);
    }
  }

  // 音量モード切替：全ON(🔊) → SEのみ(🔉) → 全消音(🔇)
  function cycleAudioMode() {
    if (audioMode === 'all') {
      audioMode = 'se_only';
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    } else if (audioMode === 'se_only') {
      audioMode = 'mute';
    } else {
      audioMode = 'all';
      if (currentBgm) {
        const pat = BGM_PATTERNS[currentBgm];
        if (pat) bgmTimer = setInterval(tickBgm, pat.intervalMs);
      }
    }
    return audioMode;
  }

  return {
    playStamp, playPaper, playHyoshigi, playTaiko, playBuild,
    playSuccess, playMorse, playWarning, playAlert,
    playKabukiFanfare, playShamisenOchi, playBlancoFail,
    setBgmMode, cycleAudioMode
  };
})();
window.GameAudio = GameAudio;
