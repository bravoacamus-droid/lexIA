/**
 * Los dos documentos que pide el prototipo de César (12/12/2026) además de
 * la carta de subsanación:
 *
 *   · la solicitud del detalle de la composición de una oferta por debajo
 *     de la cuantía (arts. 132.5 y 132.6, bienes y servicios);
 *   · la solicitud de reducción de la oferta que supera la cuantía, cuando
 *     la oficina de presupuesto informó que no hay recursos (arts. 132.1 y
 *     167.1).
 *
 * Tienen la forma de la carta de subsanación (`carta.ts`), y como en ella
 * el número y la fecha van en rojo: los pone la Entidad al emitirlas.
 */
import type { Pieza } from '../documentos/piezas';
import { FORMATO_CARTA, piezasADocx } from '../documentos/word';
import { emisionDe } from './carta';
import type { EtapasFinales } from './economica';
import type { ResultadoPostor, SupuestoDeComposicion } from './etapas';
import { basesDelExpediente, enSoles, type DatosDelExpediente } from './expediente';
import type { LecturaBases } from './motor';

const HUECO = '[●]';

/** Los supuestos del numeral 132.5, como los nombra la norma. */
export const SUPUESTO: Record<SupuestoDeComposicion, string> = {
  sustancialmente_baja: 'la oferta se encuentra sustancialmente por debajo de la cuantía de la contratación',
  prestacion_omitida: 'no se incorpora alguna de las prestaciones requeridas',
  prestacion_insuficiente: 'las prestaciones requeridas no se encuentran suficientemente presupuestadas',
};

export interface DatosDeSolicitud {
  tipo: 'composicion' | 'reduccion';
  bases: LecturaBases;
  postor: ResultadoPostor;
  finales?: EtapasFinales;
  expediente?: DatosDelExpediente | null;
}

