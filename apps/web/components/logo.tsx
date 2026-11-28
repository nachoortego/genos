/* eslint-disable @next/next/no-img-element -- los SVG de marca van tal cual, sin optimizar */

// Logotipo de Genos: el SVG del design system, nunca rearmado con la fuente.
// Proporción 3,64 : 1; se dimensiona por alto. Cambia con el tema.
const RATIO = 3.64;

export function Logotipo({
  height = 28,
  negativo = false,
}: {
  height?: number;
  negativo?: boolean;
}) {
  const width = Math.round(height * RATIO);
  if (negativo) {
    return (
      <img src="/brand/genos-logotipo-negativo.svg" alt="Genos" width={width} height={height} />
    );
  }
  return (
    <>
      <img
        src="/brand/genos-logotipo.svg"
        alt="Genos"
        width={width}
        height={height}
        className="block dark:hidden"
      />
      <img
        src="/brand/genos-logotipo-negativo.svg"
        alt="Genos"
        width={width}
        height={height}
        className="hidden dark:block"
      />
    </>
  );
}

export function Isotipo({ size = 24 }: { size?: number }) {
  return (
    <>
      <img
        src="/brand/genos-isotipo.svg"
        alt=""
        width={size}
        height={size}
        className="block dark:hidden"
      />
      <img
        src="/brand/genos-isotipo-negativo.svg"
        alt=""
        width={size}
        height={size}
        className="hidden dark:block"
      />
    </>
  );
}
