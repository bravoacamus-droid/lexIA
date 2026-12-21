/**
 * La especialidad y la subespecialidad de una obra según la RD N°
 * 0016-2025-EF/54.01 (César, doc 26, 18/12/2026): el listado en el código,
 * lo que piden las Bases y el juicio de cada contrato.
 *
 * Sin red, sin IA y sin base: nombres de obras inventados.
 *
 * Uso: npx tsx scripts/pruebas/especialidades-de-obra.ts
 */
import { especialidadExigida, incongruenciasLeidas, letrasQueNoCuadran, nombreDeLaObra } from '../../src/lib/evaluacion/experiencia';
import { anexoDelPersonalSinLlenar, cargosDeBases, conLaEspecialidad, paginasDelCargo } from '../../src/lib/evaluacion/personal';
import { cargosDeLaFicha } from '../../src/lib/evaluacion/verificacion';
import { deUtilidades, montosExigidos, participacionDelPostor, participacionEnLasPaginas } from '../../src/lib/evaluacion/experiencia';
import { plano } from '../../src/lib/evaluacion/equipos';
import { clasificarObra, exigidaPorLasBases, fraseDelJuicio, juzgarEspecialidad, tramoDeLaEspecialidad } from '../../src/lib/evaluacion/especialidades-de-obra';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const subs = (t: string) => clasificarObra(t).map((c) => c.subespecialidad);

