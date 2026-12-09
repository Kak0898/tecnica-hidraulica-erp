# Etiquetado de inventario con NIIMBOT B1

## Primera etiqueta

1. En TH Control, entra en **Inventario** con la empresa correcta. Busca un solo artículo por nombre, código o número de serie. Comprueba que el botón diga **Etiquetas NIIMBOT (1)** y descarga el Excel.
2. En la [aplicación oficial NIIMBOT](https://www.niimbot.com/sg/downloadCenter), selecciona la B1 y configura la medida de la etiqueta que dice el rollo. Crea el diseño e importa el Excel de **Etiquetas** como datos de impresión por lote.
3. Añade un objeto **QR** y vincúlalo a la columna `QR`. Añade texto visible con `Codigo` y, si cabe, `Nombre`. `QR` es el identificador de la ficha; `Codigo` es el código interno para leer a simple vista. Mantén margen blanco alrededor del QR, sin texto encima.
4. Imprime una etiqueta y verifica el resultado antes de imprimir las demás. Para un lote, vuelve al inventario, selecciona **Todo** o una categoría y exporta la cantidad deseada. Cada fila del Excel corresponde a una referencia; indica las copias en NIIMBOT según lo que vas a etiquetar.

## Pistola o terminal

- **APK TH Inventario (POScenter Basic / SmartPDA):** en POScan o Scan Code, habilita **Broadcast Mode** como única salida y selecciona **None** en `Add End Mark`. En `Output Broadcast Settings`, usa `android.intent.action.SCANRESULT` como `Action` y `value` como `Data Key`; la APK también acepta `barcode_string`. Si el equipo tiene un ajuste de paquete de destino, usa `cl.tecnicahidraulica.inventario`. Abre la APK con Tailscale conectado e inicia sesión con un usuario que tenga acceso a Inventario. Verás **Listo para escanear** cuando terminen de cargar las fichas.
- **Modo navegador o respaldo:** usa **Keyboard Simulate** y sufijo **Enter** dentro del perfil usado por TH Control. No actives Broadcast y Keyboard al mismo tiempo. Si hay otro software de bodega en el equipo, anota primero la configuración original.
- **Pistola externa:** empareja en modo teclado (Bluetooth HID) o conecta por USB como teclado, según el modelo. Habilita lectura QR si el equipo es 2D y está desactivada.
- Prueba primero con un campo de texto: el gatillo debe escribir el código completo. En el navegador del equipo, abre TH Control con `/?scanner=1` para entrar directamente a Inventario. Toca **Escanear o buscar código** y lee la etiqueta. Si el lector no envía Enter, pulsa la lupa para confirmar.
- Verifica dos lecturas seguidas, un QR y un código interno ya existente. El resultado debe mostrar la ficha correcta y dejar el campo listo para el siguiente código. Un código repetido o no encontrado se notifica; no crea artículos ni ajusta existencias. Este flujo identifica artículos, no guarda un conteo físico.

Referencias: [NIIMBOT B1 e impresión por lote](https://www.niimbot.com/sg/hardware/detail/HPC250522074010000007), [documentación POScan de Cleverence](https://www.cleverence.ru/articles/it-i-razrabotka/-nastroyki-skanera-tsd-dlya-raboty-v-prilozheniyah-i-s-raznymi-kodami/).

## Compilar la APK de prueba

Con JDK 21, SDK de Android (API 36) y `ANDROID_HOME` configurado, ejecuta `npm ci` y `npm run android:apk`. El archivo queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Por defecto usa el servidor Tailscale `http://100.90.206.111:3001`; puedes definir `TH_SCANNER_ERP_URL` al compilar para apuntar a otro origen de TH Control, siempre con acceso privado o HTTPS. La APK carga la versión publicada del ERP; no sincroniza cambios fuera de línea. Esta compilación tiene firma de prueba y no es una publicación de Play Store.
