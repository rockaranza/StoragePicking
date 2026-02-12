# Control de Inventario – MVP

MVP en HTML, CSS y JavaScript para control de inventario (ingreso/egreso), pensado para uso en celular. Usa **Supabase** como base de datos.

## Configurar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En el **SQL Editor** del proyecto, ejecuta el script `supabase/schema.sql` (crea las tablas y políticas RLS).
3. En **Project Settings → API** copia la **URL** y la **anon public** key.
4. Edita `js/supabase-config.js` y asigna:
   ```js
   window.__SUPABASE__ = {
     url: 'https://TU_PROYECTO.supabase.co',
     anonKey: 'eyJhbGc...'
   };
   ```
   O bien define las variables y úsalas en config (por ejemplo desde un build o servidor).

Si no configuras Supabase, la app cargará vacía y las acciones de guardar fallarán con un aviso.

## Cómo probar

1. Abre `index.html` en el navegador (en escritorio o en el móvil).
2. **En el celular**: para que la cámara funcione, sirve la app desde un servidor local por **HTTPS** o usa `http://localhost` (Chrome en Android permite cámara en localhost).

### Servidor local rápido

```bash
# Desde la carpeta control-inventario
npx serve .
# o
python3 -m http.server 8080
```

Luego en el celular entra a `http://TU_IP:8080` (misma red WiFi).

## Flujos

### 1. Recepción y etiquetado (Ingreso)

- **Nuevo Ingreso** → Elige la Orden de Trabajo (OT) en el desplegable.
- Se genera un **identificador único** (puedes regenerar si quieres).
- Opcional: descripción del producto.
- **Imprimir etiqueta**: en el MVP se abre una ventana con el código para imprimir (en producción sería envío por Bluetooth a la impresora).
- **Registrar ingreso**: guarda el ingreso y añade el ítem a la OT con ese código; así el QR impreso coincidirá al escanear en Picking.

### 2. Gestión de órdenes (Tablero)

- Lista de Órdenes de Trabajo con **semáforo**:
  - Rojo: orden vacía o sin ítems escaneados.
  - Amarillo: algunos ítems escaneados.
  - Verde: todos los ítems escaneados (lista para despacho).
- Toca una orden para ver la **lista de compra** (ítems y ubicación).

Crear orden: **+ Nueva OT** → nombre y lista de ítems (uno por línea: `Descripción | Pasillo`).

### 3. Búsqueda y escaneo (Picking)

- Elige la **OT** a preparar.
- La app muestra la **guía visual**: siguiente ítem y ubicación (ej. Pasillo B).
- **Escanear QR**: abre la cámara; al escanear:
  - **Correcto**: beep, ítem tachado, hora registrada.
  - **Error** (código de otra OT): vibración y mensaje: *"Este producto pertenece a la OT #X, no a esta"*.
- Al escanear el último ítem: aviso **Orden completada** y toast de lista para despacho.

## Tecnologías

- **Supabase**: base de datos (PostgreSQL) y API en tiempo real.
- **jsQR** (CDN): lectura de códigos QR desde el vídeo de la cámara.
- **qrcodejs**: generación de códigos QR para etiquetas.
- **Web Audio API**: beep de éxito.
- **Vibration API**: vibración en error (cuando el navegador lo permite).
- **MediaDevices**: acceso a la cámara para escaneo.

## Estructura

```
control-inventario/
├── index.html
├── env.example           # Ejemplo de variables (opcional)
├── supabase/
│   └── schema.sql        # Script SQL: tablas y RLS
├── css/styles.css
├── js/
│   ├── supabase-config.js  # URL y anon key de Supabase
│   ├── supabase-client.js  # Inicialización del cliente
│   ├── storage.js          # Capa de datos (Supabase)
│   ├── audio.js            # beep y vibración
│   ├── app.js              # navegación, modal Nueva OT, toast
│   ├── ordenes.js          # tablero y detalle lista de compra
│   ├── ingreso.js          # nuevo ingreso, etiqueta QR, registro
│   └── picking.js          # selección OT, guía, escaneo QR, validación
└── README.md
```

## Notas

- **Impresión real por Bluetooth**: en navegador se puede usar Web Bluetooth para hablar con la impresora; en el MVP la “impresión” es una ventana con el código para imprimir o probar.
- **Notificación al completar orden**: en el MVP solo se muestra toast; luego se puede integrar envío por correo o a un sistema central.
