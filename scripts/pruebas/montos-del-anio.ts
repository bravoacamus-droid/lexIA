/**
 * Los montos de cada año: UIT y topes de los procedimientos, y cuándo el chat
 * los pone delante. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/montos-del-anio.ts
 */
import { aniosDeLaPregunta, avisoDeMontos, normasDeMontos, temaDeMontos } from '../../src/lib/ai/montos-vigentes';
import { comprobacionesDelDoc19 } from '../../src/lib/evaluacion/bases/doc19';
import { decidirMype } from '../../src/lib/evaluacion/limites-y-bonificaciones';
import { MONTOS, anioEnLima, lineaDelAnio, topeDeContratoMenor, uitDelAnio } from '../../src/lib/normativa/montos-del-anio';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 400)}`}`);
  if (!c) fallas++;
};

async function main() {
  console.log('── La tabla ──');
  ok(MONTOS[2026].topes!.bienes === 485_000 && MONTOS[2027].topes!.bienes === 468_000 && MONTOS[2027].topes!.obras === 5_000_000, 'bienes baja a S/ 468 000 en 2027; obras sigue igual');
  ok(uitDelAnio(2026) === 5_500 && topeDeContratoMenor(2026) === 44_000 && topeDeContratoMenor(2025) === 42_800, 'la UIT y las 8 UIT de 2025 y 2026');
  ok(uitDelAnio(2027) === 5_700 && topeDeContratoMenor(2027) === 45_600, 'la UIT de 2027 es S/ 5 700 y las 8 UIT, S/ 45 600');
  ok(uitDelAnio(anioEnLima()) !== null, 'la UIT del año en curso está cargada: si falla, busca el decreto en El Peruano');
  ok(uitDelAnio(2040) === null && topeDeContratoMenor(2040) === null && lineaDelAnio(2040) === '', 'un año sin cargar no usa los de otro');
  for (const [anio, m] of Object.entries(MONTOS)) {
    const t = m.topes?.norma?.texto;
    if (t) ok(t.split(`${String(m.topes!.bienes / 1000)} 000,00`).length === 5 && t.includes(anio), `el artículo de ${anio} dice el mismo monto que la tabla, en los cuatro supuestos`);
    if (m.uit?.norma) ok(m.uit.norma.texto.includes(`S/ ${m.uit.valor / 1000 | 0} ${String(m.uit.valor % 1000).padStart(3, '0')},00`) && m.uit.norma.texto.includes(`Durante el año ${anio}`), `y el decreto de la UIT de ${anio}`);
  }

  console.log('\n── La bonificación MYPE ──');
  const mype = (cuantia: number, anio: number, clase: 'bienes' | 'obra' | 'servicios' = 'bienes') =>
    decidirMype({ mype: true, remype: false, provincia: false } as never, { clase, bonificaciones: { mype: true, provincia: false } }, cuantia, 80, false, undefined, anio)!;
  ok(mype(470_000, 2026).estado === 'otorgada' && mype(470_000, 2027).estado === 'no_aplica', 'S/ 470 000: abreviada en 2026, licitación pública en 2027');
  ok(/de 2027 \(más de S\/ 45,600\.00 y menos de S\/ 468,000\.00\)/.test(mype(470_000, 2027).detalle), 'y dice de qué año es el margen, desde las 8 UIT', mype(470_000, 2027).detalle);
  ok(mype(470_000, 2025).estado === 'otorgada' && /No se comprobó/.test(mype(3_000_000, 2025, 'obra').detalle), 'en 2025 solo está leído el de bienes: lo demás lo verifica el comité');

  console.log('\n── Qué preguntas los piden ──');
  for (const q of [
    '¿Desde qué monto es licitación pública en 2027?',
    '¿Cuál es el tope para un concurso público abreviado?',
    '¿Hasta cuánto puedo contratar por contrato menor?',
    '¿Qué procedimiento corresponde para una compra de S/ 470,000?',
    'Tengo un servicio de 300 000 soles, ¿qué tipo de procedimiento uso?',
    '¿Cuáles son los montos para determinar los procedimientos de selección?',
    '¿Desde qué cuantía es obligatoria la supervisión de obra?',
  ])
    ok(temaDeMontos(q) === 'topes', `topes: «${q}»`, temaDeMontos(q));
  for (const q of ['¿Cuánto es la UIT este año?', '¿A cuánto equivalen 8 UIT en soles?', 'valor de la UIT 2027']) ok(temaDeMontos(q) === 'uit', `UIT: «${q}»`, temaDeMontos(q));
  for (const q of [
    '¿Cuál es el monto de la garantía de fiel cumplimiento en una licitación pública?',
    '¿Hasta cuánto se puede pedir de adelanto en un concurso público?',
    '¿Qué experiencia puede exigirse en una licitación pública abreviada?',
    '¿Cuál es el plazo para interponer recurso de apelación en una licitación pública?',
    '¿Qué es un contrato menor?',
    '¿La penalidad puede fijarse en porcentaje de la UIT?',
    '¿Quién conduce el procedimiento de selección?',
    '¿En qué plazo se absuelven las consultas de un concurso público abreviado?',
  ])
    ok(temaDeMontos(q) === null, `no los pide: «${q}»`, temaDeMontos(q));

  console.log('\n── De qué año ──');
  const dic = new Date('2026-12-24T15:00:00Z');
  const ene = new Date('2027-01-01T04:59:00Z');
  ok(aniosDeLaPregunta('¿Desde qué monto es licitación?', dic).join() === '2026,2027', 'en diciembre, este año y el que viene');
  ok(aniosDeLaPregunta('¿Desde qué monto es licitación?', ene).join() === '2026,2027' && aniosDeLaPregunta('¿Desde qué monto es licitación?', new Date('2027-01-01T05:01:00Z')).join() === '2027', 'el año cambia a la medianoche de Lima, no a la de Londres');
  ok(aniosDeLaPregunta('¿Cuánto era en 2025?', dic).join() === '2025', 'el que nombra la pregunta manda');
  ok(aniosDeLaPregunta('¿Cuánto es la UIT?', new Date('2027-01-05T15:00:00Z')).join() === '2027', 'con la UIT nueva cargada, solo la de este año');
  const aviso = avisoDeMontos([2026, 2027], [1, 2, 3], dic);
  ok(/Hoy es 24 de diciembre de 2026/.test(aviso) && /2026 \(año en curso\)/.test(aviso) && /2027 \(rige desde el 1 de enero\)/.test(aviso) && /S\/ 468 000/.test(aviso) && /S\/ 485 000/.test(aviso), 'el aviso trae la fecha y los dos años', aviso);
  ok(/S\/ 5 700 \(Decreto Supremo N° 325-2026-EF\)/.test(aviso.split('2027 (')[1]) && !/no la supongas/.test(aviso), 'y la UIT de 2027 con su decreto', aviso);
  // Lo que pasa cada diciembre, antes de que salga el decreto.
  const deEsteAnio = MONTOS[2027].uit;
  delete MONTOS[2027].uit;
  ok(aniosDeLaPregunta('¿Cuánto es la UIT?', new Date('2027-01-05T15:00:00Z')).join() === '2026,2027' && /no la supongas/.test(avisoDeMontos([2026, 2027], [1], dic).split('2027 (')[1]), 'mientras no salga la UIT nueva, muestra la última y dice que falta la otra');
  MONTOS[2027].uit = deEsteAnio;
  ok(avisoDeMontos([2026], []) === '', 'sin las normas en la biblioteca, no se agrega nada');

  const db = (numeros: string[]) => ({
    from: (tabla: string) => {
      const filas = tabla === 'normative_documents' ? numeros.map((n) => ({ id: `d-${n}`, number: n, title: n, type: 'ley' })) : numeros.map((n) => ({ id: `c-${n}`, document_id: `d-${n}`, content: `texto de ${n}` }));
      const q: Record<string, unknown> = { data: filas, error: null };
      for (const m of ['select', 'eq', 'order', 'limit']) q[m] = () => q;
      q.in = (campo: string, v: string[]) => ((q.data = campo === 'number' ? filas.filter((f) => v.includes((f as { number: string }).number)) : filas.filter((f) => v.includes((f as { document_id: string }).document_id))), q);
      return q;
    },
  });
  const todas = Object.values(MONTOS).flatMap((m) => [m.topes?.norma?.numero, m.uit?.norma?.numero]).filter((x): x is string => !!x);
  const f = await normasDeMontos(db(todas) as never, 'topes', [2026, 2027]);
  ok(f.map((x) => x.number).join('|') === 'Ley N° 32513, artículo 14|Decreto Supremo N° 301-2025-EF|Ley N° 32750, artículo 14|Decreto Supremo N° 325-2026-EF', 'trae las normas de esos años, en orden', f.map((x) => x.number));
  ok((await normasDeMontos(db(todas) as never, 'uit', [2026])).length === 1 && (await normasDeMontos(db([]) as never, 'topes', [2026])).length === 0, 'solo el decreto si preguntan por la UIT, y nada si no están cargadas');

  console.log('\n── La revisión de las bases ──');
  const generalidades = comprobacionesDelDoc19('GENERALIDADES', 'be-2');
  ok(/2027: .*S\/ 468 000/.test(generalidades) && /2026: .*S\/ 485 000/.test(generalidades) && /AÑO DE LA CONVOCATORIA/.test(generalidades), 'compara la cuantía con el tope del año de la convocatoria');
  ok(!/468 000/.test(comprobacionesDelDoc19('REQUERIMIENTO', 'be-2')), 'solo en las generalidades');

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
}
void main();
