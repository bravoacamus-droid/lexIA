/**
 * Los fallos que salieron al evaluar con IA ofertas ficticias sobre
 * las Bases del CPA 008-2026-EF/43 (12/12/2026). Sin red, sin IA y sin base.
 *
 * Uso: npx tsx scripts/pruebas/contradicciones-de-ofertas.ts
 */
import type { Resultado } from '../../src/lib/evaluacion/etapas';
import { firmaObservadaEnAdmision, hayPromesaDeConsorcio, sinFirmaDeLaPromesa, textoSinFirmaDeLaPromesa } from '../../src/lib/evaluacion/identificacion';
import { contrasteDiscrepa } from '../../src/lib/evaluacion/jurisprudencia';
import { textoConPaginas } from '../../src/lib/ai/pdf';
import { conAvisoDeCuenta, montosExigidos, nombraUnConsorcio, paginasDeLaContratacion } from '../../src/lib/evaluacion/experiencia';
import { claseDeVerificacion, seAcreditaAlSuscribir, sinOmisionesFalsas } from '../../src/lib/evaluacion/verificacion';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

console.log('── La promesa de consorcio de este procedimiento ──');
const FUTURA = 'Los suscritos declaramos que hemos convenido en forma irrevocable presentar una oferta conjunta, y formalizar el contrato de consorcio en caso de obtener la buena pro';
ok(hayPromesaDeConsorcio(`ANEXO N° 4\nPROMESA DE CONSORCIO\n${FUTURA}`), 'el Anexo N° 4 sin el «Señores EVALUADORES» sigue siendo la promesa');
ok(hayPromesaDeConsorcio(`ANEXO Nº 04 \n\n PROMESA DE CONSORCIO\nSeñores\nEVALUADORES\n${FUTURA}`), 'con el formato completo, también');
ok(!hayPromesaDeConsorcio('CONTRATO DE CONSORCIO EDDU. De acuerdo con la promesa de consorcio presentada, se procede a la suscripción y formalización del presente contrato de consorcio'), 'un contrato de consorcio anterior no hace consorcio al postor (César, documento 15)');
ok(!hayPromesaDeConsorcio(`Contrato de consorcio de la obra anterior. Según la PROMESA DE CONSORCIO que se adjuntó, habiendo obtenido la buena pro`), 'ni una mención suelta a la promesa de otra contratación');

console.log('\n── El contraste no invierte lo verificado ──');
ok(contrasteDiscrepa({ verificada: true, resultado: 'revision_humana' }, 'no_cumple'), 'lo que quedó para el comité no pasa a «no cumple»');
ok(contrasteDiscrepa({ verificada: true, resultado: 'cumple' }, 'no_cumple') && contrasteDiscrepa({ verificada: true, resultado: 'no_cumple' }, 'cumple'), 'ni se invierte un resultado verificado');
ok(!contrasteDiscrepa({ verificada: true, resultado: 'no_cumple' }, 'revision_humana'), 'un «no cumple» verificado sí puede pasar al comité');
ok(!contrasteDiscrepa({ verificada: false, resultado: 'revision_humana' }, 'no_cumple'), 'en lo no verificado, el contraste decide como siempre');

console.log('\n── Dar por omitido lo que la oferta dice ──');
const OFERTA = '8. Un (01) Compresímetro para motores diésel\n9. Un (01) Compresora de 120 PSI, capacidad de\n80 galones';
const item = (observaciones: string[], cita = '9. Un (01) Compresora de 120 PSI, capacidad de 80 galones') => ({ resultado: 'revision_humana' as Resultado, observaciones, documentos: [{ documento: 'Factura', cita }] });
const falsa = 'La factura omite mencionar de forma expresa la presión de 120 PSI exigida por las bases, indicando únicamente la capacidad de 80 galones (folio 016).';
const a = item([falsa]);
ok(sinOmisionesFalsas(a, OFERTA) && a.resultado === 'cumple' && !a.observaciones.length, 'si la cita trae los 120 PSI, la observación se quita y el ítem cumple');
const b = item([falsa, 'El compromiso está sujeto a disponibilidad de stock.']);
ok(sinOmisionesFalsas(b, OFERTA) && b.resultado === 'revision_humana' && b.observaciones.length === 1, 'las demás observaciones se conservan');
ok(!sinOmisionesFalsas(item(['La factura no indica la presión de 150 PSI.']), OFERTA), 'una cifra que la oferta no trae sigue observada');
ok(!sinOmisionesFalsas(item([falsa], '9. Compresora de 120 PSI inventada'), OFERTA), 'una cita que no está en la oferta no salva el ítem');
ok(!sinOmisionesFalsas(item(['La potencia de 120 PSI es menor que la exigida.']), OFERTA), 'una observación que no es de omisión no se toca');
ok(!sinOmisionesFalsas(item(['El compromiso no precisa el domicilio del otorgante.']), OFERTA), 'ni una omisión sin cifras');

