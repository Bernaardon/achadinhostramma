# Site de achadinhos (Mercado Livre) — versão A escura

Site estático, rápido e sem servidor: 42 páginas prontas em HTML, geradas por `scripts/build.mjs`.
Preto + verde-limão + creme, Archivo (títulos) + Inter (texto), no padrão Tramma (palavra gigante, vidro, ponto + linha, faixa de números, rodapé com nome gigante).

## Abrir a prévia no seu computador
1. Instale o Node 20 ou mais novo.
2. Na pasta do site: `npm install` e depois `npm run previa`.
3. Abra http://127.0.0.1:4660

## Onde mexer
| O quê | Arquivo |
|---|---|
| Nome do site, link do grupo de WhatsApp, domínio, e-mail, redes, data dos preços, linha do rodapé, Google Analytics | `src/config.mjs` |
| Produtos (nome, preço, link de afiliado, selo, foto, descrição, novo, destaque) | `src/produtos.json` |
| Visual (cores, tamanhos, celular) | `src/css/site.css` |
| Animações, filtros, menu | `src/js/site.js` |
| Páginas e textos | `scripts/build.mjs` |
| Fotos originais | `fonte-img/recorte/` (o build gera WebP em 2 tamanhos) |

Para trocar um preço: edite `preco` no `src/produtos.json` e `dataPrecos` no `src/config.mjs`, rode `npm run build`.
Para pôr um produto novo: copie um bloco no `produtos.json`, ponha a foto em `fonte-img/recorte/<id>.jpg` e use esse id em `foto`.

## Páginas
Início · Todos os achados (busca, categoria, tipo, preço, ordem) · Casa e cozinha · Beleza · Até R$ 30 · Presentes até R$ 50 · Novidades · 30 páginas de produto (`/achado/<nome>/`) · Como comprar · Sobre · Contato · Privacidade · 404.

## Página inicial
1. Hero em carrossel (8 telas: marca, produtos com preço e promoções), passa sozinho, com setas, bolinhas e arraste. A altura acompanha a tela, para caber inteira no notebook.
2. Faixa "1 Escolha, 2 Toque em Comprar, 3 Finalize no Mercado Livre".
3. Categorias em grade (todas à vista: 4 por linha no computador, 2 no celular).
4. Carrossel "Em destaque", os que mais vendem, banners, casa e cozinha, até R$ 30, beleza, novidades, confiança, dúvidas, grupo do WhatsApp e rodapé.

## Publicação
- Domínio: https://achadinhostramma.com.br (e www), ligado ao projeto `achadinhos-tramma` do Cloudflare Pages (envio direto). Endereço reserva: https://achadinhos-tramma.pages.dev.
- Para atualizar: `npm install`, `npm run build`, compacte o conteúdo de `dist/` em .zip e, no painel da Cloudflare, abra o projeto e use "Criar implantação". Ou, com o Wrangler: `npx wrangler pages deploy dist --project-name achadinhos-tramma`.
- `public/_headers` deixa o endereço .pages.dev fora do Google; o domínio próprio fica liberado.

## Links curtos (`_redirects`)
`/grupo` (WhatsApp), `/whatsapp`, `/todos`, `/p/1` a `/p/30` (vai direto para a página do produto; bom para bio e vídeo).

## Publicar (só com o seu sim)
**Cloudflare Workers (recomendado, plano grátis permite uso comercial):** suba a pasta num repositório privado no GitHub (pelo GitHub Desktop). No painel da Cloudflare: Workers & Pages > Create > Import a repository. Build `npm run build`, deploy `npx wrangler deploy`, variável `NODE_VERSION=22`. O `wrangler.jsonc` já está pronto.
**Vercel:** também funciona (`vercel.json` pronto), mas o plano grátis da Vercel não permite uso comercial.

Antes de publicar: ver `PENDENCIAS.md`.
