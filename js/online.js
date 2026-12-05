// オンライン機能モジュール（GA4 アクセス解析 ＆ GoogleスプレッドシートGAS 歴代大老番付）
// ※ 未設定（空文字）のままでもエラーゼロで通常プレイ・オフライン動作します。
const GameOnline = (() => {
  // =========================================================================
  // ★ 公開設定：ここにご自身の ID / URL を貼り付けて push すると即稼働します
  //   詳しい手順は docs/ONLINE_SETUP.md を参照してください。
  // =========================================================================
  const ONLINE_CONFIG = {
    // Google Analytics 4 の測定 ID（例: 'G-XXXXXXXXXX'）
    GA4_MEASUREMENT_ID: 'G-2J4BFZKNMB',
    // Google Apps Script（ウェブアプリ）の公開 URL（例: 'https://script.google.com/macros/s/xxxx/exec'）
    RANKING_API_URL: 'https://script.google.com/macros/s/AKfycbxTzAt7oHSt3a-JTNpJuUpNUpNx7VkDkWcXIyjK4OqzfXuBnol1FBH3OG88Je3RxJYG/exec',
    // 公開URL（Xシェア文言などに使用）
    GAME_URL: 'https://mor826.github.io/taisei_ringi/'
  };

  const STORAGE_NAME_KEY = 'taisei_ringi_player_name_v1';
  const STORAGE_CLIENT_KEY = 'taisei_ringi_client_id_v1';
  const submittedRuns = new Set();
  let analyticsInitialized = false;

  // ブラウザのローカルファイル起動（file://）か判定
  function isWebOrigin() {
    return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
  }

  // 簡易匿名クライアントID（同一ブラウザでの自分の記録ハイライト＆連投防止用）
  function getClientId() {
    try {
      let cid = localStorage.getItem(STORAGE_CLIENT_KEY);
      if (!cid) {
        cid = 't_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem(STORAGE_CLIENT_KEY, cid);
      }
      return cid;
    } catch (e) {
      return 't_anon';
    }
  }

  // プレイヤー名（大老名）の保存・取得
  function getSavedPlayerName() {
    try {
      return localStorage.getItem(STORAGE_NAME_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function savePlayerName(name) {
    try {
      localStorage.setItem(STORAGE_NAME_KEY, String(name || '').trim().slice(0, 14));
    } catch (e) {}
  }

  // =========================================================================
  // 1. Google Analytics 4（GA4）動的初期化 ＆ イベント送信
  // =========================================================================
  function isAnalyticsEnabled() {
    return isWebOrigin() && /^G-[A-Z0-9]+$/i.test(ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim());
  }

  function initAnalytics() {
    if (analyticsInitialized || !isAnalyticsEnabled()) return;
    analyticsInitialized = true;
    const id = ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim();
    try {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { anonymize_ip: true });

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(script);
    } catch (e) {
      // ブロッカー等で読み込めなくてもゲーム進行に影響させない
    }
  }

  function trackEvent(eventName, params = {}) {
    if (!analyticsInitialized || typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, params);
    } catch (e) {}
  }

  // =========================================================================
  // 2. オンライン番付（Google Apps Script + スプレッドシート）
  // =========================================================================
  function isRankingEnabled() {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(ONLINE_CONFIG.RANKING_API_URL.trim());
  }

  function fetchWithTimeout(url, options = {}, timeoutMs = 9000) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const opts = controller ? { ...options, signal: controller.signal } : options;
    return fetch(url, opts).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  // ランキング一覧取得（TOP N ＋ エンディング統計）
  async function fetchRanking(limit = 20) {
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured', items: [], stats: null };
    }
    const base = ONLINE_CONFIG.RANKING_API_URL.trim();
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}action=list&limit=${encodeURIComponent(limit)}&cid=${encodeURIComponent(getClientId())}&_t=${Date.now()}`;
    try {
      const res = await fetchWithTimeout(url, { method: 'GET', mode: 'cors', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: data?.error || 'api_error', items: [], stats: null };
      }
      return {
        ok: true,
        items: Array.isArray(data.items) ? data.items : [],
        stats: data.stats || null
      };
    } catch (err) {
      return { ok: false, reason: err?.name === 'AbortError' ? 'timeout' : 'network', items: [], stats: null };
    }
  }

  // スコア登録（GAS の CORS プリフライトを避けるため Content-Type: text/plain で JSON 送信）
  async function submitScore(payload) {
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured' };
    }
    const runId = payload.runId || '';
    if (runId && submittedRuns.has(runId)) {
      return { ok: false, reason: 'already_submitted' };
    }

    const cleanName = String(payload.name || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 14) || '名無しの大老';
    savePlayerName(cleanName);

    const body = {
      action: 'submit',
      name: cleanName,
      score: Math.max(0, Math.min(7000, Math.round(Number(payload.score) || 0))),
      rank: String(payload.rank || '').slice(0, 48),
      polity: String(payload.polity || '').slice(0, 48),
      year: Math.max(1840, Math.min(1870, Math.round(Number(payload.year) || 1840))),
      survived: !!payload.survived,
      villain: String(payload.villain || '').slice(0, 48),
      clientId: getClientId()
    };

    try {
      const res = await fetchWithTimeout(ONLINE_CONFIG.RANKING_API_URL.trim(), {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      }, 10000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: data?.error || 'api_error' };
      }
      if (runId) submittedRuns.add(runId);
      trackEvent('ranking_submit', {
        polity: body.polity,
        score: body.score,
        survived: body.survived ? 1 : 0
      });
      return {
        ok: true,
        rankPosition: data.rankPosition || null,
        totalEntries: data.totalEntries || null,
        items: Array.isArray(data.items) ? data.items : null
      };
    } catch (err) {
      return { ok: false, reason: err?.name === 'AbortError' ? 'timeout' : 'network' };
    }
  }

  function isRunSubmitted(runId) {
    return !!runId && submittedRuns.has(runId);
  }

  function formatDate(val) {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}/${m}/${day}`;
  }

  return {
    CONFIG: ONLINE_CONFIG,
    initAnalytics,
    trackEvent,
    isAnalyticsEnabled,
    isRankingEnabled,
    getClientId,
    getSavedPlayerName,
    savePlayerName,
    fetchRanking,
    submitScore,
    isRunSubmitted,
    formatDate
  };
})();
window.GameOnline = GameOnline;
