/**
 * Los dos documentos que pide el prototipo de César (12/12/2026) además de
 * la carta de subsanación:
 *
 *   · la solicitud del detalle de la composición de una oferta por debajo
 *     de la cuantía (arts. 132.5 y 132.6, bienes y servicios);
 *   · la solicitud de reducción de la oferta que supera la cuantía, cuando
 *     la oficina de presupuesto informó que no hay recursos (arts. 132.1 y
 *     167.1), con el modelo que dio César en su doc 23 (14/12/2026).
 *
 * La primera tiene la forma de la carta de subsanación (`carta.ts`), y como en ella
 * el número y la fecha van en rojo: los pone la Entidad al emitirlas.
 */
import type { Pieza } from '../documentos/piezas';
import { FORMATO_CARTA, piezasADocx } from '../documentos/word';
import { emisionDe } from './carta';
import type { EtapasFinales } from './economica';
import type { ResultadoPostor, SupuestoDeComposicion } from './etapas';
import { basesDelExpediente, enSoles, type DatosDelExpediente } from './expediente';
import { solesEnLetras } from './letras';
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
  if (tipo === 'reduccion') return cartaDeReduccion({ bases, postor, finales, expediente }, art);

  const piezas: Pieza[] = [];
  const parrafo = (texto: string, alineacion?: 'derecha' | 'izquierda', pegado?: boolean) => piezas.push({ clase: 'parrafo', texto, alineacion, pegado });
  let n = 0;
  const apartado = (texto: string) => piezas.push({ clase: 'titulo', nivel: 1, numero: `${++n}.`, texto });

  parrafo(`**CARTA N.° ${HUECO}-[AÑO]-[SIGLAS]**`, 'izquierda');
  parrafo(`${emision?.ciudad ?? '[Ciudad]'}, [día] de [mes] de [año]`, 'derecha');
  parrafo('Señores:', 'izquierda', true);
  parrafo(`**${postor.postor}**`, 'izquierda', true);
  parrafo('**Presente.-**', 'izquierda');
  piezas.push({ clase: 'campo', etiqueta: 'ASUNTO', valor: 'Solicitud del detalle de la composición de la oferta económica' });
  piezas.push({ clase: 'campo', etiqueta: 'REFERENCIA', valor: `${proc.numero ?? '[Tipo y N.° de procedimiento]'} — ${proc.denominacion ?? HUECO}` });
  parrafo('De mi consideración:', 'izquierda');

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

  parrafo('Sin otro particular, hago propicia la oportunidad para expresarle los sentimientos de mi especial consideración.');
  parrafo('Atentamente,', 'izquierda');
  piezas.push({ clase: 'firma', nombre: emision?.nombreFirmante ?? '[Nombres y apellidos]', cargo: `${firmante.charAt(0).toUpperCase()}${firmante.slice(1)}`, entidad: proc.entidad ?? '[Nombre de la Entidad]' });
  return piezas;
}

const REPRESENTACION = { comite: 'Comité de Selección', jurado: 'jurado', dec: 'Dependencia Encargada de las Contrataciones', oficial: 'Oficial de Compra' } as const;

/**
 * La solicitud de reducción, con el modelo que dio César (doc 23,
 * 14/12/2026): es su texto, y cambia lo que el expediente ya sabe. En
 * obras y consultoría de obras el artículo es el 167, con los mismos
 * literales, y la ley dice ahí qué rubro se negocia.
 */
