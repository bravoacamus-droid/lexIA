/**
 * La evaluación de ofertas de una OBRA, sin IA ni red (13/12/2026).
 *
 * La primera prueba con IA sobre las Bases de la LP Abreviada de Obras
 * N° 01-2026/GOB.REG.HVCA/C-2 no admitió a ninguno de los cuatro postores:
 * la suma de las partidas (costo directo) se comparaba con el total, que
 * lleva además gastos generales, utilidad e IGV. Tampoco se leían los
 * cargos del personal, y el equipamiento se exigía en la oferta aunque
 * estas Bases lo piden recién para suscribir el contrato.
 *
 *   npx tsx scripts/pruebas/evaluacion-de-obras.ts
 */
import { conPresupuesto, esPresupuestoDeObra, juzgarIncongruencia, juzgarPrecio, type AnexoDePrecio } from '../../src/lib/evaluacion/precio';
import { cargosDeBases, cruzarLecturas, mesesSinTraslape, observacionDeCargo, personalVerificado } from '../../src/lib/evaluacion/personal';
import { definicionDeSimilares, montosDeLasBases, montosExigidos, objetoDeLasBases } from '../../src/lib/evaluacion/experiencia';
import { puntajesPorCuenta, reglaDePorcentaje, tramosDeMonto } from '../../src/lib/evaluacion/puntajes-por-cuenta';
import { cargosDeLaFicha, acreditadoAlSuscribir, cuandoSeAcreditaElPersonal, extractoDeBases, soloAlSuscribir, tieneFactorDePersonal } from '../../src/lib/evaluacion/verificacion';

