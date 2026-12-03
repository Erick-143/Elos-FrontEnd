/**
 * Elos - Gerenciamento de Sessão, Autenticação, Guarda de Rotas e Formulários de Acesso
 */
(function (global) {
    'use strict';

    const STORAGE_TOKEN_KEY = 'elos_auth_token';
    const STORAGE_USER_KEY = 'elos_auth_user';

    function decodificarJwt(token) {
        try {
            const partePayload = token.split('.')[1];
            if (!partePayload) return null;
            const base64 = partePayload.replace(/-/g, '+').replace(/_/g, '/');
            const json = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            return JSON.parse(json);
        } catch (_err) {
            return null;
        }
    }

    function getToken() {
        return localStorage.getItem(STORAGE_TOKEN_KEY);
    }

    function getUsuario() {
        try {
            const raw = localStorage.getItem(STORAGE_USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_err) {
            return null;
        }
    }

    function salvarSessao(token, usuario) {
        if (token) {
            localStorage.setItem(STORAGE_TOKEN_KEY, token);
        }
        const claims = token ? decodificarJwt(token) : null;
        const dadosUsuario = Object.assign(
            {},
            getUsuario() || {},
            claims && claims.userId ? { id: claims.userId } : {},
            usuario || {}
        );
        if (Object.keys(dadosUsuario).length > 0) {
            localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(dadosUsuario));
        }
    }

    function limparSessao() {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        localStorage.removeItem(STORAGE_USER_KEY);
    }

    function estaAutenticado() {
        return Boolean(getToken());
    }

    function obterPrefixoPages() {
        const path = global.location.pathname.replace(/\\/g, '/');
        if (path.includes('/pages/admin/')) return '../';
        if (path.includes('/pages/')) return './';
        return './pages/';
    }

    function obterDestinoPosLogin(usuario) {
        const prefixo = obterPrefixoPages();
        const role = ((usuario && usuario.role) || '').toUpperCase();
        const tipoConta = ((usuario && usuario.tipoConta) || '').toUpperCase();

        if (role.includes('ADMIN')) {
            return `${prefixo}admin/dashboard.html`;
        }
        if (tipoConta === 'PRESTADOR') {
            return `${prefixo}prestador.html`;
        }
        return `${prefixo}contratacoes.html`;
    }

    function verificarProtecaoDeRota() {
        const path = global.location.pathname.replace(/\\/g, '/').toLowerCase();
        const paginasPublicas = [
            'index.html',
            'vitrine.html',
            'buscar-profissionais.html',
            'perfil-prestador.html',
            'login.html',
            'cadastro.html',
            'recuperar-senha.html',
            'redefinir-senha.html'
        ];

        const ehRaiz = path.endsWith('/') || !path.split('/').pop().includes('.');
        const ehPublica = ehRaiz || paginasPublicas.some((p) => path.endsWith(`/${p}`));

        if (ehPublica) return;

        if (!estaAutenticado()) {
            global.location.href = `${obterPrefixoPages()}login.html`;
            return;
        }

        if (path.includes('/pages/admin/')) {
            const usuario = getUsuario();
            const role = ((usuario && usuario.role) || '').toUpperCase();
            if (!role.includes('ADMIN')) {
                global.location.href = `${obterPrefixoPages()}contratacoes.html`;
            }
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

                const usuario = {
                    name: resp.name,
                    email,
                    role: resp.role
                };
                salvarSessao(resp.token, usuario);

                exibirAvisoForm(form, 'Login realizado com sucesso! Redirecionando...', 'sucesso');
                global.location.href = obterDestinoPosLogin(usuario);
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

                const usuario = {
                    name: resp.name || payload.username,
                    email: payload.email,
                    role: 'ROLE_USER',
                    tipoConta
                };
                salvarSessao(resp.token, usuario);

                exibirAvisoForm(form, 'Conta criada com sucesso! Redirecionando...', 'sucesso');
                global.location.href = tipoConta === 'PRESTADOR'
                    ? `${obterPrefixoPages()}candidatura.html`
                    : `${obterPrefixoPages()}contratacoes.html`;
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
                        global.location.href = `${obterPrefixoPages()}login.html`;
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
        const path = global.location.pathname.toLowerCase();
        if (!path.endsWith('/login.html')) {
            global.location.href = `${obterPrefixoPages()}login.html`;
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        verificarProtecaoDeRota();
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
        formatarTelefone,
        exibirAvisoForm,
        limparAvisoForm
    };
})(window); 
