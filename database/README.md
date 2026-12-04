# PostgreSQL propio

## Crear usuario y base

Ejemplo para PostgreSQL instalado en Ubuntu o Debian:

```bash
sudo -u postgres psql
```

```sql
create user intranet with password 'CAMBIAR_CLAVE_SEGURA' bypassrls;
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
end
$$;
grant authenticated to intranet;
grant usage on schema auth to authenticated;
grant select, insert, update, delete on auth.users to authenticated;
create database intranet owner intranet;
\q
```

Los roles se crean una sola vez por servidor PostgreSQL. Si el usuario ya existe,
prepáralo con `alter role intranet bypassrls;`, los `grant` anteriores y una clave
segura. `intranet` es un rol técnico exclusivo del servidor: nunca se entrega al
navegador. La API cambia localmente al rol `authenticated` para que PostgreSQL
aplique las políticas RLS en cada petición de usuario.

Configura la misma conexión en `DATABASE_URL`, ejecuta `npm run db:init` y luego `npm run db:seed`.

## SQL integral

`postgresql.sql` se genera uniendo la compatibilidad para PostgreSQL estándar, el esquema completo del ERP, Recursos Humanos y los permisos de la API.

Para regenerarlo después de modificar alguno de esos archivos:

```bash
npm run db:schema
npm run db:smoke
```

La prueba `db:smoke` levanta un PostgreSQL embebido temporal, instala el SQL
integral y comprueba permisos de importación y aislamiento entre empresas.

También puede instalarse directamente:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/postgresql.sql
```

El SQL integral es destructivo para las tablas del ERP y debe utilizarse sobre una base vacía. Para una instalación con datos se deben preparar migraciones incrementales.

## Actualizar una instalación con datos

Para habilitar **Comercial → TH G-Marketing** en una instalación existente, aplica
la migración incremental con el propietario de la base y despliega la versión de
la intranet que incluye el módulo:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/20261203-g-marketing.sql
```

Los administradores tienen acceso al módulo y pueden conceder acceso operativo
desde **Usuarios y permisos**. La revisión de borradores queda reservada a los
administradores. El registro de prospectos y licitaciones admite carga manual.
Si se configura `MERCADO_PUBLICO_TICKET` en el servidor, el formulario de
licitaciones también permite precargar datos públicos por identificador para
que el operador revise y complete la ficha antes de guardarla. Marcar un
prospecto como contactado crea las tareas internas de los días 3, 7 y 15 en
`America/Santiago`. El módulo no está conectado a proveedores de envío.

### Cargar prospectos investigados por un agente

En **TH G-Marketing → Prospectos → Importar JSON** se puede adjuntar o pegar
una lista JSON de hasta 100 prospectos. La vista previa muestra la evidencia,
marca duplicados por razón social, RUT o dominio en la empresa activa, y permite
elegir qué filas válidas se guardan. No se validan los hechos de forma automática.
El lote no modifica fichas existentes ni marca prospectos como contactados.

Cada objeto requiere `razon_social`, `rubro`, `comuna`, `region`, `fuente`
(URL pública), `evidencia` (hechos comprobados) e `investigado_el` (`AAAA-MM-DD`).
Son opcionales `nombre_comercial`, `rut`, `sitio_web`, `correo`, `telefono`,
`direccion`, `servicio`, `inferencias` y `confianza` (`baja`, `media` o `alta`).
No inventar datos faltantes. Los puntajes opcionales son enteros:
`compatibilidad` (0–30), `necesidad` (0–25), `cercania`, `contacto` y
`recurrencia` (0–15 cada uno).

Las migraciones incrementales no borran cotizaciones, personas ni comprobantes. Para habilitar reglas personales de vendedores, recálculo e importación de cotizaciones con folios repetidos:

```bash
cd /var/www/desarrollo/intranet
npm run db:seed:comisiones-importacion
```

Este comando elimina únicamente la restricción que obligaba a que el número visible de cotización fuera único. Cada documento continúa identificado de forma segura por su `id`; los importados además utilizan `serie_cotizacion`, fecha e `importacion_uid`.

Para habilitar órdenes de trabajo imprimibles y copiar el contenido técnico desde
cotizaciones guardadas:

```bash
cd /var/www/desarrollo/intranet
npm run db:seed:ordenes-formato
```

Este comando agrega columnas no destructivas a `ordenes_trabajo` y actualiza la
función `crear_ot_desde_cotizacion_documento(doc_id)`.
