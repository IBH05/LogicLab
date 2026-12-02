BEGIN;

CREATE TABLE login_bloqueos (
  clave text PRIMARY KEY,
  fallos smallint NOT NULL DEFAULT 0 CHECK (fallos BETWEEN 0 AND 8),
  vence_en timestamptz NOT NULL DEFAULT '-infinity'
);

CREATE INDEX login_bloqueos_vencimiento_idx ON login_bloqueos (vence_en);

COMMIT;