let fallas = 0;
const ok = (c: boolean, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const ficha = { id: 'p', requisito: 'Oferta económica', reglaBases: '', resultado: 'cumple', hallazgo: 'Conforme.', evidencia: [] } as any;

console.log('── El presupuesto de una obra ──');
const TEXTO = `ANEXO Nº 6 OFERTA ECONÓMICA … Costo Directo (CD): S/ 997,009.01 Gastos Generales (GG) (12 %): S/ 119,641.08 Utilidad (U) (7 %): S/ 69,790.59 Sub Total S/ 1,186,440.68 Impuesto IGV (18 %): S/ 213,559.32 Monto Ofertado S/ 1,400,000.00`;
const CRUDO = { presupuesto: [{ nombre: 'Edificación', costoDirecto: 997009.01, gastosGenerales: 119641.08, utilidad: 69790.59, igv: 213559.32 }] };
const base: AnexoDePrecio = {
  pagina: 24,
  items: [
    { descripcion: 'Acero', cantidad: 8400, precioUnitario: 13.65, subtotal: 114660 },
    { descripcion: 'Resto', cantidad: 1, precioUnitario: 882349.01, subtotal: 882349.01 },
  ],
  totalEnNumeros: 1400000,
  totalEnLetras: 'UN MILLÓN CUATROCIENTOS MIL CON 00/100',
};
const de = (a: Partial<AnexoDePrecio> = {}, c: object = CRUDO, t = TEXTO) => juzgarPrecio(conPresupuesto({ ...base, ...a }, c as any, t, true));
ok(esPresupuestoDeObra(TEXTO) && !esPresupuestoDeObra('PRECIO DE LA OFERTA. Cantidad 7 095, precio unitario 46.00'), 'se reconoce un presupuesto de obra y no una tabla de precios');
ok(juzgarPrecio(base).estado === 'incongruente' && de().estado === 'conforme', 'las partidas son el costo directo: con gastos generales, utilidad e IGV se llega al total');
const mal = { presupuesto: [{ ...CRUDO.presupuesto[0], gastosGenerales: 99641.08 }] };
const incongruente = de({}, mal, TEXTO.replace('119,641.08', '99,641.08'));
ok(incongruente.estado === 'incongruente' && /no se sabe cuál es la oferta/.test(juzgarIncongruencia(ficha, base, incongruente, 'suma_alzada').hallazgo), 'si el resumen no da el total, sí es una incongruencia');
ok(juzgarIncongruencia(ficha, base, incongruente, 'precios_unitarios').resultado === 'revision_humana', 'a precios unitarios no se rectifica con un total inventado: al comité');
ok(de({}, mal).estado === 'partidas_por_revisar', 'un monto que no consta en el texto de la oferta es una mala lectura: no descalifica');
ok(de({}, { presupuesto: [{ ...CRUDO.presupuesto[0], utilidad: null }] }).estado === 'indeterminado' && de({}, {}).estado === 'indeterminado', 'si falta un monto del resumen, no se acusa');
const corta = de({ items: [base.items[0]] });
ok(corta.estado === 'partidas_por_revisar' && /las partidas suman S\/ 114,660\.00 y el costo directo dice S\/ 997,009\.01/.test(corta.detalle), 'partidas que no suman el costo directo quedan para el comité');
ok(de({ items: [base.items[0]] }, { ...CRUDO, partidasOmitidas: true }).estado === 'conforme', 'si no se leyeron todas las partidas, no se suman');
ok(de({ items: [{ ...base.items[0], subtotal: 114690 }, { ...base.items[1], cantidad: 1, precioUnitario: 882319.01, subtotal: 882319.01 }] }).estado === 'conforme', 'el redondeo del precio unitario (8 400 kg) no es un error');
ok(de({ items: [{ ...base.items[0], subtotal: 124660 }, { ...base.items[1], precioUnitario: 872349.01, subtotal: 872349.01 }] }).estado === 'partidas_por_revisar', 'una fila mal multiplicada, sí, y va al comité');
ok(de({ totalEnNumeros: 1410000 }).estado === 'prevalecen_letras', 'si solo el total en números está mal, prevalecen las letras');
const sinIgv = { presupuesto: [{ ...CRUDO.presupuesto[0], igv: null }], noIncluyeIgv: true };
ok(de({ totalEnNumeros: 1186440.68, totalEnLetras: 'UN MILLÓN CIENTO OCHENTA Y SEIS MIL CUATROCIENTOS CUARENTA CON 68/100' }, sinIgv).estado === 'conforme', 'un postor exonerado del IGV cuadra sin él');

console.log('\n── El personal clave de una obra ──');
const LIT = 'en la especialidad y/o subespecialidades y tipologías indicadas en el Requisito de Calificación, literal A.';
const fila = (n: string, cargo: string, prof: string, letras: string, meses: number, como: string) => `| ${n} | ${cargo} | -Control de calidad. - Planificación | ${prof} | Experiencia mínima de ${letras} (${meses}) meses, computados desde la colegiatura como: ${como}, ${LIT} |`;
const TABLA = `EXPERIENCIA DEL PERSONAL CLAVE
Requisitos:
| N° | CARGO Y/O RESPONSABILIDAD | ACTIVIDADES | PROFESIÓN | EXPERIENCIA |
${fila('01', 'INGENIERO RESIDENTE DE OBRA', 'Ing. Civil y/o Arquitecto', 'Veinticuatro', 24, 'Residente de Obra y/o Supervisor de Obra')}
${fila('02', 'INGENIERO ESPECIALISTA EN ESTRUCTURAS.', 'Ingeniero Civil', 'Veinticuatro', 24, 'especialista en estructuras')}
${fila('03', 'INGENIERO ESPECIALISTA EN INST. ELÉCTRICAS', 'Ingeniero Mecánico y/o electricista', 'Dieciocho', 18, 'Especialista en Instalaciones Eléctricas')}
${fila('04', 'INGENIERO DE SEGURIDAD, SALUD OCUPACIONAL Y MEDIO AMBIENTE.', 'INGENIERO INDUSTRIAL, AMBIENTAL Y/O MINAS', 'Veinticuatro', 24, 'Ingeniero de seguridad')}
Acreditación:
Caso contrario, el requisito de Experiencia de Personal Clave se acredita para la suscripción del contrato.`;
const leer = (t: string) => cargosDeBases(t).map((c) => `${c.cargo}=${c.meses}`).join(' · ');
const ESPERADO = 'INGENIERO RESIDENTE DE OBRA=24 · INGENIERO ESPECIALISTA EN ESTRUCTURAS=24 · INGENIERO ESPECIALISTA EN INST. ELÉCTRICAS=18 · INGENIERO DE SEGURIDAD, SALUD OCUPACIONAL Y MEDIO AMBIENTE=24';
ok(leer(TABLA) === ESPERADO, `los cuatro cargos de la tabla con sus meses`);
ok(leer(TABLA.replace(/\| /g, '\n')) === ESPERADO, 'también si la transcripción pone cada celda en su línea');
ok(cargosDeBases(TABLA)[0].exigencia.includes('Residente de Obra y/o Supervisor') && !cargosDeBases(TABLA)[0].exigencia.includes('ESTRUCTURAS'), 'cada cargo con su exigencia, sin la del siguiente');
ok(leer('EXPERIENCIA DEL PERSONAL CLAVE\nEl RESIDENTE DE OBRA debe acreditar una experiencia mínima de veinticuatro (24) meses como Residente') === 'RESIDENTE DE OBRA=24', 'en una frase, como en la LP de Obras N° 001-2026-MDP/J');
ok(leer('RESIDENTE DE OBRA Con 60 meses como: Residente. ESPECIALISTA EN SUELOS Con experiencia mínima de 03 años') === 'RESIDENTE DE OBRA=60 · ESPECIALISTA EN SUELOS=36', 'los formatos de antes se leen igual');

console.log('\n── Los meses, sin contar dos veces el traslape ──');
const p = (desde: string, hasta: string) => ({ desde, hasta });
ok(mesesSinTraslape([p('01/02/2020', '31/01/2022')]) === 24 && mesesSinTraslape([p('01/03/2021', '28/02/2023')]) === 24, 'dos años completos son 24 meses');
ok(mesesSinTraslape([p('01/01/2020', '31/12/2021'), p('01/07/2021', '30/06/2022')]) === 30, '24 + 12 meses con 6 traslapados son 30');
ok(mesesSinTraslape([p('01/02/2018', '31/12/2018'), p('01/03/2019', '31/05/2021')]) === 38, 'períodos separados se suman');
ok(mesesSinTraslape([p('2020-01-01', '2021-12-31'), p('01/07/2021', '30/06/2022')]) === 30, 'da igual si la fecha viene como 2020-01-01');
ok(mesesSinTraslape([p('2018', '31/12/2018')]) === null && mesesSinTraslape([]) === null, 'sin fechas completas no se inventa la cuenta');
const r = { cargo: 'ESPECIALISTA', profesional: 'Franco', exigidos: 24, conObra: 30, delTipo: 30, total: 36, traslape: 6, sinObra: [], otroTipo: [] };
ok(observacionDeCargo(r)?.noCumple === false && /6 meses traslapados/.test(observacionDeCargo(r)!.observacion), 'el traslape se informa y no descalifica si igual se llega');
ok(observacionDeCargo({ ...r, exigidos: 36 })?.noCumple === true, 'si solo se llegaba contándolo dos veces, no cumple');
ok(observacionDeCargo({ ...r, total: 30, traslape: 0 }) === null, 'sin traslape no hay nada que observar');

console.log('— Dos lecturas de cada certificado');
const cert = { desde: '01/01/2020', hasta: '31/12/2021', folio: '023', obraOServicio: 'Mejoramiento del estadio', cumpleTipo: true };
const niega = { ...cert, cumpleTipo: false, motivoTipo: 'no detalla funciones' };
const cruce = (x: object, y: object | null) => cruzarLecturas([x as Record<string, unknown>], y ? [y as Record<string, unknown>] : null)[0] as any;
ok(cruce(niega, niega).cumpleTipo === false, 'las dos lo niegan: fuera');
ok(cruce(niega, cert).cumpleTipo === null && /funciones/.test(cruce(niega, cert).enDuda), 'solo una lo niega: en duda, con su motivo');
ok(cruce(cert, niega).cumpleTipo === null, 'da igual cuál de las dos');
ok(cruce(niega, null).cumpleTipo === null, 'con una sola lectura no se descalifica');
ok(cruce(cert, cert).enDuda === undefined, 'si las dos aceptan, sin duda');
ok(cruce({ ...cert, obraOServicio: '' }, cert).obraOServicio !== '', 'la obra que leyó una vale para las dos');
const dudoso = { ...r, total: 30, traslape: 0, delTipo: 30, seguros: 0, enDuda: [{ empleador: 'X', folio: '023', meses: 30, motivo: 'no detalla funciones' }] };
ok(observacionDeCargo(dudoso)?.alComite === true && observacionDeCargo(dudoso)?.noCumple === false, 'si de la duda depende cumplir, decide el comité');
ok(observacionDeCargo({ ...dudoso, seguros: 26 }) === null, 'si se llega sin ella, no hay nada que decidir');
ok(personalVerificado([{ cargo: dudoso.cargo, meses: 24, exigencia: '' }], [dudoso])[0].acreditados === null, 'y el factor no puntúa con meses en duda');

console.log('\n── Lo que se acredita recién al firmar el contrato ──');
const EQUIPOS = 'EQUIPAMIENTO ESTRATÉGICO … Acreditación: Copia simple de documentos que sustenten la propiedad…\nEste requisito de calificación se acredita para la\nsuscripción del contrato.';
ok(soloAlSuscribir(EQUIPOS) && !soloAlSuscribir('Acreditación: Copia simple de documentos que sustenten la propiedad'), 'el equipamiento solo si las Bases lo dicen');
ok(!soloAlSuscribir(TABLA), 'el «caso contrario» del personal no es una regla sin condición');
const eq = acreditadoAlSuscribir({ ...ficha, requisito: 'Equipamiento estratégico', resultado: 'no_cumple', subsanable: false, hallazgo: 'No presentó documentos de los equipos.' });
ok(eq.resultado === 'cumple' && /se acredita para la suscripción del contrato/.test(eq.hallazgo) && !/No presentó/.test(eq.hallazgo), 'no traer los documentos de los equipos no descalifica');
ok(tieneFactorDePersonal([{ requisito: 'A. Experiencia Específica Adicional del Personal Clave' }]) && !tieneFactorDePersonal([{ requisito: 'Experiencia adicional del postor en la especialidad' }]), 'se sabe si las Bases puntúan la experiencia del personal');
ok(/van en la oferta/.test(cuandoSeAcreditaElPersonal(TABLA, true)) && /NO es un incumplimiento/.test(cuandoSeAcreditaElPersonal(TABLA, false)) && /el comité debe confirmar/.test(cuandoSeAcreditaElPersonal(TABLA)) && cuandoSeAcreditaElPersonal('se acredita con certificados', true) === '', 'y de eso depende si los certificados van en la oferta');

console.log('\n── La experiencia en la especialidad de una obra ──');
// Así la transcribió la app: con negritas, que impedían leer el monto.
const EXP = `**A. EXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD**
Requisitos:
El postor debe acreditar un monto facturado acumulado equivalente a **S/. 1,401,046.62** (un millón cuatrocientos un mil cuarenta y seis con 62/100 soles), en la ejecución de obras en la especialidad y las subespecialidades correspondientes durante los veinticinco años anteriores.

Se considera la siguiente especialidad y subespecialidades como experiencia del postor:
Construcción y/o Creación y/o Mejoramiento, en la especialidad de edificaciones, y afines, sub especialidad de Establecimientos o espacios deportivos.

**<u>Acreditación:</u>**
La experiencia del postor en la especialidad se acredita con copia simple de contratos y sus respectivas actas de recepción de obra, para obras similares.`;
const ext = extractoDeBases(EXP, 'experiencia');
ok(montosExigidos(ext).general === 1401046.62, 'se lee el monto exigido aunque venga en negrita');
ok(objetoDeLasBases(ext, '') === 'obra', 'el objeto es una obra');
ok(/espacios deportivos/.test(definicionDeSimilares(ext)) && !/Acreditaci/.test(definicionDeSimilares(ext)), 'la especialidad llega a la revisión de cada contratación');
ok(/mantenimiento de vehículos\. Y también motos/.test(definicionDeSimilares('El postor debe acreditar S/ 50,000.00 por servicios iguales o similares. Se consideran servicios similares: mantenimiento de vehículos. Y también motos. Acreditación: contratos')), 'y la lista completa de similares de un servicio');
ok(definicionDeSimilares('Monto de S/ 10.00. Acreditación: contratos') === '', 'sin definición no se inventa una');
const req = (requisito: string) => ({ requisito, reglaBases: '' });
ok(montosDeLasBases('sin monto', [req('Acreditar un monto facturado acumulado equivalente a S/. 1,401,046.62 en la ejecución de obras')]).general === 1401046.62, 'si el texto no da el monto, el del requisito ya leído');
ok(montosDeLasBases('sin monto', [req('Experiencia del postor equivalente a S/ 100,000.00'), req('Experiencia del postor equivalente a S/ 250,000.00')]).general === null, 'con dos ítems y montos distintos, ninguno');

console.log('\n── Los puntajes que salen de una cuenta ──');
const R = 'Se evalúa si el porcentaje del personal clave supera la experiencia requerida en al menos un año adicional. Si el 50% o más: [40] puntos; si menos del 50%: [20] puntos; no acredita: 0 puntos.';
const reglas = [
  [R, '12/50/40/20'],
  ['Se evalúa si el personal clave supera el tiempo de experiencia específica en al menos 2 años adicionales. 70 puntos si el 50% o más del personal supera el requisito; 50 puntos si es menos del 50%; 0 puntos si no acredita.', '24/50/70/50'],
  ['porcentaje de personal clave que supera el tiempo de experiencia específica en 02 años adicionales. 50% o más: 70 puntos; menos del 50%: 50 puntos; no acredita: 0 puntos.', '24/50/70/50'],
];
for (const [t, e] of reglas) {
  const g = reglaDePorcentaje(t);
  ok(!!g && `${g.mesesAdicionales}/${g.umbral}/${g.siLlega}/${g.siNoLlega}` === e, `regla de porcentaje leída: ${e}`);
}
const CUATRO = ['INGENIERO RESIDENTE DE OBRA', 'INGENIERO ESPECIALISTA EN ESTRUCTURAS', 'INGENIERO ESPECIALISTA EN INST. ELÉCTRICAS', 'INGENIERO DE SEGURIDAD, SALUD OCUPACIONAL Y MEDIO AMBIENTE'].map((cargo) => ({ cargo }));
const deLaFicha = (requisito: string) => cargosDeLaFicha(CUATRO, { requisito, reglaBases: '' });
ok(deLaFicha('Experiencia del personal clave: Residente, Estructuras, Inst. Eléctricas, SSOMA').length === 4, 'la ficha de todo el personal cuenta a los cuatro, también al de SSOMA');
ok(deLaFicha('Especialista en Estructuras')[0].cargo.endsWith('ESTRUCTURAS') && deLaFicha('Especialista en Estructuras').length === 1, 'la de un solo cargo, solo ese');
ok(deLaFicha('Especialista SSOMA')[0].cargo.includes('SEGURIDAD') && deLaFicha('Especialista SSOMA').length === 1, 'SSOMA es el de seguridad');
const comoLaEscribe = [
  'Se evalúa si el 50% o más del personal clave supera en al menos un año la experiencia requerida ([40] puntos); si es menos del 50% ([20] puntos); no acredita ([0] puntos).',
  'cuando acredita al menos UN AÑO adicional a la experiencia requerida. [40] puntos Si el 50% o más del número de personas consideradas en el listado del personal clave supere el requisito de experiencia específica: [40] puntos Si menos del 50% del número de personas consideradas en el listado del personal clave supera el requisito de experiencia específica: [20] puntos No acredita: 0 puntos',
];
for (const t of comoLaEscribe) {
  const g = reglaDePorcentaje(t);
  ok(g?.mesesAdicionales === 12 && g.umbral === 50 && g.siLlega === 40 && g.siNoLlega === 20, `la misma regla escrita: «${t.slice(0, 60)}…»`);
}
ok(reglaDePorcentaje('Más de 3 años: 35 puntos; Más de 2 hasta 3 años: 25 puntos.') === null, 'una escala por años no es una regla de porcentaje');
const tr = (t: string) => tramosDeMonto(t).map((x) => `${x.incluye ? '>=' : '>'}${x.desde}=${x.puntos}`).join(' ');
const M = 'Monto facturado acumulado M: M >= S/. 1,600,000.00: [55] puntos; M >= S/. 1,500,000.00 y < S/. 1,600,000.00: [45] puntos; M > S/. 1,401,046.62 y < S/. 1,500,000.00: [35] puntos; No acredita: 0 puntos.';
ok(tr(M) === '>=1600000=55 >=1500000=45 >1401046.62=35', 'tramos de monto de la obra');
ok(tr('Monto facturado acumulado (M) en 15 años: M >= 90,000.00 (50 puntos); 70,000.00 <= M < 90,000.00 (40 puntos); 50,000.00 < M < 70,000.00 (30 puntos).') === '>=90000=50 >=70000=40 >50000=30', 'tramos con el monto delante');
ok(tr('M >= S/ 500,000.00 (35 puntos); M >= S/ 400,000 y < S/ 500,000 (20 puntos); M > 250,000 y < S/ 400,000.00 (10 puntos).') === '>=500000=35 >=400000=20 >250000=10', 'tramos sin céntimos');

const gente = (...ms: Array<number | null>) => ms.map((m, i) => ({ cargo: ['RESIDENTE', 'ESTRUCTURAS', 'ELÉCTRICAS', 'SEGURIDAD'][i], profesional: '', exigidos: [24, 24, 18, 24][i], acreditados: m }));
const factorA = { ...ficha, id: 'a', requisito: 'A. Experiencia específica adicional del personal clave', reglaBases: R, resultado: 'cumple' as const, puntaje: 40, puntajeMaximo: 40, hallazgo: 'El 100 % supera.' };
const cal = (personalVerificado: any, montoComputable?: number) => [{ ...ficha, personalVerificado, montoComputable }];
const a = (...ms: Array<number | null>) => puntajesPorCuenta([factorA], cal(gente(...ms)), [])[0];
ok(a(40, 30, 24, 26).puntaje === 20 && /1 de 4 profesionales \(25 %\)/.test(a(40, 30, 24, 26).hallazgo) && !/100 %/.test(a(40, 30, 24, 26).hallazgo), 'el Consorcio Dos: solo el residente supera en un año → 20, no 40');
ok(a(38, 42, 36, 40).puntaje === 40 && a(38, 42, 36, 40).hallazgo === factorA.hallazgo, 'si los cuatro lo superan, quedan los 40');
ok(a(36, 36, 29, 24).puntaje === 40 && a(30, 30, 20, 30).puntaje === 0, 'justo el 50 % llega; ninguno, cero');
ok(a(40, 30, 24, null).puntaje === 40 && /el comité debe comprobar/.test(a(40, 30, 24, null).hallazgo) && a(40, 40, null, 24).puntaje === 40, 'con uno sin contar se avisa, salvo que no cambie nada');
const raro = { ...factorA, reglaBases: 'Según el 50 % del personal, conforme a las Bases' };
ok(puntajesPorCuenta([raro], cal(gente(40, 30, 24, 26)), [], `EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE ${comoLaEscribe[1]}`)[0].puntaje === 20, 'si el resumen no sirve, manda el texto de las Bases');
ok(/el comité debe contar/.test(puntajesPorCuenta([raro], cal(gente(40, 30, 24, 26)), [])[0].hallazgo), 'y si tampoco se lee ahí, se avisa');
ok(puntajesPorCuenta([factorA], cal(undefined), [])[0] === factorA, 'sin la cuenta de los meses no se toca');
ok(puntajesPorCuenta([{ ...factorA, puntaje: 20 }], cal(gente(40, 40, 40, 40)), [])[0].puntaje === 20, 'nunca sube un puntaje: avisa');
ok(puntajesPorCuenta([factorA], [...cal(gente(40, 30, 24, 26)), ...cal(gente(40, 30, 24, 26))], [])[0].puntaje === 20, 'el mismo profesional en dos fichas cuenta una vez');
const factorM = { ...factorA, id: 'm', requisito: 'M. Experiencia adicional del postor en la especialidad', reglaBases: M, puntaje: 55, puntajeMaximo: 55 };
const deMonto = (n: number) => puntajesPorCuenta([factorM], cal(undefined, n), [])[0].puntaje;
ok(deMonto(1700000) === 55 && deMonto(1510000) === 45 && deMonto(1401046.62) === 0 && deMonto(1401046.63) === 35, 'el tramo del monto, con sus extremos');
ok(puntajesPorCuenta([{ ...factorM, reglaBases: 'Según Bases' }], cal(undefined, 1510000), [{ id: 'm', requisito: factorM.requisito, reglaBases: M }])[0].puntaje === 45, 'si la ficha resumió la regla, la de las Bases');

console.log(fallas ? `\n❌ ${fallas} fallaron` : '\n✅ Todo correcto');
process.exit(fallas ? 1 : 0);
