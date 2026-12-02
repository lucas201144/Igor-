# Admin — arquitetura atual

O painel é o `#panel` embutido em `index.html`. Não existe um segundo admin.

## Responsabilidades

- `admin.js` — interface do painel (UI-only):
  - navegação entre os 11 módulos (um `<section class="admin-module" data-module="...">` por módulo);
  - menu em quatro grupos: Principal, Conteúdo, Mídia e Configuração;
  - título profissional visível em cada módulo e título da aba sincronizado;
  - sidebar recolhível (desktop) e drawer (mobile);
  - cabeçalho com módulo atual e e-mail real da sessão;
  - dashboard com contagens derivadas do CMS e estado do conteúdo;
  - **MAPA DO SITE** com estrutura real e atalhos;
  - **ONDE APARECE NO SITE** em toda configuração editável: prévia, página, seção, `VISUALIZAR NO SITE`, `EDITAR ESTA SEÇÃO`, `PRÉ-VISUALIZAR`, `Voltar para edição`;
  - prévias de serviços, galeria, cores, logo/banner, pano 360° e links de contato;
  - **GERENCIAR LOGOTIPOS** independente de `cfg.logo`, com `cfg.logoPlacements`, upload PNG/WebP transparente, preview/drag/reorder/duplicate/remove/undo, posições reais, responsividade;
  - validação de formulário, confirmação de exclusão e mensagens;
  - restauração de cores e exportação de backup JSON.
- `../site.js` — continua sendo a camada de dados/autenticação:
  - `#login`, `#lgGo`, `app_metadata.role === 'admin'`;
  - `openPanel`, `saveCloudConfig`, `uploadImage`, `apply`, `fields`;
  - leitura/gravação de `site_config` (`id=main`) e upload em `site-assets`;
  - serviços estruturados com imagem/previousImage/ordem/active, preservando fallback legado;
  - logotipos posicionáveis `logoPlacements`, `kind="logo-placement"`, sem tocar `cfg.logo`/parceiros;
  - evento `igor:saved` após Supabase confirmar; `motion` evento `igor:motion`.

## Serviços

Cada card `.svc-row` tem `svc-name`, `svc-desc`, `svc-image`, `svc-previous-image`, `svc-photo-file`, `svc-active`, ordem e remoção. Upload `kind="service"` usa `site-assets/service`. A troca altera somente aquele serviço. `#fSvc` é mantido sincronizado como campo legado oculto; `cfg.services` pode ser string legada ou array de objetos.

## Regras preservadas

- Nenhum `service_role` no frontend.
- Nenhuma concessão automática de admin.
- Nenhuma mudança de RLS, tabela ou bucket.
- Nenhum dado, review, profissional ou parceiro inventado.
- `#save` e `#close` continuam com os mesmos IDs e o mesmo comportamento de `site.js`.
- 51 IDs de campo originais preservados; IDs adicionados são reais.

## Por que não há 11 arquivos JS

Os módulos são telas do mesmo formulário (`#cfg` → `site_config`). A gravação é uma só:
`saveCloudConfig(cfg)` + upload + `apply()`. Separar cada módulo em um JS próprio duplicaria a
orquestração ou criaria arquivos vazios. A separação real é por responsabilidade:
`admin.js` (UI) e `site.js` (dados/autenticação), com os módulos definidos como seções
independentes no HTML.
