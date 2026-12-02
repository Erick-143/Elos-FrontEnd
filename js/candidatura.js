document.addEventListener('DOMContentLoaded', () => {
    // =========================================
    // LÓGICA DE ALTERNÂNCIA (PF / PJ)
    // =========================================
    const radioPF = document.querySelector('input[value="PF"]');
    const radioPJ = document.querySelector('input[value="PJ"]');
    const labelPF = document.getElementById('label-pf');
    const labelPJ = document.getElementById('label-pj');
    
    const labelDocumento = document.getElementById('label-documento');
    const inputDocumento = document.getElementById('documento');
    const containerCnpjFile = document.getElementById('container-cnpj-file');
    const inputFileCnpj = document.getElementById('file-cnpj');
    const nameCnpjDisplay = document.getElementById('name-cnpj');

    function atualizarFormulario() {
        if (radioPJ.checked) {
            // Modo PJ
            labelPJ.classList.add('active');
            labelPF.classList.remove('active');
            
            labelDocumento.textContent = 'CNPJ';
            inputDocumento.placeholder = '00.000.000/0000-00';
            containerCnpjFile.classList.remove('hidden');
            inputFileCnpj.required = true;
        } else {
            // Modo PF
            labelPF.classList.add('active');
            labelPJ.classList.remove('active');
            
            labelDocumento.textContent = 'CPF';
            inputDocumento.placeholder = '000.000.000-00';
            containerCnpjFile.classList.add('hidden');
            inputFileCnpj.required = false;
            
            // Limpa o arquivo caso o usuário tenha mudado de ideia
            inputFileCnpj.value = ''; 
            nameCnpjDisplay.textContent = '';
        }
    }

    if (radioPF && radioPJ) {
        radioPF.addEventListener('change', atualizarFormulario);
        radioPJ.addEventListener('change', atualizarFormulario);
    }

    // =========================================
    // LÓGICA DE UPLOAD (MOSTRAR NOME DO ARQUIVO)
    // =========================================
    function setupUpload(inputId, nameId) {
        const input = document.getElementById(inputId);
        const nameDisplay = document.getElementById(nameId);

        if (input && nameDisplay) {
            input.addEventListener('change', function() {
                if (this.files && this.files.length > 0) {
                    nameDisplay.textContent = '✅ ' + this.files[0].name;
                } else {
                    nameDisplay.textContent = '';
                }
            });
        }
    }

    setupUpload('file-identidade', 'name-identidade');
    setupUpload('file-residencia', 'name-residencia');
    setupUpload('file-cnpj', 'name-cnpj');

    // =========================================
    // SIMULAÇÃO DE ENVIO (PREPARADO PARA O BACKEND)
    // =========================================
    const form = document.getElementById('form-candidatura');
    
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const btnSubmit = document.getElementById('btn-submit');
            const originalText = btnSubmit.textContent;
            
            btnSubmit.textContent = 'Enviando...';
            btnSubmit.disabled = true;

            /* 
               NOTA DE INTEGRAÇÃO FUTURA (API ELOS):
               
               const formData = new FormData();
               formData.append('tipoPrestador', radioPJ.checked ? 'PJ' : 'PF');
               formData.append('documento', inputDocumento.value);
               formData.append('arquivo', document.getElementById('file-identidade').files[0]);
               
               fetch('http://localhost:8080/prestadores/candidatura', { 
                   method: 'POST', 
                   headers: { 'Authorization': 'Bearer ' + token },
                   body: formData 
               })
            */

            // Simulação visual de carregamento
            setTimeout(() => {
                alert('Candidatura enviada com sucesso! (Simulação)');
                btnSubmit.textContent = originalText;
                btnSubmit.disabled = false;
                // window.location.href = '../index.html'; // Redirecionar após envio
            }, 1500);
        });
    }
});