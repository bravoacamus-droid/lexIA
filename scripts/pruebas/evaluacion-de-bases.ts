#!/usr/bin/env tsx
/**
 * La evaluación de bases: lo que no depende del modelo.
 *
 * `npx tsx scripts/pruebas/evaluacion-de-bases.ts`
 *
 * Con las cuatro bases integradas que entregó César (bienes, servicios,
 * consultoría de obra y obras):
 *
 *   · se identifica la bases estándar de cada una;
 *   · la Sección General coteja sin un solo aviso falso —son bases
 *     publicadas, y la Sección General no se puede tocar—;
 *   · y es sensible: si se cambia una frase y se borra otra de la
 *     Sección General, las dos salen.
 *   · Los capítulos de la sección específica se encuentran donde están.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extractText, getDocumentProxy } from 'unpdf';
import mammoth from 'mammoth';
import estandares from '../../src/lib/evaluacion/bases/estandar.generado.json';
import { cotejarBases, identificarEstandar, prepararBases, type BasesEstandar } from '../../src/lib/evaluacion/bases/cotejo';
import { sinCabeceras } from '../../src/lib/evaluacion/bases/paginas';
import { partirEnCapitulos } from '../../src/lib/evaluacion/bases/capitulos';
import { TOPE_BASES, TOPE_ESTANDAR } from '../../src/lib/evaluacion/bases/revision';
import { leerBases } from '../../src/lib/evaluacion/bases/leer';
import { hallazgosDeLaSeccionGeneral, sinLeerEnElCapitulo } from '../../src/lib/evaluacion/bases/evaluar';
import { piezasDelInforme } from '../../src/lib/evaluacion/bases/informe';

const CARPETA = '2. DOCUMENTOS PARA PROCEDIMIENTOS DE SELECCIÓN/2. BASES LLENADAS';
const ESPERADO: Record<string, string> = {
  'MODELO DE BIENES': 'be-1',
  'MODELO DE CONSULTORÍA': 'be-13',
  'MODELO DE EJECUCIÓN DE OBRAS': 'be-6',
  'MODELO DE SERVICIOS': 'be-9',
};

let fallos = 0;
function comprobar(que: string, ok: boolean, detalle?: string) {
  console.log(`   ${ok ? '✅' : '❌'} ${que}${!ok && detalle ? ` — ${detalle}` : ''}`);
  if (!ok) fallos++;
}

async function leer(ruta: string): Promise<string> {
  if (ruta.endsWith('.docx')) return (await mammoth.extractRawText({ path: ruta })).value;
  const pdf = await getDocumentProxy(new Uint8Array(readFileSync(ruta)));
  return sinCabeceras((await extractText(pdf, { mergePages: false })).text as string[]);
}

void (async () => {
  let textoServicios = '';
  for (const [carpeta, id] of Object.entries(ESPERADO)) {
    if (!existsSync(`${CARPETA}/${carpeta}`)) {
      console.log(`\n⚠️ ${carpeta}: no está la carpeta, no se probó`);
      continue;
    }
    const archivo = readdirSync(`${CARPETA}/${carpeta}`)[0];
    const texto = await leer(`${CARPETA}/${carpeta}/${archivo}`);
    if (id === 'be-9') textoServicios = texto;
    const b = prepararBases(texto);
    const elegida = identificarEstandar(b, estandares as BasesEstandar[])[0].estandar;
    console.log(`\n${carpeta}`);
    comprobar(`se identifica como ${id} (${elegida.titulo})`, elegida.id === id, elegida.id);
    const cotejo = cotejarBases(b, elegida);
    const general = hallazgosDeLaSeccionGeneral(cotejo);
    comprobar('la Sección General coteja sin avisos falsos', general.length === 0, general.map((h) => h.titulo).join(' | '));
    const caps = JSON.parse(readFileSync(`src/lib/evaluacion/bases/capitulos/${elegida.id}.json`, 'utf8'));
    const partes = partirEnCapitulos(b, cotejo, caps);
    const numeros = partes.map((p) => p.rotulo.replace('CAPÍTULO ', '')).join(',');
    comprobar(
      `sus capítulos se encuentran (${numeros})`,
      partes.length >= 4 && partes.every((p) => /^CAP[IÍ]TULO/.test(p.bases)),
      numeros,
    );
  }

  console.log('\nSensibilidad de la Sección General');
  {
    // Una frase cambiada y otra borrada, en textos de la Sección General
    // de las bases del CPA 008-2026.
    const cambiada = 'Dicha fecha no puede ser fijada en menos de tres días hábiles';
    const borrada = 'Las empresas que emitan garantías financieras deben encontrarse bajo la supervisión directa';
    comprobar('las dos frases están en las bases', textoServicios.replace(/\s+/g, ' ').includes(cambiada) && textoServicios.replace(/\s+/g, ' ').includes(borrada));
    const alterado = textoServicios
      .replace(/\s+/g, ' ')
      .replace(cambiada, 'Dicha fecha puede ser fijada en un día hábil')
      .replace(new RegExp(`${borrada}[^.]*\\.`), '');
    const b = prepararBases(alterado);
    const e = (estandares as BasesEstandar[]).find((x) => x.id === 'be-9')!;
    const h = hallazgosDeLaSeccionGeneral(cotejarBases(b, e));
    comprobar('salen las dos diferencias', h.length >= 2, h.map((x) => x.titulo).join(' | '));
    comprobar('la frase cambiada, como modificación indebida', h.some((x) => x.tipo === 'modificacion_indebida' && /tres días hábiles/.test(x.enElEstandar ?? '')), h.map((x) => `${x.tipo}: ${(x.enElEstandar ?? '').slice(0, 60)}`).join(' | '));
    comprobar('y la otra también', h.some((x) => /garantías financieras/.test(x.enElEstandar ?? '')), h.map((x) => `${x.tipo}: ${(x.enElEstandar ?? '').slice(0, 60)}`).join(' | '));
  }

  console.log('\nEstándar, variante y anexos (LP abreviada de obras 01-2026, 01/12/2026)');
  {
    const E = (id: string, titulo: string, frases: string[]) => ({ id, titulo, archivo: '', fijos: frases.map((t) => ({ t, s: 'general' })) }) as unknown as BasesEstandar;
    const frases = (n: number, palabra: string) => Array.from({ length: n }, (_, i) => ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'].map((w) => `${palabra}${w}${'abcdefghijklmnopqrstuvwxyz'[i]}`).join(' '));
    const plena = E('a', 'Licitación Pública de Obras', frases(10, 'plena'));
    const abreviada = E('b', 'Licitación Pública Abreviada de Obras', frases(20, 'abreviada'));
    const otra = E('c', 'Subasta Inversa Electrónica', frases(10, 'subasta'));
    const cuerpo = (nPlena: number, nAbreviada: number) => [...frases(10, 'plena').slice(0, nPlena), ...frases(20, 'abreviada').slice(0, nAbreviada)].join('. ');
    const elegir = (portada: string, a: number, b: number) => identificarEstandar(prepararBases(`${portada}. ${cuerpo(a, b)}`), [plena, abreviada, otra])[0].estandar.id;
    comprobar('casi iguales: decide la portada', elegir('BASES ESTÁNDAR LICITACIÓN PÚBLICA ABREVIADA DE OBRAS', 9, 17) === 'b');
    comprobar('y también en el otro sentido', elegir('BASES ESTÁNDAR LICITACIÓN PÚBLICA DE OBRAS', 8, 17) === 'a');
    comprobar('si no son casi iguales, decide el texto', elegir('BASES ESTÁNDAR LICITACIÓN PÚBLICA ABREVIADA DE OBRAS', 10, 8) === 'a');
    comprobar('sin nombre en la portada, decide el texto', elegir('BASES', 9, 17) === 'a');

    const cap = (rotulo: string, titulo: string) => ({ rotulo, titulo, texto: titulo });
    const caps = [
      cap('CAPÍTULO III', 'REQUERIMIENTO DE OBRAS BAJO EL SISTEMA DE ENTREGA DE DISEÑO Y CONSTRUCCIÓN'),
      cap('CAPÍTULO III', 'REQUERIMIENTO CON SISTEMA DE ENTREGA DE SOLO CONSTRUCCIÓN'),
      cap('CAPÍTULO VI', 'PROFORMA DEL CONTRATO'),
    ];
    const cotejo = (a: [number, number], b: [number, number]) =>
      [a, b].flatMap(([estan, total], k) => Array.from({ length: total }, (_, i) => ({ fijo: { k, s: 'especifica', t: '' }, estado: i < estan ? 'esta' : 'falta' }))) as never;
    const partir = (titulo: string, cot: never, fin = 'ANEXOS LICITACIÓN ANEXO Nº 1 DECLARACIÓN JURADA') =>
      partirEnCapitulos(
        prepararBases(`CAPÍTULO III ${titulo} ${'alcance de la obra y condiciones. '.repeat(20)} CAPÍTULO VI PROFORMA DEL CONTRATO ${'cláusula del contrato. '.repeat(30)} mediante el ANEXO N° 8 que garantiza el fiel cumplimiento. ${'otra cláusula. '.repeat(60)} FIN DEL CONTRATO. ${fin}`),
        cot,
        caps,
      );
    const igual = cotejo([66, 83], [66, 72]);
    const solo = partir('REQUERIMIENTO CON SISTEMA DE ENTREGA DE SOLO CONSTRUCCIÓN', igual);
    comprobar('la variante es la del título', /SOLO/.test(solo[0]?.titulo ?? ''), solo[0]?.titulo);
    comprobar('y la otra, con el suyo', /DISEÑO/.test(partir('REQUERIMIENTO DE OBRAS BAJO EL SISTEMA DE ENTREGA DE DISEÑO Y CONSTRUCCIÓN', cotejo([10, 83], [70, 72]))[0]?.titulo ?? ''));
    comprobar('sin título, la que tiene mayor parte de sus textos', /SOLO/.test(partir('REQUERIMIENTO', igual)[0]?.titulo ?? ''));
    comprobar('«mediante el ANEXO N° 8» no corta la proforma', /FIN DEL CONTRATO/.test(solo[1]?.bases ?? '') && !/DECLARACIÓN JURADA/.test(solo[1]?.bases ?? ''), solo[1]?.bases.slice(-80));
    comprobar('sin carátula, corta en el Anexo N° 1', !/DECLARACIÓN JURADA/.test(partir('REQUERIMIENTO', igual, 'ANEXO Nº 1 DECLARACIÓN JURADA')[1]?.bases ?? 'DECLARACIÓN JURADA'));
  }

  console.log('\nLa revisión lee los capítulos enteros');
  {
    const carpeta = 'src/lib/evaluacion/bases/capitulos';
    const largos = readdirSync(carpeta).flatMap((f) =>
      (JSON.parse(readFileSync(`${carpeta}/${f}`, 'utf8')) as Array<{ rotulo: string; texto: string }>)
        .filter((c) => c.texto.length > TOPE_ESTANDAR)
        .map((c) => `${f} ${c.rotulo}`),
    );
    comprobar('ningún capítulo del estándar se corta', largos.length === 0, largos.join(', '));
    comprobar('ni un Capítulo III de obras de 95 mil caracteres', TOPE_BASES > 95_293);
  }

  console.log('\nPáginas escaneadas del CPA 008-2026 (transcripción simulada)');
  {
    const carpeta = `${CARPETA}/MODELO DE SERVICIOS`;
    const archivo = readFileSync(`${carpeta}/${readdirSync(carpeta)[0]}`);
    // El almacenamiento se simula y no hay caché: no se escribe nada.
    const admin = { storage: { from: () => ({ download: async () => ({ data: new Blob([archivo]), error: null }) }) } } as never;
    const hoja = (n: number) => `=== Página ${n} ===\nContenido transcrito de la hoja ${n}. ${'Texto de la hoja escaneada. '.repeat(25)}`;
    const varias = (d: number, f: number, sin: number[] = []) =>
      Array.from({ length: f - d + 1 }, (_, i) => d + i)
        .filter((n) => !sin.includes(n))
        .map(hoja)
        .join('\n');
    const pedidas: number[] = [];
    const l = await leerBases(admin, 'x/bases.pdf', {
      leerTramo: async (_b, d, f) => {
        for (let n = d; n <= f; n++) pedidas.push(n);
        return { texto: varias(d, f), fallidas: 0 };
      },
    });
    const horizontales = [37, 38, 39, 40, 41, 42, 43, 44];
    comprobar('lee las hojas horizontales 37 a 44', horizontales.every((n) => l.transcritas?.includes(n) && l.textoPaginas![n - 1].includes(`hoja ${n}.`)), l.transcritas?.join(','));
    comprobar('y las demás escaneadas (28 a 36, 45 y 46)', [28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46].every((n) => l.transcritas?.includes(n)));
    comprobar('el texto sigue siendo la unión de las páginas', l.texto === l.textoPaginas!.join('\n'));

    const veces = new Map<string, number>();
    const parcial = await leerBases(admin, 'x/bases.pdf', {
      leerTramo: async (_b, d, f) => {
        veces.set(`${d}-${f}`, (veces.get(`${d}-${f}`) ?? 0) + 1);
        return d <= 40 && 40 <= f ? { texto: varias(d, f, [40]), fallidas: 1 } : { texto: varias(d, f), fallidas: 0 };
      },
    });
    comprobar('si se bloquea la 40, las demás se conservan', [37, 38, 39, 41, 42, 43, 44].every((n) => parcial.transcritas?.includes(n)));
    comprobar('y avisa que no leyó la 40', parcial.ilegibles?.join() === '40', parcial.ilegibles?.join());
    comprobar('solo vuelve a intentar la 40', veces.get('40-40') === 1 && [...veces].every(([k, n]) => k === '40-40' || n === 1), JSON.stringify([...veces]));

    const t0 = Date.now();
    const lenta = await leerBases(admin, 'x/bases.pdf', { limiteMs: 300, leerTramo: () => new Promise(() => {}) });
    comprobar('si no hay tiempo, sigue y avisa qué no leyó', Date.now() - t0 < 20_000 && horizontales.every((n) => lenta.ilegibles?.includes(n)), lenta.ilegibles?.join());

    const corta = await leerBases(admin, 'x/bases.pdf', {
      conImagen: async (_b, ps) => new Set(ps),
      leerTramo: async (_b, d, f) => ({ texto: Array.from({ length: f - d + 1 }, (_, i) => `=== Página ${d + i} ===\nSolo la cabecera de la hoja.`).join('\n'), fallidas: 0 }),
    });
    comprobar('una hoja corta ya leída no se repite', !corta.textoPaginas![2].includes('Solo la cabecera') && !corta.ilegibles?.includes(3));

    const paginas = { inicios: [0, 100, 200, 300, 400], folios: [] };
    const tramo = { desde: 200, bases: 'x'.repeat(150) };
    comprobar('sabe en qué capítulo caen las páginas sin leer', sinLeerEnElCapitulo(tramo, [4], paginas) === 'la página 4' && sinLeerEnElCapitulo(tramo, [1, 5], paginas) === undefined && sinLeerEnElCapitulo(tramo, [], paginas) === undefined, String(sinLeerEnElCapitulo(tramo, [4], paginas)));
  }

  console.log('\nInforme');
  {
    const piezas = piezasDelInforme({
      titulo: 'Prueba',
      documento: 'bases.pdf',
      para: 'entidad',
      resultado: {
        generadoEn: '2026-09-23T12:00:00Z',
        origen: 'pdf',
        estandar: { id: 'be-9', titulo: 'Concurso Público Abreviado de Servicios', parecido: 0.9 },
        alternativas: [],
        seccionGeneral: { textos: 118, modificados: 0, faltan: 0 },
        capitulosRevisados: ['CAPÍTULO III — REQUERIMIENTO'],
        resumen: 'Resumen.',
        hallazgos: [
          {
            id: 'x',
            tipo: 'restriccion_injustificada',
            severidad: 'alto',
            titulo: 'Radio de 7 km',
            seccion: 'Específica',
            capitulo: 'CAPÍTULO III — REQUERIMIENTO',
            numeral: '3.3',
            enLasBases: 'no mayor a 7 km',
            analisis: 'Restringe.',
            norma: 'numeral 44.6 del Reglamento',
            paraElProveedor: { tipo: 'observacion', solicitud: 'Eliminarlo.' },
            paraLaEntidad: 'Quitar el radio.',
            origen: 'revision',
            avisos: [],
          },
        ],
      },
    });
    const cuadro = piezas.find((p) => p.clase === 'cuadro') as { filas: Array<Array<{ texto: string }>> } | undefined;
    comprobar('la última columna es la de la Entidad', cuadro?.filas[0][4].texto === 'Qué corregir antes de publicar');
    comprobar('y dice qué corregir', cuadro?.filas[1][4].texto === 'Quitar el radio.');
  }

  console.log(fallos ? `\n❌ ${fallos} problema(s).` : '\n✅ La evaluación de bases coteja bien y sin avisos falsos.');
  process.exit(fallos ? 1 : 0);
})();
