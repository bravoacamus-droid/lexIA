#!/usr/bin/env tsx
/**
 * Consultoría de obra y obras: qué se encarga y qué dice ya el nombre del
 * proyecto (v5 de César, 15/12/2026). Con nombres inventados. Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/encargo-de-consultoria.ts
 */
import { clasificar } from '../../src/lib/generadores/clasificar';
import { claseDeLaObra, cuiEn, detectarEncargo, partirDenominacion, preguntaDelEncargo, ubicacionEn, type Encargo } from '../../src/lib/generadores/consultoria-de-obra';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { normalizarRespuestas, seccionVisible } from '../../src/lib/generadores/ensamblador';
import { loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { decidirPorNaturaleza } from '../../src/lib/generadores/naturaleza';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { tipoPorId } from '../../src/lib/generadores/rutas';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) { fallas++; if (extra !== undefined) console.log('   ', JSON.stringify(extra)); }
};

console.log('— Qué se encarga —');
const CASOS: Array<[string, Encargo | null, string?]> = [
  ['Supervisión de la ejecución de la obra: Mejoramiento del servicio educativo de la I.E. N° 100 de Villa Ejemplo', 'supervision_obra'],
  ['SERVICIO DE CONSULTORÍA DE OBRA PARA LA SUPERVISIÓN DE LA OBRA "CREACIÓN DEL PARQUE CENTRAL DE VILLA EJEMPLO"', 'supervision_obra'],
  ['Supervisión del mejoramiento de pistas y veredas de Villa Ejemplo', 'supervision_obra'],
  ['Supervisión de la construcción del puente Ejemplo', 'supervision_obra'],
  ['Supervisión de la elaboración del expediente técnico de la obra: Construcción del puente Ejemplo', 'supervision_expediente'],
  ['Supervisión de la elaboración del expediente técnico y ejecución de la obra Mejoramiento del mercado de Villa Ejemplo', 'supervision_diseno_construccion'],
  ['Supervisión de la elaboración del expediente técnico definitivo (EDI) y supervisión de la ejecución de obra del proyecto Mejoramiento de la Av. Ejemplo', 'supervision_diseno_construccion'],
  ['Consultoría de obra para el estudio definitivo del proyecto Mejoramiento de la carretera Uno - Dos', 'expediente'],
  ['Consultoría para la supervisión para la reconstrucción de la carretera Uno - Dos', 'supervision_obra'],
  ['Supervisión del diseño y construcción del hospital de Villa Ejemplo', 'supervision_diseno_construccion'],
  ['Elaboración del expediente técnico del proyecto Ampliación del puesto de salud de Villa Ejemplo', 'expediente'],
  ['Consultoría de obra para la formulación del expediente técnico: Mejoramiento de la carretera Uno - Dos', 'expediente'],
  ['Formulación del estudio de preinversión a nivel de perfil del servicio de riego de Villa Ejemplo', 'formulacion'],
  ['Elaboración de la ficha técnica estándar del proyecto Mejoramiento del servicio de agua potable de Villa Ejemplo', 'formulacion'],
  ['Formulación y evaluación de la inversión y elaboración del expediente técnico del centro de salud de Villa Ejemplo', 'formulacion_diseno'],
  ['Elaboración del expediente técnico y ejecución de la obra del mercado', null],
  ['Consultoría de obra para el puente de Villa Ejemplo', null],
  ['Consultoría de obra para el puente de Villa Ejemplo', 'expediente', 'Necesitamos elaborar el expediente técnico del puente.'],
  ['Consultoría de obra para el puente de Villa Ejemplo', null, 'La obra ya cuenta con expediente técnico aprobado.'],
  ['Consultoría de obra para el puente de Villa Ejemplo', 'supervision_obra', 'Se requiere supervisar la ejecución; el expediente técnico está aprobado.'],
  ['Consultoría de obra para el puente de Villa Ejemplo', null, '¿Qué se diseñará o supervisará y cuál es la inversión vinculada?: el puente'],
];
for (const [d, espera, relato] of CASOS) {
  const e = detectarEncargo(d, relato);
  ok(e === espera, `${espera ?? 'no lo dice: se pregunta'} ← ${d}${relato ? ` · ${relato}` : ''}`.slice(0, 170), e);
}

