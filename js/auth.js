/**
 * Elos - Gerenciamento de Sessão, Autenticação e Formulários de Acesso
 */
(function (global) {
    'use strict';

    const STORAGE_TOKEN_KEY = 'elos_auth_token';
    const STORAGE_USER_KEY = 'elos_auth_user';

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
        if (usuario) {
            localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(usuario));
        }
    }

    function limparSessao() {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        localStorage.removeItem(STORAGE_USER_KEY);
    }

    function estaAutenticado() {
        return Boolean(getToken());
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

    function configurarBotoesSair() {
        const linksSair = document.querySelectorAll(
            '.admin-logout, .prestador-logout, .contratacoes-user a[href$="login.html"]'
        );
        linksSair.forEach((link) => {
            link.addEventListener('click', () => {
                limparSessao();
            });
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

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            limparAvisoForm(form);

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            exibirAvisoForm(
                form,
                'Credenciais validadas no cliente. A autenticação JWT será ativada ao conectar o Elos-BackEnd.',
                'info'
            );
        });
    }

    function configurarCadastro() {
        const form = document.querySelector('.cadastro-form');
        if (!form) return;

        const telInput = form.querySelector('#telefone');
        const senhaInput = form.querySelector('#password');
        const confirmaInput = form.querySelector('#confirmar-senha');

        if (telInput) {
            telInput.addEventListener('input', () => {
                telInput.value = formatarTelefone(telInput.value);
                limparAvisoForm(form);
            });
        }

        [senhaInput, confirmaInput].forEach((el) => {
            if (el) {
                el.addEventListener('input', () => {
                    el.setCustomValidity('');
                    limparAvisoForm(form);
                });
            }
        });

        form.addEventListener('submit', (event) => {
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

            exibirAvisoForm(
                form,
                'Dados cadastrais validados com sucesso. O registro na API será concluído na etapa de conexão com o backend.',
                'info'
            );
        });
    }

    function configurarRecuperacaoERedefinicao() {
        const form = document.querySelector('.recuperacao-form');
        if (!form) return;

        const novaSenha = form.querySelector('#nova-senha');
        const confirmarNovaSenha = form.querySelector('#confirmar-nova-senha');

        form.querySelectorAll('input').forEach((input) => {
            input.addEventListener('input', () => limparAvisoForm(form));
        });

        form.addEventListener('submit', (event) => {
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

            const mensagem = novaSenha
                ? 'Nova senha validada. A redefinição por token será concluída ao conectar o Elos-BackEnd.'
                : 'Solicitação validada. O envio do link por e-mail será ativado ao conectar o Elos-BackEnd.';

            exibirAvisoForm(form, mensagem, 'info');
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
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

