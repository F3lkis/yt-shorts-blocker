// Bloqueia o acesso direto a URLs de Shorts e redireciona para a página inicial do YouTube
const blockShortsUrl = (): void => {
    if (window.location.pathname.startsWith('/shorts/')) {
        window.location.replace('https://www.youtube.com');
    }
};
// Esconde elementos relacionados a Shorts na interface do YouTube
const hideShortsElements = (): void => {
    const selectors: string[] = [
        'a[title="Shorts"]',
        'ytd-rich-shelf-renderer[is-shorts]',
        'ytd-reel-shelf-renderer',
        'ytm-reel-shelf-renderer',
        '[overlay-style="SHORTS"]'
    ];

    selectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            const htmlElement = element as HTMLElement;
            if (htmlElement.style.display !== 'none') {
                htmlElement.style.display = 'none';
            }
        });
    });
};

// Remove anúncios estáticos, clica no botão "Pular Anúncio" e lida com anúncios em vídeo que não podem ser pulados
const removeAds = (): void => {
    // 1. Esconde banners e anúncios estáticos pela página
    const adBanners: string[] = [
        'ytd-ad-slot-renderer',
        'ytd-banner-promo-renderer',
        'ytd-promoted-sparkles-web-renderer',
        '#masthead-ad',
        '.ytd-in-feed-ad-layout-renderer',
        'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]'
    ];

    adBanners.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            const htmlElement = element as HTMLElement;
            if (htmlElement.style.display !== 'none') {
                htmlElement.style.display = 'none';
            }
        });
    });

    // 2. Clica automaticamente no botão "Pular Anúncio"
    const skipButtons = document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern');
    if (skipButtons.length > 0) {
        (skipButtons[0] as HTMLElement).click();
    }

    // 3. Lida com anúncios em vídeo que não podem ser pulados
    // Se o elemento overlay de anúncio existir, o anúncio está rodando
    const isAdPlaying = document.querySelector('.ad-showing'); 
    if (isAdPlaying) {
        const videoElement = document.querySelector('video.html5-main-video') as HTMLVideoElement | null;
        if (videoElement) {
            // Muta o som e acelera o vídeo para o limite máximo permitido pelo navegador (geralmente 16x)
            videoElement.muted = true;
            if (videoElement.playbackRate < 10) {
                videoElement.playbackRate = 16;
            }
        }
    }
};

// Observa mudanças no DOM para aplicar as funções de bloqueio e remoção de anúncios em tempo real
const observer = new MutationObserver(() => {
    blockShortsUrl();
    hideShortsElements();
    removeAds();
});

const init = (): void => {
    blockShortsUrl();
    
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });
};

init();