console.log('\n— El asistente —');
const va = (t: string, objeto: string | null, tipo: string | null) => { const c = clasificar(t, { via: 'seleccion' }); ok(c.objeto === objeto && c.tipo === tipo, `${objeto} ${tipo ?? '(se elige)'} ← ${t}`, c); };
va('Supervisión de la ejecución de la obra Mejoramiento de pistas y veredas', 'consultoria_obra', 'P10');
va('Mejoramiento del servicio educativo de la institución educativa N° 100', 'obras', null);
va('Mejoramiento de la carretera Uno - Dos, con expediente técnico aprobado', 'obras', 'P11');
va('Elaboración del expediente técnico y ejecución de la obra del mercado', 'obras', 'P12');
va('Elaboración del expediente técnico del mercado', 'consultoria_obra', 'P10');
va('Mejoramiento del servicio de internet de la sede', 'servicios', 'P05');
va('Instalación de cortinas en la biblioteca de la sede', 'obras', null);
va('Adquisición de retroexcavadora para la oficina de supervisión de obras', 'bienes', 'P01');
va('Servicio de limpieza del hospital', 'servicios', 'P05');
va('Consultoría para el diagnóstico de procesos', 'consultoria', 'P09');
ok(clasificar('Elaboración del expediente técnico del mercado', { via: 'menor' }).tipo === 'M04', 'De hasta 8 UIT sigue siendo la consultoría menor');
const p10 = tipoPorId('P10')!;
ok(/liquidación/.test(preguntaDelEncargo(p10, 'Supervisión de la obra del puente').pregunta) && preguntaDelEncargo(p10, 'Consultoría').pregunta === p10.pregunta, 'La pregunta es la de su encargo');

console.log('\n— El proyecto —');
const pr = (t: string) => partirDenominacion(t).proyecto;
ok(pr('Supervisión de la obra: "Mejoramiento del servicio de agua potable de Villa Ejemplo", con CUI N° 2123456') === 'Mejoramiento del servicio de agua potable de Villa Ejemplo', 'Nombre sin comillas ni CUI', pr('Supervisión de la obra: "Mejoramiento del servicio de agua potable de Villa Ejemplo", con CUI N° 2123456'));
ok(pr('Supervisión de la construcción del puente Ejemplo') === null, 'Una obra sin nombre propio no se inventa', pr('Supervisión de la construcción del puente Ejemplo'));
ok(cuiEn('CUI N° 2123456, según ficha. CUI 2123456') === '2123456' && cuiEn('CUI 2123456 y CUI 2999999') === null, 'El CUI, si es uno solo');
ok(ubicacionEn('Queda en el distrito de Villa Ejemplo, provincia de San Ejemplo, departamento de La Prueba. Dura 5 meses') === 'distrito de Villa Ejemplo, provincia de San Ejemplo, departamento de La Prueba', 'La ubicación completa', ubicacionEn('Queda en el distrito de Villa Ejemplo, provincia de San Ejemplo, departamento de La Prueba. Dura 5 meses'));
ok(ubicacionEn('DEL DISTRITO DE VILLA EJEMPLO - PROVINCIA DE EJEMPLO - DEPARTAMENTO DE PRUEBA') === 'distrito de VILLA EJEMPLO, provincia de EJEMPLO, departamento de PRUEBA', 'En mayúsculas y con guiones', ubicacionEn('DEL DISTRITO DE VILLA EJEMPLO - PROVINCIA DE EJEMPLO - DEPARTAMENTO DE PRUEBA'));
ok(ubicacionEn('distrito de Villa Ejemplo, provincia de Ejemplo, departamento de Prueba CUI N° 2123456')?.endsWith('de Prueba'), 'Sin arrastrar el CUI');
ok(ubicacionEn('distrito de Villa Ejemplo') === null, 'A medias no: falta la provincia');
const cl = (t: string) => { const c = claseDeLaObra(t); return c && [c.especialidad, c.subespecialidad, c.tipologia]; };
ok(JSON.stringify(cl('Mejoramiento del servicio de educación primaria de la I.E. N° 100')) === '["Edificaciones y afines","Edificación educativa","Edificación para educación básica"]', 'Escuela primaria: los tres datos', cl('Mejoramiento del servicio de educación primaria de la I.E. N° 100'));
ok(cl('Creación de calles adoquinadas con adoquín en Villa Ejemplo')?.[1] === 'Obras rurales', 'El nombre oficial, sin nuestro paréntesis', cl('Creación de calles adoquinadas con adoquín en Villa Ejemplo'));
ok(cl('Mejoramiento del camino vecinal Uno - Dos')?.[1] === null && /50 vehículos/.test(claseDeLaObra('Mejoramiento del camino vecinal Uno - Dos')!.motivo), 'Camino vecinal: depende del tráfico, no se decide');
ok(/10 metros/.test(claseDeLaObra('Construcción del puente Ejemplo')!.motivo), 'Puente: avisa del límite de 10 metros');
ok(cl('Mejoramiento de la Av. Ejemplo')?.[1] === 'Vías urbanas' && cl('Creación del servicio de suministro eléctrico domiciliario')?.[1] === 'Infraestructura para energía eléctrica' && cl('Mejoramiento de los servicios educativos de Villa Ejemplo')?.[1] === 'Edificación educativa', 'Avenida, suministro eléctrico y servicios educativos');
ok(cl('Mejoramiento de agua potable y de pistas y veredas') === null, 'Dos especialidades: decide la Entidad');
ok(cl('Mejoramiento del servicio de agua potable y alcantarillado')?.[1] === null, 'Una especialidad con dos subespecialidades: solo la primera', cl('Mejoramiento del servicio de agua potable y alcantarillado'));

