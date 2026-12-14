/**
 * El nombre de un requisito de calificación, sin su detalle.
 *
 * César, doc 23 (14/12/2026), sobre el Anexo N.° 2 del acta: «solo debería
 * [ir] el nombre del requisito de calificación evaluado y no debe todo el
 * detalle». La cabecera repetía la exigencia entera —el monto, las
 * profesiones, los equipos— en columnas angostas. El análisis nombra cada
 * requisito como lo encuentra en las Bases, así que el nombre se reconoce.
 */
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

const NUMERAL = /^\s*(?:(?:[A-Z]|\d+)(?:\.\d+)*\s*(?:y\s+[A-Z])?\s*[.)\-–:]+\s*|[A-Z]\.\d+(?:\.\d+)*\.?\s+)+/;

const NOMBRES: Array<[RegExp, string]> = [
  [/\bconsorci/, 'Participación en consorcio'],
  [/\bcapacitacion/, 'Capacitación del personal clave'],
  [/\bformacion academica|\btitulad[oa]|\bgrado academico|\btitulo profesional|\bbachiller/, 'Formación académica del personal clave'],
  [/\bcalificacion(?:es)? del personal/, 'Calificación del personal clave'],
  [/\bexperiencia\b.{0,40}\bpersonal\b|\bmeses (?:como|desde)\b/, 'Experiencia del personal clave'],
  [/\bpersonal clave/, 'Personal clave'],
  [/\bexperiencia del postor|\bmonto facturado|\bfacturacion\b/, 'Experiencia del postor en la especialidad'],
  [/\bequipamiento/, 'Equipamiento estratégico'],
  [/\binfraestructura estrategica/, 'Infraestructura estratégica'],
  [/\bhabilitacion/, 'Habilitación'],
  [/\bcapacidad legal|\bautorizacion sanitaria|\blicencia de funcionamiento/, 'Capacidad legal'],
  [/\bsolvencia/, 'Solvencia económica'],
];

export function nombreDelRequisito(requisito: string): string {
  const limpio = requisito.replace(NUMERAL, '').trim();
  // Lo que va antes de los dos puntos suele ser el nombre; el detalle de uno
  // puede mencionar a otro («Experiencia del personal…: titulado…»).
  const cabeza = limpio.split(/:|\(|\s[-–]\s(?=\d)/)[0];
  for (const t of [cabeza, limpio]) {
    const p = plano(t);
    const n = NOMBRES.find(([rx]) => rx.test(p))?.[1];
    if (n) return n;
  }
  if (cabeza.length <= 90) return cabeza.replace(/[.,;]+$/, '');
  return `${cabeza.slice(0, 90).replace(/\s+\S*$/, '')}…`;
}
