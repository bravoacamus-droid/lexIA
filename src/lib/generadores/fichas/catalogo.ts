/**
 * Fichas-producto de los catálogos electrónicos, desde el buscador público
 * de Perú Compras.
 *
 * Se hace la misma búsqueda que haría una persona en la página. Lo que se
 * enseña es el acuerdo y la categoría con cuántas fichas hay —«Papel
 * higiénico, EXT-CE-2024-3, 3 703 fichas»—, no miles de productos con marca:
 * el requerimiento no se escribe desde una marca.
 *
 * El buscador solo muestra fichas ya ofertadas. Que no salga nada NO prueba
 * que no esté en catálogo (R33 de César): se dice así y se deja el enlace a
 * la plataforma de acuerdos.
 */
import type { Candidata, ResultadoDeFuente } from './tipos';
import { palabrasConSentido } from './homologacion';

export const VISOR_CEAM = 'https://buscadorcatalogos.perucompras.gob.pe/';
export const PLATAFORMA_CEAM = 'https://www.catalogos.perucompras.gob.pe/AccesoGeneral';
const AGENTE = { 'User-Agent': 'Mozilla/5.0 (compatible; A-LexIA)' };

const entidades = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

async function buscarEnVisor(texto: string): Promise<string> {
  const inicio = await fetch(VISOR_CEAM, { headers: AGENTE, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
  if (!inicio.ok) throw new Error(`el buscador respondió ${inicio.status}`);
  const html = await inicio.text();
  const desde = html.indexOf('id="form-search"');
  if (desde < 0) throw new Error('el buscador cambió de forma');
  const formulario = html.slice(desde, html.indexOf('</form>', desde));
  const cuerpo = new URLSearchParams();
  for (const [campo] of formulario.matchAll(/<input[^>]*>/g)) {
    const nombre = campo.match(/name="([^"]+)"/)?.[1];
    if (nombre) cuerpo.append(nombre, entidades(campo.match(/value=(["'])(.*?)\1/)?.[2] ?? ''));
  }
  cuerpo.set('SearchText', texto);
  cuerpo.set('Status', 'VIGENTE');
  const cookies = inicio.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const res = await fetch(VISOR_CEAM, {
    method: 'POST',
    headers: { ...AGENTE, Cookie: cookies, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: cuerpo,
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`el buscador respondió ${res.status}`);
  return res.text();
}

const enOracion = (s: string) => {
  const t = s.replace(/\s+/g, ' ').trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Los pares acuerdo + categoría de la página de resultados. */
export function leerResultados(html: string): { total: number; candidatas: Candidata[] } {
  const total = Number((html.match(/Se han encontrado\s*<strong>([\d,.]+)/)?.[1] ?? '0').replace(/\D/g, ''));
  if (!total) return { total: 0, candidatas: [] };
  const filtros = (clase: string) =>
    [...html.matchAll(new RegExp(`${clase}"[^>]*data-filter="([^"]*)"[^>]*>\\s*<label[^>]*>([^<]*)`, 'g'))].map((m) => ({
      valor: entidades(m[1]).replace(/^[A-Z]+•/, '').replace(/\s+/g, ' ').trim(),
      cantidad: Number((m[2].match(/\(([\d,.]+)\)\s*$/)?.[1] ?? '0').replace(/\D/g, '')),
    }));
  const acuerdos = filtros('agreement-chk');
  const categorias = filtros('category-chk');
  // La página no dice de qué acuerdo es cada categoría; los productos de la
  // primera hoja sí.
  const deCategoria = new Map<string, string>();
  for (const m of html.matchAll(/data-agreement="([^"]*)"\s+data-catalogue="[^"]*"\s+data-category="([^"]*)"/g)) {
    deCategoria.set(entidades(m[2]).replace(/\s+/g, ' ').trim(), entidades(m[1]).replace(/\s+/g, ' ').trim());
  }
  const unico = acuerdos.length === 1 ? acuerdos[0].valor : undefined;
  const candidatas: Candidata[] = categorias.slice(0, 6).map((c) => {
    const acuerdo = deCategoria.get(c.valor) ?? unico;
    const codigo = acuerdo?.match(/^[A-Z]+-[A-Z]+-\d{4}-\d+/)?.[0];
    return {
      id: `CEAM:${codigo ?? ''}:${c.valor}`.slice(0, 400),
      nombre: enOracion(c.valor),
      detalle: acuerdo
        ? `Acuerdo marco ${codigo ?? ''}${codigo ? ' · ' : ''}${enOracion(acuerdo.replace(codigo ?? '', ''))}`
        : `Categoría de ${acuerdos.length} acuerdos marco`,
      vigente: true,
      cantidad: c.cantidad,
      url: VISOR_CEAM,
    };
  });
  return { total, candidatas };
}

export async function consultarCatalogo(item: { nombre: string }): Promise<ResultadoDeFuente> {
  const claves = palabrasConSentido(item.nombre);
  // El buscador solo admite letras, números y unos pocos signos.
  const entero = item.nombre.replace(/[^0-9a-zA-ZñÑáéíóúÁÉÍÓÚüÜ _./#-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  const base = { consultadoEn: new Date().toISOString(), buscado: entero, url: VISOR_CEAM };
  if (claves.length === 0) return { ...base, estado: 'sin_candidatas', candidatas: [], nota: 'Escribe el nombre del bien o servicio.' };
  try {
    let hallado = leerResultados(await buscarEnVisor(entero));
    // «Papel higiénico para las oficinas del almacén» no sale y «papel
    // higienico» sí: se insiste una vez con lo principal.
    if (hallado.total === 0 && claves.length > 2) {
      base.buscado = claves.slice(0, 2).join(' ');
      hallado = leerResultados(await buscarEnVisor(base.buscado));
    }
    return {
      ...base,
      estado: hallado.candidatas.length ? 'candidatas' : 'sin_candidatas',
      candidatas: hallado.candidatas,
      nota: hallado.candidatas.length
        ? undefined
        : 'El buscador no muestra ninguna. Solo enseña fichas ya ofertadas: para descartar el catálogo, confírmalo en la plataforma de acuerdos.',
    };
  } catch (e) {
    return {
      ...base,
      estado: 'error',
      candidatas: [],
      nota: `No se pudo consultar el buscador de catálogos (${(e as Error).message}). Consúltalo en el portal.`,
    };
  }
}
