/**
 * Elos - Módulo de Interatividade e Integração da Área do Prestador
 * Integrado com catalogo, negociacao, financeiro, comunicacao, reputacao e suporte.
 */
(function (global) {
    'use strict';

    const TAMANHO_MAXIMO_IMAGEM = 5 * 1024 * 1024; // 5 MB
    const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];

    // ---------- Utilitários ----------
    function aviso(alvo, mensagem, tipo) {
        if (global.ElosAuth && alvo) {
            global.ElosAuth.exibirAvisoForm(alvo, mensagem, tipo || 'info');
        }
    }

    function normalizar(texto) {
        return (texto || '')
            .toString()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function extrairIdNumerico(valor, fallback) {
        if (valor === null || valor === undefined) return fallback || null;
        const limpo = String(valor).trim();
        if (/^\d+$/.test(limpo)) return Number(limpo);
        const match = limpo.match(/(\d+)$/);
        return match ? Number(match[1]) : (fallback || null);
    }

    function lerMoeda(texto) {
        const limpo = (texto || '').replace(/[^\d,]/g, '').replace(',', '.');
        const valor = parseFloat(limpo);
        return Number.isNaN(valor) ? 0 : valor;
    }

    function formatarMoeda(valor) {
        const num = Number(valor) || 0;
        return num
            .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
            .replace(/\u00a0/g, ' ');
    }

    function horaAtual() {
        const agora = new Date();
        return {
            iso: agora.toISOString().slice(0, 16),
            texto: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        };
    }

    function parametroUrl(nome) {
        return new URLSearchParams(global.location.search).get(nome);
    }

    function validarFormulario(form) {
        if (!form.checkValidity()) {
            form.reportValidity();
            return false;
        }
        return true;
    }

    function alternarBotao(form, carregando, textoCarregando) {
        const btn = form ? form.querySelector('button[type="submit"]') : null;
        if (!btn) return;
        if (carregando) {
            btn.dataset.textoOriginal = btn.textContent;
            btn.textContent = textoCarregando;
            btn.disabled = true;
        } else {
            if (btn.dataset.textoOriginal) btn.textContent = btn.dataset.textoOriginal;
            btn.disabled = false;
        }
    }

    function anexarMensagem(container, classes, classeBolha, classeHora, texto, autor) {
        const hora = horaAtual();
        const bloco = document.createElement('div');
        bloco.className = classes;

        const bolha = document.createElement('p');
        bolha.className = classeBolha;
        bolha.textContent = texto;

        const rodape = document.createElement('p');
        rodape.className = classeHora;
        if (autor) rodape.appendChild(document.createTextNode(autor + ' • '));
        const tempo = document.createElement('time');
        tempo.dateTime = hora.iso;
        tempo.textContent = hora.texto;
        rodape.appendChild(tempo);

        bloco.appendChild(bolha);
        bloco.appendChild(rodape);
        container.appendChild(bloco);
        container.scrollTop = container.scrollHeight;
    }

    function configurarListaFiltravel(opcoes) {
        const itens = Array.from(document.querySelectorAll(opcoes.itens));
        if (!itens.length) return null;

        const input = opcoes.busca ? document.querySelector(opcoes.busca) : null;
        const botoes = opcoes.filtros ? Array.from(document.querySelectorAll(opcoes.filtros)) : [];
        const botaoAtivo = botoes.find((b) => b.classList.contains(opcoes.classeAtiva));
        let filtroAtual = botaoAtivo ? normalizar(botaoAtivo.textContent) : '';

        const listaPai = (itens[0].closest('li') || itens[0]).parentElement;
        const vazio = document.createElement('p');
        vazio.className = 'elos-empty-state';
        vazio.setAttribute('role', 'status');
        vazio.textContent = 'Nenhum resultado encontrado para os filtros selecionados.';
        vazio.style.padding = '16px';
        vazio.style.textAlign = 'center';
        vazio.style.color = '#4B5563';
        vazio.style.display = 'none';
        if (listaPai && listaPai.parentElement) {
            listaPai.parentElement.insertBefore(vazio, listaPai.nextSibling);
        }

        function aplicar() {
            const termo = input ? normalizar(input.value) : '';
            let visiveis = 0;
            Array.from(document.querySelectorAll(opcoes.itens)).forEach((item) => {
                const todos = !filtroAtual || filtroAtual === 'todos' || filtroAtual === 'todas';
                const okFiltro = todos || opcoes.corresponde(item, filtroAtual);
                const texto = opcoes.texto ? opcoes.texto(item) : item.textContent;
                const okBusca = !termo || normalizar(texto).includes(termo);
                const visivel = okFiltro && okBusca;
                (item.closest('li') || item).style.display = visivel ? '' : 'none';
                if (visivel) visiveis += 1;
            });
            vazio.style.display = visiveis ? 'none' : '';
            if (typeof opcoes.aoAplicar === 'function') opcoes.aoAplicar(visiveis);
        }

        botoes.forEach((botao) => {
            botao.addEventListener('click', () => {
                botoes.forEach((outro) => {
                    outro.classList.remove(opcoes.classeAtiva);
                    outro.setAttribute('aria-pressed', 'false');
                });
                botao.classList.add(opcoes.classeAtiva);
                botao.setAttribute('aria-pressed', 'true');
                filtroAtual = normalizar(botao.textContent);
                aplicar();
            });
        });

        if (input) {
            input.addEventListener('input', aplicar);
            const formBusca = input.closest('form');
            if (formBusca) {
                formBusca.addEventListener('submit', (event) => {
                    event.preventDefault();
                    aplicar();
                });
            }
        }

        return { aplicar };
    }

    function porMapaDeClasses(mapa, seletorStatus) {
        return function (item, filtro) {
            const classe = mapa[filtro];
            if (!classe) return true;
            const alvo = seletorStatus ? item.querySelector(seletorStatus) : item;
            return Boolean(alvo && alvo.classList.contains(classe));
        };
    }

    function ehIdPositivo(valor) {
        if (valor === null || valor === undefined || valor === '') return false;
        const num = Number(valor);
        return Number.isSafeInteger(num) && num > 0;
    }

    // ---------- 1. Meus serviços (/servicos, /categorias, /categorias/{id}/tipos) ----------
    async function configurarServicos() {
        const lista = document.querySelector('.servicos-list');
        const form = document.querySelector('.servicos-form');
        if (!lista || !form) return;

        const inputBusca = document.getElementById('servicos-busca');
        const botoesFiltro = Array.from(document.querySelectorAll('.servicos-filter'));
        const selectCategoria = form.querySelector('#categoria');
        const selectTipo = form.querySelector('#tipo-servico');
        const inputDescricao = form.querySelector('#descricao');
        const inputValor = form.querySelector('#valor');
        const selectSituacao = form.querySelector('#situacao');

        let servicoEmEdicaoId = null;
        let filtroAtual = 'todos';
        let cardsAtuais = [];
        const mapaTipos = new Map(); // idTipo -> { id, nome, idCategoria }
        const tiposPorServico = new Map(); // idServico -> idTipoServico (preenchido quando conhecido na sessão/API)

        const avisoVazioBusca = document.createElement('p');
        avisoVazioBusca.className = 'empty-state-message';
        avisoVazioBusca.setAttribute('role', 'status');
        avisoVazioBusca.setAttribute('aria-live', 'polite');
        avisoVazioBusca.textContent = 'Nenhum serviço encontrado para o filtro informado.';
        avisoVazioBusca.style.display = 'none';
        if (lista.parentElement) {
            lista.parentElement.insertBefore(avisoVazioBusca, lista.nextSibling);
        }

        const avisoLimitacaoLocal = document.createElement('p');
        avisoLimitacaoLocal.className = 'servicos-hint';
        avisoLimitacaoLocal.setAttribute('role', 'note');
        avisoLimitacaoLocal.textContent = 'Exibindo serviços vinculados a este prestador neste navegador. Serviços cadastrados em outros navegadores dependem da identificação de propriedade na API.';
        avisoLimitacaoLocal.style.marginTop = '12px';
        avisoLimitacaoLocal.style.display = 'none';
        if (lista.parentElement) {
            lista.parentElement.appendChild(avisoLimitacaoLocal);
        }

        function obterIdPrestadorAtual() {
            const usuario = global.ElosAuth && typeof global.ElosAuth.getUsuario === 'function'
                ? global.ElosAuth.getUsuario()
                : null;
            return usuario && ehIdPositivo(usuario.idPrestador) ? Number(usuario.idPrestador) : null;
        }

        function obterChaveServicosLocais(idPrestador) {
            const base = global.ElosApi && typeof global.ElosApi.getBaseUrl === 'function'
                ? global.ElosApi.getBaseUrl()
                : 'default';
            return `elos_servicos_prestador::${base}::${idPrestador}`;
        }

        function lerAssociacoesLocais(idPrestador) {
            const mapa = new Map();
            if (!ehIdPositivo(idPrestador) || typeof localStorage === 'undefined') return mapa;
            try {
                const raw = localStorage.getItem(obterChaveServicosLocais(idPrestador));
                if (!raw) return mapa;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') return mapa;
                Object.keys(parsed).forEach((chave) => {
                    const reg = parsed[chave];
                    if (
                        reg &&
                        ehIdPositivo(reg.idServico) &&
                        Number(reg.idPrestador) === Number(idPrestador) &&
                        ehIdPositivo(reg.idTipoServico)
                    ) {
                        mapa.set(Number(reg.idServico), {
                            idServico: Number(reg.idServico),
                            idPrestador: Number(idPrestador),
                            idTipoServico: Number(reg.idTipoServico)
                        });
                    }
                });
            } catch (_err) {
                // Ignora dados locais inválidos
            }
            return mapa;
        }

        function persistirAssociacoesLocais(idPrestador, mapa) {
            if (!ehIdPositivo(idPrestador) || typeof localStorage === 'undefined') return;
            try {
                const obj = {};
                mapa.forEach((reg, idServ) => {
                    obj[String(idServ)] = reg;
                });
                localStorage.setItem(obterChaveServicosLocais(idPrestador), JSON.stringify(obj));
            } catch (_err) {
                // Ignora indisponibilidade de storage
            }
        }

        function salvarAssociacaoLocal(idPrestador, idServico, idTipoServico) {
            if (!ehIdPositivo(idPrestador) || !ehIdPositivo(idServico) || !ehIdPositivo(idTipoServico)) return;
            const mapa = lerAssociacoesLocais(idPrestador);
            mapa.set(Number(idServico), {
                idServico: Number(idServico),
                idPrestador: Number(idPrestador),
                idTipoServico: Number(idTipoServico)
            });
            persistirAssociacoesLocais(idPrestador, mapa);
        }

        function removerAssociacaoLocal(idPrestador, idServico) {
            if (!ehIdPositivo(idPrestador) || !ehIdPositivo(idServico)) return;
            const mapa = lerAssociacoesLocais(idPrestador);
            if (mapa.delete(Number(idServico))) {
                persistirAssociacoesLocais(idPrestador, mapa);
            }
        }

        function atualizarIndicadores(total, ativos, inativos) {
            const valores = document.querySelectorAll('.servicos-kpi-value');
            if (valores.length >= 3) {
                valores[0].textContent = String(total);
                valores[1].textContent = String(ativos);
                valores[2].textContent = String(inativos);
            }
        }

        function aplicarFiltros() {
            const termo = inputBusca ? normalizar(inputBusca.value) : '';
            let visiveis = 0;
            cardsAtuais.forEach((card) => {
                const inativo = card.classList.contains('servico-card-inactive');
                const bateFiltro = filtroAtual === 'ativos'
                    ? !inativo
                    : filtroAtual === 'inativos'
                        ? inativo
                        : true;
                const main = card.querySelector('.servico-card-main');
                const bateBusca = !termo || normalizar(main ? main.textContent : card.textContent).includes(termo);
                const mostrar = bateFiltro && bateBusca;
                card.style.display = mostrar ? '' : 'none';
                if (mostrar) visiveis += 1;
            });
            avisoVazioBusca.style.display = cardsAtuais.length > 0 && visiveis === 0 ? '' : 'none';
        }

        function preencherSelect(selectEl, placeholder, opcoes, valorSelecionado) {
            if (!selectEl) return;
            selectEl.textContent = '';
            const optPadrao = document.createElement('option');
            optPadrao.value = '';
            optPadrao.textContent = placeholder;
            selectEl.appendChild(optPadrao);

            opcoes.forEach((op) => {
                const option = document.createElement('option');
                option.value = String(op.id);
                option.textContent = String(op.nome || '').trim();
                selectEl.appendChild(option);
            });

            if (valorSelecionado != null && opcoes.some((o) => Number(o.id) === Number(valorSelecionado))) {
                selectEl.value = String(valorSelecionado);
            }
        }

        async function carregarTiposPorCategoria(idCategoria, idTipoSelecionar) {
            if (!selectTipo) return;
            if (!ehIdPositivo(idCategoria)) {
                preencherSelect(selectTipo, 'Selecione uma categoria primeiro', [], null);
                selectTipo.disabled = true;
                return;
            }

            selectTipo.disabled = true;
            preencherSelect(selectTipo, 'Carregando tipos de serviço...', [], null);
            try {
                const resp = await global.ElosApi.get(
                    global.ElosApi.endpoints.catalogo.tiposCategoria(Number(idCategoria))
                );
                const tipos = Array.isArray(resp) ? resp.filter((t) => t && ehIdPositivo(t.id)) : [];
                tipos.forEach((t) => {
                    mapaTipos.set(Number(t.id), {
                        id: Number(t.id),
                        nome: String(t.nome || '').trim(),
                        idCategoria: Number(idCategoria)
                    });
                });

                if (!tipos.length) {
                    preencherSelect(selectTipo, 'Nenhum tipo de serviço ativo nesta categoria', [], null);
                    selectTipo.disabled = true;
                    return;
                }

                preencherSelect(selectTipo, 'Selecione o tipo de serviço', tipos, idTipoSelecionar);
                selectTipo.disabled = false;
            } catch (err) {
                preencherSelect(selectTipo, 'Erro ao carregar tipos de serviço', [], null);
                selectTipo.disabled = true;
                aviso(form, (err && err.message) || 'Não foi possível carregar os tipos de serviço.', 'erro');
            }
        }

        async function carregarCategorias() {
            if (!selectCategoria || !global.ElosApi) return;
            selectCategoria.disabled = true;
            preencherSelect(selectCategoria, 'Carregando categorias...', [], null);
            if (selectTipo) {
                selectTipo.disabled = true;
                preencherSelect(selectTipo, 'Selecione uma categoria primeiro', [], null);
            }

            try {
                const resp = await global.ElosApi.get(global.ElosApi.endpoints.catalogo.categorias);
                const categorias = Array.isArray(resp) ? resp.filter((c) => c && ehIdPositivo(c.id)) : [];
                if (!categorias.length) {
                    preencherSelect(selectCategoria, 'Nenhuma categoria ativa disponível', [], null);
                    selectCategoria.disabled = true;
                    return;
                }

                preencherSelect(selectCategoria, 'Selecione uma categoria', categorias, null);
                selectCategoria.disabled = false;
            } catch (err) {
                preencherSelect(selectCategoria, 'Erro ao carregar categorias', [], null);
                selectCategoria.disabled = true;
                aviso(form, (err && err.message) || 'Não foi possível carregar as categorias.', 'erro');
            }
        }

        function renderizarEstadoLista(mensagem, incluirTentarNovamente) {
            lista.textContent = '';
            cardsAtuais = [];
            avisoVazioBusca.style.display = 'none';

            const li = document.createElement('li');
            li.className = 'servico-card';
            li.style.justifyContent = 'center';
            li.textContent = mensagem;

            if (incluirTentarNovamente) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary';
                btn.textContent = 'Tentar novamente';
                btn.style.marginLeft = '12px';
                btn.addEventListener('click', () => carregarServicos());
                li.appendChild(btn);
            }

            lista.appendChild(li);
        }

        function criarCardServico(servico) {
            const idServico = Number(servico.id);
            const ativo = String(servico.status || '').trim().toUpperCase() === 'ATIVO';
            const tipoIdApi = ehIdPositivo(servico.idTipoServico) ? Number(servico.idTipoServico) : null;
            const tipoId = tipoIdApi || tiposPorServico.get(idServico) || null;
            if (tipoIdApi) tiposPorServico.set(idServico, tipoIdApi);

            const infoTipo = tipoId ? mapaTipos.get(tipoId) : null;
            const rotuloTipo = (servico.nomeTipoServico && String(servico.nomeTipoServico).trim())
                || (infoTipo && infoTipo.nome)
                || `Serviço #${idServico}`;

            const li = document.createElement('li');
            li.className = ativo ? 'servico-card' : 'servico-card servico-card-inactive';
            li.dataset.id = String(idServico);
            li.dataset.valor = String(Number(servico.valor) || 0);
            if (tipoId) li.dataset.tipoId = String(tipoId);

            const mainDiv = document.createElement('div');
            mainDiv.className = 'servico-card-main';

            const topDiv = document.createElement('div');
            topDiv.className = 'servico-card-top';

            const tagSpan = document.createElement('span');
            tagSpan.className = 'servico-type-tag';
            tagSpan.textContent = rotuloTipo;

            const statusSpan = document.createElement('span');
            statusSpan.className = `servico-status ${ativo ? 'servico-status-active' : 'servico-status-inactive'}`;
            statusSpan.textContent = ativo ? 'Ativo' : 'Inativo';

            topDiv.appendChild(tagSpan);
            topDiv.appendChild(statusSpan);

            const h2 = document.createElement('h2');
            h2.className = 'servico-desc';
            h2.textContent = String(servico.descricao || '').trim();

            mainDiv.appendChild(topDiv);
            mainDiv.appendChild(h2);

            const sideDiv = document.createElement('div');
            sideDiv.className = 'servico-card-side';

            const priceEl = document.createElement('strong');
            priceEl.className = 'servico-price';
            priceEl.textContent = formatarMoeda(servico.valor);

            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'servico-actions';

            const editLink = document.createElement('a');
            editLink.href = '#form-servico';
            editLink.className = 'servico-btn servico-btn-edit';
            editLink.textContent = 'Editar';

            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = `servico-btn ${ativo ? 'servico-btn-toggle' : 'servico-btn-activate'}`;
            toggleBtn.textContent = ativo ? 'Desativar' : 'Ativar';

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.className = 'servico-btn servico-btn-delete';
            deleteBtn.textContent = 'Excluir';

            actionsDiv.appendChild(editLink);
            actionsDiv.appendChild(toggleBtn);
            actionsDiv.appendChild(deleteBtn);

            sideDiv.appendChild(priceEl);
            sideDiv.appendChild(actionsDiv);

            li.appendChild(mainDiv);
            li.appendChild(sideDiv);
            return li;
        }

        function prepararEdicao(card, statusForcado, avisoExtra) {
            const idServico = ehIdPositivo(card.dataset.id) ? Number(card.dataset.id) : null;
            if (!idServico) return;

            servicoEmEdicaoId = idServico;
            const descEl = card.querySelector('.servico-desc');
            const valorNum = Number(card.dataset.valor);

            if (inputDescricao && descEl) inputDescricao.value = descEl.textContent.trim();
            if (inputValor && Number.isFinite(valorNum) && valorNum > 0) {
                inputValor.value = valorNum.toFixed(2);
            }
            if (selectSituacao) {
                selectSituacao.value = statusForcado
                    || (card.classList.contains('servico-card-inactive') ? 'INATIVO' : 'ATIVO');
            }

            const tipoId = ehIdPositivo(card.dataset.tipoId) ? Number(card.dataset.tipoId) : null;
            const infoTipo = tipoId ? mapaTipos.get(tipoId) : null;
            if (infoTipo && selectCategoria) {
                selectCategoria.value = String(infoTipo.idCategoria);
                carregarTiposPorCategoria(infoTipo.idCategoria, infoTipo.id);
            } else if (selectTipo && tipoId && Array.from(selectTipo.options).some((o) => Number(o.value) === tipoId)) {
                selectTipo.value = String(tipoId);
            } else if (selectTipo) {
                selectTipo.value = '';
            }

            if (avisoExtra) {
                aviso(form, avisoExtra, 'info');
            } else if (global.ElosAuth) {
                global.ElosAuth.limparAvisoForm(form);
            }

            if (inputDescricao) setTimeout(() => inputDescricao.focus(), 0);
        }

        async function carregarServicos() {
            if (!global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;
            atualizarIndicadores('—', '—', '—');
            renderizarEstadoLista('Carregando serviços...', false);

            try {
                const resp = await global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos);
                const todos = Array.isArray(resp) ? resp.filter((s) => s && ehIdPositivo(s.id)) : [];
                const idPrestadorAtual = obterIdPrestadorAtual();

                // Prioriza propriedade vinda da API quando disponível; caso contrário, cruza apenas
                // serviços associados localmente ao prestador autenticado neste ambiente.
                const apiInformaPropriedade = todos.some((s) => ehIdPositivo(s.idPrestador));
                const associacoesLocais = lerAssociacoesLocais(idPrestadorAtual);
                let servicos = [];

                if (apiInformaPropriedade) {
                    avisoLimitacaoLocal.style.display = 'none';
                    servicos = idPrestadorAtual
                        ? todos.filter((s) => Number(s.idPrestador) === idPrestadorAtual)
                        : [];
                } else {
                    avisoLimitacaoLocal.style.display = '';
                    servicos = idPrestadorAtual
                        ? todos.filter((s) => associacoesLocais.has(Number(s.id)))
                        : [];
                }

                servicos.forEach((s) => {
                    const idServ = Number(s.id);
                    if (ehIdPositivo(s.idTipoServico)) {
                        tiposPorServico.set(idServ, Number(s.idTipoServico));
                    } else if (associacoesLocais.has(idServ)) {
                        tiposPorServico.set(idServ, associacoesLocais.get(idServ).idTipoServico);
                    }
                });

                if (!servicos.length) {
                    atualizarIndicadores(0, 0, 0);
                    renderizarEstadoLista('Nenhum serviço cadastrado para este prestador.', false);
                    return;
                }

                lista.textContent = '';
                let ativos = 0;
                cardsAtuais = servicos.map((s) => {
                    if (String(s.status || '').trim().toUpperCase() === 'ATIVO') ativos += 1;
                    const card = criarCardServico(s);
                    lista.appendChild(card);
                    return card;
                });

                atualizarIndicadores(servicos.length, ativos, servicos.length - ativos);
                aplicarFiltros();
            } catch (err) {
                atualizarIndicadores(0, 0, 0);
                renderizarEstadoLista(
                    (err && err.message) || 'Não foi possível carregar os serviços.',
                    true
                );
            }
        }

        if (inputBusca) {
            const formBusca = inputBusca.closest('form');
            if (formBusca) formBusca.addEventListener('submit', (e) => e.preventDefault());
            inputBusca.addEventListener('input', aplicarFiltros);
        }

        botoesFiltro.forEach((btn) => {
            btn.addEventListener('click', () => {
                filtroAtual = normalizar(btn.textContent);
                botoesFiltro.forEach((b) => {
                    const ativo = b === btn;
                    b.classList.toggle('servicos-filter-active', ativo);
                    b.setAttribute('aria-pressed', ativo ? 'true' : 'false');
                });
                aplicarFiltros();
            });
        });

        if (selectCategoria) {
            selectCategoria.addEventListener('change', () => {
                carregarTiposPorCategoria(selectCategoria.value, null);
            });
        }

        lista.addEventListener('click', async (event) => {
            const alvo = event.target.closest('button, a');
            if (!alvo) return;
            const card = alvo.closest('.servico-card');
            if (!card || !ehIdPositivo(card.dataset.id)) return;

            const idServico = Number(card.dataset.id);

            if (alvo.classList.contains('servico-btn-edit')) {
                const tipoId = ehIdPositivo(card.dataset.tipoId) ? Number(card.dataset.tipoId) : null;
                prepararEdicao(
                    card,
                    null,
                    tipoId ? null : 'Selecione a categoria e o tipo de serviço antes de salvar a edição.'
                );
                return;
            }

            if (alvo.classList.contains('servico-btn-toggle') || alvo.classList.contains('servico-btn-activate')) {
                const ativar = alvo.classList.contains('servico-btn-activate');
                const novoStatus = ativar ? 'ATIVO' : 'INATIVO';
                const tipoId = ehIdPositivo(card.dataset.tipoId) ? Number(card.dataset.tipoId) : null;

                // PUT /servicos/{id} exige idTipoServico (@NotNull); sem fallback fixo, solicita seleção no formulário
                if (!tipoId) {
                    prepararEdicao(
                        card,
                        novoStatus,
                        `Para ${ativar ? 'ativar' : 'desativar'} este serviço, selecione o tipo de serviço e clique em Salvar.`
                    );
                    return;
                }

                const descEl = card.querySelector('.servico-desc');
                const valorNum = Number(card.dataset.valor);
                if (!descEl || !descEl.textContent.trim() || !Number.isFinite(valorNum) || valorNum <= 0) {
                    prepararEdicao(card, novoStatus, 'Revise os dados do serviço e clique em Salvar.');
                    return;
                }

                alvo.disabled = true;
                try {
                    await global.ElosApi.put(global.ElosApi.endpoints.catalogo.servicoPorId(idServico), {
                        idTipoServico: tipoId,
                        descricao: descEl.textContent.trim(),
                        valor: valorNum,
                        status: novoStatus
                    });
                    salvarAssociacaoLocal(obterIdPrestadorAtual(), idServico, tipoId);
                    await carregarServicos();
                } catch (err) {
                    alvo.disabled = false;
                    aviso(card, (err && err.message) || 'Erro ao atualizar status do serviço.', 'erro');
                }
                return;
            }

            if (alvo.classList.contains('servico-btn-delete')) {
                const descEl = card.querySelector('.servico-desc');
                const nome = descEl ? descEl.textContent.trim() : `#${idServico}`;
                if (!global.confirm('Deseja excluir o serviço "' + nome + '"?')) return;

                alvo.disabled = true;
                try {
                    await global.ElosApi.delete(global.ElosApi.endpoints.catalogo.servicoPorId(idServico));
                    if (servicoEmEdicaoId === idServico) {
                        servicoEmEdicaoId = null;
                        form.reset();
                    }
                    tiposPorServico.delete(idServico);
                    removerAssociacaoLocal(obterIdPrestadorAtual(), idServico);
                    await carregarServicos();
                } catch (err) {
                    alvo.disabled = false;
                    aviso(card, (err && err.message) || 'Erro ao excluir serviço.', 'erro');
                }
            }
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const idTipoServico = selectTipo && ehIdPositivo(selectTipo.value) ? Number(selectTipo.value) : null;
            const descricao = inputDescricao ? inputDescricao.value.trim() : '';
            const valorBruto = inputValor ? inputValor.value.trim() : '';
            const valor = Number(valorBruto);
            const status = selectSituacao && selectSituacao.value === 'INATIVO'
                ? 'INATIVO'
                : selectSituacao && selectSituacao.value === 'ATIVO'
                    ? 'ATIVO'
                    : null;

            if (!idTipoServico) {
                aviso(form, 'Selecione uma categoria e um tipo de serviço válido.', 'erro');
                if (selectTipo) selectTipo.focus();
                return;
            }
            if (!descricao || descricao.length > 255) {
                aviso(form, 'Informe uma descrição válida de até 255 caracteres.', 'erro');
                if (inputDescricao) inputDescricao.focus();
                return;
            }
            if (!Number.isFinite(valor) || valor <= 0 || valor > 99999999.99 || !/^\d{1,8}(\.\d{1,2})?$/.test(valorBruto)) {
                aviso(form, 'Informe um valor válido maior que zero (até 8 dígitos inteiros e 2 decimais).', 'erro');
                if (inputValor) inputValor.focus();
                return;
            }
            if (!status) {
                aviso(form, 'Selecione uma situação válida (ATIVO ou INATIVO).', 'erro');
                if (selectSituacao) selectSituacao.focus();
                return;
            }

            // ServicoRequest(idTipoServico, descricao, valor, status)
            const payload = { idTipoServico, descricao, valor, status };

            alternarBotao(form, true, 'Salvando...');
            try {
                if (ehIdPositivo(servicoEmEdicaoId)) {
                    const idEditado = servicoEmEdicaoId;
                    await global.ElosApi.put(
                        global.ElosApi.endpoints.catalogo.servicoPorId(idEditado),
                        payload
                    );
                    tiposPorServico.set(idEditado, idTipoServico);
                    salvarAssociacaoLocal(obterIdPrestadorAtual(), idEditado, idTipoServico);
                    servicoEmEdicaoId = null;
                    form.reset();
                    aviso(form, 'Serviço atualizado com sucesso!', 'sucesso');
                } else {
                    const criado = await global.ElosApi.post(global.ElosApi.endpoints.catalogo.servicos, payload);
                    if (criado && ehIdPositivo(criado.id)) {
                        tiposPorServico.set(Number(criado.id), idTipoServico);
                        salvarAssociacaoLocal(obterIdPrestadorAtual(), Number(criado.id), idTipoServico);
                    }
                    form.reset();
                    aviso(form, 'Serviço cadastrado com sucesso!', 'sucesso');
                }
                await carregarServicos();
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao salvar serviço.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });

        form.addEventListener('reset', () => {
            servicoEmEdicaoId = null;
            if (selectTipo) {
                preencherSelect(selectTipo, 'Selecione uma categoria primeiro', [], null);
                selectTipo.disabled = true;
            }
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);
        });

        await Promise.all([carregarCategorias(), carregarServicos()]);
    }

    // ---------- 2. Propostas recebidas (/propostas, /contratacoes/{id}/aceitar e /recusar) ----------
    // ---------- 2. Propostas recebidas (/contratacoes, /contratacoes/{id}/aceitar e /recusar) ----------
    async function configurarPropostas() {
        const listaEl = document.querySelector('.propostas-list');
        if (!listaEl) return;

        function escaparHtmlProposta(texto) {
            return String(texto == null ? '' : texto)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function formatarDataBr(iso) {
            if (!iso) return 'A combinar';
            const partes = String(iso).slice(0, 10).split('-');
            if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
            return String(iso);
        }

        function formatarMoedaBr(valor) {
            const num = Number(valor);
            if (!Number.isFinite(num)) return 'R$ 0,00';
            return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }

        const usuario = global.ElosAuth && typeof global.ElosAuth.getUsuario === 'function'
            ? global.ElosAuth.getUsuario()
            : null;
        const idsPermitidos = new Set();
        if (usuario && ehIdPositivo(usuario.id)) idsPermitidos.add(Number(usuario.id));
        if (usuario && ehIdPositivo(usuario.idPrestador)) idsPermitidos.add(Number(usuario.idPrestador));

        if (global.ElosApi && typeof global.ElosApi.get === 'function') {
            try {
                const [respContratacoes, respServicos] = await Promise.all([
                    global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacoes),
                    global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos).catch(() => [])
                ]);

                const mapaServicos = new Map();
                const listaServicos = Array.isArray(respServicos) ? respServicos : (respServicos && Array.isArray(respServicos.content) ? respServicos.content : []);
                listaServicos.forEach((s) => {
                    if (s && s.id != null) {
                        mapaServicos.set(Number(s.id), s.nome || s.titulo || (s.tipoServico && s.tipoServico.nome) || s.descricao || `Serviço #${s.id}`);
                    }
                });

                const arrContratacoes = Array.isArray(respContratacoes) ? respContratacoes : (respContratacoes && Array.isArray(respContratacoes.content) ? respContratacoes.content : []);
                const minhasPropostas = arrContratacoes.filter((item) => {
                    if (!item) return false;
                    const idPrest = Number(item.idPrestador);
                    return idsPermitidos.size === 0 || !Number.isFinite(idPrest) || idsPermitidos.has(idPrest);
                });

                if (minhasPropostas.length === 0) {
                    listaEl.innerHTML = '<li class="proposta-card" style="text-align:center; padding:24px;">Nenhuma proposta recebida até o momento.</li>';
                } else {
                    listaEl.innerHTML = minhasPropostas.map((item) => {
                        const idContratacao = Number(item.idContratacao ?? item.id);
                        const statusRaw = String(item.status || 'NEGOCIANDO').toUpperCase();
                        const isAccepted = statusRaw === 'AGUARDANDO_PAGAMENTO' || statusRaw === 'EM_EXECUCAO' || statusRaw === 'CONCLUIDA' || statusRaw.includes('ACEIT');
                        const isRejected = statusRaw === 'CANCELADA' || statusRaw.includes('RECUS');
                        const cardClass = isAccepted ? 'proposta-card-accepted' : (isRejected ? 'proposta-card-rejected' : 'proposta-card-pending');
                        const statusClass = isAccepted ? 'proposta-status-accepted' : (isRejected ? 'proposta-status-rejected' : 'proposta-status-pending');
                        const statusLabel = isAccepted ? 'Aceita' : (isRejected ? 'Recusada' : 'Pendente');

                        const idServico = Number(item.idServico);
                        const nomeServico = mapaServicos.get(idServico) || `Serviço #${idServico || idContratacao}`;
                        const nomeCliente = `Cliente #${item.idCliente ?? '-'}`;
                        const descricao = item.descricao || 'Sem descrição adicional.';
                        const dataIso = item.dataInicio || '';
                        const dataFmt = formatarDataBr(dataIso);
                        const precoFmt = formatarMoedaBr(item.valor);

                        const botoesAcao = (!isAccepted && !isRejected)
                            ? `<div class="proposta-actions">
                                   <a href="#modal-aceite" class="btn btn-primary proposta-btn">Analisar proposta</a>
                                   <button type="button" class="btn proposta-btn proposta-btn-reject">Recusar</button>
                               </div>`
                            : '';

                        return `<li class="proposta-card ${cardClass}" data-id="${idContratacao}">
                            <div class="proposta-header">
                                <div>
                                    <div class="proposta-top">
                                        <h2 class="proposta-service">${escaparHtmlProposta(nomeServico)}</h2>
                                        <span class="proposta-status ${statusClass}">${statusLabel}</span>
                                    </div>
                                    <p class="proposta-meta">
                                        <span class="proposta-id">#CT-${String(idContratacao).padStart(4, '0')}</span>
                                        <span>Cliente: <strong>${escaparHtmlProposta(nomeCliente)}</strong></span>
                                    </p>
                                </div>
                                <strong class="proposta-price">${escaparHtmlProposta(precoFmt)}</strong>
                            </div>
                            <p class="proposta-desc">${escaparHtmlProposta(descricao)}</p>
                            <div class="proposta-footer">
                                <span class="proposta-date">Data de início solicitada: <time datetime="${escaparHtmlProposta(String(dataIso).slice(0, 10))}">${escaparHtmlProposta(dataFmt)}</time></span>
                                ${botoesAcao}
                            </div>
                        </li>`;
                    }).join('');
                }
            } catch (err) {
                listaEl.innerHTML = `<li class="proposta-card" style="text-align:center; padding:24px;">Não foi possível carregar as propostas (${escaparHtmlProposta((err && err.message) || 'erro de rede')}).</li>`;
            }
        }

        let propostaSelecionadaId = null;
        let cardSelecionado = null;

        configurarListaFiltravel({
            busca: '#propostas-busca',
            filtros: '.propostas-filter',
            classeAtiva: 'propostas-filter-active',
            itens: '.proposta-card',
            corresponde: porMapaDeClasses({
                pendentes: 'proposta-card-pending',
                aceitas: 'proposta-card-accepted',
                recusadas: 'proposta-card-rejected'
            })
        });

        function atualizarIndicadores() {
            const mapa = {
                '.propostas-kpi-pending': '.proposta-card-pending',
                '.propostas-kpi-accepted': '.proposta-card-accepted',
                '.propostas-kpi-rejected': '.proposta-card-rejected'
            };
            Object.keys(mapa).forEach((kpi) => {
                const valor = document.querySelector(kpi + ' .propostas-kpi-value');
                if (valor) valor.textContent = String(document.querySelectorAll(mapa[kpi]).length);
            });
        }
        atualizarIndicadores();

        const modal = document.getElementById('modal-aceite');
        const inputData = document.getElementById('data-finalizacao');
        const formAceite = document.querySelector('.propostas-accept-form');

        listaEl.addEventListener('click', async (event) => {
            const link = event.target.closest('a[href="#modal-aceite"]');
            const recusar = event.target.closest('.proposta-btn-reject');
            const card = event.target.closest('.proposta-card');
            if (!card) return;

            const idEl = card.querySelector('.proposta-id');
            const idContratacao = Number(card.dataset.id) || extrairIdNumerico(idEl && idEl.textContent, null);

            if (link && modal) {
                propostaSelecionadaId = idContratacao;
                cardSelecionado = card;

                const servico = card.querySelector('.proposta-service').textContent.trim();
                const id = idEl ? idEl.textContent.trim() : '';
                const cliente = card.querySelector('.proposta-meta strong');
                const preco = card.querySelector('.proposta-price');
                const data = card.querySelector('.proposta-date time');

                const titulo = modal.querySelector('.propostas-summary-top strong');
                const idModal = modal.querySelector('.propostas-summary-top .proposta-id');
                const dados = modal.querySelectorAll('.propostas-summary-data dd');
                if (titulo) titulo.textContent = servico;
                if (idModal) idModal.textContent = id;
                if (dados[0] && cliente) dados[0].textContent = cliente.textContent.trim();
                if (dados[1] && preco) dados[1].textContent = preco.textContent.trim();
                if (dados[2] && data) {
                    dados[2].innerHTML = `<time datetime="${data.dateTime || ''}">${data.textContent.trim()}</time>`;
                }
                if (inputData) {
                    inputData.min = (data && data.dateTime) ? data.dateTime : new Date().toISOString().slice(0, 10);
                    inputData.value = inputData.min;
                }
            }

            if (recusar) {
                if (!idContratacao) return;
                const servico = card.querySelector('.proposta-service').textContent.trim();
                if (!global.confirm('Deseja recusar a proposta "' + servico + '"?')) return;

                recusar.disabled = true;
                try {
                    await global.ElosApi.post(global.ElosApi.endpoints.negociacao.recusar(idContratacao));
                    card.classList.remove('proposta-card-pending');
                    card.classList.add('proposta-card-rejected');
                    const status = card.querySelector('.proposta-status');
                    if (status) {
                        status.className = 'proposta-status proposta-status-rejected';
                        status.textContent = 'Recusada';
                    }
                    const acoes = card.querySelector('.proposta-actions');
                    if (acoes) acoes.remove();
                    atualizarIndicadores();
                } catch (err) {
                    aviso(card, (err && err.message) || 'Não foi possível recusar a proposta.', 'erro');
                    recusar.disabled = false;
                }
            }
        });

        if (formAceite) {
            formAceite.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!propostaSelecionadaId) {
                    aviso(formAceite, 'ID da proposta não identificado.', 'erro');
                    return;
                }
                alternarBotao(formAceite, true, 'Confirmando...');
                try {
                    await global.ElosApi.post(global.ElosApi.endpoints.negociacao.aceitar(propostaSelecionadaId), {
                        dataFinalizacaoPrevista: inputData ? inputData.value : null
                    });
                    if (cardSelecionado) {
                        cardSelecionado.classList.remove('proposta-card-pending');
                        cardSelecionado.classList.add('proposta-card-accepted');
                        const status = cardSelecionado.querySelector('.proposta-status');
                        if (status) {
                            status.className = 'proposta-status proposta-status-accepted';
                            status.textContent = 'Aceita';
                        }
                        const acoes = cardSelecionado.querySelector('.proposta-actions');
                        if (acoes) acoes.remove();
                        atualizarIndicadores();
                    }
                    aviso(formAceite, 'Proposta aceita com sucesso!', 'sucesso');
                } catch (err) {
                    aviso(formAceite, (err && err.message) || 'Erro ao aceitar proposta.', 'erro');
                } finally {
                    alternarBotao(formAceite, false);
                }
            });
        }
    }

    // ---------- 3. Contratações do prestador (/contratacoes) ----------
    async function configurarContratacoesPrestador() {
        const listaEl = document.querySelector('.cp-list');
        if (!listaEl) return;

        function escaparHtmlCp(texto) {
            return String(texto == null ? '' : texto)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function formatarDataCp(iso) {
            if (!iso) return 'A definir';
            const partes = String(iso).slice(0, 10).split('-');
            if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
            return String(iso);
        }

        function formatarMoedaCp(valor) {
            const num = Number(valor);
            if (!Number.isFinite(num)) return 'R$ 0,00';
            return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }

        const usuario = global.ElosAuth && typeof global.ElosAuth.getUsuario === 'function'
            ? global.ElosAuth.getUsuario()
            : null;
        const idsPermitidos = new Set();
        if (usuario && ehIdPositivo(usuario.id)) idsPermitidos.add(Number(usuario.id));
        if (usuario && ehIdPositivo(usuario.idPrestador)) idsPermitidos.add(Number(usuario.idPrestador));

        if (global.ElosApi && typeof global.ElosApi.get === 'function') {
            try {
                const [respContratacoes, respServicos] = await Promise.all([
                    global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacoes),
                    global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos).catch(() => [])
                ]);

                const mapaServicos = new Map();
                const listaServicos = Array.isArray(respServicos) ? respServicos : (respServicos && Array.isArray(respServicos.content) ? respServicos.content : []);
                listaServicos.forEach((s) => {
                    if (s && s.id != null) {
                        mapaServicos.set(Number(s.id), s.nome || s.titulo || (s.tipoServico && s.tipoServico.nome) || s.descricao || `Serviço #${s.id}`);
                    }
                });

                const arrContratacoes = Array.isArray(respContratacoes) ? respContratacoes : (respContratacoes && Array.isArray(respContratacoes.content) ? respContratacoes.content : []);
                const minhasContratacoes = arrContratacoes.filter((item) => {
                    if (!item) return false;
                    const idPrest = Number(item.idPrestador);
                    return idsPermitidos.size === 0 || !Number.isFinite(idPrest) || idsPermitidos.has(idPrest);
                });

                if (minhasContratacoes.length === 0) {
                    listaEl.innerHTML = '<li class="cp-card" style="text-align:center; padding:24px;">Nenhuma contratação registrada até o momento.</li>';
                } else {
                    listaEl.innerHTML = minhasContratacoes.map((item) => {
                        const idContratacao = Number(item.idContratacao ?? item.id);
                        const statusRaw = String(item.status || 'NEGOCIANDO').toUpperCase();

                        let cardClass = 'cp-card-pending';
                        let statusClass = 'cp-status-pending';
                        let statusLabel = 'Pendente';

                        if (statusRaw === 'AGUARDANDO_PAGAMENTO') {
                            cardClass = 'cp-card-progress';
                            statusClass = 'cp-status-progress';
                            statusLabel = 'Aguardando pagamento';
                        } else if (statusRaw === 'EM_EXECUCAO' || statusRaw.includes('ANDAMENTO')) {
                            cardClass = 'cp-card-progress';
                            statusClass = 'cp-status-progress';
                            statusLabel = 'Em andamento';
                        } else if (statusRaw === 'CONCLUIDA' || statusRaw.includes('CONCLU')) {
                            cardClass = 'cp-card-done';
                            statusClass = 'cp-status-done';
                            statusLabel = 'Concluída';
                        } else if (statusRaw === 'CANCELADA' || statusRaw.includes('CANCEL') || statusRaw.includes('RECUS')) {
                            cardClass = 'cp-card-cancelled';
                            statusClass = 'cp-status-cancelled';
                            statusLabel = 'Cancelada';
                        }

                        const idServico = Number(item.idServico);
                        const nomeServico = mapaServicos.get(idServico) || `Serviço #${idServico || idContratacao}`;
                        const nomeCliente = `Cliente #${item.idCliente ?? '-'}`;
                        const precoFmt = formatarMoedaCp(item.valor);
                        const inicioFmt = formatarDataCp(item.dataInicio);
                        const entregaFmt = formatarDataCp(item.dataFinalizacaoPrevista || item.dataFinalizacao);

                        return `<li class="cp-card ${cardClass}" data-id="${idContratacao}">
                            <div class="cp-card-main">
                                <div class="cp-card-top">
                                    <h2 class="cp-service">${escaparHtmlCp(nomeServico)}</h2>
                                    <span class="cp-status ${statusClass}">${statusLabel}</span>
                                </div>
                                <p class="cp-client">Cliente: <strong>${escaparHtmlCp(nomeCliente)}</strong></p>
                                <p class="cp-id">Contratação #CT-${String(idContratacao).padStart(4, '0')}</p>
                            </div>

                            <dl class="cp-info">
                                <div class="cp-info-item">
                                    <dt>Valor</dt>
                                    <dd class="cp-price">${escaparHtmlCp(precoFmt)}</dd>
                                </div>
                                <div class="cp-info-item">
                                    <dt>Início</dt>
                                    <dd>${escaparHtmlCp(inicioFmt)}</dd>
                                </div>
                                <div class="cp-info-item">
                                    <dt>Previsão de entrega</dt>
                                    <dd>${escaparHtmlCp(entregaFmt)}</dd>
                                </div>
                            </dl>

                            <div class="cp-actions">
                                <a href="./detalhes-contratacao-prestador.html?id=${encodeURIComponent(String(idContratacao))}" class="btn btn-primary">Ver detalhes</a>
                            </div>
                        </li>`;
                    }).join('');
                }
            } catch (err) {
                listaEl.innerHTML = `<li class="cp-card" style="text-align:center; padding:24px;">Não foi possível carregar as contratações (${escaparHtmlCp((err && err.message) || 'erro de rede')}).</li>`;
            }
        }

        // Atualiza os 4 indicadores superiores (Total, Pendentes, Em andamento, Concluídas)
        const kpiValues = document.querySelectorAll('.cp-kpi-value');
        if (kpiValues.length >= 4) {
            const total = document.querySelectorAll('.cp-card[data-id]').length;
            const pendentes = document.querySelectorAll('.cp-card-pending').length;
            const emAndamento = document.querySelectorAll('.cp-card-progress').length;
            const concluidas = document.querySelectorAll('.cp-card-done').length;
            kpiValues[0].textContent = String(total);
            kpiValues[1].textContent = String(pendentes);
            kpiValues[2].textContent = String(emAndamento);
            kpiValues[3].textContent = String(concluidas);
        }

        configurarListaFiltravel({
            filtros: '.cp-filter',
            classeAtiva: 'cp-filter-active',
            itens: '.cp-card',
            corresponde: porMapaDeClasses({
                pendentes: 'cp-card-pending',
                'em andamento': 'cp-card-progress',
                concluidas: 'cp-card-done',
                canceladas: 'cp-card-cancelled'
            })
        });
    }

    // ---------- 4. Saldo e recebimentos (/pagamentos/saldo e /pagamentos/contratacao/{id}) ----------
    async function configurarSaldo() {
        const itens = document.querySelectorAll('.saldo-item');
        const detalhes = document.getElementById('detalhes-financeiros');
        if (!itens.length) return;

        // Consulta SaldoResponse(liberado, aReceber) no financeiro-service
        if (global.ElosApi && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            try {
                const saldo = await global.ElosApi.get(global.ElosApi.endpoints.financeiro.saldo);
                if (saldo) {
                    const kpis = document.querySelectorAll('.saldo-card-value');
                    if (kpis.length >= 2) {
                        if (saldo.liberado != null) kpis[0].textContent = formatarMoeda(saldo.liberado);
                        if (saldo.aReceber != null) kpis[1].textContent = formatarMoeda(saldo.aReceber);
                    }
                }
            } catch (_err) {
                // Mantém valores ilustrativos do HTML
            }
        }

        configurarListaFiltravel({
            busca: '#saldo-busca',
            filtros: '.saldo-filter',
            classeAtiva: 'saldo-filter-active',
            itens: '.saldo-item',
            texto: (item) => item.querySelector('.saldo-item-top').textContent,
            corresponde: porMapaDeClasses({
                liberados: 'saldo-status-released',
                parciais: 'saldo-status-partial',
                pendentes: 'saldo-status-pending'
            }, '.saldo-item-top .saldo-status')
        });

        if (!detalhes) return;

        const subtitulo = detalhes.querySelector('.saldo-details-sub');
        const idOriginal = subtitulo && subtitulo.querySelector('strong')
            ? subtitulo.querySelector('strong').textContent.trim()
            : '';
        const etapasTitulo = detalhes.querySelector('.saldo-stages-title');
        const etapas = detalhes.querySelector('.saldo-stages');
        const linkContrato = detalhes.querySelector('.saldo-contract-link');

        async function selecionar(item) {
            itens.forEach((outro) => outro.classList.remove('saldo-item-selected'));
            item.classList.add('saldo-item-selected');

            const id = item.querySelector('.saldo-item-id').textContent.trim();
            const servico = item.querySelector('.saldo-item-service').textContent.trim();
            const status = item.querySelector('.saldo-item-top .saldo-status');
            let bruto = lerMoeda(item.querySelector('.saldo-values dd').textContent);
            let liquido = lerMoeda(item.querySelector('.saldo-net').textContent);
            let comissao = bruto - liquido;

            const idNum = extrairIdNumerico(id, null);
            if (global.ElosApi && idNum && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
                try {
                    const pag = await global.ElosApi.get(
                        global.ElosApi.endpoints.financeiro.consultarContratacao(idNum)
                    );
                    if (pag && pag.valorTotal != null) {
                        bruto = Number(pag.valorTotal);
                        comissao = Number(pag.valorComissao || 0);
                        liquido = Number(pag.valorLiquido || (bruto - comissao));
                    }
                } catch (_err) {
                    // Mantém cálculo local
                }
            }

            if (subtitulo) {
                subtitulo.textContent = servico + ' • ';
                const forte = document.createElement('strong');
                forte.textContent = id;
                subtitulo.appendChild(forte);
            }

            const statusDetalhe = detalhes.querySelector('.saldo-details-header .saldo-status');
            if (statusDetalhe && status) {
                statusDetalhe.className = status.className;
                statusDetalhe.textContent = status.textContent.trim();
            }

            detalhes.querySelectorAll('.saldo-breakdown-row').forEach((linha) => {
                const rotulo = normalizar(linha.querySelector('dt').textContent);
                const valor = linha.querySelector('dd');
                if (rotulo === 'valor total contratado') valor.textContent = formatarMoeda(bruto);
                else if (rotulo === 'valor da comissao') valor.textContent = '- ' + formatarMoeda(comissao);
                else if (rotulo === 'valor liquido') valor.textContent = formatarMoeda(liquido);
                else if (rotulo === 'situacao do pagamento' && status) valor.textContent = status.textContent.trim();
            });

            const exibirEtapas = id === idOriginal;
            if (etapasTitulo) etapasTitulo.style.display = exibirEtapas ? '' : 'none';
            if (etapas) etapas.style.display = exibirEtapas ? '' : 'none';

            if (linkContrato) {
                linkContrato.href = './detalhes-contratacao-prestador.html?id=' + encodeURIComponent(id.replace('#', ''));
            }
        }

        itens.forEach((item) => {
            const botao = item.querySelector('.saldo-detail-btn');
            if (botao) botao.addEventListener('click', () => selecionar(item));
        });

        const idUrl = parametroUrl('id');
        if (idUrl) {
            const alvo = Array.from(itens).find(
                (item) => item.querySelector('.saldo-item-id').textContent.trim() === '#' + idUrl
            );
            if (alvo) selecionar(alvo);
        }
    }

    // ---------- 5. Avaliações recebidas (/reputacao/{idUsuario}) ----------
    async function configurarAvaliacoesPrestador() {
        const lista = document.querySelector('.avp-list');
        if (!lista) return;

        const usuario = global.ElosAuth ? global.ElosAuth.getUsuario() : null;
        if (global.ElosApi && usuario && usuario.id) {
            try {
                const rep = await global.ElosApi.get(
                    `${global.ElosApi.endpoints.reputacao.porUsuario(usuario.id)}?papel=PRESTADOR`
                );
                const scoreEl = document.querySelector('.avp-score-value, .reputacao-score');
                if (rep && scoreEl && rep.media != null) {
                    scoreEl.textContent = Number(rep.media).toFixed(1);
                }
            } catch (_err) {
                // Mantém dados ilustrativos
            }
        }

        function notaDoCard(card) {
            const estrelas = card.querySelector('.avp-stars');
            const correspondencia = estrelas && /Nota\s+(\d)/i.exec(estrelas.getAttribute('aria-label') || '');
            return correspondencia ? correspondencia[1] : '';
        }

        configurarListaFiltravel({
            filtros: '.avp-filter',
            classeAtiva: 'avp-filter-active',
            itens: '.avp-card',
            corresponde: (card, filtro) => {
                const nota = filtro.replace(/\D/g, '');
                return !nota || notaDoCard(card) === nota;
            }
        });

        const ordenacao = document.getElementById('ordenar-avaliacoes');
        if (ordenacao) {
            ordenacao.addEventListener('change', () => {
                const cards = Array.from(lista.querySelectorAll('.avp-card'));
                const fator = ordenacao.value === 'antigas' ? 1 : -1;
                cards.sort((a, b) => {
                    const da = (a.querySelector('time.avp-date') || {}).dateTime || '';
                    const db = (b.querySelector('time.avp-date') || {}).dateTime || '';
                    return da < db ? -fator : da > db ? fator : 0;
                });
                cards.forEach((card) => lista.appendChild(card));
            });
        }
    }

    // ---------- 6. Suporte do prestador (/tickets) ----------
    function configurarSuportePrestador() {
        if (!document.querySelector('.sp-ticket')) return;

        configurarListaFiltravel({
            filtros: '.sp-filter',
            classeAtiva: 'sp-filter-active',
            itens: '.sp-ticket',
            corresponde: porMapaDeClasses({
                abertos: 'sp-status-open',
                'em atendimento': 'sp-status-progress',
                encerrados: 'sp-status-closed'
            }, '.sp-ticket-top .sp-status')
        });

        const protocolo = parametroUrl('protocolo');
        const idTicketAtivo = extrairIdNumerico(protocolo, 18);

        if (protocolo) {
            document.querySelectorAll('.sp-ticket').forEach((ticket) => {
                const ativo = ticket.querySelector('.sp-protocol').textContent.trim() === '#' + protocolo;
                ticket.classList.toggle('sp-ticket-active', ativo);
                if (ativo) ticket.setAttribute('aria-current', 'true');
                else ticket.removeAttribute('aria-current');
            });
        }

        const formResposta = document.querySelector('.sp-reply-form');
        if (formResposta) {
            formResposta.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(formResposta)) return;
                const campo = formResposta.querySelector('#sp-resposta');
                const texto = campo.value.trim();

                alternarBotao(formResposta, true, 'Enviando...');
                try {
                    if (global.ElosApi && idTicketAtivo) {
                        await global.ElosApi.post(
                            global.ElosApi.endpoints.suporte.mensagens(idTicketAtivo),
                            { mensagem: texto }
                        );
                    }
                    const mensagens = formResposta.closest('.sp-detail-card').querySelector('.sp-messages');
                    const nomePrestador = (global.ElosAuth && global.ElosAuth.getUsuario() && global.ElosAuth.getUsuario().name) || 'Marcos Costa';
                    anexarMensagem(mensagens, 'sp-message sp-message-provider', 'sp-bubble', 'sp-time', texto, nomePrestador);
                    campo.value = '';
                } catch (err) {
                    aviso(formResposta, (err && err.message) || 'Erro ao responder chamado.', 'erro');
                } finally {
                    alternarBotao(formResposta, false);
                }
            });
        }

        const selectContratacao = document.getElementById('contratacao-relacionada');
        const contratacao = parametroUrl('contratacao');
        if (selectContratacao && contratacao) {
            const existe = Array.from(selectContratacao.options).some((o) => o.value === contratacao);
            if (existe) selectContratacao.value = contratacao;
        }

        const formNovo = document.querySelector('.sp-new-form');
        if (formNovo) {
            formNovo.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(formNovo)) return;

                const catEl = formNovo.querySelector('#categoria-problema, #categoriaProblema, select');
                const msgEl = formNovo.querySelector('textarea');
                const payload = {
                    categoriaProblema: catEl ? catEl.value : 'OUTRO',
                    mensagem: msgEl ? msgEl.value.trim() : '',
                    idContratacao: selectContratacao && selectContratacao.value
                        ? extrairIdNumerico(selectContratacao.value, null)
                        : null
                };

                alternarBotao(formNovo, true, 'Enviando...');
                try {
                    const criado = await global.ElosApi.post(global.ElosApi.endpoints.suporte.tickets, payload);
                    const prot = criado && criado.protocolo ? ` (${criado.protocolo})` : '';
                    aviso(formNovo, `Chamado registrado com sucesso${prot}!`, 'sucesso');
                    formNovo.reset();
                } catch (err) {
                    aviso(formNovo, (err && err.message) || 'Erro ao abrir chamado.', 'erro');
                } finally {
                    alternarBotao(formNovo, false);
                }
            });
            formNovo.addEventListener('reset', () => {
                if (global.ElosAuth) global.ElosAuth.limparAvisoForm(formNovo);
            });
        }
    }

    // ---------- 7. Chat do prestador (/chats/{id}/mensagens) ----------
    function formatarDataHoraChatPrestador(dataHoraIso) {
        if (!dataHoraIso) return horaAtual().texto;
        const dt = new Date(dataHoraIso);
        if (Number.isNaN(dt.getTime())) return String(dataHoraIso);
        return dt.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function renderizarMensagemChatPrestador(lista, msg, idUsuarioLogado, nomeCliente) {
        const enviadaPorMim = idUsuarioLogado != null && Number(msg.idRemetente) === Number(idUsuarioLogado);
        const bloco = document.createElement('div');
        bloco.className = `chat-message ${enviadaPorMim ? 'chat-message-sent' : 'chat-message-received'}`;

        const bolha = document.createElement('p');
        bolha.className = 'chat-bubble';
        bolha.textContent = msg.texto || (msg.anexos && msg.anexos.length ? '[Arquivo anexado]' : '');

        const rodape = document.createElement('p');
        rodape.className = 'chat-time';
        if (!enviadaPorMim && nomeCliente) {
            rodape.appendChild(document.createTextNode(`${nomeCliente} • `));
        }
        const tempo = document.createElement('time');
        tempo.textContent = formatarDataHoraChatPrestador(msg.dataHora);
        rodape.appendChild(tempo);

        bloco.appendChild(bolha);
        bloco.appendChild(rodape);
        lista.appendChild(bloco);
    }

    async function configurarChatPrestador() {
        const form = document.querySelector('.chat-form');
        const mensagens = document.querySelector('.chat-messages');
        if (!form || !mensagens || !document.querySelector('.prestador-main')) return;

        const campo = form.querySelector('#chat-mensagem');
        const arquivo = form.querySelector('#chat-arquivo');
        const idContratacao = extrairIdNumerico(parametroUrl('id'), null);
        const usuario = global.ElosAuth ? global.ElosAuth.getUsuario() : null;
        const idUsuarioLogado = usuario ? usuario.id : null;
        let nomeCliente = 'Cliente';

        if (global.ElosApi && idContratacao && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            try {
                const [detalhe, respServicos] = await Promise.all([
                    global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacaoPorId(idContratacao)).catch(() => null),
                    global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos).catch(() => [])
                ]);

                if (detalhe) {
                    const mapaServicos = new Map();
                    const listaServicos = Array.isArray(respServicos) ? respServicos : (respServicos && Array.isArray(respServicos.content) ? respServicos.content : []);
                    listaServicos.forEach((s) => {
                        if (s && s.id != null) {
                            mapaServicos.set(Number(s.id), s.nome || s.titulo || (s.tipoServico && s.tipoServico.nome) || s.descricao || `Serviço #${s.id}`);
                        }
                    });

                    const codigoFormatado = `#CT-${String(idContratacao).padStart(4, '0')}`;
                    const nomeServico = mapaServicos.get(Number(detalhe.idServico)) || `Serviço #${detalhe.idServico || idContratacao}`;
                    nomeCliente = `Cliente #${detalhe.idCliente ?? '-'}`;
                    const statusRaw = String(detalhe.status || 'NEGOCIANDO').toUpperCase();

                    let statusClass = 'prestador-status prestador-status-pending';
                    let statusLabel = 'Pendente';
                    if (statusRaw === 'AGUARDANDO_PAGAMENTO') {
                        statusClass = 'prestador-status prestador-status-progress';
                        statusLabel = 'Aguardando pagamento';
                    } else if (statusRaw === 'EM_EXECUCAO' || statusRaw.includes('ANDAMENTO')) {
                        statusClass = 'prestador-status prestador-status-progress';
                        statusLabel = 'Em andamento';
                    } else if (statusRaw === 'CONCLUIDA' || statusRaw.includes('CONCLU')) {
                        statusClass = 'prestador-status prestador-status-done';
                        statusLabel = 'Concluída';
                    } else if (statusRaw === 'CANCELADA' || statusRaw.includes('CANCEL') || statusRaw.includes('RECUS')) {
                        statusClass = 'prestador-status prestador-status-cancelled';
                        statusLabel = 'Cancelada';
                    }

                    const backLink = document.querySelector('.chat-back');
                    if (backLink) backLink.href = `./detalhes-contratacao-prestador.html?id=${encodeURIComponent(String(idContratacao))}`;

                    const avatarEl = document.querySelector('.chat-avatar');
                    if (avatarEl) avatarEl.textContent = `C${detalhe.idCliente ?? ''}`;
                    const clientNameEl = document.querySelector('.chat-provider-name');
                    if (clientNameEl) clientNameEl.textContent = nomeCliente;
                    const clientRoleEl = document.querySelector('.chat-provider-role');
                    if (clientRoleEl) clientRoleEl.textContent = 'Cliente contratante • Plataforma Elos';

                    const servEl = document.querySelector('.chat-contract-service');
                    if (servEl) servEl.textContent = nomeServico;
                    const idEl = document.querySelector('.chat-contract-id');
                    if (idEl) idEl.textContent = `Contratação ${codigoFormatado}`;

                    const statusEl = document.querySelector('.chat-contract .prestador-status');
                    if (statusEl) {
                        statusEl.className = statusClass;
                        statusEl.textContent = statusLabel;
                    }
                }
            } catch (_err) {
                // Ignora falha no cabeçalho
            }

            try {
                const historico = await global.ElosApi.get(
                    global.ElosApi.endpoints.comunicacao.mensagens(idContratacao)
                );
                mensagens.innerHTML = '';
                if (Array.isArray(historico) && historico.length > 0) {
                    historico.forEach((m) => renderizarMensagemChatPrestador(mensagens, m, idUsuarioLogado, nomeCliente));
                    mensagens.scrollTop = mensagens.scrollHeight;
                } else {
                    const vazio = document.createElement('p');
                    vazio.className = 'chat-date-separator';
                    vazio.textContent = 'Nenhuma mensagem enviada ainda. Inicie a conversa abaixo.';
                    mensagens.appendChild(vazio);
                }
            } catch (_err) {
                mensagens.innerHTML = '<p class="chat-date-separator">Não foi possível carregar o histórico de mensagens.</p>';
            }
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const texto = campo.value.trim();
            const file = arquivo && arquivo.files ? arquivo.files[0] : null;
            if (!texto && !file) return;

            try {
                let respostaMsg = null;
                if (global.ElosApi && idContratacao) {
                    if (file) {
                        const fd = new FormData();
                        fd.append('arquivo', file);
                        if (texto) fd.append('texto', texto);
                        respostaMsg = await global.ElosApi.post(global.ElosApi.endpoints.comunicacao.anexos(idContratacao), fd);
                    } else {
                        respostaMsg = await global.ElosApi.post(global.ElosApi.endpoints.comunicacao.mensagens(idContratacao), { texto });
                    }
                }

                const placeholder = mensagens.querySelector('.chat-date-separator');
                if (placeholder && placeholder.textContent.includes('Nenhuma mensagem')) {
                    placeholder.remove();
                }

                renderizarMensagemChatPrestador(
                    mensagens,
                    respostaMsg || { idRemetente: idUsuarioLogado, texto: texto || file.name, dataHora: new Date().toISOString() },
                    idUsuarioLogado,
                    nomeCliente
                );
                mensagens.scrollTop = mensagens.scrollHeight;

                campo.value = '';
                campo.placeholder = 'Digite sua mensagem...';
                if (arquivo) arquivo.value = '';
                campo.focus();
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao enviar mensagem.', 'erro');
            }
        });

        if (arquivo && campo) {
            arquivo.addEventListener('change', () => {
                const selecionado = arquivo.files && arquivo.files[0];
                if (!selecionado) return;
                if (selecionado.size > 10 * 1024 * 1024) {
                    arquivo.value = '';
                    campo.placeholder = 'Arquivo acima de 10 MB não permitido. Digite sua mensagem...';
                    return;
                }
                campo.placeholder = 'Anexo selecionado: ' + selecionado.name;
            });
        }
    }
    // ---------- 8. Portfólio (/portfolio/meu e /portfolio/meu/fotos) ----------
    function validarImagem(input, alvoAviso, elementoNome) {
        const arquivo = input.files && input.files[0];
        if (!arquivo) return false;
        if (TIPOS_IMAGEM.indexOf(arquivo.type) === -1) {
            input.value = '';
            aviso(alvoAviso, 'Formato inválido. Envie uma imagem JPEG, PNG ou WEBP.', 'erro');
            return false;
        }
        if (arquivo.size > TAMANHO_MAXIMO_IMAGEM) {
            input.value = '';
            aviso(alvoAviso, 'A imagem excede o limite de 5 MB.', 'erro');
            return false;
        }
        if (global.ElosAuth) global.ElosAuth.limparAvisoForm(alvoAviso);
        if (elementoNome) elementoNome.textContent = 'Selecionado: ' + arquivo.name;
        return true;
    }

    async function configurarPortfolio() {
        const form = document.querySelector('.portfolio-form');
        if (!form) return;

        const descEl = form.querySelector('#descricao-profissional');
        const curriculoEl = form.querySelector('#curriculo-qualificacoes');
        const cidadeEl = form.querySelector('#cidade');
        const regiaoEl = form.querySelector('#regiao');
        const fotoUrlEl = document.getElementById('foto-perfil-url');
        const avatarPreview = document.querySelector('.portfolio-photo-initials');
        const linkPublico = form.querySelector('.portfolio-public-link');
        const galeria = document.querySelector('.portfolio-gallery');
        const formFoto = document.querySelector('.portfolio-add-photo');
        const novaFoto = document.getElementById('nova-foto');
        const descFotoEl = document.getElementById('descricao-foto');
        const btnAddFoto = formFoto ? formFoto.querySelector('button[type="submit"]') : null;

        let portfolioExiste = false;
        let fotoPerfilAtual = null;
        let fotoPerfilAlterada = false;
        const objectUrlsAtivas = [];

        function obterIniciais(nome) {
            const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
            if (!partes.length) return 'PR';
            if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
            return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
        }

        function validarUrlFotoPerfil(valor) {
            const limpo = String(valor || '').trim();
            if (!limpo) return { valido: true, url: null };
            if (limpo.length > 255) {
                return { valido: false, erro: 'A URL da foto de perfil deve ter no máximo 255 caracteres.' };
            }
            try {
                const parsed = new URL(limpo);
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                    return { valido: false, erro: 'A URL da foto de perfil deve usar protocolo HTTP ou HTTPS.' };
                }
                return { valido: true, url: parsed.href };
            } catch (_err) {
                return { valido: false, erro: 'Informe uma URL HTTP ou HTTPS válida para a foto de perfil.' };
            }
        }

        function ehErroPortfolioNaoCadastrado(err) {
            if (!err || err.status !== 404) return false;
            const textos = [];
            if (typeof err.message === 'string') textos.push(err.message);
            if (typeof err.payload === 'string') {
                textos.push(err.payload);
            } else if (err.payload && typeof err.payload === 'object') {
                ['mensagem', 'message', 'erro', 'error'].forEach((k) => {
                    if (typeof err.payload[k] === 'string') textos.push(err.payload[k]);
                });
            }
            return textos.some((t) => normalizar(t).replace(/\.$/, '') === 'portfolio nao cadastrado');
        }

        function atualizarIdentificacaoUsuario() {
            const usuario = global.ElosAuth && typeof global.ElosAuth.getUsuario === 'function'
                ? global.ElosAuth.getUsuario()
                : null;
            const iniciais = obterIniciais(usuario && usuario.name);
            const nomeTop = document.querySelector('.prestador-user-name');
            const avatarTop = document.querySelector('.prestador-user-avatar');
            if (nomeTop && usuario && usuario.name) nomeTop.textContent = usuario.name;
            if (avatarTop) avatarTop.textContent = iniciais;
            if (avatarPreview) {
                avatarPreview.textContent = iniciais;
                avatarPreview.setAttribute('aria-label', usuario && usuario.name ? `Avatar de ${usuario.name}` : 'Avatar do prestador');
            }
            if (linkPublico && usuario && ehIdPositivo(usuario.idPrestador)) {
                linkPublico.href = `./perfil-prestador.html?id=${encodeURIComponent(String(usuario.idPrestador))}`;
            }
        }

        function atualizarPreviewFotoPerfil(urlFoto) {
            if (!avatarPreview) return;
            const validacao = validarUrlFotoPerfil(urlFoto);
            if (validacao.valido && validacao.url) {
                avatarPreview.style.backgroundImage = `url("${validacao.url.replace(/"/g, '%22')}")`;
                avatarPreview.style.backgroundSize = 'cover';
                avatarPreview.style.backgroundPosition = 'center';
                avatarPreview.style.color = 'transparent';
            } else {
                avatarPreview.style.backgroundImage = '';
                avatarPreview.style.backgroundSize = '';
                avatarPreview.style.backgroundPosition = '';
                avatarPreview.style.color = '';
            }
        }

        function atualizarContadores() {
            form.querySelectorAll('textarea[maxlength]').forEach((campo) => {
                const field = campo.closest('.portfolio-field');
                const contador = field && field.querySelector('.portfolio-counter');
                const maximo = campo.getAttribute('maxlength');
                if (contador && maximo) {
                    contador.textContent = campo.value.length + ' / ' + maximo + ' caracteres';
                }
            });
        }

        function liberarObjectUrls() {
            while (objectUrlsAtivas.length > 0) {
                const url = objectUrlsAtivas.pop();
                try {
                    if (global.URL && typeof global.URL.revokeObjectURL === 'function') {
                        global.URL.revokeObjectURL(url);
                    }
                } catch (_err) {
                    // Ignora falha ao revogar ObjectURL
                }
            }
        }

        if (typeof global.addEventListener === 'function') {
            global.addEventListener('beforeunload', liberarObjectUrls);
            global.addEventListener('pagehide', liberarObjectUrls);
        }

        function alternarFormularioFotos(habilitado) {
            if (btnAddFoto) btnAddFoto.disabled = !habilitado;
            if (novaFoto) novaFoto.disabled = !habilitado;
            if (descFotoEl) descFotoEl.disabled = !habilitado;
        }

        function renderizarEstadoGaleria(mensagem, incluirTentarNovamente) {
            if (!galeria) return;
            liberarObjectUrls();
            galeria.textContent = '';

            const li = document.createElement('li');
            li.className = 'portfolio-gallery-item';
            li.style.justifyContent = 'center';
            li.style.textAlign = 'center';
            li.style.padding = '20px 16px';
            li.textContent = mensagem;

            if (incluirTentarNovamente) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary';
                btn.textContent = 'Tentar novamente';
                btn.style.marginTop = '10px';
                btn.addEventListener('click', () => carregarPortfolio());
                li.appendChild(btn);
            }

            galeria.appendChild(li);
        }

        async function carregarImagemProtegida(idFoto, imgEl, placeholderEl) {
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
                // Mantém placeholder seguro em caso de falha
            }
        }

        function renderizarGaleria(fotos) {
            if (!galeria) return;
            liberarObjectUrls();
            galeria.textContent = '';

            const validas = Array.isArray(fotos) ? fotos.filter((f) => f && ehIdPositivo(f.id)) : [];
            if (!validas.length) {
                renderizarEstadoGaleria('Nenhuma fotografia cadastrada na galeria ainda.', false);
                return;
            }

            validas.forEach((foto) => {
                const idFoto = Number(foto.id);
                const descTexto = String(foto.descricao || '').trim();

                const li = document.createElement('li');
                li.className = 'portfolio-gallery-item';
                li.dataset.id = String(idFoto);

                const figure = document.createElement('figure');
                figure.className = 'portfolio-figure';

                const placeholder = document.createElement('div');
                placeholder.className = 'portfolio-thumb portfolio-thumb-placeholder';
                placeholder.setAttribute('aria-hidden', 'true');
                const spanPh = document.createElement('span');
                spanPh.textContent = 'Carregando imagem...';
                placeholder.appendChild(spanPh);

                const img = document.createElement('img');
                img.className = 'portfolio-thumb';
                img.alt = descTexto || `Fotografia do trabalho #${idFoto}`;
                img.style.display = 'none';
                img.style.objectFit = 'cover';
                img.style.width = '100%';

                const caption = document.createElement('figcaption');
                caption.className = 'portfolio-caption';
                caption.textContent = descTexto || `Fotografia #${idFoto}`;

                figure.appendChild(placeholder);
                figure.appendChild(img);
                figure.appendChild(caption);

                const btnRemover = document.createElement('button');
                btnRemover.type = 'button';
                btnRemover.className = 'portfolio-remove-btn';
                btnRemover.textContent = 'Remover';

                li.appendChild(figure);
                li.appendChild(btnRemover);
                galeria.appendChild(li);

                carregarImagemProtegida(idFoto, img, placeholder);
            });
        }

        async function carregarPortfolio() {
            if (!global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;
            alternarFormularioFotos(false);
            renderizarEstadoGaleria('Carregando portfólio...', false);

            try {
                const meu = await global.ElosApi.get(global.ElosApi.endpoints.catalogo.meuPortfolio);
                portfolioExiste = true;
                fotoPerfilAtual = meu && typeof meu.fotoPerfil === 'string' && meu.fotoPerfil.trim()
                    ? meu.fotoPerfil.trim()
                    : null;
                fotoPerfilAlterada = false;

                if (descEl) descEl.value = (meu && meu.descricao) || '';
                if (curriculoEl) curriculoEl.value = (meu && meu.curriculo) || '';
                if (cidadeEl) cidadeEl.value = (meu && meu.cidade) || '';
                if (regiaoEl) regiaoEl.value = (meu && meu.regiao) || '';
                if (fotoUrlEl) fotoUrlEl.value = fotoPerfilAtual || '';
                if (linkPublico && meu && ehIdPositivo(meu.idPrestador)) {
                    linkPublico.href = `./perfil-prestador.html?id=${encodeURIComponent(String(meu.idPrestador))}`;
                }

                atualizarPreviewFotoPerfil(fotoPerfilAtual);
                atualizarContadores();
                alternarFormularioFotos(true);
                renderizarGaleria(meu && meu.fotos);
            } catch (err) {
                if (ehErroPortfolioNaoCadastrado(err)) {
                    portfolioExiste = false;
                    fotoPerfilAtual = null;
                    fotoPerfilAlterada = false;
                    if (descEl) descEl.value = '';
                    if (curriculoEl) curriculoEl.value = '';
                    if (cidadeEl) cidadeEl.value = '';
                    if (regiaoEl) regiaoEl.value = '';
                    if (fotoUrlEl) fotoUrlEl.value = '';
                    atualizarPreviewFotoPerfil(null);
                    atualizarContadores();
                    alternarFormularioFotos(false);
                    renderizarEstadoGaleria('Salve seu portfólio antes de enviar fotografias de trabalhos.', false);
                    aviso(form, 'Você ainda não cadastrou seu portfólio. Preencha cidade e região e clique em Salvar alterações.', 'info');
                    return;
                }

                alternarFormularioFotos(false);
                renderizarEstadoGaleria((err && err.message) || 'Não foi possível carregar o portfólio.', true);
                aviso(form, (err && err.message) || 'Erro ao carregar o portfólio.', 'erro');
            }
        }

        atualizarIdentificacaoUsuario();

        form.querySelectorAll('textarea[maxlength]').forEach((campo) => {
            campo.addEventListener('input', atualizarContadores);
        });
        atualizarContadores();

        if (fotoUrlEl) {
            fotoUrlEl.addEventListener('input', () => {
                fotoPerfilAlterada = true;
                atualizarPreviewFotoPerfil(fotoUrlEl.value);
            });
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const cidade = cidadeEl ? cidadeEl.value.trim() : '';
            const regiao = regiaoEl ? regiaoEl.value.trim() : '';
            const curriculo = curriculoEl ? curriculoEl.value.trim() : '';
            const descricao = descEl ? descEl.value.trim() : '';

            if (!cidade || cidade.length > 80) {
                aviso(form, 'Informe a cidade (obrigatória, máximo de 80 caracteres).', 'erro');
                if (cidadeEl) cidadeEl.focus();
                return;
            }
            if (!regiao || regiao.length > 40) {
                aviso(form, 'Informe a região (obrigatória, máximo de 40 caracteres).', 'erro');
                if (regiaoEl) regiaoEl.focus();
                return;
            }
            if (curriculo.length > 255) {
                aviso(form, 'O currículo deve ter no máximo 255 caracteres.', 'erro');
                if (curriculoEl) curriculoEl.focus();
                return;
            }
            if (descricao.length > 255) {
                aviso(form, 'A descrição profissional deve ter no máximo 255 caracteres.', 'erro');
                if (descEl) descEl.focus();
                return;
            }

            let fotoPerfilPayload = fotoPerfilAtual;
            if (fotoUrlEl && fotoPerfilAlterada) {
                const validacaoFoto = validarUrlFotoPerfil(fotoUrlEl.value);
                if (!validacaoFoto.valido) {
                    aviso(form, validacaoFoto.erro, 'erro');
                    fotoUrlEl.focus();
                    return;
                }
                fotoPerfilPayload = validacaoFoto.url;
            }

            // PortfolioRequest(fotoPerfil, curriculo, cidade, regiao, descricao)
            const payload = {
                fotoPerfil: fotoPerfilPayload,
                curriculo: curriculo || null,
                cidade,
                regiao,
                descricao: descricao || null
            };

            alternarBotao(form, true, 'Salvando...');
            try {
                const salvo = await global.ElosApi.put(global.ElosApi.endpoints.catalogo.meuPortfolio, payload);
                portfolioExiste = true;
                fotoPerfilAtual = salvo && typeof salvo.fotoPerfil === 'string' && salvo.fotoPerfil.trim()
                    ? salvo.fotoPerfil.trim()
                    : fotoPerfilPayload;
                fotoPerfilAlterada = false;
                aviso(form, 'Portfólio salvo com sucesso!', 'sucesso');
                await carregarPortfolio();
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao salvar portfólio.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });

        if (formFoto && novaFoto) {
            const dica = formFoto.querySelector('.portfolio-dropzone .portfolio-hint');
            novaFoto.addEventListener('change', () => validarImagem(novaFoto, formFoto, dica));
            formFoto.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!portfolioExiste) {
                    aviso(formFoto, 'Salve seu portfólio antes de enviar fotografias.', 'erro');
                    return;
                }
                if (!validarFormulario(formFoto)) return;

                const arquivo = novaFoto.files && novaFoto.files[0];
                if (!arquivo) {
                    aviso(formFoto, 'Selecione uma imagem JPEG, PNG ou WEBP.', 'erro');
                    return;
                }
                if (!validarImagem(novaFoto, formFoto, dica)) return;

                const fd = new FormData();
                fd.append('arquivo', arquivo);
                if (descFotoEl && descFotoEl.value.trim()) {
                    fd.append('descricao', descFotoEl.value.trim().slice(0, 120));
                }

                alternarBotao(formFoto, true, 'Enviando...');
                try {
                    await global.ElosApi.post(global.ElosApi.endpoints.catalogo.minhasFotosPortfolio, fd);
                    aviso(formFoto, 'Fotografia adicionada ao portfólio com sucesso!', 'sucesso');
                    formFoto.reset();
                    await carregarPortfolio();
                } catch (err) {
                    aviso(formFoto, (err && err.message) || 'Erro ao enviar fotografia.', 'erro');
                } finally {
                    alternarBotao(formFoto, false);
                }
            });
        }

        if (galeria) {
            galeria.addEventListener('click', async (event) => {
                const botao = event.target.closest('.portfolio-remove-btn');
                if (!botao) return;
                const item = botao.closest('.portfolio-gallery-item');
                const idFoto = item && ehIdPositivo(item.dataset.id) ? Number(item.dataset.id) : null;
                if (!idFoto) return;

                if (!global.confirm('Deseja remover esta fotografia da galeria?')) return;

                botao.disabled = true;
                try {
                    await global.ElosApi.delete(global.ElosApi.endpoints.catalogo.removerFotoPortfolio(idFoto));
                    await carregarPortfolio();
                } catch (err) {
                    botao.disabled = false;
                    aviso(galeria, (err && err.message) || 'Erro ao remover fotografia.', 'erro');
                }
            });
        }

        await carregarPortfolio();
    }

    // ---------- 9. Detalhes da contratação (prestador) ----------
    async function configurarDetalhesContratacaoPrestador() {
        const gerenciar = document.querySelector('.dcp-manage');
        if (!gerenciar) return;

        const idContratacao = extrairIdNumerico(parametroUrl('id'), null);

        function formatarDataDcp(iso) {
            if (!iso) return 'A definir';
            const partes = String(iso).slice(0, 10).split('-');
            if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
            return String(iso);
        }

        function formatarMoedaDcp(valor) {
            const num = Number(valor);
            if (!Number.isFinite(num)) return 'R$ 0,00';
            return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }

        if (global.ElosApi && typeof global.ElosApi.get === 'function' && idContratacao) {
            try {
                const [detalhe, respServicos] = await Promise.all([
                    global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacaoPorId(idContratacao)),
                    global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos).catch(() => [])
                ]);

                if (detalhe) {
                    const mapaServicos = new Map();
                    const listaServicos = Array.isArray(respServicos) ? respServicos : (respServicos && Array.isArray(respServicos.content) ? respServicos.content : []);
                    listaServicos.forEach((s) => {
                        if (s && s.id != null) {
                            mapaServicos.set(Number(s.id), s.nome || s.titulo || (s.tipoServico && s.tipoServico.nome) || s.descricao || `Serviço #${s.id}`);
                        }
                    });

                    const codigoFormatado = `#CT-${String(idContratacao).padStart(4, '0')}`;
                    const nomeServico = mapaServicos.get(Number(detalhe.idServico)) || `Serviço #${detalhe.idServico || idContratacao}`;
                    const nomeCliente = `Cliente #${detalhe.idCliente ?? '-'}`;
                    const precoFmt = formatarMoedaDcp(detalhe.valor);
                    const inicioFmt = formatarDataDcp(detalhe.dataInicio);
                    const entregaFmt = formatarDataDcp(detalhe.dataFinalizacaoPrevista || detalhe.dataFinalizacao);
                    const statusRaw = String(detalhe.status || 'NEGOCIANDO').toUpperCase();

                    let statusClass = 'prestador-status prestador-status-pending';
                    let statusLabel = 'Pendente';
                    if (statusRaw === 'AGUARDANDO_PAGAMENTO') {
                        statusClass = 'prestador-status prestador-status-progress';
                        statusLabel = 'Aguardando pagamento';
                    } else if (statusRaw === 'EM_EXECUCAO' || statusRaw.includes('ANDAMENTO')) {
                        statusClass = 'prestador-status prestador-status-progress';
                        statusLabel = 'Em andamento';
                    } else if (statusRaw === 'CONCLUIDA' || statusRaw.includes('CONCLU')) {
                        statusClass = 'prestador-status prestador-status-done';
                        statusLabel = 'Concluída';
                    } else if (statusRaw === 'CANCELADA' || statusRaw.includes('CANCEL') || statusRaw.includes('RECUS')) {
                        statusClass = 'prestador-status prestador-status-cancelled';
                        statusLabel = 'Cancelada';
                    }

                    const idEl = document.querySelector('.dcp-id');
                    if (idEl) idEl.textContent = `Contratação ${codigoFormatado}`;

                    const servicoEl = document.querySelector('.dcp-service');
                    if (servicoEl) servicoEl.textContent = nomeServico;

                    const statusEl = document.querySelector('.dcp-top .prestador-status');
                    if (statusEl) {
                        statusEl.className = statusClass;
                        statusEl.textContent = statusLabel;
                    }

                    const clienteLinhaEl = document.querySelector('.dcp-client-line strong');
                    if (clienteLinhaEl) clienteLinhaEl.textContent = nomeCliente;

                    const precoEl = document.querySelector('.dcp-price');
                    if (precoEl) precoEl.textContent = precoFmt;

                    const infoItems = document.querySelectorAll('.dcp-info-grid .dcp-info-item dd');
                    if (infoItems[1]) infoItems[1].textContent = inicioFmt;
                    if (infoItems[2]) infoItems[2].textContent = entregaFmt;

                    const textosDesc = document.querySelectorAll('.dcp-text');
                    if (textosDesc[0]) textosDesc[0].textContent = detalhe.descricao || 'Sem descrição adicional informada pelo cliente.';
                    if (textosDesc[1]) textosDesc[1].remove();

                    const avatarEl = document.querySelector('.dcp-avatar');
                    if (avatarEl) avatarEl.textContent = `C${detalhe.idCliente ?? ''}`;
                    const clientNameEl = document.querySelector('.dcp-client-name');
                    if (clientNameEl) clientNameEl.textContent = nomeCliente;
                    const clientMetaEl = document.querySelector('.dcp-client-meta');
                    if (clientMetaEl) clientMetaEl.textContent = 'Contratante • Plataforma Elos';

                    const financeRows = document.querySelectorAll('.dcp-finance-row dd');
                    if (financeRows[0]) financeRows[0].textContent = statusLabel;
                    if (financeRows[1]) financeRows[1].textContent = precoFmt;

                    const chatLink = document.querySelector('a[href*="chat-prestador.html"]');
                    if (chatLink) chatLink.href = `./chat-prestador.html?id=${encodeURIComponent(String(idContratacao))}`;

                    const saldoLink = document.querySelector('a[href*="saldo.html"]');
                    if (saldoLink) saldoLink.href = `./saldo.html?id=${encodeURIComponent(String(idContratacao))}#detalhes-financeiros`;

                    const suporteLink = document.querySelector('.dcp-support-link');
                    if (suporteLink) suporteLink.href = `./suporte-prestador.html?contratacao=${encodeURIComponent(String(idContratacao))}#form-chamado`;
                }
            } catch (err) {
                aviso(gerenciar, (err && err.message) || 'Não foi possível carregar os detalhes da contratação.', 'erro');
            }
        }

        gerenciar.querySelectorAll('button').forEach((botao) => {
            botao.addEventListener('click', async () => {
                if (!idContratacao) return;
                const acao = botao.textContent.trim();
                const isCancelar = acao.toLowerCase().includes('cancelar');
                if (!global.confirm('Confirma a ação "' + acao + '" nesta contratação?')) return;

                botao.disabled = true;
                try {
                    const rota = isCancelar
                        ? global.ElosApi.endpoints.negociacao.cancelar(idContratacao)
                        : global.ElosApi.endpoints.negociacao.concluir(idContratacao);

                    await global.ElosApi.post(rota);

                    const status = document.querySelector('.dcp-top .prestador-status');
                    if (status) {
                        status.className = isCancelar
                            ? 'prestador-status prestador-status-cancelled'
                            : 'prestador-status prestador-status-done';
                        status.textContent = isCancelar ? 'Cancelada' : 'Concluída';
                    }
                    gerenciar.querySelectorAll('button').forEach((b) => { b.disabled = true; });
                    aviso(gerenciar, 'Contratação atualizada com sucesso.', 'sucesso');
                } catch (err) {
                    aviso(gerenciar, (err && err.message) || 'Não foi possível atualizar a contratação.', 'erro');
                    botao.disabled = false;
                }
            });
        });
    }

    function configurarCabecalhoPrestador() {
        const usuario = global.ElosAuth ? global.ElosAuth.getUsuario() : null;
        if (!usuario || !usuario.name) return;

        const nomeExibicao = usuario.name.includes('@') ? usuario.name.split('@')[0] : usuario.name;
        const partes = nomeExibicao.trim().split(/\s+/);
        const iniciais = partes.length === 1
            ? partes[0].slice(0, 2).toUpperCase()
            : (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();

        document.querySelectorAll('h1').forEach((h1) => {
            if (h1.textContent.includes('Marcos Costa')) {
                h1.textContent = 'Olá, ' + nomeExibicao;
            }
        });

        document.querySelectorAll('*').forEach((el) => {
            if (el.children.length === 0) {
                if (el.textContent.trim() === 'Marcos Costa') el.textContent = nomeExibicao;
                if (el.textContent.trim() === 'MC') el.textContent = iniciais;
            }
        });

        if (ehIdPositivo(usuario.idPrestador)) {
            const hrefPublico = './perfil-prestador.html?id=' + encodeURIComponent(String(usuario.idPrestador));
            document.querySelectorAll('a[href*="perfil-prestador.html"]').forEach((link) => {
                link.href = hrefPublico;
            });
        }
    }

    function iniciar() {
        configurarCabecalhoPrestador();
        configurarServicos();
        configurarPropostas();
        configurarContratacoesPrestador();
        configurarSaldo();
        configurarAvaliacoesPrestador();
        configurarSuportePrestador();
        configurarChatPrestador();
        configurarPortfolio();
        configurarDetalhesContratacaoPrestador();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})(window);