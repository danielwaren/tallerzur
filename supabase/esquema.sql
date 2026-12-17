-- Panel de prospección de TallerZur: tablas en Supabase.
-- Se pega una vez en Supabase → SQL Editor → Run. Se puede volver a correr sin romper nada.
--
-- Seguridad: todas las tablas tienen RLS activado y NINGUNA política. Así, la
-- clave pública (publishable/anon) no puede leer ni escribir nada; solo el
-- servidor del sitio y los scripts locales, que usan la clave secreta.

create table if not exists prospectos (
  id                     text primary key,          -- Z-0001
  segmento               text not null default '',
  empresa                text not null,
  rubro                  text not null default '',
  comuna                 text not null default '',
  sitio                  text not null default '',
  problemas              text not null default '',
  fuente                 text not null default '',
  fecha_revision         text not null default '',  -- AAAA-MM-DD
  contacto               text not null default '',
  dominio                text not null default '',
  servicio_sugerido      text not null default '',
  puntaje                integer not null default 0,
  prioridad              text not null default '',
  estado                 text not null default 'nuevo',
  fecha_ultimo_contacto  text not null default '',
  borrador               text not null default '',  -- nombre del archivo original
  borrador_md            text not null default '',  -- contenido del borrador
  notas                  text not null default '',
  creado                 text not null default '',
  actualizado            timestamptz not null default now()
);
create index if not exists prospectos_dominio_idx on prospectos (dominio);
create index if not exists prospectos_estado_idx on prospectos (estado);

create table if not exists auditorias (
  dominio     text primary key,
  fecha       text not null default '',
  datos       jsonb not null,
  actualizado timestamptz not null default now()
);

create table if not exists clientes (
  id        bigint generated always as identity primary key,
  empresa   text not null unique,
  dominio   text not null default '',
  segmento  text not null default '',
  notas     text not null default ''
);

-- Mensajes que llegan por el formulario de tallerzur.cl
create table if not exists entrantes (
  id            bigint generated always as identity primary key,
  creado        timestamptz not null default now(),
  nombre        text not null default '',
  negocio       text not null default '',
  comuna        text not null default '',
  rubro         text not null default '',
  sitio         text not null default '',
  correo        text not null default '',
  telefono      text not null default '',
  servicio      text not null default '',
  mensaje       text not null default '',
  ref           text not null default '',  -- código del correo de prospección (?ref=Z-0001)
  prospecto_id  text references prospectos (id) on delete set null,
  leido         boolean not null default false
);
create index if not exists entrantes_creado_idx on entrantes (creado desc);

-- Textos sueltos, como el resumen OPORTUNIDADES.md
create table if not exists documentos (
  nombre      text primary key,
  contenido   text not null default '',
  actualizado timestamptz not null default now()
);

alter table prospectos enable row level security;
alter table auditorias enable row level security;
alter table clientes   enable row level security;
alter table entrantes  enable row level security;
alter table documentos enable row level security;

-- Capturas de pantalla de los sitios revisados (privadas).
insert into storage.buckets (id, name, public)
values ('capturas', 'capturas', false)
on conflict (id) do nothing;
