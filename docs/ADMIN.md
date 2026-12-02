# ADM 2.0 — central administrativa

## Acesso

1. Servidor local: `python -m http.server 8123 --bind 127.0.0.1` na pasta do projeto.
2. Abra `http://127.0.0.1:8123/index.html`.
3. Clique em **Área restrita** (cabeçalho ou menu mobile).
4. Entre com uma conta Supabase cujo `user.app_metadata.role === 'admin'`.
5. O painel abre em tela cheia. A edição real continua no mesmo `#panel`/`site.js`.

Não existe mais `/admin/`: o admin paralelo foi removido para não duplicar autenticação,
formulários ou gravação.

## Estrutura

```
index.html
  #login                      (autenticação existente, intacta)
  #panel                      (painel em tela cheia)
    .admin-shell
      .admin-sidebar          marca IG/AE, 4 grupos de menu, recolher, drawer mobile
      .admin-main
        .admin-header         título do módulo + e-mail da sessão + "Ver site"
        .admin-content        11 <section class="admin-module" data-module="...">
        .admin-savebar        #msg, #close, #save
assets/css/admin/admin.css    visual do painel (escopo #panel/#login)
assets/js/admin/admin.js      navegação, dashboard, prévias, validação
assets/js/site.js             auth, openPanel, saveCloudConfig, uploadImage, apply
```

## Módulos

| Módulo | Conteúdo |
| --- | --- |
| Visão geral | contagens reais (serviços, equipe, parceiros, hotspots, galeria), estado do conteúdo com atalhos clicáveis, última publicação confirmada, **MAPA DO SITE** |
| Página inicial | nome, logo, banner, título, texto, botão, remoção do banner, prévia da imagem atual e prévia local do arquivo selecionado |
| Serviços | cards estruturados `Título`, `Descrição`, `Imagem`, `Ordem`, `Ativo`; imagem própria por serviço + prévia + restaurar/remover imagem + upload; remoção de serviço + fallback dos cinco padrões; `#fSvc` legado mantido sincronizado; `servicos.html` editorial própria |
| Equipe | textos, profissionais, upload de foto ou URL, estrelas manuais (não são reviews) |
| Avaliações | link real do Google + aviso sobre estrelas manuais |
| Parceiros | textos, empresas autorizadas, upload de logo ou URL |
| Galeria | upload múltiplo + gerenciamento das fotos publicadas: descrição, ordem e remoção |
| Tour 360° | pano equiretangular, opções, yaw/pitch/zoom, hotspots |
| Identidade visual | cor principal e cor de destaque, prévia e restauração das cores da marca, **GERENCIAR LOGOTIPOS** |
| Contatos | WhatsApp, Instagram, rodapé, endereço, links de teste |
| Configurações | textos das seções, visibilidade, animações, SEO e backup JSON da configuração |

## Comportamentos reais

- **ONDE APARECE NO SITE** em toda configuração editável: página, seção, identificador real, prévia, `VISUALIZAR NO SITE`, `EDITAR ESTA SEÇÃO`, `PRÉ-VISUALIZAR`, `Voltar para edição`; destaque temporário `.is-adm-target`.
- **MAPA DO SITE**: Cabeçalho, Banner principal, Sobre a empresa, Serviços, Equipe, Avaliações, Parceiros, Galeria, Tour 360°, Contato, Localização, Rodapé; sem atalho para página inexistente.
- Navegação instantânea sem recarregar; item ativo com `aria-current="page"`.
- Menu organizado em quatro grupos: Principal, Conteúdo, Mídia e Configuração.
- Cada módulo tem um título próprio visível (ex.: “Catálogo de serviços”, “Equipe e profissionais”) e a aba do navegador acompanha o módulo atual, voltando ao título do site ao fechar o painel.
- Sidebar recolhível no desktop (estado em `localStorage`).
- No celular: drawer com backdrop, botão de fechar, `Esc` e fechamento ao navegar.
- Validação antes de salvar: nome obrigatório, WhatsApp 10–13 dígitos, zoom mín. < máx.,
  linhas de serviço com título e arquivos de imagem permitidos.
