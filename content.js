"use strict";
 
// ─────────────────────────────────────────────────────────────────────────────
// Seletores CSS cosméticos derivados da EasyList / uBlock para YouTube
// Esses seletores escondem elementos de anúncio que passam pelo bloqueio de rede.
// Referência: https://github.com/uBlockOrigin/uAssets/blob/master/filters/annoyances-cookies.txt
// ─────────────────────────────────────────────────────────────────────────────
 
const EASYLIST_COSMETIC_SELECTORS = [
  // Slots de anúncio genéricos do YouTube
  "ytd-ad-slot-renderer",
  "ytd-in-feed-ad-layout-renderer",
  "ytd-promoted-sparkles-web-renderer",
  "ytd-promoted-video-renderer",
  "ytd-search-pyv-renderer",
  "ytd-action-companion-ad-renderer",
  "ytd-display-ad-renderer",
  "ytd-companion-slot-renderer",
  "ytd-compact-promoted-item-renderer",
  "ytd-banner-promo-renderer",
  "ytd-statement-banner-renderer",
  "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
  "ytd-rich-item-renderer:has(ytd-in-feed-ad-layout-renderer)",
 
  // Masthead (banner do topo)
  "#masthead-ad",
  "ytd-masthead-ad-v4-renderer",
  "ytd-masthead-ad-v3-renderer",
 
  // Player ads
  ".ytp-ad-overlay-container",
  ".ytp-ad-text-overlay",
  ".ytp-ad-image-overlay",
  ".ytp-ad-progress",
  ".ytp-ad-progress-list",
  "ytd-player-legacy-desktop-watch-ads-renderer",
 
  // Painel de anúncios na lateral/abaixo do player
  'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
  "#offer-module",
 
  // Promoções nos resultados de busca
  ".ytd-search-pyv-renderer",
  'ytd-shelf-renderer[class*="promoted"]',
 
  // Anúncios na página de vídeo (below the fold)
  "#movie_player .ad-showing .ytp-chrome-top",
 
  // Pop-ups e overlays de anúncio
  ".ytd-mealbar-promo-renderer",
  "ytd-mealbar-promo-renderer",
 
  // Anúncios em playlists e mixes
  "ytd-hero-playlist-thumbnail-renderer:has(a[href*='ads'])",
 
  // Rastreadores visuais de viewability
  ".GoogleActiveViewElement",
  ".GoogleActiveViewInnerContainer",
 
  // Rejeitar/fechar prompts de YouTube Premium intrometidos
  "ytd-popup-container:has(yt-upsell-dialog-renderer)",
  "tp-yt-paper-dialog:has(yt-upsell-dialog-renderer)",
  "#email-promo-dialog"
];
 
// ─────────────────────────────────────────────────────────────────────────────
// Seletores para ocultar Shorts
// ─────────────────────────────────────────────────────────────────────────────
 
const SHORTS_SELECTORS = [
  'a[title="Shorts"]',
  'a[href="/shorts"]',
  'ytd-rich-shelf-renderer[is-shorts]',
  'ytd-reel-shelf-renderer',
  'ytm-reel-shelf-renderer',
  '[overlay-style="SHORTS"]',
  'ytd-guide-entry-renderer:has(a[href="/shorts"])',
  'ytd-mini-guide-entry-renderer:has(a[href="/shorts"])'
];
 
// ─────────────────────────────────────────────────────────────────────────────
// Injeção de CSS cosmético (mais eficiente que manipulação via JS para estáticos)
// ─────────────────────────────────────────────────────────────────────────────
 
const injectCosmeticCSS = () => {
  const allSelectors = [...EASYLIST_COSMETIC_SELECTORS, ...SHORTS_SELECTORS];
  const style = document.createElement("style");
  style.id = "focustube-cosmetic";
  style.textContent = allSelectors.join(",\n") + " { display: none !important; }";
 
  // Evita injetar duas vezes
  if (!document.getElementById("focustube-cosmetic")) {
    (document.head || document.documentElement).appendChild(style);
  }
};
 