console.log('\n— En el documento —');
const P = obtenerPlantilla('ps-consultoria-obras')!;
const propone = (id: string, d: string, relato = '', previas: Record<string, unknown> = {}) => {
  const p = obtenerPlantilla(id)!;
  return Object.fromEntries(loEvidente(p, normalizarRespuestas(previas, d, p), { denominacion: d, relato }).map((e) => [e.campo, e.filas ? e.filas[0].slice(1).join(' · ') : e.valor])) as Record<string, string | undefined>;
};
const S = 'Supervisión de la ejecución de la obra: Mejoramiento de pistas y veredas de Villa Ejemplo';
{
  const r = propone('ps-consultoria-obras', S, 'CUI 2123456');
  ok(r.tipo_consultoria === 'supervision_obra' && r.sistema_entrega === 'no_aplica' && r.modalidad_pago === 'tarifas' && /siete/.test(r.plazo_responsabilidad ?? ''), 'Supervisión de obra: «No aplica», tarifas y siete años', r);
  ok(/^Mejoramiento de pistas/.test(r.nombre_proyecto ?? '') && r.cui === '2123456' && r.subespecialidad === 'Vías urbanas' && r.objeto_experiencia === 'supervisión de ejecución de obras' && r.forma_contratacion === 'item_unico', 'Y la ficha del proyecto', r);
  ok(r.especialidades === 'Viales, puertos y afines · Vías urbanas', 'El cuadro de la experiencia, con la misma especialidad', r.especialidades);
  ok(propone('ps-consultoria-obras', S, 'Dura 180 días calendario.').plazo_servicio === '180', '«Dura 180 días» también es el plazo');
  ok(!/incluir la siguiente/i.test(JSON.stringify(P.secciones.flatMap((s) => (s.subsecciones ?? []).map((x) => x.titulo)))), 'Ningún subtítulo es una indicación para llenar el formato');
  ok(propone('ps-consultoria-obras', S, 'Incluye la liquidación de la obra.').modalidad_pago === 'esquema_mixto', 'Con liquidación: esquema mixto');
  ok(propone('ps-consultoria-obras', S, 'No incluye la liquidación.').modalidad_pago === 'tarifas' && propone('ps-consultoria-obras', S, '¿La supervisión comprenderá la liquidación y cuál es el calendario?: aún no').modalidad_pago === 'tarifas', 'Sin ella, o solo en la pregunta: tarifas');
}
{
  const e = propone('ps-consultoria-obras', 'Elaboración del expediente técnico: Ampliación del puesto de salud de Villa Ejemplo');
  ok(e.sistema_entrega === 'solo_formulacion' && /tres/.test(e.plazo_responsabilidad ?? '') && e.modalidad_pago === undefined, 'Expediente técnico: su sistema y tres años', e);
  const fd = propone('ps-consultoria-obras', 'Formulación y evaluación del proyecto y elaboración del expediente técnico: Ampliación del puesto de salud de Villa Ejemplo');
  ok(fd.sistema_entrega === 'formulacion_diseno' && /formulación.*expedientes/.test(fd.objeto_experiencia ?? ''), 'Formulación y diseño: el sistema que faltaba', fd);
  const manda = propone('ps-consultoria-obras', S, '', { opciones: { tipo_consultoria: 'supervision_expediente' } });
  ok(manda.tipo_consultoria === undefined && /expediente técnico/.test(manda.objeto_experiencia ?? '') && manda.plazo_responsabilidad === undefined, 'Lo que la persona eligió manda sobre el nombre', manda);
  const o = propone('ps-obras-solo-construccion', 'Mejoramiento de pistas y veredas de Villa Ejemplo');
  ok(/Vías urbanas/.test(o.especialidades ?? '') && o.tipo_consultoria === undefined, 'En una obra también se propone la especialidad', o);
  ok(Object.keys(propone('ps-servicios-general', S)).every((k) => !/especialidad|proyecto|cui/.test(k)), 'En otros formatos no cambia nada');
}
{
  const d = (e: Encargo) => decidirPorNaturaleza(P, '', e).condiciones;
  ok(d('expediente').tiene_criterios_diseno?.valor === true && d('supervision_obra').tiene_criterios_diseno?.valor === false && d('supervision_obra').tiene_partidas?.valor === false, 'Los criterios de diseño, solo al diseñar; las partidas viales, nunca');
  ok(decidirPorNaturaleza(obtenerPlantilla('ps-servicios-general')!, '', 'expediente').naturalezas.length === 0, 'Solo en consultoría de obras');
  const incentivo = P.secciones.flatMap((s) => s.subsecciones ?? []).find((s) => s.id === 'incentivos')!.subsecciones!.find((s) => s.id === 'incentivo_respuesta')!;
  const ve = (t: string) => seccionVisible(incentivo, normalizarRespuestas({ opciones: { tipo_consultoria: t } }, 'x', P));
  ok(ve('supervision_obra') && ve('supervision_expediente') && !ve('expediente') && !ve('formulacion'), 'El incentivo por respuesta rápida, solo en supervisión');
  const avisos = (titulo: string, opciones: Record<string, string>) => controlesDelDocumento(P, normalizarRespuestas({ opciones }, titulo, P), `# REQUERIMIENTO\n\n**${titulo}**\n\n## 1. FINALIDAD`, () => false).filter((a) => a.validacion === 'minimos_de_ley').map((a) => a.bloque);
  ok(avisos(S, { tipo_consultoria: 'supervision_obra', sistema_entrega: 'solo_formulacion' }).includes('sistema_entrega'), 'Avisa si a una supervisión se le puso sistema de entrega');
  ok(avisos(S, { tipo_consultoria: 'expediente', sistema_entrega: 'solo_formulacion' }).includes('tipo_consultoria'), 'Y si el nombre y el servicio elegido no coinciden');
  ok(avisos(S, { tipo_consultoria: 'supervision_obra', sistema_entrega: 'no_aplica', modalidad_pago: 'tarifas' }).length === 0, 'Bien elegido: sin avisos', avisos(S, { tipo_consultoria: 'supervision_obra', sistema_entrega: 'no_aplica', modalidad_pago: 'tarifas' }));
}

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);
