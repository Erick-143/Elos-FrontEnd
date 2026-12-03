/**
 * Elos - Módulo de Interatividade da Área do Cliente
 */
(function (global) {
    'use strict';

    const PRECOS_SERVICOS = {
        'SRV-01': '850.00',
        'SRV-02': '350.00',
        'SRV-03': '420.00',
        'SRV-04': '150.00'
    };

    function formatarHoraAtual() {
        const agora = new Date();
        return agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    // 1. Solicitar Orçamento
    function configurarSolicitarOrcamento() {
        const form = document.querySelector('.orcamento-form');
        if (!form) return;

        const selectServico = document.getElementById('servico-selecionado');
        const inputValor = document.getElementById('valor-proposto');
        const inputData = document.getElementById('data-inicio');

        if (inputData) {
            const hoje = new Date().toISOString().split('T')[0];
            inputData.min = hoje;
        }

        const params = new URLSearchParams(window.location.search);
        const servicoUrl = params.get('servico');
        if (servicoUrl && selectServico && PRECOS_SERVICOS[servicoUrl]) {
            selectServico.value = servicoUrl;
            if (inputValor) inputValor.value = PRECOS_SERVICOS[servicoUrl];
        }

        if (selectServico && inputValor) {
            selectServico.addEventListener('change', () => {
                const precoBase = PRECOS_SERVICOS[selectServico.value];
                if (precoBase) inputValor.value = precoBase;
            });
        }

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            if (global.ElosAuth) {
                global.ElosAuth.exibirAvisoForm(
                    form,
                    'Solicitação validada localmente! O registro no negociacao-microsservice será ativado na conexão com o backend.',
                    'info'
                );
            }
        });
    }

    // 2. Minhas Contratações (filtros por situação)
    function configurarFiltrosContratacoes() {
        const botoes = Array.from(document.querySelectorAll('.contratacoes-filter'));
        const cards = Array.from(document.querySelectorAll('.contratacoes-list .contratacao-card'));
        if (botoes.length === 0 || cards.length === 0) return;

        const mapaClasse = {
            pendentes: 'contratacao-card-pending',
            'em andamento': 'contratacao-card-progress',
            concluídas: 'contratacao-card-done',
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

                cards.forEach((card) => {
                    const mostrar = !classeAlvo || card.classList.contains(classeAlvo);
                    card.classList.toggle('hidden', !mostrar);
                });
            });
        });
    }

    // 3. Detalhes da Contratação e Pagamento
    function configurarDetalhesEPagamento() {
        const manageArea = document.querySelector('.detalhes-manage');
        if (manageArea) {
            manageArea.querySelectorAll('button').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (global.ElosAuth) {
                        global.ElosAuth.exibirAvisoForm(
                            manageArea,
                            `Ação "${btn.textContent.trim()}" pronta para integração com o negociacao-microsservice.`,
                            'info'
                        );
                    }
                });
            });
        }

        const pagForm = document.querySelector('.pagamento-form');
        if (pagForm) {
            pagForm.addEventListener('submit', (event) => {
                event.preventDefault();
                if (global.ElosAuth) {
                    global.ElosAuth.exibirAvisoForm(
                        pagForm,
                        'Método selecionado validado. O processamento financeiro será ativado ao conectar o Elos-BackEnd.',
                        'info'
                    );
                }
            });
        }
    }

    // 4. Avaliação (contador de caracteres + submissão)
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

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            if (global.ElosAuth) {
                global.ElosAuth.exibirAvisoForm(
                    form,
                    'Avaliação validada com sucesso! O envio ao reputacao-microsservice será ativado na conexão com o backend.',
                    'info'
                );
            }
        });
    }

    // 5. Chat do Cliente
    function configurarChatCliente() {
        const form = document.querySelector('.chat-form');
        const lista = document.querySelector('.chat-messages');
        if (!form || !lista || document.querySelector('.chat-prestador-card')) return;

        const inputMsg = document.getElementById('chat-mensagem');
        const inputArquivo = document.getElementById('chat-arquivo');

        if (inputArquivo && inputMsg) {
            inputArquivo.addEventListener('change', () => {
                if (inputArquivo.files && inputArquivo.files[0]) {
                    inputMsg.placeholder = `Anexo selecionado: ${inputArquivo.files[0].name}`;
                }
            });
        }

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!inputMsg || !inputMsg.value.trim()) return;

            const msgDiv = document.createElement('div');
            msgDiv.className = 'chat-message chat-message-sent';

            const bubble = document.createElement('p');
            bubble.className = 'chat-bubble';
            bubble.textContent = inputMsg.value.trim();

            const timeP = document.createElement('p');
            timeP.className = 'chat-time';
            const timeEl = document.createElement('time');
            timeEl.textContent = formatarHoraAtual();
            timeP.appendChild(timeEl);

            msgDiv.appendChild(bubble);
            msgDiv.appendChild(timeP);
            lista.appendChild(msgDiv);
            lista.scrollTop = lista.scrollHeight;

            inputMsg.value = '';
            inputMsg.placeholder = 'Digite sua mensagem...';
            if (inputArquivo) inputArquivo.value = '';
        });
    }

    // 6. Perfil do Cliente (edição cadastral)
    function configurarPerfilCliente() {
        const form = document.querySelector('.perfil-edit-form');
        if (!form) return;

        const inputNome = document.getElementById('edit-nome');
        const inputEmail = document.getElementById('edit-email');
        const inputTel = document.getElementById('edit-telefone');
        const inputSenhaAtual = document.getElementById('edit-senha-atual');
        const inputNovaSenha = document.getElementById('edit-nova-senha');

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
                if (global.ElosAuth) {
                    global.ElosAuth.exibirAvisoForm(
                        form,
                        'Informe sua senha atual para definir uma nova senha.',
                        'erro'
                    );
                }
                if (inputSenhaAtual) inputSenhaAtual.focus();
                return;
            }

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            // Atualiza visualmente os dados exibidos no topo e no card Dados da Conta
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

            if (inputSenhaAtual) inputSenhaAtual.value = '';
            if (inputNovaSenha) inputNovaSenha.value = '';

            if (global.ElosAuth) {
                global.ElosAuth.exibirAvisoForm(
                    form,
                    'Dados atualizados na visualização local. A persistência via API será concluída ao conectar o backend.',
                    'info'
                );
            }
        });
    }

    // 7. Suporte do Usuário
    function configurarSuporteUsuario() {
        const ticketForm = document.querySelector('.ticket-form');
        if (!ticketForm) return;

        const selectContratacao = document.getElementById('idContratacao');
        const params = new URLSearchParams(window.location.search);
        const contratacaoUrl = params.get('contratacao');
        if (contratacaoUrl && selectContratacao) {
            const optionExists = Array.from(selectContratacao.options).some((o) => o.value === contratacaoUrl);
            if (optionExists) selectContratacao.value = contratacaoUrl;
        }

        ticketForm.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!ticketForm.checkValidity()) {
                ticketForm.reportValidity();
                return;
            }
            if (global.ElosAuth) {
                global.ElosAuth.exibirAvisoForm(
                    ticketForm,
                    'Chamado validado localmente! A abertura via suporte-microsservice será ativada na conexão com o backend.',
                    'info'
                );
            }
        });

        const replyForm = document.querySelector('.reply-form');
        const thread = document.querySelector('#detalhe-chamado-0114 .messages-thread');
        if (replyForm && thread) {
            const textarea = document.getElementById('respostaTicket');
            replyForm.addEventListener('submit', (event) => {
                event.preventDefault();
                if (!textarea || !textarea.value.trim()) return;

                const bubble = document.createElement('div');
                bubble.className = 'message-bubble user-message';

                const meta = document.createElement('div');
                meta.className = 'message-meta';
                const strong = document.createElement('strong');
                strong.textContent = 'Você (Ana Beatriz Silva)';
                const span = document.createElement('span');
                span.textContent = `Agora às ${formatarHoraAtual()}`;
                meta.appendChild(strong);
                meta.appendChild(span);

                const p = document.createElement('p');
                p.className = 'message-text';
                p.textContent = textarea.value.trim();

                bubble.appendChild(meta);
                bubble.appendChild(p);
                thread.appendChild(bubble);
                textarea.value = '';
            });
        }
    }

    // 8. Documentos complementares (Minha candidatura)
    function configurarDocumentosCliente() {
        const form = document.querySelector('.docs-upload-form');
        const fileInput = document.getElementById('arquivo-complementar');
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

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            if (global.ElosAuth) {
                global.ElosAuth.exibirAvisoForm(
                    form,
                    'Documento complementar validado localmente. O envio à API será ativado na conexão com o backend.',
                    'info'
                );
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

