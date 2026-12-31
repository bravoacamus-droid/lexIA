/**
 * Las fichas de la guía de ofertas de César llegan al requisito que les toca.
 *
 * Sin red, sin base y sin IA. Los nombres son los que salieron de Bases
 * reales en las evaluaciones guardadas (consulta del 11/12/2026); los del
 * Vaso de Leche y los medicamentos, de las bases estándar.
 *
 *   npx tsx scripts/pruebas/fichas-de-ofertas.ts
 */
import { capitulosDe, CORRECCIONES, matricesParaEtapa } from '../../src/lib/evaluacion/fichas-de-ofertas';
import { FICHAS_DE_OFERTAS as MATRICES } from '../../src/lib/evaluacion/fichas-de-ofertas.generado';
import { FUERA_DE_LA_BIBLIOTECA } from '../fichas-de-ofertas.ajustes';
import { criteriosParaEtapa } from '../../src/lib/evaluacion/motor';
import { sinReglasDeConsorcio, type IdentificacionPostor } from '../../src/lib/evaluacion/identificacion';
import { entrevistaParaElComite } from '../../src/lib/evaluacion/factores';
import type { Etapa, FichaRequisito } from '../../src/lib/evaluacion/etapas';

let fallos = 0;
const ok = (cond: boolean, texto: string, detalle = '') => {
  console.log(`${cond ? '✅' : '❌'} ${texto}${!cond && detalle ? ` — ${detalle}` : ''}`);
  if (!cond) fallos++;
};

