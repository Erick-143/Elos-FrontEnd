/**
 * Elos - Módulo de Interatividade das Páginas Públicas (Vitrine e Perfil Público)
 * Integrado com catalogo-service (/vitrine, /categorias, /portfolio/prestador/{idPrestador}, /portfolio/fotos/{idFoto}/arquivo).
 */
(function (global) {
    'use strict';

    function ehIdPositivo(valor) {
        if (valor === null || valor === undefined || valor === '') return false;
        const limpo = String(valor).trim();
        if (!/^[1-9]\d{0,15}$/.test(limpo)) return false;
        return Number.isSafeInteger(Number(limpo));
    }

    function formatarMoeda(valor) {
        const num = Number(valor) || 0;
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
    }

    function obterIniciais(texto) {
        const partes = String(texto || '').trim().split(/\s+/).filter(Boolean);
        if (!partes.length) return 'PR';
        if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    }

    function aplicarFotoPerfil(el, fotoPerfil) {
        if (!el) return;
        if (typeof fotoPerfil === 'string' && fotoPerfil.trim()) {
            try {
                const urlFoto = new URL(fotoPerfil.trim());
                if (urlFoto.protocol === 'http:' || urlFoto.protocol === 'https:') {
                    el.style.backgroundImage = `url("${urlFoto.href.replace(/"/g, '%22')}")`;
                    el.style.backgroundSize = 'cover';
                    el.style.backgroundPosition = 'center';
                    el.style.color = 'transparent';
                    return;
                }
            } catch (_err) {
                // URL inválida: mantém iniciais
            }
        }
        el.style.backgroundImage = '';
        el.style.backgroundSize = '';
        el.style.backgroundPosition = '';
        el.style.color = '';
    }

    function obterUrlLoginComRetorno() {
        if (global.ElosAuth && typeof global.ElosAuth.construirUrlLogin === 'function') {
            return global.ElosAuth.construirUrlLogin();
        }
        return './login.html';
    }

    function criarBlocoAvisoAutenticacao(mensagem) {
        const box = document.createElement('div');
        box.className = 'elos-empty-results';
        box.setAttribute('role', 'status');
        box.style.padding = '32px 24px';
        box.style.backgroundColor = '#FFFFFF';
        box.style.borderRadius = '16px';
        box.style.textAlign = 'center';
        box.style.color = '#4B5563';
        box.style.gridColumn = '1 / -1';

        const p = document.createElement('p');
        p.textContent = mensagem;
        p.style.marginBottom = '16px';

        const link = document.createElement('a');
        link.href = obterUrlLoginComRetorno();
        link.className = 'btn btn-primary';
        link.textContent = 'Entrar na plataforma';

        box.appendChild(p);
        box.appendChild(link);
        return box;
    }

    function criarCardVitrineApi(item, index) {
        const classesAvatar = ['avatar-dark-purple', 'avatar-soft-lavender', 'avatar-yellow', 'avatar-navy'];
        const classeAvatar = classesAvatar[index % classesAvatar.length];
        const idPrestador = Number(item.idPrestador);
        const totalAvaliacoes = Number.isFinite(Number(item.total)) ? Number(item.total) : 0;
        const temAvaliacoes = item.media != null && Number.isFinite(Number(item.media)) && totalAvaliacoes > 0;
        const titulo = `Prestador #${idPrestador}`;
        const local = [item.cidade, item.regiao].filter(Boolean).join(' • ') || 'Localização não informada';
        const valorFormatado = item.menorValor != null && Number.isFinite(Number(item.menorValor))
            ? formatarMoeda(item.menorValor)
            : 'Sob consulta';
        const qtdServicos = Number.isFinite(Number(item.qtdServicos)) ? Number(item.qtdServicos) : 0;

        const article = document.createElement('article');
        article.className = 'provider-card';
        article.dataset.idPrestador = String(idPrestador);

        const topWrapper = document.createElement('div');
        const cardTop = document.createElement('div');
        cardTop.className = 'provider-card-top';

        const avatar = document.createElement('div');
        avatar.className = `provider-avatar ${classeAvatar}`;
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = `P${idPrestador}`;
        aplicarFotoPerfil(avatar, item.fotoPerfil);

        const ratingBadge = document.createElement('div');
        ratingBadge.className = 'rating-badge';
        const starSpan = document.createElement('span');
        if (temAvaliacoes) {
            const nota = Number(item.media).toFixed(1);
            ratingBadge.setAttribute('aria-label', `Nota ${nota} de ${totalAvaliacoes} avaliações`);
            starSpan.textContent = `★ ${nota}`;
            const countSpan = document.createElement('span');
            countSpan.className = 'reviews-count';
            countSpan.textContent = `(${totalAvaliacoes})`;
            ratingBadge.appendChild(starSpan);
            ratingBadge.appendChild(countSpan);
        } else {
            ratingBadge.setAttribute('aria-label', 'Sem avaliações ainda');
            starSpan.textContent = 'Sem avaliações';
            ratingBadge.appendChild(starSpan);
        }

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
        bio.textContent = (item.descricao && String(item.descricao).trim()) || 'Portfólio publicado na plataforma Elos.';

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
        priceUnit.textContent = qtdServicos > 0
            ? `(${qtdServicos} ${qtdServicos === 1 ? 'serviço' : 'serviços'})`
            : '';
        priceValue.appendChild(priceUnit);
        priceBox.appendChild(priceLabel);
        priceBox.appendChild(priceValue);

        const link = document.createElement('a');
        link.href = `./perfil-prestador.html?id=${encodeURIComponent(String(idPrestador))}`;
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
        const categoriasList = document.getElementById('vitrine-categorias-list');
        const notaCheckboxes = Array.from(document.querySelectorAll('input[name="avaliacaoMinima"]'));
        const metaStrong = document.querySelector('.search-meta span strong');
        const btnPrev = document.querySelector('.pagination-prev');
        const btnNext = document.querySelector('.pagination-next');
        const pageIndicator = document.querySelector('.pagination-page');

        const params = new URLSearchParams(global.location.search || '');
        const queryInicial = params.get('q');
        if (queryInicial !== null && searchInput) {
            searchInput.value = queryInicial;
        }

        let paginaAtual = 0;
        let idCategoriaSelecionada = null;

        function renderizarMensagemGrid(mensagem, incluirTentarNovamente) {
            grid.textContent = '';
            const box = document.createElement('div');
            box.className = 'elos-empty-results';
            box.setAttribute('role', 'status');
            box.style.padding = '32px 24px';
            box.style.backgroundColor = '#FFFFFF';
            box.style.borderRadius = '16px';
            box.style.textAlign = 'center';
            box.style.color = '#757575';
            box.style.gridColumn = '1 / -1';

            const p = document.createElement('p');
            p.textContent = mensagem;
            box.appendChild(p);

            if (incluirTentarNovamente) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary';
                btn.textContent = 'Tentar novamente';
                btn.style.marginTop = '12px';
                btn.addEventListener('click', () => consultarVitrineApi());
                box.appendChild(btn);
            }

            grid.appendChild(box);
        }

        function atualizarPaginacao(qtdRetornada) {
            if (pageIndicator) pageIndicator.textContent = String(paginaAtual + 1);
            if (btnPrev) {
                const desabilitarPrev = paginaAtual <= 0;
                btnPrev.disabled = desabilitarPrev;
                btnPrev.classList.toggle('disabled', desabilitarPrev);
            }
            if (btnNext) {
                const desabilitarNext = qtdRetornada === 0;
                btnNext.disabled = desabilitarNext;
                btnNext.classList.toggle('disabled', desabilitarNext);
            }
        }

        async function carregarCategoriasFiltro() {
            if (!categoriasList || !global.ElosApi) return;
            categoriasList.textContent = '';
            const liLoading = document.createElement('li');
            liLoading.textContent = 'Carregando categorias...';
            categoriasList.appendChild(liLoading);

            try {
                const resp = await global.ElosApi.get(global.ElosApi.endpoints.catalogo.categorias);
                const categorias = Array.isArray(resp) ? resp.filter((c) => c && ehIdPositivo(c.id)) : [];
                categoriasList.textContent = '';

                if (!categorias.length) {
                    const liVazio = document.createElement('li');
                    liVazio.textContent = 'Nenhuma categoria disponível.';
                    categoriasList.appendChild(liVazio);
                    return;
                }

                categorias.forEach((cat) => {
                    const idCat = Number(cat.id);
                    const li = document.createElement('li');
                    const label = document.createElement('label');
                    label.className = 'filter-option';
                    const inputId = `vitrine-cat-${idCat}`;
                    label.setAttribute('for', inputId);

                    const leftSpan = document.createElement('span');
                    leftSpan.className = 'filter-option-left';

                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.id = inputId;
                    cb.name = 'idCategoria';
                    cb.value = String(idCat);
                    cb.className = 'filter-checkbox';
                    cb.addEventListener('change', () => {
                        if (cb.checked) {
                            idCategoriaSelecionada = idCat;
                            categoriasList.querySelectorAll('input[name="idCategoria"]').forEach((outro) => {
                                if (outro !== cb) outro.checked = false;
                            });
                        } else {
                            idCategoriaSelecionada = null;
                        }
                        paginaAtual = 0;
                        consultarVitrineApi();
                    });

                    const spanNome = document.createElement('span');
                    spanNome.textContent = String(cat.nome || '').trim();

                    leftSpan.appendChild(cb);
                    leftSpan.appendChild(spanNome);
                    label.appendChild(leftSpan);
                    li.appendChild(label);
                    categoriasList.appendChild(li);
                });
            } catch (_err) {
                categoriasList.textContent = '';
                const liErro = document.createElement('li');
                liErro.textContent = 'Não foi possível carregar as categorias.';
                categoriasList.appendChild(liErro);
            }
        }

        async function consultarVitrineApi() {
            if (!global.ElosAuth || !global.ElosAuth.estaAutenticado()) {
                if (metaStrong) metaStrong.textContent = 'Login necessário';
                grid.textContent = '';
                grid.appendChild(
                    criarBlocoAvisoAutenticacao('Faça login para consultar os profissionais disponíveis na vitrine.')
                );
                atualizarPaginacao(0);
                return;
            }

            if (metaStrong) metaStrong.textContent = 'Carregando...';
            renderizarMensagemGrid('Carregando profissionais...', false);

            try {
                const query = new URLSearchParams();
                const termo = searchInput ? searchInput.value.trim() : '';
                if (termo) query.set('texto', termo);
                if (ehIdPositivo(idCategoriaSelecionada)) {
                    query.set('idCategoria', String(idCategoriaSelecionada));
                }

                const notasMarcadas = notaCheckboxes
                    .filter((cb) => cb.checked)
                    .map((cb) => parseFloat(cb.value))
                    .filter((n) => Number.isFinite(n) && n > 0);
                if (notasMarcadas.length > 0) {
                    query.set('notaMinima', String(Math.min(...notasMarcadas)));
                }

                const criterio = sortSelect ? sortSelect.value : 'nota';
                query.set('ordem', criterio === 'menor-preco' ? 'preco' : 'nota');
                query.set('pagina', String(paginaAtual));

                const url = `${global.ElosApi.endpoints.prestadores.vitrine}?${query.toString()}`;
                const resp = await global.ElosApi.get(url);
                const itens = Array.isArray(resp) ? resp.filter((i) => i && ehIdPositivo(i.idPrestador)) : [];

                atualizarPaginacao(itens.length);

                if (!itens.length) {
                    if (metaStrong) metaStrong.textContent = '0 resultados';
                    renderizarMensagemGrid(
                        paginaAtual > 0
                            ? 'Nenhum profissional encontrado nesta página.'
                            : 'Nenhum profissional encontrado para os filtros selecionados.',
                        false
                    );
                    return;
                }

                grid.textContent = '';
                itens.forEach((item, idx) => grid.appendChild(criarCardVitrineApi(item, idx)));
                if (metaStrong) {
                    metaStrong.textContent = `${itens.length} ${itens.length === 1 ? 'resultado' : 'resultados'}`;
                }
            } catch (err) {
                atualizarPaginacao(0);
                if (metaStrong) metaStrong.textContent = 'Erro ao carregar';
                if (err && (err.status === 401 || err.status === 403)) {
                    grid.textContent = '';
                    grid.appendChild(
                        criarBlocoAvisoAutenticacao('Faça login com uma conta autorizada para consultar a vitrine.')
                    );
                    return;
                }
                renderizarMensagemGrid(
                    (err && err.message) || 'Não foi possível carregar os profissionais da vitrine.',
                    true
                );
            }
        }

        if (searchForm) {
            searchForm.addEventListener('submit', (event) => {
                event.preventDefault();
                paginaAtual = 0;
                consultarVitrineApi();
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                paginaAtual = 0;
                consultarVitrineApi();
            });
        }

        notaCheckboxes.forEach((cb) => {
            cb.addEventListener('change', () => {
                paginaAtual = 0;
                consultarVitrineApi();
            });
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                notaCheckboxes.forEach((cb) => { cb.checked = false; });
                if (categoriasList) {
                    categoriasList.querySelectorAll('input[name="idCategoria"]').forEach((cb) => { cb.checked = false; });
                }
                idCategoriaSelecionada = null;
                if (searchInput) searchInput.value = '';
                if (sortSelect) sortSelect.value = 'nota';
                paginaAtual = 0;
                consultarVitrineApi();
            });
        }

        if (btnPrev) {
            btnPrev.addEventListener('click', () => {
                if (paginaAtual > 0) {
                    paginaAtual -= 1;
                    consultarVitrineApi();
                }
            });
        }

        if (btnNext) {
            btnNext.addEventListener('click', () => {
                paginaAtual += 1;
                consultarVitrineApi();
            });
        }

        if (global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            carregarCategoriasFiltro();
        } else if (categoriasList) {
            categoriasList.textContent = '';
            const liInfo = document.createElement('li');
            liInfo.textContent = 'Faça login para filtrar por categoria.';
            categoriasList.appendChild(liInfo);
        }
        consultarVitrineApi();
    }

    async function buscarResumoVitrinePrestador(idPrestador) {
        const MAX_PAGINAS = 20;
        for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
            try {
                const resp = await global.ElosApi.get(
                    `${global.ElosApi.endpoints.prestadores.vitrine}?pagina=${pagina}`
                );
                if (!Array.isArray(resp) || resp.length === 0) {
                    return { encontrado: false, item: null, limiteAtingido: false };
                }
                const match = resp.find((i) => i && Number(i.idPrestador) === Number(idPrestador));
                if (match) {
                    return { encontrado: true, item: match, limiteAtingido: false };
                }
            } catch (_err) {
                return { encontrado: false, item: null, limiteAtingido: true };
            }
        }
        return { encontrado: false, item: null, limiteAtingido: true };
    }

    async function configurarPerfilPublicoPrestador() {
        const heroName = document.getElementById('provider-name');
        const ehPaginaPerfil = Boolean(heroName) || window.location.pathname.includes('perfil-prestador');
        if (!ehPaginaPerfil) return;

        const breadcrumbCurrent = document.querySelector('.breadcrumb-item.current');
        const avatarEl = document.querySelector('.profile-avatar-initials');
        const localEl = document.getElementById('provider-location');
        const minPriceEl = document.getElementById('provider-min-price');
        const priceUnitEl = document.getElementById('provider-price-unit');
        const btnOrcamento = document.getElementById('btn-solicitar-orcamento');
        const sobreContainer = document.querySelector('.sobre-text');
        const curriculoWrapper = document.querySelector('.curriculo-wrapper');
        const curriculoText = document.querySelector('.curriculo-text');
        const servicesCountEl = document.getElementById('provider-services-count');
        const servicesNoteEl = document.getElementById('provider-services-note');
        const photosCountEl = document.getElementById('provider-photos-count');
        const galeriaEl = document.querySelector('.perfil-galeria-grid');
        const repScoreEl = document.querySelector('.reputacao-score');
        const repTotalEl = document.querySelector('.reputacao-total');
        const repNoteEl = document.getElementById('provider-reputation-note');

        const objectUrlsAtivas = [];
        function liberarObjectUrls() {
            while (objectUrlsAtivas.length > 0) {
                const url = objectUrlsAtivas.pop();
                try {
                    if (global.URL && typeof global.URL.revokeObjectURL === 'function') {
                        global.URL.revokeObjectURL(url);
                    }
                } catch (_err) {
                    // Ignora erro ao liberar ObjectURL
                }
            }
        }
        if (typeof global.addEventListener === 'function') {
            global.addEventListener('beforeunload', liberarObjectUrls);
            global.addEventListener('pagehide', liberarObjectUrls);
        }

        function substituirTextosEstaticos(nome, iniciais) {
            document.title = `${nome} - Perfil Profissional | Elos`;
            if (heroName) heroName.textContent = nome;
            if (breadcrumbCurrent) breadcrumbCurrent.textContent = nome;
            if (avatarEl) {
                avatarEl.textContent = iniciais;
                avatarEl.setAttribute('aria-label', `Avatar de ${nome}`);
            }
            document.querySelectorAll('h1, h2, h3, span, p, div, a, strong').forEach((el) => {
                if (el.children.length === 0) {
                    const txt = el.textContent.trim();
                    if (txt === 'Marcos Costa') el.textContent = nome;
                    if (txt === 'MC') el.textContent = iniciais;
                }
            });
        }

        function exibirEstadoPerfil(titulo, iniciais, mensagem, mostrarBotaoLogin) {
            substituirTextosEstaticos(titulo, iniciais);
            if (localEl) localEl.textContent = '—';
            if (minPriceEl) minPriceEl.textContent = 'Sob consulta';
            if (priceUnitEl) priceUnitEl.textContent = '';
            if (sobreContainer) {
                sobreContainer.textContent = '';
                const p = document.createElement('p');
                p.textContent = mensagem;
                sobreContainer.appendChild(p);
                if (mostrarBotaoLogin) {
                    const link = document.createElement('a');
                    link.href = obterUrlLoginComRetorno();
                    link.className = 'btn btn-primary';
                    link.textContent = 'Entrar na plataforma';
                    link.style.marginTop = '12px';
                    link.style.display = 'inline-block';
                    sobreContainer.appendChild(link);
                }
            }
            if (curriculoWrapper) curriculoWrapper.style.display = 'none';
            if (servicesCountEl) servicesCountEl.textContent = '—';
            if (servicesNoteEl) servicesNoteEl.textContent = mensagem;
            if (photosCountEl) photosCountEl.textContent = '0 fotografias';
            if (galeriaEl) galeriaEl.textContent = '';
            if (repScoreEl) repScoreEl.textContent = '—';
            if (repTotalEl) repTotalEl.textContent = 'Indisponível';
        }

        const params = new URLSearchParams(global.location.search || '');
        const usuarioLogado = global.ElosAuth && typeof global.ElosAuth.getUsuario === 'function'
            ? global.ElosAuth.getUsuario()
            : null;
        const idUsuarioLogado = usuarioLogado
            ? (usuarioLogado.idPrestador || usuarioLogado.id || '')
            : '';

        const idBruto = (
            params.get('id') ||
            params.get('prestador') ||
            String(idUsuarioLogado)
        ).trim();

        if (!ehIdPositivo(idBruto)) {
            exibirEstadoPerfil('Perfil inválido', 'PR', 'Identificador de prestador inválido ou ausente na URL.', false);
            return;
        }
        const idPrestador = Number(idBruto);

        const ehProprioPrestador = usuarioLogado
            && ehIdPositivo(idUsuarioLogado)
            && Number(idUsuarioLogado) === idPrestador
            && usuarioLogado.name;
        const nomeExibicao = ehProprioPrestador
            ? (usuarioLogado.name.includes('@') ? usuarioLogado.name.split('@')[0] : usuarioLogado.name)
            : `Prestador #${idPrestador}`;
        const iniciaisExibicao = ehProprioPrestador ? obterIniciais(nomeExibicao) : `P${idPrestador}`;

        substituirTextosEstaticos(nomeExibicao, iniciaisExibicao);

        if (!global.ElosAuth || !global.ElosAuth.estaAutenticado()) {
            exibirEstadoPerfil(
                nomeExibicao,
                iniciaisExibicao,
                'Faça login para visualizar o portfólio e as informações deste profissional.',
                true
            );
            return;
        }

        if (btnOrcamento) {
            btnOrcamento.addEventListener('click', (event) => {
                event.preventDefault();
                if (servicesNoteEl) {
                    servicesNoteEl.textContent = 'A solicitação de orçamento requer a seleção de um serviço específico do prestador, funcionalidade em integração na próxima etapa.';
                }
            });
        }

        async function carregarFotoProtegida(idFoto, imgEl, placeholderEl) {
            try {
                const token = global.ElosAuth && typeof global.ElosAuth.getToken === 'function'
                    ? global.ElosAuth.getToken()
                    : localStorage.getItem('elos_auth_token');
                const endpoint = global.ElosApi.endpoints.catalogo.arquivoFotoPortfolio(idFoto);
                const url = typeof global.ElosApi.resolverUrlAutorizada === 'function'
                    ? global.ElosApi.resolverUrlAutorizada(endpoint)
                    : `${global.ElosApi.getBaseUrl()}${endpoint}`;

                const resp = await fetch(url, {
                    method: 'GET',
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                    redirect: 'error',
                    credentials: 'omit'
                });
                if (!resp.ok) return;

                const blob = await resp.blob();
                if (!blob || blob.size === 0) return;

                const blobUrl = global.URL.createObjectURL(blob);
                objectUrlsAtivas.push(blobUrl);
                imgEl.src = blobUrl;
                imgEl.style.display = '';
                if (placeholderEl) placeholderEl.style.display = 'none';
            } catch (_err) {
                // Mantém placeholder seguro
            }
        }

        try {
            const portfolio = await global.ElosApi.get(
                global.ElosApi.endpoints.catalogo.portfolioPrestador(idPrestador)
            );
            if (!portfolio || typeof portfolio !== 'object') {
                exibirEstadoPerfil(nomeExibicao, iniciaisExibicao, 'Portfólio ainda não cadastrado para este perfil.', false);
                return;
            }

            if (avatarEl) {
                aplicarFotoPerfil(avatarEl, portfolio.fotoPerfil);
            }

            if (localEl) {
                const loc = [portfolio.cidade, portfolio.regiao].filter(Boolean).join(' - ');
                localEl.textContent = loc || 'Localização não informada';
            }

            if (sobreContainer) {
                sobreContainer.textContent = '';
                const p = document.createElement('p');
                p.textContent = (portfolio.descricao && String(portfolio.descricao).trim())
                    || 'Descrição profissional ainda não informada.';
                sobreContainer.appendChild(p);
            }

            if (curriculoWrapper && curriculoText) {
                const curr = portfolio.curriculo && String(portfolio.curriculo).trim();
                if (curr) {
                    curriculoText.textContent = curr;
                    curriculoWrapper.style.display = '';
                } else {
                    curriculoWrapper.style.display = 'none';
                }
            }

            liberarObjectUrls();
            const fotos = Array.isArray(portfolio.fotos) ? portfolio.fotos.filter((f) => f && ehIdPositivo(f.id)) : [];
            if (photosCountEl) {
                photosCountEl.textContent = fotos.length === 1
                    ? '1 fotografia publicada'
                    : `${fotos.length} fotografias publicadas`;
            }
            if (galeriaEl) {
                galeriaEl.textContent = '';
                if (!fotos.length) {
                    const liVazio = document.createElement('li');
                    liVazio.className = 'perfil-galeria-item';
                    liVazio.textContent = 'Nenhuma fotografia publicada na galeria.';
                    galeriaEl.appendChild(liVazio);
                } else {
                    fotos.forEach((foto) => {
                        const idFoto = Number(foto.id);
                        const descFoto = String(foto.descricao || '').trim();

                        const li = document.createElement('li');
                        li.className = 'perfil-galeria-item';
                        li.dataset.id = String(idFoto);

                        const figure = document.createElement('figure');
                        figure.className = 'perfil-galeria-figure';

                        const placeholder = document.createElement('div');
                        placeholder.className = 'perfil-galeria-thumb';
                        placeholder.setAttribute('aria-hidden', 'true');
                        const spanPh = document.createElement('span');
                        spanPh.textContent = 'Carregando imagem...';
                        placeholder.appendChild(spanPh);

                        const img = document.createElement('img');
                        img.className = 'perfil-galeria-thumb';
                        img.alt = descFoto || `Fotografia do trabalho #${idFoto}`;
                        img.style.display = 'none';
                        img.style.objectFit = 'cover';
                        img.style.width = '100%';

                        const caption = document.createElement('figcaption');
                        caption.className = 'perfil-galeria-caption';
                        caption.textContent = descFoto || `Fotografia #${idFoto}`;

                        figure.appendChild(placeholder);
                        figure.appendChild(img);
                        figure.appendChild(caption);
                        li.appendChild(figure);
                        galeriaEl.appendChild(li);

                        carregarFotoProtegida(idFoto, img, placeholder);
                    });
                }
            }

            const vitrineBusca = await buscarResumoVitrinePrestador(idPrestador);
            if (vitrineBusca.encontrado && vitrineBusca.item) {
                const v = vitrineBusca.item;
                const qtd = Number.isFinite(Number(v.qtdServicos)) ? Number(v.qtdServicos) : 0;
                if (minPriceEl && v.menorValor != null && Number.isFinite(Number(v.menorValor))) {
                    minPriceEl.textContent = formatarMoeda(v.menorValor);
                }
                if (priceUnitEl) {
                    priceUnitEl.textContent = qtd > 0 ? `(${qtd} ${qtd === 1 ? 'serviço ativo' : 'serviços ativos'})` : '';
                }
                if (servicesCountEl) {
                    servicesCountEl.textContent = qtd === 1 ? '1 serviço disponível' : `${qtd} serviços disponíveis`;
                }
                if (servicesNoteEl) {
                    servicesNoteEl.textContent = qtd > 0
                        ? `Este prestador possui ${qtd} ${qtd === 1 ? 'serviço ativo' : 'serviços ativos'} a partir de ${formatarMoeda(v.menorValor)}. A listagem detalhada por prestador depende de suporte adicional na API.`
                        : 'Nenhum serviço ativo encontrado no resumo da vitrine.';
                }

                const totalAv = Number.isFinite(Number(v.total)) ? Number(v.total) : 0;
                const temAv = v.media != null && Number.isFinite(Number(v.media)) && totalAv > 0;
                if (repScoreEl) repScoreEl.textContent = temAv ? Number(v.media).toFixed(1) : '—';
                if (repTotalEl) {
                    repTotalEl.textContent = temAv
                        ? `${totalAv} ${totalAv === 1 ? 'avaliação verificada' : 'avaliações verificadas'}`
                        : 'Sem avaliações ainda';
                }
                if (repNoteEl) {
                    repNoteEl.textContent = temAv
                        ? 'Resumo consolidado pela vitrine. Comentários detalhados exigem identificação de usuário na API.'
                        : 'Este prestador ainda não possui avaliações registradas.';
                }
            } else {
                if (servicesCountEl) servicesCountEl.textContent = 'Resumo indisponível';
                if (servicesNoteEl) {
                    servicesNoteEl.textContent = vitrineBusca.limiteAtingido
                        ? 'Não foi possível localizar o resumo na vitrine dentro do limite de páginas consultadas.'
                        : 'Resumo de serviços indisponível na vitrine no momento.';
                }
                if (repScoreEl) repScoreEl.textContent = '—';
                if (repTotalEl) repTotalEl.textContent = 'Sem avaliações disponíveis';
                if (repNoteEl) repNoteEl.textContent = '';
            }
        } catch (err) {
            if (err && (err.status === 401 || err.status === 403)) {
                exibirEstadoPerfil(
                    nomeExibicao,
                    iniciaisExibicao,
                    'Sessão necessária para visualizar este perfil público.',
                    true
                );
                return;
            }
            exibirEstadoPerfil(
                nomeExibicao,
                iniciaisExibicao,
                (err && err.message) || 'Portfólio ainda não cadastrado para este perfil.',
                false
            );
        }
    }

    function iniciar() {
        configurarVitrine();
        configurarPerfilPublicoPrestador();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})(window);