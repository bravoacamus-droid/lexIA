/**
 * Consultas y observaciones según las respuestas de César del 22/12/2026
 * (doc 30, preguntas 6 a 9): el Excel del SEACE, el término de la aclaración,
 * el informe del área usuaria, lo que solo define la entidad y los criterios
 * opuestos del Tribunal. Texto inventado: el repo es público.
 * Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/consultas-doc30.ts
 */
import { esXls, filasDeLaHoja } from '../../src/lib/documentos/hoja-xls';
import { absolucionDeLaCelda, leerPliegoDeHoja, signosDelSeace } from '../../src/lib/consultas/importar';
import { absolucionEnTextoSeace } from '../../src/lib/consultas/seace';
import { cifrasSinRespaldo, faltasDeAbsolucion, terminoDeAclaracion, veredictoDe, type Absolucion, type Formulacion } from '../../src/lib/consultas/tipos';
import { parteDelInforme, promptDeAbsolucion } from '../../src/lib/consultas/redactor';
import { bloqueDeCriterios, criteriosDe, criterioEnTexto } from '../../src/lib/normativa/criterios-resueltos';

let fallas = 0;
function ok(cond: boolean, msg: string) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) fallas++;
}

/** Un .xls de una hoja con solo textos, como los del SEACE: la tabla de cadenas va partida en bloques. */
function xls(filas: string[][], bloque = 8000): Buffer {
  const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
  const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
  const registro = (tipo: number, d: Buffer) => Buffer.concat([u16(tipo), u16(d.length), d]);
  const textos = filas.flat();
  // Cadenas de dos bytes por letra; al cambiar de bloque se repite la marca.
  const bloques: Buffer[] = [];
  let actual = Buffer.concat([u32(textos.length), u32(textos.length)]);
  for (const t of textos) {
    actual = Buffer.concat([actual, u16(t.length), Buffer.from([1])]);
    for (const letra of t) {
      if (actual.length + 2 > bloque) {
        bloques.push(actual);
        actual = Buffer.from([1]);
      }
      actual = Buffer.concat([actual, Buffer.from(letra, 'utf16le')]);
    }
    if (actual.length + 40 > bloque) {
      bloques.push(actual);
      actual = Buffer.alloc(0);
    }
  }
  bloques.push(actual);
  const bof = registro(0x809, Buffer.alloc(16));
  const eof = registro(0x0a, Buffer.alloc(0));
  let k = 0;
  const celdas = filas.flatMap((f, i) => f.map((_, j) => registro(0xfd, Buffer.concat([u16(i), u16(j), u16(0), u32(k++)]))));
  let libro = Buffer.concat([bof, ...bloques.map((b, i) => registro(i ? 0x3c : 0xfc, b)), eof, bof, ...celdas, eof]);
  libro = Buffer.concat([libro, Buffer.alloc(Math.max(0, 4096 - libro.length))]);
  const n = Math.ceil(libro.length / 512);
  const cabecera = Buffer.alloc(512, 0xff);
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(cabecera);
  cabecera.writeUInt16LE(9, 30);
  cabecera.writeUInt16LE(6, 32);
  cabecera.writeUInt32LE(1, 44);
  cabecera.writeUInt32LE(1, 48);
  cabecera.writeUInt32LE(4096, 56);
  cabecera.writeUInt32LE(0xfffffffe, 60);
  cabecera.writeUInt32LE(0xfffffffe, 68);
  cabecera.writeUInt32LE(0, 76);
  const fat = Buffer.alloc(512, 0xff);
  fat.writeUInt32LE(0xfffffffd, 0);
  fat.writeUInt32LE(0xfffffffe, 4);
  for (let i = 0; i < n; i++) fat.writeUInt32LE(i === n - 1 ? 0xfffffffe : i + 3, (i + 2) * 4);
  const dir = Buffer.alloc(512);
  const entrada = (i: number, nombre: string, inicio: number, tam: number) => {
    dir.write(nombre, i * 128, 'utf16le');
    dir.writeUInt16LE(nombre.length * 2 + 2, i * 128 + 64);
    dir.writeUInt32LE(inicio, i * 128 + 116);
    dir.writeUInt32LE(tam, i * 128 + 120);
  };
  entrada(0, 'Root Entry', 0xfffffffe, 0);
  entrada(1, 'Workbook', 2, libro.length);
  return Buffer.concat([cabecera, fat, dir, libro, Buffer.alloc(n * 512 - libro.length)]);
}

