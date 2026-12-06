/* Maltraña · main.js
   JavaScript propio, sin dependencias externas.
   - Despliegue con animación de altura (menú de celular y acordeón)
   - Pestañas (escritorio) y acordeón (celular) que comparten el mismo HTML
   - Menú de celular y selector de idioma
   - Zoom de fotos de producto, foto por tamaño, carta de coctelería y relato */

/* ------------------------------------------------------------
   Despliegue con animación de altura
   abrir/cerrar un bloque: .is-open = abierto; mientras se anima lleva
   .is-collapsing (altura animada en style.css). Sin animación si el
   sistema pide reducir movimiento o si animar = false.
   ------------------------------------------------------------ */
const desplegar = (el, abrir, animar = true) => {
  if (!el) return;
  const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(el._finDespliegue);
  if (!animar || reducir) {
    el.classList.remove('is-collapsing');
    el.style.height = '';
    el.classList.toggle('is-open', abrir);
    return;
  }
  const terminar = () => {
    el.classList.remove('is-collapsing');
    el.style.height = '';
  };
  if (abrir) {
    el.classList.add('is-open', 'is-collapsing');
    el.style.height = `${el.scrollHeight}px`;
  } else {
    el.style.height = `${el.getBoundingClientRect().height}px`;
    void el.offsetHeight; // fija la altura actual antes de animar a 0
    el.classList.add('is-collapsing');
    el.classList.remove('is-open');
    el.style.height = '';
  }
  el._finDespliegue = setTimeout(terminar, 360); // dura lo mismo que la transición (.35s)
};

(() => {
  // Altura real del header fijo → variable CSS --site-header-height
  // (la usan la imagen sticky y los enlaces internos para no quedar tapados)
  const header = document.querySelector('.site-header');
  if (header) {
    const setH = () => document.documentElement.style.setProperty('--site-header-height', `${header.offsetHeight}px`);
    new ResizeObserver(setH).observe(header);
    setH();
  }

  const wide = window.matchMedia('(min-width: 768px)');

  // En escritorio los .tabs__panel son paneles de pestañas; en celular son ítems de acordeón
  const syncRoles = () => {
    document.querySelectorAll('.tabs .tabs__panel').forEach((pane) => {
      const tab = document.querySelector(`[role="tab"][aria-controls="${pane.id}"]`);
      if (wide.matches) {
        pane.setAttribute('role', 'tabpanel');
        if (tab) pane.setAttribute('aria-labelledby', tab.id);
        pane.tabIndex = 0;
      } else {
        pane.removeAttribute('role');
        pane.removeAttribute('aria-labelledby');
        pane.removeAttribute('tabindex');
      }
    });
  };
  wide.addEventListener('change', syncRoles);
  syncRoles();

  // Pestañas y acordeón: elegir una pestaña abre su bloque del acordeón y
  // abrir un bloque del acordeón elige su pestaña (solo un bloque abierto)
  document.querySelectorAll('.tabs').forEach((caja) => {
    const tabs = [...caja.querySelectorAll('[role="tab"]')];
    const panelDe = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
    const bloques = [...caja.querySelectorAll('.accordion__collapse')];

    const abrirBloque = (col) => {
      bloques.forEach((c) => {
        const abrir = c === col;
        if (c.classList.contains('is-open') === abrir) return;
        desplegar(c, abrir, !wide.matches);
        const boton = caja.querySelector(`.accordion__button[aria-controls="${c.id}"]`);
        if (boton) boton.setAttribute('aria-expanded', String(abrir));
      });
    };

    const elegir = (tab, { foco = false, bloque = true } = {}) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panelDe(t).classList.toggle('active', on);
      });
      if (foco) tab.focus();
      if (bloque) abrirBloque(panelDe(tab).querySelector('.accordion__collapse'));
    };

    tabs.forEach((tab, i) => {
      tab.tabIndex = tab.classList.contains('active') ? 0 : -1;
      tab.addEventListener('click', () => elegir(tab));
      // Teclado: flechas, Inicio y Fin cambian de pestaña
      tab.addEventListener('keydown', (e) => {
        const n = tabs.length;
        const destino = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (destino === undefined) return;
        e.preventDefault();
        elegir(tabs[destino], { foco: true });
      });
    });

    caja.querySelectorAll('.accordion__button').forEach((boton) => {
      boton.addEventListener('click', () => {
        const col = document.getElementById(boton.getAttribute('aria-controls'));
        if (col.classList.contains('is-open')) {
          desplegar(col, false);
          boton.setAttribute('aria-expanded', 'false');
          return;
        }
        abrirBloque(col);
        const tab = tabs.find((t) => panelDe(t) === col.closest('.tabs__panel'));
        if (tab) elegir(tab, { bloque: false });
      });
    });
  });

  // Acercamiento suave de las fotos al hacer scroll.
  // Empieza cuando la sección entra al 80% de la pantalla y se detiene
  // 600px después, en 1.08 (8% más grande). Sin animación si el usuario
  // pidió reducir movimiento en su sistema.
  const MAX_ZOOM = 0.08;
  const DISTANCIA = 600;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fotos = [...document.querySelectorAll('.product__media img')];
  let pendiente = false;

  const actualizarZoom = () => {
    pendiente = false;
    const vh = window.innerHeight;
    fotos.forEach((img) => {
      if (reduce.matches) { img.style.removeProperty('--zoom'); return; }
      const seccion = img.closest('.product');
      const inicioAbs = seccion.getBoundingClientRect().top + window.scrollY - vh * 0.8;
      const avance = Math.min(Math.max((window.scrollY - Math.max(0, inicioAbs)) / DISTANCIA, 0), 1);
      img.style.setProperty('--zoom', (1 + avance * MAX_ZOOM).toFixed(4));
    });
  };
  const alHacerScroll = () => {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizarZoom); }
  };
  window.addEventListener('scroll', alHacerScroll, { passive: true });
  window.addEventListener('resize', alHacerScroll);
  actualizarZoom();
})();

