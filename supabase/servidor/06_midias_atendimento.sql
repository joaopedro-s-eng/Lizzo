-- Apenas para bases PostgreSQL existentes. A instalação nova já inclui os formatos.
BEGIN;
ALTER TABLE lizzo_app.images DROP CONSTRAINT IF EXISTS images_mime_check;
ALTER TABLE lizzo_app.images ADD CONSTRAINT images_mime_check CHECK (
  mime IN ('image/jpeg','image/webp','image/png','audio/webm','audio/mp4','video/webm','video/mp4')
);
COMMIT;