const CASOS: Array<[Etapa, string, string, string[], string?]> = [
  // Admisión
  ['admision', 'declaracion_jurada_datos_postor', 'Declaración jurada de datos del postor', ['dj_datos_postor']],
  ['admision', 'pacto_de_integridad', 'Pacto de integridad', ['pacto_integridad']],
  ['admision', 'documento_representacion', 'Documento que acredite la representación de quien suscribe las ofertas (vigencia de poder, DNI)', ['representacion']],
  ['admision', 'promesa_de_consorcio', 'Promesa de consorcio con firmas digitales o legalizadas', ['promesa_consorcio']],
  ['admision', 'documentacion_desafectacion_impedimento', 'Documentación que acredite la desafectación del impedimento', ['desafectacion_impedimento']],
  // El Anexo N° 3 no tiene capítulo en el 22: no debe recibir el de otro.
  ['admision', 'declaracion_jurada_veracidad_impedimentos', 'Declaración jurada de veracidad de documentos e información y no tener impedimentos para contratar', []],
  ['admision', 'folletos_catalogo_especificaciones', 'Folletos y/o instructivos y/o catálogo y/o brochures y/o manuales de operación', ['acreditacion_tecnica_bien']],
  ['admision', 'anexo_a_especificaciones_tecnicas', 'Anexo A debidamente llenado especificando marca y modelo', ['acreditacion_tecnica_bien']],
  ['admision', 'precio_oferta', 'Precio de la oferta', ['anexo_6_bienes']],
  ['admision', 'declaracion_exoneracion_igv', 'Declaración jurada de cumplimiento de condiciones para la aplicación de la exoneración del IGV', ['exoneracion_igv']],
  ['admision', 'muestras', 'Presentación de muestras del producto', ['muestras']],
  // Vaso de Leche
  ['admision', 'registro_sanitario', 'Copia del Registro Sanitario vigente del producto ofertado, expedido por la DIGESA', ['registro_sanitario']],
  ['admision', 'haccp', 'Copia de la Resolución Directoral vigente que otorga la Validación Técnica Oficial del Plan HACCP', ['haccp']],
  ['admision', 'certificado_planta', 'Certificado Técnico Productivo de Planta vigente emitido por entidad acreditada por INACAL', ['certificado_planta']],
  ['admision', 'saneamiento', 'Copia del certificado de saneamiento ambiental (desinfección, desinsectación y desratización)', ['saneamiento_ambiental']],
  ['admision', 'hato_libre', 'Certificado de hato oficialmente libre de brucelosis y tuberculosis', ['leche_cruda']],
  ['admision', 'sanitarios', 'Registro Sanitario y Validación Técnica Oficial del Plan HACCP', ['registro_sanitario', 'haccp']],
  // Medicamentos: el renglón no dice DIGEMID, el numeral sí.
  ['admision', 'registro_sanitario', 'Copia simple del Registro Sanitario', ['medicamentos_dispositivos'], 'Registro Sanitario vigente otorgado por la DIGEMID'],
  ['admision', 'bpm', 'Certificado de Buenas Prácticas de Manufactura (BPM)', ['medicamentos_dispositivos']],
  // Calificación
  ['calificacion', 'autorizacion_sucamec', 'Autorización SUCAMEC', ['habilitacion']],
  ['calificacion', 'capacidad_legal', 'A. Capacidad Legal: Autorización vigente del Ministerio de Transportes y Comunicaciones', ['habilitacion']],
  ['calificacion', 'experiencia_del_postor', 'Monto facturado acumulado equivalente a S/ 500,000.00 por la contratación de servicios iguales', ['experiencia_postor']],
  ['calificacion', 'experiencia_postor_especialidad', 'Acreditar un monto facturado acumulado equivalente a S/ 7,014,178.41 en la ejecución de obras', ['experiencia_postor']],
  ['calificacion', 'experiencia_personal_clave', 'Residente de Obra: experiencia mínima de 24 meses como Residente, Supervisor, Inspector', ['experiencia_personal_clave']],
  ['calificacion', 'experiencia_personal_soldadura', 'Experiencia de tres Especialistas en Soldadura', ['experiencia_personal_clave']],
  ['calificacion', 'calificacion_personal_clave', 'Título Profesional de Ingeniería Civil o Ingeniería Agrícola para Residente de Obra', ['formacion_academica']],
  ['calificacion', 'especialistas_soldadura_capacitacion', 'Capacitación de los Tres Especialistas en Soldadura', ['capacitacion_personal_clave']],
  ['calificacion', 'equipamiento_estrategico', 'Excavadora sobre orugas 115-165 HP (cantidad: 01); Volquete 15 m3 (cantidad: 01)', ['equipamiento']],
  ['calificacion', 'infraestructura_estrategica', 'Contar con 02 locales de coordinación y operación en el lugar de la prestación', ['infraestructura']],
  ['calificacion', 'participacion_consorcio_mayor_experiencia', 'Porcentaje mínimo de participación en la ejecución del contrato del integrante con mayor experiencia', []],
  // Evaluación
  ['evaluacion', 'experiencia_adicional_postor', 'A. Experiencia adicional del postor en la especialidad', ['experiencia_adicional_postor']],
  ['evaluacion', 'experiencia_adicional_personal_clave', 'B.1 Experiencia adicional del personal clave (02 agentes de vigilancia privada)', ['experiencia_adicional_personal']],
  ['evaluacion', 'capacitacion_personal_entidad', 'E. CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE', ['capacitacion_entidad']],
  ['evaluacion', 'capacitacion_personal_clave', 'C. Capacitación del personal clave', ['capacitacion_personal_clave_factor']],
  ['evaluacion', 'capacitaciones_postor', 'Capacitaciones del postor', ['capacitaciones_postor']],
  ['evaluacion', 'gestion_calidad', 'I. GESTIÓN DE CALIDAD', ['sistema_gestion_calidad']],
  ['evaluacion', 'sistema_gestion_calidad', 'G. SISTEMA DE GESTIÓN DE LA CALIDAD', ['sistema_gestion_calidad']],
  ['evaluacion', 'integridad_contratacion_publica', 'D. Integridad en la contratación pública', ['integridad']],
  ['evaluacion', 'mejora_plazo_implementacion', 'D. Mejoras a los términos de referencia - Mejora 1: Reducción del plazo de implementación', ['mejoras']],
  ['evaluacion', 'mejora_repuestos', 'D. Mejoras a los términos de referencia - Mejora 2: Menor tiempo de reposición', ['mejoras']],
  ['evaluacion', 'plazo_de_entrega', 'B. PLAZO DE ENTREGA', ['plazo_entrega']],
  ['evaluacion', 'plazo_prestacion', 'Plazo de prestación del servicio', ['plazo_prestacion']],
  ['evaluacion', 'sostenibilidad_social', 'C. SOSTENIBILIDAD SOCIAL', ['sostenibilidad_social']],
  ['evaluacion', 'gestion_procura', 'I. Gestión de procura', ['gestion_procura']],
  ['evaluacion', 'gestion_riesgos', 'H. Gestión de riesgos', ['gestion_riesgos']],
  ['evaluacion', 'valores_nutricionales', 'Valores nutricionales', ['valores_nutricionales']],
  ['evaluacion', 'componentes', 'Porcentajes de componentes nacionales', ['componentes_nacionales']],
  ['evaluacion', 'preferencia', 'Preferencia de los consumidores beneficiarios', ['preferencia_consumidores']],
  ['evaluacion', 'entrevista', 'Entrevista', ['entrevista']],
  ['evaluacion', 'casos', 'Resolución de casos prácticos por escrito', ['casos_practicos']],
  ['evaluacion', 'oferta_economica', 'Oferta económica (Anexo N° 6)', ['anexo_6_economica']],
  ['evaluacion', 'desempeno', 'Desempeño del proveedor', []],
];

