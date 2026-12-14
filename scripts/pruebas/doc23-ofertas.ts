/**
 * Documento 23 de César (14/12/2026): observaciones a la evaluación de
 * ofertas. Sin red, sin IA y sin base.
 *
 *   npx tsx scripts/pruebas/doc23-ofertas.ts
 */
import { cargoCoincide, cargosAdmitidos, defectoDeFirma, pideTipoDeObra, soloFaltanFunciones } from '../../src/lib/evaluacion/cargo-y-firma';
import { caratulaPorCodigo, nomenclaturaDeLasBases, objetoDelRequerimiento, regimenDelRequerimiento } from '../../src/lib/evaluacion/caratula';
import { deLaRespuesta } from '../../src/lib/evaluacion/caratula-con-ia';
import { denominacionDeLaCaratula } from '../../src/lib/evaluacion/denominacion';
import { conItems, porPersonaOEquipo, tituloDelDesglose } from '../../src/lib/evaluacion/items-de-ficha';
import { EsquemaActuacion } from '../../src/lib/evaluacion/actuaciones';
import { ejemploCon } from '../../src/lib/evaluacion/ejemplo-interactivo';
import type { ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { motivoDeNoSubsanar, noSubsano } from '../../src/lib/evaluacion/expediente';
import { solesEnLetras } from '../../src/lib/evaluacion/letras';
import { resultadoDelActa } from '../../src/lib/evaluacion/monto-pactado';
import { nombreDelRequisito } from '../../src/lib/evaluacion/nombre-de-requisito';
import { piezasDeLaSolicitud } from '../../src/lib/evaluacion/solicitudes';
import { mesesSinTraslape, observacionDeCargo, paginasDeLaPrestacion, segunElCargo, sinParalizaciones } from '../../src/lib/evaluacion/personal';

let fallos = 0;
const ok = (c: boolean, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallos++;
};

console.log('── Los datos que se llenan solos (documentos 23 y 24) ──');
const CARATULA = (titulo: string, numero: string, nombre: string) => `=== Página 3 ===\n${titulo}\nRED DE EJEMPLO\n${titulo} ${numero}\n1\n${titulo}\n${numero.replace('-2026', '-\n2026')}\n${nombre}\nBASES INTEGRADAS\n\n=== Página 4 ===\n${titulo} ${numero}\n2\nSECCIÓN GENERAL`;
const deBienes = caratulaPorCodigo(CARATULA('LICITACIÓN PÚBLICA ABREVIADA PARA BIENES', 'N° 003-2026-REDEJEMPLO', 'CONTRATACIÓN DE BIENES:\nCOMPRA DE MEDICAMENTOS PARA EL\nCENTRO DE SALUD'), null);
ok(deBienes.nomenclatura === 'LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N.° 003-2026-REDEJEMPLO', `la nomenclatura, sin el número de página: ${deBienes.nomenclatura}`);
ok(deBienes.ruta === 'licitacion-abreviada' && deBienes.objeto === 'bienes', 'la ruta y el objeto');
ok(denominacionDeLaCaratula(CARATULA('CONCURSO PÚBLICO DE SERVICIOS', 'Nº 008-2026-EJ/43', 'CONTRATACIÓN DE\nSERVICIO DE MANTENIMIENTO DE\nVEHÍCULOS')) === 'SERVICIO DE MANTENIMIENTO DE VEHÍCULOS', 'el nombre, aunque venga en varios renglones');
ok(denominacionDeLaCaratula('CONTRATACIÓN DE BIENES: [CONSIGNAR LA DENOMINACIÓN]\nBASES INTEGRADAS') === null, 'una plantilla sin llenar no es un nombre');
ok(nomenclaturaDeLasBases('CP SER-SM-6-2026-\nEJ-UNO/CS-1') === 'CP SER-SM-6-2026-EJ-UNO/CS-1', 'la nomenclatura partida en dos renglones');
ok(nomenclaturaDeLasBases('BASES ESTÁNDAR\nCONCURSO PÚBLICO ABREVIADO DE SERVICIOS') === undefined, 'el título de las bases estándar no es la nomenclatura');
ok(deLaRespuesta({ denominacion: 'Programa de Vaso de Leche', nomenclatura: 'LP ABR-1-2026-EJ/CS-1', ruta: 'inventada', objeto: 'bienes' }, 'bases').ruta === undefined, 'una ruta que no existe se descarta');
for (const [d, o] of [
  ['Adquisición de mesas y sillas para la oficina', 'bienes'],
  ['Servicio de mantenimiento preventivo del grupo electrógeno', 'servicios'],
  ['Servicio de consultoría para la supervisión de la obra del puente', 'consultoria_obras'],
  ['Contratación de la ejecución de la obra: construcción de losa deportiva', 'obras'],
] as const)
  ok(objetoDelRequerimiento('', d) === o, `«${d}» → ${o}`);
ok(regimenDelRequerimiento('TÉRMINOS DE REFERENCIA. Contratación menor por montos iguales o inferiores a ocho (8) UIT. No es un procedimiento de selección.') === 'menor_8uit', 'contrato menor, aunque diga que no es un procedimiento de selección');
ok(regimenDelRequerimiento('3.2 Requisitos de calificación. Experiencia del postor en la especialidad') === 'seleccion', 'con requisitos de calificación, es de selección');
ok(regimenDelRequerimiento('Términos de referencia del servicio de limpieza. Plazo: 30 días.') === undefined, 'si no lo dice, se pregunta');

console.log('\n── El cargo: coincide, es otro o es genérico ──');
const CALIDAD = 'Experiencia mínima de 24 meses como especialista y/o responsable de calidad y/o jefe de calidad';
ok(cargoCoincide('Residente de Obra', 'INGENIERO RESIDENTE DE OBRA'), 'el mismo cargo');
ok(cargoCoincide('Jefe Responsable de Calidad', 'ESPECIALISTA EN CALIDAD', CALIDAD), 'con prefijo jerárquico (Resolución 05569-2026-TCP-S1)');
ok(cargoCoincide('Responsable en ejecución de la obra', 'RESIDENTE DE OBRA'), '«Responsable en ejecución» es el residente');
ok(cargoCoincide('Chef', 'JEFE DE COCINA', 'Experiencia de 02 años como chef y/o jefe de cocina'), 'uno de los que admiten las Bases');
for (const neutro of ['Ingeniero de Campo', 'Coordinador de Obra', 'Especialista Técnico', 'Asistente', ''])
  ok(!cargoCoincide(neutro, 'INGENIERO RESIDENTE DE OBRA', 'Veinticuatro (24) meses como residente de obra'), `«${neutro || '(vacío)'}» no coincide con el residente`);
ok(!cargoCoincide('Especialista en estructuras', 'ESPECIALISTA EN SUELOS', 'Con 36 meses como especialista en suelos'), 'otra especialidad no coincide');
ok(cargosAdmitidos('JEFE DE COCINA', 'como chef y/o jefe de cocina en la preparación de alimentos').includes('chef'), 'las alternativas se leen de las Bases');

console.log('\n── Cuándo se exige nombrar la obra ──');
ok(pideTipoDeObra('mínima de 24 meses como residente en la ejecución de obras similares'), 'obras similares: sí');
ok(pideTipoDeObra('24 meses como residente en la especialidad, subespecialidades y tipologías indicadas en el literal A'), 'tipologías: sí');
ok(!pideTipoDeObra('mínima de dos (02) años como nutricionista en el sector público y/o privado'), 'solo el cargo: no');
ok(!pideTipoDeObra('24 meses como especialista en suelos en obras en general'), 'obras en general: no');

console.log('\n── El cuadro de decisión de César ──');
const bases = { cargo: 'RESIDENTE DE OBRA', meses: 24, exigencia: 'Veinticuatro (24) meses como residente de obra' };
const consta = (f: string) => f.startsWith('Dirigió');
const cert = { desde: '01/01/2020', hasta: '31/12/2021', lecturas: 2 } as Record<string, unknown>;
const decide = (x: Record<string, unknown>) => segunElCargo({ ...cert, ...x }, bases, consta) as Record<string, unknown>;
const a = decide({ cargo: 'Residente de obra', cumpleTipo: false, motivoTipo: 'no detalla las funciones realizadas' });
ok(a.cumpleTipo === null && !a.otroCargo, 'A · coincide y no detalla funciones: válido');
ok(decide({ cargo: 'Residente de obra', cumpleTipo: false, motivoTipo: 'la obra no es similar' }).cumpleTipo === false, 'A · pero si la obra es de otro tipo, sigue fuera');
const b = decide({ cargo: 'Ingeniero de campo', funciones: 'Dirigió la ejecución de la obra', funcionesCorresponden: true });
ok(!b.otroCargo && !b.enDuda, 'B · otro cargo con las funciones en la oferta: válido');
ok(!!decide({ cargo: 'Ingeniero de campo', funciones: 'Dirigió la ejecución', funcionesCorresponden: null }).enDuda, 'B · si no es claro que correspondan, al comité');
ok(decide({ cargo: 'Ingeniero de campo', funciones: 'Inventadas por el modelo', funcionesCorresponden: true }).otroCargo === true, 'C · unas funciones que no están en la oferta no cuentan');
ok(decide({ cargo: 'Ingeniero de campo' }).otroCargo === true, 'C · otro cargo sin funciones en ningún lado: no se computa');
ok(!decide({ cargo: 'Ingeniero de campo', lecturas: 1 }).otroCargo && !!decide({ cargo: 'Ingeniero de campo', lecturas: 1 }).enDuda, 'una sola lectura no descalifica: al comité');
ok(soloFaltanFunciones('El certificado no detalla las actividades') && !soloFaltanFunciones('no detalla funciones y es otro tipo de obra'), 'se distingue el reparo que es solo de funciones');

console.log('\n── La firma ──');
ok(defectoDeFirma({ firma: 'si', emisor: 'Gerente General' }) === null, 'firmado y con nombre: válido');
ok(/9491-2026/.test(defectoDeFirma({ firma: 'no', emisor: 'Gerente General' }) ?? ''), 'sin firma no vale aunque conste el nombre');
ok(/5037-2025/.test(defectoDeFirma({ firma: 'si', emisor: ' ' }) ?? ''), 'ilegible y sin nombre: no se sabe quién lo emite');
ok(defectoDeFirma({ firma: 'no_se_sabe', emisor: '' }) === null, 'si no se pudo saber, no se afirma nada');

console.log('\n── Paralizaciones ──');
const p = sinParalizaciones({ desde: '01/01/2020', hasta: '31/12/2020' }, [{ desde: '01/04/2020', hasta: '30/06/2020' }]);
ok(p.length === 2 && mesesSinTraslape(p) === 9, 'doce meses con tres paralizados son nueve');
ok(sinParalizaciones({ desde: '01/01/2020', hasta: '31/12/2020' }, [{ desde: '01/01/2022', hasta: '01/02/2022' }]).length === 1, 'una paralización de otra época no descuenta');
ok(sinParalizaciones({ desde: '01/01/2020', hasta: '31/12/2020' }, [{ desde: '', hasta: 'x' }]).length === 1, 'sin fechas no se descuenta nada');

console.log('\n── Lo que dice el acta ──');
const r = { cargo: 'RESIDENTE', profesional: 'A', exigidos: 24, conObra: 12, delTipo: 12, total: 36, sinObra: [], otroTipo: [], otroCargo: [{ empleador: 'Empresa X', folio: '30', meses: 24, cargo: 'Ingeniero de campo' }] } as never as Parameters<typeof observacionDeCargo>[0];
ok(observacionDeCargo(r)?.noCumple === true && /no hay prueba/.test(observacionDeCargo(r)!.observacion), 'C · no cumple por falta de prueba, y lo explica');
ok(observacionDeCargo({ ...r, delTipo: 30, conObra: 30, total: 54 })?.noCumple === false, 'si llega con los demás, solo se informa');

console.log('\n── El certificado que no nombra la obra: revisión integral (César, 14/12/2026) ──');
const hoja = (n: number, t: string) => `=== Página ${n} ===\n${t}`;
const OFERTA = [
  hoja(3, 'ANEXO N° 16 RELACIÓN DEL PERSONAL CLAVE. Constructora Alfamar S.A.C., contrato de la obra Mejoramiento del colegio.'),
  hoja(10, 'CERTIFICADO DE TRABAJO. Constructora Alfamar S.A.C. certifica que la persona trabajó como residente, según contrato.'),
  hoja(11, 'CONTRATO DE EJECUCIÓN DE OBRA N° 5. Constructora Alfamar S.A.C. y la entidad, para el mejoramiento del colegio.'),
  hoja(12, 'CONTRATO N° 8. Constructora Betasur E.I.R.L.'),
  hoja(13, 'Catálogo de productos de Alfamar.'),
];
ok(paginasDeLaPrestacion(OFERTA, 'Constructora Alfamar S.A.C.').join() === OFERTA[2], 'encuentra el contrato de ese empleador, no el anexo del postor, ni el certificado mismo, ni el de otra empresa');
ok(paginasDeLaPrestacion(OFERTA, 'Gamarra Ingenieros').length === 0 && paginasDeLaPrestacion(OFERTA, '').length === 0, 'si no hay otro documento, no se busca más');
const callado = { ...r, otroCargo: undefined, delTipo: 36, conObra: 36, seguros: 12, enDuda: [{ empleador: 'Empresa X', folio: '10', meses: 24, motivo: 'el certificado no nombra la obra o servicio, pero la oferta trae otros documentos de ese empleador (pág. 11)' }] };
ok(observacionDeCargo(callado)?.alComite === true && observacionDeCargo(callado)?.noCumple === false && /pág\. 11/.test(observacionDeCargo(callado)!.observacion), 'con otros documentos de esa prestación, lo ve el comité y dice en qué página');
const solo = { ...r, otroCargo: undefined, sinObra: [{ empleador: 'Empresa X', folio: '10', meses: 24 }] };
ok(observacionDeCargo(solo)?.noCumple === true && /ningún otro documento de la oferta permite saberlo/.test(observacionDeCargo(solo)!.observacion), 'sin ellos, no se computa y lo dice');

console.log('\n── Separado por persona, equipo y local ──');
const ev = (documento: string, ubicacion = '', cita = '') => ({ documento, ubicacion: ubicacion || undefined, cita });
const antigua = porPersonaOEquipo({
  evidencia: [
    ev('Certificado de trabajo de la nutricionista', 'Folio 70'),
    ev('Anexo con el personal propuesto', 'Folio 60'),
    ev('Nutricionista — Constancia', '71'),
    ev('Jefe de cocina — Certificado', '80'),
  ],
});
ok(antigua.items.length === 2 && antigua.items[0].documentos.length === 2 && antigua.items[1].documentos.length === 1, 'las evaluaciones guardadas también se separan');
ok(antigua.comunes.length === 1 && /Anexo/.test(antigua.comunes[0].documento), 'lo que es de todos va aparte');
const uno = porPersonaOEquipo({ evidencia: [ev('Nutricionista — Constancia', '71')] });
ok(uno.items.length === 0 && uno.comunes.length === 1, 'con una sola persona no se separa nada');
const items = [
  { item: 'Nutricionista', persona: 'Ana Pérez Quispe', resultado: 'cumple' as const, observaciones: [], documentos: [ev('Constancia', '71')] },
  { item: 'Jefe de cocina', persona: 'Luis Rojas Mamani', resultado: 'no_cumple' as const, observaciones: ['x'], documentos: [] },
];
const repartidos = conItems({ items, evidencia: [ev('Certificado', 'Folio 80', 'a favor de Luis Rojas Mamani'), ev('Constancia de Ana Pérez', 'Folio 71')] })!;
ok(repartidos[1].documentos.length === 1 && repartidos[0].documentos.length === 1, 'cada documento va con su persona, sin repetir la hoja');
ok(tituloDelDesglose('Experiencia del personal clave') === 'Resultado por persona' && tituloDelDesglose('Equipamiento estratégico') === 'Resultado por equipo' && tituloDelDesglose('Infraestructura estratégica') === 'Resultado por local', 'el título dice qué se separa');

console.log('\n── Anexo N.° 2: solo el nombre del requisito ──');
for (const [largo, corto] of [
  ['A. Experiencia del postor en la especialidad: Monto facturado acumulado equivalente a S/. 1,401,046.62', 'Experiencia del postor en la especialidad'],
  ['Acreditar un monto facturado acumulado equivalente a S/. 189,309.44 por la venta de bienes iguales', 'Experiencia del postor en la especialidad'],
  ['B.1. Calificación del personal clave: 01 Ingeniero Residente de Obra (Ingeniero Civil, Titulado)', 'Calificación del personal clave'],
  ['Personal clave requerido: 01 Ingeniero Residente de Obra (Ing. Civil/Arquitecto, Titulado)', 'Personal clave'],
  ['B.2 Experiencia del personal clave: Residente (24 meses como Residente)', 'Experiencia del personal clave'],
  ['B. Experiencia del personal clave: - 01 nutricionista titulada con 02 años', 'Experiencia del personal clave'],
  ['Calificaciones del personal clave - Formación académica (Un [01] Técnico)', 'Formación académica del personal clave'],
  ['C. Equipamiento estratégico: 01 Compresora neumática 150 HP', 'Equipamiento estratégico'],
  ['B.4. Infraestructura estratégica', 'Infraestructura estratégica'],
  ['F. Requisitos de Consorcio: número máximo de consorciados 02', 'Participación en consorcio'],
  ['C y D. Participación en consorcio: Máximo 02 proveedores', 'Participación en consorcio'],
  ['A. CAPACIDAD LEGAL: Resolución directoral de autorización sanitaria', 'Capacidad legal'],
]) ok(nombreDelRequisito(largo) === corto, `«${largo.slice(0, 60)}…» → ${nombreDelRequisito(largo)}`);

console.log('\n── La carta de reducción, con el modelo de César ──');
ok(solesEnLetras(365_000) === 'trescientos sesenta y cinco mil con 00/100 soles', 'el monto en letras');
ok(solesEnLetras(1_401_046.62) === 'un millón cuatrocientos un mil cuarenta y seis con 62/100 soles' && solesEnLetras(21_100) === 'veintiún mil cien con 00/100 soles' && solesEnLetras(1000) === 'mil con 00/100 soles', 'millones, «veintiún mil» y «mil»');
const p1 = { postor: 'Empresa de ejemplo', etapas: [], resultadoFinal: '', prelacion: 1, puntajeTotal: 90, ofertaEconomica: { monto: 365_000, moneda: 'PEN', cita: '' } } as ResultadoPostor;
const deBases = { procedimiento: { numero: 'LP-ABR-1-2026', denominacion: 'Adquisición de material', cuantiaMonto: 350_000 }, admision: [], calificacion: [], factores: [] } as never;
const texto = (p: ResultadoPostor, clase = 'bienes', organo?: 'dec') => JSON.stringify(piezasDeLaSolicitud({ tipo: 'reduccion', bases: deBases, postor: p, finales: { perfil: { clase, economica: { tipo: 'simultanea' } } } as never, expediente: organo ? { organo } : undefined }));
const carta = texto(p1);
for (const t of ['Atención: [Nombre del representante legal', 'LP-ABR-1-2026 – «Adquisición de material»', 'S/ 365,000.00 (trescientos sesenta y cinco mil con 00/100 soles)', 'que obtuvo el mejor puntaje total', 'literal a) del numeral 132.1 del artículo 132', 'en representación del Comité de Selección', 'en números y letras', '[canal habilitado por la Entidad]', 'Presidente del Comité de Selección'])
  ok(carta.includes(t), `trae «${t}»`);
ok(/literal a\) del numeral 167\.1/.test(texto(p1, 'obra')), 'en obras cita el artículo 167');
ok(/lugar 2 del orden de prelación/.test(texto({ ...p1, prelacion: 2 })) && /en representación de la Dependencia/.test(texto(p1, 'bienes', 'dec')), 'no dice «mejor puntaje» de quien no lo tuvo, y firma quien evalúa');

