/**
 * Prueba sin red, sin base y sin IA: la copia ilegible tiene dos posiciones del
 * Tribunal y se muestran las dos en toda la app (César, 30/12/2026); y el
 * compromiso de alquiler sin la firma de quien alquila se descalifica. Todos
 * los nombres y montos son inventados.
 *
 *   npx tsx scripts/pruebas/copia-ilegible.ts
 */
import { avisoDeLasPosiciones, dondeDecideElPunto, puntosDivididos } from '../../src/lib/ai/posiciones-del-tribunal';
import { defectoDeFirma, firmaIlegible } from '../../src/lib/evaluacion/cargo-y-firma';
import type { CertificadoEvaluado, ContratacionEvaluada, DocumentoEvaluado, FichaRequisito } from '../../src/lib/evaluacion/etapas';
import { comprobarDocumentos } from '../../src/lib/evaluacion/documentos-del-requisito';
import { cuentaDeLaExperiencia, sinDocumentos, type Contratacion } from '../../src/lib/evaluacion/experiencia';
import { loIlegibleAlComite } from '../../src/lib/evaluacion/motor';
import { sustentoDeLaSubsanacion } from '../../src/lib/evaluacion/sustento-de-la-subsanacion';
import { sustentoDelCertificado, sustentoDelContrato, sustentoDeOtroDocumento } from '../../src/lib/evaluacion/sustento-del-documento';
import { bloqueDeCriterios, CRITERIOS, criteriosDe } from '../../src/lib/normativa/criterios-resueltos';

process.env.GOOGLE_GENERATIVE_AI_API_KEY ??= 'sin-red';
let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra)?.slice(0, 900));
  }
}
const lasDos = (t: string) => /9547-2026|4104-2026/.test(t) && /5037-2025|7299-2025|8070-2026/.test(t);

console.log('\n── El criterio ──');
const criterio = CRITERIOS.find((c) => c.id === 'copia_ilegible')!;
for (const t of ['La conformidad es ilegible', 'el sello no es legible', 'copia borrosa del certificado', 'no se puede leer el monto', 'no se lee la firma', 'ilegibilidad de la factura'])
  ok(criteriosDe(t).includes(criterio), `se reconoce: «${t}»`);
for (const t of ['El certificado no consigna la fecha', 'se adjunta copia legible del contrato', 'la lectura del contrato', 'presenta copia simple de la conformidad'])
  ok(!criteriosDe(t).includes(criterio), `no se confunde: «${t}»`);
ok(lasDos(bloqueDeCriterios('la constancia es ilegible', ['copia_ilegible'])), 'las consultas y la ejecución reciben las dos posiciones');
ok(!bloqueDeCriterios('ampliación de plazo por lluvias', ['copia_ilegible']).includes('9547'), 'lo que no trata de eso no las lleva');
ok(!criterio.posiciones.flatMap((p) => p.fuentes).some((f) => /7314-2026|323-2025|7675-2025|9730-2026/.test(f)), 'las que no resuelven el punto no sostienen una posición');

console.log('\n── La experiencia del postor ──');
const ficha: FichaRequisito = {
  requisito: 'Experiencia del postor en la especialidad', reglaBases: '', evidencia: '', resultado: 'cumple', naturalezaDefecto: 'ninguno', subsanable: null, hallazgo: '', sustento: [], confianza: 'alta',
} as unknown as FichaRequisito;
const args = { ficha, extracto: 'Acreditación: contratos con su conformidad.', objeto: 'servicio' as const, esMype: false, general: 250_000, mype: null, fallidas: 0 };
const fila = (n: string, x: Partial<Contratacion>): Contratacion => ({ ...sinDocumentos({ n, cliente: 'Entidad de ejemplo', objeto: `servicio de ejemplo ${n}`, montoDeclarado: 200_000 }), notas: [], ...x });
const nota = 'la conformidad de la página 9 es ilegible y no se computa';
const cuenta = (...lista: Contratacion[]) => cuentaDeLaExperiencia({ ...args, lista });
const buena = fila('1', { montoQueConsta: 200_000 });
const mala = (x: Partial<Contratacion> = {}) => fila('2', { montoQueConsta: null, notas: [nota], ilegible: 200_000, ...x });

const decide = cuenta(buena, mala());
ok(decide.resultado === 'revision_humana' && lasDos(decide.hallazgo), 'si de la copia ilegible depende llegar a lo exigido, decide el comité con las dos posiciones', decide);
ok(decide.montoComputable === undefined, 'y el factor no se puntúa con una cuenta que está abierta');
ok(decide.contrataciones?.[1].estado === 'por_verificar', 'su tarjeta queda por verificar', decide.contrataciones?.[1]);
const noLlega = cuentaDeLaExperiencia({ ...args, general: 900_000, lista: [buena, mala()] });
ok(noLlega.resultado === 'no_cumple', 'si ni leyéndola se llega, no hay nada que decidir', noLlega.hallazgo);
const sobra = cuenta(fila('1', { montoQueConsta: 300_000, montoDeclarado: 300_000 }), mala());
ok(sobra.resultado !== 'no_cumple' && !/El comité decide cuál aplica/.test(sobra.hallazgo), 'si ya se cumple sin ella, no se pide decidir', sobra.hallazgo);
const consorcio = cuenta(buena, mala({ participacion: 10 }));
ok(consorcio.resultado === 'no_cumple', 'en consorcio solo cuenta el porcentaje del postor', consorcio.hallazgo);
const sinPorcentaje = cuenta(buena, mala({ consorcioSinPorcentaje: true }));
ok(!/El comité decide cuál aplica/.test(sinPorcentaje.hallazgo), 'si cae por otra razón, la copia legible no la salvaría', sinPorcentaje.hallazgo);

