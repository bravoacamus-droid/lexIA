/**
 * El cuadro «Control de Plataformas Públicas Externas» que pidió César
 * («Consideraciones para bonificaciones», 11/12/2026): qué se verificó de
 * cada postor, con qué resultado y qué afecta.
 *
 * El portal de constancias del RNP y el del REMYPE piden un código de
 * seguridad en cada consulta, así que no los consulta A-LexIA: el
 * domicilio sale de la constancia del RNP de la oferta o de la ficha del
 * proveedor del OECE, y el REMYPE lo consulta el comité y lo registra.
 */
import type { ResultadoPostor } from './etapas';
import type { EtapasFinales } from './economica';
import { domiciliosParaColindancia, NOMBRE_ESTADO_BONIFICACION } from './limites-y-bonificaciones';
import { nivelDe } from './proveedores-oece';

export interface FilaDePlataforma {
  postor: string;
  plataforma: string;
  elemento: string;
  resultado: string;
  impacto: string;
}

export function controlDePlataformas(postores: ResultadoPostor[], finales?: EtapasFinales): FilaDePlataforma[] {
  return postores.flatMap((p) => {
    const filas: FilaDePlataforma[] = [];
    const decision = (tipo: 'mype' | 'provincia') => finales?.bonificaciones?.find((b) => b.postor === p.postor && b.tipo === tipo);
    const impacto = (tipo: 'mype' | 'provincia', nombre: string) => {
      const estado = decision(tipo)?.estado;
      if (tipo === 'mype' && estado === 'otorgada' && !p.remype) return `${nombre}: sumada, por constatar en el REMYPE`;
      return `${nombre}: ${estado ? NOMBRE_ESTADO_BONIFICACION[estado].toLowerCase() : 'no evaluada, la oferta no llegó a esta etapa'}`;
    };
    if (p.proveedores?.length) {
      const fuera = p.etapas.some((e) => e.fichas.some((f) => f.id === 'impedimento_oece' && f.resultado === 'no_cumple'));
      const revisar = p.proveedores.some((c) => ['alerta', 'pendiente'].includes(nivelDe(c)));
      filas.push({
        postor: p.postor,
        plataforma: 'Buscador OECE / Pladicop',
        elemento: 'Inhabilitaciones, sanciones, impedimentos y multas',
        resultado: fuera ? 'Inhabilitación vigente' : revisar ? 'Por verificar: ver la constancia' : 'Sin inhabilitación vigente',
        impacto: fuera ? 'No admitido' : revisar ? 'Lo verifica el comité' : 'Ninguno',
      });
    }
    if (p.bonificacion?.provincia) {
      const ds = domiciliosParaColindancia(p);
      filas.push({
        postor: p.postor,
        plataforma: 'Domicilio en el RNP',
        elemento: 'Domicilio registral para la bonificación del 10 %',
        resultado: ds.length
          ? ds.map((d) => `${p.consorcio?.length ? `${d.nombre}: ` : ''}${d.deRnp && d.provincia ? `Provincia de ${d.provincia} (${d.fuente === 'oece' ? 'ficha del proveedor del OECE' : 'constancia en la oferta'})` : 'sin domicilio del RNP'}`).join('; ')
          : 'Sin domicilio del RNP',
        impacto: impacto('provincia', 'Bonificación territorial del 10\u00a0%'),
      });
    }
    if (p.bonificacion?.mype) {
      const v = p.remype;
      filas.push({
        postor: p.postor,
        plataforma: 'Portal REMYPE (MTPE)',
        elemento: 'Condición MYPE activa para la bonificación del 5 %',
        resultado: !v
          ? 'Pendiente de consulta por el comité'
          : v.sujetos.map((s) => `${v.sujetos.length > 1 ? `${s.nombre}: ` : ''}${s.acreditado ? 'acreditado, activo' : 'no acreditado o inactivo'}`).join('; '),
        impacto: impacto('mype', 'Bonificación MYPE del 5\u00a0%'),
      });
    }
    return filas;
  });
}
