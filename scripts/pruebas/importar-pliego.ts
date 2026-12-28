/**
 * Cargar el Word de una formulación o de una absolución (César, doc 29,
 * 21/12/2026). Los .docx se generan aquí con texto inventado y la forma de
 * sus modelos: el repo es público y sus documentos no se copian.
 * Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/importar-pliego.ts
 */
import { AlignmentType, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { leerPliegoDeWord } from '../../src/lib/consultas/importar';
import { pliegoADocx } from '../../src/lib/consultas/documento';
import type { Pliego } from '../../src/lib/consultas/tipos';

let fallas = 0;
function ok(cond: boolean, msg: string) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) fallas++;
}

const p = (texto: string, negrita?: string) =>
  new Paragraph({ children: [...(negrita ? [new TextRun({ text: negrita, bold: true })] : []), new TextRun(texto)] });
const v = (titulo: string, texto: string) => new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: titulo, bold: true }), new TextRun(texto)] });
const celda = (hijos: Paragraph[] | string) => new TableCell({ children: typeof hijos === 'string' ? [new Paragraph(hijos)] : hijos });
const fila = (celdas: Array<Paragraph[] | string>) => new TableRow({ children: celdas.map(celda) });

async function word(titulo: string, cabecera: string[], filas: Array<Array<Paragraph[] | string>>) {
  const doc = new Document({
    sections: [
      {
        children: [
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [fila([titulo])] }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'CONCURSO PÚBLICO DE EJEMPLO N° 001-2026-EJ/CS-1', bold: true })] }),
          new Paragraph('CONTRATACIÓN DEL SERVICIO DE MANTENIMIENTO DE UNA VÍA DE EJEMPLO'),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [fila(cabecera), ...filas.map(fila)] }),
        ],
      },
    ],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

