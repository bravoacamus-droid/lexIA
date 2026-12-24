#!/usr/bin/env tsx
/**
 * Los dos formatos con operación y mantenimiento: la obra que el contratista
 * también opera, y la gestión de instalaciones (v5 de César, 15/12/2026;
 * artículos 129, 148, 149 y 158 del Reglamento). Con nombres inventados. Sin
 * base ni IA.
 *
 *   npx tsx scripts/pruebas/operacion-y-mantenimiento.ts
 */
import { clasificar } from '../../src/lib/generadores/clasificar';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { encargoDe, preguntaDelEncargo } from '../../src/lib/generadores/encargo';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { decidirPorNaturaleza } from '../../src/lib/generadores/naturaleza';
import { detectarEncargoDeInstalaciones } from '../../src/lib/generadores/operacion-y-mantenimiento';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import type { Seccion } from '../../src/lib/generadores/plantilla-tipos';
import { tipoPorId } from '../../src/lib/generadores/rutas';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) { fallas++; if (extra !== undefined) console.log('   ', JSON.stringify(extra)); }
};

console.log('— Cuándo se propone —');
const CASOS: Array<[string, string | null]> = [
  ['Diseño, construcción, operación y mantenimiento del hospital de Villa Ejemplo', 'P15'],
  ['Elaboración del expediente técnico, ejecución de la obra, operación y mantenimiento de la planta de tratamiento de Villa Ejemplo', 'P15'],
  ['Diseño y construcción del hospital de Villa Ejemplo', 'P12'],
  ['Servicio de gestión de instalaciones de la sede central', 'P16'],
  ['Servicio de operación y mantenimiento del hospital de Villa Ejemplo', 'P16'],
  ['Operación y mantenimiento de la planta de tratamiento de agua potable', 'P16'],
  ['Diseño de la gestión de instalaciones del centro cultural de Villa Ejemplo', 'P16'],
  ['Diseño y ejecución de la gestión de instalaciones de la sede central', 'P16'],
  ['Servicio de facility management para los locales de la Entidad', 'P16'],
  ['Elaboración del expediente técnico del hospital de Villa Ejemplo', 'P10'],
];
for (const [d, tipo] of CASOS) ok(clasificar(d, { via: 'seleccion' }).tipo === tipo, `${tipo}: ${d}`, clasificar(d, { via: 'seleccion' }));
for (const d of [
  'Servicio de mantenimiento preventivo y correctivo de ascensores',
  'Mantenimiento de equipos de aire acondicionado',
  'Servicio de operación y mantenimiento de la carretera Uno – Dos',
  'Mantenimiento rutinario de la vía vecinal Uno – Dos',
  'Capacitación en operación y mantenimiento de la planta de agua potable',
  'Adquisición de grupo electrógeno, incluida la capacitación en operación y mantenimiento',
  'Adquisición de un software de gestión de instalaciones',
  'Supervisión del servicio de operación y mantenimiento del hospital',
  'Mejoramiento de las instalaciones sanitarias del colegio',
  'Diseño y construcción del mercado, con capacitación en operación y mantenimiento',
]) {
  const t = clasificar(d, { via: 'seleccion' }).tipo;
  ok(t !== 'P15' && t !== 'P16', `ninguno de los dos: ${d}`, t);
}
ok(clasificar('Servicio de gestión de instalaciones de la sede central', { via: 'menor' }).tipo === 'M02', 'como contrato menor, el formato de servicios');

