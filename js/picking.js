/**
 * Modo Picking: selección de OT, guía visual, escaneo QR, validación, beep/vibración, orden completada.
 */

(function () {
  const selectOrden = document.getElementById('select-orden-picking');
  const pickingContent = document.getElementById('picking-content');
  const guiaDescripcion = document.getElementById('guia-descripcion');
  const guiaUbicacion = document.getElementById('guia-ubicacion');
  const btnAbrirCamara = document.getElementById('btn-abrir-camara');
  const btnCerrarCamara = document.getElementById('btn-cerrar-camara');
  const scannerContainer = document.getElementById('scanner-container');
  const video = document.getElementById('scanner-video');
  const canvas = document.getElementById('scanner-canvas');
  const resultadoScan = document.getElementById('resultado-scan');
  const listaPicking = document.getElementById('lista-picking');
  const ordenCompletadaBanner = document.getElementById('orden-completada-banner');
  const inputCodigoBarras = document.getElementById('input-codigo-barras');

  let stream = null;
  let ordenActual = null;
  let rafId = null;

  async function llenarSelectPicking() {
    selectOrden.innerHTML = '<option value="">Elige una PO...</option>';
    try {
      const ordenes = await storage.getOrdenes();
      const pendientes = ordenes.filter(o => {
        const listos = (o.items || []).filter(i => i.escaneado).length;
        return listos < (o.items || []).length;
      });
      pendientes.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.id;
        opt.textContent = `PO ${o.nombre}`;
        selectOrden.appendChild(opt);
      });
    } catch (_) {}
  }

  async function actualizarVistaPicking() {
    if (!ordenActual) return;
    let orden;
    try {
      orden = await storage.getOrden(ordenActual);
    } catch (_) {
      orden = null;
    }
    if (!orden) return;
    ordenActual = orden.id;
    const items = orden.items || [];
    const pendientes = items.filter(i => !i.escaneado);
    const siguiente = pendientes[0];

    if (siguiente) {
      guiaDescripcion.textContent = siguiente.descripcion;
      guiaUbicacion.textContent = siguiente.pasillo;
    } else {
      guiaDescripcion.textContent = '—';
      guiaUbicacion.textContent = '—';
    }

    listaPicking.innerHTML = '';
    items.forEach(item => {
      const li = document.createElement('li');
      li.className = item.escaneado ? 'escaneado' : 'item-pendiente';
      const piezaPart = item.piezaDistribuidor ? ` <span class="item-pieza-dist">(${escapeHtml(item.piezaDistribuidor)})</span>` : '';
      li.innerHTML = item.escaneado
        ? `<span class="check">✓</span> ${escapeHtml(item.descripcion)}${piezaPart} <span class="ubicacion">${escapeHtml(item.pasillo)}</span>`
        : `${escapeHtml(item.descripcion)}${piezaPart} — ${escapeHtml(item.pasillo)}`;
      li.dataset.codigoBarras = storage.getCodigoBarrasItem ? storage.getCodigoBarrasItem(item) : (item.codigoBarras || item.codigoQR || '');
      if (!item.escaneado) {
        li.setAttribute('title', 'Toca para marcar como recogido');
        li.addEventListener('click', async function () {
          const codigo = li.dataset.codigoBarras;
          if (codigo) await onQRDetect(codigo);
        });
      }
      listaPicking.appendChild(li);
    });

    const todosListos = items.length > 0 && items.every(i => i.escaneado);
    if (todosListos) {
      ordenCompletadaBanner.classList.remove('hidden');
      resultadoScan.textContent = '';
      resultadoScan.className = 'resultado-scan';
      if (typeof playBeep === 'function') playBeep();
      showToast('PO completada. Lista para despacho.', 'ok');
      // Aquí podrías enviar notificación por correo o al sistema central (en MVP solo toast).
    } else {
      ordenCompletadaBanner.classList.add('hidden');
    }
  }

  selectOrden?.addEventListener('change', () => {
    const id = selectOrden.value;
    if (!id) {
      pickingContent.classList.add('hidden');
      ordenActual = null;
      return;
    }
    ordenActual = id;
    pickingContent.classList.remove('hidden');
    ordenCompletadaBanner.classList.add('hidden');
    resultadoScan.textContent = '';
    resultadoScan.className = 'resultado-scan';
    actualizarVistaPicking();
  });

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function codigoBarrasDeItem(it) {
    return storage.getCodigoBarrasItem ? storage.getCodigoBarrasItem(it) : (it.codigoBarras || it.codigoQR || '');
  }

  async function validarCodigo(codigoEscaneado) {
    let orden;
    try {
      orden = await storage.getOrden(ordenActual);
    } catch (_) {
      orden = null;
    }
    if (!orden || !orden.items) return { ok: false, mensaje: 'Orden no encontrada.' };
    const codigo = (codigoEscaneado || '').trim();
    const item = orden.items.find(i => codigoBarrasDeItem(i) === codigo || String(i.id) === codigo);
    if (item) {
      if (item.escaneado) {
        return { ok: false, mensaje: 'Este ítem ya fue escaneado.' };
      }
      item.escaneado = true;
      item.horaRecoleccion = new Date().toISOString();
      try {
        await storage.saveOrden(orden);
      } catch (_) {
        return { ok: false, mensaje: 'Error al guardar. Reintenta.' };
      }
      return { ok: true, item };
    }
    let todasOrdenes = [];
    try {
      todasOrdenes = await storage.getOrdenes();
    } catch (_) {}
    const otraOrden = todasOrdenes.find(o =>
      (o.items || []).some(i => codigoBarrasDeItem(i) === codigo || String(i.id) === codigo)
    );
    if (otraOrden) {
      return { ok: false, mensaje: `Error: Este producto pertenece a la PO ${otraOrden.nombre || otraOrden.id}, no a esta.` };
    }
    return { ok: false, mensaje: 'Código no reconocido. Escanea un ítem de esta orden.' };
  }

  async function onQRDetect(codigo) {
    const r = await validarCodigo(codigo);
    if (r.ok) {
      resultadoScan.className = 'resultado-scan ok';
      resultadoScan.textContent = '✓ Correcto: ' + r.item.descripcion;
      if (typeof playBeep === 'function') playBeep();
      if (typeof vibrateSuccess === 'function') vibrateSuccess();
      await actualizarVistaPicking();
    } else {
      resultadoScan.className = 'resultado-scan error';
      resultadoScan.textContent = r.mensaje;
      if (typeof vibrateError === 'function') vibrateError();
    }
  }

  function tick() {
    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA || !canvas) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = window.jsQR ? jsQR(imageData.data, imageData.width, imageData.height) : null;
    if (code && code.data) {
      onQRDetect(code.data.trim());
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  async function iniciarCamara() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = stream;
      await video.play();
      scannerContainer.classList.remove('hidden');
      resultadoScan.textContent = 'Enfoca el código QR en el recuadro';
      resultadoScan.className = 'resultado-scan';
      rafId = requestAnimationFrame(tick);
    } catch (err) {
      showToast('No se pudo acceder a la cámara: ' + (err.message || 'revisa permisos'), 'error');
    }
  }

  function detenerCamara() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    scannerContainer.classList.add('hidden');
  }

  // Lector de códigos: el valor de la etiqueta se escanea aquí (o se escribe)
  function procesarCodigoDesdeInput() {
    const codigo = inputCodigoBarras?.value?.trim();
    if (!codigo) return;
    if (!ordenActual) {
      showToast('Elige primero una PO', 'error');
      return;
    }
    onQRDetect(codigo);
    if (inputCodigoBarras) {
      inputCodigoBarras.value = '';
      inputCodigoBarras.focus();
    }
  }

  inputCodigoBarras?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      procesarCodigoDesdeInput();
    }
  });

  btnAbrirCamara?.addEventListener('click', () => {
    if (!ordenActual) {
      showToast('Elige primero una PO', 'error');
      return;
    }
    iniciarCamara();
  });

  btnCerrarCamara?.addEventListener('click', detenerCamara);

  window.addEventListener('section-changed', (e) => {
    if (e.detail?.sectionId !== 'picking') detenerCamara();
    if (e.detail?.sectionId === 'picking') llenarSelectPicking();
  });

  llenarSelectPicking();
})();
