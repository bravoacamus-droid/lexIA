/**
 * Genera `fichas-de-ofertas.generado.ts` desde la «Guía Maestra de Evaluación
 * de Ofertas» de César (30/12/2026), que reemplaza a su documento 22.
 *
 * La guía trae 61 fichas: los 55 requisitos y factores del 22, revisados, y
 * seis de la parte económica y final. Las cinco finales (rechazo, negociación
 * y bonificaciones) se leen pero no se guardan: eso lo decide el código
 * (`limites-y-bonificaciones.ts`, `economica.ts`, `actuaciones.ts`), y se
 * comprobó que dice lo mismo. Las demás no se copian tal cual:
 *   · fuera los enlaces y el «Resultado que debe emitir A-LexIA» (el formato
 *     lo pone la ficha de la app);
 *   · fuera lo que la propia guía dice que no comprobó, y toda frase apoyada
 *     en una resolución, pronunciamiento u opinión que no está en la
 *     biblioteca (`fichas-de-ofertas.ajustes.ts`): no se cita lo que no se
 *     puede leer;
 *   · corregido o fuera lo que la fuente no dice. Se leyeron las que sí
 *     están, una por una, el 30/12/2026;
 *   · fuera los nombres de empresas y entidades.
 *
 *   npx tsx scripts/generar-fichas-de-ofertas.ts <guia.md> [--quitado]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { AJUSTES, FUERA_DE_LA_BIBLIOTECA } from './fichas-de-ofertas.ajustes';

const DESTINO = 'src/lib/evaluacion/fichas-de-ofertas.generado.ts';

/** En el orden de la guía. El título se comprueba con su comienzo. */
const FICHAS: Array<[desde: string, id: string, etapa: 'admision' | 'calificacion' | 'evaluacion' | 'final', titulo: string]> = [
  ['Anexo N.º 5', 'desafectacion_impedimento', 'admision', 'Desafectación del impedimento por parentesco'],
  ['Anexo N.º 1', 'dj_datos_postor', 'admision', 'Declaración jurada de datos del postor'],
  ['Certificado Técnico Productivo', 'certificado_planta', 'admision', 'Certificado técnico productivo de planta'],
  ['Pacto de Integridad', 'pacto_integridad', 'admision', 'Pacto de integridad'],
  ['Acreditación de la representación', 'representacion', 'admision', 'Representación de quien suscribe la oferta'],
  ['Promesa Formal', 'promesa_consorcio', 'admision', 'Promesa de consorcio'],
  ['Acreditación técnica excepcional', 'acreditacion_tecnica_bien', 'admision', 'Acreditación técnica del bien'],
  ['Muestras físicas', 'muestras', 'admision', 'Muestras'],
  ['Registro Sanitario', 'registro_sanitario', 'admision', 'Registro sanitario'],
  ['Validación Técnica Oficial', 'haccp', 'admision', 'Validación técnica oficial del Plan HACCP'],
  ['Certificado de saneamiento', 'saneamiento_ambiental', 'admision', 'Certificado de saneamiento ambiental'],
  ['Leche cruda', 'leche_cruda', 'admision', 'Leche cruda de vaca'],
  ['Requisitos sanitarios de medicamentos', 'medicamentos_dispositivos', 'admision', 'Medicamentos y dispositivos médicos (DIGEMID)'],
  ['Oferta económica y detalle', 'anexo_6_bienes', 'admision', 'Oferta económica y detalle de precios (Anexo N° 6)'],
  ['Capacidad Legal', 'habilitacion', 'calificacion', 'Capacidad legal (habilitación)'],
  ['Experiencia del Postor', 'experiencia_postor', 'calificacion', 'Experiencia del postor en la especialidad'],
  ['Personal clave — Formación', 'formacion_academica', 'calificacion', 'Formación académica del personal clave'],
  ['Experiencia del Personal Clave', 'experiencia_personal_clave', 'calificacion', 'Experiencia del personal clave'],
  ['Capacitación del Personal Clave', 'capacitacion_personal_clave', 'calificacion', 'Capacitación del personal clave'],
  ['Equipamiento Estratégico', 'equipamiento', 'calificacion', 'Equipamiento estratégico'],
  ['Infraestructura Estratégica', 'infraestructura', 'calificacion', 'Infraestructura estratégica'],
  ['Plazo de entrega', 'plazo_entrega', 'evaluacion', 'Plazo de entrega'],
  ['Plazo de prestación', 'plazo_prestacion', 'evaluacion', 'Plazo de prestación del servicio'],
  ['Sostenibilidad social', 'sostenibilidad_social', 'evaluacion', 'Sostenibilidad social'],
  ['Sostenibilidad ambiental', 'sostenibilidad_ambiental', 'evaluacion', 'Sostenibilidad ambiental'],
  ['Integridad en la contratación', 'integridad', 'evaluacion', 'Integridad en la contratación pública'],
  ['Garantía comercial', 'garantia_comercial', 'evaluacion', 'Garantía comercial del postor'],
  ['Disponibilidad de servicios', 'servicios_repuestos', 'evaluacion', 'Disponibilidad de servicios y repuestos'],
  ['Capacitación al personal de la entidad', 'capacitacion_entidad', 'evaluacion', 'Capacitación al personal de la entidad contratante'],
  ['Mejoras a las', 'mejoras', 'evaluacion', 'Mejoras a las especificaciones técnicas o a los términos de referencia'],
  ['Valores nutricionales', 'valores_nutricionales', 'evaluacion', 'Valores nutricionales'],
  ['Condiciones de procesamiento', 'condiciones_procesamiento', 'evaluacion', 'Condiciones de procesamiento'],
  ['Porcentaje de componentes', 'componentes_nacionales', 'evaluacion', 'Porcentajes de componentes nacionales'],
  ['Preferencia de los consumidores', 'preferencia_consumidores', 'evaluacion', 'Preferencia de los consumidores beneficiarios'],
  ['Experiencia adicional del postor', 'experiencia_adicional_postor', 'evaluacion', 'Experiencia adicional del postor, gerentes y expertos'],
  ['Experiencia adicional y experiencia específica', 'experiencia_adicional_personal', 'evaluacion', 'Experiencia adicional del personal clave'],
  ['Gestión de Riesgos', 'gestion_riesgos', 'evaluacion', 'Gestión de riesgos'],
  ['Planificación Detallada', 'planificacion_detallada', 'evaluacion', 'Planificación detallada'],
  ['Tecnología y métodos', 'tecnologia_innovacion', 'evaluacion', 'Tecnología y métodos innovadores'],
  ['Sistema de Gestión de la Calidad', 'sistema_gestion_calidad', 'evaluacion', 'Sistema de gestión de la calidad y gestión de calidad'],
  ['Propuesta Arquitectónica', 'propuesta_arquitectonica', 'evaluacion', 'Propuesta arquitectónica'],
  ['Metodología Propuesta', 'metodologia', 'evaluacion', 'Metodología propuesta'],
  ['Calificaciones adicionales del personal', 'calificaciones_adicionales_personal', 'evaluacion', 'Calificaciones adicionales del personal clave'],
  ['Capacitación del personal clave', 'capacitacion_personal_clave_factor', 'evaluacion', 'Capacitación del personal clave'],
  ['Seguridad y Salud', 'seguridad_salud', 'evaluacion', 'Seguridad y salud'],
  ['Monitoreo y Control', 'monitoreo_control', 'evaluacion', 'Monitoreo y control'],
  ['Plan de Ejecución BIM', 'bim_bep', 'evaluacion', 'Plan de ejecución BIM (BEP)'],
  ['Gestión de Procura', 'gestion_procura', 'evaluacion', 'Gestión de procura'],
  ['Resolución de casos', 'casos_practicos', 'evaluacion', 'Resolución de casos prácticos por escrito'],
  ['Entrevista', 'entrevista', 'evaluacion', 'Entrevista'],
  ['Calificaciones Adicionales del Postor', 'calificaciones_postor', 'evaluacion', 'Calificaciones adicionales del postor'],
  ['Certificaciones Adicionales del Postor', 'certificaciones_postor', 'evaluacion', 'Certificaciones adicionales del postor'],
  ['Capacitaciones del Postor', 'capacitaciones_postor', 'evaluacion', 'Capacitaciones del postor'],
  ['Oferta Económica — Anexo', 'anexo_6_economica', 'evaluacion', 'Oferta económica (Anexo N° 6) en la evaluación económica'],
  ['Declaración Jurada de Exoneración', 'exoneracion_igv', 'admision', 'Exoneración del IGV en la Amazonía'],
  ['Costo de Liquidación', 'costo_liquidacion', 'evaluacion', 'Costo de liquidación del contrato de contingencia'],
  ['Rechazo de ofertas', 'rechazo_precio_bajo', 'final', 'Rechazo de ofertas por precio bajo'],
  ['Negociación de precio', 'negociacion', 'final', 'Negociación cuando la oferta supera la cuantía'],
  ['Bonificación del 10 % por domicilio', 'bonificacion_provincia', 'final', 'Bonificación del 10 % por domicilio provincial o colindancia'],
  ['Bonificación del 10 % por ejecución', 'bonificacion_obras', 'final', 'Bonificación del 10 % por obras fuera de Lima y Callao'],
  ['Bonificación del 5 %', 'bonificacion_mype', 'final', 'Bonificación del 5 % por condición MYPE'],
];

