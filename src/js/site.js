/* Achadinhos — interações. Tudo funciona sem este arquivo (o HTML já vem completo);
   aqui entram rolagem suave, animações, filtros e o menu. */
{
  const d = document, html = d.documentElement;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const largo = () => innerWidth >= 1024;
  if (reduz) html.classList.add('reduz');
  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const temGsap = typeof window.gsap !== 'undefined';
  if (temGsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------- rolagem suave (só computador com mouse) ---------- */
  let lenis = null;
  if (!reduz && mouse && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    if (temGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  /* ---------- menu do celular ---------- */
  const gav = $('#gaveta');
  const abrir = $$('[data-menu]');
  const fechaMenu = () => { gav?.classList.remove('aberta'); abrir.forEach(b => b.setAttribute('aria-expanded', 'false')); d.body.style.overflow = ''; lenis?.start(); };
  abrir.forEach(b => b.addEventListener('click', () => {
    const on = !gav.classList.contains('aberta');
    if (!on) return fechaMenu();
    gav.classList.add('aberta'); b.setAttribute('aria-expanded', 'true'); d.body.style.overflow = 'hidden'; lenis?.stop();
    $('a', gav)?.focus({ preventScroll: true });
  }));
  $$('[data-fecha]').forEach(b => b.addEventListener('click', fechaMenu));
  addEventListener('keydown', e => { if (e.key === 'Escape') fechaMenu(); });
  $$('#gaveta a').forEach(a => a.addEventListener('click', fechaMenu));

  /* ---------- barra fixa do celular depois da primeira dobra ---------- */
  const barra = $('.barra');
  if (barra) {
    const alvo = $('[data-barra-depois]') || $('main > *');
    const io = new IntersectionObserver(([e]) => barra.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    alvo && io.observe(alvo);
  }

  /* ---------- entradas em cascata pela rolagem ---------- */
  const revela = $$('.rv, .rv-o');
  if (revela.length) {
    if (reduz || !('IntersectionObserver' in window)) revela.forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
    else {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target; io.unobserve(el);
        const irmaos = el.parentElement ? [...el.parentElement.children].filter(x => x.matches('.rv,.rv-o')) : [];
        const i = Math.max(0, irmaos.indexOf(el));
        el.animate([{ opacity: 0, transform: el.classList.contains('rv') ? 'translateY(24px)' : 'none' }, { opacity: 1, transform: 'none' }],
          { duration: 700, delay: Math.min(i, 6) * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
      }), { rootMargin: '0px 0px 18% 0px', threshold: 0.06 });
      revela.forEach(el => io.observe(el));
    }
  }

  /* ---------- contadores (faixa de números) ---------- */
  $$('[data-conta]').forEach(el => {
    const fim = Number(el.dataset.conta);
    if (reduz || !fim) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1700;
      const passo = t => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(fim * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(passo); };
      el.textContent = '0'; requestAnimationFrame(passo);
    }, { threshold: 0.4 });
    io.observe(el);
  });

  /* ---------- hero: carrossel de promoções e produtos ---------- */
  const hero = $('[data-hero]');
  if (hero) {
    const sl = $$('.slide', hero), pts = $$('.hero-pontos button', hero);
    const TEMPO = 5500; let atual = 0, timer = null, parado = false, fora = false, mexendo = false;
    hero.style.setProperty('--tempo', TEMPO + 'ms');
    const mostra = i => {
      atual = (i + sl.length) % sl.length;
      sl.forEach((s, k) => { const on = k === atual; s.classList.toggle('on', on); s.toggleAttribute('aria-hidden', !on); $$('a,button', s).forEach(el => on ? el.removeAttribute('tabindex') : el.setAttribute('tabindex', '-1')); });
      pts.forEach((b, k) => b.setAttribute('aria-selected', String(k === atual)));
      // reinicia a barrinha que enche
      hero.classList.remove('rodando'); void hero.offsetWidth; if (!parado && !reduz && !fora) hero.classList.add('rodando');
    };
    const roda = () => { clearInterval(timer); hero.classList.toggle('pausado', parado || mexendo); if (reduz || parado || fora || mexendo) return; timer = setInterval(() => mostra(atual + 1), TEMPO); };
    $$('[data-hs]', hero).forEach(b => b.addEventListener('click', () => { mostra(atual + Number(b.dataset.hs)); roda(); }));
    pts.forEach((b, k) => b.addEventListener('click', () => { mostra(k); roda(); }));
    hero.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { mostra(atual + 1); roda(); } if (e.key === 'ArrowLeft') { mostra(atual - 1); roda(); } });
    // arrastar com o dedo (ou mouse)
    let x0 = null, y0 = 0;
    hero.addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; x0 = e.clientX; y0 = e.clientY; });
    hero.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { mostra(atual + (dx < 0 ? 1 : -1)); roda(); } });
    hero.addEventListener('pointercancel', () => { x0 = null; });
    // pausa enquanto a pessoa está com o mouse em cima ou com o foco dentro
    if (mouse) { hero.addEventListener('pointerenter', () => { mexendo = true; roda(); }); hero.addEventListener('pointerleave', () => { mexendo = false; roda(); }); }
    hero.addEventListener('focusin', () => { mexendo = true; roda(); });
    hero.addEventListener('focusout', () => { mexendo = false; roda(); });
    new IntersectionObserver(([e]) => { fora = !e.isIntersecting; roda(); }, { threshold: 0.2 }).observe(hero);
    d.addEventListener('visibilitychange', () => { fora = d.hidden; roda(); });
    mostra(0); roda();
  }

  /* ---------- manifesto: palavras acendem com a rolagem ---------- */
  const mani = $('[data-manifesto]');
  if (mani && !reduz) {
    const ws = $$('.w', mani);
    const pinta = () => {
      const r = mani.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .35)));
      const n = Math.round(p * ws.length);
      ws.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    if (lenis) lenis.on('scroll', pinta); else addEventListener('scroll', pinta, { passive: true });
    addEventListener('resize', pinta); pinta();
  } else if (mani) $$('.w', mani).forEach(w => w.classList.add('on'));

  /* ---------- vitrine horizontal fixada (computador) ou trilho nativo (celular) ---------- */
  const vit = $('[data-vitrine]');
  if (vit) {
    const trilho = $('.trilho', vit), barraP = $('.trilho-progresso i', vit);
    const pin = $('.vitrine-pin', vit);
    let st = null;
    const monta = () => {
      st?.kill(); st = null; trilho.style.transform = '';
      const usarPin = temGsap && window.ScrollTrigger && largo() && !reduz && innerHeight >= 640;
      vit.classList.toggle('nativo', !usarPin);
      if (!usarPin) return;
      const dist = () => Math.max(0, trilho.scrollWidth - innerWidth);
      const tw = gsap.to(trilho, { x: () => -dist(), ease: 'none' });
      st = ScrollTrigger.create({
        trigger: pin, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, animation: tw, invalidateOnRefresh: true,
        onUpdate: s => { if (barraP) barraP.style.transform = `scaleX(${s.progress})`; },
      });
      st.tw = tw;
    };
    monta();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const antes = vit.classList.contains('nativo'); const agora = !(largo() && innerHeight >= 640); if (antes !== agora) { st?.tw?.kill(); monta(); } ScrollTrigger?.refresh?.(); }, 200); });
    // setas do trilho nativo e progresso
    const passo = dir => { const c = trilho.querySelector('.card'); const w = c ? c.getBoundingClientRect().width + 16 : 300; trilho.scrollBy({ left: dir * w, behavior: reduz ? 'auto' : 'smooth' }); };
    $$('[data-trilho]', vit).forEach(b => b.addEventListener('click', () => {
      if (vit.classList.contains('nativo')) return passo(Number(b.dataset.trilho));
      if (st) { const alvo = st.start + (st.end - st.start) * Math.min(1, Math.max(0, st.progress + Number(b.dataset.trilho) * .22)); lenis ? lenis.scrollTo(alvo) : scrollTo({ top: alvo, behavior: 'smooth' }); }
    }));
    trilho.addEventListener('scroll', () => { if (!vit.classList.contains('nativo') || !barraP) return; const m = trilho.scrollWidth - trilho.clientWidth; barraP.style.transform = `scaleX(${m ? trilho.scrollLeft / m : 0})`; }, { passive: true });
    trilho.addEventListener('keydown', e => { if (e.key === 'ArrowRight') passo(1); if (e.key === 'ArrowLeft') passo(-1); });
  }

  /* ---------- carrosséis de produtos (setas, bolinhas, arrastar e passa sozinho) ---------- */
  $$('[data-carrossel]').forEach(car => {
    const trilho = $('.trilho', car), cards = $$('.card', trilho), pontos = $$('.car-pontos button', car);
    const pausaBtn = $('[data-pausa]', car);
    const tempo = Number(car.dataset.auto) || 0;
    let atual = 0, timer = null, parado = false, visivel = false, mexendo = 0;
    const passo = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 300);
    const porTela = () => Math.max(1, Math.floor((trilho.clientWidth + 8) / passo()));
    const ultimo = () => Math.max(0, cards.length - porTela());
    const vai = (i, suave = true) => {
      atual = i > ultimo() ? 0 : i < 0 ? ultimo() : i;
      trilho.scrollTo({ left: cards[atual].offsetLeft - cards[0].offsetLeft, behavior: suave && !reduz ? 'smooth' : 'auto' });
    };
    const marca = () => {
      const i = Math.round(trilho.scrollLeft / passo());
      atual = Math.min(i, cards.length - 1);
      pontos.forEach((b, k) => b.setAttribute('aria-selected', String(k === Math.min(atual, cards.length - 1))));
    };
    trilho.addEventListener('scroll', () => { cancelAnimationFrame(mexendo); mexendo = requestAnimationFrame(marca); }, { passive: true });
    $$('[data-car]', car).forEach(b => b.addEventListener('click', () => { vai(atual + Number(b.dataset.car)); reinicia(); }));
    pontos.forEach((b, k) => b.addEventListener('click', () => { vai(Math.min(k, ultimo())); reinicia(); }));
    trilho.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); vai(atual + 1); reinicia(); } if (e.key === 'ArrowLeft') { e.preventDefault(); vai(atual - 1); reinicia(); } });
    // passa sozinho: só com tempo definido, sem movimento reduzido, visível, e sem a pessoa mexendo
    const roda = () => { clearInterval(timer); if (!tempo || reduz || parado || !visivel) return; timer = setInterval(() => vai(atual + 1), tempo); };
    const reinicia = () => { clearInterval(timer); setTimeout(roda, 2000); };
    if (tempo && !reduz) {
      new IntersectionObserver(([e]) => { visivel = e.isIntersecting; roda(); }, { threshold: 0.35 }).observe(car);
      ['pointerenter', 'focusin', 'touchstart'].forEach(ev => car.addEventListener(ev, () => clearInterval(timer), { passive: true }));
      ['pointerleave', 'focusout', 'touchend'].forEach(ev => car.addEventListener(ev, () => reinicia(), { passive: true }));
      pausaBtn?.addEventListener('click', () => { parado = !parado; pausaBtn.setAttribute('aria-pressed', String(parado)); pausaBtn.setAttribute('aria-label', parado ? 'Continuar o carrossel' : 'Pausar o carrossel'); roda(); });
      d.addEventListener('visibilitychange', () => { if (d.hidden) clearInterval(timer); else roda(); });
    } else pausaBtn?.remove();
  });

  /* ---------- mais vendidos: a foto segue o mouse ---------- */
  const rank = $('[data-rank]');
  if (rank && mouse && !reduz) {
    const fl = d.createElement('div'); fl.className = 'rank-flutua'; fl.setAttribute('aria-hidden', 'true');
    const im = d.createElement('img'); im.alt = ''; fl.append(im); d.body.append(fl);
    let x = 0, y = 0, cx = 0, cy = 0, rodando = false;
    const anda = () => { cx += (x - cx) * .16; cy += (y - cy) * .16; fl.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%,-50%) rotate(${(x - cx) * .03}deg)`; if (fl.classList.contains('on') || Math.abs(x - cx) > .5) requestAnimationFrame(anda); else rodando = false; };
    $$('.rank-linha', rank).forEach(a => {
      a.addEventListener('pointerenter', e => { im.src = a.dataset.foto; fl.classList.toggle('branco', a.dataset.fundo === 'branco'); x = cx = e.clientX + 150; y = cy = e.clientY; fl.classList.add('on'); if (!rodando) { rodando = true; requestAnimationFrame(anda); } });
      a.addEventListener('pointermove', e => { x = e.clientX + 150; y = e.clientY; });
      a.addEventListener('pointerleave', () => fl.classList.remove('on'));
    });
  }

  /* ---------- cartões que reagem ao mouse ---------- */
  if (mouse && !reduz) {
    $$('[data-inclina] .card').forEach(c => {
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; c.style.transform = `perspective(900px) rotateX(${py * -6}deg) rotateY(${px * 6}deg) translateY(-8px)`; });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
  }

  /* ---------- trocas ao vivo (até R$ 30 e beleza) ---------- */
  $$('[data-troca]').forEach(box => {
    const grupo = $(box.dataset.troca);
    const btns = $$('[data-valor]', box);
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const v = b.dataset.valor, campo = box.dataset.campo;
      grupo.classList.add('sai');
      setTimeout(() => {
        $$('[data-p]', grupo).forEach(c => {
          const ok = campo === 'preco' ? Number(c.dataset.p) <= Number(v) : (v === 'todos' || c.dataset.sub === v);
          c.classList.toggle('oculto', !ok);
        });
        grupo.classList.remove('sai');
      }, reduz ? 0 : 220);
    }));
  });

  /* ---------- catálogo: busca, categoria, subcategoria, preço e ordem ---------- */
  const cat = $('[data-catalogo]');
  if (cat) {
    const grade = $('.grade', cat), cards = $$('.card', grade), cont = $('[data-contagem]'), vazio = $('.vazio', cat);
    const est = { q: '', cat: cat.dataset.cat || 'todos', sub: 'todos', preco: cat.dataset.preco || 'todos', ordem: 'destaque' };
    const sem = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const aplica = () => {
      let n = 0;
      const vis = cards.filter(c => {
        const ok = (est.cat === 'todos' || c.dataset.cat === est.cat)
          && (est.sub === 'todos' || c.dataset.sub === est.sub)
          && (est.preco === 'todos' || Number(c.dataset.p) <= Number(est.preco))
          && (!est.q || sem(c.dataset.busca).includes(sem(est.q)));
        c.classList.toggle('oculto', !ok); if (ok) n++; return ok;
      });
      const ord = [...cards].sort((a, b) => est.ordem === 'menor' ? a.dataset.p - b.dataset.p : est.ordem === 'maior' ? b.dataset.p - a.dataset.p : a.dataset.i - b.dataset.i);
      ord.forEach((c, i) => { c.style.order = i; });
      if (cont) cont.textContent = n + (n === 1 ? ' achado' : ' achados');
      vazio?.classList.toggle('on', n === 0);
      // subcategorias que fazem sentido para a categoria escolhida
      $$('[data-f="sub"]', cat.closest('main')).forEach(b => { const s = b.dataset.v; b.classList.toggle('oculto', s !== 'todos' && est.cat !== 'todos' && b.dataset.c !== est.cat); });
      try { sessionStorage.setItem('filtros:' + location.pathname, JSON.stringify(est)); } catch {}
      vis.length;
    };
    const main = cat.closest('main');
    $$('[data-f]', main).forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.f, v = b.dataset.v; est[f] = v;
      if (f === 'cat') est.sub = 'todos';
      $$(`[data-f="${f}"]`, main).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v)));
      if (f === 'cat') $$('[data-f="sub"]', main).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === 'todos')));
      aplica();
    }));
    const busca = $('#busca', main);
    busca?.addEventListener('input', () => { est.q = busca.value.trim(); aplica(); });
    const ordem = $('#ordem', main);
    ordem?.addEventListener('change', () => { est.ordem = ordem.value; aplica(); });
    $('[data-abre-filtros]', main)?.addEventListener('click', e => { const f = e.currentTarget.closest('.filtros'); const on = f.classList.toggle('aberto'); e.currentTarget.setAttribute('aria-expanded', String(on)); });
    $('[data-limpa]', main)?.addEventListener('click', () => { est.q = ''; est.sub = 'todos'; est.preco = cat.dataset.preco || 'todos'; est.cat = cat.dataset.cat || 'todos'; if (busca) busca.value = ''; $$('[data-f]', main).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === est[x.dataset.f]))); aplica(); });
    // ?busca= e ?sub= vindos de outros links
    const qs = new URLSearchParams(location.search);
    const sq = qs.get('sub');
    if (sq && $(`[data-f="sub"][data-v="${CSS.escape(sq)}"]`, main)) { est.sub = sq; $$('[data-f="sub"]', main).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === sq))); }
    const q = qs.get('busca');
    if (q && busca) { busca.value = q; est.q = q; }
    if (location.hash === '#busca' && busca) setTimeout(() => busca.focus(), 300);
    aplica();
  }

  /* ---------- dúvidas: abre com altura animada ---------- */
  if (!reduz) $$('.faq details').forEach(dt => {
    const sm = $('summary', dt), rp = $('.resp', dt);
    sm.addEventListener('click', e => {
      e.preventDefault();
      if (dt.open) {
        const h = rp.offsetHeight; rp.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }).onfinish = () => { dt.open = false; ScrollTrigger?.refresh?.(); };
      } else {
        dt.open = true; const h = rp.offsetHeight; rp.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' }).onfinish = () => ScrollTrigger?.refresh?.();
      }
    });
  });

  /* ---------- palavras gigantes do tamanho exato da largura ---------- */
  const cabe = () => $$('[data-cabe]').forEach(el => {
    const pai = el.parentElement; const cs = getComputedStyle(pai);
    const livre = pai.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (Number(!largo() && el.dataset.cabeM != null ? el.dataset.cabeM : el.dataset.cabe) || 0);
    el.style.fontSize = ''; const base = parseFloat(getComputedStyle(el).fontSize); const w = el.scrollWidth;
    const maxVh = largo() && el.dataset.maxVh ? innerHeight * Number(el.dataset.maxVh) / 100 : 9999;
    if (w > 0) el.style.fontSize = Math.min(base * livre / w, Number(el.dataset.max) || 9999, maxVh) + 'px';
  });
  cabe(); d.fonts?.ready.then(cabe); let rc; addEventListener('resize', () => { clearTimeout(rc); rc = setTimeout(cabe, 120); });

  /* ---------- carregamento de marca: lembra que já mostrou ---------- */
  try { sessionStorage.setItem('abriu', '1'); } catch {}
  if (html.classList.contains('abrindo')) setTimeout(() => html.classList.remove('abrindo'), 1100);

  addEventListener('load', () => window.ScrollTrigger?.refresh());
}