const ENCARGOS: Array<[string, string, string]> = [
  ['Servicio de gestión de instalaciones de la sede central', '', 'gestion'],
  ['Diseño de la gestión de instalaciones de la sede central', '', 'diseno_gestion'],
  ['Diseño y ejecución de la gestión de instalaciones de la sede central', '', 'diseno_y_gestion'],
  ['Gestión de instalaciones de la sede central, que incluye el diseño', '', 'diseno_y_gestion'],
  ['Gestión de instalaciones de la sede central, conforme al diseño de la gestión de instalaciones aprobado', '', 'gestion'],
  ['Gestión de instalaciones de la sede central', 'El contratista elaborará primero el diseño de la gestión de instalaciones.', 'diseno_y_gestion'],
  ['Gestión de instalaciones de la sede central', 'Ya contamos con el diseño de la gestión de instalaciones elaborado.', 'gestion'],
];
for (const [d, relato, e] of ENCARGOS) ok(detectarEncargoDeInstalaciones(d, relato) === e, `${e}: ${d}${relato && ` · ${relato}`}`, detectarEncargoDeInstalaciones(d, relato));
const p16 = tipoPorId('P16')!;
ok(/indisponibilidad/.test(preguntaDelEncargo(p16, ENCARGOS[0][0]).pregunta) && /Qué debe resolver el diseño/.test(preguntaDelEncargo(p16, ENCARGOS[1][0]).pregunta) && /transición/.test(preguntaDelEncargo(p16, ENCARGOS[2][0]).pregunta), 'la pregunta de César para cada caso');

