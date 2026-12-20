(function () {
  'use strict';

  /* ============================================================
     CONFIGURACIÓN — este es el único archivo que debes editar
     para conectar la app con tu lista.
     ============================================================ */
  const CONFIG = {
    titulo: 'Lista de Navidad 2026',

    // Pega aquí la URL de tu implementación de Apps Script (termina en /exec).
    apiUrl: 'https://script.google.com/macros/s/AKfycbz7xEsnMT_KQClB6rD8wTkFsqbRHfEQ6e46yZKxOGmG84WaO9PPxw9UZjzokpLYy38/exec',

    // Número de WhatsApp para ayuda, solo dígitos (código de país + número).
    // Déjalo vacío ("") si no quieres mostrar el enlace de ayuda.
    whatsappAyuda: '573144656779',

    // Clave interna para la caché local. Cámbiala si haces una lista nueva.
    cacheKey: 'listaNavidad2026',
    locale: 'es',

    // Campos principales de cada persona o mascota.
    // Las ideas de regalo (varias opciones por persona) se gestionan en la hoja "Opciones".
    maxOpciones: 6,
    maxOpcionDesc: 300,
    maxOpcionUrl: 500,
    fields: [
      {
        id: 'seccion',
        label: 'Sección',
        type: 'radio',
        required: true,
        options: ['Personas', 'Mascotas'],
        default: 'Personas'
      },
      {
        id: 'nombre',
        label: 'Nombre',
        type: 'text',
        required: true,
        maxLength: 120,
        autocomplete: 'name',
        placeholder: 'Ej.: Martha Cecilia o Lucky'
      }
    ]
  };

  /* ============================================================
     A partir de aquí no necesitas cambiar nada para usar la app.
     ============================================================ */
  const API_PLACEHOLDER = 'PEGA_AQUI_TU_URL_DE_APPS_SCRIPT';
  const CACHE_KEY = CONFIG.cacheKey + '_datos';
  const PIN_KEY = CONFIG.cacheKey + '_pin';
  const TIMEOUT_MS = 25000;

  const MSG = {
    sinConfigurar: 'La lista todavía no está conectada. Avisa a quien la organiza.',
    red: 'No se pudo conectar. Revisa tu internet e intenta de nuevo.',
    tiempo: 'La conexión está tardando demasiado. Revisa tu internet e intenta de nuevo.',
    respuesta: 'No pudimos entender la respuesta. Intenta de nuevo en un momento.',
    general: 'No se pudo completar la operación. Intenta de nuevo en un momento.'
  };

  function crearError(codigo, mensaje) {
    const err = new Error(mensaje);
    err.codigo = codigo;
    err.amigable = true;
    return err;
  }

  function urlApi() {
    const raw = String(CONFIG.apiUrl || '').trim();
    if (!raw || raw === API_PLACEHOLDER) return '';
    try {
      const u = new URL(raw);
      const hostValido = u.protocol === 'https:' && /(^|\.)google\.com$/i.test(u.hostname);
      if (!hostValido || !/\/exec$/.test(u.pathname)) return '';
      return u.toString();
    } catch (e) {
      return '';
    }
  }

  function apiConfigurada() {
    return urlApi() !== '';
  }

  /* ---------- Caché local (tolerante a errores de almacenamiento) ---------- */
  function limpiarOpciones(lista, fallbackDeseo, fallbackImagen) {
    if (Array.isArray(lista)) {
      return lista
        .filter(function (o) { return o && typeof o === 'object'; })
        .map(function (o) {
          return {
            id: o.id === undefined || o.id === null ? '' : String(o.id),
            descripcion: o.descripcion === undefined || o.descripcion === null ? '' : String(o.descripcion),
            enlace: o.enlace === undefined || o.enlace === null ? '' : String(o.enlace)
          };
        })
        .filter(function (o) { return o.descripcion.trim() !== '' || o.enlace.trim() !== ''; });
    }
    const desc = fallbackDeseo === undefined || fallbackDeseo === null ? '' : String(fallbackDeseo);
    const link = fallbackImagen === undefined || fallbackImagen === null ? '' : String(fallbackImagen);
    if (desc.trim() !== '' || link.trim() !== '') {
      return [{ id: '', descripcion: desc, enlace: link }];
    }
    return [];
  }

  function limpiarRegistros(lista) {
    if (!Array.isArray(lista)) return [];
    return lista
      .filter(function (r) { return r && typeof r === 'object' && r.id !== undefined && r.id !== null && String(r.id).trim() !== ''; })
      .map(function (r) {
        const reg = { id: String(r.id) };
        CONFIG.fields.forEach(function (f) {
          reg[f.id] = r[f.id] === undefined || r[f.id] === null ? '' : String(r[f.id]);
        });
        const deseo = r.deseo === undefined || r.deseo === null ? '' : String(r.deseo);
        const imagen = r.imagen === undefined || r.imagen === null ? '' : String(r.imagen);
        reg.opciones = limpiarOpciones(r.opciones, deseo, imagen);
        reg.deseo = reg.opciones.length ? reg.opciones[0].descripcion : deseo;
        reg.imagen = reg.opciones.length ? reg.opciones[0].enlace : imagen;
        reg.ultima_actualizacion = typeof r.ultima_actualizacion === 'string' ? r.ultima_actualizacion : '';
        return reg;
      });
  }

  function leerCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !Array.isArray(obj.registros)) return null;
      return {
        registros: limpiarRegistros(obj.registros),
        actualizado: typeof obj.actualizado === 'string' ? obj.actualizado : '',
        guardadoEn: Number(obj.guardadoEn) || 0
      };
    } catch (e) {
      return null;
    }
  }

  function guardarCache(registros, actualizado) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        registros: Array.isArray(registros) ? registros : [],
        actualizado: actualizado || new Date().toISOString(),
        guardadoEn: Date.now()
      }));
    } catch (e) {
      /* Sin almacenamiento disponible: la app sigue funcionando en línea. */
    }
  }

  function fusionarEnCache(registro) {
    const cache = leerCache();
    if (!cache || !registro) return;
    const regs = cache.registros.slice();
    const i = regs.findIndex(function (r) { return r.id === registro.id; });
    if (i >= 0) regs[i] = registro;
    else regs.push(registro);
    guardarCache(regs, new Date().toISOString());
  }

  /* ---------- PIN opcional (se activa en Code.gs) ---------- */
  function leerPin() {
    try { return sessionStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; }
  }

  function guardarPin(pin) {
    try { sessionStorage.setItem(PIN_KEY, pin); } catch (e) { /* nada */ }
  }

  function borrarPin() {
    try { sessionStorage.removeItem(PIN_KEY); } catch (e) { /* nada */ }
  }

  let pinResolver = null;
  let pinFocoPrevio = null;

  function crearModalPin() {
    const overlay = document.createElement('div');
    overlay.id = 'pinOverlay';
    overlay.className = 'pin-overlay';
    overlay.hidden = true;
    overlay.innerHTML = [
      '<div class="pin-panel" role="dialog" aria-modal="true" aria-labelledby="pinTitulo" aria-describedby="pinAyuda">',
      '  <div class="pin-icono" aria-hidden="true">',
      '    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
      '  </div>',
      '  <h2 id="pinTitulo">Lista privada</h2>',
      '  <p id="pinAyuda">Esta lista es privada. Escribe el PIN para continuar.</p>',
      '  <form id="pinForm" novalidate>',
      '    <label for="pinInput">PIN</label>',
      '    <input id="pinInput" name="pin" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="40" required>',
      '    <p id="pinError" class="campo-error" role="alert" hidden></p>',
      '    <div class="pin-acciones">',
      '      <button type="submit" class="btn btn-primario">Continuar</button>',
      '      <button type="button" class="btn btn-secundario" id="pinCancelar">Cancelar</button>',
      '    </div>',
      '  </form>',
      '</div>'
    ].join('\n');
    document.body.appendChild(overlay);

    const form = overlay.querySelector('#pinForm');
    const input = overlay.querySelector('#pinInput');
    const error = overlay.querySelector('#pinError');
    const cancelar = overlay.querySelector('#pinCancelar');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const valor = input.value.trim();
      if (!valor) {
        error.textContent = 'Escribe el PIN para continuar.';
        error.hidden = false;
        input.focus();
        return;
      }
      cerrarPin(valor);
    });

    cancelar.addEventListener('click', function () { cerrarPin(null); });

    overlay.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cerrarPin(null);
        return;
      }
      if (ev.key !== 'Tab') return;
      const foc = Array.prototype.slice
        .call(overlay.querySelectorAll('button, input, [href]'))
        .filter(function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!foc.length) return;
      const primero = foc[0];
      const ultimo = foc[foc.length - 1];
      if (ev.shiftKey && document.activeElement === primero) {
        ev.preventDefault();
        ultimo.focus();
      } else if (!ev.shiftKey && document.activeElement === ultimo) {
        ev.preventDefault();
        primero.focus();
      }
    });

    return overlay;
  }

  function cerrarPin(valor) {
    const overlay = document.getElementById('pinOverlay');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('pin-abierto');
    const resolver = pinResolver;
    pinResolver = null;
    const foco = pinFocoPrevio;
    pinFocoPrevio = null;
    if (foco && typeof foco.focus === 'function') {
      try { foco.focus(); } catch (e) { /* nada */ }
    }
    if (resolver) resolver(valor);
  }

  function pedirPin(esIncorrecto) {
    return new Promise(function (resolve) {
      const overlay = document.getElementById('pinOverlay') || crearModalPin();
      if (pinResolver) {
        const anterior = pinResolver;
        pinResolver = null;
        anterior(null);
      }
      pinResolver = resolve;
      pinFocoPrevio = document.activeElement;

      const input = overlay.querySelector('#pinInput');
      const error = overlay.querySelector('#pinError');
      const ayuda = overlay.querySelector('#pinAyuda');
      input.value = '';
      error.textContent = '';
      error.hidden = true;
      ayuda.textContent = esIncorrecto
        ? 'El PIN no es correcto. Inténtalo de nuevo.'
        : 'Esta lista es privada. Escribe el PIN para continuar.';
      overlay.hidden = false;
      document.body.classList.add('pin-abierto');
      window.setTimeout(function () { input.focus(); }, 30);
    });
  }

  /* ---------- Llamadas a la API ---------- */
  async function solicitar(metodo, params, body, intentoPin) {
    const base = urlApi();
    if (!base) throw crearError('SIN_CONFIGURAR', MSG.sinConfigurar);

    const url = new URL(base);
    url.searchParams.set('t', String(Date.now()));
    if (metodo === 'GET' && params) {
      Object.keys(params).forEach(function (k) {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          url.searchParams.set(k, String(params[k]));
        }
      });
    }

    const pin = leerPin();
    if (pin && metodo === 'GET') url.searchParams.set('pin', pin);

    const opciones = {
      method: metodo,
      cache: 'no-store',
      redirect: 'follow'
    };
    if (metodo === 'POST') {
      // text/plain evita el preflight CORS que Apps Script no puede responder.
      opciones.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
      opciones.body = JSON.stringify(Object.assign({}, body || {}, pin ? { pin: pin } : {}));
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    opciones.signal = ctrl.signal;

    let resp;
    let texto;
    try {
      resp = await fetch(url.toString(), opciones);
      texto = await resp.text();
    } catch (err) {
      if (err && err.name === 'AbortError') throw crearError('TIEMPO', MSG.tiempo);
      throw crearError('RED', MSG.red);
    } finally {
      window.clearTimeout(timer);
    }

    if (!resp.ok) throw crearError('RED', MSG.red);

    let data;
    try {
      data = JSON.parse(texto);
    } catch (e) {
      throw crearError('RESPUESTA', MSG.respuesta);
    }
    if (!data || typeof data !== 'object') throw crearError('RESPUESTA', MSG.respuesta);

    if (!data.ok) {
      if ((data.codigo === 'PIN_REQUERIDO' || data.codigo === 'PIN_INCORRECTO') && intentoPin < 3) {
        borrarPin();
        const pinNuevo = await pedirPin(data.codigo === 'PIN_INCORRECTO');
        if (pinNuevo === null) throw crearError('PIN_CANCELADO', 'No se ingresó el PIN.');
        guardarPin(pinNuevo);
        return solicitar(metodo, params, body, intentoPin + 1);
      }
      if (data.codigo === 'PIN_INCORRECTO') borrarPin();
      const mensaje = typeof data.mensaje === 'string' && data.mensaje.trim() ? data.mensaje : MSG.general;
      throw crearError(data.codigo || 'ERROR', mensaje);
    }

    return data;
  }

  async function listar() {
    const data = await solicitar('GET', null, null, 0);
    return {
      registros: limpiarRegistros(data.registros),
      actualizado: typeof data.actualizado === 'string' ? data.actualizado : new Date().toISOString()
    };
  }

  async function guardar(accion, campos, id, opciones) {
    if (accion !== 'crear' && accion !== 'editar') {
      throw crearError('ACCION', MSG.general);
    }
    if (accion === 'editar' && !id) {
      throw crearError('DATOS', 'Elige primero el registro que quieres editar.');
    }
    const body = { accion: accion, campos: campos || {} };
    if (accion === 'editar') body.id = id;
    if (Array.isArray(opciones)) body.opciones = opciones;
    const data = await solicitar('POST', null, body, 0);
    const regs = limpiarRegistros([data.registro]);
    if (!regs.length) {
      throw crearError('RESPUESTA', 'No pudimos confirmar el guardado. Revisa la lista antes de intentar de nuevo.');
    }
    return regs[0];
  }

  /* ---------- Utilidades de texto y fecha ---------- */
  function normalizarTexto(texto) {
    return String(texto === undefined || texto === null ? '' : texto)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function ordenarRegistros(lista) {
    return (Array.isArray(lista) ? lista.slice() : []).sort(function (a, b) {
      const porNombre = String(a.nombre || '').localeCompare(String(b.nombre || ''), CONFIG.locale || 'es', { sensitivity: 'base' });
      if (porNombre !== 0) return porNombre;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function formatearFecha(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(CONFIG.locale || 'es', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit'
      }).format(d);
    } catch (e) {
      return d.toLocaleString();
    }
  }

  function textoActualizado(ts) {
    const tiempo = Number(ts) || 0;
    if (!tiempo) return '';
    const seg = Math.max(0, Math.floor((Date.now() - tiempo) / 1000));
    if (seg < 45) return 'Actualizado hace un momento';
    const min = Math.floor(seg / 60);
    if (min < 60) return 'Actualizado hace ' + min + ' min';
    const horas = Math.floor(min / 60);
    if (horas < 24) return 'Actualizado hace ' + horas + ' h';
    return 'Actualizado el ' + formatearFecha(new Date(tiempo).toISOString());
  }

  function nombreTiendaAmigable(hostname) {
    const h = String(hostname || '').toLowerCase().replace(/^(www|m|articulo|producto|shop|tienda)\./i, '');
    if (h.indexOf('mercadolibre') !== -1) return 'MercadoLibre';
    if (h.indexOf('amazon') !== -1) return 'Amazon';
    if (h === 'drive.google.com') return 'Google Drive';
    if (h.indexOf('falabella') !== -1) return 'Falabella';
    if (h.indexOf('exito.com') !== -1) return 'Éxito';
    if (h.indexOf('zara.com') !== -1) return 'Zara';
    if (h.indexOf('instagram.com') !== -1) return 'Instagram';
    if (h.indexOf('pinterest') !== -1) return 'Pinterest';
    if (h.indexOf('aliexpress') !== -1) return 'AliExpress';
    if (h.indexOf('temu.com') !== -1) return 'Temu';
    if (h.indexOf('shein') !== -1) return 'Shein';
    if (h.indexOf('linio') !== -1) return 'Linio';
    if (h.indexOf('alkosto') !== -1) return 'Alkosto';
    return h;
  }

  function resolverEnlaceImagen(raw) {
    let val = String(raw === undefined || raw === null ? '' : raw).replace(/\s+/g, '').trim();
    if (!val) return null;
    if (/^www\./i.test(val)) val = 'https://' + val;
    let u;
    try {
      u = new URL(val);
    } catch (e) {
      return null;
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname || u.hostname.indexOf('.') === -1) return null;

    const href = u.toString();
    let imgSrc = href;

    if (/^drive\.google\.com$/i.test(u.hostname)) {
      const mFile = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idParam = u.searchParams.get('id');
      const driveId = mFile ? mFile[1] : (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam) ? idParam : '');
      if (driveId) {
        imgSrc = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(driveId) + '&sz=w800';
      }
    }

    const dominio = u.hostname.replace(/^www\./i, '');
    return {
      href: href,
      imgSrc: imgSrc,
      dominio: dominio,
      etiquetaTienda: nombreTiendaAmigable(u.hostname)
    };
  }

  function urlAyuda() {
    const numero = String(CONFIG.whatsappAyuda || '').replace(/\D/g, '');
    if (numero.length < 8) return '';
    const texto = 'Hola, necesito ayuda con la ' + CONFIG.titulo + '.';
    return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
  }

  function iniciarComun() {
    document.querySelectorAll('[data-app-titulo]').forEach(function (el) {
      el.textContent = CONFIG.titulo;
    });
    const pagina = document.body.getAttribute('data-pagina');
    document.title = CONFIG.titulo + (pagina ? ' · ' + pagina : '');

    const url = urlAyuda();
    document.querySelectorAll('[data-ayuda-whatsapp]').forEach(function (a) {
      if (url) {
        a.href = url;
        a.hidden = false;
      } else {
        a.hidden = true;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarComun);
  } else {
    iniciarComun();
  }

  window.Lista = {
    config: CONFIG,
    apiConfigurada: apiConfigurada,
    listar: listar,
    guardar: guardar,
    leerCache: leerCache,
    guardarCache: guardarCache,
    fusionarEnCache: fusionarEnCache,
    limpiarRegistros: limpiarRegistros,
    normalizarTexto: normalizarTexto,
    ordenarRegistros: ordenarRegistros,
    formatearFecha: formatearFecha,
    textoActualizado: textoActualizado,
    resolverEnlaceImagen: resolverEnlaceImagen,
    urlAyuda: urlAyuda
  };
})();
