/**
 * El proyecto de informe con que la Dependencia Encargada de las
 * Contrataciones remite las observaciones a su jefe inmediato superior.
 *
 * César, documento 24 (14/12/2026): «Debe haber un botón de proyecto de
 * informe como DEC remi[t]iendo a su jefe inmediato (administrador y/o
 * gerente u otro, según corresponda) […] Debe implementarse un modelo de
 * informe con el cual la DEC remitirá las observaciones». El texto es el de
 * su modelo, palabra por palabra; los datos que no se conocen quedan entre
 * corchetes, como en él.
 *
 * El Anexo N.° 1 va en el mismo archivo. El informe dice qué contiene:
 * «para cada observación, la sección o numeral revisado, el sustento de la
 * observación y la modificación propuesta para atenderla».
 */
import type { CeldaCuadro, Pieza } from '@/lib/documentos/piezas';
import { FORMATO_DOCUMENTO, piezasADocx } from '@/lib/documentos/word';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { esConsulta } from './consultas';
import { NOTA_DE_PAGINAS, cuadroDeConsultas, sustentoCompleto } from './informe-observaciones';
import type { DatosDelInforme } from './observaciones';

const ANEXO = 'Anexo N.° 1 – Observaciones y propuestas de modificación al requerimiento';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

export interface DatosDelProyecto {
  denominacion: string;
  tipoDeDocumento?: 'TDR' | 'EETT' | 'MIXTO' | null;
  objeto?: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  /** Con las consultas, que van en un segundo cuadro del anexo. */
  observaciones: HallazgoDeAuditoria[];
  datos?: DatosDelInforme;
  paginasEstimadas?: boolean;
}

/** «especificaciones técnicas / términos de referencia / documento que corresponda». */
function documentoDelRequerimiento(d: DatosDelProyecto): string {
  if (d.objeto === 'bienes') return 'las especificaciones técnicas';
  if (d.objeto === 'servicios' || d.objeto === 'consultoria_obras') return 'los términos de referencia';
  if (d.objeto === 'obras') return '[documento que corresponda]';
  return d.tipoDeDocumento === 'EETT' ? 'las especificaciones técnicas' : d.tipoDeDocumento === 'TDR' ? 'los términos de referencia' : '[documento que corresponda]';
}

/** «Gerencia de Infraestructura» → «la Gerencia de Infraestructura». */
function conArticulo(area: string): string {
  if (/^(?:el|la|los|las)\s/i.test(area)) return area;
  if (/^(?:sub\s?)?(?:gerencia|oficina|unidad|direcci[óo]n|jefatura|divisi[óo]n|secci[óo]n|coordinaci[óo]n|secretar[íi]a|facultad|escuela|intendencia|procuradur[íi]a|red|superintendencia)\b/i.test(area)) return `la ${area}`;
  if (/^(?:[áa]rea|departamento|[óo]rgano|centro|instituto|despacho|equipo|hospital|programa|proyecto|consejo|servicio|museo)(?![a-záéíóúñ])/i.test(area)) return `el ${area}`;
  return area;
}

/** «Servicio de limpieza» dentro de una oración; «SERVICIO…» o «N.°…» se dejan como están. */
const enLaOracion = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

const celda = (texto: string, extra: Partial<CeldaCuadro> = {}): CeldaCuadro => ({ texto, ...extra });
const NO = 'No corresponde';

/** «Cap. 5. CONDICIONES — PENALIDADES · Numeral 5.8 · Literal b) · Pág. 12». */
function dondeSeReviso(h: HallazgoDeAuditoria): string {
  const u = h.ubicacion_detalle;
  if (!u) return h.ubicacion || NO;
  return (
    [
      u.capitulo !== NO && u.capitulo,
      u.numeral !== NO && `Numeral ${u.numeral}`,
      u.literal !== NO && `Literal ${u.literal}`,
      u.pagina !== NO && (/^\d/.test(u.pagina) ? `Página ${u.pagina}` : u.pagina),
    ]
      .filter(Boolean)
      .join('\n') || NO
  );
}

const textoObservado = (h: HallazgoDeAuditoria) => {
  const t = h.extracto_literal.trim();
  return /^\(omisi[óo]n\)/i.test(t) ? `No figura en el requerimiento: ${t.replace(/^\(omisi[óo]n\)\s*/i, '')}` : `El requerimiento dice: «${t}»`;
};

