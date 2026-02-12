/**
 * Persistencia con Supabase.
 * Cada producto (ítem) tiene un código de barras/QR único (codigo_barras).
 * Todas las operaciones son async; la app debe usar await.
 */

(function () {
  var client = window.supabase;

  function itemFromRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      codigoBarras: row.codigo_barras,
      codigoQR: row.codigo_barras,
      descripcion: row.descripcion || '',
      pasillo: row.pasillo || '—',
      escaneado: !!row.escaneado,
      horaRecoleccion: row.hora_recoleccion || null,
      piezaDistribuidor: row.pieza_distribuidor || null
    };
  }

  function ordenFromRow(row, items) {
    if (!row) return null;
    return {
      id: row.id,
      nombre: row.nombre || '',
      fechaCreacion: row.fecha_creacion || row.created_at,
      items: (items || []).map(itemFromRow)
    };
  }

  function getCodigoBarrasItem(item) {
    return item.codigoBarras != null ? item.codigoBarras : (item.codigoQR || '');
  }

  var storage = {
    async getOrdenes() {
      if (!client) return [];
      var res = await client.from('ordenes').select('*').order('id', { ascending: false });
      if (res.error) return [];
      var ordenes = res.data || [];
      if (ordenes.length === 0) return [];
      var ids = ordenes.map(function (o) { return o.id; });
      var itemsRes = await client.from('orden_items').select('*').in('orden_id', ids);
      var itemsRows = itemsRes.data || [];
      var byOrden = {};
      itemsRows.forEach(function (row) {
        var oid = row.orden_id;
        if (!byOrden[oid]) byOrden[oid] = [];
        byOrden[oid].push(row);
      });
      return ordenes.map(function (o) { return ordenFromRow(o, byOrden[o.id] || []); });
    },

    async getOrden(id) {
      if (!client) return null;
      var res = await client.from('ordenes').select('*').eq('id', id).single();
      if (res.error || !res.data) return null;
      var itemsRes = await client.from('orden_items').select('*').eq('orden_id', id).order('created_at');
      var items = (itemsRes.data || []).map(function (row) { return itemFromRow(row); });
      return ordenFromRow(res.data, itemsRes.data || []);
    },

    async saveOrden(orden) {
      if (!orden) return orden;
      if (!client) throw new Error('Supabase no configurado');
      await client.from('ordenes').update({
        nombre: orden.nombre,
        fecha_creacion: orden.fechaCreacion
      }).eq('id', orden.id);
      var items = orden.items || [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        await client.from('orden_items').update({
          escaneado: !!it.escaneado,
          hora_recoleccion: it.horaRecoleccion || null,
          descripcion: it.descripcion,
          pasillo: it.pasillo || '—',
          pieza_distribuidor: it.piezaDistribuidor || null
        }).eq('id', it.id);
      }
      return orden;
    },

    generarIdUnico: function () {
      var t = Date.now().toString(36).toUpperCase();
      var r = Math.random().toString(36).slice(2, 8).toUpperCase();
      return 'IN-' + t + '-' + r;
    },

    async obtenerCodigoBarrasUnico() {
      if (!client) return this.generarIdUnico();
      var codigo;
      var intentos = 0;
      do {
        codigo = this.generarIdUnico();
        var res = await client.from('orden_items').select('id').eq('codigo_barras', codigo).maybeSingle();
        if (res.error) return codigo;
        if (!res.data) return codigo;
        intentos++;
        if (intentos > 100) return codigo;
      } while (res.data);
      return codigo;
    },

    async addOrden(nombre) {
      if (!client) throw new Error('Supabase no configurado');
      var ins = await client.from('ordenes').insert({ nombre: nombre }).select('id').single();
      if (ins.error || !ins.data) return null;
      return this.getOrden(ins.data.id);
    },

    async getIngresos() {
      if (!client) return [];
      var res = await client.from('ingresos').select('*').order('id', { ascending: false });
      if (res.error) return [];
      return (res.data || []).map(function (row) {
        return {
          id: row.id,
          ordenId: row.orden_id,
          identificador: row.codigo_barras,
          descripcion: row.descripcion,
          piezaDistribuidor: row.pieza_distribuidor,
          fecha: row.fecha
        };
      });
    },

    async addIngreso(ordenId, identificador, descripcion, piezaDistribuidor) {
      if (!client) throw new Error('Supabase no configurado');
      var desc = descripcion || 'Ingreso ' + identificador;
      await client.from('ingresos').insert({
        orden_id: Number(ordenId),
        codigo_barras: identificador,
        descripcion: desc,
        pieza_distribuidor: piezaDistribuidor || null
      });
      await client.from('orden_items').insert({
        orden_id: Number(ordenId),
        codigo_barras: identificador,
        descripcion: desc,
        pieza_distribuidor: piezaDistribuidor || null,
        pasillo: '—',
        escaneado: false
      });
      return this.getOrden(ordenId);
    }
  };

  storage.getCodigoBarrasItem = getCodigoBarrasItem;
  window.storage = storage;
})();
