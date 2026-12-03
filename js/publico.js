/**
 * Elos - Módulo de Interatividade das Páginas Públicas (Home, Vitrine e Perfil Público)
 */
(function () {
    'use strict';

    function extrairNumero(texto) {
        if (!texto) return 0;
        const limpo = texto.replace(/[^\d,.-]/g, '').replace(',', '.');
        return parseFloat(limpo) || 0;
    }

    function configurarVitrine() {
        const grid = document.querySelector('.providers-grid');
        if (!grid) return;

        const searchForm = document.querySelector('.search-form');
        const searchInput = document.getElementById('busca-vitrine');
        const sortSelect = document.getElementById('ordenar');
        const clearBtn = document.querySelector('.filters-clear');
        const applyPriceBtn = document.querySelector('.btn-apply-price');
        const minInput = document.getElementById('preco-min');
        const maxInput = document.getElementById('preco-max');
        const checkboxes = Array.from(document.querySelectorAll('.filter-checkbox'));
        const metaStrong = document.querySelector('.search-meta span strong');

        const cardsOriginais = Array.from(grid.querySelectorAll('.provider-card'));
        const totalInicialTexto = metaStrong ? metaStrong.textContent : '';

        // Lê parâmetro ?q= da URL quando vindo da Home ou breadcrumb
        const params = new URLSearchParams(window.location.search);
        const queryInicial = params.get('q');
        if (queryInicial !== null && searchInput) {
            searchInput.value = queryInicial;
        }

        let filtroAlteradoPeloUsuario = Boolean(queryInicial !== null);

        function obterMetadadosCard(card) {
            const nome = (card.querySelector('.provider-name') || {}).textContent || '';
            const meta = (card.querySelector('.provider-meta') || {}).textContent || '';
            const bio = (card.querySelector('.provider-bio') || {}).textContent || '';
            const ratingBadge = card.querySelector('.rating-badge');
            const notaTexto = ratingBadge ? (ratingBadge.querySelector('span') || {}).textContent : '0';
            const avaliacoesTexto = ratingBadge ? (ratingBadge.querySelector('.reviews-count') || {}).textContent : '0';
            const precoTexto = (card.querySelector('.price-value') || {}).textContent || '0';

            return {
                card,
                textoCompleto: `${nome} ${meta} ${bio}`.toLowerCase(),
                nota: extrairNumero(notaTexto),
                avaliacoes: parseInt((avaliacoesTexto || '').replace(/\D/g, ''), 10) || 0,
                preco: extrairNumero(precoTexto),
                validado: Boolean(card.querySelector('.badge-validated')),
                pj: Boolean(card.querySelector('.badge-pj'))
            };
        }

        const dadosCards = cardsOriginais.map(obterMetadadosCard);

        let emptyState = grid.parentElement.querySelector('.elos-empty-results');
        if (!emptyState) {
            emptyState = document.createElement('p');
            emptyState.className = 'elos-empty-results hidden';
            emptyState.setAttribute('role', 'status');
            emptyState.style.padding = '32px 24px';
            emptyState.style.backgroundColor = '#FFFFFF';
            emptyState.style.borderRadius = '16px';
            emptyState.style.textAlign = 'center';
            emptyState.style.color = '#757575';
            emptyState.textContent = 'Nenhum profissional encontrado para os filtros selecionados.';
            grid.insertAdjacentElement('afterend', emptyState);
        }

        function aplicarFiltrosEOrdenacao() {
            const termo = (searchInput ? searchInput.value : '').trim().toLowerCase();
            const precoMin = minInput && minInput.value !== '' ? parseFloat(minInput.value) : null;
            const precoMax = maxInput && maxInput.value !== '' ? parseFloat(maxInput.value) : null;

            const notasMarcadas = checkboxes
                .filter((cb) => cb.name === 'avaliacaoMinima' && cb.checked)
                .map((cb) => parseFloat(cb.value));
            const menorNotaExigida = notasMarcadas.length > 0 ? Math.min(...notasMarcadas) : 0;

            const exigeValidado = checkboxes.some(
                (cb) => cb.name === 'tipoPerfil' && cb.value === 'validado' && cb.checked
            );
            const exigePJ = checkboxes.some(
                (cb) => cb.name === 'tipoPerfil' && cb.value === 'PJ' && cb.checked
            );

            const visiveis = dadosCards.filter((item) => {
                if (termo && !item.textoCompleto.includes(termo)) {
                    // Se "eletricista" estiver preenchido, todos os cards elétricos batem por cargo/bio
                    if (!(termo === 'eletricista' && item.textoCompleto.includes('eletro')) &&
                        !(termo === 'eletricista' && item.textoCompleto.includes('laudos'))) {
                        return false;
                    }
                }
                if (menorNotaExigida > 0 && item.nota < menorNotaExigida) return false;
                if (exigeValidado && !exigePJ && !item.validado && !item.pj) return false;
                if (exigePJ && !item.pj) return false;
                if (precoMin !== null && item.preco < precoMin) return false;
                if (precoMax !== null && item.preco > precoMax) return false;
                return true;
            });

            const criterio = sortSelect ? sortSelect.value : 'nota';
            visiveis.sort((a, b) => {
                if (criterio === 'menor-preco') return a.preco - b.preco;
                if (criterio === 'mais-avaliacoes') return b.avaliacoes - a.avaliacoes;
                return b.nota - a.nota || b.avaliacoes - a.avaliacoes;
            });

            dadosCards.forEach((item) => item.card.classList.add('hidden'));
            visiveis.forEach((item) => {
                item.card.classList.remove('hidden');
                grid.appendChild(item.card);
            });

            emptyState.classList.toggle('hidden', visiveis.length > 0);

            if (metaStrong) {
                if (!filtroAlteradoPeloUsuario && visiveis.length === cardsOriginais.length) {
                    metaStrong.textContent = totalInicialTexto;
                } else {
                    const qtd = visiveis.length;
                    metaStrong.textContent = `${qtd} ${qtd === 1 ? 'resultado' : 'resultados'}`;
                }
            }
        }

        if (searchForm) {
            searchForm.addEventListener('submit', (event) => {
                event.preventDefault();
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosEOrdenacao();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosEOrdenacao();
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', aplicarFiltrosEOrdenacao);
        }

        checkboxes.forEach((cb) => {
            cb.addEventListener('change', () => {
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosEOrdenacao();
            });
        });

        if (applyPriceBtn) {
            applyPriceBtn.addEventListener('click', () => {
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosEOrdenacao();
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                checkboxes.forEach((cb) => { cb.checked = false; });
                if (minInput) minInput.value = '';
                if (maxInput) maxInput.value = '';
                if (searchInput) searchInput.value = '';
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosEOrdenacao();
            });
        }

        aplicarFiltrosEOrdenacao();
    }

    document.addEventListener('DOMContentLoaded', () => {
        configurarVitrine();
    });
})();

