# Igor Auto Elétrica — site

Branch de desenvolvimento e validação: `redesign/phase-1-premium-site`.

## Estrutura

- `index.html`: página inicial.
- `servicos.html`, `oficina.html`, `localizacao.html`, `contato.html`: páginas públicas independentes.
- `admin/`: acesso e painel administrativo.
- `assets/css/`: estilos compartilhados e estilos do painel.
- `assets/js/`: lógica pública, painel e autenticação.
- `supabase/migrations/`: histórico SQL do banco.
- `robots.txt` e `sitemap.xml`: arquivos de indexação.

Os endereços das páginas públicas foram mantidos na raiz para preservar URLs e links já utilizados. Recursos compartilhados e recursos administrativos ficam separados em `assets/`.

## Funcionalidades existentes no código

- Conteúdo e serviços carregados de `site_config`.
- Temas visuais configuráveis.
- Painel com autenticação Supabase, edição de textos, serviços, dados comerciais, temas, mascote, avaliações e mídias.
- Upload de logo, banner, galeria e imagem panorâmica 360° para o bucket `site-assets`.
- Visualização panorâmica 360° com Three.js.
- Galeria de fotos cadastradas no painel.
- Link externo para avaliações públicas do Google.

Observação: o espaço de galeria atual exibe as imagens cadastradas; o carrossel automático na página inicial ainda precisa ser implementado e validado. A nota e a quantidade de avaliações são campos manuais e só devem ser preenchidos após conferência da ficha pública do Google. O site não importa automaticamente comentários do Google.

## Supabase e acesso administrativo

O frontend está configurado para o projeto Supabase ativo usado nesta versão. A chave publishable pode ser usada no navegador; nunca adicionar uma chave `service_role` ao frontend.

Antes da publicação:
1. Confirmar no painel Supabase que a tabela `site_config` e o bucket público `site-assets` estão ativos e com as políticas esperadas.
2. Criar e autorizar a conta administrativa no Supabase Auth, atribuindo o papel exigido pelas políticas RLS.
3. Testar login, leitura e gravação de configurações e upload de imagens.
4. Não publicar credenciais privadas nem compartilhar senhas no repositório.

## Fluxo de publicação

1. Validar esta branch em um deployment Preview da Vercel.
2. Testar todas as páginas, navegação, links de WhatsApp, formulário, responsividade, painel e uploads.
3. Conferir os dados comerciais e as mídias reais com o responsável pela oficina.
4. Somente depois da aprovação explícita, integrar a branch e publicar em produção.

A branch de desenvolvimento não deve alterar a produção por conta própria.
