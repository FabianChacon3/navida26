# Lista de Navidad 2026

Mini aplicación web ligera y accesible para compartir por WhatsApp (sin cuentas, sin registro y sin instalar apps). Sirve únicamente para anotar el **nombre** y **qué le gustaría recibir** a cada persona o mascota, e incluye la opción de **añadir a alguien** nuevo.

## Archivos del proyecto

- `index.html`: pantalla principal (el único enlace que se comparte por WhatsApp).
- `escribir.html`: formulario para elegir un nombre de la lista y escribir qué le gustaría recibir, o añadir a alguien nuevo.
- `ver.html`: vista de tarjetas agrupadas en **Personas** y **Mascotas**, con buscador y filtros (`Con idea` / `Por escribir`).
- `styles.css`: estilos accesibles, responsivos y sin dependencias externas.
- `config.js`: único archivo de configuración (título, URL de Apps Script, número de WhatsApp de ayuda y campos).
- `Code.gs`: API para Google Apps Script conectada a Google Sheets (incluye la lista precargada).

---

## Guía paso a paso para ponerla en línea

### 1. Crear la hoja de cálculo y pegar `Code.gs`
1. Crea una hoja nueva en Google Sheets (por ejemplo: `Lista de Navidad 2026`).
2. En el menú superior, abre **Extensiones → Apps Script**.
3. Borra el código de ejemplo en `Code.gs`, pega todo el contenido de `Code.gs` de esta carpeta y guarda (`Ctrl + S`).

### 2. Ejecutar `configurar` y autorizar permisos
1. En la barra superior del editor de Apps Script, selecciona la función **`configurar`** y pulsa **Ejecutar**.
   *(Si ya tenías una pestaña `Lista` creada con una versión anterior, bórrala primero para que `configurar` la vuelva a crear con las 5 columnas nuevas).*
2. Google pedirá permisos para acceder a la hoja de cálculo: acepta con **Revisar permisos → Elegir tu cuenta → Configuración avanzada → Ir a… (no seguro) → Permitir**.
3. Regresa a la hoja de cálculo y confirma que se creó la pestaña **`Lista`** con estos encabezados:
   `id | seccion | nombre | deseo | imagen | ultima_actualizacion`
   y con los **27 registros precargados** (20 **Personas** y 7 **Mascotas**). Volver a ejecutar `configurar` no duplica filas. *(Si ya tenías la hoja anterior de 5 columnas, `Code.gs` inserta la columna `imagen` automáticamente sin perder ningún dato).*

### 3. Implementar como aplicación web
1. En Apps Script, pulsa **Implementar → Nueva implementación**.
2. Elige tipo **Aplicación web**.
3. Configura:
   - **Ejecutar como:** Yo
   - **Quién puede acceder:** Cualquier persona
4. Pulsa **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).

### 4. Configurar `config.js`
Abre `config.js` y edita:
- `apiUrl`: reemplaza `PEGA_AQUI_TU_URL_DE_APPS_SCRIPT` por la URL `/exec` que copiaste.
- `whatsappAyuda`: reemplaza el número de ejemplo (`573001234567`) por tu número real (solo dígitos: código de país + número). Si lo dejas vacío (`""`), el enlace de ayuda se ocultará automáticamente.
- `fields`: define los campos del formulario (`seccion`, `nombre`, `deseo` e `imagen`).
  - **Importante:** si agregas, quitas o renombras campos en `config.js`, actualiza también `CAMPOS`, `ETIQUETAS`, `LISTA_INICIAL` y `anchos` en `Code.gs`, y borra la hoja `Lista` para que `configurar` la regenere con las columnas nuevas.

### 5. Probar la URL `/exec` y la app local
1. Abre tu URL `/exec` directamente en el navegador. Debe responder un JSON similar a:
   `{"ok":true,"registros":[...],"actualizado":"..."}`
2. Para probar la app en tu equipo antes de publicarla, abre una terminal dentro de esta carpeta y ejecuta `python -m http.server 8000`. Luego entra a `http://localhost:8000`.

### 6. Publicar en GitHub Pages
1. Crea un repositorio en GitHub (por ejemplo `lista-navidad-2026`).
2. Sube los archivos `index.html`, `escribir.html`, `ver.html`, `styles.css` y `config.js` a la rama `main` (en la carpeta raíz). Puedes subir también `README.md`; no hace falta subir `Code.gs` (aunque no contiene secretos si `PIN_COMPARTIDO` está vacío).
3. En el repositorio, ve a **Settings → Pages**.
4. En **Build and deployment**, elige **Deploy from a branch**, rama **`main`**, carpeta **`/ (root)`**, y pulsa **Save**.
5. Espera un minuto a que aparezca la URL pública de GitHub Pages y ábrela desde el **navegador interno de WhatsApp** enviándote el enlace a ti mismo para comprobar la vista previa y los botones.

### 7. Activar el PIN opcional
1. En Apps Script (`Code.gs`), cambia:
   ```js
   const PIN_COMPARTIDO = 'Navidad2026';
   ```
   (usa la clave que quieras compartir con el grupo) y guarda.
2. Para que el cambio tome efecto en la misma URL `/exec`, ve a **Implementar → Gestionar implementaciones → Editar (lápiz) → Versión: Nueva versión → Implementar**.
3. No necesitas cambiar `config.js`: la app mostrará automáticamente una ventana para escribir el PIN cuando el servidor responda `PIN_REQUERIDO` o `PIN_INCORRECTO`.

---

## Notas importantes

- **Lista precargada:** al ejecutar `configurar` por primera vez se cargan las 20 **Personas** (Martha Cecilia, Orlando, Mery, Armando, Pipe, Jennifer, Paquita, Gabriel, La Nonita, Myriam, Luis Carlos, Angie, Yudith, Alejo, Maleja, Sofi, Luis, Marelvi, Camilo y Aura) y las 7 **Mascotas** (Lucky, Saby, Manolo, Ernesto, Mike, Agatha y Buddy). Además, desde **Añadir a alguien** en la app se puede agregar cualquier persona o mascota nueva.
- **Imágenes y enlaces de referencia:** la columna `imagen` guarda únicamente un enlace (`http://` o `https://`), manteniendo toda la base de datos en Google Sheets. Si el enlace apunta a una foto directa o a un archivo compartido de Google Drive, la imagen se muestra dentro de la tarjeta en **Ver la lista**; si es una página de tienda (MercadoLibre, Amazon, etc.), se muestra un botón **Ver referencia** para abrirla en una pestaña nueva.
- **Sin borrado:** no existe botón de eliminar para evitar accidentes en el celular; si necesitas corregir un nombre, una idea o un enlace, puedes editarlo directamente.
- **Seguridad del PIN:** el PIN opcional es una protección ligera compartida. No guardes datos sensibles ni publiques tu `PIN_COMPARTIDO` en un repositorio público.
- **Cambio de título y vista previa en WhatsApp:** los bots de vista previa de WhatsApp no ejecutan JavaScript. Si cambias `titulo` en `config.js`, actualiza también `<title>`, `og:title` y `og:description` en `index.html`, `escribir.html` y `ver.html`.
- **Caché local:** el navegador guarda una copia rápida en `localStorage` para abrir la lista al instante y luego la actualiza desde Google Sheets en segundo plano.