export function piezasDeLaSolicitud({ tipo, bases: leidas, postor, finales, expediente }: DatosDeSolicitud): Pieza[] {
  const bases = basesDelExpediente(leidas, expediente);
  const proc = bases.procedimiento;
  const emision = emisionDe(expediente);
  const firmante = emision?.firmante ?? 'presidente del comité de selección';
  const cuantia = proc.cuantiaMonto ? enSoles(proc.cuantiaMonto) : HUECO;
  const monto = postor.ofertaEconomica ? enSoles(postor.ofertaEconomica.monto) : HUECO;
  const clase = finales?.perfil?.clase;
  const art = clase === 'obra' || clase === 'consultoria_obra' ? '167' : '132';
  const composicion = tipo === 'composicion';

  const piezas: Pieza[] = [];
  const parrafo = (texto: string, alineacion?: 'derecha' | 'izquierda', pegado?: boolean) => piezas.push({ clase: 'parrafo', texto, alineacion, pegado });
  let n = 0;
  const apartado = (texto: string) => piezas.push({ clase: 'titulo', nivel: 1, numero: `${++n}.`, texto });

  parrafo(`**CARTA N.° ${HUECO}-[AÑO]-[SIGLAS]**`, 'izquierda');
  parrafo(`${emision?.ciudad ?? '[Ciudad]'}, [día] de [mes] de [año]`, 'derecha');
  parrafo('Señores:', 'izquierda', true);
  parrafo(`**${postor.postor}**`, 'izquierda', true);
  parrafo('**Presente.-**', 'izquierda');
  piezas.push({ clase: 'campo', etiqueta: 'ASUNTO', valor: composicion ? 'Solicitud del detalle de la composición de la oferta económica' : 'Solicitud de reducción de la oferta económica' });
  piezas.push({ clase: 'campo', etiqueta: 'REFERENCIA', valor: `${proc.numero ?? '[Tipo y N.° de procedimiento]'} — ${proc.denominacion ?? HUECO}` });
  parrafo('De mi consideración:', 'izquierda');

  if (composicion) {
    parrafo(
      `Me dirijo a usted en mi calidad de ${firmante} del procedimiento de selección de la referencia. De la evaluación de su oferta económica, ascendente a ${monto}, ` +
        `frente a la cuantía de la contratación de ${cuantia}, se advierte que ${postor.composicion?.supuesto ? SUPUESTO[postor.composicion.supuesto] : HUECO}, supuesto previsto en el numeral 132.5 del artículo 132 del Reglamento de la Ley N.° 32069.`,
    );
    apartado('Objeto de la solicitud');
    parrafo('Se solicita la descripción a detalle de la composición de su oferta, como mínimo con lo siguiente:');
    piezas.push({
      clase: 'tabla',
      columnas: ['N.°', 'Componente', 'Descripción y cantidad', 'Costo unitario (S/)', 'Costo total (S/)'],
      conContenido: 6,
      filas: ['Mano de obra o personal', 'Materiales, equipos e insumos', 'Costos indirectos y logística', 'Seguros, tributos y cargas sociales', 'Utilidad', 'Total ofertado'].map((c, i) => [String(i + 1), c, HUECO, HUECO, i === 5 ? (postor.ofertaEconomica ? monto : HUECO) : HUECO]),
    });
    parrafo('Puede adjuntar cotizaciones, contratos u otros documentos que sustenten los costos.');
    apartado('Plazo');
    parrafo('Cuenta con un plazo de **[dos (2)] días hábiles**, computados desde el día siguiente de recibida la presente solicitud. El numeral 132.6 del Reglamento establece un plazo mínimo de dos días hábiles.');
    apartado('Medio de presentación');
    parrafo('La respuesta se presenta por [el medio señalado por la Entidad].');
    apartado('Consecuencia');
    parrafo('Con la información recibida se determina, mediante razones objetivas, si existe un probable incumplimiento de las prestaciones ofertadas. La decisión de rechazar o mantener la oferta es fundamentada y consta en el acta (numerales 132.5 y 132.6 del Reglamento).');
  } else {
    const vigente = postor.montoNegociado?.monto ?? postor.ofertaEconomica?.monto;
    parrafo(
      `Me dirijo a usted en mi calidad de ${firmante} del procedimiento de selección de la referencia. Su oferta económica${postor.montoNegociado ? ', ya reducida,' : ''} asciende a ${vigente ? enSoles(vigente) : HUECO} y supera la cuantía de la contratación, de ${cuantia}. ` +
        `La oficina de planeamiento y presupuesto, o la que hace sus veces, informó que no se cuenta con los recursos necesarios para cubrir la diferencia${postor.presupuesto?.documento ? ` (${postor.presupuesto.documento})` : ''}.`,
    );
    apartado('Objeto de la solicitud');
    parrafo(`Al amparo del literal a) del numeral ${art}.1 del artículo ${art} del Reglamento de la Ley N.° 32069, y previamente a la adjudicación de la buena pro, se le solicita la **reducción de su oferta económica**.`);
    piezas.push({
      clase: 'tabla',
      columnas: ['Concepto', 'Monto'],
      conContenido: 3,
      filas: [
        ['Oferta económica vigente', vigente ? enSoles(vigente) : HUECO],
        ['Cuantía de la contratación', cuantia],
        ['Diferencia', vigente && proc.cuantiaMonto ? enSoles(vigente - proc.cuantiaMonto) : HUECO],
      ],
    });
    if (art === '167') parrafo('En los sistemas de entrega de diseño y construcción, y de diseño, construcción, operación y mantenimiento, solo puede negociarse la reducción del rubro materia de calificación.');
    apartado('Respuesta que se espera');
    parrafo('Sírvase indicar si acepta reducir su oferta y el nuevo monto total en soles. La respuesta se presenta dentro del plazo de [número] días hábiles, por [el medio señalado por la Entidad].');
    apartado('Consecuencia');
    parrafo(
      `No se modifican las condiciones que dieron lugar al otorgamiento de puntaje en los factores de evaluación. Si no acepta la reducción, se negocia con los siguientes postores en el orden de prelación (numeral ${art}.2). ` +
        `Si el monto reducido continúa por encima de la cuantía, se solicita nuevamente la ampliación de la certificación o previsión presupuestal (numeral ${art}.3). Los acuerdos constan en acta, que se publica en la Pladicop.`,
    );
  }

  parrafo('Sin otro particular, hago propicia la oportunidad para expresarle los sentimientos de mi especial consideración.');
  parrafo('Atentamente,', 'izquierda');
  piezas.push({ clase: 'firma', nombre: emision?.nombreFirmante ?? '[Nombres y apellidos]', cargo: `${firmante.charAt(0).toUpperCase()}${firmante.slice(1)}`, entidad: proc.entidad ?? '[Nombre de la Entidad]' });
  return piezas;
}

export const solicitudADocx = (d: DatosDeSolicitud): Promise<Buffer> => piezasADocx(piezasDeLaSolicitud(d), FORMATO_CARTA);
