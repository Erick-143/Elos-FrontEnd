document.addEventListener('DOMContentLoaded', () => {
    const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
    const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
    const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

    // =========================================
    // REFERÊNCIAS DO DOM (SINCRONIZADAS COM O HTML)
    // =========================================
    const form = document.getElementById('form-candidatura');
    const radioPF = document.getElementById('tipo-pf');
    const radioPJ = document.getElementById('tipo-pj');
    const labelPF = document.getElementById('label-pf');
    const labelPJ = document.getElementById('label-pj');

    const inputCpf = document.getElementById('cpf');
    const inputCnpj = document.getElementById('cnpj');

    const inputFileIdentidade = document.getElementById('file-identidade');
    const inputFileResidencia = document.getElementById('file-residencia');
    const inputFileCnpj = document.getElementById('file-cnpj');
    const inputFileCertificacao = document.getElementById('file-certificacao');
    const nameCnpjDisplay = document.getElementById('name-cnpj');

    const feedbackBox = document.getElementById('candidatura-feedback');
    const btnCancelar = document.getElementById('btn-cancelar');

    function ocultarFeedback() {
        if (!feedbackBox) return;
        feedbackBox.textContent = '';
        feedbackBox.classList.add('hidden');
        feedbackBox.classList.remove('candidatura-feedback-error', 'candidatura-feedback-info');
    }

    function exibirFeedback(mensagem, tipo) {
        if (!feedbackBox) return;
        feedbackBox.textContent = mensagem;
        feedbackBox.classList.remove('hidden', 'candidatura-feedback-error', 'candidatura-feedback-info');
        feedbackBox.classList.add(
            tipo === 'erro' ? 'candidatura-feedback-error' : 'candidatura-feedback-info'
        );
    }

    // =========================================
    // MÁSCARAS DE CPF E CNPJ
    // =========================================
    function formatarCpf(valor) {
        const digitos = valor.replace(/\D/g, '').slice(0, 11);
        return digitos
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }

    function formatarCnpj(valor) {
        const digitos = valor.replace(/\D/g, '').slice(0, 14);
        return digitos
            .replace(/^(\d{2})(\d)/, '$1.$2')
            .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
            .replace(/\.(\d{3})(\d)/, '.$1/$2')
            .replace(/(\d{4})(\d)/, '$1-$2');
    }

    if (inputCpf) {
        inputCpf.addEventListener('input', () => {
            inputCpf.value = formatarCpf(inputCpf.value);
            ocultarFeedback();
        });
    }

    if (inputCnpj) {
        inputCnpj.addEventListener('input', () => {
            inputCnpj.value = formatarCnpj(inputCnpj.value);
            ocultarFeedback();
        });
    }

    // =========================================
    // LÓGICA DE ALTERNÂNCIA (PF / PJ)
    // =========================================
    function atualizarFormulario() {
        if (!radioPF || !radioPJ) return;

        const isPJ = radioPJ.checked;

        if (labelPF && labelPJ) {
            labelPF.classList.toggle('active', !isPJ);
            labelPJ.classList.toggle('active', isPJ);
        }

        if (isPJ) {
            if (inputCnpj) {
                inputCnpj.disabled = false;
                inputCnpj.required = true;
            }
            if (inputFileCnpj) {
                inputFileCnpj.disabled = false;
                inputFileCnpj.required = true;
            }
            if (inputCpf) {
                inputCpf.required = false;
                inputCpf.disabled = true;
                inputCpf.value = '';
            }
        } else {
            if (inputCpf) {
                inputCpf.disabled = false;
                inputCpf.required = true;
            }
            if (inputCnpj) {
                inputCnpj.required = false;
                inputCnpj.disabled = true;
                inputCnpj.value = '';
            }
            if (inputFileCnpj) {
                inputFileCnpj.required = false;
                inputFileCnpj.disabled = true;
                inputFileCnpj.value = '';
            }
            if (nameCnpjDisplay) {
                nameCnpjDisplay.textContent = '';
                nameCnpjDisplay.classList.remove('file-error');
            }
        }

        ocultarFeedback();
    }

    if (radioPF && radioPJ) {
        radioPF.addEventListener('change', atualizarFormulario);
        radioPJ.addEventListener('change', atualizarFormulario);
        atualizarFormulario();
    }

    // =========================================
    // LÓGICA DE UPLOAD (VALIDAÇÃO + DRAG & DROP)
    // =========================================
    function arquivoEhValido(file) {
        const nomeLower = file.name.toLowerCase();
        const extensaoValida = ALLOWED_EXTENSIONS.some((ext) => nomeLower.endsWith(ext));
        const mimeValido = !file.type || ALLOWED_MIME_TYPES.includes(file.type);

        if (!extensaoValida || !mimeValido) {
            return { valido: false, motivo: 'Formato inválido. Envie PDF, JPEG ou PNG.' };
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
            return { valido: false, motivo: 'O arquivo excede o tamanho máximo de 5 MB.' };
        }
        return { valido: true };
    }

    function setupUpload(dropId, inputId, nameId) {
        const dropArea = document.getElementById(dropId);
        const input = document.getElementById(inputId);
        const nameDisplay = document.getElementById(nameId);

        if (!input || !nameDisplay) return;

        function atualizarExibicaoArquivo() {
            ocultarFeedback();

            if (!input.files || input.files.length === 0) {
                nameDisplay.textContent = '';
                nameDisplay.classList.remove('file-error');
                return;
            }

            const arquivo = input.files[0];
            const resultado = arquivoEhValido(arquivo);

            if (!resultado.valido) {
                input.value = '';
                nameDisplay.textContent = resultado.motivo;
                nameDisplay.classList.add('file-error');
                return;
            }

            nameDisplay.classList.remove('file-error');
            nameDisplay.textContent = 'Arquivo selecionado: ' + arquivo.name;
        }

        input.addEventListener('change', atualizarExibicaoArquivo);

        if (dropArea) {
            ['dragenter', 'dragover'].forEach((eventName) => {
                dropArea.addEventListener(eventName, (event) => {
                    event.preventDefault();
                    dropArea.classList.add('dragover');
                });
            });

            ['dragleave', 'dragend'].forEach((eventName) => {
                dropArea.addEventListener(eventName, () => {
                    dropArea.classList.remove('dragover');
                });
            });

            dropArea.addEventListener('drop', (event) => {
                dropArea.classList.remove('dragover');
                if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
                    event.preventDefault();
                    input.files = event.dataTransfer.files;
                    atualizarExibicaoArquivo();
                }
            });
        }
    }

    setupUpload('drop-identidade', 'file-identidade', 'name-identidade');
    setupUpload('drop-residencia', 'file-residencia', 'name-residencia');
    setupUpload('drop-cnpj', 'file-cnpj', 'name-cnpj');
    setupUpload('drop-certificacao', 'file-certificacao', 'name-certificacao');

    // =========================================
    // BOTÃO CANCELAR
    // =========================================
    if (btnCancelar) {
        btnCancelar.addEventListener('click', () => {
            if (window.history.length > 1) {
                window.history.back();
            } else {
                window.location.href = '../index.html';
            }
        });
    }

    // =========================================
    // CONSULTA DE CANDIDATURA EXISTENTE
    // =========================================
    async function verificarCandidaturaExistente() {
        if (!window.ElosApi || !window.ElosAuth || !window.ElosAuth.estaAutenticado()) return;
        try {
            const candidatura = await window.ElosApi.get(window.ElosApi.endpoints.prestadores.candidatura);
            if (candidatura && candidatura.statusAprovacao) {
                const mapaStatus = {
                    PENDENTE: 'Você já possui uma candidatura em análise pela equipe Elos.',
                    APROVADO: 'Sua candidatura já foi aprovada! Acesse o painel do prestador para configurar seu portfólio.',
                    REJEITADO: 'Sua candidatura anterior foi rejeitada. Atualize os dados e documentos para reenviar.'
                };
                const msg = mapaStatus[candidatura.statusAprovacao];
                if (msg) {
                    exibirFeedback(msg, candidatura.statusAprovacao === 'REJEITADO' ? 'erro' : 'info');
                }
            }
        } catch (_err) {
            // 404/400 quando o usuário ainda não enviou candidatura — segue fluxo normal
        }
    }

    verificarCandidaturaExistente();

    // =========================================
    // ENVIO PARA A API ELOS (POST /prestadores/candidatura + /documentos)
    // =========================================
    async function enviarDocumento(tipoDocumento, arquivo) {
        const formData = new FormData();
        formData.append('tipoDocumento', tipoDocumento);
        formData.append('arquivo', arquivo);
        return window.ElosApi.post(window.ElosApi.endpoints.prestadores.documentos, formData);
    }

    if (form) {
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            ocultarFeedback();

            const isPJ = Boolean(radioPJ && radioPJ.checked);
            const cpfDigitos = inputCpf ? inputCpf.value.replace(/\D/g, '') : '';
            const cnpjDigitos = inputCnpj ? inputCnpj.value.replace(/\D/g, '') : '';

            if (!isPJ && cpfDigitos.length !== 11) {
                exibirFeedback('Informe um CPF válido com 11 dígitos.', 'erro');
                if (inputCpf) inputCpf.focus();
                return;
            }

            if (isPJ && cnpjDigitos.length !== 14) {
                exibirFeedback('Informe um CNPJ válido com 14 dígitos.', 'erro');
                if (inputCnpj) inputCnpj.focus();
                return;
            }

            if (!inputFileIdentidade || !inputFileIdentidade.files || inputFileIdentidade.files.length === 0) {
                exibirFeedback('Anexe o documento de identidade (RG ou CNH).', 'erro');
                if (inputFileIdentidade) inputFileIdentidade.focus();
                return;
            }

            if (!inputFileResidencia || !inputFileResidencia.files || inputFileResidencia.files.length === 0) {
                exibirFeedback('Anexe o comprovante de residência.', 'erro');
                if (inputFileResidencia) inputFileResidencia.focus();
                return;
            }

            if (isPJ && (!inputFileCnpj || !inputFileCnpj.files || inputFileCnpj.files.length === 0)) {
                exibirFeedback('Para Pessoa Jurídica, anexe também o Cartão CNPJ.', 'erro');
                if (inputFileCnpj) inputFileCnpj.focus();
                return;
            }

            const btnSubmit = form.querySelector('button[type="submit"]');
            const textoOriginal = btnSubmit ? btnSubmit.textContent : '';
            if (btnSubmit) {
                btnSubmit.disabled = true;
                btnSubmit.textContent = 'Enviando candidatura...';
            }

            try {
                // 1. Registra dados cadastrais da candidatura (CandidaturaRequest)
                const payloadCandidatura = {
                    tipoPrestador: isPJ ? 'PJ' : 'PF',
                    cpf: isPJ ? null : cpfDigitos,
                    cnpj: isPJ ? cnpjDigitos : null
                };
                await window.ElosApi.post(window.ElosApi.endpoints.prestadores.candidatura, payloadCandidatura);

                // 2. Envia os documentos obrigatórios e opcional em multipart/form-data
                if (btnSubmit) btnSubmit.textContent = 'Enviando documentos...';
                const envios = [
                    enviarDocumento('IDENTIDADE', inputFileIdentidade.files[0]),
                    enviarDocumento('COMPROVANTE_RESIDENCIA', inputFileResidencia.files[0])
                ];

                if (isPJ && inputFileCnpj && inputFileCnpj.files[0]) {
                    envios.push(enviarDocumento('CNPJ', inputFileCnpj.files[0]));
                }
                if (inputFileCertificacao && inputFileCertificacao.files && inputFileCertificacao.files[0]) {
                    envios.push(enviarDocumento('CERTIFICACAO', inputFileCertificacao.files[0]));
                }

                await Promise.all(envios);

                exibirFeedback(
                    'Candidatura e documentos enviados com sucesso! Nossa equipe analisará seu perfil em até 48 horas.',
                    'info'
                );
                form.reset();
                atualizarFormulario();
            } catch (err) {
                const msg = (err && err.message) || 'Erro ao enviar candidatura. Tente novamente.';
                exibirFeedback(msg, 'erro');
            } finally {
                if (btnSubmit) {
                    btnSubmit.disabled = false;
                    btnSubmit.textContent = textoOriginal;
                }
            }
        });
    }
}); 
