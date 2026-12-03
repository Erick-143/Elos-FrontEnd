/**
 * Elos - Módulo de Interatividade das Páginas Públicas (Home, Vitrine e Perfil Público)
 * Integrado com catalogo-microsservice (/vitrine, /categorias, /portfolio/prestador/{id})
 * e reputacao-microsservice (/reputacao/{id}).
 */
(function (global) {
    'use strict';

    function extrairNumero(texto) {
        if (!texto) return 0;
        const limpo = texto.replace(/[^\d,.-]/g, '').replace(',', '.');
        return parseFloat(limpo) || 0;
    }

    function formatarMoeda(valor) {
        const num = Number(valor) || 0;
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
    }

    function obterIniciais(texto) {
        const partes = (texto || 'PR').trim().split(/\s+/);
        if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    }

    function criarCardVitrineApi(item, index) {
        const classesAvatar = ['avatar-dark-purple', 'avatar-soft-lavender', 'avatar-yellow', 'avatar-navy'];
        const classeAvatar = classesAvatar[index % classesAvatar.length];
        const nota = item.media != null ? Number(item.media).toFixed(1) : '5.0';
        const totalAvaliacoes = item.total != null ? item.total : 0;
        const titulo = item.cidade ? `Prestador #${item.idPrestador} — ${item.cidade}` : `Prestador #${item.idPrestador}`;
        const local = [item.cidade, item.regiao].filter(Boolean).join(' • ') || 'Atendimento local';
        const valorFormatado = item.menorValor != null ? formatarMoeda(item.menorValor) : 'Sob consulta';

        const article = document.createElement('article');
        article.className = 'provider-card';

        const topWrapper = document.createElement('div');
        const cardTop = document.createElement('div');
        cardTop.className = 'provider-card-top';

        const avatar = document.createElement('div');
        avatar.className = `provider-avatar ${classeAvatar}`;
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = obterIniciais(item.cidade || `P${item.idPrestador}`);

        const ratingBadge = document.createElement('div');
        ratingBadge.className = 'rating-badge';
        const starSpan = document.createElement('span');
        starSpan.textContent = `★ ${nota}`;
        const countSpan = document.createElement('span');
        countSpan.className = 'reviews-count';
        countSpan.textContent = `(${totalAvaliacoes})`;
        ratingBadge.appendChild(starSpan);
        ratingBadge.appendChild(countSpan);

        cardTop.appendChild(avatar);
        cardTop.appendChild(ratingBadge);

        const h3 = document.createElement('h3');
        h3.className = 'provider-name';
        h3.textContent = titulo;

        const meta = document.createElement('div');
        meta.className = 'provider-meta';
        const localSpan = document.createElement('span');
        localSpan.textContent = local;
        const dotSpan = document.createElement('span');
        dotSpan.className = 'meta-dot';
        dotSpan.textContent = '•';
        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'badge-validated';
        badgeSpan.textContent = '✓ Validado';
        meta.appendChild(localSpan);
        meta.appendChild(dotSpan);
        meta.appendChild(badgeSpan);

        const bio = document.createElement('p');
        bio.className = 'provider-bio';
        bio.textContent = item.descricao || 'Profissional verificado disponível para atendimento na plataforma Elos.';

        topWrapper.appendChild(cardTop);
        topWrapper.appendChild(h3);
        topWrapper.appendChild(meta);
        topWrapper.appendChild(bio);

        const footer = document.createElement('div');
        footer.className = 'provider-card-footer';

        const priceBox = document.createElement('div');
        const priceLabel = document.createElement('span');
        priceLabel.className = 'price-label';
        priceLabel.textContent = 'A partir de';
        const priceValue = document.createElement('span');
        priceValue.className = 'price-value';
        priceValue.textContent = `${valorFormatado} `;
        const priceUnit = document.createElement('span');
        priceUnit.className = 'price-unit';
        priceUnit.textContent = item.qtdServicos ? `(${item.qtdServicos} serviços)` : '/serviço';
        priceValue.appendChild(priceUnit);
        priceBox.appendChild(priceLabel);
        priceBox.appendChild(priceValue);

        const link = document.createElement('a');
        link.href = `./perfil-prestador.html?id=${encodeURIComponent(item.idPrestador)}`;
        link.className = 'btn-portfolio';
        link.textContent = 'Ver Portfólio';

        footer.appendChild(priceBox);
        footer.appendChild(link);

        article.appendChild(topWrapper);
        article.appendChild(footer);
        return article;
    }

    function configurarVitrine() {
        const grid = document.querySelector('.providers-grid');
        if (!grid) return;

        const searchForm = document.querySelector('.search-form');
        const searchInput = document.getElementById('busca-vitrine') || document.querySelector('.search-input');
        const sortSelect = document.getElementById('ordenar');
        const clearBtn = document.querySelector('.filters-clear');
        const applyPriceBtn = document.querySelector('.btn-apply-price');
        const minInput = document.getElementById('preco-min');
        const maxInput = document.getElementById('preco-max');
        const checkboxes = Array.from(document.querySelectorAll('.filter-checkbox'));
        const metaStrong = document.querySelector('.search-meta span strong');

        const cardsOriginais = Array.from(grid.querySelectorAll('.provider-card'));
        const totalInicialTexto = metaStrong ? metaStrong.textContent : '';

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

        let dadosCards = cardsOriginais.map(obterMetadadosCard);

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

        function aplicarFiltrosLocais() {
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
                if (!filtroAlteradoPeloUsuario && visiveis.length === cardsOriginais.length && totalInicialTexto) {
                    metaStrong.textContent = totalInicialTexto;
                } else {
                    const qtd = visiveis.length;
                    metaStrong.textContent = `${qtd} ${qtd === 1 ? 'resultado' : 'resultados'}`;
                }
            }
        }

        async function consultarVitrineApi() {
            if (!global.ElosApi) {
                aplicarFiltrosLocais();
                return;
            }

            try {
                const query = new URLSearchParams();
                const termo = searchInput ? searchInput.value.trim() : '';
                if (termo) query.set('texto', termo);

                const notasMarcadas = checkboxes
                    .filter((cb) => cb.name === 'avaliacaoMinima' && cb.checked)
                    .map((cb) => parseFloat(cb.value));
                if (notasMarcadas.length > 0) {
                    query.set('notaMinima', String(Math.min(...notasMarcadas)));
                }

                const criterio = sortSelect ? sortSelect.value : 'nota';
                query.set('ordem', criterio === 'menor-preco' ? 'preco' : 'nota');
                query.set('pagina', '0');

                const url = `${global.ElosApi.endpoints.prestadores.vitrine}?${query.toString()}`;
                const itens = await global.ElosApi.get(url);

                if (Array.isArray(itens) && itens.length > 0) {
                    grid.innerHTML = '';
                    const novosCards = itens.map((item, idx) => criarCardVitrineApi(item, idx));
                    novosCards.forEach((c) => grid.appendChild(c));
                    dadosCards = novosCards.map(obterMetadadosCard);
                    if (metaStrong) {
                        metaStrong.textContent = `${itens.length} ${itens.length === 1 ? 'resultado' : 'resultados'}`;
                    }
                    emptyState.classList.add('hidden');
                    return;
                }
            } catch (_err) {
                // Fallback silencioso para cards estáticos quando API estiver indisponível ou sem token público
            }

            aplicarFiltrosLocais();
        }

        if (searchForm) {
            searchForm.addEventListener('submit', (event) => {
                event.preventDefault();
                filtroAlteradoPeloUsuario = true;
                consultarVitrineApi();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosLocais();
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                filtroAlteradoPeloUsuario = true;
                consultarVitrineApi();
            });
        }

        checkboxes.forEach((cb) => {
            cb.addEventListener('change', () => {
                filtroAlteradoPeloUsuario = true;
                consultarVitrineApi();
            });
        });

        if (applyPriceBtn) {
            applyPriceBtn.addEventListener('click', () => {
                filtroAlteradoPeloUsuario = true;
                aplicarFiltrosLocais();
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                checkboxes.forEach((cb) => { cb.checked = false; });
                if (minInput) minInput.value = '';
                if (maxInput) maxInput.value = '';
                if (searchInput) searchInput.value = '';
                filtroAlteradoPeloUsuario = true;
                consultarVitrineApi();
            });
        }

        consultarVitrineApi();
    }

    async function configurarPerfilPublicoPrestador() {
        const heroName = document.getElementById('provider-name');
        if (!heroName || !global.ElosApi) return;

        const params = new URLSearchParams(window.location.search);
        const idBruto = (params.get('id') || params.get('prestador') || '').trim();
        if (!/^[1-9]\d{0,15}$/.test(idBruto) || !Number.isSafeInteger(Number(idBruto))) return;
        const idPrestador = Number(idBruto);

        try {
            // PortfolioResponse(idPrestador, fotoPerfil, curriculo, cidade, regiao, descricao, fotos)
            const portfolio = await global.ElosApi.get(
                global.ElosApi.endpoints.catalogo.portfolioPrestador(idPrestador)
            );
            if (!portfolio) return;

            const sobreContainer = document.querySelector('.sobre-text');
            if (sobreContainer && portfolio.descricao) {
                sobreContainer.innerHTML = '';
                const p = document.createElement('p');
                p.textContent = portfolio.descricao;
                sobreContainer.appendChild(p);
            }

            const localEl = document.querySelector('.profile-details-list .profile-detail-item span');
            if (localEl && (portfolio.cidade || portfolio.regiao)) {
                localEl.textContent = [portfolio.cidade, portfolio.regiao].filter(Boolean).join(' - ');
            }

            // HTML atual usa iniciais (.profile-avatar-initials); só aplica fotoPerfil se for URL http(s) válida
            const avatarEl = document.querySelector('.profile-avatar-initials');
            if (avatarEl && typeof portfolio.fotoPerfil === 'string' && portfolio.fotoPerfil.trim()) {
                try {
                    const urlFoto = new URL(portfolio.fotoPerfil.trim(), window.location.href);
                    if (urlFoto.protocol === 'http:' || urlFoto.protocol === 'https:') {
                        avatarEl.style.backgroundImage = `url("${urlFoto.href.replace(/"/g, '%22')}")`;
                        avatarEl.style.backgroundSize = 'cover';
                        avatarEl.style.backgroundPosition = 'center';
                        avatarEl.style.color = 'transparent';
                    }
                } catch (_e) {
                    // URL inválida: mantém as iniciais
                }
            }
        } catch (_err) {
            // Mantém dados ilustrativos do HTML caso o endpoint exija token ou não haja registro
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        configurarVitrine();
        configurarPerfilPublicoPrestador();
    });
})(window);
(function () {
    function aplicarPerfilDinamico() {
        if (!window.location.pathname.includes('perfil-prestador')) return;

        const params = new URLSearchParams(window.location.search);
        const usuarioLogado = window.ElosAuth ? window.ElosAuth.getUsuario() : null;
        const idBruto = (params.get('id') || params.get('prestador') || (usuarioLogado && usuarioLogado.id ? String(usuarioLogado.id) : '')).trim();
        if (!idBruto) return;

        const ehProprioUsuario = usuarioLogado && String(usuarioLogado.id) === String(idBruto) && usuarioLogado.name;
        const nomeExibicao = ehProprioUsuario
            ? (usuarioLogado.name.includes('@') ? usuarioLogado.name.split('@')[0] : usuarioLogado.name)
            : 'Prestador #' + idBruto;

        const partes = nomeExibicao.trim().split(/\s+/);
        const iniciais = partes.length === 1
            ? partes[0].slice(0, 2).toUpperCase()
            : (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();

        document.title = nomeExibicao + ' - Perfil Profissional | Elos';

        document.querySelectorAll('h1, h2, span, p, div, a, strong').forEach((el) => {
            if (el.children.length === 0) {
                const txt = el.textContent.trim();
                if (txt === 'Marcos Costa') el.textContent = nomeExibicao;
                if (txt === 'MC') el.textContent = iniciais;
            }
        });

        const bioEl = document.querySelector('.sobre-text');
        if (bioEl && bioEl.textContent.includes('Marcos Costa')) {
            bioEl.innerHTML = '<p>Perfil profissional cadastrado na plataforma Elos. Complete seu portfólio para exibir sua descrição e especialidades aqui.</p>';
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', aplicarPerfilDinamico);
    } else {
        aplicarPerfilDinamico();
    }
})();