console.log('\n── El acta de negociación ──');
ok((resultadoDelActa('El nuevo monto total pactado es S/ 348,500.00 por el total') as { monto: number }).monto === 348_500, 'lee el monto pactado');
ok('sinAcuerdo' in resultadoDelActa('Luego del diálogo no se llegó a un acuerdo.'), 'lee que no hubo acuerdo');
ok('error' in resultadoDelActa('monto pactado: S/ 100.00 … monto acordado: S/ 200.00') && 'error' in resultadoDelActa('Acta sin cifras'), 'si es equívoco, lo escribe quien evalúa');

console.log('\n── La subsanación ──');
const con = (subsanacion: ResultadoPostor['subsanacion']) => ({ ...p1, subsanacion });
ok(noSubsano(con({ respuesta: 'no_presento' })) && noSubsano(con({ respuesta: 'presento', enPlazo: false, porSeace: true })) && noSubsano(con({ respuesta: 'presento', enPlazo: true, porSeace: false })), 'no presentar, hacerlo tarde o fuera del SEACE vale igual');
ok(!noSubsano(con({ respuesta: 'presento', enPlazo: true, porSeace: true })) && !noSubsano(p1), 'a tiempo y por el SEACE, se revisa lo presentado');
ok(/fuera del plazo otorgado/.test(motivoDeNoSubsanar(con({ respuesta: 'presento', enPlazo: false, porSeace: true }))), 'y el acta dice por qué');
ok(EsquemaActuacion.safeParse({ accion: 'subsanacion', postor: 'A', respuesta: 'no_presento' }).success, 'la fecha de notificación es opcional');

console.log('\n── El expediente de ejemplo responde, como el prototipo ──');
const inicial = ejemploCon([]);
const observado = inicial.postores.find((p) => p.etapas.some((e) => e.fichas.some((f) => f.resultado === 'subsanable')))!.postor;
const conRespuesta = (x: object) => ejemploCon([{ accion: 'subsanacion', postor: observado, ...x }, { accion: 'reevaluar' }]).postores.find((p) => p.postor === observado)!;
ok(conRespuesta({ respuesta: 'presento', enPlazo: true, porSeace: true }).etapas.every((e) => e.omitida || e.fichas.every((f) => f.resultado !== 'subsanable')), 'si presentó a tiempo, sigue en carrera');
ok(conRespuesta({ respuesta: 'presento', enPlazo: false, porSeace: true }).etapas.some((e) => e.resultado === 'no_cumple' && !e.omitida), 'si fue tarde, queda fuera');

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo en orden');
process.exit(fallos ? 1 : 0);
