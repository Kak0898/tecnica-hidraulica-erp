# Etiquetado de inventario con NIIMBOT B1

## Primera etiqueta

1. En TH Control, entra en **Inventario** con la empresa correcta. Busca un solo artículo por nombre, código o número de serie. Comprueba que el botón diga **Etiquetas NIIMBOT (1)** y descarga el Excel.
2. En la [aplicación oficial NIIMBOT](https://www.niimbot.com/sg/downloadCenter), selecciona la B1 y configura la medida de la etiqueta que dice el rollo. Crea el diseño e importa el Excel de **Etiquetas** como datos de impresión por lote.
3. Añade un objeto **QR** y vincúlalo a la columna `QR`. Añade texto visible con `Codigo` y, si cabe, `Nombre`. `QR` es el identificador de la ficha; `Codigo` es el código interno para leer a simple vista. Mantén margen blanco alrededor del QR, sin texto encima.
4. Imprime una etiqueta y verifica el resultado antes de imprimir las demás. Para un lote, vuelve al inventario, selecciona **Todo** o una categoría y exporta la cantidad deseada. Cada fila del Excel corresponde a una referencia; indica las copias en NIIMBOT según lo que vas a etiquetar.

## Pistola o terminal

- **POScenter Basic / SmartPDA:** si aparece POScan, usa salida **Keyboard Simulate** y sufijo **Enter** (`Add End Mark`) en el perfil usado por TH Control. Evita combinar dos modos de salida en ese perfil. Si hay otro software de bodega en el equipo, anota primero la configuración original.
- **Pistola externa:** empareja en modo teclado (Bluetooth HID) o conecta por USB como teclado, según el modelo. Habilita lectura QR si el equipo es 2D y está desactivada.
- Prueba primero con un campo de texto: el gatillo debe escribir el código completo. En el navegador del equipo, abre TH Control con `/?scanner=1` para entrar directamente a Inventario. Toca **Escanear o buscar código** y lee la etiqueta. Si el lector no envía Enter, pulsa la lupa para confirmar.
- Verifica dos lecturas seguidas, un QR y un código interno ya existente. El resultado debe mostrar la ficha correcta y dejar el campo listo para el siguiente código. Un código repetido o no encontrado se notifica; no crea artículos ni ajusta existencias. Este flujo identifica artículos, no guarda un conteo físico.

Referencias: [NIIMBOT B1 e impresión por lote](https://www.niimbot.com/sg/hardware/detail/HPC250522074010000007), [documentación POScan de Cleverence](https://www.cleverence.ru/articles/it-i-razrabotka/-nastroyki-skanera-tsd-dlya-raboty-v-prilozheniyah-i-s-raznymi-kodami/).
