# Igor Auto Elétrica — site institucional

Site institucional responsivo da Igor Auto Elétrica, em Parnamirim/RN.

## Estrutura
- `index.html`: página inicial pública.
- `servicos.html`, `galeria.html`, `equipe.html`, `avaliacoes.html`, `contato.html`, `localizacao.html`, `tour360.html`: páginas públicas independentes.
- `adm.html`: painel administrativo responsivo (CMS).
- `assets/css/site.css`: sistema visual (tokens, base, componentes, páginas e responsivo).
- `assets/css/enhancements.css`: acabamento, movimento e interações, carregado após o `site.css`.
- `assets/css/admin/admin.css`: identidade própria do painel administrativo.
- `assets/js/motion-pro.js`: movimento do site (interações de ponteiro e movimento editorial).
- `assets/js/motion.js`: revelação por rolagem, narrativa, menu móvel e lightbox.
- `assets/js/splash.js`: entrada do site.
- `assets/js/site.js`: configuração, conteúdo e integrações das páginas públicas.
- `assets/js/cms-public.js` e `assets/js/cms-keys.js`: conteúdo público vindo do Supabase.
- `assets/js/admin/`: lógica do painel administrativo.
- `assets/fonts/`: Manrope e Instrument Serif auto-hospedadas.
- `assets/images/`: imagens estáticas do projeto.
- `components/`: trechos de referência de cabeçalho e rodapé.
- `docs/`: documentação (inclui `docs/ARQUITETURA-FRONTEND.md`).

## Painel administrativo
Na página inicial, use **Área restrita** (`adm.html`) e entre com a conta de administrador do Supabase Auth. O painel permite administrar galeria, serviços, equipe, avaliações, parceiros e configurações do site, enviar imagens e publicar ou desativar conteúdo. A autorização exige `user.app_metadata.role === 'admin'`.

Os uploads dependem do bucket público `site-assets` e das políticas de Storage já configuradas no projeto Supabase. A configuração do site é gravada na tabela `site_config` (registro `id = main`). Não coloque chave `service_role` no frontend.

## Observações
- O carrossel e o link do Google leem as configurações públicas salvas em `site_config`.
- O Google não fornece automaticamente avaliações completas sem integração/API autorizada; esta implementação direciona o visitante ao link oficial configurado pelo administrador.
- A visita 360° depende do envio de uma foto panorâmica equiretangular pelo painel administrativo.
- O projeto é estático e pode ser publicado pela integração GitHub/Vercel.