- Exclusão de profissional/parceiro/hotspot pede confirmação.
- Galeria publicada: editar descrição, mover com ◀/▶ e remover com confirmação. A remoção tira a foto do site, mas não apaga o arquivo do Storage.
- Novas fotos da galeria são somadas às publicadas; após salvar, a prévia é atualizada com o que foi confirmado no Supabase.
- Equipe e parceiros aceitam URL ou upload de imagem. O upload substitui a URL do campo ao salvar.
- Serviços: a lista salva é a fonte da verdade. Se ficar vazia, os cinco serviços padrão voltam como proteção.
- Identidade visual: “Restaurar cores da marca” repõe os valores padrão no formulário; nada muda no site antes de salvar.
- **GERENCIAR LOGOTIPOS**: PNG transparente/WebP transparente, preview, proporção intacta, `object-fit:contain`, sem fundo/corte/deformação; posições reais Cabeçalho/Rodapé/Banner/Seção Sobre/Seção Serviços/Seção Parceiros/Seção personalizada; múltiplas posições independentes; `size`, `maxWidth`, `maxHeight`, `alignX`, `alignY`, `offsetX`, `offsetY`, `margin`, `spacing`, `showDesktop`, `showMobile`, `active`; arrastar prévia; duplicar; remover; desfazer; salvar `cfg.logoPlacements`; `kind="logo-placement"`; não substitui `cfg.logo`, parceiros, serviços nem imagem original.
- Configurações: “Baixar backup (.json)” exporta textos, listas e URLs da última configuração carregada. As imagens continuam no Storage.
- Página inicial mostra a imagem publicada do logo/banner e a prévia local do arquivo selecionado antes de salvar.
- Upload aceita JPG, PNG, WebP, GIF ou AVIF até 25 MB; o Tour 360° aceita apenas JPG, PNG ou WebP em proporção 2:1.
- Mensagens de sucesso/erro com cor adequada e `aria-live`.
- `prefers-reduced-motion` remove animações/transições.

## O que NÃO mudou

- `user.app_metadata.role === 'admin'` e o fluxo de login.
- `saveCloudConfig`, `uploadImage`, `apply`, `#cfg`, `site_config` e `site-assets`.
- IDs de todos os campos (`#f*`, `#sec*`, `#teamAdmin`, `#partnersAdmin`, `#hotspotsAdmin`).
- RLS, banco e bucket.
- Nada foi publicado em produção.

## Testes executados (2026-12-02)

Chrome headless via CDP em `127.0.0.1:8123`, viewport 1440×1000 e 390×844:

- 11 módulos, 11 itens de menu em 4 grupos, um ativo por vez; navegação por todos.
- Títulos profissionais visíveis nos 11 módulos e título da aba sincronizado.
- Sidebar recolhe/expande; drawer abre/fecha por botão, backdrop e navegação.
- Zero overflow horizontal no desktop e no mobile.
- Zero exceções de runtime e zero erros de console.
- 61/61 verificações de desktop e 11/11 de mobile no auditor do painel.
- Estatísticas preenchidas a partir do CMS; estado do conteúdo navega para o módulo correspondente.
- Galeria: 3 fotos renderizadas; descrição editada, ordem alterada e foto removida foram gravadas no objeto salvo; nova foto foi somada e a prévia atualizou após o salvamento.
- Equipe e parceiros: arquivo inválido recusado; upload simulado preencheu a URL e o objeto salvo.
- Serviços: remoção de linha refletiu 3 cartões; lista vazia restaurou os 5 serviços padrão.
- Identidade visual: restauração repôs `#0B2035` e `#F2A51A`.
- Backup: JSON gerado com `app`, `version`, `config`, galeria e equipe.
- Tour 360°: canvas 1158×560, pano 1774×887 carregado, overlay de carregamento oculto e sem erros.
- Smoke test do site público: painel fechado, 5 serviços renderizados, login abre/fecha, sem overflow e sem erros de console.
- Screenshots em `docs/screenshots/`.

**Não testado:** gravação real no Supabase, RLS, upload real, sessão admin real e deploy.
Esses itens dependem de credenciais do proprietário e não foram simulados.
