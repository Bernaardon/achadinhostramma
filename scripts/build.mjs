// Gera o site estático em dist/ (uma pasta com index.html por página).
// Uso: npm run build            -> site para publicar (Cloudflare Workers ou Vercel)
//      PREVIA=1 npm run build   -> links apontam para .../index.html (para abrir sem servidor)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { site, subcategorias } from '../src/config.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');
const PREVIA = process.env.PREVIA === '1';
const produtos = JSON.parse(await fs.readFile(path.join(raiz, 'src/produtos.json'), 'utf8'));
await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(dist, { recursive: true });

// ---------- utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => 'R$ ' + v.toFixed(2).replace('.', ',');
const precoHTML = v => `<span class="preco num"><small>R$</small>${v.toFixed(2).replace('.', ',')}</span>`;
const nomeSite = site.nome || 'Achados';
const porId = Object.fromEntries(produtos.map(p => [p.id, p]));
const vendidos = s => { const m = s.match(/\+(\d+)\s*mil/); return m ? Number(m[1]) * 1000 : 0; };
const minPreco = l => Math.min(...l.map(p => p.preco));
const zap = site.whatsappGrupo;

let prof = 0; // profundidade da página atual
let ABS = false; // 404: links a partir da raiz (a página aparece em qualquer endereço)
const u = (to = '') => {
  if (/^(https?:|#|mailto:)/.test(to)) return to;
  const [p, h] = to.split('#');
  let alvo = p;
  if (PREVIA && (alvo === '' || alvo.endsWith('/') || alvo.includes('/?'))) alvo = alvo.replace(/\/(\?|$)/, '/index.html$1') || 'index.html';
  const pre = ABS ? '/' : '../'.repeat(prof);
  return (pre + alvo || './') + (h ? '#' + h : '');
};
const a = (rel) => u(rel); // atalho para arquivos (css, js, img)

const ic = {
  seta: '<svg class="seta" aria-hidden="true" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 10L10 4M5 4h5v5"/></svg>',
  esq: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3L5 8l5 5"/></svg>',
  dir: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3l5 5-5 5"/></svg>',
  busca: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="5.5"/><path d="M12.2 12.2L16 16"/></svg>',
  menu: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6h14M2 12h14"/></svg>',
  x: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4l10 10M14 4L4 14"/></svg>',
  zap: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.5c0 3.5 2.6 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1.2-.5-2.3-1.6-2.8-2.8l.9-1-1-2z" stroke-linejoin="round"/></svg>',
  filtro: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 4h12M4.5 8h7M7 12h2"/></svg>',
  escudo: '<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 3l9 3.5v7c0 5.6-3.8 9.7-9 11.5-5.2-1.8-9-5.9-9-11.5v-7z"/><path d="M9.5 14l3 3 6-6.5"/></svg>',
  caminhao: '<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 7.5h14v11h-14zM16.5 11h5l3.5 4v3.5h-8.5"/><circle cx="7.5" cy="20" r="2.2"/><circle cx="20.5" cy="20" r="2.2"/></svg>',
  etiqueta: '<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 14.5V4h10.5l10.5 10.5-10 10z"/><circle cx="9" cy="9.5" r="1.8"/></svg>',
  lupa: '<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="7.5"/><path d="M17.5 17.5L24 24"/><path d="M9 12h6M12 9v6"/></svg>',
};

// ---------- imagens ----------
const fotoIdx = {}; // id da foto -> { w, h, larguras }
async function imagens() {
  const out = path.join(dist, 'img');
  await fs.mkdir(out, { recursive: true });
  const ids = new Set([...produtos.map(p => p.foto), 'e6376767', '7adf90ff', 'c88303fa']);
  for (const id of ids) {
    const src = path.join(raiz, 'fonte-img/recorte', id + '.jpg');
    const meta = await sharp(src).metadata();
    const larg = [400, 800].filter(w => w < meta.width);
    larg.push(meta.width);
    const unicas = [...new Set(larg)];
    for (const w of unicas) await sharp(src).resize({ width: w }).webp({ quality: 82 }).toFile(path.join(out, `${id}-${w}.webp`));
    fotoIdx[id] = { w: meta.width, h: meta.height, larg: unicas };
  }
}
await imagens();
const img = (id, alt, { sizes = '(max-width: 767px) 50vw, 25vw', classe = '', prioridade = false } = {}) => {
  const f = fotoIdx[id];
  const srcset = f.larg.map(w => `${a('img/' + id + '-' + w + '.webp')} ${w}w`).join(', ');
  const src = a('img/' + id + '-' + f.larg[Math.min(1, f.larg.length - 1)] + '.webp');
  return `<img src="${src}" srcset="${srcset}" sizes="${sizes}" width="${f.w}" height="${f.h}" alt="${esc(alt)}"${classe ? ` class="${classe}"` : ''} ${prioridade ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'} decoding="async">`;
};

// ---------- peças ----------
const linkML = (p, classe, rotulo = 'Comprar') =>
  `<a class="${classe}" href="${esc(p.link)}" target="_blank" rel="sponsored nofollow noopener" aria-label="${esc('Comprar ' + p.nome + ' no Mercado Livre')}" data-ml="${p.id}">${rotulo} ${ic.seta}</a>`;

const card = (p, { grande = false, extra = '', sizes } = {}) => `
<article class="card${grande ? ' grande' : ''}${extra}" data-p="${p.preco}" data-cat="${p.categoria}" data-sub="${p.sub}" data-i="${p.id}" data-busca="${esc(p.nome + ' ' + p.nomeCompleto + ' ' + subcategorias[p.sub].nome)}">
  <a class="card-link" href="${u('achado/' + p.slug + '/')}">
    <div class="card-foto${p.fundo === 'branco' ? ' branco' : ''}">
      <span class="selo">${esc(p.selo)}</span>${p.novo ? '<span class="selo novo">Novo</span>' : ''}
      ${img(p.foto, p.nomeCompleto, { sizes: sizes || (grande ? '(max-width: 767px) 72vw, 30vw' : '(max-width: 767px) 50vw, (max-width: 1180px) 33vw, 25vw') })}
    </div>
    <div class="card-info">
      <span class="sub">${esc(subcategorias[p.sub].nome)}</span>
      <h3>${esc(p.nome)}</h3>
    </div>
  </a>
  <div class="card-pe">${precoHTML(p.preco)}${linkML(p, 'comprar')}</div>
</article>`;

const marca = () => `<a class="marca" href="${u('')}" aria-label="Página inicial">${site.nome ? `<b>${esc(site.nome.split(' ')[0])}${site.nome.includes(' ') ? ` <i>${esc(site.nome.split(' ').slice(1).join(' '))}</i>` : ''}</b>` : '<b class="sem-nome">NOME DO SITE</b>'}<small>${esc(site.lema)}</small></a>`;

const navItens = [
  ['', 'Início', ''],
  ['achados/', 'Todos os achados', ''],
  ['casa-e-cozinha/', 'Casa e cozinha', ''],
  ['beleza/', 'Beleza', ''],
  ['ate-30/', 'Até R$ 30', 'n-opc'],
  ['como-comprar/', 'Como comprar', 'n-opc'],
];

const zapBtn = (classe = 'btn btn-lime', texto = 'Entrar no grupo') => zap
  ? `<a class="${classe}" href="${esc(zap)}" target="_blank" rel="noopener">${ic.zap} ${texto}</a>`
  : `<a class="${classe}" href="${u('contato/')}#grupo">${ic.zap} ${texto} <span class="pend">link pendente</span></a>`;

const topo = (atual) => `
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
  <div class="wrap">
    ${marca()}
    <nav class="nav" aria-label="Principal">
      ${navItens.map(([h, t, c]) => `<a href="${u(h)}"${c ? ` class="${c}"` : ''}${atual === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
    </nav>
    <div class="topo-acoes">
      <a class="icone" href="${u('achados/')}#busca" aria-label="Buscar achados">${ic.busca}</a>
      ${zap ? `<a class="btn btn-linha btn-zap" href="${esc(zap)}" target="_blank" rel="noopener">${ic.zap} Ofertas no WhatsApp</a>` : `<a class="btn btn-linha btn-zap" href="${u('contato/')}#grupo">${ic.zap} Ofertas no WhatsApp</a>`}
      <button class="icone menu-btn" type="button" data-menu aria-controls="gaveta" aria-expanded="false" aria-label="Abrir menu">${ic.menu}</button>
    </div>
  </div>
</header>
<div class="gaveta" id="gaveta" role="dialog" aria-modal="true" aria-label="Menu">
  <button class="icone gaveta-fechar" type="button" data-fecha aria-label="Fechar menu">${ic.x}</button>
  <nav aria-label="Menu do celular">
    ${navItens.map(([h, t]) => `<a href="${u(h)}">${t} <small aria-hidden="true">→</small></a>`).join('')}
    <a href="${u('novidades/')}">Novidades <small></small></a>
    <a href="${u('sobre/')}">Sobre o site <small></small></a>
  </nav>
  ${zapBtn('btn btn-lime btn-g btn-full', 'Receber ofertas no WhatsApp')}
</div>`;

const rodape = () => `
<footer class="rodape">
  <div class="wrap">
    <div class="rodape-cols">
      <div class="rodape-sobre">
        ${marca()}
        <p>Os mais vendidos de casa, cozinha e beleza do Mercado Livre, escolhidos e com o preço conferido. Você compra direto no Mercado Livre.</p>
        ${zapBtn('btn btn-lime', 'Ofertas no WhatsApp')}
      </div>
      <div><h4>Achados</h4><ul>
        <li><a href="${u('achados/')}">Todos os achados</a></li>
        <li><a href="${u('casa-e-cozinha/')}">Casa e cozinha</a></li>
        <li><a href="${u('beleza/')}">Beleza e cuidados</a></li>
        <li><a href="${u('ate-30/')}">Até R$ 30</a></li>
        <li><a href="${u('presentes-ate-50/')}">Presentes até R$ 50</a></li>
        <li><a href="${u('novidades/')}">Novidades</a></li>
      </ul></div>
      <div><h4>O site</h4><ul>
        <li><a href="${u('como-comprar/')}">Como comprar</a></li>
        <li><a href="${u('sobre/')}">Sobre</a></li>
        <li><a href="${u('contato/')}">Contato</a></li>
        <li><a href="${u('privacidade/')}">Privacidade</a></li>
      </ul></div>
      <div><h4>Siga</h4><ul>
        ${[['WhatsApp', zap], ['Instagram', site.instagram], ['TikTok', site.tiktok], ['Pinterest', site.pinterest]].filter(([, l]) => l).map(([t, l]) => `<li><a href="${esc(l)}" target="_blank" rel="noopener">${t}</a></li>`).join('') || `<li><a href="${u('contato/')}">Redes em breve</a></li>`}
      </ul></div>
    </div>
    <div class="rodape-pal gigante" data-cabe aria-hidden="true">${esc(site.palavra || 'ACHADOS')}<span>.</span></div>
    <div class="rodape-base">
      <span>${site.avisoRodape ? esc(site.avisoRodape) + ' ' : ''}Preços vistos no Mercado Livre em ${site.dataPrecos} e podem mudar.</span>
      <span>© 2026 ${esc(site.nome || 'Nome do site')}</span>
    </div>
  </div>
</footer>`;

const barraCel = (conteudo) => `<div class="barra" role="region" aria-label="Atalhos">${conteudo}</div>`;
const barraPadrao = () => barraCel(`<a class="btn btn-lime" href="${u('achados/')}">Ver todos os achados ${ic.seta}</a>${zap ? `<a class="icone" href="${esc(zap)}" target="_blank" rel="noopener" aria-label="Entrar no grupo de ofertas pelo WhatsApp">${ic.zap}</a>` : `<a class="icone" href="${u('contato/')}#grupo" aria-label="Grupo de ofertas no WhatsApp">${ic.zap}</a>`}`);

const pagina = ({ rota, titulo, descricao, corpo, atual = rota, barra = barraPadrao(), jsonld = [], abre = false, og = 'og.jpg', classeBody = '' }) => {
  prof = rota === '' ? 0 : rota.split('/').filter(Boolean).length;
  const canon = site.dominio ? site.dominio + '/' + rota : null;
  const tituloFull = titulo ? `${titulo} | ${nomeSite}` : `${nomeSite}: achados do Mercado Livre de casa, cozinha e beleza`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: nomeSite, ...(site.dominio ? { url: site.dominio + '/' } : {}) }, ...jsonld];
  const html = `<!doctype html>
<html lang="pt-BR" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(tituloFull)}</title>
<meta name="description" content="${esc(descricao)}">
<meta name="theme-color" content="#0b0b0c">
${canon ? `<link rel="canonical" href="${esc(canon)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${esc(nomeSite)}">
<meta property="og:title" content="${esc(tituloFull)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:image" content="${site.dominio ? esc(site.dominio + '/' + og) : a(og)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
${canon ? `<meta property="og:url" content="${esc(canon)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${a('favicon.svg')}" type="image/svg+xml">
<link rel="preload" href="${a('fonts/archivo-wdth.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${a('fonts/inter.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${a('css/site.css')}">
<script>(function(h){h.classList.remove('no-js');h.classList.add('js');${abre ? "try{if(!sessionStorage.getItem('abriu')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)h.classList.add('abrindo')}catch(e){}" : ''}})(document.documentElement)</script>
<script type="application/ld+json">${JSON.stringify(ld.length === 1 ? ld[0] : ld)}</script>
${site.gaId ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(site.gaId)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(site.gaId)}');document.addEventListener('click',function(e){var l=e.target.closest('[data-ml]');if(l)gtag('event','clique_mercado_livre',{produto:l.dataset.ml})})</script>` : ''}
</head>
<body class="${barra ? 'tem-barra ' : ''}${classeBody}">
${abre ? `<div class="abre" aria-hidden="true"><div class="abre-in"><div class="abre-pal">${esc(site.palavra)}<span style="color:var(--lime)">.</span></div><div class="abre-linha"></div><div class="abre-txt">Conferindo os preços de hoje</div></div></div>` : ''}
${topo(atual)}
<main id="conteudo">
${corpo}
</main>
${rodape()}
${barra || ''}
<script src="${a('js/gsap.min.js')}" defer></script>
<script src="${a('js/ScrollTrigger.min.js')}" defer></script>
<script src="${a('js/lenis.min.js')}" defer></script>
<script src="${a('js/site.js')}" defer></script>
</body>
</html>`;
  return { rota, html };
};

// ---------- dados derivados ----------
const casa = produtos.filter(p => p.categoria === 'casa');
const beleza = produtos.filter(p => p.categoria === 'beleza');
const novos = produtos.filter(p => p.novo);
const destaques = produtos.filter(p => p.destaque);
const ate30 = produtos.filter(p => p.preco <= 30).sort((x, y) => x.preco - y.preco);
const ate50 = produtos.filter(p => p.preco <= 50);
const ranking = [...produtos].filter(p => vendidos(p.selo)).sort((x, y) => vendidos(y.selo) - vendidos(x.selo) || x.id - y.id).slice(0, 6);
const subLista = Object.entries(subcategorias).map(([k, v]) => ({ k, ...v, itens: produtos.filter(p => p.sub === k) }));

const faqItens = [
  ['O preço daqui é o mesmo do Mercado Livre?', `Sim. O botão leva direto para o anúncio no Mercado Livre e você paga o preço que aparece lá. Conferimos cada preço em ${site.dataPrecos}; como o Mercado Livre muda preços e promoções durante o dia, vale sempre o valor mostrado no anúncio na hora da compra.`],
  ['Quem vende e quem entrega?', 'A compra, o pagamento, a entrega e a troca são feitos pelo Mercado Livre e pelo vendedor do anúncio, nas regras deles. Este site não vende nada e não recebe seus dados de pagamento.'],
  ['Como vocês escolhem os achados?', 'Partimos das listas de mais vendidos do Mercado Livre nas categorias de casa, cozinha e beleza e ficamos com o que é útil, tem muita venda e preço bom. Quando o Mercado Livre mostra o número de vendidos ou a posição no ranking, colocamos no cartão do produto.'],
  ['Posso pagar com Pix, cartão ou boleto?', 'As formas de pagamento são as que o Mercado Livre oferece no anúncio. Você escolhe na hora de finalizar a compra, dentro do Mercado Livre.'],
  ['Como recebo os achados novos?', 'Pelo grupo de ofertas no WhatsApp. Toque em “Entrar no grupo”, mande a mensagem que já vem pronta e a gente te coloca no grupo. Você pode sair quando quiser.'],
];
const faqHTML = (claro = false) => `<div class="faq">${faqItens.map(([q, r]) => `<details><summary>${esc(q)}<i aria-hidden="true"></i></summary><div class="resp"><p>${esc(r)}</p></div></details>`).join('')}</div>`;
const faqLD = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItens.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) };

const confiaHTML = () => `<div class="confia">
  <div>${ic.escudo}<p><b>Compra pelo Mercado Livre</b><span>Pagamento, entrega e troca com o Mercado Livre e o vendedor do anúncio.</span></p></div>
  <div>${ic.etiqueta}<p><b>Preço conferido</b><span>Cada preço foi visto no anúncio em ${site.dataPrecos}. Vale o do anúncio na hora da compra.</span></p></div>
  <div>${ic.lupa}<p><b>Só os mais vendidos</b><span>Escolhidos nas listas de mais vendidos de casa, cozinha e beleza.</span></p></div>
</div>`;

const passosHTML = () => `<div class="passos">
  <div class="passo rv"><span class="n">01</span><h3>Escolha aqui</h3><p>Veja os achados por categoria ou preço, com a foto e o preço conferido.</p></div>
  <div class="passo rv"><span class="n">02</span><h3>Toque em Comprar</h3><p>O botão “Comprar” abre o anúncio oficial, com fotos, medidas e perguntas.</p></div>
  <div class="passo rv"><span class="n">03</span><h3>Compre com segurança</h3><p>Pague e acompanhe a entrega na sua conta do Mercado Livre, como sempre.</p></div>
</div>`;

const ctaZap = (foto = 'e6376767') => `
<section class="secao" id="grupo" aria-labelledby="t-grupo">
  <div class="wrap">
    <div class="cta">
      ${img(foto, 'Sala à noite iluminada com fita de LED em branco quente', { sizes: '100vw' })}
      <div class="cta-txt">
        <span class="kick">Grupo de ofertas</span>
        <h2 class="h2 fino" id="t-grupo">Os achados do dia, <strong>direto no seu WhatsApp.</strong></h2>
        <p>Toque no botão e mande a mensagem que já vem pronta no WhatsApp: a gente te coloca no grupo de ofertas. Você sai quando quiser.</p>
        <ul><li>Achados novos</li><li>Quedas de preço</li><li>Cozinha e beleza</li></ul>
        <div class="acoes">${zapBtn('btn btn-lime btn-g', 'Entrar no grupo')}</div>
      </div>
    </div>
  </div>
</section>`;

// carrossel de produtos: arrasta no celular, setas e bolinhas, e passa sozinho quando auto = true
const carrossel = ({ id, kick, titulo, texto, lista, auto, link, palavra }) => `
<section class="carrossel" data-carrossel${auto ? ' data-auto="4500"' : ''} aria-roledescription="carrossel" aria-labelledby="t-${id}" id="${id}">
  ${palavra ? `<div class="vitrine-pal gigante" aria-hidden="true">${palavra}</div>` : ''}
  <div class="wrap">
    <div class="secao-cab">
      <div class="t"><span class="kick">${esc(kick)}</span><h2 class="h2" id="t-${id}">${esc(titulo)}</h2><p>${esc(texto)}</p></div>
      <div class="car-ctl">
        <button type="button" data-car="-1" aria-label="Anterior">${ic.esq}</button>
        <button type="button" data-car="1" aria-label="Próximo">${ic.dir}</button>
        ${link ? `<a class="btn btn-linha" href="${u(link[0])}">${esc(link[1])} ${ic.seta}</a>` : ''}
      </div>
    </div>
  </div>
  <div class="trilho" tabindex="0" aria-label="${esc(titulo)}">
    ${lista.map((p, i) => card(p, { sizes: '(max-width: 767px) 72vw, 300px', extra: '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + lista.length })).join('')}
  </div>
  <div class="wrap car-pe">
    <div class="car-pontos" role="tablist" aria-label="Escolher slide">${lista.map((p, i) => `<button type="button" role="tab" aria-label="${esc(p.nome)}" aria-selected="${i === 0}" data-ir="${i}"></button>`).join('')}</div>
    ${auto ? `<button type="button" class="car-pausa" data-pausa aria-label="Pausar o carrossel" aria-pressed="false"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="3" y="2" width="3" height="10" rx="1"/><rect x="8" y="2" width="3" height="10" rx="1"/></svg></button>` : ''}
  </div>
</section>`;

// ---------- páginas ----------
const paginas = [];

// slides da hero: promoções e produtos, passando sozinhos
const slides = [
  { tipo: 'marca', foto: '2efbf4bc', alt: 'Espremedor de limão Wow espremendo um limão sobre um copo com gelo', rotulo: 'Os mais vendidos do Mercado Livre',
    kick: 'Ofertas do dia · casa, cozinha e beleza', titulo: 'Os mais vendidos do <strong>Mercado Livre</strong>, num lugar só.',
    texto: 'Escolha aqui, toque em Comprar e finalize no Mercado Livre, com a sua conta e a entrega de sempre.',
    acoes: () => `<a class="btn btn-lime btn-g" href="#destaques">Ver os achados ${ic.seta}</a><a class="link" href="${u('achados/')}#busca">Buscar um produto</a>` },
  { tipo: 'produto', id: 8, foto: '7d831857' },
  { tipo: 'promo', claro: true, prod: 16, rotulo: 'Pele em dia', kick: 'Beleza · pele', titulo: 'Pele <strong>em dia</strong>', texto: 'Cicaplast, CeraVe, Sallve e Principia para a sua rotina.', desde: () => minPreco(produtos.filter(p => p.sub === 'pele')), href: 'beleza/?sub=pele', cta: 'Ver pele' },
  { tipo: 'produto', id: 2, foto: '7adf90ff' },
  { tipo: 'promo', foto: 'cc42f565', alt: 'Afiador de facas Aquattro em uso na bancada', rotulo: 'Até R$ 30', kick: 'Baratinhos', titulo: 'Tudo <strong>até R$ 30</strong>', texto: 'Achados de casa e beleza para comprar sem pensar duas vezes.', desde: () => minPreco(produtos), href: 'ate-30/', cta: 'Ver até R$ 30' },
  { tipo: 'produto', id: 20, foto: 'c88303fa' },
  { tipo: 'produto', id: 15, foto: 'e6376767' },
  { tipo: 'promo', claro: true, prod: 29, rotulo: 'Presentes até R$ 50', kick: 'Natal', titulo: 'Presentes <strong>até R$ 50</strong>', texto: 'Ideias de presente de casa e de beleza, com o preço conferido.', desde: () => minPreco(produtos.filter(p => p.preco <= 50)), href: 'presentes-ate-50/', cta: 'Ver presentes' },
];
const slideHTML = (s, i) => {
  const p = s.id ? porId[s.id] : null;
  if (p) { s.rotulo = p.nome; }
  const kick = p ? `${esc(subcategorias[p.sub].nome)} · ${esc(p.selo)}` : esc(s.kick);
  const partes = p ? p.nome.split(' ') : null;
  const titulo = p ? `${esc(partes[0])} <strong>${esc(partes.slice(1).join(' '))}</strong>` : s.titulo;
  const texto = p ? esc(p.descricao) : esc(s.texto);
  const foto = s.claro
    ? `<div class="hero-circ">${img(porId[s.prod].foto, porId[s.prod].nomeCompleto, { sizes: '(max-width: 1023px) 70vw, 34vw', prioridade: i === 0 })}</div>`
    : `<div class="hero-foto">${img(s.foto, p ? p.nomeCompleto : s.alt, { sizes: '(max-width: 1023px) 100vw, 64vw', prioridade: i === 0 })}</div><div class="hero-veu"></div>`;
  const preco = p ? `<div class="hero-preco">${precoHTML(p.preco)}<small>visto no Mercado Livre em ${site.dataPrecos}</small></div>`
    : s.desde ? `<div class="hero-preco"><small class="desde-r">a partir de</small>${precoHTML(s.desde())}</div>` : '';
  const acoes = p ? `${linkML(p, 'btn btn-lime btn-g', 'Comprar no Mercado Livre')}<a class="link" href="${u('achado/' + p.slug + '/')}">Ver detalhes</a>`
    : s.acoes ? s.acoes() : `<a class="btn ${s.claro ? 'btn-esc' : 'btn-lime'} btn-g" href="${u(s.href)}">${esc(s.cta)} ${ic.seta}</a>`;
  return `<div class="slide${s.claro ? ' claro-lime' : ''}${i === 0 ? ' on' : ''}" role="group" aria-roledescription="slide" aria-label="${i + 1} de ${slides.length}: ${esc(s.rotulo)}"${i ? ' aria-hidden="true"' : ''}>
    ${foto}
    <div class="hero-txt">
      <span class="kick${i === 0 ? ' entra' : ''}">${kick}</span>
      <p class="h1${i === 0 ? ' entra d1' : ''}">${titulo}</p>
      <p class="hero-p${i === 0 ? ' entra d2' : ''}">${texto}</p>
      ${preco}
      <div class="acoes${i === 0 ? ' entra d3' : ''}">${acoes}</div>
    </div>
    <div class="hero-pal gigante${i === 0 ? ' entra d2' : ''}" data-cabe="88" data-cabe-m="30" data-max-vh="17" aria-hidden="true">${esc(site.palavra)}<span>.</span></div>
  </div>`;
};

// INÍCIO
{
  prof = 0;
  const h = porId[1];
  const banner1 = { lista: produtos.filter(p => p.sub === 'cozinha') };
  const banner2 = { lista: produtos.filter(p => p.sub === 'pele') };
  const mani = 'A gente garimpa os [mais vendidos] do Mercado Livre em casa, cozinha e beleza, {1} confere o preço e mostra só o que vale a pena. {16} Você compra [direto no Mercado Livre], com a entrega e a troca de sempre.';
  let lime = false;
  const palavras = mani.split(' ').map(w => {
    const m = w.match(/^\{(\d+)\}$/);
    if (m) { const p = porId[Number(m[1])]; return `<span class="mini" aria-hidden="true">${img(p.foto, '', { sizes: '80px' })}</span>`; }
    let t = w; let cls = 'w';
    if (t.startsWith('[')) { lime = true; t = t.slice(1); }
    const fecha = t.endsWith(']') || t.endsWith('],') || t.endsWith('].');
    t = t.replace(']', '');
    if (lime) cls += ' l';
    if (fecha) lime = false;
    return `<span class="${cls}">${esc(t)}</span>`;
  }).join(' ');

  const corpo = `
<section class="hero" aria-labelledby="t-hero" aria-roledescription="carrossel">
  <div class="wrap">
    <div class="hero-quadro" data-hero data-barra-depois>
      <h1 class="sr" id="t-hero">${esc(site.nome || nomeSite)}: os mais vendidos do Mercado Livre em casa, cozinha e beleza</h1>
      <div class="hero-slides" aria-live="off">
        ${slides.map((s, i) => slideHTML(s, i)).join('')}
      </div>
      <div class="hero-ctl vidro">
        <button type="button" data-hs="-1" aria-label="Anterior">${ic.esq}</button>
        <div class="hero-pontos" role="tablist" aria-label="Escolher destaque">${slides.map((s, i) => `<button type="button" role="tab" data-hi="${i}" aria-selected="${i === 0}" aria-label="${esc(s.rotulo)}"><i></i></button>`).join('')}</div>
        <button type="button" data-hs="1" aria-label="Próximo">${ic.dir}</button>
      </div>
    </div>
  </div>
</section>

<section class="passos-faixa" aria-label="Como funciona">
  <div class="wrap">
    <ol>
      <li><b class="num">1</b><span><strong>Escolha aqui</strong> o achado que gostou</span></li>
      <li><b class="num">2</b><span><strong>Toque em Comprar</strong> e abre o anúncio no Mercado Livre</span></li>
      <li><b class="num">3</b><span><strong>Finalize no Mercado Livre</strong>, com a sua conta e a entrega de sempre</span></li>
    </ol>
  </div>
</section>

<section class="cats" aria-label="Categorias">
  <div class="wrap">
    <div class="cats-trilho">
      ${subLista.map(s => { const p = s.itens[0]; return `<a class="cat" href="${u((s.cat === 'casa' ? 'casa-e-cozinha/' : 'beleza/'))}?sub=${s.k}"><img src="${a('img/' + p.foto + '-' + fotoIdx[p.foto].larg[0] + '.webp')}" alt="" width="44" height="44" loading="lazy"><span>${esc(s.nome)}<small>a partir de ${brl(minPreco(s.itens))}</small></span></a>`; }).join('')}
    </div>
  </div>
</section>

${carrossel({ id: 'destaques', kick: 'Escolhidos a dedo', titulo: 'Em destaque', texto: 'Os achados que mais valem a pena agora. Arraste para o lado ou use as setas.', lista: destaques, auto: false, link: ['achados/', 'Ver todos os achados'] })}

<section class="secao" aria-labelledby="t-rank" style="padding-top:clamp(40px,6vw,80px)">
  <div class="wrap">
    <div class="secao-cab">
      <div class="t"><span class="kick">Dado do Mercado Livre em ${site.dataPrecos.slice(0, 5)}</span><h2 class="h2" id="t-rank">Os que mais vendem</h2></div>
      <p>O número de vendidos que o próprio Mercado Livre mostra em cada anúncio.</p>
    </div>
    <div class="rank" data-rank>
      ${ranking.map((p, i) => `<div class="rank-linha rv" data-foto="${a('img/' + p.foto + '-' + fotoIdx[p.foto].larg[Math.min(1, fotoIdx[p.foto].larg.length - 1)] + '.webp')}" data-fundo="${p.fundo}">
        <a class="rank-link" href="${u('achado/' + p.slug + '/')}">
          <span class="pos num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <span class="thumb${p.fundo === 'branco' ? ' branco' : ''}">${img(p.foto, '', { sizes: '64px' })}</span>
          <span class="nome">${esc(p.nome)}</span>
          <span class="vend">${esc(p.selo)}</span>
        </a>
        ${precoHTML(p.preco)}
        ${linkML(p, 'comprar')}
      </div>`).join('')}
    </div>
  </div>
</section>

<section class="secao junto" aria-labelledby="t-dest" style="padding-top:0;padding-bottom:0">
  <div class="wrap">
    <div class="banners">
      <a class="banner rv" href="${u('casa-e-cozinha/')}?sub=cozinha">
        ${img('7adf90ff', 'Termômetro culinário digital espetado na bancada da cozinha', { sizes: '(max-width: 899px) 100vw, 56vw' })}
        <div class="banner-txt">
          <span class="kick">Cozinha</span>
          <h3 id="t-dest">Cozinha que resolve</h3>
          <p>Do espremedor de limão ao afiador de facas: o que facilita o dia a dia.</p>
          <span class="desde">a partir de ${precoHTML(minPreco(banner1.lista))}</span>
        </div>
      </a>
      <a class="banner lime rv" href="${u('beleza/')}?sub=pele">
        <div class="banner-prod">${img(porId[16].foto, porId[16].nomeCompleto, { sizes: '30vw' })}</div>
        <div class="banner-txt">
          <span class="kick" style="color:var(--ink-d)">Pele</span>
          <h3>Pele em dia</h3>
          <p>Cicaplast, CeraVe, Sallve e Principia para a rotina de pele.</p>
          <span class="desde">a partir de ${precoHTML(minPreco(banner2.lista))}</span>
        </div>
      </a>
    </div>
  </div>
</section>

${carrossel({ id: 'casa', kick: 'Casa e cozinha', titulo: 'Casa e cozinha', texto: 'Arraste para o lado ou use as setas.', lista: casa, auto: false, link: ['casa-e-cozinha/', 'Ver casa e cozinha'], palavra: 'CASA' })}

<section class="secao claro" aria-labelledby="t-30" id="ate30">
  <div class="wrap">
    <div class="secao-cab">
      <div class="t"><span class="kick">Baratinhos</span><h2 class="ate30-pal gigante" data-cabe id="t-30">ATÉ <span>R$</span>30</h2></div>
      <div style="display:flex;flex-direction:column;gap:16px;align-items:flex-start">
        <p>Para comprar sem pensar duas vezes. Troque a faixa de preço e a vitrine muda na hora.</p>
        <div class="chips" data-troca="#grade30" data-campo="preco" role="group" aria-label="Faixa de preço">
          <button class="chip" type="button" data-valor="20" aria-pressed="false">Até R$ 20</button>
          <button class="chip" type="button" data-valor="30" aria-pressed="true">Até R$ 30</button>
        </div>
      </div>
    </div>
    <div class="grade troca" id="grade30" data-inclina>${ate30.map(p => card(p)).join('')}</div>
    <div class="acoes" style="margin-top:36px"><a class="btn btn-esc btn-g" href="${u('ate-30/')}">Ver tudo até R$ 30 ${ic.seta}</a></div>
  </div>
</section>

<section class="secao" aria-labelledby="t-bel" id="beleza">
  <div class="wrap">
    <div class="bel-topo">
      ${img('c88303fa', 'Frasco do óleo Elseve Extraordinário sobre óleo dourado', { sizes: '100vw' })}
      <div class="bel-pal gigante" aria-hidden="true">BELEZA</div>
      <div class="bel-info">
        <div class="t"><span class="kick">${esc(porId[20].selo)}</span><b>${esc(porId[20].nomeCompleto)}</b>${precoHTML(porId[20].preco)}</div>
        ${linkML(porId[20], 'btn btn-lime', 'Comprar no Mercado Livre')}
      </div>
    </div>
    <div class="secao-cab">
      <div class="t"><span class="kick">Pele, cabelo, maquiagem e mais</span><h2 class="h2" id="t-bel">Beleza e cuidados</h2></div>
      <div class="chips rolar" data-troca="#gradeBel" data-campo="sub" role="group" aria-label="Tipo de produto">
        <button class="chip" type="button" data-valor="todos" aria-pressed="true">Todos</button>
        ${subLista.filter(s => s.cat === 'beleza').map(s => `<button class="chip" type="button" data-valor="${s.k}" aria-pressed="false">${esc(s.nome)}</button>`).join('')}
      </div>
    </div>
    <div class="grade troca" id="gradeBel" data-inclina>${beleza.map(p => card(p)).join('')}</div>
    <div class="acoes" style="margin-top:36px"><a class="btn btn-linha btn-g" href="${u('beleza/')}">Ver beleza com filtros ${ic.seta}</a></div>
  </div>
</section>

<section class="secao" aria-labelledby="t-novo" style="padding-top:0">
  <div class="wrap">
    <div class="secao-cab">
      <div class="t"><span class="kick">Chegaram em ${site.dataPrecos.slice(0, 5)}</span><h2 class="h2" id="t-novo">Novidades</h2></div>
      <a class="btn btn-linha" href="${u('novidades/')}">Ver as novidades ${ic.seta}</a>
    </div>
    <div class="novid" data-inclina>${novos.slice(0, 5).map((p, i) => card(p, { sizes: i === 0 ? '(max-width: 1023px) 100vw, 38vw' : undefined })).join('')}</div>
  </div>
</section>

<section class="manifesto" aria-label="Como escolhemos" style="padding-top:clamp(40px,6vw,90px)">
  <div class="wrap"><p data-manifesto>${palavras}</p>${confiaHTML()}</div>
</section>

<section class="secao claro" aria-labelledby="t-como" id="como">
  <div class="wrap">
    <div class="duas">
      <div class="t" style="display:flex;flex-direction:column;gap:16px"><span class="kick">Dúvidas</span><h2 class="h2 fino">Perguntas de quem vai comprar</h2><a class="link" href="${u('como-comprar/')}">Ver o passo a passo completo</a></div>
      ${faqHTML(true)}
    </div>
  </div>
</section>

${ctaZap()}`;
  paginas.push(pagina({
    rota: '', titulo: '', abre: true,
    descricao: 'Os mais vendidos do Mercado Livre em casa, cozinha e beleza, com preço conferido. Escolha aqui e compre direto no Mercado Livre.',
    corpo, jsonld: [faqLD],
  }));
}

// CATÁLOGOS (todos, categorias e faixas)
const catalogo = ({ rota, titulo, gigante, sub, descricao, lista, cat = 'todos', preco = 'todos', mosaico }) => {
  prof = rota.split('/').filter(Boolean).length;
  const subs = subLista.filter(s => cat === 'todos' || s.cat === cat);
  const mosa = (mosaico || lista).slice(0, 8);
  const corpo = `
<section class="cat-hero" aria-labelledby="t-cat">
  <div class="wrap">
    <nav class="migalhas" aria-label="Você está em" style="padding-top:0;margin-bottom:22px"><a href="${u('')}">Início</a><span aria-hidden="true">/</span><span>${esc(titulo)}</span></nav>
    <div class="linha1">
      <span class="kick entra">Preços vistos no Mercado Livre em ${site.dataPrecos}</span>
      <p class="entra d1">${esc(sub)}</p>
    </div>
    <h1 class="cat-tit entra d1" id="t-cat"><span class="gigante" data-cabe>${gigante}</span><span class="sr">${esc(titulo)}</span></h1>
    <div class="mosaico entra d2" aria-hidden="true">${mosa.map(p => `<a href="${u('achado/' + p.slug + '/')}" tabindex="-1" class="${p.fundo === 'branco' ? 'branco' : ''}">${img(p.foto, '', { sizes: '(max-width: 899px) 25vw, 12vw' })}</a>`).join('')}</div>
  </div>
</section>
<div class="claro" data-barra-depois>
  <div class="filtros">
    <div class="wrap">
      <label class="busca"><span class="sr">Buscar</span>${ic.busca.replace('<svg', '<svg')}<input id="busca" type="search" placeholder="Buscar: escova, jarra, protetor..." autocomplete="off" enterkeyhint="search"></label>
      <button class="filtro-btn" type="button" data-abre-filtros aria-expanded="false">${ic.filtro} Filtros</button>
      <label><span class="sr">Ordenar</span><select id="ordem"><option value="destaque">Destaques</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option></select></label>
      <span class="contagem" data-contagem aria-live="polite">${lista.length} achados</span>
      <div class="filtros-mais">
        ${cat === 'todos' ? `<div class="fgrupo"><span class="rot">Categoria</span><div class="chips" role="group" aria-label="Categoria">
          ${[['todos', 'Todas'], ['casa', 'Casa e cozinha'], ['beleza', 'Beleza']].map(([v, t]) => `<button class="chip" type="button" data-f="cat" data-v="${v}" aria-pressed="${v === cat}">${t}</button>`).join('')}
        </div></div>` : ''}
        <div class="fgrupo"><span class="rot">Tipo</span><div class="chips" role="group" aria-label="Tipo">
          <button class="chip" type="button" data-f="sub" data-v="todos" aria-pressed="true">Todos</button>
          ${subs.map(s => `<button class="chip" type="button" data-f="sub" data-v="${s.k}" data-c="${s.cat}" aria-pressed="false">${esc(s.nome)}</button>`).join('')}
        </div></div>
        <div class="fgrupo"><span class="rot">Preço</span><div class="chips" role="group" aria-label="Preço">
          ${[['todos', 'Qualquer'], ['20', 'Até R$ 20'], ['30', 'Até R$ 30'], ['50', 'Até R$ 50'], ['100', 'Até R$ 100']].map(([v, t]) => `<button class="chip" type="button" data-f="preco" data-v="${v}" aria-pressed="${v === preco}">${t}</button>`).join('')}
        </div></div>
      </div>
    </div>
  </div>
  <section class="lista-cat" data-catalogo data-cat="${cat}" data-preco="${preco}" aria-label="Lista de achados">
    <div class="wrap">
      <div class="grade" data-inclina>${produtos.map(p => card(p, { extra: lista.includes(p) ? '' : ' oculto' })).join('')}</div>
      <div class="vazio"><b>Nada por aqui</b><p class="muted">Nenhum achado com esses filtros.</p><button class="btn btn-esc" type="button" data-limpa>Limpar filtros</button></div>
    </div>
  </section>
</div>
${ctaZap()}`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: titulo, itemListElement: lista.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.nomeCompleto, ...(site.dominio ? { url: `${site.dominio}/achado/${p.slug}/` } : {}) })) };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Início', ...(site.dominio ? { item: site.dominio + '/' } : {}) }, { '@type': 'ListItem', position: 2, name: titulo }] };
  return pagina({ rota, titulo, descricao, corpo, jsonld: [ld, crumbs] });
};
const pCat = (p) => (p ? `<em>${p}</em>` : '');
paginas.push(catalogo({ rota: 'achados/', titulo: 'Todos os achados', gigante: `TODOS OS ${pCat('ACHADOS')}`, sub: 'Todos os achados num lugar só. Filtre por categoria, tipo e preço e compre direto no Mercado Livre.', descricao: 'Os achados do Mercado Livre em casa, cozinha e beleza, com filtros por categoria e preço e o preço conferido.', lista: produtos, mosaico: [porId[16], porId[8], porId[29], porId[1], porId[26], porId[10], porId[23], porId[15]] }));
paginas.push(catalogo({ rota: 'casa-e-cozinha/', titulo: 'Casa e cozinha', gigante: `CASA ${pCat('&amp;')} COZINHA`, sub: 'Achados que resolvem o dia a dia, da cozinha à sala.', descricao: 'Achados de casa e cozinha do Mercado Livre: espremedor, jarra de vidro, afiador, fita de LED e mais, com preço conferido.', lista: casa, cat: 'casa' }));
paginas.push(catalogo({ rota: 'beleza/', titulo: 'Beleza e cuidados', gigante: `BELEZA${pCat('.')}`, sub: 'Achados de pele, cabelo, maquiagem, unhas e perfume.', descricao: 'Achados de beleza do Mercado Livre: Cicaplast, CeraVe, Elseve, Sallve, Floratta e mais, com preço conferido.', lista: beleza, cat: 'beleza' }));
paginas.push(catalogo({ rota: 'ate-30/', titulo: 'Achados até R$ 30', gigante: `ATÉ ${pCat('R$30')}`, sub: 'Achados baratos para comprar sem pensar duas vezes.', descricao: 'Achados do Mercado Livre até R$ 30 em casa, cozinha e beleza, com preço conferido.', lista: ate30, preco: '30' }));
paginas.push(catalogo({ rota: 'presentes-ate-50/', titulo: 'Presentes até R$ 50', gigante: `PRESENTES ${pCat('ATÉ R$50')}`, sub: 'Ideias de presente até R$ 50, de casa e de beleza.', descricao: 'Ideias de presente até R$ 50 no Mercado Livre, de casa, cozinha e beleza, com preço conferido.', lista: ate50, preco: '50' }));
paginas.push(catalogo({ rota: 'novidades/', titulo: 'Novidades', gigante: `NOVI${pCat('DADES')}`, sub: 'Os achados que entraram por último no site.', descricao: 'Os achados mais novos do site, de casa, cozinha e beleza do Mercado Livre.', lista: novos }));

// PRODUTOS
for (const p of produtos) {
  prof = 2;
  const catRota = p.categoria === 'casa' ? 'casa-e-cozinha/' : 'beleza/';
  const catNome = p.categoria === 'casa' ? 'Casa e cozinha' : 'Beleza e cuidados';
  const rel = produtos.filter(x => x.id !== p.id && x.sub === p.sub).concat(produtos.filter(x => x.id !== p.id && x.categoria === p.categoria && x.sub !== p.sub)).slice(0, 4);
  const partes = p.nome.split(' ');
  const corpo = `
<div class="wrap">
  <nav class="migalhas" aria-label="Você está em"><a href="${u('')}">Início</a><span aria-hidden="true">/</span><a href="${u(catRota)}">${catNome}</a><span aria-hidden="true">/</span><span>${esc(p.nome)}</span></nav>
  <section class="prod" aria-labelledby="t-prod">
    <div class="prod-foto${p.fundo === 'branco' ? ' branco' : ''} entra">
      <span class="selo">${esc(p.selo)}</span>
      ${img(p.foto, p.nomeCompleto, { sizes: '(max-width: 899px) 100vw, 50vw', prioridade: true })}
    </div>
    <div class="prod-info" data-barra-depois>
      <span class="kick entra">${esc(subcategorias[p.sub].nome)} · ${esc(p.selo)}</span>
      <h1 class="entra d1" id="t-prod">${esc(partes[0])} <strong>${esc(partes.slice(1).join(' '))}</strong></h1>
      <p class="desc entra d2">${esc(p.descricao)}</p>
      <div class="caixa-preco entra d3">
        ${precoHTML(p.preco)}
        <span class="visto">Preço visto no Mercado Livre em ${site.dataPrecos}. Pode mudar: vale o preço do anúncio na hora da compra.</span>
        ${linkML(p, 'btn btn-lime btn-g', 'Comprar no Mercado Livre')}
        ${zapBtn('btn btn-linha', 'Ofertas no WhatsApp')}
      </div>
      <ul class="lista-confia entra d4">
        <li>${ic.escudo}<span><b>Compra pelo Mercado Livre</b>Pagamento, entrega e troca com o Mercado Livre e o vendedor do anúncio.</span></li>
        <li>${ic.caminhao}<span><b>Prazo e frete no anúncio</b>O Mercado Livre calcula o frete e o prazo pelo seu CEP.</span></li>
        <li>${ic.lupa}<span><b>Por que está aqui</b>${esc(p.selo.startsWith('+') ? 'Mais de ' + p.selo.slice(1) + ' segundo o anúncio no Mercado Livre.' : p.selo.includes('º') ? p.selo + ' na lista de mais vendidos do Mercado Livre.' : 'Está entre os mais vendidos da categoria no Mercado Livre.')}</span></li>
      </ul>
    </div>
  </section>
</div>
<section class="secao claro" aria-labelledby="t-rel">
  <div class="wrap">
    <div class="secao-cab"><div class="t"><span class="kick">Do mesmo tipo</span><h2 class="h2" id="t-rel">Combina com</h2></div><a class="btn btn-linha" href="${u(catRota)}">Ver ${catNome.toLowerCase()} ${ic.seta}</a></div>
    <div class="grade" data-inclina>${rel.map(x => card(x)).join('')}</div>
  </div>
</section>
${ctaZap()}`;
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Início', ...(site.dominio ? { item: site.dominio + '/' } : {}) }, { '@type': 'ListItem', position: 2, name: catNome, ...(site.dominio ? { item: site.dominio + '/' + catRota } : {}) }, { '@type': 'ListItem', position: 3, name: p.nome }] };
  paginas.push(pagina({
    rota: `achado/${p.slug}/`, titulo: p.nomeCompleto, atual: catRota,
    descricao: `${p.descricao} ${brl(p.preco)} no Mercado Livre em ${site.dataPrecos}.`,
    corpo, jsonld: [crumbs],
    barra: barraCel(`<div class="bp">${precoHTML(p.preco)}<small>em ${site.dataPrecos.slice(0, 5)}</small></div>${linkML(p, 'btn btn-lime', 'Comprar no Mercado Livre')}`),
  }));
}

// PÁGINAS DE CONFIANÇA
const textoPag = ({ rota, titulo, gigante, intro, html, descricao, jsonld = [] }) => {
  prof = rota.split('/').filter(Boolean).length;
  return pagina({ rota, titulo, descricao, jsonld, corpo: `
<section class="pag-hero" aria-labelledby="t-pag">
  <div class="wrap">
    <nav class="migalhas" aria-label="Você está em" style="padding-top:0;margin-bottom:22px"><a href="${u('')}">Início</a><span aria-hidden="true">/</span><span>${esc(titulo)}</span></nav>
    <span class="kick entra">${esc(titulo)}</span>
    <h1 class="gigante entra d1" data-cabe id="t-pag">${gigante}</h1>
    <p class="entra d2" data-barra-depois>${intro}</p>
  </div>
</section>
${html}` });
};
prof = 1;
paginas.push(textoPag({
  rota: 'como-comprar/', titulo: 'Como comprar', gigante: 'COMO <em>COMPRAR</em>',
  intro: 'Você escolhe aqui e compra no Mercado Livre, com a sua conta, o seu pagamento e a entrega de sempre.',
  descricao: 'Como comprar os achados: você escolhe no site e compra direto no Mercado Livre, com pagamento, entrega e troca pelo Mercado Livre.',
  jsonld: [faqLD],
  html: `<section class="secao"><div class="wrap">${passosHTML()}${confiaHTML()}</div></section>
<section class="secao claro"><div class="wrap duas"><div style="display:flex;flex-direction:column;gap:16px"><span class="kick">Dúvidas</span><h2 class="h2 fino">Perguntas de quem vai comprar</h2></div>${faqHTML(true)}</div></section>
${(prof = 1, ctaZap())}`,
}));
paginas.push(textoPag({
  rota: 'sobre/', titulo: 'Sobre o site', gigante: 'SOBRE <em>NÓS</em>',
  intro: 'Um lugar só com os achados que valem a pena no Mercado Livre, para você não perder tempo procurando.',
  descricao: 'Quem somos e como escolhemos os achados do Mercado Livre de casa, cozinha e beleza.',
  html: `<div class="wrap"><div class="texto">
<h2>O que é este site</h2>
<p>O Mercado Livre tem milhões de produtos. Aqui ficam só os achados de casa, cozinha e beleza que mais vendem e que valem o preço, num lugar organizado por categoria e faixa de preço.</p>
<h2>Como escolhemos</h2>
<p>Partimos das listas de mais vendidos do próprio Mercado Livre. Ficamos com o que é útil no dia a dia, tem muita venda e preço bom. Quando o anúncio mostra quantas unidades vendeu ou a posição no ranking, colocamos isso no cartão, com a data em que vimos.</p>
<h2>Preço conferido, sem surpresa</h2>
<p>Cada preço do site foi visto no anúncio em ${site.dataPrecos}. Como o Mercado Livre muda preços e promoções durante o dia, o que vale é sempre o preço do anúncio na hora da compra.</p>
<h2>A compra é no Mercado Livre</h2>
<p>Este site não vende nada e não pede seus dados de pagamento. O botão “Comprar” abre o anúncio oficial, e a compra, a entrega e a troca são feitas pelo Mercado Livre e pelo vendedor, nas regras deles.</p>
<p style="margin-top:32px"><a class="btn btn-lime" href="${u('achados/')}" style="color:var(--ink-d)">Ver os achados ${ic.seta}</a></p>
</div></div>`,
}));
paginas.push(textoPag({
  rota: 'contato/', titulo: 'Contato', gigante: 'FALE <em>COM A GENTE</em>',
  intro: 'Sugestão de achado, dúvida ou link que não abriu: escreva pra gente.',
  descricao: 'Fale com a gente pelo WhatsApp e entre no grupo de ofertas.',
  html: `<div class="wrap"><div class="texto">
<div class="contatos">
  <a class="contato" id="grupo" ${zap ? `href="${esc(zap)}" target="_blank" rel="noopener"` : 'href="#grupo"'}><small>WhatsApp e grupo de ofertas</small><b>${esc(site.whatsappNumero || 'WhatsApp')}${zap ? '' : ' <span class="pend">link pendente</span>'}</b><span class="muted" style="color:var(--muted)">Fale com a gente ou peça para entrar no grupo.</span></a>
  ${site.email ? `<a class="contato" href="mailto:${esc(site.email)}"><small>E-mail</small><b>${esc(site.email)}</b></a>` : `<div class="contato"><small>E-mail</small><b>Em breve <span class="pend">pendente</span></b></div>`}
  ${site.instagram ? `<a class="contato" href="${esc(site.instagram)}" target="_blank" rel="noopener"><small>Instagram</small><b>Instagram</b></a>` : `<div class="contato"><small>Instagram</small><b>Em breve <span class="pend">pendente</span></b></div>`}
  ${site.tiktok ? `<a class="contato" href="${esc(site.tiktok)}" target="_blank" rel="noopener"><small>TikTok</small><b>TikTok</b></a>` : `<div class="contato"><small>TikTok</small><b>Em breve <span class="pend">pendente</span></b></div>`}
</div>
<h2 style="margin-top:56px">Problema com um pedido?</h2>
<p>Pedido, pagamento, entrega e troca são resolvidos no Mercado Livre: abra “Minhas compras” na sua conta e fale com o vendedor ou com o atendimento do Mercado Livre.</p>
</div></div>`,
}));
paginas.push(textoPag({
  rota: 'privacidade/', titulo: 'Privacidade', gigante: 'PRIVACI<em>DADE</em>',
  intro: 'O que este site guarda sobre você (quase nada) e para onde os links levam.',
  descricao: 'Política de privacidade do site de achados.',
  html: `<div class="wrap"><div class="texto">
<h2>Dados que coletamos</h2>
<p>Este site não tem cadastro, não pede seus dados e não recebe pagamentos. ${site.gaId ? 'Usamos o Google Analytics para contar visitas e cliques de forma agregada, com cookies do Google.' : 'Hoje o site não usa ferramentas de estatística nem cookies de terceiros.'}</p>
<h2>Links para o Mercado Livre</h2>
<p>Os botões levam para o site do Mercado Livre. Lá valem a política de privacidade e os termos do Mercado Livre, que identifica que a visita veio deste site.</p>
<h2>Grupo do WhatsApp</h2>
<p>Quando você manda mensagem pelo WhatsApp ou entra no grupo de ofertas, seu número fica visível para nós e para quem está no grupo, nas regras do WhatsApp. Você pode sair a qualquer momento.</p>
<h2>Contato</h2>
<p>Dúvidas sobre privacidade: <a href="${u('contato/')}">página de contato</a>.</p>
<p class="muted" style="color:var(--muted)">Atualizado em ${site.dataPrecos}.</p>
</div></div>`,
}));

// 404
{
  prof = 0; ABS = !PREVIA;
  const p = pagina({ rota: '404', titulo: 'Página não encontrada', descricao: 'Esta página não existe.', corpo: `
<section class="wrap erro" aria-labelledby="t-404">
  <span class="kick">Página não encontrada</span>
  <h1 class="gigante" id="t-404">4<em>0</em>4</h1>
  <p style="font-size:19px;color:#d3d0c8;max-width:520px;margin:0">Esse achado não está aqui. Talvez o link tenha mudado.</p>
  <div class="acoes"><a class="btn btn-lime btn-g" href="${u('achados/')}">Ver os achados ${ic.seta}</a><a class="link" href="${u('')}">Voltar ao início</a></div>
</section>` });
  paginas.push({ rota: '404.html', html: p.html, arquivo: true });
}

// ---------- escrever ----------
for (const pg of paginas) {
  const arq = pg.arquivo ? path.join(dist, pg.rota) : path.join(dist, pg.rota, 'index.html');
  await fs.mkdir(path.dirname(arq), { recursive: true });
  await fs.writeFile(arq, pg.html);
}
const copia = async (de, para) => { await fs.mkdir(path.dirname(path.join(dist, para)), { recursive: true }); await fs.copyFile(path.join(raiz, de), path.join(dist, para)); };
await copia('src/css/site.css', 'css/site.css');
await copia('src/js/site.js', 'js/site.js');
await copia('node_modules/gsap/dist/gsap.min.js', 'js/gsap.min.js');
await copia('node_modules/gsap/dist/ScrollTrigger.min.js', 'js/ScrollTrigger.min.js');
await copia('node_modules/lenis/dist/lenis.min.js', 'js/lenis.min.js');
await copia('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'fonts/archivo-wdth.woff2');
await copia('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'fonts/inter.woff2');
for (const f of await fs.readdir(path.join(raiz, 'public'))) await fs.cp(path.join(raiz, 'public', f), path.join(dist, f), { recursive: true });
// robots e sitemap (sitemap só com o domínio definido)
const rotas = paginas.filter(p => !p.arquivo).map(p => p.rota);
await fs.writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n${site.dominio ? `Sitemap: ${site.dominio}/sitemap.xml\n` : ''}`);
if (site.dominio) await fs.writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rotas.map(r => `  <url><loc>${site.dominio}/${r}</loc><lastmod>${site.dataPrecosISO}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// links curtos
const redirects = [
  site.whatsappGrupo ? `/grupo ${site.whatsappGrupo} 302` : `/grupo /contato/#grupo 302`,
  `/whatsapp /grupo 302`,
  `/todos /achados/ 301`,
  ...produtos.map(p => `/p/${p.id} /achado/${p.slug}/ 301`),
].join('\n') + '\n';
await fs.writeFile(path.join(dist, '_redirects'), redirects);
console.log(`${paginas.length} páginas em dist/ ${PREVIA ? '(modo prévia)' : ''}`);
