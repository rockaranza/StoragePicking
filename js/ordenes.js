/**
 * Tablero de órdenes (semáforo) y detalle lista de compra.
 */

(function () {
  function estadoOrden(orden) {
    if (!orden.items || orden.items.length === 0) return 'rojo';
    const escaneados = orden.items.filter(i => i.escaneado).length;
    if (escaneados === orden.items.length) return 'verde';
    if (escaneados > 0) return 'amarillo';
    return 'rojo';
  }

  async function ordenesRender() {
    const list = document.getElementById('ordenes-list');
    const empty = document.getElementById('tablero-empty');
    if (!list) return;
    try {
      const ordenes = await storage.getOrdenes();
      list.innerHTML = '';
      if (ordenes.length === 0) {
        empty?.classList.remove('hidden');
        return;
      }
      empty?.classList.add('hidden');
      ordenes.forEach(orden => {
        const sem = estadoOrden(orden);
        const total = orden.items.length;
        const listos = orden.items.filter(i => i.escaneado).length;
        const sub = total === 0 ? 'Sin items' : `${listos} de ${total} productos`;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'orden-card';
        card.innerHTML = `
          <span class="semaforo ${sem}" aria-label="${sem}"></span>
          <div class="orden-card-info">
            <div class="orden-card-titulo">${escapeHtml(orden.nombre)}</div>
            <div class="orden-card-sub">PO ${escapeHtml(orden.nombre)} · ${sub}</div>
          </div>
        `;
        card.addEventListener('click', () => abrirDetalleOrden(orden.id));
        list.appendChild(card);
      });
    } catch (err) {
      list.innerHTML = '';
      empty?.classList.remove('hidden');
      if (window.showToast) showToast('Error al cargar PO', 'error');
    }
  }

  async function abrirDetalleOrden(ordenId) {
    let orden;
    try {
      orden = await storage.getOrden(ordenId);
    } catch (_) {
      orden = null;
    }
    if (!orden) return;
    document.getElementById('orden-detalle-titulo').textContent = `PO ${orden.nombre}`;
    const list = document.getElementById('lista-compra');
    list.innerHTML = '';
    orden.items.forEach(item => {
      const li = document.createElement('div');
      li.className = 'item' + (item.escaneado ? ' escaneado' : '');
      const codigoBarras = storage.getCodigoBarrasItem ? storage.getCodigoBarrasItem(item) : (item.codigoBarras || item.codigoQR || '');
      const piezaLine = item.piezaDistribuidor
        ? `<span class="item-pieza-dist">Pieza distribuidor: ${escapeHtml(item.piezaDistribuidor)}</span>`
        : '';
      const barcodeLine = codigoBarras ? `<span class="item-codigo-barras">Cód. barras: ${escapeHtml(codigoBarras)}</span>` : '';
      li.innerHTML = `
        <div class="item-texto">
          <span>${item.escaneado ? '✓ ' : ''}${escapeHtml(item.descripcion)}</span>
          ${piezaLine}
          ${barcodeLine}
          <span class="ubicacion">${escapeHtml(item.pasillo)}</span>
        </div>
      `;
      list.appendChild(li);
    });
    showSection('orden-detalle');
  }

  document.getElementById('btn-back-tablero')?.addEventListener('click', () => {
    showSection('tablero');
    ordenesRender();
  });

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  window.ordenesRender = ordenesRender;

  window.addEventListener('section-changed', () => {
    if (document.getElementById('tablero')?.classList.contains('active')) {
      ordenesRender();
    }
  });
  ordenesRender();
})();
