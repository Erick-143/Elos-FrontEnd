/**
 * Elos - Módulo de Interatividade da Área Administrativa
 *
 * Comportamentos locais (buscas, filtros, análises visuais e formulários).
 * Nenhuma decisão é persistida: o registro real será feito pelo Elos-BackEnd
 * por meio do cliente HTTP definido em js/api.js.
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

    // ---------- 1. Candidaturas de prestadores ----------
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

    // ---------- 2. Análise de documentos ----------
    function configurarDocumentos() {
        const lista = document.querySelector('.documentos-list');
        if (!lista) return;

        // Identificador recebido pela URL (dados reais virão do Elos-BackEnd)
        const idUrl = parametroUrl('id');
        const meta = document.querySelector('.documentos-provider-meta strong');
        if (idUrl && meta && /^PRE-\d{4}$/.test(idUrl) && meta.textContent.trim() !== idUrl) {
            const info = document.querySelector('.documentos-provider-info');
            if (info) {
                const nota = document.createElement('p');
                nota.className = 'documentos-provider-meta';
                nota.setAttribute('role', 'note');
                nota.textContent = 'Exibindo dados ilustrativos de ' + meta.textContent.trim() +
                    '. Os documentos de ' + idUrl + ' serão carregados do Elos-BackEnd após a integração.';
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

        lista.addEventListener('click', (event) => {
            const botao = event.target.closest('.documentos-action');
            if (!botao) return;
            const item = botao.closest('.documentos-item');

            if (botao.classList.contains('documentos-action-view')) {
                event.preventDefault();
                aviso(item, 'A visualização do arquivo estará disponível após a integração com o Elos-BackEnd.', 'info');
                return;
            }
            if (botao.classList.contains('documentos-action-approve')) definirEstado(item, 'approved');
            else if (botao.classList.contains('documentos-action-reject')) definirEstado(item, 'rejected');
            else return;

            if (global.ElosAuth) global.ElosAuth.limparAvisoForm(item);
            recalcularDecisao();
        });

        if (botaoAprovar) {
            botaoAprovar.addEventListener('click', () => {
                if (!global.confirm('Confirmar a aprovação deste prestador?')) return;
                aviso(decisao, 'Aprovação validada localmente. A decisão será registrada no Elos-BackEnd após a integração.', 'info');
            });
        }
        if (botaoRejeitar) {
            botaoRejeitar.addEventListener('click', () => {
                if (!global.confirm('Confirmar a rejeição deste prestador?')) return;
                aviso(decisao, 'Rejeição validada localmente. A decisão será registrada no Elos-BackEnd após a integração.', 'info');
            });
        }

        recalcularDecisao();
    }

    // ---------- 3. Categorias ----------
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

        listaCategorias.addEventListener('click', (event) => {
            const botao = event.target.closest('button.categoria-action-deactivate, button.categoria-action-activate');
            if (!botao) return;

            const ativar = botao.classList.contains('categoria-action-activate');
            const linhaServico = botao.closest('.servico-right');
            let status;
            let rotulos;
            let textos;

            if (linhaServico) {
                status = linhaServico.querySelector('.categoria-status');
                rotulos = ['Ativo', 'Inativo'];
                textos = ['Desativar', 'Ativar'];
            } else {
                status = botao.closest('.categoria-card').querySelector('.categoria-summary .categoria-status');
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
                form.addEventListener('submit', (event) => {
                    event.preventDefault();
                    if (!validarFormulario(form)) return;
                    aviso(form, 'Dados validados localmente. A alteração será gravada no Elos-BackEnd após a integração.', 'info');
                });
            });
    }

    // ---------- 4. Atendimento de chamados ----------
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

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const agora = new Date();
            const bloco = document.createElement('div');
            bloco.className = 'suporte-message suporte-message-admin';
            const bolha = document.createElement('p');
            bolha.className = 'suporte-bubble';
            bolha.textContent = campo.value.trim();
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
        });

        const botaoEncerrar = form.querySelector('.suporte-close-button');
        if (botaoEncerrar) {
            botaoEncerrar.addEventListener('click', () => {
                if (!global.confirm('Deseja encerrar este chamado?')) return;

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
                aviso(form, 'Encerramento validado localmente. O registro será feito no Elos-BackEnd após a integração.', 'info');
                aplicar();
            });
        }
    }

    // ---------- 5. Moderação ----------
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
                aviso(form, 'Consulta validada localmente. Os dados serão buscados no Elos-BackEnd após a integração.', 'info');
            });
        });

        document.querySelectorAll('.moderacao-form').forEach((form) => {
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                if (!validarFormulario(form)) return;
                const acao = form.querySelector('input[type="radio"]:checked');
                if (acao && acao.value === 'BANIR' &&
                    !global.confirm('O banimento impede o acesso do usuário à plataforma. Deseja continuar?')) {
                    return;
                }
                aviso(form, 'Ação validada localmente. A moderação será registrada no Elos-BackEnd após a integração.', 'info');
            });
        });
    }

    function iniciar() {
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

