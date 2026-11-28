// Healthcheck del contenedor (docker-compose.prod.yml). No depende de la home,
// que puede redirigir o pedir sesión, ni de la API.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" });
}
