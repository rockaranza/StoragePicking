/**
 * Cliente Supabase para el navegador.
 * Requiere: supabase-config.js y la librería @supabase/supabase-js cargada antes.
 */
(function () {
  var conf = window.__SUPABASE__ || {};
  var url = conf.url;
  var key = conf.anonKey;
  if (!url || !key) {
    console.warn('Supabase: faltan url o anonKey en window.__SUPABASE__. Edita js/supabase-config.js.');
    window.supabase = null;
    return;
  }
  var createClientFn = window.createClient || (window.supabase && window.supabase.createClient);
  if (typeof createClientFn === 'function') {
    window.supabase = createClientFn(url, key);
  } else {
    console.warn('Supabase: carga el script @supabase/supabase-js antes de supabase-client.js');
    window.supabase = null;
  }
})();
