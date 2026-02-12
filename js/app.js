/**
 * Navegación, modal Nueva OT y toast.
 */

(function () {
  const navItems = document.querySelectorAll('.nav-item');
  const sections = document.querySelectorAll('.section');
  const modal = document.getElementById('modal-nueva-orden');
  const modalBackdrop = modal?.querySelector('.modal-backdrop');
  const modalClose = document.getElementById('modal-nueva-orden-cerrar');
  const toastEl = document.getElementById('toast');

  function showSection(sectionId) {
    sections.forEach(s => s.classList.remove('active'));
    navItems.forEach(n => n.classList.remove('active'));
    const section = document.getElementById(sectionId);
    const navItem = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
    if (section) section.classList.add('active');
    if (navItem) navItem.classList.add('active');
    window.dispatchEvent(new CustomEvent('section-changed', { detail: { sectionId } }));
  }

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = item.getAttribute('data-section');
      if (sectionId) showSection(sectionId);
    });
  });

  // Hash para deep link
  function syncFromHash() {
    const hash = (window.location.hash || '#tablero').slice(1);
    if (hash && document.getElementById(hash)) showSection(hash);
  }
  window.addEventListener('hashchange', syncFromHash);
  syncFromHash();

  // Modal Nueva Orden
  document.getElementById('btn-nueva-orden')?.addEventListener('click', () => {
    modal?.classList.remove('hidden');
  });
  modalClose?.addEventListener('click', () => modal?.classList.add('hidden'));
  modalBackdrop?.addEventListener('click', () => modal?.classList.add('hidden'));

  // Form Nueva PO (solo crea la PO; los ítems se agregan con cada ingreso/etiqueta)
  document.getElementById('form-nueva-orden')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = document.getElementById('nueva-orden-nombre').value.trim();
    if (!nombre) return;
    try {
      const orden = await storage.addOrden(nombre);
      modal?.classList.add('hidden');
      document.getElementById('nueva-orden-nombre').value = '';
      showSection('tablero');
      if (typeof ordenesRender === 'function') await ordenesRender();
      showToast(orden ? 'PO creada: ' + orden.nombre : 'PO creada', 'ok');
    } catch (err) {
      showToast('Error al crear la PO. Revisa Supabase.', 'error');
    }
  });

  function showToast(message, type = 'ok') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = 'toast ' + (type === 'error' ? 'error' : 'ok');
    toastEl.classList.remove('hidden');
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => toastEl.classList.add('hidden'), 3000);
  }

  window.showSection = showSection;
  window.showToast = showToast;
})();
