/**
 * Elos - Módulo de Interatividade e Integração da Área Administrativa
 * Integrado com dashboard-service, usuario-service, catalogo-service e suporte-service.
 */
(function (global) {
    'use strict';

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

    function formatarMoeda(valor) {
        const num = Number(valor) || 0;
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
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

    function prevenirBusca(input, aplicar) {
        input.addEventListener('input', aplicar);
        const form = input.closest('form');
        if (form) {
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                aplicar();
            });
        }
    }

    function criarEstadoVazio(referencia) {
        const vazio = document.createElement('p');
        vazio.className = 'elos-empty-state';
        vazio.setAttribute('role', 'status');
        vazio.textContent = 'Nenhum resultado encontrado.';
        vazio.style.padding = '16px';
        vazio.style.textAlign = 'center';
        vazio.style.color = '#4B5563';
        vazio.style.display = 'none';
        referencia.parentElement.insertBefore(vazio, referencia.nextSibling);
        return vazio;
    }

    // ---------- 0. Dashboard Admin (GET /dashboard/resumo) ----------
    async function configurarDashboardAdmin() {
        const kpis = document.querySelectorAll('.dashboard-kpi-value, .admin-kpi-value');
        if (!kpis.length || !global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;

        try {
            // ResumoResponse(totalContratacoes, contratacoesFinalizadas, taxaFinalizacao, ticketsAbertos, faturamentoHoje, faturamentoTotal)
            const resumo = await global.ElosApi.get(global.ElosApi.endpoints.admin.dashboardResumo);
            if (!resumo) return;

            if (kpis[0] && resumo.totalContratacoes != null) kpis[0].textContent = String(resumo.totalContratacoes);
            if (kpis[1] && resumo.contratacoesFinalizadas != null) kpis[1].textContent = String(resumo.contratacoesFinalizadas);
            if (kpis[2] && resumo.ticketsAbertos != null) kpis[2].textContent = String(resumo.ticketsAbertos);
            if (kpis[3] && resumo.faturamentoTotal != null) kpis[3].textContent = formatarMoeda(resumo.faturamentoTotal);
        } catch (_err) {
            // Mantém indicadores ilustrativos
        }
    }

    // ---------- 1. Candidaturas de prestadores (/admin/prestadores) ----------
    function configurarPrestadores() {
        const input = document.getElementById('prestadores-busca');
        const linhas = Array.from(document.querySelectorAll('.prestadores-table tbody tr'));
        if (!input || !linhas.length) return;

        const contador = document.querySelector('.prestadores-count-badge');
        const tabela = document.querySelector('.prestadores-table-wrapper') || document.querySelector('.prestadores-table');
        const vazio = criarEstadoVazio(tabela);
        const total = linhas.length;

        prevenirBusca(input, () => {
            const termo = normalizar(input.value);
            let visiveis = 0;
            linhas.forEach((linha) => {
                const visivel = !termo || normalizar(linha.textContent).includes(termo);
                linha.style.display = visivel ? '' : 'none';
                if (visivel) visiveis += 1;
            });
            vazio.style.display = visiveis ? 'none' : '';
            if (contador) {
                contador.textContent = termo
                    ? visiveis + ' de ' + total + ' pendentes'
                    : total + ' pendentes';
            }
        });
    }

    // ---------- 2. Análise de documentos (/admin/documentos/{id}/status e /admin/prestadores/{id}/aprovar|rejeitar) ----------
    function configurarDocumentos() {
        const lista = document.querySelector('.documentos-list');
        if (!lista) return;

        const idUrl = parametroUrl('id');
        const idPrestador = extrairIdNumerico(idUrl, 1);
        const meta = document.querySelector('.documentos-provider-meta strong');
        if (idUrl && meta && /^PRE-\d{4}$/.test(idUrl) && meta.textContent.trim() !== idUrl) {
            const info = document.querySelector('.documentos-provider-info');
            if (info) {
                const nota = document.createElement('p');
                nota.className = 'documentos-provider-meta';
                nota.setAttribute('role', 'note');
                nota.textContent = 'Analisando candidatura de ' + idUrl + '.';
                info.appendChild(nota);
            }
        }

        const ESTADOS = {
            approved: 'Aprovado',
            pending: 'Pendente',
            rejected: 'Rejeitado'
        };

        function definirEstado(item, estado) {
            Object.keys(ESTADOS).forEach((chave) => item.classList.remove('documentos-item-' + chave));
            item.classList.add('documentos-item-' + estado);

            const status = item.querySelector('.documentos-status');
            if (status) {
                status.className = 'documentos-status documentos-status-' + estado;
                status.textContent = ESTADOS[estado];
            }
            const aprovar = item.querySelector('.documentos-action-approve');
            const rejeitar = item.querySelector('.documentos-action-reject');
            if (aprovar) aprovar.disabled = estado === 'approved';
            if (rejeitar) rejeitar.disabled = estado === 'rejected';
        }

        const botaoAprovar = document.querySelector('.documentos-decision-button');
        const botaoRejeitar = document.querySelector('.documentos-decision-reject');
        const alerta = document.querySelector('.documentos-decision-alert');
        const decisao = document.querySelector('.documentos-decision');

        function recalcularDecisao() {
            const aprovados = lista.querySelectorAll('.documentos-item-approved').length;
            const pendentes = lista.querySelectorAll('.documentos-item-pending').length;
            const podeAprovar = aprovados >= 1 && pendentes === 0;

            if (botaoAprovar) botaoAprovar.disabled = !podeAprovar;
            if (alerta) {
                if (pendentes > 0) {
                    alerta.textContent = 'Há ' + pendentes + ' documento' + (pendentes > 1 ? 's' : '') +
                        ' pendente' + (pendentes > 1 ? 's' : '') +
                        ' de análise: a aprovação do prestador ainda não está disponível.';
                    alerta.style.display = '';
                } else if (aprovados === 0) {
                    alerta.textContent = 'Nenhum documento aprovado: a aprovação do prestador ainda não está disponível.';
                    alerta.style.display = '';
                } else {
                    alerta.style.display = 'none';
                }
            }
        }

        lista.addEventListener('click', async (event) => {
            const botao = event.target.closest('.documentos-action');
            if (!botao) return;
            const item = botao.closest('.documentos-item');
            const itensTodos = Array.from(lista.querySelectorAll('.documentos-item'));
            const idDoc = extrairIdNumerico(item && item.dataset.id, itensTodos.indexOf(item) + 1);

            if (botao.classList.contains('documentos-action-view')) {
                event.preventDefault();
                if (global.ElosApi && idDoc) {
                    const urlArquivo = `${global.ElosApi.getBaseUrl()}${global.ElosApi.endpoints.admin.arquivoDocumento(idDoc)}`;
                    global.open(urlArquivo, '_blank', 'noopener');
                }
                return;
            }

            let novoEstado = null;
            let statusApi = null;
            if (botao.classList.contains('documentos-action-approve')) {
                novoEstado = 'approved';
                statusApi = 'APROVADO';
            } else if (botao.classList.contains('documentos-action-reject')) {
                novoEstado = 'rejected';
                statusApi = 'REJEITADO';
            } else {
                return;
            }

            if (global.ElosApi && idDoc) {
                try {
                    await global.ElosApi.patch(
                        `${global.ElosApi.endpoints.admin.analisarDocumento(idDoc)}?status=${statusApi}`
                    );
                } catch (err) {
                    aviso(item, (err && err.message) || 'Erro ao registrar análise do documento.', 'erro');
                    return;
                }
            }

            definirEstado(item, novoEstado);
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(item);
            recalcularDecisao();
        });

        if (botaoAprovar) {
            botaoAprovar.addEventListener('click', async () => {
                if (!global.confirm('Confirmar a aprovação deste prestador?')) return;
                botaoAprovar.disabled = true;
                try {
                    await global.ElosApi.patch(global.ElosApi.endpoints.admin.aprovarPrestador(idPrestador));
                    aviso(decisao, 'Prestador aprovado com sucesso!', 'sucesso');
                } catch (err) {
                    aviso(decisao, (err && err.message) || 'Erro ao aprovar prestador.', 'erro');
                    botaoAprovar.disabled = false;
                }
            });
        }

        if (botaoRejeitar) {
            botaoRejeitar.addEventListener('click', async () => {
                if (!global.confirm('Confirmar a rejeição deste prestador?')) return;
                botaoRejeitar.disabled = true;
                try {
                    await global.ElosApi.patch(global.ElosApi.endpoints.admin.rejeitarPrestador(idPrestador));
                    aviso(decisao, 'Candidatura do prestador rejeitada.', 'sucesso');
                } catch (err) {
                    aviso(decisao, (err && err.message) || 'Erro ao rejeitar prestador.', 'erro');
                    botaoRejeitar.disabled = false;
                }
            });
        }

        recalcularDecisao();
    }

    // ---------- 3. Categorias (/admin/categorias) ----------
    function configurarCategorias() {
        const listaCategorias = document.querySelector('.categorias-list');
        if (!listaCategorias) return;

        const cards = Array.from(listaCategorias.querySelectorAll('.categoria-card'));
        const input = document.getElementById('categorias-busca');
        const vazio = criarEstadoVazio(listaCategorias);

        if (input) {
            prevenirBusca(input, () => {
                const termo = normalizar(input.value);
                let visiveis = 0;
                cards.forEach((card) => {
                    const nome = card.querySelector('.categoria-name').textContent;
                    const servicos = Array.from(card.querySelectorAll('.servico-name'))
                        .map((s) => s.textContent)
                        .join(' ');
                    const visivel = !termo || normalizar(nome + ' ' + servicos).includes(termo);
                    card.style.display = visivel ? '' : 'none';
                    if (visivel) visiveis += 1;
                });
                vazio.style.display = visiveis ? 'none' : '';
            });
        }

        function atualizarIndicadores() {
            const valores = document.querySelectorAll('.categorias-kpi-value');
            const status = cards.map((card) => card.querySelector('.categoria-summary .categoria-status'));
            const ativas = status.filter((s) => s && s.classList.contains('categoria-status-active')).length;
            if (valores.length >= 3) {
                valores[0].textContent = String(cards.length);
                valores[1].textContent = String(ativas);
                valores[2].textContent = String(cards.length - ativas);
            }
        }

        listaCategorias.addEventListener('click', async (event) => {
            const botao = event.target.closest('button.categoria-action-deactivate, button.categoria-action-activate');
            if (!botao) return;

            const ativar = botao.classList.contains('categoria-action-activate');
            const linhaServico = botao.closest('.servico-right');
            const cardCategoria = botao.closest('.categoria-card');
            const idCategoria = extrairIdNumerico(cardCategoria && cardCategoria.dataset.id, cards.indexOf(cardCategoria) + 1);

            let status;
            let rotulos;
            let textos;

            if (linhaServico) {
                const linhaLi = linhaServico.closest('li');
                const idTipo = extrairIdNumerico(linhaLi && linhaLi.dataset.id, 1);
                if (global.ElosApi && idTipo) {
                    try {
                        await global.ElosApi.patch(`/admin/categorias/tipos/${idTipo}/status?ativo=${ativar}`);
                    } catch (err) {
                        aviso(cardCategoria, (err && err.message) || 'Erro ao alterar status do tipo.', 'erro');
                        return;
                    }
                }
                status = linhaServico.querySelector('.categoria-status');
                rotulos = ['Ativo', 'Inativo'];
                textos = ['Desativar', 'Ativar'];
            } else {
                if (global.ElosApi && idCategoria) {
                    try {
                        await global.ElosApi.patch(
                            `${global.ElosApi.endpoints.admin.statusCategoria(idCategoria)}?ativo=${ativar}`
                        );
                    } catch (err) {
                        aviso(cardCategoria, (err && err.message) || 'Erro ao alterar status da categoria.', 'erro');
                        return;
                    }
                }
                status = cardCategoria.querySelector('.categoria-summary .categoria-status');
                rotulos = ['Ativa', 'Inativa'];
                textos = ['Desativar categoria', 'Ativar categoria'];
            }

            if (status) {
                status.className = 'categoria-status ' + (ativar ? 'categoria-status-active' : 'categoria-status-inactive');
                status.textContent = ativar ? rotulos[0] : rotulos[1];
            }
            botao.classList.toggle('categoria-action-activate', !ativar);
            botao.classList.toggle('categoria-action-deactivate', ativar);
            botao.textContent = ativar ? textos[0] : textos[1];

            if (!linhaServico) atualizarIndicadores();
        });

        document.querySelectorAll('.categoria-inline-form, .categoria-add-service, .categorias-create-form')
            .forEach((form) => {
                form.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    if (!validarFormulario(form)) return;

                    const inputTexto = form.querySelector('input[type="text"]');
                    const nome = inputTexto ? inputTexto.value.trim() : '';
                    if (!nome) return;

                    alternarBotao(form, true, 'Salvando...');
                    try {
                        if (form.classList.contains('categorias-create-form')) {
                            // CategoriaRequest(nome)
                            await global.ElosApi.post(global.ElosApi.endpoints.admin.categorias, { nome });
                            aviso(form, 'Categoria criada com sucesso!', 'sucesso');
                            form.reset();
                        } else if (form.classList.contains('categoria-inline-form')) {
                            const card = form.closest('.categoria-card');
                            const idCat = extrairIdNumerico(card && card.dataset.id, cards.indexOf(card) + 1);
                            await global.ElosApi.put(`${global.ElosApi.endpoints.admin.categorias}/${idCat}`, { nome });
                            const titulo = card && card.querySelector('.categoria-name');
                            if (titulo) titulo.textContent = nome;
                            aviso(form, 'Nome da categoria atualizado!', 'sucesso');
                        } else if (form.classList.contains('categoria-add-service')) {
                            const card = form.closest('.categoria-card');
                            const idCat = extrairIdNumerico(card && card.dataset.id, cards.indexOf(card) + 1);
                            // TipoServicoRequest(nome)
                            await global.ElosApi.post(global.ElosApi.endpoints.admin.tiposCategoria(idCat), { nome });
                            aviso(form, 'Tipo de serviço adicionado à categoria!', 'sucesso');
                            form.reset();
                        }
                    } catch (err) {
                        aviso(form, (err && err.message) || 'Erro ao salvar alteração.', 'erro');
                    } finally {
                        alternarBotao(form, false);
                    }
                });
            });
    }

    // ---------- 4. Atendimento de chamados (/admin/tickets) ----------
    function configurarSuporteAdmin() {
        const tickets = Array.from(document.querySelectorAll('.suporte-ticket'));
        if (!tickets.length) return;

        const input = document.getElementById('suporte-busca');
        const botoes = Array.from(document.querySelectorAll('.suporte-filter'));
        const listaTickets = document.querySelector('.suporte-ticket-list');
        const vazio = criarEstadoVazio(listaTickets);
        let filtroAtual = 'todos';

        function aplicar() {
            const termo = input ? normalizar(input.value) : '';
            let visiveis = 0;
            tickets.forEach((ticket) => {
                const status = ticket.querySelector('.suporte-ticket-top .suporte-status');
                let okFiltro = true;
                if (filtroAtual === 'abertos') okFiltro = status.classList.contains('suporte-status-open');
                if (filtroAtual === 'encerrados') okFiltro = status.classList.contains('suporte-status-closed');
                const okBusca = !termo || normalizar(ticket.textContent).includes(termo);
                const visivel = okFiltro && okBusca;
                (ticket.closest('li') || ticket).style.display = visivel ? '' : 'none';
                if (visivel) visiveis += 1;
            });
            vazio.style.display = visiveis ? 'none' : '';
        }

        botoes.forEach((botao) => {
            botao.addEventListener('click', () => {
                botoes.forEach((outro) => {
                    outro.classList.remove('suporte-filter-active');
                    outro.setAttribute('aria-pressed', 'false');
                });
                botao.classList.add('suporte-filter-active');
                botao.setAttribute('aria-pressed', 'true');
                filtroAtual = normalizar(botao.textContent);
                aplicar();
            });
        });
        if (input) prevenirBusca(input, aplicar);

        const protocolo = parametroUrl('protocolo');
        const idTicketAtivo = extrairIdNumerico(protocolo, 18);

        if (protocolo) {
            tickets.forEach((ticket) => {
                const ativo = ticket.querySelector('.suporte-protocol').textContent.trim() === '#' + protocolo;
                ticket.classList.toggle('suporte-ticket-active', ativo);
                if (ativo) ticket.setAttribute('aria-current', 'true');
                else ticket.removeAttribute('aria-current');
            });
        }

        const form = document.querySelector('.suporte-reply-form');
        const mensagens = document.querySelector('.suporte-messages');
        if (!form || !mensagens) return;

        const campo = form.querySelector('#suporte-resposta');

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const texto = campo.value.trim();
            alternarBotao(form, true, 'Enviando...');
            try {
                if (global.ElosApi && idTicketAtivo) {
                    // MensagemTicketRequest(mensagem)
                    await global.ElosApi.post(
                        global.ElosApi.endpoints.admin.responderTicket(idTicketAtivo),
                        { mensagem: texto }
                    );
                }

                const agora = new Date();
                const bloco = document.createElement('div');
                bloco.className = 'suporte-message suporte-message-admin';
                const bolha = document.createElement('p');
                bolha.className = 'suporte-bubble';
                bolha.textContent = texto;
                const rodape = document.createElement('p');
                rodape.className = 'suporte-time';
                rodape.appendChild(document.createTextNode('Administrador Elos • '));
                const tempo = document.createElement('time');
                tempo.dateTime = agora.toISOString().slice(0, 16);
                tempo.textContent = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                rodape.appendChild(tempo);
                bloco.appendChild(bolha);
                bloco.appendChild(rodape);
                mensagens.appendChild(bloco);
                mensagens.scrollTop = mensagens.scrollHeight;
                campo.value = '';
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao enviar resposta.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });

        const botaoEncerrar = form.querySelector('.suporte-close-button');
        if (botaoEncerrar) {
            botaoEncerrar.addEventListener('click', async () => {
                if (!global.confirm('Deseja encerrar este chamado?')) return;

                botaoEncerrar.disabled = true;
                try {
                    if (global.ElosApi && idTicketAtivo) {
                        await global.ElosApi.patch(global.ElosApi.endpoints.admin.encerrarTicket(idTicketAtivo));
                    }

                    const statusDetalhe = document.querySelector('.suporte-detail-top .suporte-status');
                    if (statusDetalhe) {
                        statusDetalhe.className = 'suporte-status suporte-status-closed';
                        statusDetalhe.textContent = 'Encerrado';
                    }
                    const ticketAtivo = document.querySelector('.suporte-ticket-active .suporte-status');
                    if (ticketAtivo) {
                        ticketAtivo.className = 'suporte-status suporte-status-closed';
                        ticketAtivo.textContent = 'Encerrado';
                    }
                    form.querySelectorAll('textarea, button').forEach((el) => {
                        el.disabled = true;
                    });
                    aviso(form, 'Chamado encerrado com sucesso!', 'sucesso');
                    aplicar();
                } catch (err) {
                    aviso(form, (err && err.message) || 'Erro ao encerrar chamado.', 'erro');
                    botaoEncerrar.disabled = false;
                }
            });
        }
    }

    // ---------- 5. Moderação (/admin/moderacoes/contas e /admin/moderacoes/avaliacoes) ----------
    function configurarModeracao() {
        const entradas = Array.from(document.querySelectorAll('.moderacao-tab-input'));
        if (!entradas.length) return;

        function sincronizarAbas() {
            entradas.forEach((entrada) => {
                const rotulo = document.querySelector('.moderacao-tab-label[for="' + entrada.id + '"]');
                if (rotulo) rotulo.setAttribute('aria-selected', entrada.checked ? 'true' : 'false');
            });
        }
        entradas.forEach((entrada) => entrada.addEventListener('change', sincronizarAbas));
        sincronizarAbas();

        document.querySelectorAll('.moderacao-lookup').forEach((form) => {
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                if (!validarFormulario(form)) return;
                aviso(form, 'Identificador localizado para aplicação da medida de moderação.', 'info');
            });
        });

        document.querySelectorAll('.moderacao-form').forEach((form) => {
            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(form)) return;

                const radioAcao = form.querySelector('input[type="radio"]:checked');
                const acaoValor = radioAcao ? radioAcao.value.toUpperCase() : 'SUSPENDER';

                if (acaoValor === 'BANIR' &&
                    !global.confirm('O banimento impede o acesso do usuário à plataforma. Deseja continuar?')) {
                    return;
                }

                const painel = form.closest('[role="tabpanel"]') || form.parentElement;
                const lookupInput = painel ? painel.querySelector('.moderacao-lookup input') : null;
                const motivoEl = form.querySelector('textarea, input[name="motivo"]');
                const ticketEl = form.querySelector('input[name="idTicket"]');

                const idAlvo = extrairIdNumerico(lookupInput && lookupInput.value, 1);
                const motivo = motivoEl ? motivoEl.value.trim() : '';
                const idTicket = ticketEl && ticketEl.value ? extrairIdNumerico(ticketEl.value, null) : null;

                const ehModeracaoAvaliacao = acaoValor === 'OCULTAR' || acaoValor === 'EXIBIR' ||
                    (form.id && form.id.includes('avaliacao'));

                alternarBotao(form, true, 'Registrando...');
                try {
                    if (ehModeracaoAvaliacao) {
                        // ModeracaoAvaliacaoRequest(idAvaliacao, ocultar, motivo, idTicket)
                        await global.ElosApi.post(global.ElosApi.endpoints.admin.moderarAvaliacao, {
                            idAvaliacao: idAlvo,
                            ocultar: acaoValor !== 'EXIBIR',
                            motivo,
                            idTicket
                        });
                    } else {
                        // ModeracaoContaRequest(idUsuario, acao: SUSPENDER|BANIR|REATIVAR, motivo, idTicket)
                        await global.ElosApi.post(global.ElosApi.endpoints.admin.moderarConta, {
                            idUsuario: idAlvo,
                            acao: ['SUSPENDER', 'BANIR', 'REATIVAR'].includes(acaoValor) ? acaoValor : 'SUSPENDER',
                            motivo,
                            idTicket
                        });
                    }
                    aviso(form, 'Moderação registrada com sucesso no sistema!', 'sucesso');
                    form.reset();
                } catch (err) {
                    aviso(form, (err && err.message) || 'Erro ao registrar moderação.', 'erro');
                } finally {
                    alternarBotao(form, false);
                }
            });
        });
    }

    function iniciar() {
        configurarDashboardAdmin();
        configurarPrestadores();
        configurarDocumentos();
        configurarCategorias();
        configurarSuporteAdmin();
        configurarModeracao();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})(window);


