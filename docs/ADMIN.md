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
| Visão geral | contagens reais (serviços, equipe, parceiros, hotspots, galeria) + atalhos |
| Página inicial | nome, logo, banner, título, texto, botão |
| Serviços | lista `Título \| Descrição` + prévia ao vivo |
| Equipe | textos, profissionais, estrelas manuais (não são reviews) |
| Avaliações | link real do Google + aviso sobre estrelas manuais |
| Parceiros | textos, empresas autorizadas |
| Galeria | upload múltiplo + prévia das fotos publicadas |
| Tour 360° | pano equiretangular, opções, yaw/pitch/zoom, hotspots |
| Identidade visual | cor principal e cor de destaque + prévia |
| Contatos | WhatsApp, Instagram, rodapé, endereço, links de teste |
| Configurações | textos das seções, visibilidade, animações, SEO |

## Comportamentos reais

- Navegação instantânea sem recarregar; item ativo com `aria-current="page"`.
- Menu organizado em quatro grupos: Principal, Conteúdo, Mídia e Configuração.
- Cada módulo tem um título próprio visível (ex.: “Catálogo de serviços”, “Equipe e profissionais”) e a aba do navegador acompanha o módulo atual, voltando ao título do site ao fechar o painel.
- Sidebar recolhível no desktop (estado em `localStorage`).
- No celular: drawer com backdrop, botão de fechar, `Esc` e fechamento ao navegar.
- Validação antes de salvar: nome obrigatório, WhatsApp 10–13 dígitos, zoom mín. < máx.,
  linhas de serviço com título.
- Exclusão de profissional/parceiro/hotspot pede confirmação.
- Upload recusa arquivo que não seja imagem.
- Mensagens de sucesso/erro com cor adequada e `aria-live`.
- `prefers-reduced-motion` remove animações/transições.

## O que NÃO mudou

- `user.app_metadata.role === 'admin'` e o fluxo de login.
- `saveCloudConfig`, `uploadImage`, `apply`, `#cfg`, `site_config` e `site-assets`.
- IDs de todos os campos (`#f*`, `#sec*`, `#teamAdmin`, `#partnersAdmin`, `#hotspotsAdmin`).
- RLS, banco e bucket.
- Nada foi publicado em produção.

## Testes executados (2026-12-01)

Chrome headless via CDP em `127.0.0.1:8123`, viewport 1440×1000 e 390×844:

- 11 módulos, 11 itens de menu em 4 grupos, um ativo por vez; navegação por todos.
- Títulos profissionais visíveis nos 11 módulos e título da aba sincronizado.
- Sidebar recolhe/expande; drawer abre/fecha por botão, backdrop e navegação.
- Zero overflow horizontal no desktop e no mobile.
- Zero exceções de runtime e zero erros de console.
- Estatísticas preenchidas a partir do CMS.
- Prévia de serviços, prévia de cor, link de WhatsApp.
- Validação bloqueia nome vazio; arquivo não-imagem é recusado.
- Confirmação de exclusão: cancelar preserva, confirmar remove.
- Screenshots em `docs/screenshots/`.

**Não testado:** gravação real no Supabase, RLS, upload real, sessão admin real e deploy.
Esses itens dependem de credenciais do proprietário e não foram simulados.
