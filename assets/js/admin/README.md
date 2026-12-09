# Admin — arquitetura simples

Página administrativa: `adm.html`. Não existe outro painel, nem painel escondido em `index.html`.

## Estrutura

- `assets/js/admin/admin.js` — autenticação, CRUD, uploads, formulários, modais, mensagens e renderização.
- `assets/css/admin/admin.css` — visual exclusivo do painel, responsivo.
- `assets/js/site.js` + `assets/js/cms-public.js` — renderização pública; não contêm uma segunda interface administrativa ativa.

## Menu

1. Visão geral
2. Galeria
3. Serviços
4. Equipe
5. Avaliações
6. Parceiros
7. Conteúdo do Site
8. Configurações
9. Sair

Sem submenus. A sidebar recolhe no computador e abre como menu compacto no celular.

## Conteúdo do Site

Inventário real de textos e imagens públicos, organizado por página e seção; abas **Textos** / **Imagens**; filtros por página, seção e pesquisa; identificação, localização, tipo, finalidade, conteúdo atual, miniatura e prévia; edição em modal com Salvar/Cancelar, erro/sucesso/carregamento; upload com preview e replacement.

Páginas verificadas: `index.html`, `servicos.html`, `galeria.html`, `equipe.html`, `avaliacoes.html`, `localizacao.html`, `contato.html`, `tour360.html`.

Áreas já editáveis não são duplicadas: Equipe, Galeria, Avaliações, Parceiros, Serviços, logo/favicon/cores e imagens específicas de serviço. Persistência `site_config.contentOverrides`, `site_config.imageOverrides`, chaves estáveis; `site-assets/content`; Supabase + RLS; sem `localStorage`.

## Dados preservados

- Tabela `site_config`, registro `id = 'main'`, coluna `config` (JSON/JSONB); todo o conteúdo desconhecido é lido e devolvido sem apagar chaves.
- Bucket `site-assets`; uploads não removem arquivos já enviados ao remover registros.
- Autenticação Supabase existente; exige `user.app_metadata.role === 'admin'`.
- RLS, permissões, estrutura de dados, URLs públicas e páginas públicas permanecem.
- Nenhuma informação inventada, `service_role`, `localStorage`, dados fictícios ou persistência paralela.

## Entidades e campos

- **Galeria:** imagem, nome, descrição, ordem, publicado/desativado.
- **Serviços:** imagem, nome, descrição, ordem, publicado/desativado. Campos adicionais já existentes são preservados.
- **Equipe:** foto, nome, cargo, biografia, ordem, status. Campos adicionais já existentes são preservados.
- **Avaliações:** nome, texto, nota 0–5, imagem opcional, ordem, status. Só conteúdo real; nada é inventado.
- **Parceiros:** logotipo, nome, link, ordem, status. Campos adicionais já existentes são preservados.

## Configurações

- Identidade: nome, logo, logo do cabeçalho, favicon, cor principal, cor de destaque.
- Estrutura: visibilidade das seções reais da página inicial.
- Cabeçalho e navegação: links, ordem, visibilidade, nova aba, botão, link do botão, visibilidade do botão.
- Contato: WhatsApp, e-mail, Instagram, horários, endereço, localização curta, busca do mapa, rodapé.

Campos já armazenados no Supabase que não fazem parte deste formulário permanecem intactos.

## Formulários

Todos usam o mesmo padrão: campos identificados, upload com prévia, Salvar, Cancelar, confirmação de exclusão, mensagem de sucesso/erro, carregamento, modais para operações simples e validação. Operações só informam sucesso após confirmação do Supabase.

## Testes locais

```bash
python -m http.server 8123 --bind 127.0.0.1
```

Abra `http://127.0.0.1:8123/adm.html`. Não é necessário conhecimento técnico no uso normal.