/** Apartados que dicen cómo presentar el resultado, no cómo decidir. */
const APARTADO_DE_FORMATO = /^(?:\d+\.\s*)?(?:Resultado (?:que debe|para)|Salida|Instrucción de salida|Regla de salida)/;
/** Rótulos y órdenes que solo repiten el formato o la regla de las dos posiciones, que ya va en la consulta. */
const DE_FORMATO =
  /^(?:- )?(?:Salida (?:operativa|para)|Registro (?:mínimo|para el acta)|Registre por postor|Use los siguientes resultados|Si A-LexIA (?:encuentra|identifica|detecta|halla)|A-LexIA debe (?:mostrar|presentar|conservar) (?:las dos|ambas)|Para futuras evaluaciones|Cuando exista una discrepancia real|(?:Si|Cuando) (?:aparecen|aparezcan) dos (?:criterios|decisiones)|(?:Regla|Resultado) para A-LexIA)/;
const SIN_COMPROBAR =
  /(?:no|tampoco) (?:corrobor[ée]|identifiqu[ée]|encontr[ée]|localic[ée]|verifiqu[ée]|pude)(?![\wé])|\bverifiqué(?!\w)|\bpude verificar|reseña(?:da|do)? (?:jurídica|disponible|en un)|que reseña|para (?:esta respuesta|este análisis|esta revisión)|en esta revisión|no se ha identificado una convocatoria|fuentes? primarias? accesible|7614342|8666162|documentos compartidos|[Gg]uía práctica/i;

