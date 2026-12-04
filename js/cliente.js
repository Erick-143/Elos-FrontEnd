/**
 * Elos - Módulo de Interatividade e Integração da Área do Cliente
 * Integrado com negociacao, comunicacao, financeiro, reputacao, suporte e usuario.
 */
(function (global) {
    'use strict';

    const PRECOS_SERVICOS = {
        'SRV-01': '850.00',
        'SRV-02': '350.00',
        'SRV-03': '420.00',
        'SRV-04': '150.00'
    };

    function aviso(alvo, mensagem, tipo) {
        if (global.ElosAuth && alvo) {
            global.ElosAuth.exibirAvisoForm(alvo, mensagem, tipo || 'info');
        }
    }

    function extrairIdNumerico(valorUrl, fallback) {
        if (!valorUrl) return fallback || null;
        if (/^\d+$/.test(String(valorUrl).trim())) {
            return Number(valorUrl);
        }
        const match = String(valorUrl).match(/(\d+)$/);
        return match ? Number(match[1]) : (fallback || null);
    }

    function formatarMoeda(valor) {
        const num = Number(valor) || 0;
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
    }

    function formatarDataBr(dataIso) {
        if (!dataIso) return '—';
        const partes = String(dataIso).split('T')[0].split('-');
        if (partes.length === 3) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return dataIso;
    }

    function formatarHoraAtual() {
        const agora = new Date();
        return agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    function formatarDataHora(dataHoraIso) {
        if (!dataHoraIso) return formatarHoraAtual();
        const dt = new Date(dataHoraIso);
        if (Number.isNaN(dt.getTime())) return dataHoraIso;
        return dt.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function alternarBotao(form, carregando, textoCarregando) {
        const btn = form ? form.querySelector('button[type="submit"]') : null;
        if (!btn) return;
        if (carregando) {
            btn.dataset.textoOriginal = btn.textContent;
            btn.textContent = textoCarregando;
            btn.disabled = true;
        } else {
            if (btn.dataset.textoOriginal) {
                btn.textContent = btn.dataset.textoOriginal;
            }
            btn.disabled = false;
        }
    }

    // =========================================
    // 1. SOLICITAR ORÇAMENTO (POST /propostas)
    // =========================================
    function configurarSolicitarOrcamento() {
        const form = document.querySelector('.orcamento-form');
        if (!form) return;

        const selectServico = document.getElementById('servico-selecionado');
        const inputValor = document.getElementById('valor-proposto');
        const inputData = document.getElementById('data-inicio');
        const inputValidade = document.getElementById('validade-proposta') || document.getElementById('validade');
        const inputDescricao = document.getElementById('descricao-solicitacao');
        const LIMITE_DESCRICAO = 255;
        if (inputDescricao) inputDescricao.maxLength = LIMITE_DESCRICAO;

        const hoje = new Date().toISOString().split('T')[0];
        if (inputData) inputData.min = hoje;
        if (inputValidade) inputValidade.min = hoje;

        const params = new URLSearchParams(window.location.search);
        const servicoUrl = params.get('servico');
        if (servicoUrl && selectServico) {
            const existe = Array.from(selectServico.options).some((o) => o.value === servicoUrl);
            if (existe) selectServico.value = servicoUrl;
            if (PRECOS_SERVICOS[servicoUrl] && inputValor) {
                inputValor.value = PRECOS_SERVICOS[servicoUrl];
            }
        }

        if (selectServico && inputValor) {
            selectServico.addEventListener('change', () => {
                const precoBase = PRECOS_SERVICOS[selectServico.value];
                if (precoBase) inputValor.value = precoBase;
            });
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const idServico = extrairIdNumerico(
                (selectServico && selectServico.value) || servicoUrl
            );
            if (!Number.isSafeInteger(idServico) || idServico <= 0) {
                aviso(form, 'Selecione um serviço válido antes de enviar.', 'erro');
                if (selectServico) selectServico.focus();
                return;
            }
            const valor = inputValor ? parseFloat(inputValor.value) : null;
            const dataInicio = inputData && inputData.value ? inputData.value : null;
            const validade = inputValidade && inputValidade.value ? inputValidade.value : null;
            const descricao = inputDescricao ? inputDescricao.value.trim() : '';
            if (descricao.length > LIMITE_DESCRICAO) {
                aviso(form, `A descrição deve ter no máximo ${LIMITE_DESCRICAO} caracteres.`, 'erro');
                if (inputDescricao) inputDescricao.focus();
                return;
            }

            const payload = {
                idServico,
                valor: Number.isFinite(valor) && valor > 0 ? valor : null,
                dataInicio,
                validade,
                descricao: descricao || null
            };

            alternarBotao(form, true, 'Enviando proposta...');
            try {
                await global.ElosApi.post(global.ElosApi.endpoints.negociacao.propostas, payload);
                aviso(form, 'Solicitação de orçamento enviada com sucesso! Acompanhe em Minhas Contratações.', 'sucesso');
                setTimeout(() => {
                    window.location.href = './contratacoes.html';
                }, 1400);
            } catch (err) {
                aviso(form, (err && err.message) || 'Não foi possível enviar a proposta.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });
    }

    // =========================================
    // 2. MINHAS CONTRATAÇÕES (GET /contratacoes)
    // =========================================
    const MAPA_STATUS_CONTRATACAO = Object.freeze({
        PENDENTE: Object.freeze({
            cardClass: 'contratacao-card-pending',
            badgeClass: 'contratacao-status-pending',
            label: 'Pendente',
            concluida: false
        }),
        EM_ANDAMENTO: Object.freeze({
            cardClass: 'contratacao-card-progress',
            badgeClass: 'contratacao-status-progress',
            label: 'Em andamento',
            concluida: false
        }),
        CONCLUIDA: Object.freeze({
            cardClass: 'contratacao-card-done',
            badgeClass: 'contratacao-status-done',
            label: 'Concluída',
            concluida: true
        }),
        CANCELADA: Object.freeze({
            cardClass: 'contratacao-card-cancelled',
            badgeClass: 'contratacao-status-cancelled',
            label: 'Cancelada',
            concluida: false
        }),
        DESCONHECIDO: Object.freeze({
            cardClass: null,
            badgeClass: 'contratacao-status-pending',
            label: 'Situação indefinida',
            concluida: false
        })
    });

    const ALIAS_STATUS_CONTRATACAO = Object.freeze({
        PENDENTE: 'PENDENTE',
        NEGOCIANDO: 'PENDENTE',
        PROPOSTA: 'PENDENTE',
        PROPOSTA_ENVIADA: 'PENDENTE',
        AGUARDANDO: 'PENDENTE',
        AGUARDANDO_ACEITE: 'PENDENTE',
        AGUARDANDO_PAGAMENTO: 'EM_ANDAMENTO',
        EM_ANDAMENTO: 'EM_ANDAMENTO',
        ANDAMENTO: 'EM_ANDAMENTO',
        ACEITA: 'EM_ANDAMENTO',
        ACEITO: 'EM_ANDAMENTO',
        EM_EXECUCAO: 'EM_ANDAMENTO',
        INICIADA: 'EM_ANDAMENTO',
        CONCLUIDA: 'CONCLUIDA',
        CONCLUIDO: 'CONCLUIDA',
        FINALIZADA: 'CONCLUIDA',
        FINALIZADO: 'CONCLUIDA',
        CANCELADA: 'CANCELADA',
        CANCELADO: 'CANCELADA',
        RECUSADA: 'CANCELADA',
        RECUSADO: 'CANCELADA'
    });

    function mapearStatusContratacao(statusApi) {
        if (typeof statusApi !== 'string' || !statusApi.trim()) {
            return MAPA_STATUS_CONTRATACAO.DESCONHECIDO;
        }
        const chaveNormalizada = statusApi
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[\s-]+/g, '_');

        const categoria = Object.prototype.hasOwnProperty.call(ALIAS_STATUS_CONTRATACAO, chaveNormalizada)
            ? ALIAS_STATUS_CONTRATACAO[chaveNormalizada]
            : 'DESCONHECIDO';

        return MAPA_STATUS_CONTRATACAO[categoria];
    }

    function obterIdPositivoContratacao(valor) {
        if (typeof valor === 'number') {
            return Number.isSafeInteger(valor) && valor > 0 ? valor : null;
        }
        if (typeof valor === 'string') {
            const limpo = valor.trim();
            const matchDireto = /^\d+$/.exec(limpo);
            const matchCodigo = /^#?CT-\d{4}-(\d+)$/i.exec(limpo);
            const digitos = matchDireto ? matchDireto[0] : (matchCodigo ? matchCodigo[1] : null);
            if (digitos) {
                const num = Number(digitos);
                return Number.isSafeInteger(num) && num > 0 ? num : null;
            }
        }
        return null;
    }

    function formatarValorContratacao(valor) {
        if (valor === null || valor === undefined || valor === '') {
            return '—';
        }
        const numero = Number(valor);
        if (!Number.isFinite(numero) || numero < 0) {
            return '—';
        }
        return formatarMoeda(numero);
    }

    function formatarElementoDataContratacao(dataIso) {
        if (typeof dataIso !== 'string' || !dataIso.trim()) {
            return '—';
        }
        const limpo = dataIso.trim();
        const matchIso = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(limpo);
        if (matchIso) {
            const isoCurta = matchIso[1];
            const timeEl = document.createElement('time');
            timeEl.dateTime = isoCurta;
            timeEl.textContent = formatarDataBr(isoCurta);
            return timeEl;
        }
        return formatarDataBr(limpo);
    }

    function criarItemInfoContratacao(rotulo, conteudoOuElemento, classeDd) {
        const wrapper = document.createElement('div');
        wrapper.classList.add('contratacao-info-item');

        const dt = document.createElement('dt');
        dt.textContent = rotulo;

        const dd = document.createElement('dd');
        if (classeDd) {
            dd.classList.add(classeDd);
        }

        if (conteudoOuElemento && typeof conteudoOuElemento === 'object' && conteudoOuElemento.nodeType === 1) {
            dd.appendChild(conteudoOuElemento);
        } else {
            dd.textContent = String(conteudoOuElemento != null ? conteudoOuElemento : '—');
        }

        wrapper.appendChild(dt);
        wrapper.appendChild(dd);
        return wrapper;
    }

    function criarCardContratacaoApi(c) {
        const dados = c && typeof c === 'object' ? c : {};
        const infoStatus = mapearStatusContratacao(dados.status);
        const idSeguro = obterIdPositivoContratacao(dados.idContratacao ?? dados.id);
        const idServicoSeguro = obterIdPositivoContratacao(dados.idServico);
        const idPrestadorSeguro = obterIdPositivoContratacao(dados.idPrestador);

        const codigo = idSeguro
            ? `CT-${new Date().getFullYear()}-${String(idSeguro).padStart(4, '0')}`
            : null;

        const li = document.createElement('li');
        li.classList.add('contratacao-card');
        if (infoStatus.cardClass) {
            li.classList.add(infoStatus.cardClass);
        }

        const mainDiv = document.createElement('div');
        mainDiv.classList.add('contratacao-main');

        const topDiv = document.createElement('div');
        topDiv.classList.add('contratacao-top');

        const h2 = document.createElement('h2');
        h2.classList.add('contratacao-service');
        const descricaoTexto = typeof dados.descricao === 'string' ? dados.descricao.trim() : '';
        h2.textContent = descricaoTexto || (idServicoSeguro ? `Serviço #${idServicoSeguro}` : 'Serviço solicitado');

        const badge = document.createElement('span');
        badge.classList.add('contratacao-status', infoStatus.badgeClass);
        badge.textContent = infoStatus.label;

        topDiv.appendChild(h2);
        topDiv.appendChild(badge);

        const providerP = document.createElement('p');
        providerP.classList.add('contratacao-provider');
        providerP.appendChild(document.createTextNode('Prestador: '));
        const providerStrong = document.createElement('strong');
        providerStrong.textContent = idPrestadorSeguro ? `#${idPrestadorSeguro}` : 'Não informado';
        providerP.appendChild(providerStrong);

        const idP = document.createElement('p');
        idP.classList.add('contratacao-id');
        idP.textContent = codigo ? `Contratação #${codigo}` : 'Contratação sem identificador';

        mainDiv.appendChild(topDiv);
        mainDiv.appendChild(providerP);
        mainDiv.appendChild(idP);

        const dl = document.createElement('dl');
        dl.classList.add('contratacao-info');
        dl.appendChild(
            criarItemInfoContratacao('Valor', formatarValorContratacao(dados.valor), 'contratacao-price')
        );
        dl.appendChild(
            criarItemInfoContratacao('Início', formatarElementoDataContratacao(dados.dataInicio))
        );
        dl.appendChild(
            criarItemInfoContratacao(
                'Previsão de entrega',
                formatarElementoDataContratacao(dados.dataFinalizacaoPrevista)
            )
        );

        li.appendChild(mainDiv);
        li.appendChild(dl);

        if (idSeguro) {
            const params = new URLSearchParams({ id: String(idSeguro) });
            const querySegura = params.toString();

            if (infoStatus.concluida) {
                const linkAvaliar = document.createElement('a');
                linkAvaliar.classList.add('btn', 'btn-outline', 'contratacao-button');
                linkAvaliar.href = `./avaliacao.html?${querySegura}`;
                linkAvaliar.setAttribute('aria-label', `Avaliar contratação concluída ${codigo}`);
                linkAvaliar.textContent = 'Avaliar';
                li.appendChild(linkAvaliar);
            }

            const linkDetalhes = document.createElement('a');
            linkDetalhes.classList.add('btn', 'btn-primary', 'contratacao-button');
            linkDetalhes.href = `./detalhes-contratacao.html?${querySegura}`;
            linkDetalhes.setAttribute('aria-label', `Ver detalhes da contratação ${codigo}`);
            linkDetalhes.textContent = 'Ver detalhes';
            li.appendChild(linkDetalhes);
        } else {
            const btnIndisponivel = document.createElement('button');
            btnIndisponivel.type = 'button';
            btnIndisponivel.classList.add('btn', 'btn-primary', 'contratacao-button');
            btnIndisponivel.disabled = true;
            btnIndisponivel.textContent = 'Ver detalhes';
            li.appendChild(btnIndisponivel);
        }

        return li;
    }

    async function configurarFiltrosContratacoes() {
        const botoes = Array.from(document.querySelectorAll('.contratacoes-filter'));
        const listaContainer = document.querySelector('.contratacoes-list');
        if (!listaContainer) return;

        if (global.ElosApi && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            try {
                const contratacoes = await global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacoes);
                if (Array.isArray(contratacoes) && contratacoes.length > 0) {
                    while (listaContainer.firstChild) {
                        listaContainer.removeChild(listaContainer.firstChild);
                    }
                    contratacoes.forEach((c) => listaContainer.appendChild(criarCardContratacaoApi(c)));
                }
            } catch (_err) {
                // Mantém cards ilustrativos caso API esteja indisponível
            }
        }

        const cards = Array.from(listaContainer.querySelectorAll('.contratacao-card'));

        const summaryValues = document.querySelectorAll('.contratacoes-summary-value');
        if (summaryValues.length >= 4) {
            const pendentes = cards.filter((c) => c.classList.contains('contratacao-card-pending')).length;
            const emAndamento = cards.filter((c) => c.classList.contains('contratacao-card-progress')).length;
            const concluidas = cards.filter((c) => c.classList.contains('contratacao-card-done')).length;
            summaryValues[0].textContent = String(cards.length);
            summaryValues[1].textContent = String(pendentes);
            summaryValues[2].textContent = String(emAndamento);
            summaryValues[3].textContent = String(concluidas);
        }

        if (botoes.length === 0 || cards.length === 0) return;

        let estadoVazio = listaContainer.parentElement
            ? listaContainer.parentElement.querySelector('.elos-empty-contratacoes')
            : null;
        if (!estadoVazio && listaContainer.parentElement) {
            estadoVazio = document.createElement('p');
            estadoVazio.classList.add('elos-empty-contratacoes', 'hidden');
            estadoVazio.setAttribute('role', 'status');
            estadoVazio.style.padding = '28px 24px';
            estadoVazio.style.backgroundColor = '#FFFFFF';
            estadoVazio.style.borderRadius = '8px';
            estadoVazio.style.textAlign = 'center';
            estadoVazio.style.color = '#757575';
            estadoVazio.textContent = 'Nenhuma contratação encontrada para a situação selecionada.';
            listaContainer.parentElement.appendChild(estadoVazio);
        }

        const mapaClasse = {
            pendentes: 'contratacao-card-pending',
            'em andamento': 'contratacao-card-progress',
            concluídas: 'contratacao-card-done',
            concluidas: 'contratacao-card-done',
            canceladas: 'contratacao-card-cancelled'
        };

        botoes.forEach((btn) => {
            btn.addEventListener('click', () => {
                botoes.forEach((b) => {
                    b.classList.remove('contratacoes-filter-active');
                    b.setAttribute('aria-pressed', 'false');
                });
                btn.classList.add('contratacoes-filter-active');
                btn.setAttribute('aria-pressed', 'true');

                const chave = btn.textContent.trim().toLowerCase();
                const classeAlvo = mapaClasse[chave];
                let visiveis = 0;

                cards.forEach((card) => {
                    const mostrar = !classeAlvo || card.classList.contains(classeAlvo);
                    card.classList.toggle('hidden', !mostrar);
                    if (mostrar) visiveis += 1;
                });

                if (estadoVazio) {
                    estadoVazio.classList.toggle('hidden', visiveis > 0);
                }
            });
        });
    }

    // =========================================
    // 3. DETALHES DA CONTRATAÇÃO E PAGAMENTO
    // =========================================
    async function configurarDetalhesEPagamento() {
        const params = new URLSearchParams(window.location.search);
        const idContratacao = extrairIdNumerico(params.get('id'), 42);

        // 3A. Página de Detalhes da Contratação
        const manageArea = document.querySelector('.detalhes-manage');
        if (manageArea) {
            if (global.ElosApi && idContratacao && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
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
                        const nomePrestador = `Prestador #${detalhe.idPrestador ?? '-'}`;
                        const valorNum = Number(detalhe.valor);
                        const precoFmt = Number.isFinite(valorNum)
                            ? valorNum.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                            : 'R$ 0,00';
                        const metadeFmt = Number.isFinite(valorNum)
                            ? (valorNum / 2).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                            : 'R$ 0,00';

                        const formatarDataCliente = (iso) => {
                            if (!iso) return 'A definir';
                            const p = String(iso).slice(0, 10).split('-');
                            return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(iso);
                        };

                        const inicioFmt = formatarDataCliente(detalhe.dataInicio);
                        const entregaFmt = formatarDataCliente(detalhe.dataFinalizacaoPrevista || detalhe.dataFinalizacao);
                        const statusInfo = mapearStatusContratacao(detalhe.status);

                        const idEl = document.querySelector('.detalhes-id');
                        if (idEl) idEl.textContent = `Contratação ${codigoFormatado}`;

                        const cardMain = document.querySelector('.detalhes-card-main');
                        if (cardMain && statusInfo.cardClass) {
                            cardMain.classList.remove('contratacao-card-pending', 'contratacao-card-progress', 'contratacao-card-done', 'contratacao-card-cancelled');
                            cardMain.classList.add(statusInfo.cardClass);
                        }

                        const servicoEl = document.querySelector('.detalhes-service');
                        if (servicoEl) servicoEl.textContent = nomeServico;

                        const statusEl = document.querySelector('.contratacao-top .contratacao-status');
                        if (statusEl) {
                            statusEl.className = `contratacao-status ${statusInfo.badgeClass}`;
                            statusEl.textContent = statusInfo.label;
                        }

                        const prestadorLinha = document.querySelector('.contratacao-provider strong');
                        if (prestadorLinha) prestadorLinha.textContent = nomePrestador;

                        const precoEl = document.querySelector('.contratacao-price');
                        if (precoEl) precoEl.textContent = precoFmt;

                        const infoItems = document.querySelectorAll('.detalhes-info-grid .contratacao-info-item dd');
                        if (infoItems[1]) infoItems[1].textContent = inicioFmt;
                        if (infoItems[2]) infoItems[2].textContent = entregaFmt;

                        const descEls = document.querySelectorAll('.detalhes-text');
                        if (descEls.length) {
                            descEls[0].textContent = detalhe.descricao || 'Sem descrição adicional.';
                            Array.from(descEls).slice(1).forEach((el) => {
                                if (el.parentElement === descEls[0].parentElement) el.remove();
                            });
                        }

                        const avatarEl = document.querySelector('.detalhes-avatar');
                        if (avatarEl) avatarEl.textContent = `P${detalhe.idPrestador ?? ''}`;
                        const providerNameEl = document.querySelector('.detalhes-provider-name');
                        if (providerNameEl) providerNameEl.textContent = nomePrestador;
                        const providerMetaEl = document.querySelector('.detalhes-provider-meta');
                        if (providerMetaEl) providerMetaEl.textContent = 'Profissional • Plataforma Elos';

                        const financeRows = document.querySelectorAll('.detalhes-finance-row dd');
                        if (financeRows[0]) financeRows[0].textContent = metadeFmt;
                        if (financeRows[1]) financeRows[1].textContent = metadeFmt;
                        if (financeRows[2]) financeRows[2].textContent = precoFmt;

                        const perfilLink = document.querySelector('a[href*="perfil-prestador.html"]');
                        if (perfilLink && detalhe.idPrestador != null) {
                            perfilLink.href = `./perfil-prestador.html?id=${encodeURIComponent(String(detalhe.idPrestador))}`;
                        }

                        const chatLink = document.querySelector('a[href*="chat.html"]');
                        if (chatLink) chatLink.href = `./chat.html?id=${encodeURIComponent(String(idContratacao))}`;

                        const pagLink = document.querySelector('a[href*="pagamento.html"]');
                        if (pagLink) pagLink.href = `./pagamento.html?id=${encodeURIComponent(String(idContratacao))}`;

                        const suporteLink = document.querySelector('.detalhes-support-link');
                        if (suporteLink) suporteLink.href = `./suporte-usuario.html?contratacao=${encodeURIComponent(String(idContratacao))}`;
                    }
                } catch (_err) {
                    // Mantém dados ilustrativos
                }
            }

            manageArea.querySelectorAll('button').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const textoBtn = btn.textContent.trim().toLowerCase();
                    const ehConcluir = textoBtn.includes('concluir');
                    const ehCancelar = textoBtn.includes('cancelar');

                    if (!ehConcluir && !ehCancelar) return;

                    const confirmacao = ehCancelar
                        ? 'Deseja realmente cancelar esta contratação?'
                        : 'Confirmar a conclusão deste serviço?';
                    if (!window.confirm(confirmacao)) return;

                    btn.disabled = true;
                    try {
                        const rota = ehConcluir
                            ? global.ElosApi.endpoints.negociacao.concluir(idContratacao)
                            : global.ElosApi.endpoints.negociacao.cancelar(idContratacao);

                        await global.ElosApi.post(rota);
                        aviso(
                            manageArea,
                            ehConcluir
                                ? 'Serviço marcado como concluído com sucesso!'
                                : 'Contratação cancelada com sucesso.',
                            'sucesso'
                        );
                    } catch (err) {
                        aviso(manageArea, (err && err.message) || 'Erro ao atualizar situação da contratação.', 'erro');
                    } finally {
                        btn.disabled = false;
                    }
                });
            });
        }

        // 3B. Página de Pagamento (financeiro-service)
        const pagForm = document.querySelector('.pagamento-form');
        if (pagForm) {
            let etapaPendente = 'etapa-inicial';

            if (global.ElosApi && idContratacao && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
                try {
                    const [detalhe, respServicos, pagInfo] = await Promise.all([
                        global.ElosApi.get(global.ElosApi.endpoints.negociacao.contratacaoPorId(idContratacao)).catch(() => null),
                        global.ElosApi.get(global.ElosApi.endpoints.catalogo.servicos).catch(() => []),
                        global.ElosApi.get(global.ElosApi.endpoints.financeiro.consultarContratacao(idContratacao)).catch(() => null)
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
                        const nomePrestador = `Prestador #${detalhe.idPrestador ?? '-'}`;
                        const valorNum = Number(detalhe.valor);
                        const totalFmt = Number.isFinite(valorNum) ? formatarMoeda(valorNum) : 'R$ 0,00';
                        const metadeNum = Number.isFinite(valorNum) ? valorNum / 2 : 0;
                        const metadeFmt = formatarMoeda(metadeNum);
                        const statusInfo = mapearStatusContratacao(detalhe.status);

                        let etapa1Paga = false;
                        let etapa2Paga = false;
                        if (pagInfo && Array.isArray(pagInfo.etapas)) {
                            const e1 = pagInfo.etapas.find((e) => e.numero === 1);
                            const e2 = pagInfo.etapas.find((e) => e.numero === 2);
                            etapa1Paga = Boolean(e1 && (e1.status === 'PAGO' || e1.status === 'LIBERADO' || e1.status === 'RETIDO'));
                            etapa2Paga = Boolean(e2 && (e2.status === 'PAGO' || e2.status === 'LIBERADO' || e2.status === 'RETIDO'));
                        }
                        etapaPendente = etapa1Paga ? 'etapa-final' : 'etapa-inicial';

                        const backLink = document.querySelector('.pagamento-back');
                        if (backLink) backLink.href = `./detalhes-contratacao.html?id=${encodeURIComponent(String(idContratacao))}`;

                        const idEl = document.querySelector('.pagamento-id');
                        if (idEl) idEl.textContent = `Contratação ${codigoFormatado}`;

                        const servicoEl = document.querySelector('.pagamento-service');
                        if (servicoEl) servicoEl.textContent = nomeServico;

                        const statusEl = document.querySelector('.pagamento-card-main .contratacao-status');
                        if (statusEl) {
                            statusEl.className = `contratacao-status ${statusInfo.badgeClass}`;
                            statusEl.textContent = statusInfo.label;
                        }

                        const prestadorEl = document.querySelector('.pagamento-card-main .contratacao-provider strong');
                        if (prestadorEl) prestadorEl.textContent = nomePrestador;

                        const totalEl = document.querySelector('.pagamento-total-value');
                        if (totalEl) totalEl.textContent = totalFmt;

                        const pct = etapa2Paga ? 100 : (etapa1Paga ? 50 : 0);
                        const pagoFmt = etapa2Paga ? totalFmt : (etapa1Paga ? metadeFmt : 'R$ 0,00');

                        const progHeader = document.querySelector('.pagamento-progress-header strong');
                        if (progHeader) progHeader.textContent = `${pct}% concluído (${pagoFmt} de ${totalFmt})`;

                        const progBar = document.querySelector('.pagamento-progress-bar');
                        if (progBar) progBar.setAttribute('aria-valuenow', String(pct));
                        const progFill = document.querySelector('.pagamento-progress-fill');
                        if (progFill) progFill.style.width = `${pct}%`;

                        const stages = document.querySelectorAll('.pagamento-stage');
                        if (stages[0]) {
                            stages[0].className = `pagamento-stage ${etapa1Paga ? 'pagamento-stage-done' : 'pagamento-stage-pending'}`;
                            const v1 = stages[0].querySelector('.pagamento-stage-value');
                            const s1 = stages[0].querySelector('.contratacao-status');
                            if (v1) v1.textContent = metadeFmt;
                            if (s1) {
                                s1.className = `contratacao-status ${etapa1Paga ? 'contratacao-status-done' : 'contratacao-status-pending'}`;
                                s1.textContent = etapa1Paga ? 'Pago' : 'Pendente';
                            }
                        }
                        if (stages[1]) {
                            stages[1].className = `pagamento-stage ${etapa2Paga ? 'pagamento-stage-done' : 'pagamento-stage-pending'}`;
                            const v2 = stages[1].querySelector('.pagamento-stage-value');
                            const s2 = stages[1].querySelector('.contratacao-status');
                            if (v2) v2.textContent = metadeFmt;
                            if (s2) {
                                s2.className = `contratacao-status ${etapa2Paga ? 'contratacao-status-done' : 'contratacao-status-pending'}`;
                                s2.textContent = etapa2Paga ? 'Pago' : 'Pendente';
                            }
                        }

                        const summaryRows = document.querySelectorAll('.pagamento-summary-row dd');
                        if (summaryRows[0]) summaryRows[0].textContent = etapa2Paga ? 'Concluído' : (etapa1Paga ? 'Pagamento final' : 'Pagamento inicial');
                        if (summaryRows[1]) summaryRows[1].textContent = pagoFmt;
                        if (summaryRows[2]) summaryRows[2].textContent = etapa2Paga ? 'R$ 0,00' : metadeFmt;

                        const submitBtn = pagForm.querySelector('.pagamento-submit');
                        if (submitBtn && etapa2Paga) {
                            submitBtn.disabled = true;
                            submitBtn.textContent = 'Pagamento concluído';
                        }
                    }
                } catch (_err) {
                    // Mantém dados ilustrativos
                }
            }

            pagForm.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (global.ElosAuth) global.ElosAuth.limparAvisoForm(pagForm);

                const radioMetodo = pagForm.querySelector('input[name="metodoPagamento"]:checked, input[type="radio"]:checked');
                const valorRadio = radioMetodo ? radioMetodo.value.toUpperCase() : 'PIX';
                const formaPagamento = valorRadio.includes('CARTAO') || valorRadio.includes('CARD') ? 'CARTAO' : 'PIX';

                const payload = {
                    formaPagamento,
                    tokenPagamento: `tok_elos_${Date.now()}`
                };

                const rotaPagamento = etapaPendente === 'etapa-final'
                    ? global.ElosApi.endpoints.financeiro.etapaFinal(idContratacao)
                    : global.ElosApi.endpoints.financeiro.etapaInicial(idContratacao);

                alternarBotao(pagForm, true, 'Processando pagamento...');
                try {
                    await global.ElosApi.post(rotaPagamento, payload);
                    aviso(pagForm, `Pagamento via ${formaPagamento} confirmado com sucesso!`, 'sucesso');
                    setTimeout(() => window.location.reload(), 1200);
                } catch (err) {
                    aviso(pagForm, (err && err.message) || 'Erro ao processar pagamento.', 'erro');
                } finally {
                    alternarBotao(pagForm, false);
                }
            });
        }
    }

    // =========================================
    // 4. AVALIAÇÃO (POST /avaliacoes)
    // =========================================
    function configurarAvaliacao() {
        const form = document.querySelector('.avaliacao-form');
        if (!form) return;

        const textarea = document.getElementById('comentario');
        const counter = form.querySelector('.avaliacao-counter');

        if (textarea && counter) {
            const atualizarContador = () => {
                const max = textarea.maxLength > 0 ? textarea.maxLength : 500;
                counter.textContent = `${textarea.value.length} / ${max} caracteres`;
            };
            textarea.addEventListener('input', atualizarContador);
            atualizarContador();
        }

        const params = new URLSearchParams(window.location.search);
        const idContratacao = extrairIdNumerico(params.get('id') || params.get('contratacao'), 42);

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const notaRadio = form.querySelector('input[name="nota"]:checked');
            const notaSelect = document.getElementById('nota');
            const nota = Number((notaRadio && notaRadio.value) || (notaSelect && notaSelect.value) || 5);
            const comentario = textarea ? textarea.value.trim() : '';

            const payload = {
                idContratacao,
                nota,
                comentario: comentario || null
            };

            alternarBotao(form, true, 'Enviando avaliação...');
            try {
                await global.ElosApi.post(global.ElosApi.endpoints.reputacao.avaliacoes, payload);
                aviso(form, 'Avaliação enviada com sucesso! Obrigado pelo seu feedback.', 'sucesso');
                form.reset();
            } catch (err) {
                aviso(form, (err && err.message) || 'Não foi possível registrar a avaliação.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });
    }

    // =========================================
    // 5. CHAT DO CLIENTE (/chats/{id}/mensagens e /anexos)
    // =========================================
    function renderizarMensagemChat(lista, msg, idUsuarioLogado) {
        const enviadaPorMim = idUsuarioLogado != null && Number(msg.idRemetente) === Number(idUsuarioLogado);
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-message ${enviadaPorMim ? 'chat-message-sent' : 'chat-message-received'}`;

        const bubble = document.createElement('p');
        bubble.className = 'chat-bubble';
        bubble.textContent = msg.texto || (msg.anexos && msg.anexos.length ? '[Arquivo anexado]' : '');

        const timeP = document.createElement('p');
        timeP.className = 'chat-time';
        const timeEl = document.createElement('time');
        timeEl.textContent = formatarDataHora(msg.dataHora);
        timeP.appendChild(timeEl);

        msgDiv.appendChild(bubble);
        msgDiv.appendChild(timeP);
        lista.appendChild(msgDiv);
    }

    async function configurarChatCliente() {
        const form = document.querySelector('.chat-form');
        const lista = document.querySelector('.chat-messages');
        if (!form || !lista || document.querySelector('.chat-prestador-card')) return;

        const inputMsg = document.getElementById('chat-mensagem');
        const inputArquivo = document.getElementById('chat-arquivo');
        const params = new URLSearchParams(window.location.search);
        const idContratacao = extrairIdNumerico(params.get('id'), 42);
        const usuario = global.ElosAuth ? global.ElosAuth.getUsuario() : null;
        const idUsuarioLogado = usuario ? usuario.id : null;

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
                    const nomePrestador = `Prestador #${detalhe.idPrestador ?? '-'}`;
                    const statusInfo = mapearStatusContratacao(detalhe.status);

                    const backLink = document.querySelector('.chat-back');
                    if (backLink) backLink.href = `./detalhes-contratacao.html?id=${encodeURIComponent(String(idContratacao))}`;

                    const avatarEl = document.querySelector('.chat-avatar');
                    if (avatarEl) avatarEl.textContent = `P${detalhe.idPrestador ?? ''}`;
                    const provNameEl = document.querySelector('.chat-provider-name');
                    if (provNameEl) provNameEl.textContent = nomePrestador;
                    const provRoleEl = document.querySelector('.chat-provider-role');
                    if (provRoleEl) provRoleEl.textContent = 'Profissional • Plataforma Elos';

                    const servEl = document.querySelector('.chat-contract-service');
                    if (servEl) servEl.textContent = nomeServico;
                    const idEl = document.querySelector('.chat-contract-id');
                    if (idEl) idEl.textContent = `Contratação ${codigoFormatado}`;

                    const statusEl = document.querySelector('.chat-contract .contratacao-status');
                    if (statusEl) {
                        statusEl.className = `contratacao-status ${statusInfo.badgeClass}`;
                        statusEl.textContent = statusInfo.label;
                    }
                }
            } catch (_err) {
                // Ignora falha de cabeçalho
            }

            try {
                const historico = await global.ElosApi.get(
                    global.ElosApi.endpoints.comunicacao.mensagens(idContratacao)
                );
                lista.innerHTML = '';
                if (Array.isArray(historico) && historico.length > 0) {
                    historico.forEach((m) => renderizarMensagemChat(lista, m, idUsuarioLogado));
                    lista.scrollTop = lista.scrollHeight;
                } else {
                    const vazio = document.createElement('p');
                    vazio.className = 'chat-date-separator';
                    vazio.textContent = 'Nenhuma mensagem enviada ainda. Inicie a conversa abaixo.';
                    lista.appendChild(vazio);
                }
            } catch (_err) {
                lista.innerHTML = '<p class="chat-date-separator">Não foi possível carregar o histórico de mensagens.</p>';
            }
        }

        if (inputArquivo && inputMsg) {
            inputArquivo.addEventListener('change', () => {
                if (inputArquivo.files && inputArquivo.files[0]) {
                    inputMsg.placeholder = `Anexo selecionado: ${inputArquivo.files[0].name}`;
                }
            });
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const texto = inputMsg ? inputMsg.value.trim() : '';
            const arquivo = inputArquivo && inputArquivo.files ? inputArquivo.files[0] : null;
            if (!texto && !arquivo) return;

            try {
                let respostaMsg = null;
                if (arquivo) {
                    const formData = new FormData();
                    formData.append('arquivo', arquivo);
                    if (texto) formData.append('texto', texto);
                    respostaMsg = await global.ElosApi.post(
                        global.ElosApi.endpoints.comunicacao.anexos(idContratacao),
                        formData
                    );
                } else {
                    respostaMsg = await global.ElosApi.post(
                        global.ElosApi.endpoints.comunicacao.mensagens(idContratacao),
                        { texto }
                    );
                }

                const placeholder = lista.querySelector('.chat-date-separator');
                if (placeholder && placeholder.textContent.includes('Nenhuma mensagem')) {
                    placeholder.remove();
                }

                renderizarMensagemChat(
                    lista,
                    respostaMsg || { idRemetente: idUsuarioLogado, texto: texto || arquivo.name, dataHora: new Date().toISOString() },
                    idUsuarioLogado
                );
                lista.scrollTop = lista.scrollHeight;

                if (inputMsg) {
                    inputMsg.value = '';
                    inputMsg.placeholder = 'Digite sua mensagem...';
                }
                if (inputArquivo) inputArquivo.value = '';
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao enviar mensagem.', 'erro');
            }
        });
    }

    // =========================================
    // 6. PERFIL DO CLIENTE (SESSÃO + EDIÇÃO LOCAL)
    // =========================================
    function configurarPerfilCliente() {
        const usuario = global.ElosAuth ? global.ElosAuth.getUsuario() : null;
        if (usuario && usuario.name) {
            const heroName = document.getElementById('user-name');
            const heroEmail = document.querySelector('.user-email');
            if (heroName) heroName.textContent = usuario.name;
            if (heroEmail && usuario.email) heroEmail.textContent = usuario.email;
        }

        const form = document.querySelector('.perfil-edit-form');
        if (!form) return;

        const inputNome = document.getElementById('edit-nome');
        const inputEmail = document.getElementById('edit-email');
        const inputTel = document.getElementById('edit-telefone');
        const inputSenhaAtual = document.getElementById('edit-senha-atual');
        const inputNovaSenha = document.getElementById('edit-nova-senha');

        if (usuario) {
            if (inputNome && usuario.name) inputNome.value = usuario.name;
            if (inputEmail && usuario.email) inputEmail.value = usuario.email;
        }

        if (inputTel && global.ElosAuth) {
            inputTel.addEventListener('input', () => {
                inputTel.value = global.ElosAuth.formatarTelefone(inputTel.value);
                global.ElosAuth.limparAvisoForm(form);
            });
        }

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(form);

            if (inputNovaSenha && inputNovaSenha.value && (!inputSenhaAtual || !inputSenhaAtual.value)) {
                aviso(form, 'Informe sua senha atual para definir uma nova senha.', 'erro');
                if (inputSenhaAtual) inputSenhaAtual.focus();
                return;
            }

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const heroName = document.getElementById('user-name');
            const heroEmail = document.querySelector('.user-email');
            const ddValues = document.querySelectorAll('.dados-grid .dado-value');

            if (heroName && inputNome) heroName.textContent = inputNome.value.trim();
            if (heroEmail && inputEmail) heroEmail.textContent = inputEmail.value.trim();
            if (ddValues.length >= 3) {
                if (inputNome) ddValues[0].textContent = inputNome.value.trim();
                if (inputEmail) ddValues[1].textContent = inputEmail.value.trim();
                if (inputTel) ddValues[2].textContent = inputTel.value.trim();
            }

            if (global.ElosAuth && inputNome) {
                global.ElosAuth.salvarSessao(null, {
                    name: inputNome.value.trim(),
                    email: inputEmail ? inputEmail.value.trim() : undefined
                });
            }

            if (inputSenhaAtual) inputSenhaAtual.value = '';
            if (inputNovaSenha) inputNovaSenha.value = '';

            aviso(
                form,
                'Dados atualizados na sessão local. (Endpoint PUT /usuarios ainda não disponível no usuario-service.)',
                'info'
            );
        });
    }

    // =========================================
    // 7. SUPORTE DO USUÁRIO (/tickets e /tickets/{id}/mensagens)
    // =========================================
    async function configurarSuporteUsuario() {
        const ticketForm = document.querySelector('.ticket-form');
        if (!ticketForm) return;

        const selectContratacao = document.getElementById('idContratacao');
        const selectCategoria = document.getElementById('categoriaProblema');
        const inputMensagem = document.getElementById('mensagem');

        const params = new URLSearchParams(window.location.search);
        const contratacaoUrl = params.get('contratacao');
        if (contratacaoUrl && selectContratacao) {
            const optionExists = Array.from(selectContratacao.options).some((o) => o.value === contratacaoUrl);
            if (optionExists) selectContratacao.value = contratacaoUrl;
        }

        let ticketAtivoId = extrairIdNumerico(params.get('protocolo'), 18);

        if (global.ElosApi && global.ElosAuth && global.ElosAuth.estaAutenticado()) {
            try {
                const tickets = await global.ElosApi.get(global.ElosApi.endpoints.suporte.tickets);
                if (Array.isArray(tickets) && tickets.length > 0) {
                    ticketAtivoId = tickets[0].id;
                }
            } catch (_err) {
                // Mantém exibição ilustrativa
            }
        }

        ticketForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(ticketForm);

            if (!ticketForm.checkValidity()) {
                ticketForm.reportValidity();
                return;
            }

            const idContratacaoVal = selectContratacao && selectContratacao.value
                ? extrairIdNumerico(selectContratacao.value, null)
                : null;

            const payload = {
                categoriaProblema: selectCategoria ? selectCategoria.value : 'OUTRO',
                mensagem: inputMensagem ? inputMensagem.value.trim() : '',
                idContratacao: idContratacaoVal
            };

            alternarBotao(ticketForm, true, 'Enviando chamado...');
            try {
                const criado = await global.ElosApi.post(global.ElosApi.endpoints.suporte.tickets, payload);
                const protocolo = (criado && criado.protocolo) ? ` (${criado.protocolo})` : '';
                aviso(ticketForm, `Chamado aberto com sucesso${protocolo}!`, 'sucesso');
                ticketForm.reset();
            } catch (err) {
                aviso(ticketForm, (err && err.message) || 'Erro ao abrir chamado de suporte.', 'erro');
            } finally {
                alternarBotao(ticketForm, false);
            }
        });

        const replyForm = document.querySelector('.reply-form');
        const thread = document.querySelector('.messages-thread');
        if (replyForm && thread) {
            const textarea = document.getElementById('respostaTicket');
            replyForm.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!textarea || !textarea.value.trim()) return;

                const texto = textarea.value.trim();
                alternarBotao(replyForm, true, 'Enviando...');
                try {
                    if (global.ElosApi && ticketAtivoId) {
                        await global.ElosApi.post(
                            global.ElosApi.endpoints.suporte.mensagens(ticketAtivoId),
                            { mensagem: texto }
                        );
                    }

                    const bubble = document.createElement('div');
                    bubble.className = 'message-bubble user-message';

                    const meta = document.createElement('div');
                    meta.className = 'message-meta';
                    const strong = document.createElement('strong');
                    const nomeUsuario = (global.ElosAuth && global.ElosAuth.getUsuario() && global.ElosAuth.getUsuario().name) || 'Você';
                    strong.textContent = `Você (${nomeUsuario})`;
                    const span = document.createElement('span');
                    span.textContent = `Agora às ${formatarHoraAtual()}`;
                    meta.appendChild(strong);
                    meta.appendChild(span);

                    const p = document.createElement('p');
                    p.className = 'message-text';
                    p.textContent = texto;

                    bubble.appendChild(meta);
                    bubble.appendChild(p);
                    thread.appendChild(bubble);
                    textarea.value = '';
                } catch (err) {
                    aviso(replyForm, (err && err.message) || 'Erro ao enviar resposta.', 'erro');
                } finally {
                    alternarBotao(replyForm, false);
                }
            });
        }
    }

    // =========================================
    // 8. DOCUMENTOS COMPLEMENTARES
    // =========================================
    function configurarDocumentosCliente() {
        const form = document.querySelector('.docs-upload-form');
        const fileInput = document.getElementById('arquivo-complementar');
        const selectTipo = document.getElementById('tipo-documento');
        const hint = document.querySelector('.docs-dropzone-hint');
        if (!form) return;

        if (fileInput && hint) {
            fileInput.addEventListener('change', () => {
                if (fileInput.files && fileInput.files[0]) {
                    hint.textContent = `Selecionado: ${fileInput.files[0].name}`;
                } else {
                    hint.textContent = 'PDF, JPEG ou PNG';
                }
            });
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const arquivo = fileInput && fileInput.files ? fileInput.files[0] : null;
            if (!arquivo) return;

            const tipoDocumento = selectTipo ? selectTipo.value : 'CERTIFICACAO';
            const formData = new FormData();
            formData.append('tipoDocumento', tipoDocumento);
            formData.append('arquivo', arquivo);

            alternarBotao(form, true, 'Enviando...');
            try {
                await global.ElosApi.post(global.ElosApi.endpoints.prestadores.documentos, formData);
                aviso(form, 'Documento enviado com sucesso para análise!', 'sucesso');
                form.reset();
                if (hint) hint.textContent = 'PDF, JPEG ou PNG';
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao enviar documento.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        configurarSolicitarOrcamento();
        configurarFiltrosContratacoes();
        configurarDetalhesEPagamento();
        configurarAvaliacao();
        configurarChatCliente();
        configurarPerfilCliente();
        configurarSuporteUsuario();
        configurarDocumentosCliente();
    });
})(window);