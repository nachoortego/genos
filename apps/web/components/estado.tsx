import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Estado de carga: filas grises con la forma del contenido, sin spinner. */
export function Cargando({ filas = 3, etiqueta }: { filas?: number; etiqueta: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{etiqueta}</span>
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-md bg-surface-200" />
      ))}
    </div>
  );
}

/** Estado de error con reintento. */
export function ErrorRemoto({
  titulo,
  mensaje,
  onReintentar,
}: {
  titulo: string;
  mensaje: string;
  onReintentar?: () => void;
}) {
  return (
    <Alert
      variant="danger"
      title={titulo}
      action={
        onReintentar && (
          <Button variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </Button>
        )
      }
    >
      {mensaje}
    </Alert>
  );
}