/* ------------------------------------------------------------
   Foto por tamaño (Raicillas Maltraña)
   Escritorio (con mouse): al pasar el cursor por "250 ml" o "50 ml" se ve
   esa foto; al quitarlo vuelve la original.
   Celular: al picar un tamaño la foto cambia y se queda hasta picar otro;
   si la foto no está a la vista, la pantalla sube hasta ella.
   Al recargar siempre vuelve la foto original.
   ------------------------------------------------------------ */
(() => {
  const conMouse = window.matchMedia('(hover: hover) and (min-width: 768px)');
  const mostrar = (figura, size) => {
    if (!size || size === '750') delete figura.dataset.show;   // 750 ml = foto original
    else figura.dataset.show = size;
  };
  document.querySelectorAll('.product').forEach((producto) => {
    const figura = producto.querySelector('.product__media');
    const pills = [...producto.querySelectorAll('.pill--size')];
    if (!figura || !pills.length) return;
    pills.forEach((pill) => {
      // Escritorio: solo mientras el cursor está encima
      pill.addEventListener('mouseenter', () => { if (conMouse.matches) mostrar(figura, pill.dataset.size); });
      pill.addEventListener('mouseleave', () => { if (conMouse.matches) mostrar(figura, null); });
      // Celular: se queda elegido
      pill.addEventListener('click', () => {
        if (conMouse.matches) return;
        pills.forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
        mostrar(figura, pill.dataset.size);
        const caja = figura.getBoundingClientRect();
        const header = document.querySelector('.site-header')?.offsetHeight || 0;
        if (caja.top < header || caja.bottom > window.innerHeight) {
          const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: window.scrollY + caja.top - header - 16, behavior: suave ? 'smooth' : 'auto' });
        }
      });
    });
  });
})();

/* ------------------------------------------------------------
   Menú de celular
   Al abrirse: el ícono cambia a una cruz (CSS), el resto de la página
   se oscurece y se difumina, y picar fuera del menú lo cierra.
   ------------------------------------------------------------ */
