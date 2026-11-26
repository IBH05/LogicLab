BEGIN;
ALTER TABLE intentos
  ADD COLUMN respuesta_json JSONB,
  ADD COLUMN pistas_usadas SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN vio_solucion BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN version_ejercicio INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT ck_intentos_pistas CHECK (pistas_usadas >= 0);
CREATE TABLE resueltos (
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  id_ejercicio UUID NOT NULL REFERENCES ejercicios(id_ejercicio) ON DELETE CASCADE,
  resuelto_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, id_ejercicio)
);
CREATE TABLE circuitos_guardados (
  id_circuito UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  nombre VARCHAR(120) NOT NULL CHECK (length(btrim(nombre)) > 0),
  definicion JSONB NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_circuitos_usuario ON circuitos_guardados(id_usuario, actualizado_en DESC);
COMMIT;
