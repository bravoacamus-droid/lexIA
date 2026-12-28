/**
 * El Word de la formulación y de la absolución de consultas y observaciones.
 *
 * César, documento 32 (28/12/2026): el mismo diseño del pliego de
 * observaciones del requerimiento —A4 apaisado con 1,5 cm de margen, Arial
 * 10, dos azules, tablas nativas de ancho fijo con la cabecera que se
 * repite—, sin logotipo ni «Sustento Fáctico» y «Sustento Jurídico». Lo
 * pinta `documentos/pliego.ts`; aquí se decide qué va en cada celda.
 *
 * Es la plantilla de todo el módulo, sea de bienes, servicios u obras. La
 * absolución lleva el mismo diseño con su última columna.
 */
import type { BloqueDePliego, Pieza, PiezaPliego } from '@/lib/documentos/piezas';
import { FORMATO_DOCUMENTO, piezasADocx } from '@/lib/documentos/word';
import { conApartados } from './apartados';
import {
  COLUMNAS_ABSOLUCION,
  COLUMNAS_FORMULACION,
  ROTULOS_DEL_ENCABEZADO,
  veredictoDe,
  tramoTieneTexto,
  type Absolucion,
  type Formulacion,
  type Pliego,
  type Tramo,
} from '@/lib/consultas/tipos';

export type CaraDelPliego = 'formulacion' | 'absolucion';

/** Los de César, en centímetros: suman los 26,7 útiles de la hoja. */
const ANCHOS_CM = [0.8, 2.3, 1.8, 1.5, 1.3, 1.3, 13.2, 4.5];

const texto = (t: string, extra: Partial<Extract<BloqueDePliego, { clase: 'texto' }>> = {}): BloqueDePliego => ({ clase: 'texto', texto: t, ...extra });

/** Los apartados de una celda, con la línea fina que separa cada uno. */
function bloquesDe(tramos: Tramo[], rayaEnElPrimero = false): BloqueDePliego[] {
  return tramos.filter(tramoTieneTexto).flatMap((t, i) => {
    const parrafos = t.parrafos.map((p) => p.trim()).filter(Boolean).join('\n');
    const raya = i > 0 || rayaEnElPrimero;
    return [
      ...(t.rotulo || parrafos ? [texto(parrafos, { ...(t.rotulo ? { rotulo: t.rotulo } : {}), raya })] : []),
      ...(t.vinetas ?? []).filter((v) => v.texto.trim()).map((v) => texto(`${v.titulo ? `**${v.titulo.replace(/[:\s*]+$/, '')}:** ` : ''}${v.texto.replace(/\s*\n\s*/g, ' ').trim()}`, { vineta: true })),
    ];
  });
}

const cuerpoDeLaAbsolucion = (a: Absolucion, tipo: Formulacion['tipo']): BloqueDePliego[] => [
  // A una consulta se le absuelve «la consulta formulada»: el Word decía
  // «la observación» en todas (César, doc 29, 21/12/2026).
  texto(`**${veredictoDe(a)}** ${tipo === 'consulta' ? 'la consulta formulada' : 'la observación formulada'}, bajo los siguientes fundamentos:`),
  ...bloquesDe(a.fundamentos, true),
  ...(a.conclusion.trim() ? [texto(a.conclusion.trim(), { raya: true })] : []),
];

/** Cada norma en su línea: vienen separadas por punto y coma. */
function normas(t: string): BloqueDePliego[] {
  const lista = t.split(/\s*[;\n]\s*/).map((x) => x.replace(/\.$/, '').trim()).filter(Boolean);
  return lista.length > 1 ? [texto(lista.map((x) => `${x.charAt(0).toUpperCase()}${x.slice(1)}.`).join('\n'), { vineta: true })] : [texto(t.trim())];
}

/** «28/12/2026», en la hora de Lima. */
const fechaCorta = (d: Date) => d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Lima' });

const TITULO: Record<CaraDelPliego, string> = {
  formulacion: 'FORMULACIÓN DE CONSULTAS Y/U OBSERVACIONES',
  absolucion: 'ABSOLUCIÓN DE CONSULTAS Y/U OBSERVACIONES',
};

export function piezasDelPliego(pliego: Pliego, cara: CaraDelPliego, hoy = new Date()): Pieza[] {
  const { encabezado: e } = pliego;
  const esAbsolucion = cara === 'absolucion';
  const porNumero = new Map(pliego.absoluciones.map((a) => [a.numero, a]));
  const nomenclatura = [e.procedimiento.trim().toUpperCase(), e.numeroProcedimiento.trim()].filter(Boolean).join(' N.° ');
  const columnas: PiezaPliego['tablas'][number]['columnas'] = (esAbsolucion ? COLUMNAS_ABSOLUCION : COLUMNAS_FORMULACION).map((titulo, i) => ({
    titulo,
    cm: ANCHOS_CM[i],
    ...(i < 6 ? { alineacion: 'centro' as const, angosta: true } : i === 7 ? { alineacion: 'izquierda' as const } : {}),
  }));
  return [
    { clase: 'seccion', orientacion: 'horizontal', pliego: true },
    {
      clase: 'pliego',
      titulo: [TITULO[cara]],
      encabezado: { nomenclatura, objeto: e.objeto.trim() },
      // Lo que no se conoce queda en blanco para escribirlo: no se inventa
      // ni se pone el membrete de otra entidad (César, documento 32).
      datos: [
        { etiqueta: ROTULOS_DEL_ENCABEZADO.entidad, valor: e.entidad?.trim() ?? '' },
        { etiqueta: ROTULOS_DEL_ENCABEZADO.referenciaBases, valor: e.referenciaBases?.trim() ?? '' },
        ...(e.participante?.trim() ? [{ etiqueta: ROTULOS_DEL_ENCABEZADO.participante, valor: e.participante.trim() }] : []),
        { etiqueta: ROTULOS_DEL_ENCABEZADO.fecha, valor: fechaCorta(hoy) },
      ],
      etiquetaCm: 4.8,
      tablas: [
        {
          columnas,
          filas: pliego.formulaciones.map((f) => {
            const a = porNumero.get(f.numero);
            return [
              [texto(String(f.numero), { negrita: true })],
              [texto(f.tipo === 'consulta' ? 'Consulta' : 'Observación', { negrita: true })],
              [texto(f.ubicacion.seccion)],
              [texto(f.ubicacion.numeral, { literal: true })],
              [texto(f.ubicacion.literal, { literal: true })],
              [texto(f.ubicacion.pagina, { literal: true })],
              esAbsolucion && a ? cuerpoDeLaAbsolucion(a, f.tipo) : bloquesDe(esAbsolucion ? f.cuerpo : conApartados(f.cuerpo, f.tipo)),
              esAbsolucion ? [texto(a?.precisionEnBases ?? '')] : normas(f.normaVulnerada),
            ];
          }),
        },
      ],
    },
  ];
}

export async function pliegoADocx(pliego: Pliego, cara: CaraDelPliego): Promise<Buffer> {
  return piezasADocx(piezasDelPliego(pliego, cara), FORMATO_DOCUMENTO);
}
