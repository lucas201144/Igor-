# Igor Auto Elétrica — site institucional

Site institucional responsivo da Igor Auto Elétrica, em Parnamirim/RN.

## Estrutura
- `index.html`: página inicial pública.
- `adm.html`: painel administrativo simples e responsivo.
- `servicos.html`: página independente de serviços.
- `galeria.html`: carrossel de fotos e acesso à visita 360°.
- `avaliacoes.html`: abre o link de avaliações do Google configurado no painel.
- `localizacao.html`: mapa e rota para a oficina.
- `contato.html`: canais de atendimento.
- `assets/css/site.css`: estilos compartilhados.
- `assets/js/site.js`: lógica da página inicial, autenticação e painel.
- `assets/images/`: imagens estáticas do projeto.
- `components/`: trechos reutilizáveis de cabeçalho e rodapé para manutenção.

## Painel administrativo
Na página inicial, use **Área restrita** (`adm.html`) e entre com a conta de administrador do Supabase Auth. O painel permite administrar galeria, serviços, equipe, avaliações, parceiros e configurações do site, enviar imagens e publicar ou desativar conteúdo. A autorização exige `user.app_metadata.role === 'admin'`.

Os uploads dependem do bucket público `site-assets` e das políticas de Storage já configuradas no projeto Supabase. A configuração do site é gravada na tabela `site_config` (registro `id = main`). Não coloque chave `service_role` no frontend.

## Observações
- O carrossel e o link do Google leem as configurações públicas salvas em `site_config`.
- O Google não fornece automaticamente avaliações completas sem integração/API autorizada; esta implementação direciona o visitante ao link oficial configurado pelo administrador.
- A visita 360° depende do envio de uma foto panorâmica e da biblioteca Three.js.
- O projeto é estático e pode ser publicado pela integração GitHub/Vercel.
