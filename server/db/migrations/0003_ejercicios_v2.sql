BEGIN;
ALTER TABLE ejercicios
  ADD COLUMN clave VARCHAR(64) UNIQUE,
  ADD COLUMN tipo VARCHAR(12) NOT NULL DEFAULT 'expression',
  ADD COLUMN origen VARCHAR(10) NOT NULL DEFAULT 'sistema',
  ADD COLUMN id_autor UUID REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
  ADD COLUMN visibilidad VARCHAR(10) NOT NULL DEFAULT 'privado',
  ADD COLUMN codigo_compartir VARCHAR(12) UNIQUE,
  ADD COLUMN unidad VARCHAR(24),
  ADD COLUMN orden INTEGER,
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN definicion JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD CONSTRAINT ck_ejercicios_tipo CHECK (tipo IN ('expression','simplify','truth','circuit')),
  ADD CONSTRAINT ck_ejercicios_origen CHECK (origen IN ('sistema','usuario')),
  ADD CONSTRAINT ck_ejercicios_visibilidad CHECK (visibilidad IN ('privado','enlace')),
  ADD CONSTRAINT ck_ejercicios_definicion CHECK (jsonb_typeof(definicion) = 'object');
CREATE INDEX idx_ejercicios_autor ON ejercicios(id_autor) WHERE origen = 'usuario';
COMMIT;
