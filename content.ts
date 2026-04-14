// Redireciona o usuário para a página inicial se ele acessar um link /shorts/
const blockShortsUrl = (): void => {
    if (window.location.pathname.startsWith('/shorts/')) {
        window.location.replace('https://www.youtube.com');
    }
};

// Remove os elementos visuais dos Shorts usando seletores CSS
const hideShortsElements = (): void => {
    // Esses seletores são baseados na estrutura atual do YouTube. 
    // Se o YouTube atualizar o layout, esses seletores podem precisar de ajustes.
    const selectors: string[] = [
        'a[title="Shorts"]', // Botão "Shorts" no menu lateral
        'ytd-rich-shelf-renderer[is-shorts]', // Prateleira de Shorts na página inicial
        'ytd-reel-shelf-renderer', // Outro formato de prateleira de Shorts
        'ytm-reel-shelf-renderer', // Prateleira na versão mobile
        '[overlay-style="SHORTS"]' // Ícone/overlay em thumbnails misturados
    ];

    selectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            const htmlElement = element as HTMLElement;
            // Só altera se ainda não estiver oculto para poupar processamento
            if (htmlElement.style.display !== 'none') {
                htmlElement.style.display = 'none';
            }
        });
    });
};

// Cria um observador para monitorar mudanças na página (já que o YouTube carrega coisas dinamicamente)
const observer = new MutationObserver(() => {
    blockShortsUrl();
    hideShortsElements();
});

// Inicia a extensão
const init = (): void => {
    blockShortsUrl();
    
    // Observa todo o documento em busca de novos nós sendo adicionados
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });
};

init();