console.log('── El listado de la RD ──');
const casos: Array<[string, string]> = [
  ['MEJORAMIENTO DEL SERVICIO DE TRANSITABILIDAD VEHICULAR Y PEATONAL EN LAS CALLES DEL BARRIO NORTE', 'Vías urbanas'],
  ['CONSTRUCCIÓN DE PISTAS Y VEREDAS EN EL JR. LOS OLIVOS', 'Vías urbanas'],
  ['MEJORAMIENTO DE LA CARRETERA DEPARTAMENTAL TRAMO A – B', 'Obras viales'],
  ['REHABILITACIÓN DEL CAMINO RURAL: SAN JUAN – CANCHALOMA', 'Obras rurales (viales)'],
  ['SUPERVISIÓN DE LA OBRA: MEJORAMIENTO DE LA INFRAESTRUCTURA VIAL Y PEATONAL EN LOS BARRIOS DEL NORTE', 'Vías urbanas'],
  ['SUPERVISIÓN DE LA OBRA: MEJORAMIENTO DE LA INFRAESTRUCTURA VIAL Y DRENAJE PLUVIAL EN EL CERCADO', 'Vías urbanas'],
  ['SUPERVISIÓN DE LA OBRA: MEJORAMIENTO DE CALLES DEL A.H. LOS JARDINES', 'Vías urbanas'],
  ['CREACIÓN DEL SERVICIO DE MOVILIDAD URBANA EN LA AV. CENTRAL', 'Vías urbanas'],
  ['CREACIÓN DEL PUENTE CARROZABLE SOBRE EL RÍO GRANDE', 'Obras viales'],
  ['PAVIMENTACIÓN CON ADOQUÍN DE LAS CALLES DEL CENTRO POBLADO', 'Obras rurales (viales)'],
  ['MEJORAMIENTO DEL SERVICIO EDUCATIVO DE LA I.E. N° 123 DEL NIVEL PRIMARIO', 'Edificación educativa'],
  ['CONSTRUCCIÓN DE LOSA DEPORTIVA MULTIUSO', 'Establecimientos o espacios deportivos'],
  ['AMPLIACIÓN DEL CENTRO DE SALUD DE SAN PEDRO', 'Establecimientos de salud'],
  ['MEJORAMIENTO DEL MERCADO DE ABASTOS', 'Espacios públicos y recreacionales'],
  ['INSTALACIÓN DEL SERVICIO DE AGUA POTABLE Y ALCANTARILLADO', 'Infraestructura para agua potable'],
  ['CONSTRUCCIÓN DE LA PLANTA DE TRATAMIENTO DE AGUAS RESIDUALES', 'Infraestructura de tratamiento de aguas residuales y disposición final'],
  ['INSTALACIÓN DE UNIDADES BÁSICAS DE SANEAMIENTO CON BIODIGESTOR', 'Obras rurales (saneamiento)'],
  ['ELECTRIFICACIÓN RURAL CON REDES DE DISTRIBUCIÓN PRIMARIA Y SECUNDARIA', 'Infraestructura para energía eléctrica'],
  ['MEJORAMIENTO DEL SERVICIO DE AGUA PARA RIEGO MEDIANTE CANAL DE RIEGO Y RESERVORIO', 'Infraestructura para riego'],
  ['INSTALACIÓN DE RIEGO TECNIFICADO POR ASPERSIÓN', 'Obras rurales (riego)'],
  ['CONSTRUCCIÓN DE DEFENSA RIBEREÑA EN EL RÍO CHICO', 'Infraestructura para encauzamiento'],
  ['CREACIÓN DE LA COMISARÍA SECTORIAL', 'Establecimientos de seguridad y vigilancia'],
];
for (const [obra, esperada] of casos) ok(subs(obra).includes(esperada), `${obra.slice(0, 70)} → ${esperada}${subs(obra).length > 1 ? ` (y ${subs(obra).filter((s) => s !== esperada).join(', ')})` : ''}`);
ok(!subs('MEJORAMIENTO DEL SERVICIO DE AGUA PARA RIEGO MEDIANTE CANAL DE RIEGO Y RESERVORIO').includes('Infraestructura para agua potable'), 'el reservorio de un proyecto de riego no es de agua potable');
ok(!subs('INSTALACIÓN DE RIEGO TECNIFICADO POR ASPERSIÓN').includes('Infraestructura para riego'), 'el riego tecnificado es obra rural, no infraestructura para riego');
ok(!subs('PAVIMENTACIÓN CON ADOQUÍN DE LAS CALLES DEL CENTRO POBLADO').includes('Vías urbanas'), 'el adoquinado es obra rural vial, no vía urbana');
const varias = subs('CREACIÓN DE VÍAS VEHICULARES, PEATONALES Y PLAZA DE ARMAS DEL CENTRO POBLADO');
ok(varias.includes('Vías urbanas') && varias.includes('Espacios públicos y recreacionales'), `una obra con dos componentes tiene dos subespecialidades: ${varias.join(', ')}`);
ok(!subs('REHABILITACIÓN DEL CAMINO RURAL: SAN JUAN – CANCHALOMA').includes('Establecimientos o espacios deportivos'), '«Canchaloma» es un lugar, no una cancha');
ok(subs('ADQUISICIÓN DE UNIFORMES').length === 0, 'lo que no es obra no se clasifica');

