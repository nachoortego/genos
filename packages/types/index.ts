/**
 * Tipo de usuario autenticado, compartido entre la API (lo que devuelve
 * AuthService y lo que queda en `request.user`) y el frontend (lo que
 * hidrata `auth-context.tsx`). Antes vivía duplicado a mano en ambos lados;
 * un cambio en uno no rompía el otro en compilación.
 *
 * `id` es el id de la tabla `users`, también con Firebase (el uid de
 * Firebase queda en `users.firebase_uid`). `role` sale siempre de la base.
 *
 * Este paquete sólo exporta tipos: la API compilada no lo puede importar en
 * runtime (se consume el .ts fuente, sin build step).
 */
export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

/** `code` de los 403 de auth que el frontend tiene que distinguir. */
export type AuthErrorCode = "EMAIL_NOT_VERIFIED" | "EMAIL_LINKED_TO_OTHER_ACCOUNT";

// ---------------------------------------------------------------------------
// Campos (privados del usuario que los cargó)
// ---------------------------------------------------------------------------

/** Época de siembra. RECSO la codifica en el dígito del código de ensayo. */
export type Epoca = "primera" | "segunda";

export type RindeCampo = {
  /** Formato de SoyVAR: "2023/24". */
  campana: string;
  epoca: Epoca;
  rindeKgHa: number;
};

export type Campo = {
  id: string;
  nombre: string;
  lat: number;
  lon: number;
  /** Ordenados por campaña, de la más reciente a la más vieja. */
  rindes: RindeCampo[];
  createdAt: string;
  updatedAt: string;
};

/** Body de `POST /campos` y `PATCH /campos/:id`. En el PATCH, `rindes` reemplaza todos. */
export type CampoInput = {
  nombre: string;
  lat: number;
  lon: number;
  rindes: RindeCampo[];
};

// ---------------------------------------------------------------------------
// Carga asistida de un campo con un LLM (docs/especificacion-carga-llm.md)
// ---------------------------------------------------------------------------

/** Borrador para precargar CampoForm. Lo que no se encontró queda en null o vacío. */
export type BorradorCampo = {
  nombre: string | null;
  lat: number | null;
  lon: number | null;
  rindes: RindeCampo[];
};

export type CodigoAviso =
  | "unidad_convertida" // qq/ha o t/ha pasado a kg/ha
  | "unidad_supuesta" // sin unidad: se asumió por la magnitud
  | "campana_normalizada" // "23/24" pasó a "2023/24"
  | "campana_ambigua" // "2024" sola: no se cargó
  | "epoca_faltante" // sin época: no se cargó
  | "fuera_de_rango" // válido pero raro para soja: revisalo
  | "descartado" // no cumple las reglas del formulario: no se cargó
  | "duplicado" // misma campaña y época dos veces: se dejó la primera
  | "coordenadas_corregidas" // invertidas o sin signo: se corrigieron
  | "coordenadas_fuera" // fuera de la Argentina: no se cargaron
  | "nombre_recortado" // más de 80 caracteres
  | "duda" // algo que el modelo no pudo resolver
  | "sin_datos"; // no se encontró nada

export type AvisoExtraccion = {
  dato: "nombre" | "coordenadas" | "rinde" | "general";
  /** Para avisos de un rinde, o de uno que no se cargó. */
  campana?: string;
  epoca?: Epoca;
  codigo: CodigoAviso;
  /** En la voz de Genos, con el valor original. Texto plano, nunca HTML. */
  mensaje: string;
};

export type ExtraccionCampo = { borrador: BorradorCampo; avisos: AvisoExtraccion[] };

/** `GET /campos/extraer/estado`. */
export type EstadoCargaAsistida = { disponible: boolean };

// ---------------------------------------------------------------------------
// Recomendación: lo que devuelve POST /recomendacion (motor en
// apps/api/src/modules/recomendacion; ver docs/plan-v0-seleccion-soja.md, 3.2)
// ---------------------------------------------------------------------------

