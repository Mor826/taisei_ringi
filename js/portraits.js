// 簡易SVGポートレート生成（出身家格＋学派＋人物IDから和風シルエット＆家紋バッジを生成）
const GamePortraits = (() => {
  function getSvg(official, size = 40) {
    if (!official) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><rect width="40" height="40" rx="6" fill="#1e293b"/><text x="20" y="25" text-anchor="middle" fill="#ef4444" font-size="16" font-weight="bold">空</text></svg>`;
    }
    const orig = GameData.ORIGINS[official.origin] || { color: '#475569' };
    const sch = GameData.SCHOOLS[official.school] || { color: '#64748b', badge: '儒' };
    const seed = official.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const skin = '#f3d5b5';
    const kimono = orig.color;
    const isKuge = official.origin === 'kuge';
    const isModern = official.school === 'eigaku' || official.school === 'futsugaku' || official.school === 'doitsugaku' || official.school === 'eifutsu' || official.school === 'rangaku';
    const hasBeard = (seed % 3 === 0) && (official.age || 30) >= 35;

    // 頭飾り（公家は烏帽子、洋学はザンギリ/洋帽風、武士は丁髷）
    let hairSvg = '';
    if (isKuge) {
      hairSvg = `<path d="M13 13 L16 4 L24 4 L27 13 Z" fill="#1e1b4b" stroke="#c084fc" stroke-width="0.8"/>`;
    } else if (isModern) {
      hairSvg = `<path d="M12 15 Q20 7 28 15 L27 12 Q20 5 13 12 Z" fill="#1e293b"/>`;
    } else {
      hairSvg = `<path d="M13 14 Q20 9 27 14 Z" fill="#0f172a"/><rect x="18" y="6" width="4" height="5" rx="1.5" fill="#0f172a"/>`;
    }

    return `
      <svg width="${size}" height="${size}" viewBox="0 0 40 40" style="border-radius:6px;flex-shrink:0;border:1px solid ${orig.color}">
        <rect width="40" height="40" fill="#0f172a"/>
        <circle cx="20" cy="20" r="18" fill="${orig.color}" opacity="0.18"/>
        <!-- 胴体・羽織 -->
        <path d="M6 40 Q10 27 20 27 Q30 27 34 40 Z" fill="${kimono}"/>
        <path d="M16 27 L20 35 L24 27 Z" fill="#f8fafc" opacity="0.85"/>
        <!-- 顔 -->
        <circle cx="20" cy="18" r="7.2" fill="${skin}"/>
        ${hairSvg}
        <!-- 目・眉 -->
        <circle cx="17.5" cy="18" r="1" fill="#0f172a"/>
        <circle cx="22.5" cy="18" r="1" fill="#0f172a"/>
        <path d="M16 15.8 L19 16.2 M21 16.2 L24 15.8" stroke="#1e293b" stroke-width="0.9"/>
        ${hasBeard ? `<path d="M16 21.5 Q20 24.5 24 21.5" stroke="#334155" stroke-width="1.4" fill="none"/>` : `<path d="M18 21.5 Q20 22.5 22 21.5" stroke="#7c2d12" stroke-width="0.9" fill="none"/>`}
        <!-- 右下の学派バッジ -->
        <circle cx="33" cy="33" r="6.5" fill="${sch.color}" stroke="#0f172a" stroke-width="1"/>
        <text x="33" y="36" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">${sch.badge}</text>
      </svg>
    `;
  }

  return { getSvg };
})();
window.GamePortraits = GamePortraits;
