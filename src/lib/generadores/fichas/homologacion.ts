/**
 * Fichas de homologación, desde la relación que publica Perú Compras.
 *
 * La página «Relación de fichas de homologación aprobadas» se llena en el
 * navegador con un archivo de datos público. Se lee ese mismo archivo: trae
 * todas las fichas (las vigentes y las que están en revisión) con su CUBSO,
 * versión, resolución ministerial y fecha de uso obligatorio.
 *
 * Parecerse no es coincidir (R35 de César): aquí solo se proponen
 * candidatas; si la ficha cubre todo, una parte o nada lo decide la persona.
 */
import type { Candidata, ResultadoDeFuente } from './tipos';

const DATOS = 'https://central.perucompras.gob.pe/json/homologacion/fichas-homologacion-aprobadas.json';
export const PAGINA_FH =
  'https://central.perucompras.gob.pe/homologacion/relacion-fichas-homologacion-aprobadas.php';

export interface FichaHomologada {
  estado: boolean;
  nomRubro?: string;
  ficha?: string;
  codCUBSO?: string;
  nombre: string;
  nomTecnico?: string;
  version?: string;
  fecPublicacion?: string;
  iniVigencia?: string;
  oficioHabilitacion?: string;
  nomRM?: string;
  dirRM?: string;
  ministerio?: string;
}

/**
 * La lista cambia unas pocas veces al mes y pesa 600 KB: se guarda seis
 * horas en memoria. Si la descarga falla no se usa una lista vieja sin
 * decirlo: se devuelve el error y la fuente queda por consultar.
 */
let guardada: { lista: FichaHomologada[]; hasta: number } | null = null;

export async function listaDeHomologacion(): Promise<FichaHomologada[]> {
  if (guardada && guardada.hasta > Date.now()) return guardada.lista;
  const res = await fetch(DATOS, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; A-LexIA)' },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Perú Compras respondió ${res.status}`);
  const texto = (await res.text()).replace(/^﻿/, '');
  const lista = (JSON.parse(texto) as { fichasHomologacionAprobadas?: FichaHomologada[] }).fichasHomologacionAprobadas;
  if (!Array.isArray(lista) || lista.length === 0) throw new Error('la relación vino vacía');
  guardada = { lista, hasta: Date.now() + 6 * 3600_000 };
  return lista;
}

const VACIAS = new Set(
  ('de del la las el los un una unos unas y o u en con sin por para al a que se su sus ser sea es son como ' +
    'servicio servicios adquisicion compra contratacion suministro dotacion necesitamos necesita requiere ' +
    'integral general institucional institucionales publica publico entidad municipalidad sede sedes anual mensual ' +
    'ano anos mes meses dia dias unidad unidades cantidad tipo nuevo nueva diverso diversos varios').split(' '),
);

/** Palabras con sentido, sin tildes: «servicio de limpieza de la sede» → limpieza. */
export function palabrasConSentido(texto: string): string[] {
  const limpias = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p && !VACIAS.has(p) && (p.length > 2 || /\d/.test(p)));
  return [...new Set(limpias)];
}

/** Las mismas, llevadas a una raíz común para comparar singular y plural. */
export const palabrasClave = (texto: string) => [...new Set(palabrasConSentido(texto).map(raiz))];

function raiz(p: string): string {
  if (/\d/.test(p) || p.length < 4) return p;
  if (/ces$/.test(p)) return p.slice(0, -3) + 'z';
  // «guantes» y «guante», «camiones» y «camión»: sin la s y sin la e final.
  return p.replace(/([^s])s$/, '$1').replace(/e$/, '');
}

/**
 * Las fichas que podrían cubrir el ítem, las vigentes primero.
 *
 * Cada palabra pesa según lo rara que es en la relación: «equipo» está en
 * cientos de fichas y «geomembrana» en dos. Sin eso, «equipo de cómputo»
 * traía equipos de aire acondicionado.
 */