const quitado: string[] = [];
const quita = (porque: string, t: string) => void quitado.push(`[${porque}] ${t}`);

const limpiar = (t: string) =>
  t
    // Todos los enlaces son la fuente al final de la frase.
    .replace(/\s*\[(?:\\.|[^\]\\])*\]\((?:[^()]|\([^()]*\))*\)/g, '')
    .replace(/<a id="[^"]*"><\/a>/g, '')
    .replace(/\*\*|(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)|`/g, '')
    .replace(/[‐‑]/g, '-')
    .replace(/N\.º|N\.°/g, 'N°')
    // La ficha la lee el modelo: lo que «debe A-LexIA» es lo que corresponde hacer.
    .replace(/A-LexIA Facilita/g, 'A-LexIA')
    .replace(/(^|[.:] )A-LexIA debe(?=\s)/g, '$1Corresponde')
    .replace(/A-LexIA debe(?=\s)/g, 'corresponde')
    .replace(/Qué debe (\w+) A-LexIA/g, 'Qué $1')
    .replace(/(^|[.] )(?:Para|En) A-LexIA, (\w)/g, (_m, a: string, b: string) => a + b.toUpperCase())
    .replace(/,? (?:para|en) A-LexIA(?=[.,;:)]|$)/g, '')
    // El distrito del caso tampoco hace falta.
    .replace(/(camionetas) para [A-ZÁÉÍÓÚÑ]\w+ [A-ZÁÉÍÓÚÑ]\w+(?=,)/g, '$1')
    // Nadie necesita saber de qué empresa era el caso.
    .replace(/(?:del|al|el) Consorcio (?:[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)(?: [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)*/g, (m) => `${m.split(' ')[0]} consorcio`)
    .replace(/Consorcio (?!Anexo|Promesa)(?:[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)(?: [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)*/g, 'un consorcio')
    .replace(/(?:[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]* )+S\.A\.C\./g, 'una empresa')
    .replace(/(Municipalidad (?:Distrital|Provincial)|Gobierno Regional) (?:de|del) (?:[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)(?: [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)*/g, (_m, q: string) => `una ${q.toLowerCase()}`)
    .replace(/una gobierno/g, 'un gobierno')
    .replace(/ (?:de|en) EsSalud/g, '')
    .replace(/\bEn [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+, (?=el OECE|las bases)/g, 'En ese expediente, ')
    .replace(/(procedimiento|Obras) de [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?!\w| [A-Z])/g, '$1')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** «5423-2026», sin ceros delante: la clave de una fuente. */
const enClave = (numero: string, anio: string) => `${Number(numero)}-${anio}`;
function fuentesDe(t: string): string[] {
  const s: string[] = [];
  for (const m of t.matchAll(/(\d{1,5})-(20\d\d)[-/ ]*(?:TC[EP])/g)) s.push(`R ${enClave(m[1], m[2])}`);
  for (const m of t.matchAll(/(\d{1,4})-(20\d\d)\/O(?:SC|EC)E/g)) s.push(`P ${enClave(m[1], m[2])}`);
  for (const m of t.matchAll(/Pronunciamientos? (?:N° )?0*(\d{1,4})-(20\d\d)/g)) s.push(`P ${enClave(m[1], m[2])}`);
  for (const m of t.matchAll(/Opini[óo]n\w* (?:N° )?D?0*(\d{1,6})-(20\d\d)/g)) s.push(`O ${enClave(m[1], m[2])}`);
  return [...new Set(s)];
}
const noEsta = (t: string) => fuentesDe(t).some((f) => FUERA_DE_LA_BIBLIOTECA.has(f));

const enFrases = (t: string) => t.split(/(?<=[a-záéíóúñ0-9)»%]\.)\s+(?=[A-ZÁÉÍÓÚÑ«¿])/).filter((f) => f.trim());

/** La frase con su «⟨nombre⟩», como se busca en la guía. */
const patrones = AJUSTES.map((a) => new RegExp(a.dice.split('⟨nombre⟩').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[A-ZÁÉÍÓÚÑ]\\S*(?: [A-ZÁÉÍÓÚÑ][^\\s,.]*)?')));
const usados = new Set<number>();
/** Lo que la fuente no dice, corregido o quitado. */
function ajustar(id: string, t: string): string {
  let s = t;
  AJUSTES.forEach((a, i) => {
    if (a.ficha !== id || !patrones[i].test(s)) return;
    usados.add(i);
    quita(a.ahora ? 'corregido' : 'la fuente no lo dice', a.dice);
    s = (a.entera ? a.ahora.replace(/^(?:\| |- )/, '') : s.replace(patrones[i], () => a.ahora)).replace(/\s+/g, ' ').trim();
  });
  return s;
}

/** Las frases que se pueden sostener. */
function firmes(t: string): string {
  return enFrases(t)
    .filter((f) => {
      const porque = SIN_COMPROBAR.test(f) ? 'sin comprobar' : noEsta(f) ? 'no está en la biblioteca' : '';
      if (porque) quita(porque, f);
      return !porque;
    })
    .join(' ')
    .trim();
}

function depurar(id: string, lineas: string[]): string {
  const salida: string[] = [];
  let fuera = false;
  let nivelFuera = 0;
  for (let i = 0; i < lineas.length; i++) {
    const cruda = lineas[i].trim().replace(/^>\s*/, '');
    if (!cruda || cruda === '---') continue;
    const h = /^(#{3,5})\s+(.*)$/.exec(cruda);
    if (h) {
      const nivel = h[1].length;
      if (fuera && nivel > nivelFuera) continue;
      const rotulo = limpiar(h[2]);
      fuera = APARTADO_DE_FORMATO.test(rotulo);
      nivelFuera = nivel;
      if (!fuera) salida.push(`${'#'.repeat(nivel + 1)} ${rotulo.replace(/^\d+\.\s*/, '')}`);
      continue;
    }
    if (fuera) continue;
    if (cruda.startsWith('|')) {
      if (/^\|[\s:|-]+\|$/.test(cruda)) continue;
      const partes = cruda.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(limpiar);
      // «N° | Supuesto | Criterio»: el número de fila no dice nada.
      const celdas = partes.length > 2 && /^(?:\d+|N°|#)$/.test(partes[0]) ? partes.slice(1) : partes;
      const encabezado = /^\|[\s:|-]+\|$/.test((lineas[i + 1] ?? '').trim());
      // Con dos columnas basta la flecha; con más, hace falta saber qué es cada una.
      if (encabezado) {
        if (celdas.length > 2) salida.push(`| ${celdas.join(' → ')}`);
        continue;
      }
      // La primera celda es el supuesto o la fuente: si no está en la biblioteca, sale la fila.
      if (noEsta(celdas[0]) && fuentesDe(celdas[0]).every((f) => FUERA_DE_LA_BIBLIOTECA.has(f))) {
        quita('no está en la biblioteca', celdas.join(' → '));
        continue;
      }
      const fila = ajustar(id, celdas.join(' → '));
      if (!fila) continue;
      const [supuesto, ...resto] = fila.split(' → ');
      const queda = resto.map(firmes);
      if (SIN_COMPROBAR.test(resto.join(' ')) && fuentesDe(supuesto).length) {
        quita('sin comprobar', fila);
        continue;
      }
      if (!queda.some((c) => c.length > 1)) continue;
      salida.push(`| ${[supuesto.replace(/^\d+\.\s*/, ''), ...queda].filter(Boolean).join(' → ')}`);
      continue;
    }
    const vineta = /^[-*]\s+|^\d+\.\s+/.exec(cruda)?.[0] ?? '';
    const t = limpiar(cruda.slice(vineta.length));
    if (DE_FORMATO.test(t)) {
      quita('formato', t);
      continue;
    }
    const resto = firmes(ajustar(id, t));
    if (resto.length < (t.length > 60 ? 40 : 1)) continue;
    salida.push(vineta ? `- ${resto}` : resto);
  }
  // Un rótulo que se quedó sin nada debajo no dice nada.
  return salida
    .filter((l, i) => !(/^#{4,6} /.test(l) && (i === salida.length - 1 || /^#{4,6} /.test(salida[i + 1]) && salida[i + 1].match(/^#+/)![0].length <= l.match(/^#+/)![0].length)))
    .join('\n');
}

function main() {
  const guia = process.argv[2];
  if (!guia) throw new Error('Falta la ruta de la guía (.md).');
  const lineas = readFileSync(guia, 'utf8').split(/\r?\n/);
  const titulos = lineas.flatMap((l, i) => (/^## /.test(l) ? [{ i, t: l.slice(3).replace(/‑/g, '-') }] : []));
  const primera = titulos.findIndex((x) => x.t.startsWith(FICHAS[0][0]));
  const fichas = FICHAS.map(([desde, id, etapa, titulo], k) => {
    const aqui = titulos[primera + k];
    if (!aqui?.t.startsWith(desde)) throw new Error(`Se esperaba «${desde}» y la guía dice «${aqui?.t}»`);
    const texto = depurar(id, lineas.slice(aqui.i + 1, titulos[primera + k + 1]?.i ?? lineas.length));
    return { etapa, id, titulo, texto, resoluciones: [...new Set([...texto.matchAll(/(\d{2,5}-20\d\d-TC[EP](?:-S\d+)?)/g)].map((m) => m[1]))] };
  });
  let total = 0;
  for (const f of fichas) {
    const filas = (f.texto.match(/^\| /gm) ?? []).length;
    total += f.texto.length;
    console.log(`${f.etapa.padEnd(13)} ${f.id.padEnd(38)} ${String(f.texto.length).padStart(6)} caracteres · ${filas} supuestos · ${f.resoluciones.length} resoluciones`);
    if (f.texto.length < 3000 || filas < 5) throw new Error(`${f.id}: ficha sospechosamente corta`);
    if (/https?:|\]\(/.test(f.texto)) throw new Error(`${f.id}: quedó un enlace`);
  }
  const sinUsar = AJUSTES.filter((_, i) => !usados.has(i));
  if (sinUsar.length) throw new Error(`Ajustes que no encontraron su frase:\n${sinUsar.map((a) => `  ${a.ficha}: ${a.dice}`).join('\n')}`);
  console.log(`\n${fichas.length} fichas · ${total.toLocaleString('es-PE')} caracteres · ${quitado.length} frases quitadas o corregidas`);
  if (process.argv.includes('--quitado')) console.log(quitado.join('\n'));

  writeFileSync(
    DESTINO,
    `/**
 * GENERADO por scripts/generar-fichas-de-ofertas.ts. No editar a mano.
 *
 * Guía maestra de evaluación de ofertas de César (30/12/2026): los supuestos
 * de cada requisito y factor, con su resultado.
 */
export interface FichaDeOfertas {
  etapa: 'admision' | 'calificacion' | 'evaluacion';
  id: string;
  titulo: string;
  texto: string;
  resoluciones: string[];
}

export const FICHAS_DE_OFERTAS: FichaDeOfertas[] = ${JSON.stringify(fichas.filter((f) => f.etapa !== 'final'), null, 2)};
`.replace(/\n/g, '\r\n'),
    'utf8',
  );
}

main();