console.log('— Los formatos —');
const O = obtenerPlantilla('ps-obras-con-operacion')!;
const I = obtenerPlantilla('ps-gestion-instalaciones')!;
const ids = (ss: Seccion[]): string[] => ss.flatMap((s) => [s.id, ...ids(s.subsecciones ?? [])]);
const datos = (p: typeof O) => {
  const vistos: string[] = [];
  const ver = (ss: Seccion[]) => ss.forEach((s) => (s.bloques.forEach((b) => ('id' in b ? vistos.push(b.id) : b.clase === 'parrafo' && vistos.push(...b.campos.map((c) => c.id)))), ver(s.subsecciones ?? [])));
  ver(p.secciones);
  return vistos;
};
const opciones = (p: typeof O) => new Set([...JSON.stringify(p.secciones).matchAll(/"visibleSi":\{"opcion":"(\w+)"/g)].map((m) => m[1]));
for (const [p, n, anexos] of [[O, 'obra', '[6,7,11,12,13]'], [I, 'instalaciones', '[1,11,12,16,19,20]']] as const) {
  const d = datos(p);
  ok(d.every((x, i) => d.indexOf(x) === i), `${n}: ningún dato se guarda dos veces con el mismo nombre`, d.filter((x, i) => d.indexOf(x) !== i));
  ok([...opciones(p)].every((x) => d.includes(x)), `${n}: ninguna condición mira una pregunta que ya no existe`, [...opciones(p)]);
  const citados = [...new Set([...JSON.stringify(p.secciones).matchAll(/Anexo N[°º] (\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  ok(JSON.stringify(citados) === anexos, `${n}: los anexos son los de sus bases`, citados);
  ok(['niveles_servicio', 'contrato_estandarizado', 'capacidad_economica', 'ratio_liquidez'].every((x) => ids(p.secciones).includes(x)), `${n}: niveles de servicio, contrato estandarizado y capacidad económica`);
}
ok(['periodo_operacion', 'devolucion_activo', 'entregables_operacion', 'certificacion_director'].every((x) => ids(O.secciones).includes(x)) && datos(O).includes('experiencia_monto_operacion'), 'obra: período, devolución del activo, entregables, director del proyecto y experiencia en operación');
ok(!/Sistema de Entrega de Diseño y Construcción/i.test(JSON.stringify(O)), 'obra: no queda el sistema de entrega de diseño y construcción');
ok(!/\bvial(?:es)?\b|\bvías?\b|\btramos?\b|transitab|carretera|encargo_vial/i.test(JSON.stringify(I.secciones)), 'instalaciones: no queda nada del mantenimiento vial', JSON.stringify(I.secciones).match(/.{30}(?:\bvial(?:es)?\b|\bvías?\b|\btramos?\b|transitab|carretera).{20}/gi));
ok(['situacion_actual', 'acceso_seguridad', 'transicion'].every((x) => ids(I.secciones).includes(x)) && datos(I).includes('inventario_activos'), 'instalaciones: situación actual, inventario, accesos y transición');
const experiencia = (p: typeof O) => { let s: Seccion | undefined; const ver = (ss: Seccion[]) => ss.forEach((x) => { if (x.id === 'experiencia_postor') s = x; ver(x.subsecciones ?? []); }); ver(p.secciones); return JSON.stringify(s); };
const V = obtenerPlantilla('ps-mantenimiento-vial')!;
ok(/quince/.test(experiencia(I)) && !/veinticinco/.test(experiencia(I)), 'instalaciones: quince años de experiencia del postor');
ok(/veinticinco/.test(experiencia(V)) && !/inventario_activos|encargo_instalaciones|capacidad_economica/.test(JSON.stringify(V)), 'el formato de mantenimiento vial no se toca');
const B = JSON.stringify(obtenerPlantilla('ps-obras-diseno-construccion'));
ok(/Anexo N° 19/.test(B) && !/operacion_mantenimiento|experiencia_monto_operacion/.test(B), 'el de diseño y construcción tampoco');

console.log('— El documento —');
type Extra = { redacciones?: Record<string, string>; tablas?: Record<string, string[][]>; campos?: Record<string, string>; opciones?: Record<string, string> };
function armar(p: typeof O, denominacion: string, relato = '', extra: Extra = {}) {
  const r = normalizarRespuestas(extra, denominacion, p);
  const n = decidirPorNaturaleza(p, denominacion, encargoDe(p, {}, denominacion, relato));
  for (const [id, d] of Object.entries(n.condiciones)) r.condiciones[id] = d.valor;
  for (const e of loEvidente(p, r, { denominacion, relato })) {
    if (e.destino === 'opciones') r.opciones[e.campo] = e.valor;
    else if (e.destino === 'tablas') r.tablas[e.campo] = e.filas!;
    else r.campos[e.campo] = e.valor;
  }
  const md = ensamblarRequerimiento(p, r, { cuantia: 90000000 }).markdown;
  return { r, n, md, avisos: controlesDelDocumento(p, r, `# REQUERIMIENTO\n**${denominacion}**\n\n# 1. FINALIDAD`, () => true).filter((a) => a.validacion === 'operacion_mantenimiento').map((a) => a.mensaje) };
}
const DONDE = 'En el distrito de Villa Ejemplo, provincia de Ejemplo, departamento de Ejemplo.';
const obra = armar(O, CASOS[0][0], DONDE, { campos: { periodo_operacion: 'diez (10) años' } });
ok(/Diseño, Construcción, Operación y Mantenimiento, de conformidad con el literal c\)/.test(obra.md) && /mantenimiento durante diez \(10\) años/.test(obra.md) && /antes de la recepción total de la obra/.test(obra.md), 'obra: sistema de entrega, período y diseño antes de la recepción');
ok(/Asimismo, para el componente de operación y mantenimiento/.test(obra.md) && obra.avisos.length === 0, 'obra: experiencia por componente, y sin avisos al empezar', obra.avisos);
ok(obra.n.preguntas.some((x) => /en qué estado se devolverá/.test(x)), 'obra: la pregunta de César');

const g = armar(I, 'Servicio de gestión de instalaciones: operación y mantenimiento de la sede central', `${DONDE} Por 24 meses.`);
ok(g.r.opciones.encargo_instalaciones === 'gestion' && g.r.opciones.alcance_gestion === 'operacion_y_mantenimiento' && g.r.opciones.sistema_entrega === 'gestion_instalaciones', 'gestión: encargo, alcance y sistema de entrega', g.r.opciones);
ok(g.r.campos.periodo_valorizacion === 'mensual' && /por valorizaciones mensuales/.test(g.r.campos.modalidad_pago_detalle ?? '') && /distrito de Villa Ejemplo/.test(JSON.stringify(g.r.tablas.datos_instalacion)), 'gestión: valorización mensual y ubicación', g.r.campos);
ok(!g.r.opciones.modalidad_pago && g.avisos.length === 0, 'gestión: la modalidad de pago la decide la estrategia, y sin avisos', g.avisos);
ok(!/NEC4/.test(g.md) && /NEC4 Facilities/.test(armar(I, 'Gestión de instalaciones de la sede central con contrato estandarizado NEC4').md) && /contrato estandarizado/i.test(obra.md), 'el contrato estandarizado, en instalaciones, solo si se menciona');
const dis = armar(I, 'Diseño de la gestión de instalaciones de la sede central', 'Por 90 días calendario.');
ok(dis.r.opciones.sistema_entrega === 'diseno_operacion' && dis.r.opciones.modalidad_pago === 'suma_alzada' && !dis.r.opciones.alcance_gestion && !/periodo de valorización es/.test(dis.md) && dis.avisos.length === 0, 'solo diseño: por entregable, sin valorizaciones ni alcance de la prestación', [dis.r.opciones, dis.avisos]);
ok(dis.n.pautas.some((x) => /No se le pide al contratista operar/.test(x)) && !/Transición del diseño/i.test(dis.md), 'solo diseño: la redacción no pide operar ni aparece la transición');
const dos = armar(I, 'Diseño y ejecución de la gestión de instalaciones de la sede central');
ok(dos.r.opciones.sistema_entrega === 'gestion_con_diseno' && /Transición del diseño a la prestación/i.test(dos.md), 'los dos: sistema de entrega con diseño y su transición', dos.r.opciones);
ok(encargoDe(I, {}, 'Servicio de limpieza') === null && !armar(I, 'Servicio de limpieza').r.opciones.encargo_instalaciones, 'si el nombre no lo dice, no elige por su cuenta');

console.log('— Avisos —');
const avisa = (p: typeof O, d: string, re: RegExp, t: string, extra: Extra) => { const a = armar(p, d, '', extra).avisos; ok(a.some((x) => re.test(x)), t, a); };
const GESTION = 'Servicio de gestión de instalaciones de la sede central';
avisa(I, GESTION, /cada cuánto se mide: «Ascensores»/, 'un nivel que no se mide', { tablas: { niveles_servicio: [['Ascensores', '98 %', 'Disponibilidad (%)', ''], ['Bombas', '95 %', 'Disponibilidad (%)', 'Registro mensual']] } });
avisa(I, GESTION, /sistema de entrega elegido no es/, 'el sistema de entrega de otro encargo', { opciones: { sistema_entrega: 'diseno_operacion' } });
avisa(I, 'Diseño de la gestión de instalaciones de la sede central', /pide valorizaciones/, 'valorizaciones en un encargo de diseño', { tablas: { entregables: [['1', 'Valorización mensual', '30 días', '']] } });
avisa(I, 'Diseño y ejecución de la gestión de instalaciones de la sede', /no está entre los entregables/, 'falta el diseño entre los entregables', { tablas: { entregables: [['1', 'Informe mensual', '30 días', '']] } });
avisa(I, 'Servicio de mantenimiento de ascensores', /mantenimiento aislado de equipos/, 'un mantenimiento aislado de equipos', {});
avisa(O, CASOS[0][0], /cuadro de plazos no incluye/, 'plazos sin la operación', { tablas: { plazo_ejecucion: [['Expediente técnico', '120'], ['Obra', '360']] } });
avisa(O, CASOS[0][0], /falta su diseño/, 'falta el diseño de la operación', { tablas: { entregables_operacion: [['1', 'Informe mensual', '30 días', '']] } });
avisa(O, CASOS[0][0], /falta el residente de obra/, 'falta el residente', { tablas: { calificaciones_personal_clave: [['Jefe de elaboración del expediente técnico', 'Ingeniería civil', 'Título']] } });

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
