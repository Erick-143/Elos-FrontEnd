/**
 * Elos - Cliente HTTP Base e Mapa de Endpoints (API Gateway)
 * Preparado para conexão com o Elos-BackEnd sem dependências externas.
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
                'Servidor da API indisponível no momento. Verifique a conexão com o backend.',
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
            const msg = (payload && (payload.mensagem || payload.message || payload.erro))
                || `Erro na requisição (${response.status}).`;
            throw new ElosApiError(msg, response.status, payload);
        }

        return payload;
    }

    const endpoints = {
        auth: {
            login: '/auth/login',
            cadastro: '/usuarios',
            recuperarSenha: '/auth/esqueci-senha',
            redefinirSenha: '/auth/redefinir-senha',
            perfil: '/usuarios/me'
        },
        prestadores: {
            candidatura: '/prestadores/candidatura',
            documentos: '/prestadores/candidatura/documentos',
            vitrine: '/prestadores'
        },
        catalogo: {
            categorias: '/categorias',
            servicos: '/servicos',
            meuPortfolio: '/portfolio/meu'
        },
        negociacao: {
            contratacoes: '/contratacoes',
            aceitar: (id) => `/contratacoes/${encodeURIComponent(id)}/aceitar`,
            recusar: (id) => `/contratacoes/${encodeURIComponent(id)}/recusar`,
            concluir: (id) => `/contratacoes/${encodeURIComponent(id)}/concluir`,
            cancelar: (id) => `/contratacoes/${encodeURIComponent(id)}/cancelar`
        },
        comunicacao: {
            mensagens: (idContratacao) => `/conversas/${encodeURIComponent(idContratacao)}/mensagens`
        },
        financeiro: {
            pagamentos: '/pagamentos',
            saldo: '/pagamentos/saldo'
        },
        reputacao: {
            avaliacoes: '/avaliacoes',
            porUsuario: (idUsuario) => `/reputacao/${encodeURIComponent(idUsuario)}`
        },
        suporte: {
            tickets: '/tickets',
            mensagens: (idTicket) => `/tickets/${encodeURIComponent(idTicket)}/mensagens`
        },
        admin: {
            dashboard: '/dashboard/indicadores',
            candidaturas: '/admin/prestadores/candidaturas',
            moderacao: '/admin/moderacao'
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