console.log('\n── La firma de la promesa se observa en la admisión, no otra vez en la calificación ──');
const promesa = (resultado: string, hallazgo: string) => ({ etapa: 'admision', fichas: [{ requisito: 'Promesa de consorcio con firmas digitales o legalizadas', resultado, hallazgo }] });
ok(firmaObservadaEnAdmision(promesa('subsanable', 'La firma de Servicios Prueba Dos E.I.R.L. es simple, sin legalización notarial.')), 'se reconoce cuando la admisión la observó');
ok(!firmaObservadaEnAdmision(promesa('cumple', 'Las firmas están legalizadas.')), 'si la admisión la dio por buena, la calificación todavía puede avisar');
ok(!firmaObservadaEnAdmision({ etapa: 'admision', fichas: [{ requisito: 'Pacto de integridad', resultado: 'subsanable', hallazgo: 'Falta la firma.' }] }) && !firmaObservadaEnAdmision(undefined), 'otro anexo sin firmar no cuenta como la promesa');
const FIRMA = 'El segundo integrante del consorcio (Servicios Prueba Dos E.I.R.L.) no firma la promesa de consorcio con firma digital ni legalización notarial (folio 007).';
const deItem = (resultado: string, observaciones: string[]) => ({ resultado, observaciones });
const solo = deItem('revision_humana', [FIRMA]);
ok(sinFirmaDeLaPromesa(solo) && solo.resultado === 'cumple', 'si era lo único observado, el requisito cumple');
const local = deItem('revision_humana', ['La ubicación no precisa el distrito.', FIRMA]);
ok(sinFirmaDeLaPromesa(local) && local.resultado === 'revision_humana' && local.observaciones.length === 1, 'la ubicación sin distrito sigue para el comité');
const mala = deItem('no_cumple', [FIRMA]);
ok(!sinFirmaDeLaPromesa(mala) && mala.resultado === 'no_cumple', 'un «no cumple» no se toca');
ok(!sinFirmaDeLaPromesa(deItem('revision_humana', ['El compromiso de alquiler está firmado por quien no figura en la promesa de consorcio.'])), 'una observación que también trata del alquiler se conserva');
ok(!sinFirmaDeLaPromesa(deItem('revision_humana', ['La promesa de consorcio de aquel contrato no está firmada.'])), 'ni la promesa de un consorcio anterior');
ok(textoSinFirmaDeLaPromesa('Los catorce (14) equipos están acreditados a favor de Mecánica Prueba Dos S.A.C. con la factura (folio 016). Sin embargo, la Promesa de Consorcio (Anexo N° 4, folio 007) cuenta únicamente con una firma simple. Por consiguiente, queda sujeto a revisión del comité para determinar la validez de la promesa de consorcio presentada.') === 'Los catorce (14) equipos están acreditados a favor de Mecánica Prueba Dos S.A.C. con la factura (folio 016).', 'y la conclusión del requisito ya no la repite');

ok(textoSinFirmaDeLaPromesa('Servicios Prueba Dos E.I.R.L. presentó su vigencia de poder (folio 005); sin embargo, en la Promesa de Consorcio (Anexo N° 4, folio 007), la firma consta como simple, aspecto que ya fue materia de subsanación conforme a las indicaciones de la instrucción. Para el cargo se propone a Rosa Ficticia Mecánica.') === 'Servicios Prueba Dos E.I.R.L. presentó su vigencia de poder (folio 005). Para el cargo se propone a Rosa Ficticia Mecánica.', 'tampoco si va en la misma oración, ni deja notas internas en el acta');

console.log('\n── Cada requisito va a su control ──');
ok(claseDeVerificacion('Acreditar un monto facturado acumulado equivalente a S/ 7,014,178.41 en la ejecución de obras en la especialidad y subespecialidad de infraestructura vial', 'Capítulo III, numeral 3.5.1, literal A') === 'experiencia', 'el monto facturado de una obra es experiencia del postor, aunque nombre la infraestructura');
ok(claseDeVerificacion('Residente de Obra: experiencia mínima de 24 meses como Residente, Supervisor o Inspector en obras de infraestructura', 'Capítulo III, literal B.2') === 'personal', 'el residente es personal clave');
ok(claseDeVerificacion('Infraestructura estratégica: taller de 500 m2', 'Numeral 3.5.2 B.4') === 'infraestructura' && claseDeVerificacion('Contar con 02 locales de coordinación y operación', 'Literal B.3') === 'infraestructura', 'los locales siguen en infraestructura');
ok(claseDeVerificacion('Equipamiento estratégico', 'B.2. Volquetes y motoniveladora, con la experiencia del personal operador') === 'equipamiento', 'y las máquinas, en equipamiento');
ok(claseDeVerificacion('Formación académica del personal clave', 'Título profesional; la experiencia se acredita aparte') === null, 'la formación académica no tiene control ítem por ítem');

