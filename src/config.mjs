// Tudo o que muda no site fica aqui.
// null = ainda não temos. A parte do site que depende disso some sozinha ou mostra "em breve".

export const site = {
  // Nome do site (ainda não definido). Enquanto for null, aparece "NOME DO SITE" no topo e no rodapé.
  nome: 'Achadinhos Tramma',
  // Palavra gigante do hero, da abertura e do rodapé.
  palavra: 'ACHADINHOS',
  // Frase curta que acompanha o nome.
  lema: 'Achados do Mercado Livre',
  // Domínio final, sem barra no fim. Ex.: 'https://achadosdodia.com.br'. Alimenta canonical, sitemap e og:url.
  dominio: 'https://achadinhostramma.com.br',
  // WhatsApp dele (46) 99986-5845, com a mensagem pronta pedindo para entrar no grupo (pedido dele em 18/12/2026).
  whatsappGrupo: 'https://wa.me/5546999865845?text=Ol%C3%A1%21%20Vim%20pelo%20site%20Achadinhos%20Tramma%20e%20quero%20entrar%20no%20grupo%20de%20ofertas.',
  whatsappNumero: '(46) 99986-5845',
  // Contato. Só aparece o que estiver preenchido.
  email: null,
  instagram: null, // ex.: 'https://instagram.com/seuperfil'
  tiktok: null,
  pinterest: null,
  // Data em que os preços foram vistos no Mercado Livre (aparece junto de cada preço).
  dataPrecos: '17/12/2026',
  dataPrecosISO: '2026-12-17',
  // Linha discreta no rodapé sobre os links de parceria (pedido dele em 17/12/2026: manter só no rodapé).
  avisoRodape: 'Alguns links deste site são de parceria com o Mercado Livre e podem gerar comissão, sem mudar o seu preço.',
  // Google Analytics: só carrega com o ID preenchido. Ex.: 'G-XXXXXXX'.
  gaId: null,
};

export const subcategorias = {
  cozinha: { nome: 'Cozinha', cat: 'casa' },
  casa: { nome: 'Casa e decoração', cat: 'casa' },
  pele: { nome: 'Pele', cat: 'beleza' },
  cabelo: { nome: 'Cabelo', cat: 'beleza' },
  maquiagem: { nome: 'Maquiagem', cat: 'beleza' },
  unhas: { nome: 'Unhas', cat: 'beleza' },
  perfume: { nome: 'Perfume', cat: 'beleza' },
  aparelhos: { nome: 'Aparelhos', cat: 'beleza' },
};