console.log('\n── Lo que piden las Bases ──');
const basesNombradas = 'Capítulo III … La obra se clasifica en la Especialidad: VIALES, PUERTOS Y AFINES; Subespecialidad: VÍAS URBANAS. Se considera obra similar a …';
const e1 = exigidaPorLasBases(tramoDeLaEspecialidad(basesNombradas));
ok(e1?.fuente === 'nombrada' && e1.especialidades.join() === 'viales' && e1.subespecialidades.join() === 'Vías urbanas', `nombradas: ${JSON.stringify(e1)}`);
const conRotulo = exigidaPorLasBases('Especialidad : Represas, Irrigaciones y Afines Subespecialidad : Obras rurales Tipología : Sistemas de riego tecnificado. Componentes: mejoramiento de la infraestructura de riego')!;
ok(conRotulo.subespecialidades.join() === 'Obras rurales (riego)', `con el rótulo «Subespecialidad:», manda lo que dice: ${conRotulo.subespecialidades.join(', ')}`);
const enTabla = exigidaPorLasBases('Especialidad Subespecialidad Tipología : Especialidad: Viales, Puertos Y Afines : Vías Urbanas : Pistas, Veredas')!;
ok(enTabla.subespecialidades.join() === 'Vías urbanas', `en tabla aplanada: ${enTabla.subespecialidades.join(', ')}`);
const basesConRurales = 'Especialidad: SANEAMIENTO Y AFINES. Subespecialidades: Infraestructura para agua potable; obras rurales.';
const e2 = exigidaPorLasBases(basesConRurales)!;
ok(e2.subespecialidades.includes('Obras rurales (saneamiento)') && !e2.subespecialidades.includes('Obras rurales (viales)'), '«obras rurales» se toma solo de la especialidad nombrada');
const basesDefinicion = 'Experiencia del postor … Se considera obra similar a: construcción, creación, mejoramiento y/o ampliación de establecimientos de salud, hospitales o centros de salud.';
const e3 = exigidaPorLasBases(tramoDeLaEspecialidad(basesDefinicion))!;
ok(e3.fuente === 'definicion' && e3.subespecialidades.join() === 'Establecimientos de salud', `sin nombrarla, de la definición de similares: ${e3.subespecialidades.join(', ')}`);
ok(exigidaPorLasBases('Contratación de servicio de limpieza') === null, 'si no hay nada de obras, no se exige nada');

console.log('\n── Cada contrato frente a lo exigido ──');
const j1 = juzgarEspecialidad('MEJORAMIENTO DE PISTAS Y VEREDAS DEL BARRIO SUR', e1!);
ok(j1.estado === 'corresponde', 'pistas y veredas para vías urbanas: corresponde');
const j2 = juzgarEspecialidad('MEJORAMIENTO DE LA CARRETERA DEPARTAMENTAL TRAMO A – B', e1!);
ok(j2.estado === 'otra_subespecialidad', 'una carretera para vías urbanas: misma especialidad, otra subespecialidad');
const j3 = juzgarEspecialidad('CONSTRUCCIÓN DEL COLISEO MUNICIPAL', e1!);
ok(j3.estado === 'otra_especialidad', 'un coliseo para vías urbanas: otra especialidad');
ok(juzgarEspecialidad('OBRA DE LA MUNICIPALIDAD N° 5', e1!).estado === 'sin_clasificar', 'si el nombre no dice qué obra es, no se juzga');
ok(juzgarEspecialidad('CREACIÓN DE VÍAS VEHICULARES Y PLAZA DE ARMAS', e1!).estado === 'corresponde', 'basta que uno de sus componentes sea de la subespecialidad');
const frase = fraseDelJuicio(j3, e1!) ?? '';
ok(/Edificaciones y afines \/ Establecimientos o espacios deportivos \(«coliseo»\)/.test(frase) && /Bases piden Vías urbanas/.test(frase) && /0016-2025-EF\/54\.01/.test(frase), `la frase cita la RD: «${frase}»`);