export function piezasDelInforme(d: DatosDelProyecto): Pieza[] {
  const x = d.datos ?? {};
  const o = (v: string | undefined, hueco: string) => v?.trim() || `[${hueco}]`;
  const fecha = x.fecha ? x.fecha.split('-').map(Number) : null;
  const anio = fecha ? String(fecha[0]) : '[año]';
  const area = conArticulo(o(x.areaUsuaria, 'denominación del área usuaria'));
  const contratacion = enLaOracion(d.denominacion);
  const consultas = d.observaciones.filter(esConsulta);
  const observaciones = d.observaciones.filter((h) => !esConsulta(h));
  const p = (texto: string): Pieza => ({ clase: 'parrafo', texto });
  const titulo = (numero: string, texto: string): Pieza => ({ clase: 'titulo', nivel: 1, numero, texto });

  return [
    { clase: 'titulo', rol: 'encabezado', nivel: 0, texto: `INFORME N.° ${o(x.numero, 'correlativo')}-${anio}-${o(x.siglas, 'siglas de la entidad y de la DEC')}` },
    { clase: 'rotulo', etiqueta: 'A', lineas: [`**${o(x.dirigidoA, 'Nombre y apellidos del jefe inmediato superior')}**`, o(x.cargoDelDestinatario, 'Jefe de la Unidad de Administración / Gerente Municipal / cargo que corresponda')] },
    { clase: 'rotulo', etiqueta: 'DE', lineas: [`**${o(x.remitente, 'Nombre y apellidos')}**`, o(x.cargoDelRemitente, 'Cargo del responsable de la Dependencia Encargada de las Contrataciones')] },
    { clase: 'rotulo', etiqueta: 'ASUNTO', lineas: [`Remisión de observaciones y propuestas de modificación al requerimiento de ${contratacion}`] },
    { clase: 'rotulo', etiqueta: 'REFERENCIA', lineas: [o(x.referencia, 'Tipo y número del documento mediante el cual el área usuaria remitió el requerimiento')] },
    { clase: 'rotulo', etiqueta: 'FECHA', lineas: [`${o(x.ciudad, 'Ciudad')}, ${fecha ? `${fecha[2]} de ${MESES[fecha[1] - 1]} de ${fecha[0]}` : '[día] de [mes] de [año]'}`] },
    { clase: 'raya' },
    titulo('1.', 'Antecedentes'),
    p(
      `Mediante el documento de la referencia, ${area} remitió a la Dependencia Encargada de las Contrataciones (DEC) el requerimiento para ${contratacion}, contenido en ${documentoDelRequerimiento(d)}, para su revisión y la continuación del trámite.`,
    ),
    titulo('2.', 'Resultado de la revisión'),
    p(
      `De la revisión del requerimiento, la DEC identificó aspectos que requieren corrección, precisión o sustento técnico. El ${ANEXO} identifica, para cada observación, la sección o numeral revisado, el sustento de la observación y la modificación propuesta para atenderla.`,
    ),
    p(
      'Corresponde que el área usuaria evalúe las propuestas, incorpore los ajustes que resulten aplicables y sustente técnicamente las condiciones que considere necesario mantener o las soluciones alternativas que adopte. Los cambios deberán reflejarse en el requerimiento y en los anexos vinculados, según corresponda.',
    ),
    titulo('3.', 'Conclusión y recomendación'),
    p(
      `Por lo expuesto, se remite a su despacho el Anexo N.° 1 y se recomienda disponer su traslado ${`a ${area}`.replace(/^a el /i, 'al ')} para que atienda las observaciones y remita a la DEC lo siguiente.`,
    ),
    {
      clase: 'lista',
      marca: 'vineta',
      elementos: [
        'El requerimiento actualizado, con los ajustes incorporados en el documento y sus anexos, cuando corresponda.',
        'La respuesta a cada observación, con indicación del numeral modificado y del ajuste efectuado. Si el área usuaria mantiene la condición observada o adopta una solución distinta de la propuesta, deberá consignar el sustento técnico de su decisión.',
        // El modelo no trae consultas: solo se añade si se eligió alguna.
        ...(consultas.length ? ['La aclaración o la información que se solicita en cada consulta del Anexo N.° 1.'] : []),
      ],
    },
    p('Recibida la documentación, la DEC verificará la atención de las observaciones y evaluará la continuación del trámite de contratación.'),
    { clase: 'parrafo', texto: 'Atentamente,', margen: true },
    { clase: 'firma', nombre: o(x.remitente, 'Nombres y apellidos'), cargo: `${o(x.cargoDelRemitente, 'Cargo')}\nDependencia Encargada de las Contrataciones`, entidad: o(x.entidad, 'Entidad contratante'), alineacion: 'izquierda' },
    { clase: 'parrafo', texto: '', margen: true },
    { clase: 'parrafo', texto: `Adjunto ${ANEXO} ([número] páginas).`, margen: true },

    { clase: 'seccion', orientacion: 'horizontal' },
    { clase: 'titulo', rol: 'encabezado', nivel: 0, texto: 'ANEXO N.° 1' },
    { clase: 'titulo', rol: 'subtitulo', nivel: 0, texto: 'OBSERVACIONES Y PROPUESTAS DE MODIFICACIÓN AL REQUERIMIENTO' },
    { clase: 'parrafo', texto: `**Contratación:** ${d.denominacion}`, alineacion: 'izquierda' },
    ...(observaciones.length
      ? [
          {
            clase: 'cuadro' as const,
            proporciones: [4, 18, 46, 32],
            partible: true,
            repetirCabecera: true,
            filas: [
              ['N.°', 'Sección o numeral revisado', 'Sustento de la observación', 'Modificación propuesta'].map((t) => celda(t, { gris: true })),
              ...observaciones.map((h, i) => [
                celda(String(i + 1)),
                celda(dondeSeReviso(h)),
                celda(`**${h.titulo.replace(/[.\s]+$/, '')}.**\n${textoObservado(h)}\n${sustentoCompleto(h)}`),
                celda(h.recomendacion),
              ]),
            ],
          },
        ]
      : []),
    ...(consultas.length ? [{ clase: 'parrafo' as const, texto: '**Consultas al área usuaria**', alineacion: 'izquierda' as const }, cuadroDeConsultas(consultas)] : []),
    ...(d.paginasEstimadas ? [{ clase: 'parrafo' as const, texto: `*${NOTA_DE_PAGINAS}*` }] : []),
  ];
}

export const informeADocx = (d: DatosDelProyecto): Promise<Buffer> => piezasADocx(piezasDelInforme(d), FORMATO_DOCUMENTO);