// ─────────────────────────────────────────────────────────────────────────────
// Bloqueio de URL de Shorts
// ─────────────────────────────────────────────────────────────────────────────
 
const blockShortsUrl = () => {
  if (window.location.pathname.startsWith("/shorts/")) {
    window.location.replace("https://www.youtube.com");
  }
};
 
// ─────────────────────────────────────────────────────────────────────────────
// Remoção de anúncios em vídeo (que não podem ser bloqueados via rede)
// ─────────────────────────────────────────────────────────────────────────────
 
// Seletores do botão de pular — YouTube muda esses nomes com frequência
const SKIP_BUTTON_SELECTORS = [
  ".ytp-ad-skip-button",
  ".ytp-ad-skip-button-modern",
  ".ytp-skip-ad-button",
  ".ytp-ad-skip-button-slot button",
  "[class*='skip-button']"
].join(", ");
 
const handleVideoAds = () => {
  // 1. Tenta clicar no botão de pular
  const skipBtn = document.querySelector(SKIP_BUTTON_SELECTORS);
  if (skipBtn) {
    skipBtn.click();
    return;
  }
 
  // 2. Anúncio rolando e não pode ser pulado → muta + acelera ao máximo
  const adPlaying = document.querySelector(".ad-showing");
  if (adPlaying) {
    const video = document.querySelector("video");
    if (video) {
      video.muted = true;
      // Vai para o fim do anúncio diretamente se soubermos a duração
      if (video.duration && isFinite(video.duration)) {
        video.currentTime = video.duration;
      } else if (video.playbackRate < 16) {
        video.playbackRate = 16;
      }
    }
  }
};
 
// ─────────────────────────────────────────────────────────────────────────────
// Polling dedicado para anúncios em vídeo
// Roda a cada 300ms independente do MutationObserver.
// Mais reativo que esperar mutações, já que o player do YouTube
// manipula o DOM internamente sem sempre disparar observers externos.
// ─────────────────────────────────────────────────────────────────────────────
 
const startAdPolling = () => {
  setInterval(() => {
    handleVideoAds();
  }, 300);
};
 
// ─────────────────────────────────────────────────────────────────────────────
// Remoção dinâmica via DOM (para elementos carregados depois do CSS cosmético)
// ─────────────────────────────────────────────────────────────────────────────
 
const removeDynamicElements = () => {
  const allSelectors = [...EASYLIST_COSMETIC_SELECTORS, ...SHORTS_SELECTORS];
 
  allSelectors.forEach(selector => {
    try {
      document.querySelectorAll(selector).forEach(el => {
        if (el.style.display !== "none") el.style.display = "none";
      });
    } catch {
      // Seletor inválido no browser atual (ex: :has() em versões antigas)
    }
  });
};
 
// ─────────────────────────────────────────────────────────────────────────────
// MutationObserver — monitora mudanças no DOM do YouTube (SPA)
// ─────────────────────────────────────────────────────────────────────────────
 
let debounceTimer = null;
 
const observer = new MutationObserver(() => {
  // Debounce para não travar a página com chamadas excessivas
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    blockShortsUrl();
    handleVideoAds();
    removeDynamicElements();
  }, 50);
});
 
// ─────────────────────────────────────────────────────────────────────────────
// Inicialização
// ─────────────────────────────────────────────────────────────────────────────
 
const init = () => {
  // CSS cosmético imediato (antes do DOM renderizar)
  injectCosmeticCSS();
 
  // Bloqueia Shorts na URL atual
  blockShortsUrl();
 
  // Inicia polling dedicado para anúncios em vídeo (independe do MutationObserver)
  startAdPolling();
 
  // Inicia a observação do DOM para lidar com o YouTube como SPA
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
};
 
init();