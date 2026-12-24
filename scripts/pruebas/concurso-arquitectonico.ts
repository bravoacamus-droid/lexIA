#!/usr/bin/env tsx
/**
 * El concurso de proyectos arquitectónicos y urbanísticos: sus dos formatos,
 * cuándo se propone y qué avisa (v5 de César, 15/12/2026; artículo 135 del
 * Reglamento). Con nombres inventados. Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/concurso-arquitectonico.ts
 */
import { clasificar } from '../../src/lib/generadores/clasificar';
import { esConcursoArquitectonico } from '../../src/lib/generadores/concurso-arquitectonico';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { encargoDe, preguntaDelEncargo } from '../../src/lib/generadores/encargo';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { decidirPorNaturaleza } from '../../src/lib/generadores/naturaleza';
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
  ['Concurso de proyectos arquitectónicos y urbanísticos para el diseño del centro cultural de Villa Ejemplo', 'P13'],
  ['Concurso arquitectónico para la elaboración del expediente técnico de la biblioteca municipal', 'P13'],
  ['Concurso de ideas arquitectónicas para la plaza de Villa Ejemplo', 'P13'],
  ['Concurso de arquitectura para la formulación y el diseño del museo de Villa Ejemplo', 'P13'],
  ['Concurso arquitectónico de diseño y construcción del mercado de Villa Ejemplo', 'P14'],
  ['Concurso de proyectos arquitectónicos: elaboración del expediente técnico y ejecución de la obra del museo', 'P14'],
  ['Elaboración del expediente técnico del mercado de Villa Ejemplo', 'P10'],
  ['Diseño y construcción del mercado de Villa Ejemplo', 'P12'],
];
for (const [d, tipo] of CASOS) ok(clasificar(d, { via: 'seleccion' }).tipo === tipo, `${tipo}: ${d}`, clasificar(d, { via: 'seleccion' }));
for (const d of ['Contratación de jurados para el concurso de proyectos arquitectónicos', 'Servicio de organización del concurso de arquitectura', 'Adquisición de trofeos para el concurso de arquitectura', 'Concurso público de servicios de limpieza', 'Elaboración del proyecto arquitectónico del mercado']) {
  ok(!esConcursoArquitectonico(d), `no es un concurso arquitectónico: ${d}`);
}
ok(clasificar('Concurso arquitectónico para el diseño del parque', { via: 'menor' }).tipo === 'M04', 'como contrato menor, el formato de consultoría');
const p13 = tipoPorId('P13')!;
ok(/Quién valida la etapa de formulación/.test(preguntaDelEncargo(p13, 'Concurso de arquitectura para la formulación y el diseño del museo').pregunta) && preguntaDelEncargo(p13, 'Concurso arquitectónico del museo').pregunta === p13.pregunta, 'la pregunta de César para cada variante');