(async () => {
  console.log('— Formulación con siete columnas, como los modelos —');
  {
    const buffer = await word('OBSERVACIONES Y/O CONSULTAS', ['N°', 'Tipo Formulación', 'Sección', 'Numeral', 'Literal', 'Página', 'Consulta u Observación'], [
      [
        '1', 'Observación', 'Específica', '3.5.1', 'A.', '67',
        [
          p('Procedimiento: CP SER-EJ-1'),
          p(' Sección Específica - Capítulo III, Numeral 3.5.1.A (Folio 67).', 'Referencia:'),
          p(' Las bases limitan la experiencia a vías de un solo tipo.', '1. Sustento Fáctico:'),
          p('', '2. Sustento Jurídico:'),
          v('Principio de Libertad de Concurrencia (Art. 5 de la Ley N° 32069): ', 'las entidades promueven la participación.'),
          v('Definición de trabajo similar: ', 'el Reglamento la define.'),
          p(' Se solicita al comité integrar las bases ampliando la definición.', '3. Solicitud:'),
        ],
      ],
      [
        '2', 'Consulta', 'Específica', '19.', '', '65',
        [p(' Folio 65, numeral 19.', 'Referencia:'), p(' Se solicita al comité que aclare lo siguiente: ¿en qué momento se presenta la declaración?', 'Consulta:')],
      ],
      ['', '', '', '', '', '', ''],
    ]);
    const r = await leerPliegoDeWord(buffer);
    ok(r.cara === 'formulacion', 'es una formulación');
    ok(r.encabezado.procedimiento === 'CONCURSO PÚBLICO DE EJEMPLO' && r.encabezado.numeroProcedimiento === '001-2026-EJ/CS-1', 'la denominación y la nomenclatura del encabezado');
    ok(r.encabezado.objeto.startsWith('CONTRATACIÓN DEL SERVICIO'), 'el objeto');
    ok(r.filas.length === 2, 'dos filas: la vacía se salta');
    const [o, c] = r.filas;
    ok(o.numero === 1 && o.tipo === 'observacion' && o.ubicacion.numeral === '3.5.1' && o.ubicacion.literal === 'A.' && o.ubicacion.pagina === '67', 'tipo, numeral, literal y página');
    ok(o.cuerpo.map((t) => t.rotulo).join('|') === '|Referencia|1. Sustento Fáctico|2. Sustento Jurídico|3. Solicitud', 'los tramos de la observación, y lo de antes de la referencia aparte');
    const juridico = o.cuerpo.find((t) => t.rotulo === '2. Sustento Jurídico');
    ok(juridico?.vinetas?.length === 2 && /Libertad de Concurrencia/.test(juridico.vinetas[0].titulo ?? '') && juridico.vinetas[0].texto.startsWith('las entidades'), 'las viñetas con su título en negrita');
    ok(o.cuerpo.find((t) => t.rotulo === 'Referencia')?.parrafos[0] === 'Sección Específica - Capítulo III, Numeral 3.5.1.A (Folio 67).', 'el texto de la referencia sin el rótulo');
    ok(c.tipo === 'consulta' && c.cuerpo.map((t) => t.rotulo).join('|') === 'Referencia|Consulta' && c.ubicacion.literal === '', 'la consulta con sus dos tramos');
    ok(r.avisos.length === 0, 'sin avisos');
  }

  console.log('\n— Absolución con la numeración del SEACE —');
  {
    const buffer = await word('ABSOLUCIÓN DE CONSULTAS Y/U OBSERVACIONES', ['N°', 'Tipo Formulación', 'Sección', 'Numeral', 'Literal', 'Página', 'Consulta u Observación', 'Precisión de aquello que se incorporará en las Bases a integrarse, de corresponder'], [
      [
        '21', '', '', '', '', '',
        [
          p(' la observación técnica formulada, bajo los siguientes fundamentos legales y técnicos:', 'NO SE ACOGE'),
          v('Facultad Discrecional y Rigor Técnico: ', 'la entidad define sus requisitos (art. 27.1 de la Ley).'),
          v('Razonabilidad y Proporcionalidad: ', 'el plazo responde a la magnitud del servicio.'),
          p('En consecuencia, se ratifica el requisito conforme a las bases originales.'),
        ],
        '',
      ],
      [
        '24', '', '', '', '', '',
        [p(' la consulta formulada, bajo los siguientes fundamentos:', 'SE ACOGE PARCIALMENTE'), v('Integración de las Bases: ', 'se precisa el momento de presentación.'), p('Por lo expuesto, se precisa el numeral 19.')],
        'Se precisa que la declaración se presenta para el perfeccionamiento del contrato.',
      ],
      ['25', '', '', '', '', '', [p('Texto sin veredicto.')], ''],
    ]);
    const r = await leerPliegoDeWord(buffer);
    ok(r.cara === 'absolucion', 'es una absolución');
    ok(r.filas.map((f) => f.numero).join() === '21,24,25', 'respeta la numeración del SEACE, con saltos');
    const [a, b, c] = r.filas;
    ok(a.absolucion?.decision === 'no_acoge' && a.tipo === 'observacion', 'NO SE ACOGE, y el tipo sale de «la observación»');
    ok(a.absolucion?.fundamentos.map((t) => t.rotulo).join('|') === 'Facultad Discrecional y Rigor Técnico|Razonabilidad y Proporcionalidad', 'los fundamentos con su rótulo');
    ok(a.absolucion?.conclusion.startsWith('En consecuencia, se ratifica') === true, 'el cierre');
    ok(b.absolucion?.decision === 'acoge_parcialmente' && b.tipo === 'consulta' && /perfeccionamiento/.test(b.absolucion.precisionEnBases), 'SE ACOGE PARCIALMENTE, consulta y precisión');
    ok(!c.absolucion && r.avisos.some((x) => /Fila 25: no empieza por/.test(x)), 'sin veredicto no se adivina la decisión: se avisa');
  }

  console.log('\n— Lo que produce A-LexIA se vuelve a leer igual —');
  {
    const pliego: Pliego = {
      encabezado: {
        procedimiento: 'Licitación pública de ejemplo',
        numeroProcedimiento: '002-2026-EJ',
        objeto: 'Adquisición de equipos de ejemplo',
        participante: 'Empresa de ejemplo S.A.C.',
        entidad: 'Municipalidad Distrital de Ejemplo',
        referenciaBases: 'Bases administrativas · bases-de-ejemplo.pdf',
      },
      formulaciones: [
        {
          id: 'x', numero: 3, tipo: 'observacion', participante: '', tema: '',
          ubicacion: { seccion: 'General', numeral: '4.4.1', literal: 'B.1', pagina: '42' },
          cuerpo: [
            { rotulo: 'Referencia', parrafos: ['Numeral 4.4.1.'] },
            { rotulo: 'Qué dicen las bases', parrafos: ['Se exige **sesenta (60) meses**.', 'No se dice por qué.'] },
            { rotulo: 'Qué dice la norma', parrafos: ['Se vulnera:'], vinetas: [{ titulo: 'Artículo 5 de la Ley', texto: 'libertad de concurrencia.' }] },
            { rotulo: 'Por qué no se cumple', parrafos: ['Es excesivo y no corresponde.'] },
            { rotulo: 'Qué puede pasar si queda así', parrafos: ['Menos postores.'] },
            { rotulo: 'Solicitud', parrafos: ['Reducir a 36 meses.'] },
          ],
          normaVulnerada: 'Artículo 5 de la Ley N° 32069.',
          avisos: [],
        },
      ],
      absoluciones: [],
    };
    const r = await leerPliegoDeWord(await pliegoADocx(pliego, 'formulacion'));
    const f = r.filas[0];
    ok(r.cara === 'formulacion' && r.encabezado.numeroProcedimiento === '002-2026-EJ', 'el encabezado vuelve');
    ok(r.encabezado.objeto === 'Adquisición de equipos de ejemplo', 'el objeto vuelve sin las líneas rotuladas');
    ok(
      r.encabezado.entidad === 'Municipalidad Distrital de Ejemplo' &&
        r.encabezado.referenciaBases === 'Bases administrativas · bases-de-ejemplo.pdf' &&
        r.encabezado.participante === 'Empresa de ejemplo S.A.C.',
      'la entidad, las bases de referencia y el participante vuelven (doc 29)',
    );
    ok(f?.numero === 3 && f.ubicacion.seccion === 'General' && f.ubicacion.pagina === '42' && f.normaVulnerada === 'Artículo 5 de la Ley N° 32069.', 'la fila y la norma vuelven');
    ok(JSON.stringify(f?.cuerpo) === JSON.stringify(pliego.formulaciones[0].cuerpo), 'los seis apartados vuelven iguales, con sus párrafos y negritas');
    ok(f?.cuerpo.find((t) => t.rotulo === 'Qué dice la norma')?.vinetas?.[0].titulo === 'Artículo 5 de la Ley', 'la viñeta vuelve con su título');

    const conAbsolucion: Pliego = {
      ...pliego,
      absoluciones: [{ id: 'y', numero: 3, decision: 'acoge', fundamentos: [{ rotulo: 'Integración de las Bases', parrafos: ['Se reduce a 36 meses.'] }], conclusion: 'En consecuencia, se reformula el literal B.1.', precisionEnBases: 'Literal B.1: 36 meses.', avisos: [] }],
    };
    const r2 = await leerPliegoDeWord(await pliegoADocx(conAbsolucion, 'absolucion'));
    const a = r2.filas[0]?.absolucion;
    ok(r2.cara === 'absolucion' && a?.decision === 'acoge' && a.precisionEnBases === 'Literal B.1: 36 meses.', 'la absolución vuelve con su decisión y su precisión');
    ok(a?.fundamentos[0]?.rotulo === 'Integración de las Bases' && a.conclusion.startsWith('En consecuencia'), 'y con sus fundamentos y su cierre');
  }

  console.log('\n— Un Word sin la tabla —');
  {
    const doc = new Document({ sections: [{ children: [new Paragraph('Un oficio cualquiera.')] }] });
    const r = await leerPliegoDeWord(Buffer.from(await Packer.toBuffer(doc)));
    ok(r.filas.length === 0 && /No se encontró la tabla/.test(r.avisos.join()), 'lo dice en vez de crear filas vacías');
  }

  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
  process.exit(fallas ? 1 : 0);
})();
