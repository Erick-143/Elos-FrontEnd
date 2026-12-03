/**
 * Elos - Cliente HTTP Base e Mapa de Endpoints (API Gateway)
 * Alinhado aos controllers e rotas reais do Elos-BackEnd.
 */
(function (global) {
    'use strict';

    const STORAGE_API_URL_KEY = 'elos_api_base_url';
    const STORAGE_TOKEN_KEY = 'elos_auth_token';
    const DEFAULT_BASE_URL = 'http://localhost:8080';

    class ElosApiError extends Error {
        constructor(message, status, payload) {
            super(message);
            this.name = 'ElosApiError';
            this.status = status || 0;
            this.payload = payload || null;
        }
    }

    function getBaseUrl() {
        const customUrl = global.ELOS_API_URL || localStorage.getItem(STORAGE_API_URL_KEY);
        return (customUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    }

    function setBaseUrl(url) {
        if (url && typeof url === 'string') {
            localStorage.setItem(STORAGE_API_URL_KEY, url.trim().replace(/\/+$/, ''));
        }
    }

    function getToken() {
        return localStorage.getItem(STORAGE_TOKEN_KEY);
    }

    async function request(path, options = {}) {
        const url = path.startsWith('http')
            ? path
            : `${getBaseUrl()}${path.startsWith('/') ? '' : '/'}${path}`;

        const headers = Object.assign({ Accept: 'application/json' }, options.headers || {});
        const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

        if (options.body && !isFormData && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        const token = getToken();
        if (token && !headers.Authorization) {
            headers.Authorization = `Bearer ${token}`;
        }

        const fetchOptions = {
            method: options.method || 'GET',
            headers
        };

        if (options.body !== undefined) {
            fetchOptions.body = isFormData || typeof options.body === 'string'
                ? options.body
                : JSON.stringify(options.body);
        }

        let response;
        try {
            response = await fetch(url, fetchOptions);
        } catch (networkErr) {
            throw new ElosApiError(
                'Servidor da API indisponível no momento. Verifique se o API Gateway está ativo.',
                0,
                networkErr
            );
        }

        if (response.status === 204) {
            return null;
        }

        const contentType = response.headers.get('content-type') || '';
        const payload = contentType.includes('application/json')
            ? await response.json().catch(() => null)
            : await response.text().catch(() => null);

        if (!response.ok) {
            if (response.status === 401 && token && !options.ignorarAuthRedirect) {
                global.dispatchEvent(new CustomEvent('elos:unauthorized', { detail: { status: response.status, payload } }));
            }

            const msg = (payload && (payload.mensagem || payload.message || payload.erro))
                || `Erro na requisição (${response.status}).`;
            throw new ElosApiError(msg, response.status, payload);
        }

        return payload;
    }

    const endpoints = {
        auth: {
            login: '/auth/sign-in',
            cadastro: '/auth/sign-up',
            recuperarSenha: '/auth/forgot-password',
            redefinirSenha: '/auth/reset-password'
        },
        prestadores: {
            candidatura: '/prestadores/candidatura',
            documentos: '/prestadores/candidatura/documentos',
            vitrine: '/vitrine'
        },
        catalogo: {
            categorias: '/categorias',
            tiposCategoria: (id) => `/categorias/${encodeURIComponent(id)}/tipos`,
            servicos: '/servicos',
            servicoPorId: (id) => `/servicos/${encodeURIComponent(id)}`,
            meuPortfolio: '/portfolio/meu',
            minhasFotosPortfolio: '/portfolio/meu/fotos',
            removerFotoPortfolio: (idFoto) => `/portfolio/meu/fotos/${encodeURIComponent(idFoto)}`,
            portfolioPrestador: (idPrestador) => `/portfolio/prestador/${encodeURIComponent(idPrestador)}`,
            arquivoFotoPortfolio: (idFoto) => `/portfolio/fotos/${encodeURIComponent(idFoto)}/arquivo`
        },
        negociacao: {
            propostas: '/propostas',
            contratacoes: '/contratacoes',
            contratacaoPorId: (id) => `/contratacoes/${encodeURIComponent(id)}`,
            aceitar: (id) => `/contratacoes/${encodeURIComponent(id)}/aceitar`,
            recusar: (id) => `/contratacoes/${encodeURIComponent(id)}/recusar`,
            concluir: (id) => `/contratacoes/${encodeURIComponent(id)}/concluir`,
            cancelar: (id) => `/contratacoes/${encodeURIComponent(id)}/cancelar`
        },
        comunicacao: {
            mensagens: (idContratacao) => `/chats/${encodeURIComponent(idContratacao)}/mensagens`,
            anexos: (idContratacao) => `/chats/${encodeURIComponent(idContratacao)}/anexos`,
            arquivoAnexo: (idAnexo) => `/chats/anexos/${encodeURIComponent(idAnexo)}/arquivo`
        },
        financeiro: {
            etapaInicial: (idContratacao) => `/pagamentos/${encodeURIComponent(idContratacao)}/etapa-inicial`,
            etapaFinal: (idContratacao) => `/pagamentos/${encodeURIComponent(idContratacao)}/etapa-final`,
            consultarContratacao: (idContratacao) => `/pagamentos/contratacao/${encodeURIComponent(idContratacao)}`,
            saldo: '/pagamentos/saldo'
        },
        reputacao: {
            avaliacoes: '/avaliacoes',
            avaliacoesContratacao: (idContratacao) => `/avaliacoes/contratacao/${encodeURIComponent(idContratacao)}`,
            porUsuario: (idUsuario) => `/reputacao/${encodeURIComponent(idUsuario)}`,
            avaliacoesUsuario: (idUsuario) => `/reputacao/${encodeURIComponent(idUsuario)}/avaliacoes`
        },
        suporte: {
            tickets: '/tickets',
            ticketPorId: (idTicket) => `/tickets/${encodeURIComponent(idTicket)}`,
            mensagens: (idTicket) => `/tickets/${encodeURIComponent(idTicket)}/mensagens`
        },
        admin: {
            dashboardResumo: '/dashboard/resumo',
            dashboardFaturamento: '/dashboard/faturamento',
            candidaturas: '/admin/prestadores',
            aprovarPrestador: (id) => `/admin/prestadores/${encodeURIComponent(id)}/aprovar`,
            rejeitarPrestador: (id) => `/admin/prestadores/${encodeURIComponent(id)}/rejeitar`,
            documentosPrestador: (idPrestador) => `/admin/prestadores/${encodeURIComponent(idPrestador)}/documentos`,
            arquivoDocumento: (idDoc) => `/admin/documentos/${encodeURIComponent(idDoc)}/arquivo`,
            analisarDocumento: (idDoc) => `/admin/documentos/${encodeURIComponent(idDoc)}/status`,
            categorias: '/admin/categorias',
            statusCategoria: (id) => `/admin/categorias/${encodeURIComponent(id)}/status`,
            tiposCategoria: (id) => `/admin/categorias/${encodeURIComponent(id)}/tipos`,
            tickets: '/admin/tickets',
            ticketPorId: (id) => `/admin/tickets/${encodeURIComponent(id)}`,
            responderTicket: (id) => `/admin/tickets/${encodeURIComponent(id)}/mensagens`,
            encerrarTicket: (id) => `/admin/tickets/${encodeURIComponent(id)}/encerrar`,
            chatHistorico: (idContratacao) => `/admin/chats/${encodeURIComponent(idContratacao)}/mensagens`,
            avaliacoesRecentes: '/admin/avaliacoes',
            moderacoes: '/admin/moderacoes',
            moderarConta: '/admin/moderacoes/contas',
            moderarAvaliacao: '/admin/moderacoes/avaliacoes'
        }
    };

    global.ElosApiError = ElosApiError;
    global.ElosApi = {
        getBaseUrl,
        setBaseUrl,
        request,
        endpoints,
        get: (path, options) => request(path, Object.assign({}, options, { method: 'GET' })),
        post: (path, body, options) => request(path, Object.assign({}, options, { method: 'POST', body })),
        put: (path, body, options) => request(path, Object.assign({}, options, { method: 'PUT', body })),
        patch: (path, body, options) => request(path, Object.assign({}, options, { method: 'PATCH', body })),
        delete: (path, options) => request(path, Object.assign({}, options, { method: 'DELETE' }))
    };
})(window); 