console.log('── Cada requisito, con su capítulo ──');
for (const [etapa, id, requisito, esperado, reglaBases] of CASOS) {
  const r = capitulosDe(etapa, { id, requisito, reglaBases: reglaBases ?? '' });
  ok(JSON.stringify(r) === JSON.stringify(esperado), `${etapa}: ${requisito.slice(0, 80)} → ${esperado.join(' + ') || 'ninguno'}`, `dio ${r.join(' + ') || 'ninguno'}`);
}

console.log('\n── Los datos ──');
ok(MATRICES.length === 56, `56 fichas (${MATRICES.length})`);
ok(MATRICES.every((m) => m.texto.length > 4000), 'ningún capítulo quedó vacío o cortado');
const usados = new Set(CASOS.flatMap((c) => c[3]));
const sinCaso = MATRICES.filter((m) => !usados.has(m.id)).map((m) => m.id);
console.log(`   sin caso en esta prueba: ${sinCaso.join(', ')}`);
// Cada capítulo tiene que ser alcanzable por su propio título.
const perdidos = MATRICES.filter((m) => !capitulosDe(m.etapa, { id: m.id, requisito: m.titulo }).includes(m.id)).map((m) => m.id);
ok(perdidos.length === 0, 'todos los capítulos se alcanzan por su título', perdidos.join(', '));
const sinVerificar = MATRICES.filter((m) => /pendientes? de cotejo|sin confirmaci[óo]n en|los adjuntos/i.test(m.texto)).map((m) => m.id);
ok(sinVerificar.length === 0, 'no quedan frases que la guía marca sin verificar', sinVerificar.join(', '));
const claves = (t: string) => [...t.matchAll(/(\d{1,5})-(20\d\d)-TC[EP]/g)].map((m) => `R ${Number(m[1])}-${m[2]}`).concat([...t.matchAll(/(\d{1,4})-(20\d\d)\/O[SE]CE-D/g)].map((m) => `P ${Number(m[1])}-${m[2]}`));
const ajenas = MATRICES.flatMap((m) => claves(m.texto).filter((k) => FUERA_DE_LA_BIBLIOTECA.has(k)).map((k) => `${m.id}: ${k}`));
ok(ajenas.length === 0, 'ninguna cita una fuente que no está en la biblioteca', ajenas.join(', '));
ok(MATRICES.every((m) => !/https?:|\]\(|\*\*|Salida para|no (?:corrobor|identifiqu|encontr)[ée](?!\w)/.test(m.texto)), 'sin enlaces, sin el formato de salida y sin lo que la guía no comprobó');
const de = (id: string) => MATRICES.find((m) => m.id === id)!.texto;
ok(!/consideró insuficientes/.test(de('desafectacion_impedimento')) && /voto en discordia/.test(de('desafectacion_impedimento')), 'lo que dijo un voto en discordia no se presenta como criterio de la Sala');
ok(/no se trata como subsanable/.test(de('saneamiento_ambiental')), 'lo que la Sala no tuvo por subsanable quedó corregido');

console.log('\n── Lo que César respondió después manda ──');
for (const c of CORRECCIONES) ok(MATRICES.some((m) => m.id === c.id && m.texto.includes(c.dice)), `la frase a corregir sigue en «${c.id}»`, c.dice);
const cal = matricesParaEtapa('calificacion', [
  { id: 'equipamiento_estrategico', requisito: 'Equipamiento estratégico', reglaBases: '' },
  { id: 'infraestructura_estrategica', requisito: 'Infraestructura estratégica', reglaBases: '' },
  { id: 'formacion_academica_personal_clave', requisito: 'Formación académica del personal clave', reglaBases: '' },
]);
ok(!/Puede subsanarse[^.]*copia ilegible/i.test(cal) && !/aportar una copia legible/i.test(cal), 'la copia ilegible no se presenta como subsanable sin más en calificación');
ok(/Posición 1: Se subsana[^]*9547-2026-TCP-S2[^]*Posición 2: No se subsana[^]*8070-2026-TCP-S3/.test(cal), 'van las dos posiciones, con sus resoluciones (César, 30/12/2026)');
ok(/compromiso de alquiler sin la firma de quien alquila[^.]*"no_cumple"/.test(cal) && /5119-2026-TCP-S1/.test(cal), 'el compromiso sin la firma de quien alquila no se subsana; la del postor es otra cosa');
ok(/corresponde descalificar → "no_cumple"/.test(cal), 'los estados de la guía van traducidos a los de la ficha');
ok(!/GARANTÍA COMERCIAL|Registro Sanitario vigente/i.test(cal), 'solo van los capítulos pedidos');
ok(matricesParaEtapa('evaluacion', [{ id: 'x', requisito: 'Desempeño del proveedor', reglaBases: '' }]) === '', 'sin capítulo, sin bloque');
const exp = matricesParaEtapa('evaluacion', [{ id: 'experiencia_adicional_postor', requisito: 'Experiencia adicional del postor en la especialidad', reglaBases: '' }]);
ok(/Restar el mínimo de calificación[^.]*requeriría una regla/.test(exp), 'experiencia adicional: coincide con la pregunta 9 (no se resta el mínimo)');