console.log('\n── En la experiencia del postor ──');
const basesObra = 'LICITACIÓN PÚBLICA DE OBRAS N° 9-2026 … EJECUCIÓN DE LA OBRA … Se considera obra similar a: construcción, creación y/o mejoramiento de pistas, veredas y vías urbanas.';
const ex = especialidadExigida('obra', basesObra, basesObra, 'Se considera obra similar a: construcción, creación y/o mejoramiento de pistas, veredas y vías urbanas.');
ok(ex?.subespecialidades.join() === 'Vías urbanas', 'en obras, la exigida sale de la definición de similares');
ok(especialidadExigida('servicio', 'servicios similares: mantenimiento de pistas', 'CONCURSO PÚBLICO DE SERVICIOS', 'servicios similares: mantenimiento de pistas') === null, 'en un servicio que no es consultoría de obra, no se aplica la RD');
const ofertaPlana = plano('CONTRATO N° 5 … EJECUCIÓN DE LA OBRA: MEJORAMIENTO DE PISTAS Y VEREDAS DEL BARRIO SUR …');
ok(nombreDeLaObra([{ nombreDeLaObra: 'MEJORAMIENTO DE PISTAS Y VEREDAS DEL BARRIO SUR' }], 'Obra 1', ofertaPlana) === 'MEJORAMIENTO DE PISTAS Y VEREDAS DEL BARRIO SUR', 'el nombre de la obra copiado del contrato, si está en la oferta');
ok(nombreDeLaObra([{ nombreDeLaObra: 'NOMBRE QUE EL MODELO INVENTÓ PARA LA OBRA' }], 'Obra 1', ofertaPlana) === 'Obra 1', 'si no está en la oferta, lo que declara el postor');
const hoja = ['=== Página 40 ===\nACTA DE RECEPCIÓN … monto ejecutado S/ 1,250,000.00 (UN MILLÓN DOSCIENTOS CINCUENTA MIL CON 00/100 SOLES)', '=== Página 41 ===\nLIQUIDACIÓN … S/ 1,320,500.00 (UN MILLÓN TRESCIENTOS MIL QUINIENTOS CON 00/100 SOLES)'];
const malas = letrasQueNoCuadran([{ montosEnLetras: [
  { pagina: 40, enNumeros: 'S/ 1,250,000.00', enLetras: 'UN MILLÓN DOSCIENTOS CINCUENTA MIL CON 00/100 SOLES' },
  { pagina: 41, enNumeros: 'S/ 1,320,500.00', enLetras: 'UN MILLÓN TRESCIENTOS MIL QUINIENTOS CON 00/100 SOLES' },
] }], hoja);
ok(malas.length === 1 && malas[0].enNumeros === 1320500 && malas[0].enLetras === 1300500, `números y letras: solo la liquidación no cuadra (${malas.map((m) => m.texto).join(' | ')})`);
ok(letrasQueNoCuadran([{ montosEnLetras: [{ pagina: 41, enNumeros: 'S/ 9,999.00', enLetras: 'NUEVE MIL NOVECIENTOS NOVENTA Y NUEVE' }] }], hoja).length === 0, 'lo que el modelo dice y no está en la página no cuenta');
const leidas = incongruenciasLeidas([{ incongruencias: [{ que: 'El acta de recepción es del 10/05/2024 y la culminación del 20/06/2024', paginas: [40] }, { que: 'monto en letras distinto', paginas: [41] }, { que: 'Una fecha de otra contratación que no es de esta', paginas: [99] }] }], [40, 41]);
ok(leidas.length === 1 && /acta de recepción es del 10\/05\/2024/.test(leidas[0]), 'las incongruencias de la lectura: solo las de sus páginas, y sin la de letras (la comprueba el código)');

console.log('\n── En el personal clave ──');
const cert = { obraOServicio: 'CONSTRUCCIÓN DEL COLISEO MUNICIPAL DEL DISTRITO', cumpleTipo: true };
const visto = conLaEspecialidad(cert, ex);
ok(visto.cumpleTipo === null && /Establecimientos o espacios deportivos/.test(String(visto.enDuda)), 'el certificado de un coliseo para vías urbanas va al comité');
ok(conLaEspecialidad({ obraOServicio: 'MEJORAMIENTO DE PISTAS Y VEREDAS', cumpleTipo: true }, ex).enDuda === undefined, 'el de pistas y veredas, no');
ok(conLaEspecialidad({ obraOServicio: 'CONSTRUCCIÓN DEL COLISEO', cumpleTipo: false, motivoTipo: 'otro tipo' }, ex).cumpleTipo === false, 'si la lectura ya lo dio por ajeno, se respeta');

