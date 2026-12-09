# ADM — painel administrativo simples

## Acesso

1. Servidor local: `python -m http.server 8123 --bind 127.0.0.1` na pasta `Igor-`.
2. Abra `http://127.0.0.1:8123/adm.html`. Links antigos em `index.html#lg`, `#login` e `#panel` são encaminhados para `adm.html`.
3. Entre com uma conta Supabase cujo `user.app_metadata.role === 'admin'`.
4. A área restrita também pode ser aberta pelo link **Área restrita** no rodapé público.

Links antigos `#lg`, `#login`, `#panel`, menus e telas administrativas anteriores foram removidos. Não há `/admin/`, painel paralelo, painel escondido ou `localStorage` de conteúdo. A URL pública `index.html`, páginas públicas e conteúdo já salvo permanecem.

## Novo design e estrutura

- Sidebar azul-marinho; fundo claro; títulos azul-escuro; destaques amarelo discretos.
- Ícones Lucide; bordas suaves; cantos levemente arredondados; tipografia Inter.
- Leve, elegante, moderna, responsiva e organizada como CMS, sem recursos empresariais.
- Sidebar recolhível no computador; menu compacto/drawer no celular com backdrop.
- Formulários em modal quando a operação é simples, mesmo padrão visual e validação.
- Breakpoints: 320 px, 360 px, 390 px, tablet e desktop.

### Menu

1. **Visão geral**
2. **Galeria**
3. **Serviços**
4. **Equipe**
5. **Avaliações**
6. **Parceiros**
7. **Configurações**
8. **Sair**

Sem submenus desnecessários.

## Visão geral

- Nome real da empresa (`name`, com fallback `Igor Auto Elétrica`).
- Atalhos para Galeria, Serviços, Equipe, Avaliações, Parceiros e Configurações.
- **Ver site** em nova aba.
- Estado verificável da conexão com Supabase: verificando, conectado ou sem conexão.
- Sem gráficos, estatísticas inventadas, indicadores financeiros ou informações extras.

## Galeria

Catálogo visual com miniatura, nome/descrição, editar, excluir e **Adicionar imagem**.

Formulário:

- enviar imagem com prévia;
- nome;
- descrição;
- ordem;
- publicado/desativado.

Categoria não aparece porque o formato atual de `cfg.gallery` não possui categoria suportada. Remover uma foto remove apenas sua entrada; não apaga o arquivo do Storage. Publicação ordena e exibe conteúdo real na galeria. `alt`, `description`, `name`, `order`, `active`, `published` são gravados de forma compatível; outros campos existentes são preservados.

## Serviços

Cards com imagem, nome, descrição, ordem, estado, editar/excluir e **Novo serviço**. Formulário: nome, descrição, imagem, ordem de exibição, publicado/desativado. Campos antigos (`title`, `details`, `detailImage`, `subtitle`, `social`, `coverImage`, etc.) não são apagados. `servicesComplete` é habilitado quando há serviços salvos; serviços desativados permanecem no CMS mas não aparecem publicamente.

## Equipe

Cards com foto, nome, cargo, biografia, ordem, estado, cadastrar, editar e excluir. Não há pessoas inventadas. Campos adicionais como `social`, `stars`, `especialidades`, `short`, `apresentacao`, `nome`, `foto`, `cargo`, `biografia` já presentes são preservados. Foto usa upload para `site-assets/team` ou imagem já armazenada.

## Avaliações

Lista real, não inventada. Adicionar, editar, excluir, publicar/desativar. Campos: nome, texto, nota de 0 a 5, imagem opcional, ordem. `nome`, `texto`, `nota`, `link`, `url`, `date`, `platform`, `order`, `id` e outros dados existentes são preservados quando houver. A renderização pública exibe imagem quando informada; nota e conteúdo são reais.

## Parceiros

Cards com logotipo, nome, link, ordem, status; adicionar, editar e remover. Logotipo aceita upload. Link opcional, quando informado, deve usar `http://` ou `https://`. `placements`, `description`, `descricao`, `link`, `id` e campos adicionais permanecem. `order`, `active`, `url`, `logo`, `name`. `renderPartners` mostra apenas parceiros ativos e preserva proporção; ordem define exibição. Os clones de movimento público não representam registros duplicados no Supabase.

## Conteúdo do Site

