# Admin — arquitetura atual

O painel é o `#panel` embutido em `index.html`. Não existe um segundo admin.

## Responsabilidades

- `admin.js` — interface do painel:
  - navegação entre os 11 módulos (um `<section class="admin-module" data-module="...">` por módulo);
  - menu em quatro grupos: Principal, Conteúdo, Mídia e Configuração;
  - título profissional visível em cada módulo e título da aba sincronizado;
  - sidebar recolhível (desktop) e drawer (mobile);
  - cabeçalho com módulo atual e e-mail real da sessão;
  - dashboard com contagens derivadas do CMS;
  - prévias de serviços, galeria, cores e links de contato;
  - validação de formulário, confirmação de exclusão e mensagens.
- `../site.js` — continua sendo a única camada de dados/autenticação:
  - `#login`, `#lgGo`, `app_metadata.role === 'admin'`;
  - `openPanel`, `saveCloudConfig`, `uploadImage`, `apply`, `fields`;
  - leitura/gravação de `site_config` (`id=main`) e upload em `site-assets`.

## Regras preservadas

- Nenhum `service_role` no frontend.
- Nenhuma concessão automática de admin.
- Nenhuma mudança de RLS, tabela ou bucket.
- Nenhum dado, review, profissional ou parceiro inventado.
- `#save` e `#close` continuam com os mesmos IDs e o mesmo comportamento de `site.js`.

## Por que não há 11 arquivos JS

Os módulos são telas do mesmo formulário (`#cfg` → `site_config`). A gravação é uma só:
`saveCloudConfig(cfg)` + upload + `apply()`. Separar cada módulo em um JS próprio duplicaria a
orquestração ou criaria arquivos vazios. A separação real é por responsabilidade:
`admin.js` (UI) e `site.js` (dados/autenticação), com os módulos definidos como seções
independentes no HTML.
