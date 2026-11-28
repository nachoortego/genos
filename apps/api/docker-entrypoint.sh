#!/bin/sh
set -e

# Las migraciones corren en el servicio `migrate` (docker-compose.prod.yml),
# una sola vez por release, no acá — ver el comentario en ese compose.
echo "Starting API..."
exec node dist/main
