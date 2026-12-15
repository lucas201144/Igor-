# Arquitetura front-end

Site estático (HTML + CSS + JavaScript, sem build) com conteúdo dinâmico no Supabase.
Este documento descreve responsabilidades e ordem de carregamento.

## Estrutura

```
index.html ... tour360.html   Páginas públicas
adm.html                     Painel administrativo (CMS)
components/                  Parciais de referência (não são carregadas em runtime)
assets/css/
  site.css                   Sistema visual: tokens, base, tipografia, componentes, páginas, responsivo
  enhancements.css           Acabamento e movimento: splash, rolagem, camada premium, ponteiro,
                             movimento editorial e acabamento mobile (carregado após site.css)
  admin/admin.css            Identidade própria do painel administrativo
assets/fonts/                Manrope e Instrument Serif (woff2, subset latino, auto-hospedadas)
assets/images/               Imagens estáticas do projeto
assets/js/
  motion-pro.js              Movimento do site (ponteiro + editorial)
  motion.js                  Revelação por rolagem, scrollytelling, lightbox, menu
  splash.js                  Entrada do site (uma vez por aba)
  site.js                    Configuração, conteúdo, painel legado e integrações do site
  cms-public.js              Aplicação do conteúdo público vindo do Supabase
  cms-keys.js                Identificadores estáveis do CMS
  admin/admin.js             Painel administrativo
  admin/cms-images.js        Validação, prévia e metadados de mídia
docs/                        Documentação
```

## Fontes

Manrope e Instrument Serif são servidas pelo próprio site (subset latino, woff2),
com `@font-face` no topo de `site.css` e `preload` no `<head>` das páginas.
Isso elimina a dependência do Google Fonts, reduz requisições externas e evita a
troca tardia de fonte. O painel administrativo mantém a fonte Inter.

## Ordem de carregamento (páginas públicas)

1. `splash.js` — camada de entrada; espera os sinais `igor:cms-ready`.
2. `cms-keys.js` → `cms-public.js` (quando a página usa conteúdo público).
3. `site.js` (início, equipe, avaliações, tour 360°).
4. `motion.js` → `motion-pro.js` (movimento).

`cms-public.js` e `site.js` publicam o evento `igor:cms-ready` quando terminam de
aplicar a configuração; a splash usa esse evento para sair no momento certo.

## Sistema de movimento

`motion-pro.js` tem dois módulos independentes:

- **A. Ponteiro (mouse, sem movimento reduzido):** cursor próprio, brilho e
  inclinação dos cartões, borda luminosa, botões magnéticos, luz do hero e
  parallax. Um único listener `pointermove` alimenta todos os efeitos; cada
  tarefa visual roda em um `requestAnimationFrame` e o loop do cursor para
  sozinho quando o ponteiro fica parado.
- **B. Editorial (todas as telas):** revelação de texto com máscara, faixa
  horizontal de serviços no desktop, esqueletos apenas durante carregamento
  real, entrada de imagens e revelação do rodapé. Usa `IntersectionObserver`
  e respeita `prefers-reduced-motion` e `data-motion="off"`.

`motion.js` cuida das animações ligadas à navegação (reveal por rolagem,
scrollytelling da narrativa, menu móvel e lightbox da galeria).

### Ciclo de vida e controle

- **Um único loop de `requestAnimationFrame`** agenda cursor, brilho, inclinação e
  botões magnéticos; tarefas são deduplicadas por função.
- **Intensidade configurável:** `--motion-intensity` (0 a 2, definida pelo painel)
  escala inclinação, magnetismo, parallax do hero e das imagens. É lida uma vez e
  atualizada no evento `igor:motion`, nunca a cada frame.
- **Pausa fora da tela:** seções observadas recebem `is-offscreen`, que pausa
  animações contínuas (marquee, gradientes, halo do CTA, indicador do hero).
- **Aba oculta:** `html.is-hidden` pausa as mesmas animações via `visibilitychange`.
- **Desligamento ao vivo:** `data-motion="off"` (painel) esconde o cursor próprio,
  limpa variáveis pendentes e desativa as animações.
- **Toque:** efeitos de mouse não são iniciados; cartões recebem apenas resposta
  de pressão.

## Tokens de design (`:root` de `site.css`)

- **Cor**: `--navy`, `--navy-deep`, `--navy-soft`, `--navy-line`, `--paper`, `--paper-2`,
  `--paper-3`, `--amber`, `--amber-soft`, `--amber-ink`, `--on-amber`, `--ink`,
  `--ink-soft`, `--muted`, `--muted-dark`, `--line`, `--line-dark`.
- **Tipografia**: `--font-sans` (Manrope) e `--font-serif` (Instrument Serif).
- **Forma e profundidade**: `--radius`, `--radius-lg`, `--shadow-sm/md/lg`.
- **Layout**: `--wrap` (largura máxima) e `--gutter` (margem lateral fluida).
- **Movimento**: `--ease`, `--ease-soft`; em `enhancements.css`, `--ease-fluid`.
- **Camadas (`z-index`)**: `--z-header`, `--z-backtop`, `--z-wa`, `--z-progress`,
  `--z-lightbox`, `--z-splash`, `--z-grain`, `--z-cursor`.

Use os tokens em vez de valores soltos. O painel administrativo tem seus próprios
tokens em `admin.css`.

## Regras

- Respeitar `prefers-reduced-motion` e o controle global `data-motion="off"`.
- Efeitos exclusivos de mouse só com `(hover: hover) and (pointer: fine)`.
- Animar `transform` e `opacity`; nunca medir layout dentro de um loop de escrita.
- O painel administrativo usa apenas `admin.css` e os scripts de `assets/js/admin/`.
- Não carregar `admin.css` nas páginas públicas.