ok(montosExigidos('un monto facturado acumulado equivalente a\n7,014,178.41 (Siete millones…), en la ejecución de obras').general === 7014178.41, 'el monto exigido se lee aunque las Bases no pongan «S/»');
ok(montosExigidos('equivalente a S/ 50,000.00 (Cincuenta mil)').general === 50000 && montosExigidos('equivalente a 1 vez la cuantía').general === null, 'con «S/» como siempre, y «1 vez la cuantía» no es un monto');
ok(seAcreditaAlSuscribir('Caso contrario, el requisito de Experiencia del\nPersonal Clave se acredita para la\nsuscripción del contrato.') && !seAcreditaAlSuscribir('se acredita con copia simple de certificados'), 'se reconoce cuándo el personal de una obra se acredita al suscribir el contrato');

console.log('\n── Un PDF digital también lleva sus páginas marcadas ──');
const marcado = textoConPaginas(['ANEXO N° 11\nContrato N° 010-2022', '   ', 'CONSTANCIA DE PRESTACIÓN']);
ok(marcado === '=== Página 1 ===\nANEXO N° 11\nContrato N° 010-2022\n\n=== Página 3 ===\nCONSTANCIA DE PRESTACIÓN', 'cada página con su número, y la vacía no corre la cuenta');
ok(conAvisoDeCuenta(conAvisoDeCuenta('Cumple.')) === 'Cumple. No se pudo revisar la experiencia contratación por contratación: el comité debe comprobar la suma con los documentos.', 'si la suma no se puede hacer, la ficha lo dice una vez');

console.log('\n── Las páginas de cada contratación ──');
const hojas = new Map<number, string>([
  [7, `=== Página 7 ===\nANEXO N° 4\nPROMESA DE CONSORCIO\n${FUTURA}\n2. OBLIGACIONES DE SERVICIOS PRUEBA DOS E.I.R.L.: 40 %`],
  [8, '=== Página 8 ===\nANEXO N° 11\nEXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD\n1. … 2. …\nRepresentante común de CONSORCIO PRUEBA DOS'],
  [9, '=== Página 9 ===\nCONTRATO N° 044-2023'],
  [10, '=== Página 10 ===\nCONSTANCIA DE PRESTACIÓN del Contrato N° 044-2023'],
  [11, '=== Página 11 ===\nCONTRATO N° 055-2024 entre la Municipalidad y SERVICIOS PRUEBA DOS E.I.R.L.'],
  [12, '=== Página 12 ===\nCONSTANCIA DE PRESTACIÓN del Contrato N° 055-2024'],
  [13, '=== Página 13 ===\nANEXO N° 17\nRepresentante común de CONSORCIO PRUEBA DOS'],
]);
const dos = paginasDeLaContratacion([8, 11, 12], new Set(), hojas);
ok(dos.nums.join() === '11,12' && dos.suyas.length === 4 && !dos.suyas.some((x) => /PROMESA|ANEXO N° 11/.test(x)), 'con dos contrataciones, la segunda no arrastra el anexo ni la promesa actual');
ok(!paginasDeLaContratacion([8], new Set(), hojas).suyas.some((x) => /PROMESA/.test(x)) && paginasDeLaContratacion([8], new Set(), hojas).suyas.length === 2, 'si solo se señala el anexo, la contratación no se pierde');
const conAnterior = new Map([...hojas, [20, '=== Página 20 ===\nCONTRATO N° 009-2021'], [21, `=== Página 21 ===\nANEXO N° 5\nPROMESA DE CONSORCIO\nSeñores COMITÉ DE SELECCIÓN\n${FUTURA}`]] as Array<[number, string]>);
ok(paginasDeLaContratacion([20, 21], new Set(), conAnterior).suyas.length === 2 && paginasDeLaContratacion([20], new Set(), conAnterior).suyas.length === 2 && nombraUnConsorcio([20, 21], conAnterior), 'la promesa de un consorcio anterior, junto a su contrato, se sigue leyendo');
ok(!paginasDeLaContratacion([], new Set(), hojas).suyas.length, 'sin páginas, no hay nada que leer');
ok(!nombraUnConsorcio(dos.nums, hojas), 'un contrato que el integrante ejecutó solo no es de un consorcio anterior');
ok(nombraUnConsorcio([20, 21], new Map([[20, '=== Página 20 ===\nCONTRATO entre el MTC y CONSORCIO CUCULIPAMPA'], [21, '=== Página 21 ===\nCONFORMIDAD']])), 'el que firmó un consorcio sí (César, pregunta 8)');

console.log(fallas ? `\n❌ ${fallas} fallaron` : '\n✅ Todo correcto');
process.exit(fallas ? 1 : 0);
