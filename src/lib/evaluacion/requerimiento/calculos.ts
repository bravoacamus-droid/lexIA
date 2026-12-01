/**
 * Los cálculos del índice maestro, por código.
 *
 * POR QUÉ (César, doc 18, 01/12/2026)
 *
 * Pide «simular» y «recalcular»: porcentajes de consorcio, plazos, factor
 * de la mora, adelantos… Un modelo se equivoca al sumar y no siempre da lo
 * mismo. Lo que es una cifra contra un tope de la norma se comprueba aquí.
 *
 * Son pocos y prudentes a propósito: solo observan cuando la frase nombra
 * el tema y la cifra. Lo demás lo revisa el juez.
 *
 * En los contratos menores (respuesta 2 de César, diciembre de 2026) solo
 * se aplican: el tope de 10 % de las penalidades (229.2), la conformidad
 * (144.3) y el pago (67.3 de la Ley), a los que remite el 229.4, y los
 * vicios ocultos (69.2 de la Ley).
 */
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import type { ObjetoDeContratacion, Regimen } from './comprobaciones';
import { controlPorId } from './indice-maestro';
import type { Clausula } from './segmentar';

const plano = (t: string) => t.replace(/\s+/g, ' ').trim();

/** Las oraciones de una cláusula; el punto de «0.25» o de «S/ 1.500» no corta. */
const oraciones = (t: string) => plano(t).split(/(?<=[.;:])\s+(?=[A-ZÁÉÍÓÚÑ0-9(«"-])/);

const EN_LETRAS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, quince: 15, veinte: 20, veinticinco: 25, treinta: 30,
};

const numero = (t: string | undefined): number => {
  if (!t) return NaN;
  const s = t.toLowerCase();
  return s in EN_LETRAS ? EN_LETRAS[s] : Number(s.replace(',', '.'));
};

/** «tres (03)», «(3)», «3» o «tres». */
const CIFRA = String.raw`(?:(?:[a-záéíóú]+\s*)?\(\s*(\d{1,3}(?:[.,]\d+)?)\s*%?\s*\)|(\d{1,3}(?:[.,]\d+)?)|\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|veinticinco|treinta)\b)`;

const cifraDe = (m: RegExpMatchArray, desde = 1) => numero(m[desde] ?? m[desde + 1] ?? m[desde + 2]);

interface Encontrado {
  c: Clausula;
  oracion: string;
  valor: number;
  m: RegExpMatchArray;
}

function primero(clausulas: Clausula[], re: RegExp, si: (o: string, c: Clausula) => boolean = () => true): Encontrado | null {
  for (const c of clausulas) {
    for (const o of oraciones(c.texto)) {
      const m = o.match(re);
      if (!m || !si(o, c)) continue;
      const valor = cifraDe(m);
      if (Number.isFinite(valor)) return { c, oracion: o, valor, m };
    }
  }
  return null;
}

type Datos = Pick<HallazgoDeAuditoria, 'severidad' | 'titulo' | 'descripcion' | 'recomendacion' | 'solicitud'> & { norma: string };

function hallazgo(control: string, clave: string, e: Encontrado, d: Datos): HallazgoDeAuditoria {
  const { c, oracion } = e;
  const def = controlPorId(control)!;
  const detalle = { pagina: c.pagina, capitulo: c.rotulo || def.nombre, numeral: c.numeral, literal: c.literal };
  return {
    id: `calculo_${clave}`,
    control,
    categoria: def.categoria,
    severidad: d.severidad,
    titulo: d.titulo,
    ubicacion: `Pág. ${detalle.pagina} · Cap. ${detalle.capitulo} · Numeral ${detalle.numeral} · Literal ${detalle.literal}`,
    ubicacion_detalle: detalle,
    extracto_literal: oracion.length > 300 ? oracion.slice(0, 300) : oracion,
    descripcion: d.descripcion,
    recomendacion: d.recomendacion,
    solicitud: d.solicitud,
    terminos_clave: def.expresiones?.[0],
    fundamento_normativo: [{ norma: d.norma }],
    origen: 'control',
  };
}

export function calcularDelRequerimiento(
  clausulas: Clausula[],
  ctx: { regimen?: Regimen | null; objeto?: ObjetoDeContratacion | null },
): HallazgoDeAuditoria[] {
  const salida: HallazgoDeAuditoria[] = [];
  const menor = ctx.regimen === 'menor_8uit';
  const deBienesOServicios = ctx.objeto === 'bienes' || ctx.objeto === 'servicios';

  // ── 6.3.3 Consorcio: máximo de integrantes × mínimo de cada uno ≤ 100 %.
  // Caso: máximo tres y 40 % cada uno suman 120 % (Pronunciamiento N° 638-2026/OECE-DSAT).
  if (!menor) {
    const maximo = primero(clausulas, new RegExp(`n[úu]mero m[áa]ximo de (?:consorciados|integrantes)[^.%]{0,60}?${CIFRA}`, 'i'));
    const minimo = primero(
      clausulas,
      new RegExp(`porcentaje m[íi]nimo de participaci[óo]n (?:de|por|para) cada (?:consorciado|integrante)[^%]{0,60}?${CIFRA}\\s*%?`, 'i'),
      (o) => o.includes('%') || /por ciento/i.test(o),
    );
    const mayor = primero(
      clausulas,
      new RegExp(`porcentaje m[íi]nimo[^%]{0,160}mayor experiencia[^%]{0,60}?${CIFRA}\\s*%?`, 'i'),
      (o) => o.includes('%') || /por ciento/i.test(o),
    );
    if (maximo && minimo && maximo.valor > 0 && maximo.valor * minimo.valor > 100) {
      const total = Math.round(maximo.valor * minimo.valor * 100) / 100;
      salida.push(
        hallazgo('6.3.3', 'consorcio_suma', minimo, {
          severidad: 'alto',
          titulo: `Los porcentajes mínimos del consorcio suman ${total} %`,
          descripcion: `Se permiten hasta ${maximo.valor} consorciados y se exige a cada uno una participación mínima de ${minimo.valor} %. Con el número máximo de integrantes, la suma sería ${maximo.valor} × ${minimo.valor} % = ${total} %, lo que es imposible. Los proveedores no podrían formar un consorcio con todos los integrantes permitidos.`,
          recomendacion: `Reducir el porcentaje mínimo de cada consorciado a no más de ${Math.floor(100 / maximo.valor)} % o ajustar el número máximo de integrantes, con sustento en la estrategia de contratación.`,
          solicitud: 'modificar',
          norma: 'artículos 46 de la Ley y 44 del Reglamento (requerimiento claro y sin exigencias que limiten la concurrencia)',
        }),
      );
    }
    if (minimo && mayor && mayor.valor < minimo.valor) {
      salida.push(
        hallazgo('6.3.3', 'consorcio_mayor_experiencia', mayor, {
          severidad: 'medio',
          titulo: 'El mínimo de quien acredita más experiencia es menor que el de los demás',
          descripcion: `Se exige ${mayor.valor} % al consorciado que acredita la mayor experiencia, pero ${minimo.valor} % a cada consorciado. La primera regla no tiene efecto, porque todos deben cumplir la segunda.`,
          recomendacion: 'Uniformar ambos porcentajes: el de quien acredita la mayor experiencia no puede ser menor que el mínimo de cada consorciado.',
          solicitud: 'modificar',
          norma: 'artículos 46 de la Ley y 44 del Reglamento (requerimiento claro y objetivo)',
        }),
      );
    }
  }

  // ── 3.11.1 Vicios ocultos: mínimo de la Ley según el objeto (69.2).
  // La consultoría de obras queda al juez: depende de si es expediente o supervisión.
  const minimoDeVicios = deBienesOServicios ? 1 : ctx.objeto === 'obras' ? 7 : null;
  if (minimoDeVicios) {
    const v = primero(
      clausulas,
      new RegExp(`responsab[^.]{0,200}?${CIFRA}\\s*(a[ñn]os?|mes(?:es)?)\\b`, 'i'),
      // «Vicios ocultos» en la misma oración: en una cláusula larga, la
      // cifra puede ser de la garantía comercial.
      (o) => /vicios ocultos/i.test(o),
    );
    if (v) {
      const enMeses = /^mes/i.test(v.m[4] ?? '');
      const anios = enMeses ? v.valor / 12 : v.valor;
      if (anios < minimoDeVicios) {
        salida.push(
          hallazgo('3.11.1', 'vicios_ocultos', v, {
            severidad: 'alto',
            titulo: 'El plazo de responsabilidad por vicios ocultos es menor que el mínimo legal',
            descripcion: `El requerimiento fija ${v.valor} ${enMeses ? (v.valor === 1 ? 'mes' : 'meses') : v.valor === 1 ? 'año' : 'años'}. ${
              ctx.objeto === 'obras'
                ? 'En obras, el plazo no puede ser menor de 7 años desde la conformidad de la recepción.'
                : 'En bienes y servicios, el plazo no puede ser menor de 1 año desde la conformidad. Solo puede exceptuarse para bienes fungibles o perecibles, según su naturaleza.'
            }`,
            recomendacion: `Fijar un plazo de responsabilidad por vicios ocultos no menor de ${minimoDeVicios} ${minimoDeVicios === 1 ? 'año' : 'años'}, contado desde la conformidad${ctx.objeto === 'obras' ? ' de la recepción de la obra' : ''}.`,
            solicitud: 'modificar',
            norma: `literal ${ctx.objeto === 'obras' ? 'b' : 'c'}) del numeral 69.2 del artículo 69 de la Ley`,
          }),
        );
      }
    }
  }

  // ── 4.3.1 Pago: máximo 10 días hábiles desde la conformidad (Ley, 67.3).
  // Las valorizaciones de obra tienen otro plazo.
  if (deBienesOServicios) {
    const p = primero(
      clausulas,
      new RegExp(`\\b(?:pago|pagar[áa]?|pagos)\\b[^.]{0,160}?${CIFRA}\\s*d[íi]as\\s+h[áa]biles`, 'i'),
      (o) => /conformidad/i.test(o) && !/pr[óo]rrog|descargo|subsan|valorizaci/i.test(o),
    );
    if (p && p.valor > 10) {
      salida.push(
        hallazgo('4.3.1', 'plazo_de_pago', p, {
          severidad: 'alto',
          titulo: `El plazo de pago (${p.valor} días hábiles) supera el máximo legal`,
          descripcion: `El pago se realiza en un máximo de 10 días hábiles desde la conformidad, y solo puede prorrogarse 5 días hábiles si se justifica la demora. El requerimiento fija ${p.valor} días hábiles como regla.`,
          recomendacion: 'Indicar que el pago se realiza dentro de los diez (10) días hábiles siguientes a la conformidad, prorrogables por cinco (5) días hábiles previa justificación.',
          solicitud: 'modificar',
          norma: `numeral 67.3 del artículo 67 de la Ley${menor ? ' y numeral 229.4 del artículo 229 del Reglamento' : ''}`,
        }),
      );
    }
  }

  // ── 4.2.1 Conformidad: ningún caso admite más de 20 días (144.3). Entre
  // 8 y 20 depende de si hay pruebas o es consultoría: lo ve el juez.
  if (deBienesOServicios) {
    const k = primero(
      clausulas,
      new RegExp(`conformidad[^.]{0,160}?${CIFRA}\\s*d[íi]as`, 'i'),
      (o) =>
        /(?:emit|otorg)[a-záéíóú]*/i.test(o) &&
        /plazo|dentro de/i.test(o) &&
        !/\bpag(?:o|os|ar|ará)\b|subsan|vicios|garant[íi]a|penalidad/i.test(o),
    );
    if (k && k.valor > 20) {
      salida.push(
        hallazgo('4.2.1', 'plazo_de_conformidad', k, {
          severidad: 'alto',
          titulo: `El plazo para la conformidad (${k.valor} días) supera el máximo`,
          descripcion: `La conformidad se emite en un máximo de 7 días desde el día siguiente de recibido el entregable, o de 20 días si se requieren pruebas o se trata de una consultoría. El requerimiento fija ${k.valor} días, lo que además retrasa el pago.`,
          recomendacion: 'Fijar un plazo máximo de siete (7) días o, si hay pruebas o es una consultoría, de veinte (20) días, e indicar qué pruebas lo justifican.',
          solicitud: 'modificar',
          norma: menor ? 'numerales 144.3 del artículo 144 y 229.4 del artículo 229 del Reglamento' : 'numeral 144.3 del artículo 144 del Reglamento',
        }),
      );
    }
  }

  // ── 3.7.1 Mora: en bienes y servicios F es siempre 0.40 (art. 120). El
  // 0.25 para más de 60 días era del Reglamento anterior y se sigue copiando.
  if (deBienesOServicios && !menor) {
    for (const c of clausulas) {
      if (!/mora|penalidad/i.test(`${c.texto} ${c.rotulo}`)) continue;
      const t = plano(c.texto);
      const malo = [...t.matchAll(/\bF\s*(?:=|:|es(?: igual a)?)\s*0[.,](\d{1,2})\b/gi)].find((x) => Number(`0.${x[1]}`) !== 0.4);
      if (!malo) continue;
      const cita = t.slice(Math.max(0, malo.index! - 120), malo.index! + malo[0].length + 80).trim();
      salida.push(
        hallazgo('3.7.1', 'factor_f', { c, oracion: cita, valor: Number(`0.${malo[1]}`), m: malo }, {
          severidad: 'alto',
          titulo: `El factor F de la penalidad por mora no es 0.40 (dice 0.${malo[1]})`,
          descripcion: `En bienes y servicios, F es 0.40 para cualquier plazo. El requerimiento usa 0.${malo[1]}, lo que cambia el monto de la penalidad diaria.`,
          recomendacion: 'Usar la fórmula vigente: penalidad diaria = (0.10 × monto) / (0.40 × plazo).',
          solicitud: 'modificar',
          norma: 'numeral 120.1 del artículo 120 del Reglamento',
        }),
      );
      break;
    }
  }

  // ── 3.7.1 Tope de las penalidades: 10 % en conjunto (119.2; en los
  // contratos menores, 229.2).
  {
    const t = primero(
      clausulas,
      new RegExp(`(?:tope|m[áa]xim[oa]|no (?:debe|deben|puede|pueden|podr[áa]n?) (?:exceder|superar)|hasta)[^.%]{0,80}?${CIFRA}\\s*%`, 'i'),
      // El tope de la suma, no lo que cuesta cada penalidad («distinguir la
      // base de cálculo individual del tope acumulado», César, 01/12/2026).
      (o) =>
        /penalidades/i.test(o) &&
        /monto (?:vigente|total|contractual|del contrato)|del contrato/i.test(o) &&
        !/\bpor (?:cada|ocurrencia|vez|d[íi]a|evento|hora)|cada (?:d[íi]a|ocurrencia|vez|incumplimiento)|entregable|\bUIT\b|f[óo]rmula|forma de c[áa]lculo/i.test(o),
    );
    if (t && t.valor > 10) {
      salida.push(
        hallazgo('3.7.1', 'tope_de_penalidades', t, {
          severidad: 'critico',
          titulo: `El tope de las penalidades (${t.valor} %) supera el 10 %`,
          descripcion: `La suma de la penalidad por mora y de las otras penalidades no puede exceder el 10 % del monto ${menor ? 'del contrato menor' : 'vigente del contrato o del ítem'}. El requerimiento permite hasta ${t.valor} %.`,
          recomendacion: `Indicar que la suma de la penalidad por mora y de las otras penalidades no excede el 10 % del monto ${menor ? 'del contrato menor' : 'vigente del contrato o, de ser el caso, del ítem'}.`,
          solicitud: 'modificar',
          norma: menor ? 'numeral 229.2 del artículo 229 del Reglamento' : 'numeral 119.2 del artículo 119 del Reglamento',
        }),
      );
    }
  }

  // ── 3.6.1 Adelanto directo: nunca más de 30 % (Ley, 66.3). Los topes
  // menores de obras dependen del sistema de entrega: los ve el juez. El
  // 66.3 es de los procedimientos de selección, no de los contratos menores.
  const a = menor ? null : primero(clausulas, new RegExp(`adelantos? directos?[^.%]{0,120}?${CIFRA}\\s*%`, 'i'));
  if (a && a.valor > 30) {
    salida.push(
      hallazgo('3.6.1', 'adelanto_directo', a, {
        severidad: 'critico',
        titulo: `El adelanto directo (${a.valor} %) supera el máximo de 30 %`,
        descripcion: `Los adelantos directos no pueden exceder, en conjunto, el 30 % del monto del contrato original. El requerimiento prevé ${a.valor} %.`,
        recomendacion: 'Reducir el adelanto directo al tope que corresponda al objeto y al sistema de entrega.',
        solicitud: 'modificar',
        norma: 'numeral 66.3 del artículo 66 de la Ley',
      }),
    );
  }

  // ── 6.2.3 Capacitación: 120 horas solo en las bases de servicios en general.
  if (ctx.objeto === 'servicios' && ctx.regimen === 'seleccion') {
    const h = primero(
      clausulas,
      new RegExp(`(?:capacitaci[óo]n|cursos?|diplomados?|especializaci[óo]n)[^.]{0,140}?${CIFRA}\\s*horas`, 'i'),
      // La capacitación que el contratista da a la entidad no es un requisito del personal clave.
      (o, c) => /personal clave|jefe|supervisor|coordinador|especialista|profesional/i.test(`${o} ${c.rotulo}`) && !/al personal de la entidad|prestaci[óo]n accesoria/i.test(o),
    );
    if (h && h.valor > 120) {
      salida.push(
        hallazgo('6.2.3', 'horas_de_capacitacion', h, {
          severidad: 'alto',
          titulo: `Se exigen ${h.valor} horas de capacitación; la base estándar admite hasta 120`,
          descripcion: `Las bases estándar de servicios en general admiten hasta 120 horas de capacitación del personal clave como requisito de calificación. Exigir ${h.valor} horas puede excluir a profesionales aptos. Si la contratación usa otra base estándar, se debe verificar si permite pedir esta capacitación.`,
          recomendacion: 'Reducir la exigencia a no más de 120 horas, en materias vinculadas con las funciones del cargo.',
          solicitud: 'modificar',
          norma: 'bases estándar de concurso público de servicios (capacitación del personal clave)',
        }),
      );
    }
  }

  // ── 6.1.2 Periodo de la experiencia del postor (bases estándar).
  if (ctx.regimen === 'seleccion' && ctx.objeto) {
    const admitidos: Record<ObjetoDeContratacion, number[]> = {
      bienes: [10],
      // General y consultoría en general (15), mantenimiento vial (25) y
      // comparación de precios (10): el objeto no distingue cuál es.
      servicios: [10, 15, 25],
      consultoria_obras: [25],
      obras: [25],
    };
    const e = primero(
      clausulas,
      new RegExp(`(?:durante|en) los\\s+(?:[úu]ltimos\\s+)?${CIFRA}\\s*a[ñn]os anteriores a la (?:fecha de (?:la )?)?presentaci[óo]n`, 'i'),
      (o, c) => /postor|facturad|especialidad|similares/i.test(`${o} ${c.rotulo}`),
    );
    if (e && !admitidos[ctx.objeto].includes(e.valor)) {
      const lista = admitidos[ctx.objeto];
      salida.push(
        hallazgo('6.1.2', 'periodo_de_experiencia', e, {
          severidad: 'alto',
          titulo: `El periodo de experiencia (${e.valor} años) no es el de la base estándar`,
          descripcion: `El requerimiento computa la experiencia de los ${e.valor} años anteriores a la presentación de ofertas. ${
            lista.length === 1
              ? `Para este objeto, la base estándar fija ${lista[0]} años.`
              : 'En servicios, las bases estándar fijan 15 años (general y consultoría en general), 25 (mantenimiento vial) o 10 (comparación de precios).'
          } Cambiar el periodo altera qué proveedores pueden acreditar su experiencia.`,
          recomendacion: 'Usar el periodo que fija la base estándar aplicable.',
          solicitud: 'modificar',
          norma: 'bases estándar aplicables (experiencia del postor en la especialidad)',
        }),
      );
    }
  }

  return salida;
}
