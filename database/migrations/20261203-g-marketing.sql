begin;

insert into public.sistema_modulos (clave, nombre, grupo, orden)
values ('g_marketing', 'TH G-Marketing', 'comercial', 165)
on conflict (clave) do nothing;

create table if not exists public.gm_prospectos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  razon_social text not null check (length(trim(razon_social)) between 1 and 250),
  nombre_comercial text,
  rut text,
  sitio_web text check (sitio_web ~* '^https?://[^[:space:]]+$'),
  rubro text not null check (length(trim(rubro)) > 0),
  comuna text not null check (length(trim(comuna)) > 0),
  region text not null check (length(trim(region)) > 0),
  correo text,
  telefono text,
  direccion text,
  fuente text not null check (fuente ~* '^https?://[^[:space:]]+$'),
  evidencia text not null check (length(trim(evidencia)) > 0),
  inferencias text,
  servicio text,
  investigado_el date not null default ((now() at time zone 'America/Santiago')::date),
  confianza text not null default 'media' check (confianza in ('baja', 'media', 'alta')),
  compatibilidad smallint not null default 0 check (compatibilidad between 0 and 30),
  necesidad smallint not null default 0 check (necesidad between 0 and 25),
  cercania smallint not null default 0 check (cercania between 0 and 15),
  contacto smallint not null default 0 check (contacto between 0 and 15),
  recurrencia smallint not null default 0 check (recurrencia between 0 and 15),
  puntaje smallint generated always as (compatibilidad + necesidad + cercania + contacto + recurrencia) stored,
  etapa text not null default 'prospecto' check (etapa in (
    'prospecto', 'investigado', 'calificado', 'contactado', 'interesado', 'visita_tecnica',
    'presupuesto_enviado', 'negociacion', 'adjudicado', 'rechazado', 'cliente_recurrente'
  )),
  no_contactar boolean not null default false,
  respondio boolean not null default false,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (empresa_id, id)
);

create unique index if not exists gm_prospecto_nombre_unico on public.gm_prospectos
  (empresa_id, regexp_replace(lower(trim(razon_social)), '[[:space:][:punct:]]+', '', 'g'));
create unique index if not exists gm_prospecto_rut_unico on public.gm_prospectos
  (empresa_id, regexp_replace(upper(rut), '[^0-9K]', '', 'g')) where nullif(trim(rut), '') is not null;
create unique index if not exists gm_prospecto_dominio_unico on public.gm_prospectos
  (empresa_id, substring(lower(sitio_web) from '^https?://(?:www\.)?([^/:?#]+)')) where sitio_web is not null;
create index if not exists gm_prospectos_empresa_fecha on public.gm_prospectos (empresa_id, created_at desc);

create table if not exists public.gm_seguimientos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  prospecto_id uuid not null,
  dia smallint not null check (dia in (3, 7, 15)),
  vence_el date not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'completado', 'cancelado')),
  foreign key (empresa_id, prospecto_id) references public.gm_prospectos(empresa_id, id) on delete cascade,
  unique (empresa_id, prospecto_id, dia)
);
create index if not exists gm_seguimientos_empresa_fecha on public.gm_seguimientos (empresa_id, vence_el);

create table if not exists public.gm_borradores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  prospecto_id uuid not null,
  canal text not null check (canal in ('correo', 'whatsapp', 'propuesta')),
  asunto text not null check (length(trim(asunto)) between 1 and 250),
  cuerpo text not null check (length(trim(cuerpo)) between 1 and 20000),
  estado text not null default 'borrador' check (estado in ('borrador', 'aprobado', 'rechazado', 'cancelado')),
  revisado_por uuid references auth.users(id) on delete set null,
  revisado_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (empresa_id, prospecto_id) references public.gm_prospectos(empresa_id, id) on delete cascade
);
create index if not exists gm_borradores_empresa_fecha on public.gm_borradores (empresa_id, created_at desc);

create table if not exists public.gm_licitaciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  portal text not null check (portal in ('Mercado Público', 'Wherex', 'RedNegocios', 'SICEP', 'Otro portal autorizado')),
  codigo text not null check (length(trim(codigo)) > 0),
  comprador text not null check (length(trim(comprador)) > 0),
  descripcion text not null check (length(trim(descripcion)) > 0),
  ubicacion text,
  publicada_el date,
  cierre_el date not null check (publicada_el is null or cierre_el >= publicada_el),
  presupuesto bigint check (presupuesto >= 0),
  enlace text not null check (enlace ~* '^https?://[^[:space:]]+$'),
  requisitos text,
  documentacion text,
  riesgos text,
  compatibilidad smallint not null default 0 check (compatibilidad between 0 and 100),
  estado text not null default 'en_revision' check (estado in ('en_revision', 'priorizada', 'descartada')),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists gm_licitacion_codigo_unico on public.gm_licitaciones (empresa_id, portal, lower(trim(codigo)));
create index if not exists gm_licitaciones_empresa_cierre on public.gm_licitaciones (empresa_id, cierre_el);

