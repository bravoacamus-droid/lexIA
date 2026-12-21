/**
 * La entidad, la nomenclatura y la referencia de las bases, leídas por
 * código para el encabezado del pliego (César, doc 29, 21/12/2026). Bases
 * inventadas con la forma de las bases estándar: el repo es público.
 * Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/consultas-datos-de-las-bases.ts
 */
import {
  datosDeLasBases,
  entidadDeLasBases,
  nomenclaturaPartida,
  referenciaDeLasBases,
} from '../../src/lib/consultas/datos-de-las-bases';

let fallas = 0;
function ok(cond: boolean, msg: string, visto?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}${cond || visto === undefined ? '' : ` → ${JSON.stringify(visto)}`}`);
  if (!cond) fallas++;
}

const ESTANDAR = [
  'BASES ESTÁNDAR DE LICITACIÓN PÚBLICA PARA LA CONTRATACIÓN DE BIENES',
  'LICITACIÓN PÚBLICA N° 003-2026-MDE/CS-1',
  'PRIMERA CONVOCATORIA',
  'CAPÍTULO I GENERALIDADES',
  '1.1. ENTIDAD CONTRATANTE',
  'Nombre : MUNICIPALIDAD DISTRITAL DE EJEMPLO',
  'RUC Nº : 20000000001',
  '1.2. DOMICILIO LEGAL',
  'La Entidad contratante deberá notificar a través del SEACE.',
  'LICITACIÓN PÚBLICA N° 003-2026-MDE/CS-1',
].join('\n');

console.log('— La entidad —');
ok(entidadDeLasBases(ESTANDAR) === 'MUNICIPALIDAD DISTRITAL DE EJEMPLO', 'el rótulo «1.1. ENTIDAD CONTRATANTE» y su «Nombre :» de la línea siguiente', entidadDeLasBases(ESTANDAR));
ok(entidadDeLasBases('Entidad contratante: Gobierno Regional de Ejemplo.\nOtra línea') === 'Gobierno Regional de Ejemplo', 'en la misma línea, sin el punto final');
ok(entidadDeLasBases('ENTIDAD CONVOCANTE\nHOSPITAL REGIONAL DE EJEMPLO\nRUC : 1') === 'HOSPITAL REGIONAL DE EJEMPLO', 'el rótulo solo y el nombre en mayúsculas debajo');
ok(entidadDeLasBases('Denominación de la entidad : Programa de Ejemplo') === 'Programa de Ejemplo', '«Denominación de la entidad»');
ok(entidadDeLasBases('La Entidad contratante deberá notificar.\nEntidad convocante deberá publicar las bases.') === '', 'una frase que menciona a la entidad no es su nombre');
ok(entidadDeLasBases('Entidad contratante: deberá indicar su RUC') === '', 'tras los dos puntos, una frase tampoco');
ok(entidadDeLasBases('1.1. ENTIDAD CONTRATANTE\nRUC : 20000000001') === '', 'sin el nombre a la vista queda vacío: no se adivina');

console.log('\n— La nomenclatura —');
const larga = nomenclaturaPartida(ESTANDAR);
ok(larga?.numeroProcedimiento === '003-2026-MDE/CS-1' && /licitaci[oó]n p[uú]blica/i.test(larga.procedimiento), 'la larga se parte en tipo y número', larga);
const corta = nomenclaturaPartida('Bases\nCP SER-SM-6-2026-MDE/CS-1\nCP SER-SM-6-2026-MDE/CS-1');
ok(corta?.procedimiento === '' && corta.numeroProcedimiento === 'CP SER-SM-6-2026-MDE/CS-1', 'la de la Pladicop va entera en el número', corta);
ok(nomenclaturaPartida('Unas bases sin número de procedimiento.') === null, 'sin nomenclatura, nada');

console.log('\n— La referencia —');
ok(referenciaDeLasBases(ESTANDAR, 'usuario/1766300000000-bases-ejemplo.pdf') === 'Bases administrativas · bases-ejemplo.pdf', 'bases administrativas y el nombre del archivo sin la carpeta ni la marca de tiempo', referenciaDeLasBases(ESTANDAR, 'usuario/1766300000000-bases-ejemplo.pdf'));
ok(referenciaDeLasBases('BASES INTEGRADAS\nLicitación pública…') === 'Bases integradas', 'las integradas se dicen integradas');

console.log('\n— Todo junto —');
const d = datosDeLasBases(ESTANDAR, 'usuario/bases.pdf');
ok(d.entidad === 'MUNICIPALIDAD DISTRITAL DE EJEMPLO' && d.numeroProcedimiento === '003-2026-MDE/CS-1' && d.referencia === 'Bases administrativas · bases.pdf', 'los tres datos del encabezado', d);
const vacio = datosDeLasBases('');
ok(vacio.entidad === '' && vacio.procedimiento === '' && vacio.numeroProcedimiento === '', 'bases sin texto: campos vacíos para que la persona los llene');

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
