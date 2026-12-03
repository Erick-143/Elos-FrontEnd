# Elos — Front-End

Interface web da plataforma **Elos**, desenvolvida para conectar clientes e prestadores de serviços verificados com negociação estruturada, acompanhamento de contratações, pagamentos em etapas, sistema de avaliações e painel administrativo.

---

## Tecnologias e Arquitetura

- **HTML5 Semântico:** estrutura acessível com hierarquia de títulos validada, landmarks (`header`, `nav`, `main`, `aside`, `footer`), atributos ARIA e formulários com labels explícitos.
- **CSS3 Modular (Design Tokens):** variáveis globais centralizadas em `css/global.css`, componentes reutilizáveis (botões, cabeçalho e rodapé) em `css/components.css` e folhas de estilo específicas e responsivas por página.
- **JavaScript Vanilla:** scripts desacoplados em `js/`, preparados para integração direta com o **API Gateway** e microsserviços do `Elos-BackEnd` (`usuario`, `catalogo`, `negociacao`, `comunicacao`, `financeiro`, `reputacao`, `suporte` e `dashboard`).
- **Tipografia Local:** famílias **Poppins** (títulos) e **Inter** (textos e controles), servidas localmente em `assets/fonts/`.

---

## Paleta e Identidade Visual

| Token CSS | Valor | Finalidade |
| :--- | :--- | :--- |
| `--cor-primaria` | `#3D1A4F` | Cor institucional principal, rodapé e ações primárias |
| `--cor-secundaria` | `#80297D` | Destaques interativos, links de ação e estados ativos |
| `--cor-destaque` | `#FFE02C` | Acentos visuais superiores de cards e CTAs de destaque |
| `--cor-fundo` | `#D9D9D9` | Plano de fundo padronizado das páginas |
| `--cor-texto` | `#212B36` | Tipografia principal de alto contraste |

---

## Estrutura de Diretórios

```text
Elos-FrontEnd/
├── index.html                  # Página inicial (Landing Page pública)
├── assets/
│   ├── fonts/                  # Fontes locais Inter e Poppins + licença OFL
│   ├── icons/                  # Ícones de interface, redes sociais e favicon.png
│   └── images/                 # Logomarca oficial, banner principal e texturas
├── css/
│   ├── global.css              # Fontes, variáveis CSS, reset e utilitários (.container, .sr-only)
│   ├── components.css          # Botões (.btn), cabeçalho (.header) e rodapé (.footer)
│   ├── *.css                   # Estilos específicos das páginas públicas, cliente e prestador
│   └── admin/                  # Layout compartilhado (admin.css) e estilos das telas administrativas
├── design/                     # Protótipos de referência do Figma
├── js/
│   ├── api.js                  # Cliente HTTP base para comunicação com o API Gateway
│   ├── auth.js                 # Gerenciamento de sessão e autenticação JWT
│   ├── publico.js              # Busca, filtros e ordenação da vitrine (páginas públicas)
│   ├── cliente.js              # Interações da área do cliente (orçamento, contratações, chat, suporte...)
│   ├── candidatura.js          # Alternância PF/PJ, máscaras de CPF/CNPJ e validação de uploads
│   ├── prestador.js            # Interações da área do prestador (serviços, propostas, saldo, suporte...)
│   └── admin.js                # Interações da área administrativa (candidaturas, documentos, moderação...)
└── pages/
    ├── *.html                  # Telas de autenticação, área do cliente e área do prestador
    └── admin/                  # Telas do painel administrativo
```

---

## Mapa das 33 Páginas

### 1. Público e Autenticação (7 páginas)
- `index.html` — Página inicial, busca rápida, prestadores em destaque, categorias e funcionamento.
- `pages/vitrine.html` — Busca e filtragem de profissionais por categoria, nota, perfil e faixa de preço.
- `pages/perfil-prestador.html` — Perfil público do prestador, serviços ativos com preços, galeria de trabalhos, histórico e avaliações.
- `pages/login.html` — Autenticação de usuários.
- `pages/cadastro.html` — Criação de conta (Cliente ou Prestador).
- `pages/recuperar-senha.html` — Solicitação de link de recuperação por e-mail.
- `pages/redefinir-senha.html` — Redefinição de senha mediante token de recuperação.

### 2. Área do Cliente (10 páginas)
- `pages/solicitar-orcamento.html` — Envio de solicitação de orçamento e proposta de contratação.
- `pages/contratacoes.html` — Listagem e resumo das contratações do cliente por situação.
- `pages/detalhes-contratacao.html` — Linha do tempo, resumo financeiro, prestador e gerenciamento do pedido.
- `pages/chat.html` — Chat oficial vinculado à contratação (visão do cliente).
- `pages/pagamento.html` — Acompanhamento de etapas e pagamento via PIX ou Cartão.
- `pages/avaliacao.html` — Avaliação por estrelas e comentário de serviço concluído.
- `pages/perfil-cliente.html` — Dados da conta, edição cadastral, últimas contratações e reputação como cliente.
- `pages/suporte-usuario.html` — Abertura e acompanhamento de chamados na Central de Suporte.
- `pages/candidatura.html` — Formulário de candidatura para tornar-se prestador (PF/PJ e envio de documentos).
- `pages/documentos.html` — Acompanhamento da análise da candidatura e reenvio de documentos complementares.

### 3. Área do Prestador (10 páginas)
- `pages/prestador.html` — Painel principal do prestador com KPIs, contratações recentes e atalhos.
- `pages/portfolio.html` — Edição da apresentação profissional, região de atendimento e galeria de fotos.
- `pages/servicos.html` — Gerenciamento do catálogo de serviços e preços do prestador.
- `pages/propostas.html` — Análise, aceite (com previsão de término) e recusa de propostas recebidas.
- `pages/contratacoes-prestador.html` — Lista de serviços contratados na perspectiva do prestador.
- `pages/detalhes-contratacao-prestador.html` — Detalhes, linha do tempo e ações do serviço contratado.
- `pages/chat-prestador.html` — Chat oficial vinculado à contratação (visão do prestador).
- `pages/saldo.html` — Resumo de saldo liberado/a receber, comissão da plataforma e etapas financeiras.
- `pages/avaliacoes-prestador.html` — Reputação detalhada e histórico de avaliações recebidas.
- `pages/suporte-prestador.html` — Central de suporte dedicada ao prestador.

### 4. Painel Administrativo (6 páginas)
- `pages/admin/dashboard.html` — Indicadores gerais de contratações, chamados e faturamento.
- `pages/admin/prestadores.html` — Fila de candidaturas de prestadores pendentes de análise.
- `pages/admin/documentos.html` — Conferência, aprovação e rejeição individual de documentos enviados.
- `pages/admin/categorias.html` — Gestão de categorias e tipos de serviços da plataforma.
- `pages/admin/suporte.html` — Atendimento e resposta aos chamados de clientes e prestadores.
- `pages/admin/moderacao.html` — Moderação de contas de usuários, avaliações sinalizadas e histórico de auditoria.

---

## Como Executar Localmente

Por ser construído em HTML, CSS e JavaScript puros com caminhos relativos padronizados, o projeto não exige etapa de build:

1. **VS Code (Live Server):** clique com o botão direito em `index.html` e selecione *Open with Live Server*.
2. **Servidor HTTP via Python:**
   ```bash
   python -m http.server 5500
   ```
   Em seguida, acesse `http://localhost:5500` no navegador.