console.log('— Los formatos —');
const D = obtenerPlantilla('ps-concurso-arquitectonico')!;
const O = obtenerPlantilla('ps-concurso-arquitectonico-obra')!;
const ids = (ss: Seccion[]): string[] => ss.flatMap((s) => [s.id, ...ids(s.subsecciones ?? [])]);
const repetidos = (p: typeof D) => {
  const vistos: string[] = [];
  const ver = (ss: Seccion[]) => ss.forEach((s) => (s.bloques.forEach((b) => ('id' in b ? vistos.push(b.id) : b.clase === 'parrafo' && vistos.push(...b.campos.map((c) => c.id)))), ver(s.subsecciones ?? [])));
  ver(p.secciones);
  return vistos.filter((x, i) => vistos.indexOf(x) !== i);
};
for (const [p, n] of [[D, 'diseño'], [O, 'diseño y construcción']] as const) {
  ok(['lineamientos_diseno', 'programa_necesidades'].every((x) => ids(p.secciones).includes(x)) && /sustento_concurso/.test(JSON.stringify(p.secciones)), `${n}: lineamientos, programa de necesidades, predio y sustento del concurso`);
  ok(repetidos(p).length === 0, `${n}: ningún dato se guarda dos veces con el mismo nombre`, repetidos(p));
  const citados = [...new Set([...JSON.stringify(p.secciones).matchAll(/Anexo N[°º] (\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  ok(JSON.stringify(citados) === '[11,15,19]', `${n}: los anexos son los de las bases del concurso`, citados);
}
ok(!ids(D.secciones).some((x) => /supervision|solo_formulacion|partidas|criterios_diseno|infraestructura|incentivo_respuesta/.test(x)), 'diseño: sin supervisiones, sin partidas viales ni apartados que estas bases no traen', ids(D.secciones));
const base = obtenerPlantilla('ps-consultoria-obras')!;
ok(!/concurso de proyectos|sustento_concurso|lineamientos_diseno/i.test(JSON.stringify(base)) && /Anexo Nº 10/.test(JSON.stringify(base)) && ids(base.secciones).includes('criterios_diseno'), 'el formato de consultoría de obra no se toca');
ok(!/lineamientos_diseno|sustento_concurso/.test(JSON.stringify(obtenerPlantilla('ps-obras-diseno-construccion'))), 'el de diseño y construcción tampoco');

console.log('— El documento —');
function armar(p: typeof D, denominacion: string, relato = '', extra: { redacciones?: Record<string, string>; tablas?: Record<string, string[][]>; campos?: Record<string, string> } = {}) {
  const r = normalizarRespuestas(extra, denominacion, p);
  const n = decidirPorNaturaleza(p, denominacion, encargoDe(p, {}, denominacion, relato));
  for (const [id, d] of Object.entries(n.condiciones)) r.condiciones[id] = d.valor;
  for (const e of loEvidente(p, r, { denominacion, relato })) {
    if (e.destino === 'opciones') r.opciones[e.campo] = e.valor;
    else if (e.destino === 'tablas') r.tablas[e.campo] = e.filas!;
    else r.campos[e.campo] = e.valor;
  }
  const doc = ensamblarRequerimiento(p, r, { cuantia: 900000 });
  return { r, n, md: doc.markdown, avisos: controlesDelDocumento(p, r, `# REQUERIMIENTO\n**${denominacion}**\n\n# 1. FINALIDAD`, () => true).filter((a) => a.validacion === 'concurso_arquitectonico').map((a) => a.mensaje) };
}
const solo = armar(D, 'Concurso arquitectónico para la elaboración del expediente técnico: Creación de la biblioteca de Villa Ejemplo', 'CUI 2123456. Dura 150 días calendario.');
ok(solo.r.opciones.tipo_consultoria === 'expediente' && /sistema de entrega de solo diseño, de conformidad con el numeral 135\.1/.test(solo.md), 'solo diseño: su sistema de entrega', solo.r.opciones);
ok(solo.r.campos.cui === '2123456' && solo.r.campos.especialidad === 'Edificaciones y afines' && solo.r.campos.plazo_servicio === '150', 'llena CUI, especialidad y plazo', solo.r.campos);
ok(/artículo 174 del Reglamento/.test(solo.md) && /dentro de los diez días hábiles/.test(solo.md), 'innovaciones del artículo 174 y la forma de pago de las bases');
ok(!/viabilidad, declarada por/.test(solo.md) && solo.avisos.length === 0, 'solo diseño: sin la etapa de formulación ni avisos', solo.avisos);
ok(solo.n.pautas.some((x) => /califica el jurado/.test(x)) && solo.n.pautas.some((x) => /Solo se contrata el diseño/.test(x)), 'la redacción recibe los cuidados del concurso');

const FD = 'Concurso arquitectónico para la formulación y el diseño del museo de Villa Ejemplo';
const dos = armar(D, FD, 'Dura 200 días calendario.', { campos: { plazo_formulacion: '80', plazo_diseno: '100', unidad_viabilidad: 'la Unidad Formuladora de la Municipalidad' } });
ok(dos.r.opciones.sistema_entrega === 'formulacion_diseno' && /ochenta \(80\) días calendario y el diseño, en cien \(100\) días calendario/.test(dos.md) && /viabilidad, declarada por la Unidad Formuladora/.test(dos.md), 'formulación y diseño: sus dos plazos y el hito de la viabilidad', dos.md.match(/La formulación y evaluación se realiza[^\n]*/)?.[0]);
ok(dos.avisos.some((a) => /suman 180 días y el plazo del servicio es de 200/.test(a)), 'avisa si los plazos no concuerdan', dos.avisos);

ok(encargoDe(D, {}, 'Concurso arquitectónico: supervisión de la ejecución de la obra del museo') === null, 'una supervisión no cabe en el concurso: se pregunta');
ok(!armar(D, 'Supervisión de la ejecución de la obra del museo').r.opciones.tipo_consultoria, 'y no se cae ni elige por su cuenta');

const obra = armar(O, 'Concurso arquitectónico de diseño y construcción: Creación de la biblioteca de Villa Ejemplo');
ok(/Diseño y Construcción/.test(obra.md) && /LINEAMIENTOS DE DISEÑO/i.test(obra.md) && obra.avisos.length === 0, 'diseño y construcción: formato de obras con sus lineamientos, sin avisos', obra.avisos);
ok(obra.n.preguntas.some((x) => /resultados medibles/.test(x)), 'y la pregunta de César');

console.log('— Avisos —');
const personal = (...c: string[]) => ({ tablas: { calificaciones_personal_clave: c.map((x) => [x, 'Arquitectura', 'Título profesional']) } });
const SOLO = 'Concurso arquitectónico para la elaboración del expediente técnico de la biblioteca';
ok(armar(D, SOLO, '', personal('Jefe de elaboración del expediente técnico', 'Residente de obra')).avisos.some((a) => /Pides un residente de obra/.test(a)), 'residente de obra en un encargo de diseño');
ok(armar(D, SOLO, '', personal('Especialista en estructuras')).avisos.some((a) => /Falta el jefe/.test(a)), 'falta el jefe del expediente');
ok(armar(D, SOLO, '', personal('Jefe de proyecto')).avisos.length === 0, 'con su jefe, sin avisos');
const CON = 'Concurso arquitectónico de diseño y construcción de la biblioteca';
ok(armar(O, CON, '', personal('Jefe de elaboración del expediente técnico')).avisos.some((a) => /Falta el residente/.test(a)), 'con obra, falta el residente');
ok(armar(O, CON, '', personal('Jefe de elaboración del expediente técnico', 'Residente de obra')).avisos.length === 0, 'con los dos, sin avisos');
ok(armar(O, 'Concurso arquitectónico de diseño y construcción: Mejoramiento de la carretera Uno – Dos').avisos.some((a) => /solo para obras urbanas/.test(a)), 'una carretera no va a este concurso');
ok(armar(O, 'Concurso arquitectónico de diseño y construcción: Mejoramiento de pistas y veredas de Villa Ejemplo').avisos.length === 0, 'las vías urbanas sí', armar(O, 'Concurso arquitectónico de diseño y construcción: Mejoramiento de pistas y veredas de Villa Ejemplo').avisos);
ok(armar(D, 'Concurso arquitectónico de diseño y construcción del mercado').avisos.some((a) => /en Obras/.test(a)), 'con construcción, el formato es el otro');
ok(armar(D, SOLO, '', { redacciones: { lineamientos_diseno: 'Se valorará la mejor estética con 20 puntos.' } }).avisos.some((a) => /jurado/.test(a)), 'los puntajes son del jurado');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