do $$
declare nombre text;
begin
  foreach nombre in array array['gm_prospectos', 'gm_seguimientos', 'gm_borradores', 'gm_licitaciones'] loop
    execute format('alter table public.%I enable row level security', nombre);
    execute format('drop policy if exists gm_acceso on public.%I', nombre);
    execute format('create policy gm_acceso on public.%I for all to authenticated using (public.has_module_permission(empresa_id, ''g_marketing'')) with check (public.has_module_permission(empresa_id, ''g_marketing''))', nombre);
    execute format('revoke delete on public.%I from authenticated', nombre);
    execute format('grant select, insert, update on public.%I to authenticated', nombre);
  end loop;
end;
$$;

create or replace function public.gm_auditar_alta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.created_by := auth.uid();
    new.created_at := now();
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create or replace function public.gm_validar_borrador()
returns trigger language plpgsql set search_path = '' as $$
declare prospecto public.gm_prospectos%rowtype;
begin
  if tg_op = 'UPDATE' then
    if old.estado <> 'borrador' or new.prospecto_id <> old.prospecto_id then
      raise exception 'Solo se pueden modificar borradores pendientes del mismo prospecto.';
    end if;
    if new.estado in ('aprobado', 'rechazado') then
      if not public.is_empresa_admin(new.empresa_id) or auth.uid() is null then
        raise exception 'La revisión requiere un administrador de la empresa.' using errcode = '42501';
      end if;
      if (new.canal, new.asunto, new.cuerpo) is distinct from (old.canal, old.asunto, old.cuerpo) then
        raise exception 'Guarda los cambios de contenido antes de revisar el borrador.';
      end if;
    end if;
  elsif new.estado <> 'borrador' then
    raise exception 'Una comunicación nueva debe comenzar como borrador.';
  end if;
  if new.estado in ('borrador', 'aprobado') then
    select * into prospecto from public.gm_prospectos
    where empresa_id = new.empresa_id and id = new.prospecto_id for update;
    if not found or prospecto.no_contactar or prospecto.etapa in ('rechazado', 'adjudicado', 'cliente_recurrente') then
      raise exception 'El prospecto está cerrado o tiene bloqueado el contacto.';
    end if;
  end if;
  new.revisado_por := case when new.estado in ('aprobado', 'rechazado') then auth.uid() end;
  new.revisado_at := case when new.estado in ('aprobado', 'rechazado') then now() end;
  return new;
end;
$$;

create or replace function public.gm_programar_seguimientos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.no_contactar or new.respondio or new.etapa in ('adjudicado', 'rechazado', 'cliente_recurrente') then
    update public.gm_seguimientos set estado = 'cancelado'
    where empresa_id = new.empresa_id and prospecto_id = new.id and estado = 'pendiente';
  elsif new.etapa = 'contactado' and (tg_op = 'INSERT' or old.etapa <> 'contactado') then
    insert into public.gm_seguimientos (empresa_id, prospecto_id, dia, vence_el)
    select new.empresa_id, new.id, dia, (now() at time zone 'America/Santiago')::date + dia
    from unnest(array[3, 7, 15]) as dia
    on conflict (empresa_id, prospecto_id, dia) do nothing;
  end if;
  if new.no_contactar or new.etapa in ('adjudicado', 'rechazado', 'cliente_recurrente') then
    update public.gm_borradores set estado = 'cancelado'
    where empresa_id = new.empresa_id and prospecto_id = new.id and estado = 'borrador';
  end if;
  return new;
end;
$$;

create or replace function public.gm_validar_seguimiento()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.estado <> 'pendiente' or new.estado not in ('completado', 'cancelado') then
    raise exception 'Solo se puede completar o cancelar un seguimiento pendiente.';
  end if;
  if (new.empresa_id, new.prospecto_id, new.dia, new.vence_el)
     is distinct from (old.empresa_id, old.prospecto_id, old.dia, old.vence_el) then
    raise exception 'No se puede modificar el origen ni la fecha del seguimiento.';
  end if;
  return new;
end;
$$;

revoke insert on public.gm_seguimientos from authenticated;
drop trigger if exists gm_validar_seguimiento on public.gm_seguimientos;
create trigger gm_validar_seguimiento before update on public.gm_seguimientos
for each row execute function public.gm_validar_seguimiento();

drop trigger if exists gm_auditar_alta on public.gm_prospectos;
create trigger gm_auditar_alta before insert or update on public.gm_prospectos
for each row execute function public.gm_auditar_alta();
drop trigger if exists gm_prospectos_updated_at on public.gm_prospectos;
create trigger gm_prospectos_updated_at before update on public.gm_prospectos
for each row execute function public.set_updated_at();
drop trigger if exists gm_programar_seguimientos on public.gm_prospectos;
create trigger gm_programar_seguimientos after insert or update of etapa, no_contactar, respondio on public.gm_prospectos
for each row execute function public.gm_programar_seguimientos();
drop trigger if exists gm_auditar_alta on public.gm_borradores;
create trigger gm_auditar_alta before insert or update on public.gm_borradores
for each row execute function public.gm_auditar_alta();
drop trigger if exists gm_validar_borrador on public.gm_borradores;
create trigger gm_validar_borrador before insert or update on public.gm_borradores
for each row execute function public.gm_validar_borrador();
drop trigger if exists gm_auditar_alta on public.gm_licitaciones;
create trigger gm_auditar_alta before insert or update on public.gm_licitaciones
for each row execute function public.gm_auditar_alta();

commit;
