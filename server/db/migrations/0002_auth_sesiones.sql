BEGIN;
UPDATE usuarios SET correo = lower(btrim(correo));
ALTER TABLE usuarios
  ADD COLUMN rol VARCHAR(12) NOT NULL DEFAULT 'estudiante',
  ADD COLUMN correo_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN guardar_historial BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN acepto_privacidad_en TIMESTAMPTZ,
  ADD COLUMN actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD CONSTRAINT ck_usuarios_rol CHECK (rol IN ('estudiante','docente')),
  ADD CONSTRAINT ck_usuarios_correo_minusculas CHECK (correo = lower(correo));
CREATE TABLE sesiones (
  id_sesion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  token_hash BYTEA NOT NULL UNIQUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ultimo_uso_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_en TIMESTAMPTZ NOT NULL,
  user_agent VARCHAR(200)
);
CREATE INDEX idx_sesiones_usuario ON sesiones(id_usuario);
CREATE INDEX idx_sesiones_expira ON sesiones(expira_en);
CREATE TABLE limites_uso (
  clave VARCHAR(200) NOT NULL,
  ventana TIMESTAMPTZ NOT NULL,
  contador INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (clave, ventana)
);
COMMIT;