const TITULOS = ['Nro. Orden', 'RUC/Código', 'Nombre o Razón Social', 'Tipo Formulación', 'Sección', 'Numeral', 'Literal', 'Página', 'Consulta o comentario técnico.', 'Artículo y norma que se vulnera(en el caso de observaciones)', 'Fecha y Hora de Envío.', 'Fecha y Hora de 1er registro.', 'Estado del Registro.'];
const LARGO = 'Las bases exigen un plazo que no guarda relación con el servicio. '.repeat(30).trim();
const FILAS = [
  TITULOS,
  ['1', '20000000001', 'EMPRESA FICTICIA UNO S.A.C.', 'Observación', 'Específico', '3.2', '.', '31', `Referencia: numeral 3.2 ¿ página 31\n1. Sustento Fáctico: ${LARGO}\n3. Solicitud: suprimir la exigencia ¿adicional¿.`, 'Artículo 5 de la Ley', '01/12/2026 10:00', '01/12/2026 09:00', 'Enviado'],
  ['2', '20000000002', 'EMPRESA FICTICIA DOS E.I.R.L.', 'Consulta', 'General', '1.4', 'a)', '5', '¿Se confirma que el horario es de ocho horas?', ' ', '01/12/2026 11:00', '01/12/2026 10:30', 'Enviado'],
];

