/**
 * Recepción y etiquetado: Nuevo Ingreso, selector OT, ID único (código QR), Imprimir.
 */

(function () {
  const form = document.getElementById('form-ingreso');
  const selectOrden = document.getElementById('select-orden-ingreso');
  const idGeneradoTexto = document.getElementById('id-generado-texto');
  const idPiezaDistribuidor = document.getElementById('id-pieza-distribuidor');
  const qrcodeContainer = document.getElementById('qrcode-container');
  const btnRegenerar = document.getElementById('btn-regenerar-id');
  const btnImprimir = document.getElementById('btn-imprimir-etiqueta');
  const inputPiezaDistribuidor = document.getElementById('ingreso-pieza-distribuidor');

  let currentId = '';

  async function llenarSelectOrdenes() {
    selectOrden.innerHTML = '<option value="">Selecciona una PO...</option>';
    try {
      const ordenes = await storage.getOrdenes();
      ordenes.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.id;
        opt.setAttribute('data-nombre', o.nombre || '');
        opt.textContent = `PO ${o.nombre}`;
        selectOrden.appendChild(opt);
      });
    } catch (_) {}
  }

  function dibujarQR(container, valor) {
    if (!container) return;
    container.innerHTML = '';
    if (!valor || !window.QRCode) {
      container.classList.add('empty');
      return;
    }
    try {
      new QRCode(container, { text: valor, width: 180, height: 180 });
      container.classList.remove('empty');
    } catch (e) {
      container.classList.add('empty');
    }
  }

  function limpiarQR() {
    if (qrcodeContainer) {
      qrcodeContainer.innerHTML = '';
      qrcodeContainer.classList.add('empty');
    }
  }

  async function generarId() {
    try {
      currentId = await storage.obtenerCodigoBarrasUnico();
    } catch (_) {
      currentId = storage.generarIdUnico ? storage.generarIdUnico() : 'IN-' + Date.now();
    }
    if (idGeneradoTexto) idGeneradoTexto.textContent = currentId;
    if (qrcodeContainer) dibujarQR(qrcodeContainer, currentId);
    return currentId;
  }

  function actualizarPiezaDistribuidorEnPantalla() {
    const valor = inputPiezaDistribuidor?.value?.trim();
    if (!idPiezaDistribuidor) return;
    if (valor) {
      idPiezaDistribuidor.textContent = 'Pieza distribuidor: ' + valor;
      idPiezaDistribuidor.classList.remove('hidden');
    } else {
      idPiezaDistribuidor.textContent = '';
      idPiezaDistribuidor.classList.add('hidden');
    }
  }

  function vaciarId() {
    currentId = '';
    if (idGeneradoTexto) idGeneradoTexto.textContent = '—';
    limpiarQR();
    if (idPiezaDistribuidor) {
      idPiezaDistribuidor.textContent = '';
      idPiezaDistribuidor.classList.add('hidden');
    }
  }

  inputPiezaDistribuidor?.addEventListener('input', actualizarPiezaDistribuidorEnPantalla);
  inputPiezaDistribuidor?.addEventListener('change', actualizarPiezaDistribuidorEnPantalla);

  btnRegenerar?.addEventListener('click', () => generarId());

  selectOrden?.addEventListener('change', () => {
    if (selectOrden.value) generarId();
    else vaciarId();
  });

  function generarQRParaImpresion(codigo) {
    if (!window.QRCode || !codigo) return null;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;left:-9999px;top:0;';
    document.body.appendChild(wrap);
    try {
      new QRCode(wrap, { text: codigo, width: 220, height: 220 });
      const canvas = wrap.querySelector('canvas');
      const dataUrl = canvas && canvas.toDataURL ? canvas.toDataURL('image/png') : '';
      document.body.removeChild(wrap);
      return dataUrl || null;
    } catch (e) {
      if (wrap.parentNode) document.body.removeChild(wrap);
      return null;
    }
  }

  btnImprimir?.addEventListener('click', async () => {
    if (!currentId) await generarId();
    if (!currentId) return;
    const qrDataUrl = generarQRParaImpresion(currentId);
    if (!qrDataUrl) {
      showToast('No se pudo generar el código QR. Reintenta.', 'error');
      return;
    }
    showToast('Etiqueta lista para imprimir.', 'ok');
    if (typeof window.print !== 'function') return;
    const win = window.open('', '_blank');
    const poNombre = selectOrden.selectedOptions[0]?.getAttribute('data-nombre') || selectOrden.selectedOptions[0]?.text || '—';
    const idTexto = escapeHtml(currentId);
    const piezaDistHtml = (inputPiezaDistribuidor?.value || '').trim()
      ? `<p class="etiqueta-pieza">${escapeHtml((inputPiezaDistribuidor.value || '').trim())}</p>`
      : '';
    win.document.write(`
      <!DOCTYPE html><html><head><title>Etiqueta</title><meta charset="UTF-8"><style>
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        body { font-family: sans-serif; padding: 20px; text-align: center; max-width: 340px; margin: 0 auto; }
        .etiqueta-po { color: #333; font-size: 20px; font-weight: 700; margin-bottom: 8px; }
        .etiqueta-pieza { color: #555; font-size: 16px; margin-bottom: 12px; }
        .qr-wrap { background: #fff; padding: 16px; margin: 12px 0; border: 1px solid #ddd; border-radius: 8px; }
        .qr-img { display: block; width: 100%; max-width: 260px; height: auto; margin: 0 auto; min-height: 200px; }
        .qr-leyenda { font-size: 11px; color: #444; margin-top: 6px; word-break: break-all; }
      </style></head><body>
      <p class="etiqueta-po">PO ${escapeHtml(poNombre)}</p>
      ${piezaDistHtml}
      <div class="qr-wrap">
        <img id="etiqueta-qr" alt="Código QR" class="qr-img">
        <p class="qr-leyenda">${idTexto}</p>
      </div>
      </body></html>
    `);
    win.document.close();
    const img = win.document.getElementById('etiqueta-qr');
    if (img) img.src = qrDataUrl;
    setTimeout(function () {
      win.print();
      win.close();
    }, 300);
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ordenId = selectOrden.value;
    if (!ordenId) {
      showToast('Elige una PO', 'error');
      return;
    }
    if (!currentId) await generarId();
    const descripcion = document.getElementById('ingreso-descripcion')?.value?.trim();
    const piezaDistribuidor = inputPiezaDistribuidor?.value?.trim() || undefined;
    try {
      await storage.addIngreso(ordenId, currentId, descripcion || undefined, piezaDistribuidor);
      showToast('Ingreso registrado: ' + currentId, 'ok');
      form.reset();
      vaciarId();
      actualizarPiezaDistribuidorEnPantalla();
      if (typeof ordenesRender === 'function') await ordenesRender();
    } catch (err) {
      showToast('Error al registrar ingreso. Revisa Supabase.', 'error');
    }
  });

  window.addEventListener('section-changed', async (e) => {
    if (e.detail?.sectionId === 'ingreso') {
      await llenarSelectOrdenes();
      if (selectOrden.value) await generarId();
      else vaciarId();
      actualizarPiezaDistribuidorEnPantalla();
    }
  });

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  llenarSelectOrdenes();
})();