export function buscarHomologadas(lista: FichaHomologada[], item: { nombre: string; cubso?: string }, max = 6): Candidata[] {
  const cubso = (item.cubso ?? '').replace(/\D/g, '');
  const buscadas = palabrasClave(item.nombre);
  if (buscadas.length === 0 && !cubso) return [];
  const textos = lista.map((f) => new Set(palabrasClave(`${f.nombre} ${f.nomTecnico ?? ''}`)));
  const peso = new Map(
    buscadas.map((p) => {
      const n = textos.reduce((s, t) => s + (t.has(p) ? 1 : 0), 0);
      return [p, Math.log((lista.length + 1) / (n + 1)) + 0.2];
    }),
  );
  const total = buscadas.reduce((s, p) => s + peso.get(p)!, 0) || 1;
  return lista
    .map((f, i) => {
      const codigo = cubso.length >= 8 && (f.codCUBSO ?? '').replace(/\D/g, '') === cubso;
      const halladas = buscadas.filter((p) => textos[i].has(p));
      const cubre = halladas.reduce((s, p) => s + peso.get(p)!, 0) / total;
      // Cuánto de la ficha habla de lo pedido: desempata «limpieza de
      // oficinas» frente a «limpieza y descolmatación de ríos».
      const exacta = halladas.length / Math.max(1, textos[i].size);
      // Al revés: el nombre entero de la ficha está dentro de lo pedido. Con
      // «limpieza de oficinas con 6 operarios de lunes a sábado» el horario
      // diluía la coincidencia y se respondía que no había ninguna, cuando
      // sí la hay (prueba del 14/12/2026).
      const suNombre = palabrasClave(f.nombre);
      const contenida = suNombre.length >= 2 && suNombre.every((p) => peso.has(p));
      return { f, codigo, cubre, exacta, contenida };
    })
    .filter((x) => x.codigo || x.contenida || x.cubre >= 0.6)
    .sort(
      (a, b) =>
        Number(b.codigo) - Number(a.codigo) ||
        Number(b.f.estado) - Number(a.f.estado) ||
        b.cubre - a.cubre ||
        b.exacta - a.exacta,
    )
    .slice(0, max)
    .map(({ f }) => aCandidata(f));
}

const limpio = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim();

function aCandidata(f: FichaHomologada): Candidata {
  const tecnico = limpio(f.nomTecnico);
  const nombre = limpio(f.nombre);
  const url = (u?: string) => (/^https:\/\//.test(limpio(u)) ? limpio(u) : undefined);
  return {
    id: `FH:${limpio(f.codCUBSO) || nombre}:${limpio(f.version)}`.slice(0, 400),
    nombre,
    detalle: tecnico && tecnico !== nombre ? tecnico.slice(0, 900) : undefined,
    version: limpio(f.version) || undefined,
    resolucion: limpio(f.nomRM) ? `R.M. N° ${limpio(f.nomRM).replace(/\s*-\s*/g, '-')}` : undefined,
    resolucionUrl: url(f.dirRM),
    url: url(f.ficha),
    publicada: limpio(f.fecPublicacion) || undefined,
    vigenteDesde: limpio(f.iniVigencia) || undefined,
    vigente: f.estado === true,
    cubso: limpio(f.codCUBSO) || undefined,
    organismo: limpio(f.ministerio) || undefined,
  };
}

export async function consultarHomologacion(item: { nombre: string; cubso?: string }): Promise<ResultadoDeFuente> {
  const base = { consultadoEn: new Date().toISOString(), buscado: item.nombre.slice(0, 300), url: PAGINA_FH };
  try {
    const lista = await listaDeHomologacion();
    const candidatas = buscarHomologadas(lista, item);
    const vigentes = candidatas.filter((c) => c.vigente).length;
    return {
      ...base,
      estado: candidatas.length ? 'candidatas' : 'sin_candidatas',
      candidatas,
      nota: candidatas.length
        ? vigentes === 0
          ? 'Las que se parecen están en revisión, no vigentes: no obligan mientras sigan así.'
          : undefined
        : `Ninguna de las ${lista.length} fichas de la relación oficial se parece a «${palabrasConSentido(item.nombre).slice(0, 6).join(' ')}». Si el bien o servicio tiene otro nombre, búscalo también con ese.`,
    };
  } catch (e) {
    return {
      ...base,
      estado: 'error',
      candidatas: [],
      nota: `No se pudo leer la relación de Perú Compras (${(e as Error).message}). Consúltala en el portal.`,
    };
  }
}