Área **CONTEÚDO DO SITE**, com abas **Textos** e **Imagens**, nunca misturando os dois tipos.

### Organização e pesquisa

- Páginas reais verificadas: `index.html`, `servicos.html`, `galeria.html`, `equipe.html`, `avaliacoes.html`, `localizacao.html`, `contato.html`, `tour360.html`.
- Inventário carregado por página e seção; grupos `Página › Seção`.
- Filtros por página, seção, nome e texto.
- Cada item mostra nome, localização real, tipo/finalidade, conteúdo atual, miniatura quando imagem e identificador estável (`key`).
- Chaves `data-cms`, `data-cms-text`, `data-cms-image`, `data-cms-key`, `id`, `page#id`, `page:type:index`, `page#id`, `page:image:index` reutilizadas quando já existem.
- IDs como `home_hero_title` não são impostos quando uma chave real já existe; o identificador gerado é `page` + seção + posição estável no DOM real, ou `page#id`, sem inventar elementos.

### Textos editáveis

- Títulos (`h1`–`h6`, `teamT`, `sT`, etc.).
- Subtítulos, frases, descrições, chamadas, `.kicker`, `.lede`, listas, botões e links reais.
- Textos institucionais, rodapé, cabeçalho, navegação e conteúdo público estático; conteúdo dinâmico já editável em sua área própria não é repetido.
- Fotografias da equipe, fotos da galeria, imagens/fotos da seção Equipe, avaliações, parceiros, serviços e logotipos já administrados não são duplicados; fotos da galeria permanecem em **Galeria**, equipe em **Equipe**, avaliações em **Avaliações**, parceiros em **Parceiros**, logo/favicon em **Configurações**, imagens de serviço em **Serviços**.
- Formulário: nome, localização, tipo/finalidade, identificador, texto atual, novo texto, pré-visualização, Salvar, Cancelar; campo curto para botões; texto maior para descrições; sem campos técnicos desnecessários.
- Persistência em `site_config.config.contentOverrides`, com `key` estável e valor em texto. Nada é gravado em `localStorage`.
- Site público reaplica `contentOverrides` ao carregar e ao salvar; `applyTextOverrides` reconhece `data-cms`, `data-cms-text`, `id`, `page#id`, `page:type`, `page#id`, `page:text`, `keyFor`, elementos `a`, `button`, títulos, `small`, `.kicker`, `.lede`, `.link-arrow`, `.team-summary-link`, `.team-more`, `.service-link`, `.header-cta`, `.brand-name`, `.header-cta`, `.footer`, `p`, `li`, `.btn`, `.admin-test-link`.
- `applyHeaderCta`, `applyNavigation`, `applyFooter`, `applyContacts`, `applyFooter`, `applySeo`, `renderServiceDetails`, `renderTeam`, `renderServices`, `renderReviews`, `renderPartners`, `renderGallery` continuam aplicando conteúdo em suas áreas, sem duplicação.

### Imagens editáveis

- Toda `img` real encontrada, exceto `.brand-mark`, `.logo-placement-slot`, `#panel`, `#login`, fotos da Equipe, imagens da Galeria, imagens de serviço, imagens de avaliações, logotipos de parceiros, modais/overlays e `.team-photo` em suas áreas próprias.
- Inventário **Imagens**: miniatura, nome, página, seção, finalidade, imagem atual, trocar imagem, pré-visualização, texto alternativo, Salvar, Cancelar.
- Upload `site-assets`, prefixo `content`, JPG/PNG/WebP/GIF/AVIF até 25 MB; validação `validateImageFile`; preview local antes de salvar; replacement usa `readImageValue` + `uploadImage`.
- Persistência em `site_config.config.imageOverrides`, `{ src, url, image, alt, original, hidden }`, `key` estável; nenhuma entrada original é apagada durante scan/edição; arquivos antigos no Storage não são excluídos.
- Site público reaplica `imageOverrides` a `img`; `applyImageOverrides`; remoção opcional `hidden`, `original`, `src`; `object-fit`/layout não são impostos pelo CMS total.

### Segurança

Somente `app_metadata.role === 'admin'`; `persistConfig` exige sessão admin; `saveCloudConfig`/`persistConfig` usam Supabase; RLS; permissões Supabase/Storage; `service_role` nunca no frontend. Conteúdo inventariado não altera conteúdo por scan; somente **Salvar** persiste; **Cancelar** fecha sem gravar.