console.log('\n── Lo que salió en la corrida con una supervisión real (18/12/2026) ──');
ok(montosExigidos('El postor debe acreditar un monto facturado acumulado de S/ 249,001.25 en supervisión de ejecución de obra').general === 249001.25, 'el monto exigido sin «equivalente a»: «monto facturado acumulado de S/ …»');
ok(montosExigidos('monto facturado acumulado equivalente a S/ 1,401,046.62').general === 1401046.62, 'y el de siempre, con «equivalente a»');
const cuadro = 'PLANTEL DEL PERSONAL CLAVE N° | CARGO | PROFESIÓN | EXPERIENCIA | Grado 1 | Supervisor de Obra | Ingeniero Civil y/o Arquitecto | Experiencia mínima de 24 meses en la especialidad y subespecialidad | Titulado 2 | Ing. de Seguridad y Riesgo | Ingeniero Civil o Ingeniero Ambiental | Experiencia mínima de 12 meses en seguridad | Titulado 3 | Ing. Ambiental | Ingeniero Ambiental | Experiencia mínima de doce (12) meses | Titulado';
const leidos = cargosDeBases(cuadro);
ok(JSON.stringify(leidos.map((c) => [c.cargo, c.meses])) === '[["Supervisor de Obra",24],["Ing. de Seguridad y Riesgo",12],["Ing. Ambiental",12]]', `los cargos en minúsculas del cuadro: ${JSON.stringify(leidos.map((c) => [c.cargo, c.meses]))}`);
ok(cargosDeLaFicha(leidos, { requisito: 'Ing. de Seguridad y Riesgo: Ingeniero Civil o Ingeniero Ambiental, con 12 meses', reglaBases: 'supervisor de seguridad' }).map((c) => c.cargo).join() === 'Ing. de Seguridad y Riesgo', 'la ficha se queda con el cargo con el que empieza, aunque nombre a otros');
const hojas = [
  '=== Página 30 ===\nCONTRATO … el supervisor de obra …',
  '=== Página 122 ===\nREQUISITOS DE CALIFICACIÓN SUBSECCIÓN NUESTRO PERSONAL CLAVE',
  '=== Página 123 ===\nPERSONAL CLAVE DOCUMENTO INDIVIDUAL Supervisor de obra - Formación académica - Experiencia',
  '=== Página 124 ===\nTÍTULO DE INGENIERO CIVIL …',
  '=== Página 125 ===\nCONSTANCIA DE SUPERVISIÓN DE OBRA …',
  '=== Página 126 ===\nPERSONAL CLAVE DOCUMENTO INDIVIDUAL Ingeniero Ambiental - Formación académica - Experiencia',
  '=== Página 127 ===\nCERTIFICADO … especialista ambiental',
];
ok(paginasDelCargo(hojas, 'Supervisor de Obra').map((p) => p.match(/\d+/)![0]).join() === '124,125', 'el tramo del supervisor, de su separador al siguiente');
ok(paginasDelCargo(hojas, 'Ing. Ambiental').map((p) => p.match(/\d+/)![0]).join() === '127', 'y el del ambiental');
ok(anexoDelPersonalSinLlenar('=== Página 14 ===\nANEXO Nº 15 EXPERIENCIA Y CALIFICACIONES DEL PERSONAL CLAVE … | [COMPLETAR EL PROFESIONAL NECESARIO SEGÚN EL PERFIL PREVISTO EN LAS BASES] | | |') === 14, 'el anexo del personal clave con la plantilla sin llenar');
ok(anexoDelPersonalSinLlenar('=== Página 14 ===\nANEXO Nº 15 EXPERIENCIA Y CALIFICACIONES DEL PERSONAL CLAVE | Supervisor de obra | PEDRO EJEMPLO | 12345678') === null, 'el anexo llenado, no');

