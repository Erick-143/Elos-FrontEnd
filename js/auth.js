/**
 * Elos - Gerenciamento de Sessão, Autenticação, Guarda de Rotas e Formulários de Acesso
 */
(function (global) {
    'use strict';

    const STORAGE_TOKEN_KEY = 'elos_auth_token';
    const STORAGE_USER_KEY = 'elos_auth_user';

    const ROTAS_PUBLICAS_NAVEGACAO = new Set([
        'index.html',
        'pages/vitrine.html',
        'pages/perfil-prestador.html'
    ]);

    const ROTAS_AUTENTICACAO = new Set([
        'pages/login.html',
        'pages/cadastro.html',
        'pages/recuperar-senha.html',
        'pages/redefinir-senha.html'
    ]);

    const ROTAS_CLIENTE = new Set([
        'pages/solicitar-orcamento.html',
        'pages/contratacoes.html',
        'pages/detalhes-contratacao.html',
        'pages/chat.html',
        'pages/pagamento.html',
        'pages/avaliacao.html',
        'pages/perfil-cliente.html',
        'pages/suporte-usuario.html'
    ]);

    const ROTAS_CANDIDATURA = new Set([
        'pages/candidatura.html',
        'pages/documentos.html'
    ]);

    const ROTAS_PRESTADOR = new Set([
        'pages/prestador.html',
        'pages/portfolio.html',
        'pages/servicos.html',
        'pages/propostas.html',
        'pages/contratacoes-prestador.html',
        'pages/detalhes-contratacao-prestador.html',
        'pages/chat-prestador.html',
        'pages/saldo.html',
        'pages/avaliacoes-prestador.html',
        'pages/suporte-prestador.html'
    ]);

    const ROTAS_ADMIN = new Set([
        'pages/admin/dashboard.html',
        'pages/admin/prestadores.html',
        'pages/admin/documentos.html',
        'pages/admin/categorias.html',
        'pages/admin/suporte.html',
        'pages/admin/moderacao.html'
    ]);

    let redirecionamentoEmAndamento = false;

    function decodificarBase64(base64) {
        if (typeof global.atob === 'function') {
            return global.atob(base64);
        }
        if (typeof Buffer !== 'undefined') {
            return Buffer.from(base64, 'base64').toString('binary');
        }
        return '';
    }

    function decodificarJwt(token) {
        try {
            if (!token || typeof token !== 'string') return null;
            const partes = token.trim().split('.');
            if (partes.length !== 3 || !partes[0] || !partes[1] || !partes[2]) return null;

            let base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
            while (base64.length % 4 !== 0) {
                base64 += '=';
            }

            const json = decodeURIComponent(
                decodificarBase64(base64)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            const payload = JSON.parse(json);
            return payload && typeof payload === 'object' ? payload : null;
        } catch (_err) {
            return null;
        }
    }

    function tokenEstaExpirado(token) {
        if (!token || typeof token !== 'string' || !token.trim()) return true;
        // JWT malformado ou sem 'exp' numérico válido é tratado como sessão inválida
        const claims = decodificarJwt(token.trim());
        if (!claims || typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) || claims.exp <= 0) {
            return true;
        }
        return claims.exp * 1000 <= Date.now();
    }

    function normalizarRole(role) {
        if (!role || typeof role !== 'string') return '';
        const limpa = role.trim().toUpperCase();
        if (limpa === 'ADMIN' || limpa === 'ROLE_ADMIN') return 'ROLE_ADMIN';
        if (limpa === 'USER' || limpa === 'ROLE_USER') return 'ROLE_USER';
        return limpa;
    }

    function normalizarTipoConta(tipoConta) {
        if (!tipoConta || typeof tipoConta !== 'string') return '';
        const limpo = tipoConta.trim().toUpperCase();
        if (limpo === 'CLIENTE' || limpo === 'PRESTADOR') return limpo;
        return '';
    }

    function normalizarStatusAprovacao(status) {
        if (!status || typeof status !== 'string') return '';
        const limpo = status.trim().toUpperCase();
        if (limpo === 'APROVADO' || limpo === 'PENDENTE' || limpo === 'REJEITADO') return limpo;
        return '';
    }

    function ehIdPrestadorValido(id) {
        if (id === null || id === undefined || id === '') return false;
        const num = Number(id);
        return Number.isSafeInteger(num) && num > 0;
    }

    function ehErroSemCandidatura(err) {
        if (!err || err.status !== 404) return false;
        const textos = [];
        if (typeof err.message === 'string') textos.push(err.message);
        if (typeof err.payload === 'string') {
            textos.push(err.payload);
        } else if (err.payload && typeof err.payload === 'object') {
            ['mensagem', 'message', 'erro', 'error', 'detail'].forEach((campo) => {
                if (typeof err.payload[campo] === 'string') textos.push(err.payload[campo]);
            });
        }
        return textos.some((t) => t.trim().replace(/\.$/, '').toLowerCase() === 'sem candidatura');
    }

    function getToken() {
        return localStorage.getItem(STORAGE_TOKEN_KEY);
    }

    function lerUsuarioArmazenado() {
        try {
            const raw = localStorage.getItem(STORAGE_USER_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch (_err) {
            return null;
        }
    }

    function getUsuario() {
        const salvo = lerUsuarioArmazenado();
        const token = getToken();
        const claims = token && !tokenEstaExpirado(token) ? decodificarJwt(token) : null;

        if (!salvo && !claims) return null;

        const usuario = Object.assign({}, salvo || {});
        if (claims) {
            if (usuario.id === undefined && claims.userId !== undefined) {
                usuario.id = claims.userId;
            }
            if (!usuario.role && typeof claims.role === 'string') {
                usuario.role = claims.role;
            }
            const tipoClaim = normalizarTipoConta(claims.tipoConta);
            if (!usuario.tipoConta && tipoClaim) {
                usuario.tipoConta = tipoClaim;
            }
        }
        return Object.keys(usuario).length > 0 ? usuario : null;
    }

    function ehMesmoUsuario(anterior, novo, claims) {
        if (!anterior || typeof anterior !== 'object') return false;
        if (novo && novo.email && anterior.email) {
            return String(anterior.email).trim().toLowerCase() === String(novo.email).trim().toLowerCase();
        }
        if (claims && claims.userId !== undefined && anterior.id !== undefined) {
            return String(anterior.id) === String(claims.userId);
        }
        return false;
    }

    function salvarSessao(token, usuario) {
        const anterior = lerUsuarioArmazenado();
        if (token) {
            localStorage.setItem(STORAGE_TOKEN_KEY, token);
        }

        const claims = token ? decodificarJwt(token) : null;
        const baseAnterior = !token
            ? (anterior || {})
            : (ehMesmoUsuario(anterior, usuario, claims) ? anterior : {});

        const dadosClaims = {};
        if (claims) {
            if (claims.userId !== undefined) dadosClaims.id = claims.userId;
            if (typeof claims.role === 'string' && claims.role.trim()) {
                dadosClaims.role = claims.role.trim();
            }
            const tipoClaim = normalizarTipoConta(claims.tipoConta);
            if (tipoClaim) dadosClaims.tipoConta = tipoClaim;
        }

        const dadosUsuario = Object.assign({}, baseAnterior, dadosClaims, usuario || {});
        if (dadosUsuario.tipoConta !== undefined) {
            const tipoValido = normalizarTipoConta(dadosUsuario.tipoConta);
            if (tipoValido) {
                dadosUsuario.tipoConta = tipoValido;
            } else {
                delete dadosUsuario.tipoConta;
            }
        }
        if (dadosUsuario.statusAprovacao !== undefined) {
            const statusValido = normalizarStatusAprovacao(dadosUsuario.statusAprovacao);
            if (statusValido) {
                dadosUsuario.statusAprovacao = statusValido;
            } else {
                delete dadosUsuario.statusAprovacao;
            }
        }
        if (dadosUsuario.idPrestador !== undefined) {
            if (ehIdPrestadorValido(dadosUsuario.idPrestador)) {
                dadosUsuario.idPrestador = Number(dadosUsuario.idPrestador);
            } else {
                delete dadosUsuario.idPrestador;
            }
        }

        if (Object.keys(dadosUsuario).length > 0) {
            localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(dadosUsuario));
        }
    }

    function limparSessao() {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        localStorage.removeItem(STORAGE_USER_KEY);
    }

    function estaAutenticado() {
        const token = getToken();
        if (!token) return false;
        if (tokenEstaExpirado(token)) {
            limparSessao();
            return false;
        }
        return true;
    }

    function ehAdmin(usuario) {
        return Boolean(usuario) && normalizarRole(usuario.role) === 'ROLE_ADMIN';
    }

    function temRoleUsuarioCompativel(usuario) {
        if (!usuario) return false;
        if (!usuario.role) return true;
        return normalizarRole(usuario.role) === 'ROLE_USER';
    }

    function ehPrestadorAprovado(usuario) {
        return (
            Boolean(usuario) &&
            !ehAdmin(usuario) &&
            temRoleUsuarioCompativel(usuario) &&
            normalizarStatusAprovacao(usuario.statusAprovacao) === 'APROVADO' &&
            ehIdPrestadorValido(usuario.idPrestador)
        );
    }

    function ehCandidatoPrestador(usuario) {
        if (!usuario || ehAdmin(usuario) || !temRoleUsuarioCompativel(usuario)) return false;
        const status = normalizarStatusAprovacao(usuario.statusAprovacao);
        if (status === 'PENDENTE' || status === 'REJEITADO') return true;
        return normalizarTipoConta(usuario.tipoConta) === 'PRESTADOR' && !ehPrestadorAprovado(usuario);
    }

    function ehPrestador(usuario) {
        return ehPrestadorAprovado(usuario);
    }

    function ehCliente(usuario) {
        return (
            Boolean(usuario) &&
            !ehAdmin(usuario) &&
            temRoleUsuarioCompativel(usuario) &&
            normalizarTipoConta(usuario.tipoConta) === 'CLIENTE'
        );
    }

    async function consultarCandidaturaUsuario() {
        if (!global.ElosApi || !global.ElosApi.endpoints || !global.ElosApi.endpoints.prestadores) {
            throw new Error('Cliente de API indisponível para verificar a candidatura.');
        }

        try {
            const dados = await global.ElosApi.get(
                global.ElosApi.endpoints.prestadores.candidatura,
                { ignorarAuthRedirect: true }
            );
            if (!dados || typeof dados !== 'object') {
                throw new Error('Resposta inesperada ao verificar status da candidatura.');
            }

            const status = normalizarStatusAprovacao(dados.statusAprovacao);
            if (status === 'APROVADO') {
                if (!ehIdPrestadorValido(dados.idPrestador)) {
                    throw new Error('Resposta inválida da candidatura: identificador do prestador ausente.');
                }
                return {
                    perfil: 'PRESTADOR_APROVADO',
                    tipoConta: 'PRESTADOR',
                    statusAprovacao: 'APROVADO',
                    idPrestador: Number(dados.idPrestador)
                };
            }

            if (status === 'PENDENTE' || status === 'REJEITADO') {
                return {
                    perfil: 'CANDIDATURA',
                    tipoConta: 'PRESTADOR',
                    statusAprovacao: status,
                    idPrestador: ehIdPrestadorValido(dados.idPrestador) ? Number(dados.idPrestador) : null
                };
            }

            throw new Error('Status de aprovação inesperado retornado pelo servidor.');
        } catch (err) {
            if (ehErroSemCandidatura(err)) {
                return {
                    perfil: 'CLIENTE',
                    tipoConta: 'CLIENTE',
                    statusAprovacao: null,
                    idPrestador: null
                };
            }
            throw err;
        }
    }

    function aplicarPerfilCandidaturaNaSessao(resultado) {
        if (!resultado) return;
        salvarSessao(null, {
            tipoConta: resultado.tipoConta,
            statusAprovacao: resultado.statusAprovacao,
            idPrestador: resultado.idPrestador
        });
    }

    function obterPrefixoPages() {
        const path = global.location.pathname.replace(/\\/g, '/').toLowerCase();
        if (path.includes('/pages/admin/')) return '../';
        if (path.includes('/pages/')) return './';
        return './pages/';
    }

    function obterPrefixoRaiz() {
        const path = global.location.pathname.replace(/\\/g, '/').toLowerCase();
        if (path.includes('/pages/admin/')) return '../../';
        if (path.includes('/pages/')) return '../';
        return './';
    }

    function obterBaseApp() {
        const path = global.location.pathname.replace(/\\/g, '/');
        const idxPages = path.toLowerCase().lastIndexOf('/pages/');
        if (idxPages !== -1) {
            return path.slice(0, idxPages + 1);
        }
        const ultimoSlash = path.lastIndexOf('/');
        return ultimoSlash !== -1 ? path.slice(0, ultimoSlash + 1) : '/';
    }

    function extrairRotaRelativa(pathname) {
        if (typeof pathname !== 'string') return null;
        let decodificado;
        try {
            decodificado = decodeURIComponent(pathname).replace(/\\/g, '/').replace(/\/+/g, '/');
        } catch (_err) {
            return null;
        }

        const baseApp = obterBaseApp();
        if (!decodificado.toLowerCase().startsWith(baseApp.toLowerCase())) {
            return null;
        }

        let relativa = decodificado.slice(baseApp.length).replace(/^\/+/, '').toLowerCase();
        if (!relativa) return 'index.html';

        if (!relativa.endsWith('/')) {
            const ultimoSegmento = relativa.split('/').pop() || '';
            if (ultimoSegmento && !ultimoSegmento.includes('.')) {
                relativa += '.html';
            }
        }
        return relativa;
    }

    function classificarRota(rotaRelativa) {
        if (!rotaRelativa) return 'DESCONHECIDA';
        if (ROTAS_PUBLICAS_NAVEGACAO.has(rotaRelativa)) return 'PUBLICA';
        if (ROTAS_AUTENTICACAO.has(rotaRelativa)) return 'AUTENTICACAO';
        if (ROTAS_ADMIN.has(rotaRelativa)) return 'ADMIN';
        if (ROTAS_PRESTADOR.has(rotaRelativa)) return 'PRESTADOR';
        if (ROTAS_CANDIDATURA.has(rotaRelativa)) return 'CANDIDATURA';
        if (ROTAS_CLIENTE.has(rotaRelativa)) return 'CLIENTE';
        return 'DESCONHECIDA';
    }

    function rotaAutorizadaParaUsuario(rotaRelativa, usuario) {
        const categoria = classificarRota(rotaRelativa);
        if (categoria === 'PUBLICA') return true;
        if (!usuario) return false;

        switch (categoria) {
            case 'ADMIN':
                return ehAdmin(usuario);
            case 'PRESTADOR':
                return ehPrestador(usuario);
            case 'CLIENTE':
                return ehCliente(usuario);
            case 'CANDIDATURA':
                return ehCliente(usuario) || ehCandidatoPrestador(usuario) || ehPrestadorAprovado(usuario);
            default:
                return false;
        }
    }

    function obterDestinoPosLogin(usuario) {
        const prefixo = obterPrefixoPages();
        if (ehAdmin(usuario)) {
            return `${prefixo}admin/dashboard.html`;
        }
        if (ehPrestadorAprovado(usuario)) {
            return `${prefixo}prestador.html`;
        }
        if (ehCandidatoPrestador(usuario)) {
            return `${prefixo}candidatura.html`;
        }
        if (ehCliente(usuario)) {
            return `${prefixo}contratacoes.html`;
        }
        return `${obterPrefixoRaiz()}index.html`;
    }

    function validarDestinoRedirect(redirectBruto, usuario, exigirAutorizacao = true) {
        if (!redirectBruto || typeof redirectBruto !== 'string') return null;
        const limpo = redirectBruto.trim();
        if (!limpo || limpo.length > 2048) return null;

        // Bloqueia controles, barras invertidas, URLs protocol-relative e esquemas explícitos
        if (/[\u0000-\u001F\u007F\\]/.test(limpo)) return null;
        if (limpo.startsWith('//')) return null;
        if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(limpo)) return null;

        const baseApp = obterBaseApp();
        let candidato = limpo;
        let baseResolucao = global.location.href;

        if (candidato.startsWith('/')) {
            if (
                baseApp !== '/' &&
                !candidato.toLowerCase().startsWith(baseApp.toLowerCase()) &&
                /^\/(pages\/|index\.html([?#]|$))/i.test(candidato)
            ) {
                candidato = baseApp.replace(/\/$/, '') + candidato;
            }
            baseResolucao = global.location.origin && global.location.origin !== 'null'
                ? global.location.origin
                : global.location.href;
        } else if (/^(pages\/|index\.html([?#]|$))/i.test(candidato)) {
            const origemValida = global.location.origin && global.location.origin !== 'null';
            baseResolucao = origemValida
                ? `${global.location.origin}${baseApp}`
                : new URL(obterPrefixoRaiz(), global.location.href).href;
        }

        let urlResolvida;
        try {
            urlResolvida = new URL(candidato, baseResolucao);
        } catch (_err) {
            return null;
        }

        if (global.location.protocol === 'http:' || global.location.protocol === 'https:') {
            if (
                urlResolvida.origin !== global.location.origin ||
                urlResolvida.protocol !== global.location.protocol
            ) {
                return null;
            }
        } else if (urlResolvida.protocol !== global.location.protocol) {
            return null;
        }

        const rotaRelativa = extrairRotaRelativa(urlResolvida.pathname);
        const categoria = classificarRota(rotaRelativa);
        if (!rotaRelativa || categoria === 'AUTENTICACAO' || categoria === 'DESCONHECIDA') {
            return null;
        }

        if (exigirAutorizacao && !rotaAutorizadaParaUsuario(rotaRelativa, usuario)) {
            return null;
        }

        return `${urlResolvida.pathname}${urlResolvida.search}`;
    }

    function obterDestinoPosAutenticacao(usuario) {
        const params = new URLSearchParams(global.location.search || '');
        const redirectSeguro = validarDestinoRedirect(params.get('redirect'), usuario, true);
        if (redirectSeguro) {
            return redirectSeguro;
        }
        return obterDestinoPosLogin(usuario);
    }

    function navegarSemLoop(destino) {
        if (!destino || redirecionamentoEmAndamento) return;
        try {
            const urlDestino = new URL(destino, global.location.href);
            const atual = `${global.location.pathname}${global.location.search}`;
            const alvo = `${urlDestino.pathname}${urlDestino.search}`;
            if (atual === alvo) return;
        } catch (_err) {
            if (destino === `${global.location.pathname}${global.location.search}`) return;
        }
        redirecionamentoEmAndamento = true;
        global.location.href = destino;
    }

    function construirUrlLogin(opcoes = {}) {
        const rotaAtual = extrairRotaRelativa(global.location.pathname);
        const categoriaAtual = classificarRota(rotaAtual);
        const params = new URLSearchParams();

        if (categoriaAtual !== 'AUTENTICACAO' && categoriaAtual !== 'DESCONHECIDA') {
            const caminhoComQuery = `${global.location.pathname}${global.location.search || ''}`;
            const redirectValido = validarDestinoRedirect(caminhoComQuery, null, false);
            if (redirectValido) {
                params.set('redirect', redirectValido);
            }
        } else if (categoriaAtual === 'AUTENTICACAO') {
            const paramsAtuais = new URLSearchParams(global.location.search || '');
            const redirectExistente = validarDestinoRedirect(paramsAtuais.get('redirect'), null, false);
            if (redirectExistente) {
                params.set('redirect', redirectExistente);
            }
        }

        if (opcoes.sessaoExpirada) {
            params.set('sessao', 'expirada');
        }

        const sufixo = params.toString();
        return `${obterPrefixoPages()}login.html${sufixo ? `?${sufixo}` : ''}`;
    }

    function redirecionarParaLogin(opcoes = {}) {
        const rotaAtual = extrairRotaRelativa(global.location.pathname);
        if (rotaAtual === 'pages/login.html') return;
        navegarSemLoop(construirUrlLogin(opcoes));
    }

    async function revalidarHabilitacaoPrestador() {
        try {
            const resultado = await consultarCandidaturaUsuario();
            aplicarPerfilCandidaturaNaSessao(resultado);
            if (resultado.perfil !== 'PRESTADOR_APROVADO') {
                navegarSemLoop(obterDestinoPosLogin(getUsuario()));
                return false;
            }
            return true;
        } catch (err) {
            if (err && err.status === 401) {
                limparSessao();
                redirecionarParaLogin({ sessaoExpirada: true });
                return false;
            }
            // Não interpreta 403/500/rede/resposta inesperada como cliente; revoga acesso à rota
            salvarSessao(null, { statusAprovacao: null, idPrestador: null });
            navegarSemLoop(`${obterPrefixoRaiz()}index.html`);
            return false;
        }
    }

    function verificarProtecaoDeRota() {
        const tinhaToken = Boolean(getToken());
        const autenticado = estaAutenticado();
        const sessaoExpiradaLocal = tinhaToken && !autenticado;

        const rotaAtual = extrairRotaRelativa(global.location.pathname);
        const categoria = classificarRota(rotaAtual);

        if (categoria === 'PUBLICA' || categoria === 'AUTENTICACAO') {
            return;
        }

        if (!autenticado) {
            redirecionarParaLogin({ sessaoExpirada: sessaoExpiradaLocal });
            return;
        }

        const usuario = getUsuario();
        if (!rotaAutorizadaParaUsuario(rotaAtual, usuario)) {
            navegarSemLoop(obterDestinoPosLogin(usuario));
            return;
        }

        if (categoria === 'PRESTADOR') {
            revalidarHabilitacaoPrestador();
        }
    }

    function formatarTelefone(valor) {
        const digitos = valor.replace(/\D/g, '').slice(0, 11);
        if (digitos.length <= 2) return digitos.replace(/^(\d{1,2})/, '($1');
        if (digitos.length <= 6) return digitos.replace(/^(\d{2})(\d+)/, '($1) $2');
        if (digitos.length <= 10) return digitos.replace(/^(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
        return digitos.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    }

    function exibirAvisoForm(form, mensagem, tipo) {
        let box = form.querySelector('.elos-inline-notice');
        if (!box) {
            box = document.createElement('p');
            box.className = 'elos-inline-notice';
            box.setAttribute('role', 'status');
            box.setAttribute('aria-live', 'polite');
            box.style.padding = '10px 14px';
            box.style.borderRadius = '8px';
            box.style.fontSize = '0.8125rem';
            box.style.fontWeight = '600';
            box.style.marginTop = '4px';
            form.appendChild(box);
        }

        if (tipo === 'erro') {
            box.style.backgroundColor = '#FEF2F2';
            box.style.border = '1px solid #FECACA';
            box.style.color = '#DC2626';
        } else if (tipo === 'sucesso') {
            box.style.backgroundColor = '#ECFDF5';
            box.style.border = '1px solid #A7F3D0';
            box.style.color = '#15803D';
        } else {
            box.style.backgroundColor = '#F6EEF6';
            box.style.border = '1px solid #E2C6E1';
            box.style.color = '#3D1A4F';
        }
        box.textContent = mensagem;
    }

    function limparAvisoForm(form) {
        const box = form.querySelector('.elos-inline-notice');
        if (box) box.remove();
    }

    function alternarEstadoBotao(form, carregando, textoCarregando) {
        const btn = form.querySelector('button[type="submit"]');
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

    function configurarCabecalhoPublico() {
        const actions = document.querySelector('.header-actions');
        if (!actions || !estaAutenticado()) return;

        const rotaAtual = extrairRotaRelativa(global.location.pathname);
        if (classificarRota(rotaAtual) !== 'PUBLICA') return;

        const usuario = getUsuario();
        if (!usuario) return;

        const destinoArea = obterDestinoPosLogin(usuario);
        const rotuloArea = ehAdmin(usuario)
            ? 'Painel Admin'
            : ehPrestadorAprovado(usuario)
                ? 'Área do Prestador'
                : ehCandidatoPrestador(usuario)
                    ? 'Minha Candidatura'
                    : 'Minha Área';

        actions.textContent = '';

        const linkArea = document.createElement('a');
        linkArea.href = destinoArea;
        linkArea.className = 'btn btn-outline';
        linkArea.textContent = rotuloArea;

        const linkSair = document.createElement('a');
        linkSair.href = `${obterPrefixoPages()}login.html`;
        linkSair.className = 'btn btn-primary elos-public-logout';
        linkSair.textContent = 'Sair';
        linkSair.addEventListener('click', () => {
            limparSessao();
        });

        actions.appendChild(linkArea);
        actions.appendChild(linkSair);
    }

    function configurarBotoesSair() {
        const linksSair = document.querySelectorAll(
            '.admin-logout, .prestador-logout, a[href$="login.html"]'
        );
        linksSair.forEach((link) => {
            if (link.closest('.header-actions') || link.classList.contains('admin-logout') || link.classList.contains('prestador-logout')) {
                link.addEventListener('click', () => {
                    limparSessao();
                });
            }
        });
    }

    function configurarLogin() {
        const form = document.querySelector('.login-form');
        if (!form) return;

        const emailInput = form.querySelector('#email');
        const senhaInput = form.querySelector('#senha');

        const params = new URLSearchParams(global.location.search || '');
        if (params.get('sessao') === 'expirada') {
            exibirAvisoForm(form, 'Sua sessão expirou. Faça login novamente para continuar.', 'erro');
            if (global.history && typeof global.history.replaceState === 'function') {
                params.delete('sessao');
                const queryRestante = params.toString();
                const novaUrl = `${global.location.pathname}${queryRestante ? `?${queryRestante}` : ''}${global.location.hash || ''}`;
                global.history.replaceState(null, '', novaUrl);
            }
        }

        [emailInput, senhaInput].forEach((el) => {
            if (el) el.addEventListener('input', () => limparAvisoForm(form));
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            limparAvisoForm(form);

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            alternarEstadoBotao(form, true, 'Entrando...');
            try {
                const email = emailInput.value.trim();
                const password = senhaInput.value;

                // LoginRequest(email, password) -> LoginResponse(name, token, role)
                const resp = await global.ElosApi.post(
                    global.ElosApi.endpoints.auth.login,
                    { email, password },
                    { ignorarAuthRedirect: true }
                );

                if (!resp || !resp.token || tokenEstaExpirado(resp.token)) {
                    limparSessao();
                    exibirAvisoForm(form, 'Não foi possível validar a sessão recebida. Tente novamente.', 'erro');
                    return;
                }

                const usuario = {
                    name: resp.name,
                    email,
                    statusAprovacao: null,
                    idPrestador: null
                };
                if (resp.role) {
                    usuario.role = resp.role;
                }
                salvarSessao(resp.token, usuario);

                let usuarioSessao = getUsuario() || usuario;
                if (!ehAdmin(usuarioSessao) && normalizarRole(usuarioSessao.role) === 'ROLE_USER') {
                    try {
                        const perfilCandidatura = await consultarCandidaturaUsuario();
                        aplicarPerfilCandidaturaNaSessao(perfilCandidatura);
                        usuarioSessao = getUsuario() || usuarioSessao;
                    } catch (errPerfil) {
                        limparSessao();
                        const msgPerfil = errPerfil && errPerfil.status === 401
                            ? 'Sessão rejeitada ao validar o perfil. Tente novamente.'
                            : errPerfil && errPerfil.status === 403
                                ? 'Sem permissão para consultar o perfil da conta.'
                                : (errPerfil && errPerfil.message) || 'Não foi possível validar o perfil da conta. Tente novamente.';
                        exibirAvisoForm(form, msgPerfil, 'erro');
                        return;
                    }
                }

                const destino = obterDestinoPosAutenticacao(usuarioSessao);

                exibirAvisoForm(form, 'Login realizado com sucesso! Redirecionando...', 'sucesso');
                redirecionamentoEmAndamento = false;
                navegarSemLoop(destino);
            } catch (err) {
                const msg = err && err.status === 400
                    ? 'E-mail ou senha inválidos.'
                    : (err && err.message) || 'Não foi possível realizar o login.';
                exibirAvisoForm(form, msg, 'erro');
            } finally {
                alternarEstadoBotao(form, false);
            }
        });
    }

    function configurarCadastro() {
        const form = document.querySelector('.cadastro-form');
        if (!form) return;

        const nomeInput = form.querySelector('#username') || form.querySelector('#nome');
        const emailInput = form.querySelector('#email');
        const telInput = form.querySelector('#telefone');
        const senhaInput = form.querySelector('#password') || form.querySelector('#senha');
        const confirmaInput = form.querySelector('#confirmar-senha');

        if (telInput) {
            telInput.addEventListener('input', () => {
                telInput.value = formatarTelefone(telInput.value);
                limparAvisoForm(form);
            });
        }

        [nomeInput, emailInput, senhaInput, confirmaInput].forEach((el) => {
            if (el) {
                el.addEventListener('input', () => {
                    el.setCustomValidity('');
                    limparAvisoForm(form);
                });
            }
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            limparAvisoForm(form);

            if (senhaInput && confirmaInput && senhaInput.value !== confirmaInput.value) {
                exibirAvisoForm(form, 'A confirmação de senha não coincide com a senha informada.', 'erro');
                confirmaInput.focus();
                return;
            }

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const tipoRadio = form.querySelector('input[name="tipoConta"]:checked');
            const tipoSelect = form.querySelector('#tipoConta');
            const tipoBruto = (tipoRadio && tipoRadio.value) || (tipoSelect && tipoSelect.value) || 'CLIENTE';
            const tipoConta = tipoBruto.toUpperCase() === 'PRESTADOR' ? 'PRESTADOR' : 'CLIENTE';

            const payload = {
                username: nomeInput ? nomeInput.value.trim() : '',
                email: emailInput ? emailInput.value.trim() : '',
                password: senhaInput ? senhaInput.value : '',
                telefone: telInput ? telInput.value.replace(/\D/g, '') : '',
                tipoConta
            };

            alternarEstadoBotao(form, true, 'Criando conta...');
            try {
                // RegisterRequest(username, email, password, telefone, tipoConta) -> RegisterResponse(name, token)
                const resp = await global.ElosApi.post(
                    global.ElosApi.endpoints.auth.cadastro,
                    payload,
                    { ignorarAuthRedirect: true }
                );

                if (!resp || !resp.token || tokenEstaExpirado(resp.token)) {
                    limparSessao();
                    exibirAvisoForm(form, 'Não foi possível iniciar a sessão após o cadastro.', 'erro');
                    return;
                }

                const usuario = {
                    name: resp.name || payload.username,
                    email: payload.email,
                    role: 'ROLE_USER',
                    tipoConta
                };
                salvarSessao(resp.token, usuario);

                exibirAvisoForm(form, 'Conta criada com sucesso! Redirecionando...', 'sucesso');
                const destinoPadraoCadastro = tipoConta === 'PRESTADOR'
                    ? `${obterPrefixoPages()}candidatura.html`
                    : obterDestinoPosAutenticacao(getUsuario() || usuario);
                redirecionamentoEmAndamento = false;
                navegarSemLoop(destinoPadraoCadastro);
            } catch (err) {
                const msg = (err && err.message) || 'Não foi possível concluir o cadastro. Verifique os dados.';
                exibirAvisoForm(form, msg, 'erro');
            } finally {
                alternarEstadoBotao(form, false);
            }
        });
    }

    function configurarRecuperacaoERedefinicao() {
        const form = document.querySelector('.recuperacao-form');
        if (!form) return;

        const emailInput = form.querySelector('#email');
        const tokenInput = form.querySelector('#token');
        const novaSenha = form.querySelector('#nova-senha');
        const confirmarNovaSenha = form.querySelector('#confirmar-nova-senha');

        const params = new URLSearchParams(global.location.search);
        const tokenUrl = params.get('token');
        if (tokenInput && tokenUrl && !tokenInput.value) {
            tokenInput.value = tokenUrl;
        }

        form.querySelectorAll('input').forEach((input) => {
            input.addEventListener('input', () => limparAvisoForm(form));
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            limparAvisoForm(form);

            if (novaSenha && confirmarNovaSenha && novaSenha.value !== confirmarNovaSenha.value) {
                exibirAvisoForm(form, 'As senhas digitadas não coincidem.', 'erro');
                confirmarNovaSenha.focus();
                return;
            }

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            alternarEstadoBotao(form, true, 'Enviando...');
            try {
                if (novaSenha) {
                    const token = (tokenInput && tokenInput.value.trim()) || tokenUrl || '';
                    if (!token) {
                        exibirAvisoForm(form, 'Token de redefinição ausente. Acesse pelo link enviado no seu e-mail.', 'erro');
                        return;
                    }
                    // ResetPasswordRequest(token, password)
                    await global.ElosApi.post(
                        global.ElosApi.endpoints.auth.redefinirSenha,
                        { token, password: novaSenha.value },
                        { ignorarAuthRedirect: true }
                    );
                    exibirAvisoForm(form, 'Senha redefinida com sucesso! Redirecionando para o login...', 'sucesso');
                    setTimeout(() => {
                        navegarSemLoop(`${obterPrefixoPages()}login.html`);
                    }, 1500);
                } else {
                    // ForgotPasswordRequest(email)
                    await global.ElosApi.post(
                        global.ElosApi.endpoints.auth.recuperarSenha,
                        { email: emailInput.value.trim() },
                        { ignorarAuthRedirect: true }
                    );
                    exibirAvisoForm(
                        form,
                        'Se o e-mail estiver cadastrado, enviamos um link para redefinição de senha.',
                        'sucesso'
                    );
                    form.reset();
                }
            } catch (err) {
                const msg = (err && err.message) || 'Erro ao processar solicitação.';
                exibirAvisoForm(form, msg, 'erro');
            } finally {
                alternarEstadoBotao(form, false);
            }
        });
    }

    global.addEventListener('elos:unauthorized', () => {
        limparSessao();
        const rotaAtual = extrairRotaRelativa(global.location.pathname);
        if (classificarRota(rotaAtual) === 'AUTENTICACAO') {
            const formLogin = document.querySelector('.login-form');
            if (formLogin) {
                exibirAvisoForm(formLogin, 'Sua sessão expirou. Faça login novamente para continuar.', 'erro');
            }
            return;
        }
        redirecionarParaLogin({ sessaoExpirada: true });
    });

    document.addEventListener('DOMContentLoaded', () => {
        verificarProtecaoDeRota();
        configurarCabecalhoPublico();
        configurarBotoesSair();
        configurarLogin();
        configurarCadastro();
        configurarRecuperacaoERedefinicao();
    });

    global.ElosAuth = {
        getToken,
        getUsuario,
        salvarSessao,
        limparSessao,
        estaAutenticado,
        tokenEstaExpirado,
        verificarProtecaoDeRota,
        validarDestinoRedirect,
        rotaAutorizadaParaUsuario,
        obterDestinoPosLogin,
        construirUrlLogin,
        configurarCabecalhoPublico,
        ehPrestadorAprovado,
        consultarCandidaturaUsuario,
        revalidarHabilitacaoPrestador,
        formatarTelefone,
        exibirAvisoForm,
        limparAvisoForm
    };
})(window);

