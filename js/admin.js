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

            // Associa cada KPI pelo rótulo exibido, não pela posição no DOM
            const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
            const mapa = {
                'total de contratacoes': () => resumo.totalContratacoes != null ? String(resumo.totalContratacoes) : null,
                'contratacoes finalizadas': () => resumo.contratacoesFinalizadas != null ? String(resumo.contratacoesFinalizadas) : null,
                // Escala de taxaFinalizacao (0–1 ou 0–100) depende do backend; exibida como recebida
                'taxa de finalizacao': () => Number.isFinite(Number(resumo.taxaFinalizacao)) && resumo.taxaFinalizacao != null
                    ? `${Number(resumo.taxaFinalizacao).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : null,
                'chamados abertos': () => resumo.ticketsAbertos != null ? String(resumo.ticketsAbertos) : null,
                'faturamento hoje': () => resumo.faturamentoHoje != null ? formatarMoeda(resumo.faturamentoHoje) : null,
                'faturamento total': () => resumo.faturamentoTotal != null ? formatarMoeda(resumo.faturamentoTotal) : null
            };
            kpis.forEach((valorEl) => {
                const card = valorEl.closest('.dashboard-kpi, .admin-kpi');
                const labelEl = card && card.querySelector('.dashboard-kpi-label, .admin-kpi-label');
                const resolver = labelEl && mapa[normalizar(labelEl.textContent)];
                const texto = resolver ? resolver() : null;
                if (texto !== null) valorEl.textContent = texto;
            });
        } catch (_err) {
            // Mantém indicadores ilustrativos
        }
    }

    function ehIdPositivo(valor) {
        if (valor === null || valor === undefined || valor === '') return false;
        const num = Number(valor);
        return Number.isSafeInteger(num) && num > 0;
    }

    function formatarTipoPrestador(tipo) {
        const limpo = String(tipo || '').trim().toUpperCase();
        if (limpo === 'PF' || limpo === 'PESSOA_FISICA') return { sigla: 'PF', rotulo: 'Pessoa Física (PF)', classe: 'prestadores-type-pf' };
        if (limpo === 'PJ' || limpo === 'PESSOA_JURIDICA') return { sigla: 'PJ', rotulo: 'Pessoa Jurídica (PJ)', classe: 'prestadores-type-pj' };
        return { sigla: '—', rotulo: 'Não informado', classe: 'prestadores-type-pf' };
    }

    function mascararDocumentoPrestador(cpf, cnpj) {
        const docCnpj = String(cnpj || '').replace(/\D/g, '');
        if (docCnpj.length === 14) {
            return `CNPJ ${docCnpj.slice(0, 2)}.${docCnpj.slice(2, 5)}.***/${docCnpj.slice(8, 12)}-**`;
        }
        const docCpf = String(cpf || '').replace(/\D/g, '');
        if (docCpf.length === 11) {
            return `CPF ***.${docCpf.slice(3, 6)}.${docCpf.slice(6, 9)}-**`;
        }
        return 'Não informado';
    }

    function formatarStatusCandidatura(status) {
        const limpo = String(status || '').trim().toUpperCase();
        if (limpo === 'APROVADO') return { texto: 'Aprovado', classe: 'approved', textoCabecalho: 'Candidatura aprovada' };
        if (limpo === 'REJEITADO') return { texto: 'Rejeitado', classe: 'rejected', textoCabecalho: 'Candidatura rejeitada' };
        return { texto: 'Pendente', classe: 'pending', textoCabecalho: 'Candidatura pendente' };
    }

    function formatarDataPtBr(dataBruta) {
        if (!dataBruta) return null;
        const str = String(dataBruta).trim();
        const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (isoMatch) {
            return { iso: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, texto: `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}` };
        }
        const d = new Date(str);
        if (!Number.isNaN(d.getTime())) {
            const iso = d.toISOString().slice(0, 10);
            return { iso, texto: d.toLocaleDateString('pt-BR') };
        }
        return null;
    }

    // ---------- 1. Candidaturas de prestadores (/admin/prestadores) ----------
    function configurarPrestadores() {
        const tbody = document.querySelector('.prestadores-table tbody');
        if (!tbody) return;

        const input = document.getElementById('prestadores-busca');
        const contador = document.querySelector('.prestadores-count-badge');
        const tabela = document.querySelector('.prestadores-table-wrapper') || document.querySelector('.prestadores-table');
        const vazioBusca = criarEstadoVazio(tabela);
        let linhasAtuais = [];

        function atualizarContador(visiveis, total, termo) {
            if (!contador) return;
            const sufixo = total === 1 ? 'pendente' : 'pendentes';
            contador.textContent = termo ? `${visiveis} de ${total} ${sufixo}` : `${total} ${sufixo}`;
        }

        function aplicarFiltroBusca() {
            const termo = input ? normalizar(input.value) : '';
            const total = linhasAtuais.length;
            let visiveis = 0;
            linhasAtuais.forEach((linha) => {
                const visivel = !termo || normalizar(linha.textContent).includes(termo);
                linha.style.display = visivel ? '' : 'none';
                if (visivel) visiveis += 1;
            });
            vazioBusca.style.display = total > 0 && visiveis === 0 ? '' : 'none';
            atualizarContador(visiveis, total, termo);
        }

        function renderizarEstadoTabela(mensagem, incluirTentarNovamente) {
            tbody.textContent = '';
            linhasAtuais = [];
            vazioBusca.style.display = 'none';

            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 6;
            td.style.textAlign = 'center';
            td.style.padding = '24px 16px';
            td.textContent = mensagem;

            if (incluirTentarNovamente) {
                const espaco = document.createTextNode(' ');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary prestadores-button';
                btn.textContent = 'Tentar novamente';
                btn.style.marginLeft = '12px';
                btn.addEventListener('click', () => carregarCandidaturas());
                td.appendChild(espaco);
                td.appendChild(btn);
            }

            tr.appendChild(td);
            tbody.appendChild(tr);
        }

        function criarLinhaPrestador(item) {
            const idPrestador = Number(item.idPrestador);
            const tipo = formatarTipoPrestador(item.tipoPrestador);
            const status = formatarStatusCandidatura(item.statusAprovacao);
            const docMascarado = mascararDocumentoPrestador(item.cpf, item.cnpj);

            const tr = document.createElement('tr');
            tr.dataset.id = String(idPrestador);

            const tdId = document.createElement('td');
            tdId.setAttribute('data-label', 'Identificador');
            const spanId = document.createElement('span');
            spanId.className = 'prestadores-id';
            spanId.textContent = `#${idPrestador}`;
            tdId.appendChild(spanId);

            const tdNome = document.createElement('td');
            tdNome.setAttribute('data-label', 'Nome');
            tdNome.textContent = `Prestador #${idPrestador}`;

            const tdTipo = document.createElement('td');
            tdTipo.setAttribute('data-label', 'Tipo');
            const spanTipo = document.createElement('span');
            spanTipo.className = `prestadores-type ${tipo.classe}`;
            spanTipo.textContent = tipo.sigla;
            tdTipo.appendChild(spanTipo);

            const tdDoc = document.createElement('td');
            tdDoc.setAttribute('data-label', 'CPF / CNPJ');
            const spanDoc = document.createElement('span');
            spanDoc.className = 'prestadores-doc';
            spanDoc.textContent = docMascarado;
            tdDoc.appendChild(spanDoc);

            const tdStatus = document.createElement('td');
            tdStatus.setAttribute('data-label', 'Status');
            const spanStatus = document.createElement('span');
            spanStatus.className = 'prestadores-status';
            spanStatus.textContent = status.texto;
            tdStatus.appendChild(spanStatus);

            const tdAcoes = document.createElement('td');
            tdAcoes.setAttribute('data-label', 'Ações');
            const link = document.createElement('a');
            link.href = `./documentos.html?id=${encodeURIComponent(String(idPrestador))}`;
            link.className = 'btn btn-primary prestadores-button';
            link.setAttribute('aria-label', `Analisar candidatura #${idPrestador}`);
            link.textContent = 'Analisar';
            tdAcoes.appendChild(link);

            tr.appendChild(tdId);
            tr.appendChild(tdNome);
            tr.appendChild(tdTipo);
            tr.appendChild(tdDoc);
            tr.appendChild(tdStatus);
            tr.appendChild(tdAcoes);
            return tr;
        }

        async function carregarCandidaturas() {
            if (!global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;
            if (contador) contador.textContent = 'Carregando...';
            renderizarEstadoTabela('Carregando candidaturas pendentes...', false);

            try {
                const dados = await global.ElosApi.get(global.ElosApi.endpoints.admin.candidaturas);
                const lista = Array.isArray(dados)
                    ? dados.filter((item) => item && ehIdPositivo(item.idPrestador))
                    : [];

                if (!lista.length) {
                    if (contador) contador.textContent = '0 pendentes';
                    renderizarEstadoTabela('Nenhuma candidatura pendente no momento.', false);
                    return;
                }

                tbody.textContent = '';
                linhasAtuais = lista.map((item) => {
                    const tr = criarLinhaPrestador(item);
                    tbody.appendChild(tr);
                    return tr;
                });
                aplicarFiltroBusca();
            } catch (err) {
                if (contador) contador.textContent = 'Erro ao carregar';
                renderizarEstadoTabela(
                    (err && err.message) || 'Não foi possível carregar as candidaturas.',
                    true
                );
            }
        }

        if (input) {
            prevenirBusca(input, aplicarFiltroBusca);
        }

        carregarCandidaturas();
    }

    // Obtém o arquivo com Authorization (JWT no header, nunca na URL) e o exibe via Blob URL temporária
    async function visualizarDocumentoAutenticado(idDoc, item) {
        // Abre a aba de forma síncrona (gesto do usuário) para evitar bloqueio de pop-up
        const aba = global.open('about:blank', '_blank');
        if (!aba) {
            aviso(item, 'Pop-up bloqueado. Permita pop-ups para este site e tente novamente.', 'erro');
            return;
        }
        try { aba.opener = null; } catch (_e) { /* ignora */ }

        try {
            const token = global.ElosAuth && typeof global.ElosAuth.getToken === 'function'
                ? global.ElosAuth.getToken()
                : localStorage.getItem('elos_auth_token');
            // Valida a origem autorizada antes de anexar o JWT
            const url = global.ElosApi.resolverUrlAutorizada(global.ElosApi.endpoints.admin.arquivoDocumento(idDoc));

            let resp;
            try {
                resp = await fetch(url, {
                    method: 'GET',
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                    redirect: 'error',
                    credentials: 'omit'
                });
            } catch (_netErr) {
                throw new Error('Servidor da API indisponível no momento.');
            }

            if (!resp.ok) {
                const msgs = {
                    401: 'Sessão expirada ou não autenticada.',
                    403: 'Sem permissão para visualizar este documento.',
                    404: 'Documento não encontrado.'
                };
                throw new Error(msgs[resp.status] || `Não foi possível obter o documento (${resp.status}).`);
            }

            const blob = await resp.blob();
            if (!blob || blob.size === 0) throw new Error('O documento retornado está vazio.');

            const blobUrl = global.URL.createObjectURL(blob);
            aba.location.href = blobUrl;
            // Libera a URL temporária após a aba carregar o conteúdo
            global.setTimeout(() => global.URL.revokeObjectURL(blobUrl), 60000);
        } catch (err) {
            try { aba.close(); } catch (_e) { /* ignora */ }
            aviso(item, (err && err.message) || 'Erro ao visualizar o documento.', 'erro');
        }
    }

    // ---------- 2. Análise de documentos (/admin/documentos/{id}/status e /admin/prestadores/{id}/aprovar|rejeitar) ----------
    function configurarDocumentos() {
        const lista = document.querySelector('.documentos-list');
        if (!lista) return;

        const idUrl = parametroUrl('id');
        const idPrestador = ehIdPositivo(idUrl) ? Number(idUrl) : null;

        const avatarEl = document.querySelector('.documentos-provider-avatar');
        const tituloEl = document.getElementById('prestador-title');
        const statusCabecalhoEl = document.querySelector('.documentos-provider-top .documentos-status');
        const metaEl = document.querySelector('.documentos-provider-meta strong');
        const dadosDd = document.querySelectorAll('.documentos-provider-data dd');
        const botaoAprovar = document.querySelector('.documentos-decision-button');
        const botaoRejeitar = document.querySelector('.documentos-decision-reject');
        const alerta = document.querySelector('.documentos-decision-alert');
        const decisao = document.querySelector('.documentos-decision');

        const ESTADOS = {
            approved: 'Aprovado',
            pending: 'Pendente',
            rejected: 'Rejeitado'
        };

        const ROTULOS_DOCUMENTO = {
            IDENTIDADE: 'Documento de identidade',
            COMPROVANTE_RESIDENCIA: 'Comprovante de residência',
            CNPJ: 'Cartão CNPJ',
            CERTIFICACAO: 'Certificação profissional'
        };

        let decisaoFinalRegistrada = false;

        function mapearStatusDocumento(statusApi) {
            const limpo = String(statusApi || '').trim().toUpperCase();
            if (limpo === 'APROVADO') return 'approved';
            if (limpo === 'REJEITADO') return 'rejected';
            return 'pending';
        }

        function atualizarCabecalhoPrestador(candidatura) {
            if (avatarEl) avatarEl.textContent = `P${idPrestador}`;
            if (tituloEl) tituloEl.textContent = `Prestador #${idPrestador}`;
            if (metaEl) metaEl.textContent = `#${idPrestador}`;

            if (candidatura) {
                const statusInfo = formatarStatusCandidatura(candidatura.statusAprovacao);
                const tipoInfo = formatarTipoPrestador(candidatura.tipoPrestador);
                if (statusCabecalhoEl) {
                    statusCabecalhoEl.className = `documentos-status documentos-status-${statusInfo.classe}`;
                    statusCabecalhoEl.textContent = statusInfo.textoCabecalho;
                }
                if (dadosDd[0]) dadosDd[0].textContent = tipoInfo.rotulo;
                if (dadosDd[1]) dadosDd[1].textContent = mascararDocumentoPrestador(candidatura.cpf, candidatura.cnpj);
            } else {
                if (statusCabecalhoEl) {
                    statusCabecalhoEl.className = 'documentos-status documentos-status-pending';
                    statusCabecalhoEl.textContent = 'Candidatura em análise';
                }
                if (dadosDd[0]) dadosDd[0].textContent = 'Não disponível';
                if (dadosDd[1]) dadosDd[1].textContent = 'Não disponível';
            }
        }

        function criarIconeDocumento() {
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('width', '22');
            svg.setAttribute('height', '22');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '2');
            svg.setAttribute('stroke-linecap', 'round');
            svg.setAttribute('stroke-linejoin', 'round');

            const path = document.createElementNS(ns, 'path');
            path.setAttribute('d', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z');
            const poly = document.createElementNS(ns, 'polyline');
            poly.setAttribute('points', '14 2 14 8 20 8');
            svg.appendChild(path);
            svg.appendChild(poly);
            return svg;
        }

        function criarItemDocumento(doc) {
            const idDoc = Number(doc.id);
            const tipoCodigo = String(doc.tipoDocumento || 'DOCUMENTO').trim().toUpperCase();
            const titulo = ROTULOS_DOCUMENTO[tipoCodigo] || tipoCodigo;
            const estado = mapearStatusDocumento(doc.statusAnalise);
            const dataFmt = formatarDataPtBr(doc.dataEnvio);

            const li = document.createElement('li');
            li.className = `documentos-item documentos-item-${estado}`;
            li.dataset.id = String(idDoc);

            const iconSpan = document.createElement('span');
            iconSpan.className = 'documentos-item-icon';
            iconSpan.setAttribute('aria-hidden', 'true');
            iconSpan.appendChild(criarIconeDocumento());

            const infoDiv = document.createElement('div');
            infoDiv.className = 'documentos-item-info';

            const h3 = document.createElement('h3');
            h3.className = 'documentos-item-title';
            h3.textContent = titulo;

            const metaP = document.createElement('p');
            metaP.className = 'documentos-item-meta';
            const codeEl = document.createElement('code');
            codeEl.className = 'documentos-item-type';
            codeEl.textContent = tipoCodigo;
            metaP.appendChild(codeEl);

            if (dataFmt) {
                const spanData = document.createElement('span');
                spanData.appendChild(document.createTextNode('Enviado em '));
                const timeEl = document.createElement('time');
                timeEl.setAttribute('datetime', dataFmt.iso);
                timeEl.textContent = dataFmt.texto;
                spanData.appendChild(timeEl);
                metaP.appendChild(spanData);
            }

            infoDiv.appendChild(h3);
            infoDiv.appendChild(metaP);

            const statusSpan = document.createElement('span');
            statusSpan.className = `documentos-status documentos-status-${estado}`;
            statusSpan.textContent = ESTADOS[estado];

            const acoesDiv = document.createElement('div');
            acoesDiv.className = 'documentos-item-actions';

            const linkView = document.createElement('a');
            linkView.href = '#';
            linkView.className = 'documentos-action documentos-action-view';
            linkView.setAttribute('aria-label', `Visualizar documento ${tipoCodigo}`);
            linkView.textContent = 'Visualizar';

            const btnAprovar = document.createElement('button');
            btnAprovar.type = 'button';
            btnAprovar.className = 'documentos-action documentos-action-approve';
            btnAprovar.setAttribute('aria-label', `Aprovar documento ${tipoCodigo}`);
            btnAprovar.textContent = 'Aprovar';
            btnAprovar.disabled = estado === 'approved';

            const btnRejeitar = document.createElement('button');
            btnRejeitar.type = 'button';
            btnRejeitar.className = 'documentos-action documentos-action-reject';
            btnRejeitar.setAttribute('aria-label', `Rejeitar documento ${tipoCodigo}`);
            btnRejeitar.textContent = 'Rejeitar';
            btnRejeitar.disabled = estado === 'rejected';

            acoesDiv.appendChild(linkView);
            acoesDiv.appendChild(btnAprovar);
            acoesDiv.appendChild(btnRejeitar);

            li.appendChild(iconSpan);
            li.appendChild(infoDiv);
            li.appendChild(statusSpan);
            li.appendChild(acoesDiv);
            return li;
        }

        function renderizarEstadoLista(mensagem, incluirTentarNovamente) {
            lista.textContent = '';
            const li = document.createElement('li');
            li.className = 'documentos-item';
            li.style.justifyContent = 'center';
            li.textContent = mensagem;

            if (incluirTentarNovamente) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary prestadores-button';
                btn.textContent = 'Tentar novamente';
                btn.style.marginLeft = '12px';
                btn.addEventListener('click', () => carregarDocumentos());
                li.appendChild(btn);
            }

            lista.appendChild(li);
        }

        function recalcularDecisao() {
            const itensReais = lista.querySelectorAll('.documentos-item[data-id]');
            const aprovados = lista.querySelectorAll('.documentos-item-approved[data-id]').length;
            const pendentes = lista.querySelectorAll('.documentos-item-pending[data-id]').length;
            const podeAprovar = !decisaoFinalRegistrada && aprovados >= 1 && pendentes === 0;

            if (botaoAprovar) botaoAprovar.disabled = !podeAprovar;
            if (botaoRejeitar) botaoRejeitar.disabled = decisaoFinalRegistrada || !idPrestador;

            if (alerta) {
                if (decisaoFinalRegistrada) {
                    alerta.style.display = 'none';
                } else if (!itensReais.length) {
                    alerta.textContent = 'Nenhum documento enviado: a aprovação do prestador ainda não está disponível.';
                    alerta.style.display = '';
                } else if (pendentes > 0) {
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

        async function carregarCabecalho() {
            atualizarCabecalhoPrestador(null);
            try {
                const candidaturas = await global.ElosApi.get(global.ElosApi.endpoints.admin.candidaturas);
                if (Array.isArray(candidaturas)) {
                    const encontrada = candidaturas.find((c) => c && Number(c.idPrestador) === idPrestador);
                    if (encontrada) atualizarCabecalhoPrestador(encontrada);
                }
            } catch (_err) {
                // Mantém identificação básica "Prestador #ID"
            }
        }

        async function carregarDocumentos() {
            if (!global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;
            if (botaoAprovar) botaoAprovar.disabled = true;
            if (botaoRejeitar) botaoRejeitar.disabled = true;
            renderizarEstadoLista('Carregando documentos da candidatura...', false);

            try {
                const docs = await global.ElosApi.get(
                    global.ElosApi.endpoints.admin.documentosPrestador(idPrestador)
                );
                const validos = Array.isArray(docs) ? docs.filter((d) => d && ehIdPositivo(d.id)) : [];

                if (!validos.length) {
                    renderizarEstadoLista('Nenhum documento enviado para esta candidatura.', false);
                    recalcularDecisao();
                    return;
                }

                lista.textContent = '';
                validos.forEach((doc) => lista.appendChild(criarItemDocumento(doc)));
                recalcularDecisao();
            } catch (err) {
                renderizarEstadoLista(
                    (err && err.message) || 'Não foi possível carregar os documentos da candidatura.',
                    true
                );
                if (alerta) {
                    alerta.textContent = 'Não foi possível verificar os documentos no momento.';
                    alerta.style.display = '';
                }
            }
        }

        if (!idPrestador) {
            if (tituloEl) tituloEl.textContent = 'Candidatura não informada';
            if (statusCabecalhoEl) {
                statusCabecalhoEl.className = 'documentos-status documentos-status-rejected';
                statusCabecalhoEl.textContent = 'Inválida';
            }
            if (metaEl) metaEl.textContent = '—';
            if (botaoAprovar) botaoAprovar.disabled = true;
            if (botaoRejeitar) botaoRejeitar.disabled = true;
            if (alerta) {
                alerta.textContent = 'Selecione uma candidatura válida na listagem de prestadores.';
                alerta.style.display = '';
            }
            renderizarEstadoLista('Identificador de prestador inválido ou ausente na URL.', false);
            return;
        }

        lista.addEventListener('click', async (event) => {
            const botao = event.target.closest('.documentos-action');
            if (!botao) return;
            const item = botao.closest('.documentos-item');
            const idDoc = item && ehIdPositivo(item.dataset.id) ? Number(item.dataset.id) : null;
            if (!idDoc) return;

            if (botao.classList.contains('documentos-action-view')) {
                event.preventDefault();
                if (global.ElosApi) {
                    visualizarDocumentoAutenticado(idDoc, item);
                }
                return;
            }

            let statusApi = null;
            if (botao.classList.contains('documentos-action-approve')) {
                statusApi = 'APROVADO';
            } else if (botao.classList.contains('documentos-action-reject')) {
                statusApi = 'REJEITADO';
            } else {
                return;
            }

            if (global.ElosApi) {
                botao.disabled = true;
                try {
                    await global.ElosApi.patch(
                        `${global.ElosApi.endpoints.admin.analisarDocumento(idDoc)}?status=${statusApi}`
                    );
                    await carregarDocumentos();
                } catch (err) {
                    botao.disabled = false;
                    aviso(item, (err && err.message) || 'Erro ao registrar análise do documento.', 'erro');
                }
            }
        });

        if (botaoAprovar) {
            botaoAprovar.addEventListener('click', async () => {
                if (!global.confirm('Confirmar a aprovação deste prestador?')) return;
                botaoAprovar.disabled = true;
                if (botaoRejeitar) botaoRejeitar.disabled = true;
                try {
                    await global.ElosApi.patch(global.ElosApi.endpoints.admin.aprovarPrestador(idPrestador));
                    decisaoFinalRegistrada = true;
                    if (statusCabecalhoEl) {
                        statusCabecalhoEl.className = 'documentos-status documentos-status-approved';
                        statusCabecalhoEl.textContent = 'Candidatura aprovada';
                    }
                    aviso(decisao, 'Prestador aprovado com sucesso!', 'sucesso');
                    await carregarDocumentos();
                } catch (err) {
                    aviso(decisao, (err && err.message) || 'Erro ao aprovar prestador.', 'erro');
                    recalcularDecisao();
                }
            });
        }

        if (botaoRejeitar) {
            botaoRejeitar.addEventListener('click', async () => {
                if (!global.confirm('Confirmar a rejeição deste prestador?')) return;
                botaoRejeitar.disabled = true;
                if (botaoAprovar) botaoAprovar.disabled = true;
                try {
                    await global.ElosApi.patch(global.ElosApi.endpoints.admin.rejeitarPrestador(idPrestador));
                    decisaoFinalRegistrada = true;
                    if (statusCabecalhoEl) {
                        statusCabecalhoEl.className = 'documentos-status documentos-status-rejected';
                        statusCabecalhoEl.textContent = 'Candidatura rejeitada';
                    }
                    aviso(decisao, 'Candidatura do prestador rejeitada.', 'sucesso');
                    await carregarDocumentos();
                } catch (err) {
                    aviso(decisao, (err && err.message) || 'Erro ao rejeitar prestador.', 'erro');
                    recalcularDecisao();
                }
            });
        }

        carregarCabecalho();
        carregarDocumentos();
    }

    // ---------- 3. Categorias (/admin/categorias e /categorias/{id}/tipos) ----------
    function configurarCategorias() {
        const listaCategorias = document.querySelector('.categorias-list');
        if (!listaCategorias) return;

        const input = document.getElementById('categorias-busca');
        const formCriar = document.querySelector('.categorias-create-form');
        const vazioBusca = criarEstadoVazio(listaCategorias);
        let cardsAtuais = [];

        function ehStatusAtivo(valor) {
            if (valor === true) return true;
            if (valor === false || valor == null) return false;
            const limpo = String(valor).trim().toUpperCase();
            return limpo === 'ATIVO' || limpo === 'ATIVA' || limpo === 'TRUE' || limpo === 'S' || limpo === '1';
        }

        function atualizarIndicadores(total, ativas, inativas) {
            const valores = document.querySelectorAll('.categorias-kpi-value');
            if (valores.length >= 3) {
                valores[0].textContent = String(total);
                valores[1].textContent = String(ativas);
                valores[2].textContent = String(inativas);
            }
        }

        function aplicarFiltroBusca() {
            const termo = input ? normalizar(input.value) : '';
            let visiveis = 0;
            cardsAtuais.forEach((card) => {
                const nomeEl = card.querySelector('.categoria-name');
                const nome = nomeEl ? nomeEl.textContent : '';
                const servicos = Array.from(card.querySelectorAll('.servico-name'))
                    .map((s) => s.textContent)
                    .join(' ');
                const visivel = !termo || normalizar(nome + ' ' + servicos).includes(termo);
                card.style.display = visivel ? '' : 'none';
                if (visivel) visiveis += 1;
            });
            vazioBusca.style.display = cardsAtuais.length > 0 && visiveis === 0 ? '' : 'none';
        }

        function criarIconeChevron() {
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('width', '18');
            svg.setAttribute('height', '18');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '2');
            svg.setAttribute('stroke-linecap', 'round');
            svg.setAttribute('stroke-linejoin', 'round');
            const poly = document.createElementNS(ns, 'polyline');
            poly.setAttribute('points', '6 9 12 15 18 9');
            svg.appendChild(poly);
            return svg;
        }

        function renderizarEstadoCategorias(mensagem, incluirTentarNovamente) {
            listaCategorias.textContent = '';
            cardsAtuais = [];
            vazioBusca.style.display = 'none';

            const box = document.createElement('div');
            box.className = 'admin-card';
            box.style.textAlign = 'center';
            box.style.padding = '24px 16px';
            box.textContent = mensagem;

            if (incluirTentarNovamente) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary categoria-small-btn';
                btn.textContent = 'Tentar novamente';
                btn.style.marginLeft = '12px';
                btn.addEventListener('click', () => carregarCategorias());
                box.appendChild(btn);
            }

            listaCategorias.appendChild(box);
        }

        function criarCardCategoria(cat, tipos, manterAberto) {
            const idCat = Number(cat.id);
            const nomeCat = String(cat.nome || '').trim();
            const ativa = ehStatusAtivo(cat.statusAtivo);

            const details = document.createElement('details');
            details.className = ativa ? 'categoria-card' : 'categoria-card categoria-card-inactive';
            details.dataset.id = String(idCat);
            if (manterAberto) details.open = true;

            const summary = document.createElement('summary');
            summary.className = 'categoria-summary';

            const summaryMain = document.createElement('div');
            summaryMain.className = 'categoria-summary-main';

            const chevron = document.createElement('span');
            chevron.className = 'categoria-chevron';
            chevron.setAttribute('aria-hidden', 'true');
            chevron.appendChild(criarIconeChevron());

            const infoDiv = document.createElement('div');
            const h2 = document.createElement('h2');
            h2.className = 'categoria-name';
            h2.textContent = nomeCat;

            const metaP = document.createElement('p');
            metaP.className = 'categoria-meta';
            const idSpan = document.createElement('span');
            idSpan.className = 'categoria-id';
            idSpan.textContent = `#${idCat}`;
            const countSpan = document.createElement('span');
            countSpan.textContent = tipos.length === 1
                ? '1 tipo de serviço'
                : `${tipos.length} tipos de serviços`;
            metaP.appendChild(idSpan);
            metaP.appendChild(countSpan);

            infoDiv.appendChild(h2);
            infoDiv.appendChild(metaP);
            summaryMain.appendChild(chevron);
            summaryMain.appendChild(infoDiv);

            const statusBadge = document.createElement('span');
            statusBadge.className = `categoria-status ${ativa ? 'categoria-status-active' : 'categoria-status-inactive'}`;
            statusBadge.textContent = ativa ? 'Ativa' : 'Inativa';

            summary.appendChild(summaryMain);
            summary.appendChild(statusBadge);

            const body = document.createElement('div');
            body.className = 'categoria-body';

            const bar = document.createElement('div');
            bar.className = 'categoria-bar';

            const inlineToggle = document.createElement('details');
            inlineToggle.className = 'categoria-inline-toggle';
            const renameSummary = document.createElement('summary');
            renameSummary.className = 'categoria-action categoria-action-rename';
            renameSummary.textContent = 'Renomear categoria';

            const renameForm = document.createElement('form');
            renameForm.className = 'categoria-inline-form';
            renameForm.action = '#';
            renameForm.method = 'post';

            const renameId = `renomear-cat-${idCat}`;
            const renameLabel = document.createElement('label');
            renameLabel.setAttribute('for', renameId);
            renameLabel.className = 'sr-only';
            renameLabel.textContent = `Novo nome para ${nomeCat}`;

            const renameInput = document.createElement('input');
            renameInput.type = 'text';
            renameInput.id = renameId;
            renameInput.name = 'nomeCategoria';
            renameInput.className = 'categoria-input';
            renameInput.value = nomeCat;
            renameInput.maxLength = 60;
            renameInput.required = true;

            const renameBtn = document.createElement('button');
            renameBtn.type = 'submit';
            renameBtn.className = 'btn btn-primary categoria-small-btn';
            renameBtn.textContent = 'Salvar nome';

            renameForm.appendChild(renameLabel);
            renameForm.appendChild(renameInput);
            renameForm.appendChild(renameBtn);
            inlineToggle.appendChild(renameSummary);
            inlineToggle.appendChild(renameForm);

            const toggleCatBtn = document.createElement('button');
            toggleCatBtn.type = 'button';
            toggleCatBtn.className = `categoria-action ${ativa ? 'categoria-action-deactivate' : 'categoria-action-activate'}`;
            toggleCatBtn.textContent = ativa ? 'Desativar categoria' : 'Ativar categoria';

            bar.appendChild(inlineToggle);
            bar.appendChild(toggleCatBtn);

            const subTitle = document.createElement('h3');
            subTitle.className = 'categoria-sub-title';
            subTitle.textContent = 'Tipos de serviços';

            const ulTipos = document.createElement('ul');
            ulTipos.className = 'servicos-list';

            if (!tipos.length) {
                const liVazio = document.createElement('li');
                liVazio.className = 'servico-item';
                const spanVazio = document.createElement('span');
                spanVazio.className = 'servico-name';
                spanVazio.textContent = 'Nenhum tipo de serviço ativo nesta categoria.';
                liVazio.appendChild(spanVazio);
                ulTipos.appendChild(liVazio);
            } else {
                tipos.forEach((tipo) => {
                    const idTipo = Number(tipo.id);
                    const tipoAtivo = ehStatusAtivo(tipo.statusAtivo);

                    const li = document.createElement('li');
                    li.className = 'servico-item';
                    li.dataset.id = String(idTipo);

                    const spanNome = document.createElement('span');
                    spanNome.className = 'servico-name';
                    spanNome.textContent = String(tipo.nome || '').trim();

                    const rightDiv = document.createElement('div');
                    rightDiv.className = 'servico-right';

                    const tipoStatus = document.createElement('span');
                    tipoStatus.className = `categoria-status ${tipoAtivo ? 'categoria-status-active' : 'categoria-status-inactive'}`;
                    tipoStatus.textContent = tipoAtivo ? 'Ativo' : 'Inativo';

                    const tipoBtn = document.createElement('button');
                    tipoBtn.type = 'button';
                    tipoBtn.className = `categoria-action ${tipoAtivo ? 'categoria-action-deactivate' : 'categoria-action-activate'}`;
                    tipoBtn.textContent = tipoAtivo ? 'Desativar' : 'Ativar';

                    rightDiv.appendChild(tipoStatus);
                    rightDiv.appendChild(tipoBtn);
                    li.appendChild(spanNome);
                    li.appendChild(rightDiv);
                    ulTipos.appendChild(li);
                });
            }

            const addForm = document.createElement('form');
            addForm.className = 'categoria-add-service';
            addForm.action = '#';
            addForm.method = 'post';

            const addId = `novo-servico-cat-${idCat}`;
            const addLabel = document.createElement('label');
            addLabel.setAttribute('for', addId);
            addLabel.className = 'sr-only';
            addLabel.textContent = `Adicionar tipo de serviço em ${nomeCat}`;

            const addInput = document.createElement('input');
            addInput.type = 'text';
            addInput.id = addId;
            addInput.name = 'nomeTipoServico';
            addInput.className = 'categoria-input';
            addInput.placeholder = 'Novo tipo de serviço (máx. 60 caracteres)';
            addInput.maxLength = 60;
            addInput.required = true;

            const addBtn = document.createElement('button');
            addBtn.type = 'submit';
            addBtn.className = 'btn btn-outline categoria-small-btn';
            addBtn.textContent = 'Adicionar tipo';

            addForm.appendChild(addLabel);
            addForm.appendChild(addInput);
            addForm.appendChild(addBtn);

            body.appendChild(bar);
            body.appendChild(subTitle);
            body.appendChild(ulTipos);
            body.appendChild(addForm);

            details.appendChild(summary);
            details.appendChild(body);
            return details;
        }

        async function carregarCategorias(idsAbertosExtra) {
            if (!global.ElosApi || !global.ElosAuth || !global.ElosAuth.estaAutenticado()) return;

            const abertos = new Set(
                cardsAtuais
                    .filter((c) => c.open && c.dataset.id)
                    .map((c) => c.dataset.id)
            );
            if (Array.isArray(idsAbertosExtra)) {
                idsAbertosExtra.forEach((id) => abertos.add(String(id)));
            }

            atualizarIndicadores('—', '—', '—');
            renderizarEstadoCategorias('Carregando categorias...', false);

            try {
                // GET /admin/categorias lista todas (ativas e inativas); GET /categorias retorna apenas ativas
                const respCats = await global.ElosApi.get(global.ElosApi.endpoints.admin.categorias);
                const categorias = Array.isArray(respCats)
                    ? respCats.filter((c) => c && ehIdPositivo(c.id))
                    : [];

                if (!categorias.length) {
                    atualizarIndicadores(0, 0, 0);
                    renderizarEstadoCategorias('Nenhuma categoria cadastrada no momento.', false);
                    return;
                }

                const tiposPorCategoria = await Promise.all(
                    categorias.map(async (cat) => {
                        try {
                            const tipos = await global.ElosApi.get(
                                global.ElosApi.endpoints.catalogo.tiposCategoria(cat.id)
                            );
                            return Array.isArray(tipos) ? tipos.filter((t) => t && ehIdPositivo(t.id)) : [];
                        } catch (_err) {
                            return [];
                        }
                    })
                );

                listaCategorias.textContent = '';
                let ativas = 0;
                cardsAtuais = categorias.map((cat, idx) => {
                    if (ehStatusAtivo(cat.statusAtivo)) ativas += 1;
                    const manterAberto = abertos.size > 0
                        ? abertos.has(String(cat.id))
                        : idx === 0;
                    const card = criarCardCategoria(cat, tiposPorCategoria[idx], manterAberto);
                    listaCategorias.appendChild(card);
                    return card;
                });

                atualizarIndicadores(categorias.length, ativas, categorias.length - ativas);
                aplicarFiltroBusca();
            } catch (err) {
                atualizarIndicadores(0, 0, 0);
                renderizarEstadoCategorias(
                    (err && err.message) || 'Não foi possível carregar as categorias.',
                    true
                );
            }
        }

        if (input) {
            prevenirBusca(input, aplicarFiltroBusca);
        }

        listaCategorias.addEventListener('click', async (event) => {
            const botao = event.target.closest('button.categoria-action-deactivate, button.categoria-action-activate');
            if (!botao) return;

            const ativar = botao.classList.contains('categoria-action-activate');
            const linhaServico = botao.closest('.servico-right');
            const cardCategoria = botao.closest('.categoria-card');
            const idCategoria = cardCategoria && ehIdPositivo(cardCategoria.dataset.id)
                ? Number(cardCategoria.dataset.id)
                : null;
            if (!idCategoria) return;

            botao.disabled = true;
            try {
                if (linhaServico) {
                    const linhaLi = linhaServico.closest('li');
                    const idTipo = linhaLi && ehIdPositivo(linhaLi.dataset.id) ? Number(linhaLi.dataset.id) : null;
                    if (!idTipo) return;
                    const endpointTipo = global.ElosApi.endpoints.admin.statusTipoCategoria
                        ? global.ElosApi.endpoints.admin.statusTipoCategoria(idTipo)
                        : `/admin/categorias/tipos/${encodeURIComponent(idTipo)}/status`;
                    await global.ElosApi.patch(`${endpointTipo}?ativo=${ativar}`);
                } else {
                    await global.ElosApi.patch(
                        `${global.ElosApi.endpoints.admin.statusCategoria(idCategoria)}?ativo=${ativar}`
                    );
                }
                await carregarCategorias([idCategoria]);
            } catch (err) {
                botao.disabled = false;
                aviso(
                    cardCategoria,
                    (err && err.message) || (linhaServico ? 'Erro ao alterar status do tipo.' : 'Erro ao alterar status da categoria.'),
                    'erro'
                );
            }
        });

        listaCategorias.addEventListener('submit', async (event) => {
            const form = event.target.closest('.categoria-inline-form, .categoria-add-service');
            if (!form) return;
            event.preventDefault();
            if (!validarFormulario(form)) return;

            const card = form.closest('.categoria-card');
            const idCat = card && ehIdPositivo(card.dataset.id) ? Number(card.dataset.id) : null;
            if (!idCat) return;

            const inputTexto = form.querySelector('input[type="text"]');
            const nome = inputTexto ? inputTexto.value.trim() : '';
            if (!nome || nome.length > 60) {
                aviso(form, 'Informe um nome válido de até 60 caracteres.', 'erro');
                return;
            }

            alternarBotao(form, true, 'Salvando...');
            try {
                if (form.classList.contains('categoria-inline-form')) {
                    const endpointCat = global.ElosApi.endpoints.admin.categoriaPorId
                        ? global.ElosApi.endpoints.admin.categoriaPorId(idCat)
                        : `${global.ElosApi.endpoints.admin.categorias}/${encodeURIComponent(idCat)}`;
                    await global.ElosApi.put(endpointCat, { nome });
                    await carregarCategorias([idCat]);
                } else if (form.classList.contains('categoria-add-service')) {
                    await global.ElosApi.post(global.ElosApi.endpoints.admin.tiposCategoria(idCat), { nome });
                    form.reset();
                    await carregarCategorias([idCat]);
                }
            } catch (err) {
                aviso(form, (err && err.message) || 'Erro ao salvar alteração.', 'erro');
            } finally {
                alternarBotao(form, false);
            }
        });

        if (formCriar) {
            formCriar.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (!validarFormulario(formCriar)) return;

                const inputTexto = formCriar.querySelector('input[type="text"]');
                const nome = inputTexto ? inputTexto.value.trim() : '';
                if (!nome || nome.length > 60) {
                    aviso(formCriar, 'Informe um nome válido de até 60 caracteres.', 'erro');
                    return;
                }

                alternarBotao(formCriar, true, 'Salvando...');
                try {
                    const criada = await global.ElosApi.post(global.ElosApi.endpoints.admin.categorias, { nome });
                    aviso(formCriar, 'Categoria criada com sucesso!', 'sucesso');
                    formCriar.reset();
                    await carregarCategorias(criada && ehIdPositivo(criada.id) ? [criada.id] : []);
                } catch (err) {
                    aviso(formCriar, (err && err.message) || 'Erro ao cadastrar categoria.', 'erro');
                } finally {
                    alternarBotao(formCriar, false);
                }
            });
        }

        carregarCategorias();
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

        const ACOES_CONTA_VALIDAS = ['SUSPENDER', 'BANIR', 'REATIVAR'];
        const ACOES_AVALIACAO_VALIDAS = ['OCULTAR', 'RESTAURAR'];
        const LIMITE_MOTIVO = 500;

        function interpretarIdentificadorPositivo(valorBruto) {
            const texto = String(valorBruto == null ? '' : valorBruto).trim();
            if (!texto) return null;

            let digitos = null;
            const matchNumerico = /^#?(\d+)$/.exec(texto);
            if (matchNumerico) {
                digitos = matchNumerico[1];
            } else {
                const matchCodigo = /^#?[A-Za-z]+(?:-\d{4})?-(\d+)$/.exec(texto);
                if (matchCodigo) {
                    digitos = matchCodigo[1];
                }
            }

            if (!digitos) return null;
            const numero = Number(digitos);
            if (!Number.isSafeInteger(numero) || numero <= 0) return null;
            return numero;
        }

        function lerMotivoValido(form) {
            const motivoEl = form.querySelector('textarea[name="justificativa"], textarea[name="motivo"], textarea');
            const motivo = motivoEl ? motivoEl.value.trim() : '';

            if (!motivo) {
                aviso(form, 'Informe a justificativa obrigatória da moderação.', 'erro');
                if (motivoEl) motivoEl.focus();
                return null;
            }
            if (motivo.length > LIMITE_MOTIVO) {
                aviso(form, 'A justificativa deve ter no máximo 500 caracteres.', 'erro');
                if (motivoEl) motivoEl.focus();
                return null;
            }
            return motivo;
        }

        function lerIdTicketOpcional(form) {
            const ticketEl = form.querySelector('input[name="idTicket"]');
            const bruto = ticketEl ? ticketEl.value.trim() : '';

            if (!bruto) {
                return { valido: true, idTicket: null };
            }

            const idTicket = interpretarIdentificadorPositivo(bruto);
            if (!idTicket) {
                aviso(
                    form,
                    'Informe um identificador de chamado válido (ex.: 109 ou CH-2026-0109) ou deixe o campo em branco.',
                    'erro'
                );
                if (ticketEl) ticketEl.focus();
                return { valido: false, idTicket: null };
            }

            return { valido: true, idTicket };
        }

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
                const campoBusca = form.querySelector('input');
                const idConsultado = interpretarIdentificadorPositivo(campoBusca && campoBusca.value);
                if (!idConsultado) {
                    aviso(form, 'Informe um identificador positivo válido para consulta.', 'erro');
                    if (campoBusca) campoBusca.focus();
                    return;
                }
                aviso(form, 'Identificador localizado para aplicação da medida de moderação.', 'info');
            });
        });

        const formConta = document.getElementById('form-moderacao-conta');
        if (formConta && !formConta.dataset.listenerModeracaoConta) {
            formConta.dataset.listenerModeracaoConta = 'true';

            formConta.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (formConta.dataset.enviando === 'true') return;
                if (global.ElosAuth && global.ElosAuth.limparAvisoForm) {
                    global.ElosAuth.limparAvisoForm(formConta);
                }

                const radioAcao = formConta.querySelector('input[name="acaoConta"]:checked');
                const acao = radioAcao && typeof radioAcao.value === 'string'
                    ? radioAcao.value.trim().toUpperCase()
                    : '';

                if (!ACOES_CONTA_VALIDAS.includes(acao)) {
                    aviso(formConta, 'Ação de moderação de conta inválida ou não reconhecida.', 'erro');
                    return;
                }

                if (!validarFormulario(formConta)) return;

                const usuarioInput = document.getElementById('usuario-id');
                const idUsuario = interpretarIdentificadorPositivo(usuarioInput && usuarioInput.value);
                if (!idUsuario) {
                    aviso(formConta, 'Informe um identificador de usuário válido antes de confirmar.', 'erro');
                    if (usuarioInput) usuarioInput.focus();
                    return;
                }

                const motivo = lerMotivoValido(formConta);
                if (!motivo) return;

                const ticketInfo = lerIdTicketOpcional(formConta);
                if (!ticketInfo.valido) return;

                if (acao === 'BANIR' &&
                    !global.confirm('O banimento impede o acesso do usuário à plataforma. Deseja continuar?')) {
                    return;
                }

                formConta.dataset.enviando = 'true';
                alternarBotao(formConta, true, 'Registrando...');
                try {
                    // ModeracaoContaRequest(idUsuario, acao: SUSPENDER|BANIR|REATIVAR, motivo, idTicket)
                    await global.ElosApi.post(global.ElosApi.endpoints.admin.moderarConta, {
                        idUsuario,
                        acao,
                        motivo,
                        idTicket: ticketInfo.idTicket
                    });
                    aviso(formConta, 'Moderação registrada com sucesso no sistema!', 'sucesso');
                    formConta.reset();
                } catch (err) {
                    aviso(formConta, (err && err.message) || 'Erro ao registrar moderação.', 'erro');
                } finally {
                    delete formConta.dataset.enviando;
                    alternarBotao(formConta, false);
                }
            });
        }

        const formAvaliacao = document.getElementById('form-moderacao-avaliacao');
        if (formAvaliacao && !formAvaliacao.dataset.listenerModeracaoAvaliacao) {
            formAvaliacao.dataset.listenerModeracaoAvaliacao = 'true';

            formAvaliacao.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (formAvaliacao.dataset.enviando === 'true') return;
                if (global.ElosAuth && global.ElosAuth.limparAvisoForm) {
                    global.ElosAuth.limparAvisoForm(formAvaliacao);
                }

                const radioAcao = formAvaliacao.querySelector('input[name="acaoAvaliacao"]:checked');
                const acao = radioAcao && typeof radioAcao.value === 'string'
                    ? radioAcao.value.trim().toUpperCase()
                    : '';

                if (!ACOES_AVALIACAO_VALIDAS.includes(acao)) {
                    aviso(formAvaliacao, 'Ação de moderação de avaliação inválida ou não reconhecida.', 'erro');
                    return;
                }

                if (!validarFormulario(formAvaliacao)) return;

                const avaliacaoInput = document.getElementById('avaliacao-id');
                const idAvaliacao = interpretarIdentificadorPositivo(avaliacaoInput && avaliacaoInput.value);
                if (!idAvaliacao) {
                    aviso(formAvaliacao, 'Informe um identificador de avaliação válido antes de confirmar.', 'erro');
                    if (avaliacaoInput) avaliacaoInput.focus();
                    return;
                }

                const motivo = lerMotivoValido(formAvaliacao);
                if (!motivo) return;

                const ticketInfo = lerIdTicketOpcional(formAvaliacao);
                if (!ticketInfo.valido) return;

                const ocultar = acao === 'OCULTAR';

                formAvaliacao.dataset.enviando = 'true';
                alternarBotao(formAvaliacao, true, 'Registrando...');
                try {
                    // ModeracaoAvaliacaoRequest(idAvaliacao, ocultar, motivo, idTicket)
                    await global.ElosApi.post(global.ElosApi.endpoints.admin.moderarAvaliacao, {
                        idAvaliacao,
                        ocultar,
                        motivo,
                        idTicket: ticketInfo.idTicket
                    });
                    aviso(formAvaliacao, 'Moderação registrada com sucesso no sistema!', 'sucesso');
                    formAvaliacao.reset();
                } catch (err) {
                    aviso(formAvaliacao, (err && err.message) || 'Erro ao registrar moderação.', 'erro');
                } finally {
                    delete formAvaliacao.dataset.enviando;
                    alternarBotao(formAvaliacao, false);
                }
            });
        }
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