const textoConsorcio = plano('OCTAVA. EL PORCENTAJE DE PARTICIPACION DE CADA CONSORCIADO ES EL SIGUIENTE: PEDRO EJEMPLO RUIZ | 60% LUIS OTRO SALAS | 40%');
const lecturaDe = (pct: number, quien: string) => ({ participacion: pct, participaciones: [
  { integrante: 'PEDRO EJEMPLO RUIZ', porcentaje: 60, cita: 'PEDRO EJEMPLO RUIZ | 60%' },
  { integrante: 'LUIS OTRO SALAS', porcentaje: 40, cita: 'LUIS OTRO SALAS | 40%' },
], citaParticipacion: quien });
const suyo = participacionDelPostor([lecturaDe(40, 'LUIS OTRO SALAS | 40%')], ['PEDRO EJEMPLO RUIZ', 'MARIA NUEVA SOCIA'], textoConsorcio);
ok(suyo?.porcentaje === 60, `el porcentaje es el del integrante del postor actual, aunque la lectura tome el del otro: ${JSON.stringify(suyo)}`);
ok(participacionDelPostor([lecturaDe(60, '')], ['EMPRESA SIN RELACION S.A.C.'], textoConsorcio) === null, 'si ninguno es del postor, no decide el código');
const clausula = ['CUARTA: PROPORCIÓN DE PARTICIPACIONES DE CADA CONSORCIADO. - PEDRO EJEMPLO RUIZ, ASUME EL 60% (SESENTA POR CIEN) DE LA PARTICIPACIÓN. - LUIS OTRO SALAS, ASUME EL 40% (CUARENTA POR CIEN).'];
ok(participacionEnLasPaginas(clausula, ['PEDRO EJEMPLO RUIZ', 'MARIA NUEVA SOCIA'])?.porcentaje === 60, 'el código lee el 60 % del integrante en la cláusula del consorcio');
ok(participacionEnLasPaginas(['OCTAVA.- EL PORCENTAJE DE PARTICIPACION ES: - OTRO SALAS LUIS : 50% (CINCUENTA) · SUPERVISIÓN - NUEVA SOCIA MARIA : 50% (CINCUENTA)'], ['PEDRO EJEMPLO RUIZ', 'MARIA NUEVA SOCIA'])?.porcentaje === 50, 'con el nombre al revés («NUEVA SOCIA MARIA : 50%»)');
// El porcentaje de las utilidades no es el de las obligaciones (aviso del RESUMEN, 21/12/2026).
ok(
  participacionEnLasPaginas(
    ['SEXTA.- PARTICIPACIÓN EN LAS OBLIGACIONES: PEDRO EJEMPLO RUIZ 60% · OTRO SALAS LUIS 40%. SÉPTIMA.- DISTRIBUCIÓN DE UTILIDADES Y PÉRDIDAS: PEDRO EJEMPLO RUIZ 50% · OTRO SALAS LUIS 50%.'],
    ['PEDRO EJEMPLO RUIZ'],
  )?.porcentaje === 60,
  'con dos cuadros, toma el de las obligaciones y no el de las utilidades',
);
ok(participacionEnLasPaginas(['DISTRIBUCIÓN DE UTILIDADES: PEDRO EJEMPLO RUIZ 50% · OTRO SALAS LUIS 50%.'], ['PEDRO EJEMPLO RUIZ']) === null, 'solo con el de utilidades, no hay porcentaje de obligaciones');
ok(deUtilidades('las utilidades se reparten así') && !deUtilidades('las utilidades … participación en las obligaciones'), 'reconoce el tramo de utilidades')
ok(participacionEnLasPaginas(clausula, ['EMPRESA SIN RELACION S.A.C.']) === null, 'si el integrante no está, no decide');
ok(participacionDelPostor([{ participaciones: [{ integrante: 'PEDRO EJEMPLO RUIZ', porcentaje: 70, cita: 'PEDRO EJEMPLO RUIZ asume el 70%' }] }], ['PEDRO EJEMPLO RUIZ'], textoConsorcio) === null, 'una cita que no está en la oferta no cuenta');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);
