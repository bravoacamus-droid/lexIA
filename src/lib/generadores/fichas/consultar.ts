/**
 * Consulta las cuatro fuentes de un ítem. Solo servidor.
 *
 *  · FH y CEAM: se consultan solas en Perú Compras.
 *  · FT: el listado de bienes y servicios comunes está en el SEACE, del
 *    OECE. No se consulta sin permiso: se abre el portal y se registra.
 *  · DIC: se propone el rubro; el documento se coteja con la ficha técnica.
 */
import { consultarCatalogo } from './catalogo';
import { consultarHomologacion } from './homologacion';
import { rubroProbable } from './dic';
import type { Fuente } from './expediente';
import type { ResultadoDeFuente } from './tipos';

export const LISTADO_FT = 'https://www.gob.pe/45799';

export async function consultarFuentes(item: { nombre: string; cubso?: string }): Promise<Record<Fuente, ResultadoDeFuente>> {
  const [FH, CEAM] = await Promise.all([consultarHomologacion(item), consultarCatalogo(item)]);
  const ahora = new Date().toISOString();
  const rubro = rubroProbable(item.nombre);
  return {
    FH,
    CEAM,
    FT: {
      estado: 'manual',
      candidatas: [],
      consultadoEn: ahora,
      url: LISTADO_FT,
      nota: 'Búscala en el listado de bienes y servicios comunes por denominación o CUBSO, y registra lo que encuentres.',
    },
    DIC: {
      estado: 'manual',
      candidatas: [],
      consultadoEn: ahora,
      url: rubro?.pagina,
      nota: rubro
        ? `Rubro probable: ${rubro.rubro}${rubro.version ? ` (versión ${rubro.version}, ${rubro.resolucion})` : ''}. Solo hace falta si hay ficha técnica.`
        : 'Solo hace falta si hay ficha técnica: ubica su rubro entre los 16 publicados.',
    },
  };
}