## Configurações

Somente configurações com efeito real; preferências não conectadas não foram criadas.

### Identidade visual

- `name`
- `logo`
- `headerLogo` (opcional; fallback para `logo`)
- `favicon` (fallback existente para `logo`)
- `blue` cor principal
- `yellow` cor de destaque
- `customTheme.primary` / `customTheme.accent` sincronizados com as cores

Uploads aceitam JPG, PNG, WebP, GIF ou AVIF até 25 MB, formatos já suportados pelo site. A imagem original não é recortada nem deformada pelo painel. A proporção pública segue o componente.

### Estrutura do site

Checkboxes para seções reais da página inicial: abertura, intro, serviços, processo, espaço, Tour 360°, avaliações, localização, equipe, parceiros e CTA. Salva em `sections` preservando chaves extras. Não cria páginas novas nem remove conteúdo.

### Cabeçalho e navegação

- logo já incluída em Identidade visual; `headerLogo` e `logo`
- links `navigation` / `navLinks`, com texto, endereço, ordem, visível, nova aba; `navigation` é alimentado quando existe
- botão `headerButtonText`, `headerButtonLink`, `headerButtonVisible`
- contato `phone`, `email`, `insta`, `hours`, `addressBrief`, `address`, `addressMap`, `mapQuery`, `footer`, `footerText`
- `contactHours`, `addressMap`, `mapQuery`, `footerText`, `customTheme`, `versions`, `draft`, `published`, `contentOverrides`, `imageOverrides`, `services`, `team`, `partners`, `reviews`, `gallery`, `logoPlacements`, `pano`, `banner`, Tour 360° e todos os demais campos já gravados permanecem sem sobrescrita

Renderização pública `cms-public.js` aplica cabeçalho, navegação, rodapé, contatos, logo, favicon, identidade, SEO e seções preservadas; `site.js` aplica conteúdo principal. Páginas públicas leem novamente do Supabase ao carregar.

## Supabase real

- Tabela existente `site_config`, `id=main`, `config`, `updated_at`.
- `upsert({ id: 'main', config, updated_at }, { onConflict: 'id' })`.
- Configuração completa é lida novamente antes de salvar; mutações alteram somente os campos pedidos e preservam chaves desconhecidas.
- Bucket existente `site-assets`; uploads são arquivos novos, sem `upsert`, sem remoção e sem `service_role`.
- `active` controla publicação. `published` na galeria também é mantido sincronizado com `active`.
- Publicação significa salvar no Supabase; não é deploy. Produção não é alterada por esta implementação.
- RLS, permissões, auth, Storage, estrutura, dados, URLs e páginas públicas não são recriados nem apagados.

## Formulários

Campos com labels, obrigatórios, upload + prévia, Salvar, Cancelar, exclusão com confirmação, sucesso, erro, carregamento e `aria-live`. Escape/backdrop fecham quando não há operação em andamento. Save/cancel restauram somente o formulário, não revertem conteúdo já salvo no Supabase. Em erro, o registro anterior permanece; upload já enviado ao Storage pode permanecer como arquivo órfão, mas nenhum registro público é removido.

## Limpeza

Removidos do `index.html`: login antigo, `#panel`, menus antigos, grupos/submenus, Tour 360° administrativo extra, logotipos posicionáveis extra, backup extra, editor total extra, módulos antigos, markup e scripts `admin.js`/`visual-catalog.js` antigos. A referência `visual-catalog.js` foi removida. `assets/css/admin/admin.css` contém somente o visual novo. `assets/js/admin/admin.js` contém somente o CMS novo. Código público não é outro painel administrativo. Alterações anteriores e o CSS/JS antigos foram preservados em backup local temporário antes da reconstrução; nenhum dado Supabase foi removido.

## Testes e limites

A verificação local cobre sintaxe, renderização, seções, formulários, console e responsividade quando disponível. **Operações autenticadas reais no Supabase, upload real, RLS admin, publicação em produção e teste em dispositivos físicos só podem ser concluídos com credenciais administrativas e serviço disponível.** Nenhuma credencial `service_role`, dado sensível, registro, branch `main`, merge ou deploy é usado. Não apague nem recrie o Supabase para testar.

Problemas restantes conhecidos são reportados explicitamente na entrega; não se alega teste real sem credenciais nem conexão.
