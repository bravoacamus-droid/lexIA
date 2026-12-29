/**
 * Cuánto se guardan los archivos que sube la persona.
 *
 * César, reunión del 28/12/2026: se guardan 30 días para que quien los subió
 * los pueda volver a descargar, se borran solos y en los últimos cinco días
 * se avisa en rojo. Reemplaza su regla del 18/10/2026, que los borraba en
 * cuanto terminaba la evaluación. Se borran los archivos, no el resultado.
 *
 * La fecha de subida va en el nombre con que se guardan
 * («1781574844920-bases.pdf»), así que el plazo se sabe sin otra columna. Lo
 * usan las pantallas y el servidor.
 */
export const DIAS_DE_ORIGINALES = 30;
export const DIAS_DE_AVISO = 5;
const DIA_MS = 86_400_000;

/**
 * Lo subido antes de esta fecha empieza a contar desde aquí: nadie había
 * avisado de que se borraría y no debe desaparecer el primer día.
 */
export const DESDE_QUE_SE_AVISA = Date.parse('2026-12-29T00:00:00-05:00');

/** Cuándo se subió, según su nombre. */
export function subidoEn(ruta: string): number | null {
  const m = /(?:^|\/)(\d{13})-[^/]*$/.exec(ruta);
  return m ? Number(m[1]) : null;
}

export const venceEn = (subido: number): number => Math.max(subido, DESDE_QUE_SE_AVISA) + DIAS_DE_ORIGINALES * DIA_MS;

export const diasQueQuedan = (vence: number, ahora = Date.now()): number => Math.ceil((vence - ahora) / DIA_MS);

export const porVencer = (dias: number): boolean => dias > 0 && dias <= DIAS_DE_AVISO;

/** «Se borran mañana», «Se borran en 3 días». */
export function cuandoSeBorran(dias: number, uno = false): string {
  const v = uno ? 'Se borra' : 'Se borran';
  return dias <= 1 ? `${v} en menos de un día` : `${v} en ${dias} días`;
}

/**
 * El aviso para la ficha de una lista, que solo sabe cuándo se creó la
 * evaluación. Lo anterior a la regla ya no tenía sus archivos: no se avisa.
 */
export function avisoDeOriginales(creada: string, ahora = Date.now()): string | null {
  const t = Date.parse(creada);
  if (!Number.isFinite(t) || t < DESDE_QUE_SE_AVISA) return null;
  const dias = diasQueQuedan(venceEn(t), ahora);
  return porVencer(dias) ? `Archivos originales: ${cuandoSeBorran(dias).toLowerCase()}` : null;
}

/** «1781574844920-TDR._Servicio-parte2.pdf» → «TDR. Servicio.pdf». */
export function nombreDelOriginal(ruta: string): string {
  const base = (ruta.split('/').pop() ?? ruta).replace(/^\d{10,}-/, '');
  return base.replace(/-parte\d+(?=\.pdf$)/i, '').replace(/_/g, ' ');
}

/** Las piezas de un PDF que se subió partido vuelven a ser un solo archivo. */
export function agruparPartes(rutas: string[]): string[][] {
  const grupos: string[][] = [];
  const raiz = (r: string) => r.replace(/-parte\d+\.pdf$/i, '');
  for (const r of rutas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && /-parte\d+\.pdf$/i.test(r) && raiz(ultimo[0]) === raiz(r)) ultimo.push(r);
    else grupos.push([r]);
  }
  return grupos;
}