export type GrupoMadurez = "3c" | "3L" | "4c" | "4L" | "5c" | "5L" | "6c" | "6L" | "7-8";
/** Últimas N campañas con ensayos: de 1 a `campanasDisponibles.length`. */
export type CampanasAUsar = number;
export type ElegirPor = "rinde" | "margen" | "ambos";

export type AjustesRecomendacion = {
  campanas: CampanasAUsar;
  /** 0 a 300 km. */
  radioKm: number;
  gruposMadurez: GrupoMadurez[];
  elegirPor: ElegirPor;
};

export type PedidoRecomendacion = {
  campoId: string;
  epoca: Epoca;
  ajustes: AjustesRecomendacion;
  /** Precio neto al productor, editable, con su fuente y fecha. */
  precioSoja: { usdPorT: number; fuente: string; fecha: string };
};

/** Un ensayo que sostiene el resultado de un cultivar (trazabilidad). */
export type EnsayoTraza = {
  codigo: string;
  campana: string;
  localidad: string;
  distanciaKm: number;
  rindeKgHa: number;
  mediaKgHa: number;
  sig: "+" | "a" | null;
  /** El código no trae el dígito de fecha y se asumió primera época. */
  fechaInferida: boolean;
};

export type ResultadoCultivar = {
  cultivar: string;
  /**
   * Recta rinde = a + b × media del ensayo. Con menos de 3 ensayos no hay
   * recta: a, b, r2, rinde esperado, intervalo y margen quedan en null.
   */
  a: number | null;
  b: number | null;
  r2: number | null;
  rindeEsperadoKgHa: number | null;
  /** Intervalo de predicción al 80 %. */
  intervalo80: [number, number] | null;
  nEnsayos: number;
  nCampanas: number;
  nLocalidades: number;
  /** Ensayos con "+" o "a", sobre los ensayos con dato de significancia. */
  grupoLider: { enLider: number; conDato: number };
  indiceRelativoMedio: number | null;
  costoSemillaUsdHa: number;
  fuenteCostoSemilla: "cultivar" | "referencia_regional";
  margenUsdHa: number | null;
  noDistinguibleDelPrimero: boolean;
  extrapolacion: boolean;
  ensayos: EnsayoTraza[];
};

export type ResultadoGrupo = {
  grupoMadurez: GrupoMadurez;
  /** `pocas_localidades`: menos de 3 localidades en el radio, sin ranking. */
  estado: "ok" | "pocas_localidades" | "sin_ensayos";
  nLocalidades: number;
  nEnsayos: number;
  /** Rango de medias de los ensayos elegibles (eje del gráfico). */
  rangoMediasKgHa: [number, number] | null;
  ranking: ResultadoCultivar[];
  /** Cultivares que no llegan a 5 ensayos y 2 campañas. Se muestran igual. */
  datosInsuficientes: ResultadoCultivar[];
  /**
   * Campañas que se usaron, de la más nueva a la más vieja: las últimas N con
   * ensayos cercanos de ese GM y esa época, no las últimas N del calendario.
   */
  campanasUsadas?: string[];
  /** ¿Cambia el primero al recalcular con x₀ × 0,85 y x₀ × 1,15? */
  sensibilidad: { primeroCambia: boolean; primeroConMenos15: string; primeroConMas15: string };
};

export type RespuestaRecomendacion = {
  epoca: Epoca;
  ajustes: AjustesRecomendacion;
  /** Índice ambiental del campo. */
  x0: {
    kgHa: number;
    metodo: "emparejado_por_campana" | "promedio_simple";
    promedioSimpleKgHa: number;
  };
  grupos: ResultadoGrupo[];
  avisos: string[];
  /** Campañas con ensayos de esa época en la base, de la más nueva a la más vieja. */
  campanasDisponibles: string[];
  /** Versión de los datos de RECSO con la que se calculó. */
  versionDatos: string;
  fuente: string;
};
