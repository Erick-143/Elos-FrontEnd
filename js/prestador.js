/**
 * Elos - Módulo de Interatividade e Integração da Área do Prestador
 * Integrado com catalogo, negociacao, financeiro, comunicacao, reputacao e suporte.
 */
(function (global) {
    'use strict';

    const TAMANHO_MAXIMO_IMAGEM = 5 * 1024 * 1024; // 5 MB
    const TIPOS_IMAGEM = ['image/jpeg', 'image/png'];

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

    // ---------- 1. Meus serviços (/servicos) ----------
    async function configurarServicos() {
        const lista = document.querySelector('.servicos-list');
        const form = document.querySelector('.servicos-form');
        if (!lista || !document.querySelector('.servico-card')) return;

        let servicoEmEdicaoId = null;

        const filtro = configurarListaFiltravel({
            busca: '#servicos-busca',
            filtros: '.servicos-filter',
            classeAtiva: 'servicos-filter-active',
            itens: '.servico-card',
            texto: (card) => card.querySelector('.servico-card-main').textContent,
            corresponde: (card, f) => {
                const inativo = card.classList.contains('servico-card-inactive');
                if (f === 'ativos') return !inativo;
                if (f === 'inativos') return inativo;
                return true;
            }
        });

        function atualizarIndicadores() {
            const valores = document.querySelectorAll('.servicos-kpi-value');
            const cards = document.querySelectorAll('.servico-card');
            const inativos = document.querySelectorAll('.servico-card.servico-card-inactive').length;
            if (valores.length >= 3) {
                valores[0].textContent = String(cards.length);
                valores[1].textContent = String(cards.length - inativos);
                valores[2].textContent = String(inativos);
            }
        }

        function definirSituacao(card, ativo) {
            const status = card.querySelector('.servico-status');
            const botao = card.querySelector('.servico-btn-toggle, .servico-btn-activate');
            card.classList.toggle('servico-card-inactive', !ativo);
            if (status) {
                status.className = 'servico-status ' + (ativo ? 'servico-status-active' : 'servico-status-inactive');
                status.textContent = ativo ? 'Ativo' : 'Inativo';
            }
            if (botao) {
                botao.className = 'servico-btn ' + (ativo ? 'servico-btn-toggle' : 'servico-btn-activate');
                botao.textContent = ativo ? 'Desativar' : 'Ativar';
            }
        }

        lista.addEventListener('click', async (event) => {
            const alvo = event.target.closest('button, a');
            if (!alvo) return;
            const card = alvo.closest('.servico-card');
            if (!card) return;

            const idServico = extrairIdNumerico(card.dataset.id, null);

            if (alvo.classList.contains('servico-btn-edit') && form) {
                servicoEmEdicaoId = idServico;
                const descricao = form.querySelector('#descricao');
                const valor = form.querySelector('#valor');
                const situacao = form.querySelector('#situacao');
                const tipo = form.querySelector('#tipo-servico');
                const tag = card.querySelector('.servico-type-tag');

                if (descricao) descricao.value = card.querySelector('.servico-desc').textContent.trim();
                if (valor) valor.value = lerMoeda(card.querySelector('.servico-price').textContent).toFixed(2);
                if (situacao) situacao.value = card.classList.contains('servico-card-inactive') ? 'INATIVO' : 'ATIVO';
                if (tipo && tag) {
                    const opcao = Array.from(tipo.options).find((o) => o.value === normalizar(tag.textContent));
                    if (opcao) tipo.value = opcao.value;
                }
                if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);
                if (descricao) setTimeout(() => descricao.focus(), 0);
                return;
            }

            if (alvo.classList.contains('servico-btn-toggle') || alvo.classList.contains('servico-btn-activate')) {
                const ativar = alvo.classList.contains('servico-btn-activate');
                const novoStatus = ativar ? 'ATIVO' : 'INATIVO';
                if (global.ElosApi && idServico) {
                    try {
                        await global.ElosApi.put(global.ElosApi.endpoints.catalogo.servicoPorId(idServico), {
                            idTipoServico: extrairIdNumerico(card.dataset.tipoId, 1),
                            descricao: card.querySelector('.servico-desc').textContent.trim(),
                            valor: lerMoeda(card.querySelector('.servico-price').textContent) || 100,
                            status: novoStatus
                        });
                    } catch (err) {
                        aviso(card, (err && err.message) || 'Erro ao atualizar status do serviço.', 'erro');
                        return;
                    }
                }
                definirSituacao(card, ativar);
            } else if (alvo.classList.contains('servico-btn-delete')) {
                const nome = card.querySelector('.servico-desc').textContent.trim();
                if (!global.confirm('Deseja excluir o serviço "' + nome + '"?')) return;
                if (global.ElosApi && idServico) {
                    try {
                        await global.ElosApi.delete(global.ElosApi.endpoints.catalogo.servicoPorId(idServico));
                    } catch (err) {
                        aviso(card, (err && err.message) || 'Erro ao excluir serviço.', 'erro');
                        return;
                    }
                }
                card.remove();
            } else {
                return;
            }
            atualizarIndicadores();
            if (filtro) filtro.aplicar();
        });

        if (form) {
            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(form)) return;

                const tipoEl = form.querySelector('#tipo-servico');
                const descEl = form.querySelector('#descricao');
                const valorEl = form.querySelector('#valor');
                const statusEl = form.querySelector('#situacao');

                // ServicoRequest(idTipoServico, descricao, valor, status)
                const payload = {
                    idTipoServico: extrairIdNumerico(tipoEl && tipoEl.value, 1),
                    descricao: descEl ? descEl.value.trim() : '',
                    valor: valorEl ? parseFloat(valorEl.value) : 0,
                    status: statusEl && statusEl.value === 'INATIVO' ? 'INATIVO' : 'ATIVO'
                };

                alternarBotao(form, true, 'Salvando...');
                try {
                    if (servicoEmEdicaoId) {
                        await global.ElosApi.put(
                            global.ElosApi.endpoints.catalogo.servicoPorId(servicoEmEdicaoId),
                            payload
                        );
                        aviso(form, 'Serviço atualizado com sucesso!', 'sucesso');
                        servicoEmEdicaoId = null;
                    } else {
                        await global.ElosApi.post(global.ElosApi.endpoints.catalogo.servicos, payload);
                        aviso(form, 'Serviço cadastrado com sucesso!', 'sucesso');
                        form.reset();
                    }
                } catch (err) {
                    aviso(form, (err && err.message) || 'Erro ao salvar serviço.', 'erro');
                } finally {
                    alternarBotao(form, false);
                }
            });

            form.addEventListener('reset', () => {
                servicoEmEdicaoId = null;
                if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);
            });
        }
    }

    // ---------- 2. Propostas recebidas (/contratacoes/{id}/aceitar e /recusar) ----------
    function configurarPropostas() {
        if (!document.querySelector('.proposta-card')) return;

        let propostaSelecionadaId = null;
        let cardSelecionado = null;

        const filtro = configurarListaFiltravel({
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

        const modal = document.getElementById('modal-aceite');
        const inputData = document.getElementById('data-finalizacao');
        const formAceite = document.querySelector('.propostas-accept-form');

        document.querySelector('.propostas-list').addEventListener('click', async (event) => {
            const link = event.target.closest('a[href="#modal-aceite"]');
            const recusar = event.target.closest('.proposta-btn-reject');
            const card = event.target.closest('.proposta-card');
            if (!card) return;

            const idEl = card.querySelector('.proposta-id');
            const idContratacao = extrairIdNumerico(card.dataset.id || (idEl && idEl.textContent), 42);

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
                    dados[2].innerHTML = '';
                    const tempo = document.createElement('time');
                    tempo.dateTime = data.dateTime;
                    tempo.textContent = data.textContent.trim();
                    dados[2].appendChild(tempo);
                }
                if (inputData && data) {
                    inputData.min = data.dateTime;
                    if (inputData.value && inputData.value < data.dateTime) inputData.value = '';
                }
                if (formAceite && global.ElosAuth) global.ElosAuth.limparAvisoForm(formAceite);
                return;
            }

            if (recusar) {
                const servico = card.querySelector('.proposta-service').textContent.trim();
                if (!global.confirm('Deseja recusar a proposta "' + servico + '"?')) return;

                recusar.disabled = true;
                try {
                    if (global.ElosApi && idContratacao) {
                        await global.ElosApi.post(global.ElosApi.endpoints.negociacao.recusar(idContratacao));
                    }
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
                    if (filtro) filtro.aplicar();
                } catch (err) {
                    aviso(card, (err && err.message) || 'Não foi possível recusar a proposta.', 'erro');
                    recusar.disabled = false;
                }
            }
        });

        if (inputData && !inputData.min) {
            const dataInicial = modal && modal.querySelector('.propostas-summary-data time');
            if (dataInicial) inputData.min = dataInicial.dateTime;
        }

        if (formAceite) {
            formAceite.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(formAceite)) return;
                if (inputData && inputData.min && inputData.value < inputData.min) {
                    aviso(formAceite, 'A data de finalização não pode ser anterior à data de início solicitada.', 'erro');
                    return;
                }

                const idAlvo = propostaSelecionadaId || 42;
                alternarBotao(formAceite, true, 'Confirmando...');
                try {
                    // AceiteRequest(dataFinalizacaoPrevista)
                    await global.ElosApi.post(global.ElosApi.endpoints.negociacao.aceitar(idAlvo), {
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
                        if (filtro) filtro.aplicar();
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

    // ---------- 3. Contratações do prestador ----------
    function configurarContratacoesPrestador() {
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
    async function configurarChatPrestador() {
        const form = document.querySelector('.chat-form');
        const mensagens = document.querySelector('.chat-messages');
        if (!form || !mensagens || !document.querySelector('.prestador-main')) return;

        const campo = form.querySelector('#chat-mensagem');
        const arquivo = form.querySelector('#chat-arquivo');
        const idContratacao = extrairIdNumerico(parametroUrl('id'), 42);

        mensagens.scrollTop = mensagens.scrollHeight;

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const texto = campo.value.trim();
            const file = arquivo && arquivo.files ? arquivo.files[0] : null;

            try {
                if (global.ElosApi && idContratacao) {
                    if (file) {
                        const fd = new FormData();
                        fd.append('arquivo', file);
                        if (texto) fd.append('texto', texto);
                        await global.ElosApi.post(global.ElosApi.endpoints.comunicacao.anexos(idContratacao), fd);
                    } else {
                        await global.ElosApi.post(global.ElosApi.endpoints.comunicacao.mensagens(idContratacao), { texto });
                    }
                }
                anexarMensagem(mensagens, 'chat-message chat-message-sent', 'chat-bubble', 'chat-time', texto || file.name);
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
        if (!arquivo) return;
        if (TIPOS_IMAGEM.indexOf(arquivo.type) === -1) {
            input.value = '';
            aviso(alvoAviso, 'Formato inválido. Envie uma imagem JPEG ou PNG.', 'erro');
            return;
        }
        if (arquivo.size > TAMANHO_MAXIMO_IMAGEM) {
            input.value = '';
            aviso(alvoAviso, 'A imagem excede o limite de 5 MB.', 'erro');
            return;
        }
        if (global.ElosAuth) global.ElosAuth.limparAvisoForm(alvoAviso);
        if (elementoNome) elementoNome.textContent = 'Selecionado: ' + arquivo.name;
    }

    async function configurarPortfolio() {
        const form = document.querySelector('.portfolio-form');
        if (!form) return;

        // Carrega dados atuais do portfólio se já existir no catalogo-service
        if (global.ElosApi && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            try {
                const meu = await global.ElosApi.get(global.ElosApi.endpoints.catalogo.meuPortfolio);
                if (meu) {
                    const cidadeEl = form.querySelector('#cidade');
                    const regiaoEl = form.querySelector('#regiao');
                    const curriculoEl = form.querySelector('#curriculo-qualificacoes');
                    const descEl = form.querySelector('#descricao-portfolio, textarea');
                    if (cidadeEl && meu.cidade) cidadeEl.value = meu.cidade;
                    if (regiaoEl && meu.regiao) regiaoEl.value = meu.regiao;
                    if (curriculoEl && meu.curriculo) curriculoEl.value = meu.curriculo;
                    if (descEl && meu.descricao) descEl.value = meu.descricao;
                }
            } catch (_err) {
                // Novo portfólio ainda não salvo
            }
        }

        form.querySelectorAll('textarea[maxlength]').forEach((campo) => {
            const contador = campo.closest('.portfolio-field').querySelector('.portfolio-counter');
            const maximo = campo.getAttribute('maxlength');
            const atualizar = () => {
                if (contador) contador.textContent = campo.value.length + ' / ' + maximo + ' caracteres';
            };
            campo.addEventListener('input', atualizar);
            atualizar();
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const cidadeEl = form.querySelector('#cidade');
            const regiaoEl = form.querySelector('#regiao');
            const curriculoEl = form.querySelector('#curriculo-qualificacoes');
            const descEl = form.querySelector('#descricao-portfolio, textarea');

            // PortfolioRequest(fotoPerfil, curriculo, cidade, regiao, descricao)
            const payload = {
                fotoPerfil: null,
                curriculo: curriculoEl ? curriculoEl.value.trim() : null,
                cidade: cidadeEl ? cidadeEl.value.trim() : 'São Luís',
                regiao: regiaoEl ? regiaoEl.value.trim() : 'Nordeste',
                descricao: descEl ? descEl.value.trim() : null
            };

            alternarBotao(form, true, 'Salvando...');
            try {
                await global.ElosApi.put(global.ElosApi.endpoints.catalogo.meuPortfolio, payload);
                aviso(form, 'Portfólio atualizado com sucesso!', 'sucesso');
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao salvar portfólio.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });

        const fotoPerfil = document.getElementById('foto-perfil');
        const infoFoto = document.querySelector('.portfolio-photo-info');
        if (fotoPerfil && infoFoto) {
            const dica = infoFoto.querySelector('.portfolio-hint');
            fotoPerfil.addEventListener('change', () => validarImagem(fotoPerfil, infoFoto, dica));
        }

        const formFoto = document.querySelector('.portfolio-add-photo');
        const novaFoto = document.getElementById('nova-foto');
        if (formFoto && novaFoto) {
            const dica = formFoto.querySelector('.portfolio-dropzone .portfolio-hint');
            novaFoto.addEventListener('change', () => validarImagem(novaFoto, formFoto, dica));
            formFoto.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(formFoto)) return;

                const arquivo = novaFoto.files && novaFoto.files[0];
                if (!arquivo) return;

                const descFotoEl = formFoto.querySelector('input[type="text"], textarea');
                const fd = new FormData();
                fd.append('arquivo', arquivo);
                if (descFotoEl && descFotoEl.value.trim()) {
                    fd.append('descricao', descFotoEl.value.trim());
                }

                alternarBotao(formFoto, true, 'Enviando...');
                try {
                    await global.ElosApi.post(global.ElosApi.endpoints.catalogo.minhasFotosPortfolio, fd);
                    aviso(formFoto, 'Fotografia adicionada ao portfólio com sucesso!', 'sucesso');
                    formFoto.reset();
                } catch (err) {
                    aviso(formFoto, (err && err.message) || 'Erro ao enviar fotografia.', 'erro');
                } finally {
                    alternarBotao(formFoto, false);
                }
            });
        }

        const galeria = document.querySelector('.portfolio-gallery');
        if (galeria) {
            galeria.addEventListener('click', async (event) => {
                const botao = event.target.closest('.portfolio-remove-btn');
                if (!botao) return;
                if (!global.confirm('Deseja remover esta fotografia da galeria?')) return;

                const item = botao.closest('.portfolio-gallery-item');
                const idFoto = extrairIdNumerico(item && item.dataset.id, null);
                if (global.ElosApi && idFoto) {
                    try {
                        await global.ElosApi.delete(global.ElosApi.endpoints.catalogo.removerFotoPortfolio(idFoto));
                    } catch (err) {
                        aviso(galeria, (err && err.message) || 'Erro ao remover fotografia.', 'erro');
                        return;
                    }
                }
                if (item) item.remove();
            });
        }
    }

    // ---------- 9. Detalhes da contratação (prestador) ----------
    function configurarDetalhesContratacaoPrestador() {
        const gerenciar = document.querySelector('.dcp-manage');
        if (!gerenciar) return;

        const idContratacao = extrairIdNumerico(parametroUrl('id'), 42);

        gerenciar.querySelectorAll('button').forEach((botao) => {
            botao.addEventListener('click', async () => {
                const cancelar = botao.classList.contains('dcp-danger-button');
                const pergunta = cancelar
                    ? 'Deseja solicitar o cancelamento desta contratação?'
                    : 'Deseja marcar este serviço como concluído?';
                if (!global.confirm(pergunta)) return;

                botao.disabled = true;
                try {
                    const rota = cancelar
                        ? global.ElosApi.endpoints.negociacao.cancelar(idContratacao)
                        : global.ElosApi.endpoints.negociacao.concluir(idContratacao);

                    await global.ElosApi.post(rota);
                    aviso(
                        gerenciar,
                        cancelar
                            ? 'Contratação cancelada com sucesso!'
                            : 'Serviço marcado como concluído com sucesso!',
                        'sucesso'
                    );
                } catch (err) {
                    aviso(gerenciar, (err && err.message) || 'Erro ao atualizar contratação.', 'erro');
                } finally {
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

        const linkPublico = document.querySelector('a[href*="perfil-prestador.html"]');
        if (linkPublico && usuario.id) {
            linkPublico.href = './perfil-prestador.html?id=' + encodeURIComponent(usuario.id);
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