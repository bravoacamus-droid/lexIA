/**
 * Consulta las cuatro fuentes de un ítem. Solo servidor.
 *
 *  · FH y CEAM: se consultan solas en Perú Compras.
 *  · FT: el listado de bienes y servicios comunes está en el SEACE, del
 *    OECE. No se consulta sin permiso: se abre el portal y se registra.
 *  · DIC: se busca el bien en el texto de los 16 rubros (`dic-texto.ts`) y
 *    se muestran los pasajes con su página; la persona confirma el suyo. Si
 *    no aparece, se propone el rubro por el nombre y se coteja a mano.
 */
import { consultarCatalogo } from './catalogo';
import { consultarHomologacion } from './homologacion';
import { rubroProbable } from './dic';
import { RUBROS_DIC } from './rubros-dic';
import { buscarEnDic, pasajeACandidata, RUBROS_SIN_TEXTO } from './dic-texto';
import type { Fuente } from './expediente';
import type { ResultadoDeFuente } from './tipos';

export const LISTADO_FT = 'https://www.gob.pe/45799';

export async function consultarFuentes(item: { nombre: string; cubso?: string }): Promise<Record<Fuente, ResultadoDeFuente>> {
  const [FH, CEAM] = await Promise.all([consultarHomologacion(item), consultarCatalogo(item)]);
  const ahora = new Date().toISOString();
  const rubro = rubroProbable(item.nombre);
  const pasajes = buscarEnDic(item.nombre);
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
    DIC: pasajes.length
      ? {
          estado: 'candidatas',
          candidatas: pasajes.map(pasajeACandidata),
          consultadoEn: ahora,
          buscado: item.nombre.slice(0, 300),
          url: RUBROS_DIC_PAGINA(pasajes[0].rubro),
          nota: 'Dónde aparece el bien en el documento complementario, según la versión cotejada el 14/12/2026. Abre la página y elige el pasaje que corresponde a tu bien. Solo hace falta si hay ficha técnica.',
        }
      : {
          estado: 'manual',
          candidatas: [],
          consultadoEn: ahora,
          url: rubro?.pagina,
          nota: rubro
            ? `Rubro probable: ${rubro.rubro}${rubro.version ? ` (versión ${rubro.version}, ${rubro.resolucion})` : ''}.${RUBROS_SIN_TEXTO.includes(rubro.numero) ? ' Su documento está escaneado: se revisa a mano.' : ' El bien no aparece con ese nombre en su documento: búscalo por su denominación en la ficha técnica o revisa los requisitos que valen para todo el rubro.'} Solo hace falta si hay ficha técnica.`
            : 'Solo hace falta si hay ficha técnica: ubica su rubro entre los 16 publicados.',
        },
  };
}

const RUBROS_DIC_PAGINA = (numero: number) => RUBROS_DIC.find((r) => r.numero === numero)?.pagina;
