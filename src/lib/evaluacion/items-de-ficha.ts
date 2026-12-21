/**
 * El resultado de un requisito separado por persona, equipo o local.
 *
 * César, doc 23 (14/12/2026), con un comedor universitario que pedía
 * nutricionista y jefe de cocina: «no se distingue con facilidad la
 * evaluación de 2 personales claves, se encuentra combinado». La ficha
 * traía una sola lista de documentos: los de la lectura general (sin decir
 * de quién eran) y después los de la revisión ítem por ítem. Lo mismo pide
 * para la formación, la capacitación, el equipamiento y la infraestructura.
 *
 * Es puro: lo usan el análisis, al guardar, y la pantalla, que así también
 * separa las evaluaciones hechas antes.
 */
import type { Evidencia, FichaRequisito, ItemDeFicha } from './etapas';

const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();

const VACIAS = new Set('para como unidad unidades personal clave profesional especialista ingeniero ingeniera tecnico tecnica experiencia certificado constancia trabajo documento anexo estrategico estrategica equipamiento infraestructura minimo minima capacidad mayor menor'.split(' '));
const palabras = (t: string) => [...new Set(plano(t).split(' ').filter((w) => w.length >= 4 && !VACIAS.has(w)).map((w) => w.slice(0, 7)))];

/** «Folio 79» y «79» son la misma hoja. */
const hoja = (e: Evidencia) => e.ubicacion?.match(/\d+/)?.[0]?.replace(/^0+/, '') ?? '';

type Parcial = Omit<ItemDeFicha, 'resultado'> & { resultado?: ItemDeFicha['resultado'] };

/** De quién habla el documento; -1 si de varios o de ninguno. */
function deQuienEs(e: Evidencia, items: Parcial[]): number {
  const t = ` ${plano(`${e.documento} ${e.cita}`)}`;
  const tiene = (w: string) => t.includes(` ${w}`);
  const porPersona = items.flatMap((x, i) => (x.persona && palabras(x.persona).filter(tiene).length >= 2 ? [i] : []));
  if (porPersona.length) return porPersona.length === 1 ? porPersona[0] : -1;
  const porNombre = items.map((x) => {
    const ws = palabras(x.item);
    return ws.length ? ws.filter(tiene).length / ws.length : 0;
  });
  const mejor = Math.max(...porNombre, 0);
  const primeros = porNombre.filter((n) => n === mejor).length;
  return mejor >= 0.5 && primeros === 1 ? porNombre.indexOf(mejor) : -1;
}

function repartir(items: Parcial[], sueltas: Evidencia[]): { items: Parcial[]; comunes: Evidencia[] } {
  const comunes: Evidencia[] = [];
  const salida = items.map((x) => ({ ...x, documentos: [...x.documentos] }));
  for (const e of sueltas) {
    const i = deQuienEs(e, items);
    if (i < 0) {
      comunes.push(e);
      continue;
    }
    // La revisión ítem por ítem ya citó esa hoja: no se repite.
    if (salida[i].documentos.some((d) => (hoja(e) ? hoja(d) === hoja(e) : plano(d.documento) === plano(e.documento)))) continue;
    salida[i].documentos.push(e);
  }
  return { items: salida, comunes };
}

/** «Nutricionista — Certificado de trabajo»: así se guardaba el ítem antes del documento 23. */
const CON_ITEM = /^(.{3,160}?) — (.+)$/;
const esDeAlguno = (e: Evidencia, items: Parcial[]) => {
  const m = CON_ITEM.exec(e.documento);
  return !!m && items.some((x) => plano(x.item).startsWith(plano(m[1]).slice(0, 60)));
};

/** Lo que se muestra de la ficha: cada ítem con lo suyo y, aparte, los documentos que son de todos. */
export function porPersonaOEquipo(f: Pick<FichaRequisito, 'items' | 'evidencia'>): { items: Parcial[]; comunes: Evidencia[] } {
  if (f.items?.length) {
    const sueltas = f.evidencia.filter((e) => !esDeAlguno(e, f.items!));
    return repartir(f.items, sueltas);
  }
  const grupos = new Map<string, Evidencia[]>();
  const sueltas: Evidencia[] = [];
  for (const e of f.evidencia) {
    const m = CON_ITEM.exec(e.documento);
    if (m) grupos.set(m[1], [...(grupos.get(m[1]) ?? []), { ...e, documento: m[2] }]);
    else sueltas.push(e);
  }
  // Con uno solo no hay nada que distinguir.
  if (grupos.size < 2) return { items: [], comunes: f.evidencia };
  return repartir([...grupos].map(([item, documentos]) => ({ item, observaciones: [], documentos })), sueltas);
}

/** Cómo se llama el desglose según el requisito. */
export function tituloDelDesglose(requisito: string): string {
  const t = plano(requisito);
  if (/personal|profesional|formacion|capacitacion|residente|especialista/.test(t)) return 'Resultado por persona';
  if (/equipamiento|equipo|maquinaria/.test(t)) return 'Resultado por equipo';
  if (/infraestructura|local/.test(t)) return 'Resultado por local';
  return 'Resultado por ítem';
}

/** Los ítems que se guardan con la ficha; ninguno si no hay. */
export function conItems(f: Pick<FichaRequisito, 'items' | 'evidencia'>): ItemDeFicha[] | undefined {
  if (!f.items?.length) return undefined;
  return porPersonaOEquipo(f).items as ItemDeFicha[];
}

/**
 * El sustento que se muestra de una ficha con tarjetas por contrato (César,
 * doc 27): la conclusión sin el detalle de cada contrato, más lo que otro
 * paso agregó después (un aviso del puntaje). Si algo reescribió el
 * hallazgo, va entero y sin tarjetas: lo vigente manda.
 */
export function sustentoDeLaFicha(f: Pick<FichaRequisito, 'hallazgo' | 'contrataciones' | 'sustentoBreve' | 'largoDelHallazgo'>): { texto: string; conTarjetas: boolean } {
  const largo = f.largoDelHallazgo ?? f.hallazgo.length;
  const conTarjetas = !!f.contrataciones?.length && !!f.sustentoBreve && f.hallazgo.length >= largo && f.hallazgo.startsWith(f.sustentoBreve.slice(0, 60));
  return {
    texto: conTarjetas ? [f.sustentoBreve, f.hallazgo.slice(largo).trim()].filter(Boolean).join(' ') : f.hallazgo,
    conTarjetas,
  };
}