console.log('\n── La firma del certificado ──');
ok(firmaIlegible({ firma: 'si', emisor: ' ' }) && !firmaIlegible({ firma: 'no', emisor: '' }) && !firmaIlegible({ firma: 'si', emisor: 'Gerencia' }), 'ilegible no es lo mismo que sin firma');
ok(lasDos(defectoDeFirma({ firma: 'si', emisor: '' }) ?? ''), 'la firma ilegible sin nombre lleva las dos posiciones');
ok(!lasDos(defectoDeFirma({ firma: 'no', emisor: '' }) ?? ''), 'la que falta, no');

console.log('\n── El sustento de cada documento ──');
const de = (l: Array<{ fuente: string; criterio: string; aplicacion: string }>) => l.map((s) => `${s.fuente} ${s.criterio}`).join(' ');
const contrato = { estado: 'por_verificar', participacion: 100, observaciones: [nota], sustento: [] } as unknown as ContratacionEvaluada;
ok(lasDos(de(sustentoDelContrato(contrato, 'servicio' as never))), 'el contrato', sustentoDelContrato(contrato, 'servicio' as never));
const certificado = { estado: 'por_verificar', motivo: 'la firma es ilegible', sustento: [] } as unknown as CertificadoEvaluado;
ok(lasDos(de(sustentoDelCertificado(certificado, 'servicio' as never))), 'el certificado', sustentoDelCertificado(certificado, 'servicio' as never));
const compromiso = (motivo: string) => ({ estado: 'no_acredita', nombre: 'Compromiso de alquiler', observacion: motivo, datos: [], sustento: [] }) as unknown as DocumentoEvaluado;
const deEquipo = de(sustentoDeOtroDocumento('equipamiento' as never, compromiso('no tiene la firma de quien alquila'), 'servicio' as never));
ok(/5119-2026/.test(deEquipo) && /quienes pueden disponer del bien/.test(deEquipo), 'el compromiso sin la firma de quien alquila', deEquipo);

const titulo = (observacion: string) => comprobarDocumentos('formacion_academica' as never, [{ documento: 'Título de ingeniero', folio: 'página 4', de: 'Persona de ejemplo', resultado: 'no_acepta', observacion, cita: 'Título de ingeniero civil' }], ['=== Página 4 ===\nTítulo de ingeniero civil a nombre de Persona de ejemplo'])[0]?.estado;
ok(titulo('La copia es ilegible y no se aprecia la fecha.') === 'por_verificar' && titulo('Es de otra carrera.') === 'no_computa', 'el título ilegible va al comité; el de otra carrera, no', [titulo('La copia es ilegible.'), titulo('Es de otra carrera.')]);

const deLaIa = (resultado: string, hallazgo: string) => loIlegibleAlComite([{ ...ficha, resultado, hallazgo } as FichaRequisito])[0];
const corregida = deLaIa('subsanable', 'La conformidad adjunta es ilegible y no se lee el monto.');
ok(corregida.resultado === 'revision_humana' && lasDos(corregida.hallazgo), 'si la lectura la da por subsanable sin más, el código la pasa al comité con las dos posiciones', corregida);
ok(deLaIa('subsanable', 'Falta la firma en el anexo.').resultado === 'subsanable' && deLaIa('cumple', 'Una hoja es ilegible, pero el monto se acredita con las demás.').resultado === 'cumple', 'lo que no es eso, o ya cumple, no cambia');

console.log('\n── La subsanación ──');
const s = sustentoDeLaSubsanacion({ requisito: 'Experiencia del postor', hallazgo: 'La constancia es ilegible.' });
ok(s.numeral === '78.1' && /mismo documento/.test(s.condicion ?? '') && lasDos(s.aviso ?? ''), 'se pide el mismo documento legible, y el aviso al comité lleva las dos posiciones', s);

console.log('\n── El chat y la voz ──');
for (const q of ['¿Se puede subsanar una conformidad ilegible?', 'El certificado del residente está borroso, ¿descalifico la oferta?', '¿Qué pasa si no es legible la firma de la constancia de trabajo?'])
  ok(puntosDivididos(q)[0]?.id === 'copia_ilegible', `se traen las dos: «${q}»`);
for (const q of ['¿Cómo subsano la falta de firma en el Anexo 1?', 'El PDF que me enviaron se ve borroso en mi pantalla', '¿El ISO 37001 debe estar acreditado?', '¿Qué es la legibilidad?'])
  ok(puntosDivididos(q).length === 0, `no se traen: «${q}»`);
const trozos = [{ content: 'Se alega que el documento es ilegible.' }, { content: 'por lo que dicho error\nformal resulta subsanable' }];
ok(dondeDecideElPunto(trozos, criterio.posiciones[0].decide) === trozos[1], 'se elige donde la Sala decide, no lo que alega una parte');
const aviso = avisoDeLasPosiciones([criterio], [{ id: 'a', posicion: 1, number: 'Resolución N° 9547-2026-TCP-S2' }, { id: 'b', posicion: 2, number: 'Resolución N° 5037-2025-TCP-S6' }, { id: 'c', posicion: 2, number: 'Resolución N° 758-2025-TCE-S6' }], (id) => ({ a: 3, b: 4 })[id] ?? 0);
ok(/POSICIÓN 1 \(Resolución N° 9547-2026-TCP-S2 \[3\]\)/.test(aviso) && /POSICIÓN 2 \(Resolución N° 5037-2025-TCP-S6 \[4\]\)/.test(aviso), 'cada resolución va con el [N] que le quedó, y la que no está no se cita', aviso);

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
