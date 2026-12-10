-- Bitácora de viaje (geomav.me/viaje) · esquema Supabase
-- Lectura pública; escritura solo para correos en la tabla editores.

create table if not exists public.editores (
  email text primary key,
  rol text not null default 'editor' check (rol in ('admin','editor')),
  creado timestamptz not null default now()
);

create table if not exists public.expedicion (
  id int primary key default 1 check (id = 1),
  titulo text not null default 'América de punta a punta',
  vehiculo text not null default 'Escarabajo 1982',
  autor text not null default 'Enladrillado',
  instagram text default 'pablocastilloarce',
  portada text,
  actualizado timestamptz not null default now()
);

create table if not exists public.tramos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  orden int not null default 0,
  odo_inicio int not null default 0,
  retorno_desde date,
  paises_est jsonb,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  borrado boolean not null default false
);

create table if not exists public.lugares (
  nombre text primary key,
  lat double precision not null,
  lon double precision not null,
  actualizado timestamptz not null default now()
);

create table if not exists public.jornadas (
  id uuid primary key,
  tramo_id uuid not null references public.tramos(id),
  fecha date not null,
  hitos text[] not null,
  km int not null default 0 check (km >= 0),
  pais text,
  via text,
  nota text,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  borrado boolean not null default false
);
create index if not exists jornadas_tramo_fecha on public.jornadas(tramo_id, fecha);

create table if not exists public.fotos (
  id uuid primary key,
  jornada_id uuid references public.jornadas(id),
  sitio_id uuid,
  ruta text not null,
  ancho int, alto int,
  creado timestamptz not null default now(),
  borrado boolean not null default false
);

create table if not exists public.sitios (
  id uuid primary key,
  nombre text not null,
  tipo text,
  lat double precision not null,
  lon double precision not null,
  nota text,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  borrado boolean not null default false
);

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;
-- Funciones fuera del esquema expuesto por la API (evita avisos del Security Advisor)
create or replace function privado.es_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.editores e where lower(e.email) = lower(auth.jwt() ->> 'email'))
$$;
create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.editores e where lower(e.email) = lower(auth.jwt() ->> 'email') and e.rol = 'admin')
$$;
revoke all on function privado.es_editor() from public, anon;
revoke all on function privado.es_admin() from public, anon;
grant execute on function privado.es_editor() to authenticated;
grant execute on function privado.es_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['expedicion','tramos','lugares','jornadas','fotos','sitios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists lee on public.%I', t);
    execute format('create policy lee on public.%I for select using (true)', t);
    execute format('drop policy if exists escribe on public.%I', t);
    execute format('create policy escribe on public.%I for all to authenticated using (privado.es_editor()) with check (privado.es_editor())', t);
  end loop;
end $$;

alter table public.editores enable row level security;
drop policy if exists yo on public.editores;
create policy yo on public.editores for select to authenticated using (privado.es_editor());
drop policy if exists admin on public.editores;
create policy admin on public.editores for all to authenticated using (privado.es_admin()) with check (privado.es_admin());

-- Fotos: bucket público de lectura, escritura solo editores
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos','fotos', true, 3145728, array['image/jpeg','image/webp','image/png'])
on conflict (id) do nothing;
drop policy if exists "viaje fotos escribe" on storage.objects;
create policy "viaje fotos escribe" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and privado.es_editor());
drop policy if exists "viaje fotos cambia" on storage.objects;
create policy "viaje fotos cambia" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and privado.es_editor());
drop policy if exists "viaje fotos borra" on storage.objects;
create policy "viaje fotos borra" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and privado.es_editor());

insert into public.expedicion (id) values (1) on conflict do nothing;