(() => {
  const menu = document.getElementById('site-nav');
  const boton = document.querySelector('.navbar__toggler');
  if (!menu || !boton) return;
  const velo = document.createElement('div');
  velo.className = 'menu-veil';
  document.body.appendChild(velo);
  const abrirMenu = (abrir) => {
    boton.setAttribute('aria-expanded', String(abrir));
    document.documentElement.classList.toggle('menu-open', abrir);
    desplegar(menu, abrir);
  };
  boton.addEventListener('click', () => abrirMenu(!menu.classList.contains('is-open')));
  velo.addEventListener('click', () => abrirMenu(false));
})();

/* ------------------------------------------------------------
   Pilares (Distribución)
   Escritorio: al picar un pilar se abre su lista
   y la foto grande cambia. En celular todos se ven completos (CSS).
   ------------------------------------------------------------ */
(() => {
  const pilares = [...document.querySelectorAll('.pillar')];
  const fotos = [...document.querySelectorAll('.pillars__photo')];
  if (!pilares.length) return;
  const activar = (i) => {
    pilares.forEach((p, n) => {
      p.classList.toggle('is-active', n === i);
      p.querySelector('.pillar__head').setAttribute('aria-expanded', String(n === i));
    });
    fotos.forEach((f, n) => f.classList.toggle('is-active', n === i));
  };
  pilares.forEach((p, i) => {
    p.querySelector('.pillar__head').addEventListener('click', () => activar(i));
  });
})();

/* ------------------------------------------------------------
   Carta de coctelería
   - Marca en la barra la categoría que estás viendo (IntersectionObserver).
   - --category-nav-height: alto de la barra, para que al picar una categoría
     su título no quede escondido debajo del header y la barra.
   ------------------------------------------------------------ */
(() => {
  const nav = document.getElementById('catnav');
  if (!nav) return;
  const medir = () => document.documentElement.style.setProperty('--category-nav-height', nav.offsetHeight + 'px');
  medir();
  new ResizeObserver(medir).observe(nav);
  // Marca la categoría cuyo bloque cruza una franja a ~35% de la pantalla
  const links = [...nav.querySelectorAll('.category-nav__link')];
  const grupos = links.map((a) => document.querySelector(a.hash)).filter(Boolean);
  const marcar = (id) => links.forEach((a) => {
    const on = a.hash === '#' + id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  // Al picar una categoría: se marca de inmediato y la barra no cambia
  // mientras la página baja (si no, iría marcando las categorías por las que pasa)
  let fijada = null;
  let soltar;
  links.forEach((a) => a.addEventListener('click', () => {
    fijada = a.hash.slice(1);
    marcar(fijada);
    clearTimeout(soltar);
    soltar = setTimeout(() => { fijada = null; }, 1200);
  }));
  const obs = new IntersectionObserver((entradas) => {
    if (fijada) return;
    entradas.forEach((e) => { if (e.isIntersecting) marcar(e.target.id); });
  }, { rootMargin: '-35% 0px -60% 0px', threshold: 0 });
  grupos.forEach((g) => obs.observe(g));
})();

/* ------------------------------------------------------------
   Relato del proceso (Raicilla, escritorio)
   El momento que cruza el centro de la pantalla se ilumina y la foto
   fija de la izquierda cambia a la suya.
   ------------------------------------------------------------ */
(() => {
  const pasos = [...document.querySelectorAll('.story__step')];
  const fotos = [...document.querySelectorAll('.story__photo')];
  if (!pasos.length) return;
  const titulo = document.querySelector('.story__title');
  const activar = (i) => {
    pasos.forEach((p, n) => p.classList.toggle('is-active', n === i));
    fotos.forEach((f, n) => f.classList.toggle('is-active', n === i));
    // en el último momento el título se desvanece, para que no se quede solo al final
    if (titulo) titulo.classList.toggle('is-faded', i === pasos.length - 1);
  };
  const obs = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => { if (e.isIntersecting) activar(Number(e.target.dataset.step)); });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  pasos.forEach((p) => obs.observe(p));
})();