function cartaDeReduccion({ bases, postor, finales, expediente }: Omit<DatosDeSolicitud, 'tipo'>, art: '132' | '167'): Pieza[] {
  const proc = bases.procedimiento;
  const emision = emisionDe(expediente);
  const organo = expediente?.organo ?? 'comite';
  const monto = postor.ofertaEconomica?.monto;
  const lugar = postor.prelacion ?? 1;
  const merito =
    lugar > 1
      ? `que ocupa el lugar ${lugar} del orden de prelación`
      : typeof postor.puntajeTotal === 'number' || !finales?.perfil || !['menor_precio', 'lances'].includes(finales.perfil.economica.tipo)
        ? 'que obtuvo el mejor puntaje total'
        : 'que ocupa el primer lugar del orden de prelación';
  const piezas: Pieza[] = [];
  const parrafo = (texto: string, alineacion?: 'derecha' | 'izquierda', pegado?: boolean) => piezas.push({ clase: 'parrafo', texto, alineacion, pegado });

  parrafo('**CARTA N.° [correlativo]-[año]-[siglas de la entidad y del evaluador]**', 'izquierda');
  parrafo(`${emision?.ciudad ?? '[Ciudad]'}, [día] de [mes] de [año]`, 'derecha');
  parrafo('Señores', 'izquierda', true);
  parrafo(`**${postor.postor}**`, 'izquierda', true);
  parrafo('Atención: [Nombre del representante legal o apoderado, de corresponder]', 'izquierda');
  parrafo('**Presente.–**', 'izquierda');
  piezas.push({ clase: 'campo', etiqueta: 'Asunto', valor: 'Solicitud de reducción de la oferta económica' });
  piezas.push({
    clase: 'campo',
    etiqueta: 'Referencia',
    valor: `${proc.numero ?? '[Denominación y código del procedimiento de selección]'} – «${proc.denominacion ?? '[Objeto de la contratación]'}»`,
  });
  parrafo('De mi consideración:', 'izquierda');
  parrafo(
    `Me dirijo a ustedes, en representación ${organo === 'dec' ? 'de la' : 'del'} ${REPRESENTACION[organo]}, en relación con la oferta económica de ${monto ? `${enSoles(monto)} (${solesEnLetras(monto)})` : 'S/ [monto ofertado] ([monto en letras] con [00]/100 soles)'} presentada por su representada, ${merito} en el procedimiento de la referencia.`,
  );
  parrafo(
    `La Oficina de Planeamiento y Presupuesto, o la que haga sus veces, informó que la Entidad carece de los recursos necesarios para ampliar la certificación de crédito presupuestario o la previsión presupuestal, según corresponda. En ese contexto, como parte de la negociación previa al otorgamiento de la buena pro y de conformidad con el literal a) del numeral ${art}.1 del artículo ${art} del Reglamento de la Ley N.° 32069, aprobado mediante Decreto Supremo N.° 009-2025-EF, se solicita a su representada que indique si acepta reducir el monto de su oferta económica.`,
  );
  if (art === '167') parrafo('En los sistemas de entrega de diseño y construcción, y de diseño, construcción, operación y mantenimiento, solo puede negociarse la reducción del rubro materia de calificación.');
  parrafo('De aceptar la solicitud, sírvanse consignar el nuevo monto total ofertado en soles, en números y letras, considerando la totalidad de las prestaciones y condiciones del requerimiento.');
  parrafo(
    'La respuesta deberá estar suscrita por el postor o por quien cuente con facultades para representarlo y presentarse a través de [canal habilitado por la Entidad], dentro de los [número] días hábiles contados desde el día siguiente de la notificación de la presente carta.',
  );
  parrafo('Atentamente,', 'izquierda');
  const cargo = { comite: 'Presidente del Comité de Selección', jurado: 'Presidente del jurado', dec: 'Dependencia Encargada de las Contrataciones', oficial: 'Oficial de Compra' }[organo];
  piezas.push({ clase: 'firma', nombre: emision?.nombreFirmante ?? '[Nombres y apellidos]', cargo, entidad: proc.entidad ?? '[Nombre de la entidad contratante]' });
  return piezas;
}

export const solicitudADocx = (d: DatosDeSolicitud): Promise<Buffer> => piezasADocx(piezasDeLaSolicitud(d), FORMATO_CARTA);