(async () => {
  console.log('— El Excel del SEACE (.xls) —');
  for (const [nombre, bloque] of [['en un bloque', 8000], ['con la tabla partida a mitad de un texto', 700]] as const) {
    const b = xls(FILAS, bloque);
    ok(esXls(b), `${nombre}: se reconoce como .xls`);
    const hoja = await filasDeLaHoja(b);
    ok(hoja.length === 3 && JSON.stringify(hoja) === JSON.stringify(FILAS), `${nombre}: salen las mismas celdas`);
  }
  {
    const p = leerPliegoDeHoja(await filasDeLaHoja(xls(FILAS)));
    ok(p.cara === 'absolucion' && p.filas.length === 2, 'crea dos filas para absolver');
    const [a, b] = p.filas;
    ok(a.numero === 1 && a.tipo === 'observacion' && a.participante === 'EMPRESA FICTICIA UNO S.A.C.', 'número, tipo y participante');
    ok(a.ubicacion.seccion === 'Específica' && a.ubicacion.numeral === '3.2' && a.ubicacion.literal === '' && a.ubicacion.pagina === '31', '«Específico» y el punto suelto del literal');
    ok(a.cuerpo.length === 3 && a.cuerpo[2].rotulo === '3. Solicitud', 'el escrito se parte en sus tramos');
    ok(a.normaVulnerada === 'Artículo 5 de la Ley' && b.normaVulnerada === '', 'la norma solo en la observación');
    ok(b.tipo === 'consulta' && b.cuerpo[0].parrafos[0].startsWith('¿Se confirma'), 'la pregunta conserva su «¿»');
    ok(leerPliegoDeHoja([['Hola']]).filas.length === 0, 'una hoja sin esos títulos no crea nada');
  }
  ok(signosDelSeace('numeral 3.2 ¿ página 31') === 'numeral 3.2 – página 31', '«¿» entre espacios era un guion');
  ok(signosDelSeace('el término ¿similar¿ no se define') === 'el término «similar» no se define', '«¿» alrededor de una palabra eran comillas');
  ok(signosDelSeace('¿Es válido? ¿Se acepta?') === '¿Es válido? ¿Se acepta?', 'las preguntas no se tocan');

  console.log('— Se aclara, se precisa, se confirma —');
  ok(terminoDeAclaracion('se precisa y se confirma') === 'SE PRECISA Y SE CONFIRMA', 'se combinan');
  ok(terminoDeAclaracion('SE ACOGE') === '' && terminoDeAclaracion('se aclara <b>') === '', 'nada que no sea un término');
  const aclara: Absolucion = { id: '', numero: 1, decision: 'aclara', termino: 'SE CONFIRMA', fundamentos: [{ rotulo: 'Sustento técnico', parrafos: ['El horario es de ocho horas.'] }], conclusion: 'En consecuencia, se confirma el horario.', precisionEnBases: '', avisos: [] };
  ok(veredictoDe(aclara) === 'SE CONFIRMA' && absolucionEnTextoSeace(aclara).startsWith('SE CONFIRMA'), 'el análisis para el SEACE empieza por el término');
  ok(veredictoDe({ decision: 'no_acoge', termino: 'SE CONFIRMA' }) === 'NO SE ACOGE', 'el término solo vale si se aclara');
  const leida = absolucionDeLaCelda([{ texto: 'Se precisa y se confirma la consulta formulada, bajo los siguientes fundamentos:', vineta: false, nivel: 0 }, { texto: 'En consecuencia, se confirma.', vineta: false, nivel: 0 }]);
  ok(leida?.decision === 'aclara' && leida.termino === 'SE PRECISA Y SE CONFIRMA', 'se lee de un Word ya absuelto');

  console.log('— Con y sin informe del área usuaria —');
  const f: Formulacion = { id: 'x', numero: 4, tipo: 'observacion', participante: '', tema: 'Supervisor del servicio', ubicacion: { seccion: 'Específica', numeral: '3.2', literal: 'B', pagina: '31' }, cuerpo: [{ rotulo: null, parrafos: ['Se exigen treinta y seis (36) meses de experiencia al supervisor.'] }], normaVulnerada: '', avisos: [] };
  const sin = promptDeAbsolucion({ formulacion: f }, 'x');
  ok(/área técnica\s+estratégica/.test(sin) && sin.includes('No hay informe del área usuaria'), 'sin informe actúa como área técnica estratégica');
  ok(sin.includes('iv) no contraviene normas técnicas obligatorias') && sin.includes('porDefinir'), 'las cuatro condiciones de la norma voluntaria y las preguntas');
  const con = promptDeAbsolucion({ formulacion: f, informe: 'El área usuaria ratifica 36 meses.', precisiones: [{ pregunta: '¿Dónde?', respuesta: 'En la sede central' }, { pregunta: '¿Color?', respuesta: '' }] }, 'x');
  ok(con.includes('Contraste con el informe del área usuaria') && con.includes('El área usuaria ratifica 36 meses.'), 'con informe, se contrasta');
  ok(con.includes('¿Dónde? → En la sede central') && !con.includes('¿Color?'), 'entra lo que ya precisó la entidad');
  const largo = [...Array(400).fill('Texto administrativo sin relación con la materia tratada.'), 'Respuesta a la observación N° 4: el supervisor del servicio requiere experiencia.', 'Se mantiene el requisito.', ...Array(400).fill('Otro texto de relleno del documento.')].join('\n');
  const parte = parteDelInforme(largo, f);
  ok(parte.length <= 14_000 && parte.includes('observación N° 4') && parte.includes('Se mantiene el requisito.'), 'de un informe largo se toma la parte de esta solicitud');

  console.log('— Nada sin respaldo —');
  const conCifra = { conclusion: 'En consecuencia, se reduce a veinticuatro (24) meses.', precisionEnBases: 'Experiencia de 24 meses.' };
  ok(cifrasSinRespaldo(conCifra, 'Se exigen treinta y seis (36) meses.').length === 1, 'una cifra que nadie dio se avisa, una sola vez');
  ok(cifrasSinRespaldo(conCifra, 'El área usuaria acepta 24 meses.').length === 0, 'la que está en el informe no');
  ok(faltasDeAbsolucion({ ...aclara, precisiones: [{ pregunta: '¿Lugar?', respuesta: '' }] }).some((x) => x.includes('¿Lugar?')), 'sin la respuesta de la entidad la fila queda por revisar');
  ok(faltasDeAbsolucion({ ...aclara, precisiones: [{ pregunta: '¿Lugar?', respuesta: 'Sede' }] }).length === 0, 'respondida, queda lista');

  console.log('— Criterios opuestos del Tribunal —');
  const licencia = criteriosDe('Presenta la Licencia Municipal de Funcionamiento del local', ['licencia_infraestructura'])[0];
  ok(licencia?.posiciones.length === 2 && criterioEnTexto(licencia).includes('Posición 2'), 'la licencia de funcionamiento muestra las dos posiciones');
  const iso = criteriosDe('certificado ISO 37001:2016')[0];
  ok(!!iso?.unificado && criterioEnTexto(iso).includes('005-2026') && !criterioEnTexto(iso).includes('Posición'), 'con acuerdo de Sala Plena solo vale el acuerdo');
  ok(bloqueDeCriterios('texto sin nada de eso').split('\n').length === 1, 'si no trata esos puntos, va solo la regla general');

  console.log(fallas ? `\n${fallas} fallas` : '\nTodo en verde');
  process.exit(fallas ? 1 : 0);
})();
