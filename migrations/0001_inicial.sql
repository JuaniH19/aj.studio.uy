-- A J Aesthetic Clinic · reservas
-- Fechas e instantes en ISO UTC. Horarios semanales en minutos desde la medianoche de Uruguay.

CREATE TABLE IF NOT EXISTS profesionales (
  id      TEXT PRIMARY KEY,
  nombre  TEXT NOT NULL,
  activa  INTEGER NOT NULL DEFAULT 1,
  orden   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS servicios (
  id        TEXT PRIMARY KEY,
  nombre    TEXT NOT NULL,
  duracion  INTEGER,            -- minutos; sin duración el servicio no se puede reservar
  precio    INTEGER,            -- pesos uruguayos; NULL = no se muestra
  activo    INTEGER NOT NULL DEFAULT 1,
  orden     INTEGER NOT NULL DEFAULT 0
);

-- Qué profesional hace cada servicio
CREATE TABLE IF NOT EXISTS servicio_profesional (
  servicio_id     TEXT NOT NULL REFERENCES servicios(id) ON DELETE CASCADE,
  profesional_id  TEXT NOT NULL REFERENCES profesionales(id) ON DELETE CASCADE,
  PRIMARY KEY (servicio_id, profesional_id)
);

-- Horario semanal: varias franjas por día (ej. 9:00–13:00 y 15:00–19:00)
CREATE TABLE IF NOT EXISTS horarios (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  profesional_id  TEXT NOT NULL REFERENCES profesionales(id) ON DELETE CASCADE,
  dia             INTEGER NOT NULL CHECK (dia BETWEEN 0 AND 6),   -- 0 = domingo
  desde           INTEGER NOT NULL CHECK (desde BETWEEN 0 AND 1440),
  hasta           INTEGER NOT NULL CHECK (hasta BETWEEN 0 AND 1440 AND hasta > desde)
);
CREATE INDEX IF NOT EXISTS horarios_prof ON horarios (profesional_id, dia);

-- Días u horas sin atención (vacaciones, trámites, feriados)
CREATE TABLE IF NOT EXISTS bloqueos (
  id              TEXT PRIMARY KEY,
  profesional_id  TEXT NOT NULL REFERENCES profesionales(id) ON DELETE CASCADE,
  inicio          TEXT NOT NULL,
  fin             TEXT NOT NULL,
  motivo          TEXT,
  creado          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bloqueos_prof ON bloqueos (profesional_id, inicio);

CREATE TABLE IF NOT EXISTS reservas (
  id              TEXT PRIMARY KEY,
  codigo          TEXT NOT NULL UNIQUE,
  token           TEXT NOT NULL UNIQUE,
  profesional_id  TEXT NOT NULL REFERENCES profesionales(id),
  servicio_id     TEXT NOT NULL REFERENCES servicios(id),
  servicio_nombre TEXT NOT NULL,
  duracion        INTEGER NOT NULL,
  inicio          TEXT NOT NULL,
  fin             TEXT NOT NULL,
  nombre          TEXT NOT NULL,
  celular         TEXT NOT NULL,
  email           TEXT,
  nota            TEXT,
  idioma          TEXT NOT NULL DEFAULT 'es',
  origen          TEXT NOT NULL DEFAULT 'web',      -- web | panel
  estado          TEXT NOT NULL DEFAULT 'confirmada'
                  CHECK (estado IN ('confirmada', 'completada', 'no_vino', 'cancelada_clienta', 'cancelada_local')),
  motivo          TEXT,
  vista           INTEGER NOT NULL DEFAULT 0,       -- 0 = nueva en el panel
  secuencia       INTEGER NOT NULL DEFAULT 0,       -- SEQUENCE del .ics
  creada          TEXT NOT NULL,
  actualizada     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reservas_prof_inicio ON reservas (profesional_id, inicio);
CREATE INDEX IF NOT EXISTS reservas_celular ON reservas (celular, inicio);

CREATE TABLE IF NOT EXISTS usuarios (
  usuario   TEXT PRIMARY KEY,
  nombre    TEXT NOT NULL,
  hash      TEXT NOT NULL,
  sal       TEXT NOT NULL,
  iter      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash  TEXT PRIMARY KEY,
  usuario     TEXT NOT NULL REFERENCES usuarios(usuario) ON DELETE CASCADE,
  expira      TEXT NOT NULL
);

-- Límite de intentos (login fallido, reservas por IP)
CREATE TABLE IF NOT EXISTS intentos (
  clave   TEXT NOT NULL,
  ts      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intentos_clave ON intentos (clave, ts);

-- Datos iniciales del negocio (sacados del Instagram @aj.studio.uy).
-- Duraciones, precios y horarios se cargan desde el panel o con la migración que corresponda.
INSERT OR IGNORE INTO profesionales (id, nombre, orden) VALUES
  ('andrea', 'Andrea', 1),
  ('julieta', 'Julieta', 2);

INSERT OR IGNORE INTO servicios (id, nombre, duracion, precio, activo, orden) VALUES
  ('softgel', 'Soft gel', NULL, NULL, 1, 1),
  ('kapping', 'Kapping con BuilderGel', NULL, NULL, 1, 2),
  ('semipermanente', 'Semipermanente', NULL, NULL, 1, 3),
  ('lifting', 'Lifting de pestañas coreano', NULL, NULL, 1, 4),
  ('cejas', 'Laminado y perfilado de cejas', NULL, NULL, 0, 5);

-- Hasta confirmar quién hace qué, las dos pueden hacer todos los servicios.
INSERT OR IGNORE INTO servicio_profesional (servicio_id, profesional_id)
  SELECT s.id, p.id FROM servicios s CROSS JOIN profesionales p;