console.log('\n── Los casos de agosto, con el mismo emparejamiento ──');
const agosto = (etapa: Etapa, id: string, requisito: string) => [...criteriosParaEtapa(etapa, [{ id, requisito, reglaBases: '' }]).matchAll(/^### (.*)$/gm)].map((m) => m[1]);
ok(agosto('evaluacion', 'certificaciones_postor', 'Certificaciones adicionales del postor').length === 0, '«Certificaciones adicionales del postor» ya no recibe los de otro factor');
ok(/^Experiencia del postor/i.test(agosto('calificacion', 'x', 'Monto facturado acumulado equivalente a S/ 500,000.00')[0] ?? ''), '«Monto facturado acumulado» recibe los de experiencia del postor');
ok(/^Oferta econ/i.test(agosto('admision', 'precio_oferta', 'Precio de la oferta')[0] ?? ''), '«Precio de la oferta» recibe los de oferta económica');
ok(agosto('calificacion', 'participacion_consorcio', 'Condiciones del consorcio').length === 1, 'las condiciones del consorcio siguen con los de agosto');

console.log('\n── La entrevista no sale de la oferta ──');
const ficha = { id: 'entrevista', requisito: 'Entrevista', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'inventado', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', puntaje: 18, puntajeMaximo: 20 } as unknown as FichaRequisito;
const e = entrevistaParaElComite(ficha);
ok(e.puntaje === 0 && e.resultado === 'revision_humana', 'no conserva el puntaje que puso el modelo y queda para el comité');
ok(/hasta 20 puntos/.test(e.hallazgo) && /provisionales/.test(e.hallazgo), 'dice cuántos puntos faltan y que el orden es provisional');
ok(entrevistaParaElComite({ ...ficha, requisito: 'Garantía comercial' }).puntaje === 18, 'los demás factores no se tocan');

console.log('\n── Un postor individual no se descalifica por reglas de consorcio ──');
const arlett = { nombre: 'ARLETTCONS S.A.C.', ruc: '20602300201', esConsorcio: false, integrantes: [] } as unknown as IdentificacionPostor;
const deConsorcio = (requisito: string, resultado = 'no_cumple') => ({ ...ficha, id: 'c', requisito, resultado, hallazgo: 'LOGISTICA LUKI solo tiene 20 %', puntaje: undefined }) as unknown as FichaRequisito;
for (const r of ['Participación en consorcio', 'Condiciones para consorcio: Número máximo de consorciados (02)', 'D. Porcentaje mínimo de participación de cada consorciado', 'Promesa de consorcio con firmas digitales', 'D. Condiciones del consorcio']) {
  const x = sinReglasDeConsorcio(deConsorcio(r), arlett);
  ok(x.resultado === 'cumple' && /^No aplica/.test(x.hallazgo), `individual: «${r}» no aplica`);
}
ok(sinReglasDeConsorcio(deConsorcio('Participación en consorcio'), { ...arlett, esConsorcio: true }).resultado === 'no_cumple', 'en un consorcio la regla se mantiene');
ok(sinReglasDeConsorcio(deConsorcio('Participación en consorcio'), null).resultado === 'no_cumple', 'si no se pudo identificar al postor, no se toca');
ok(sinReglasDeConsorcio(deConsorcio('Experiencia del postor en la especialidad; en consorcio, cada integrante'), arlett).resultado === 'no_cumple', 'la experiencia del postor no se toca aunque nombre al consorcio');

const peor = matricesParaEtapa('evaluacion', MATRICES.filter((m) => m.etapa === 'evaluacion').slice(0, 9).map((m) => ({ id: m.id, requisito: m.titulo, reglaBases: '' })));
console.log(`\nTamaño con 9 factores: ${peor.length.toLocaleString('es-PE')} caracteres`);
console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\nFichas de la guía de ofertas: todo bien');
process.exit(fallos ? 1 : 0);
