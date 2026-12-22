#!/usr/bin/env tsx
/**
 * Documento 30 de César (22/12/2026), parte de ejecución contractual.
 * Sin base ni IA: `npx tsx scripts/pruebas/doc30-ejecucion.ts`
 */
import JSZip from 'jszip';
import { ACTUACIONES, FINALIDADES, finalidadDe, finalidadSugerida, ORDEN_ACTUACIONES, PERFILES, PERFILES_POR_ROL, type Actuacion, type Perfil } from '../../src/lib/ejecucion/catalogo';
import { calcular, limiteDeAdicionales, type Insumos } from '../../src/lib/ejecucion/calculos';
import { documentoADocx, documentoEnMarkdown } from '../../src/lib/ejecucion/documento';
import { expedienteDeEjemplo } from '../../src/lib/ejecucion/ejemplo';
import { documentoRecomendado, MATRIZ, requisitosAplicables, type Contexto } from '../../src/lib/ejecucion/matriz';
import { siguientePregunta } from '../../src/lib/ejecucion/preguntas';
import { antecedentesEnTexto } from '../../src/lib/ejecucion/redaccion';
import { calcularSuficiencia, resultadoDelDiagnostico } from '../../src/lib/ejecucion/suficiencia';
import { respuestaDeFinalidad, type AnalisisDeActuacion, type RequisitoEvaluado } from '../../src/lib/ejecucion/tipos';

let fallos = 0;
function ok(que: string, bien: boolean, detalle?: unknown) {
  console.log(`   ${bien ? '✅' : '❌'} ${que}${!bien && detalle !== undefined ? ` — ${JSON.stringify(detalle)}` : ''}`);
  if (!bien) fallos++;
}
const ctx = (perfil: Perfil, tipo: Contexto['tipo'], extra: Partial<Contexto> = {}): Contexto => ({ perfil, tipo, sistemaEntrega: null, supervisado: null, regimen: 'ley_32069', respuestas: {}, ...extra });
const insumos = (actuacion: Actuacion, tipo: Insumos['tipo'], sistemaEntrega: string | null, ficha: Record<string, string>, respuestas: Record<string, string>): Insumos =>
  ({ actuacion, tipo, sistemaEntrega, regimen: 'ley_32069', ficha: Object.fromEntries(Object.entries(ficha).map(([k, valor]) => [k, { valor }])), respuestas, hoy: '2026-12-22' }) as unknown as Insumos;

async function main() {
  console.log('\nLas figuras nuevas');
  const nuevas: Actuacion[] = ['mayores_metrados', 'partida_nueva', 'paralizacion', 'reinicio', 'conformidad', 'valorizacion', 'incumplimiento_entidad'];
  const perfiles = Object.keys(PERFILES) as Perfil[];
  ok('están en la lista y tienen matriz', nuevas.every((a) => ORDEN_ACTUACIONES.includes(a) && MATRIZ[a] && ACTUACIONES[a]));
  ok('cada perfil tiene su documento con título', nuevas.every((a) => perfiles.every((p) => documentoRecomendado(p, a, ctx(p, 'obra')).titulo.length > 8)));
  ok('sin identificadores repetidos entre los requisitos que aplican', nuevas.every((a) => (['obra', 'bienes'] as const).every((t) => perfiles.every((p) => { const x = requisitosAplicables(a, ctx(p, t)).map((r) => r.id); return new Set(x).size === x.length; }))));
  ok('mayores metrados a suma alzada: es un adicional', MATRIZ.mayores_metrados.noCorresponde?.(ctx('dec', 'obra', { respuestas: { modalidad_de_obra: 'A suma alzada' } }))?.alternativa === 'adicional');
  ok('mayores metrados a precios unitarios: corresponde', !MATRIZ.mayores_metrados.noCorresponde?.(ctx('dec', 'obra', { respuestas: { modalidad_de_obra: 'A precios unitarios' } })));
  ok('mayores metrados en servicios: no corresponde', !!MATRIZ.mayores_metrados.noCorresponde?.(ctx('dec', 'servicios')));
  ok('reinicio: la AGA firma un acta', documentoRecomendado('aga', 'reinicio', ctx('aga', 'obra')).tipo === 'acta');
  ok('conformidad de bienes: el área usuaria; de obra: el comité', /[ÁA]rea usuaria/i.test(MATRIZ.conformidad.organo(ctx('dec', 'bienes')).organo) && /Comité/.test(MATRIZ.conformidad.organo(ctx('dec', 'obra')).organo));

  console.log('\nSuspensión (respuesta 2)');
  const autoriza = (causa: string) => requisitosAplicables('suspension', ctx('dec', 'servicios', { respuestas: { causa_suspension: causa } })).some((r) => /autoriza/i.test(r.id + r.texto));
  ok('la autorización de la AGA se pide si la causa es de la entidad', autoriza('Una causa imputable a la entidad'));
  ok('y no si es un evento ajeno a las partes', !autoriza('Un evento no atribuible a las partes'));

  console.log('\nBandas por componente (respuesta 19)');
  const lim = (pct: number, c?: 'diseno' | 'ejecucion') => limiteDeAdicionales('obra', 'Diseño y construcción', pct, c);
  ok('diseño: hasta 25 %', !lim(25, 'diseno').excede && lim(25.01, 'diseno').excede);
  ok('ejecución en diseño y construcción: hasta 50 %', !lim(50, 'ejecucion').excede && lim(50.01, 'ejecucion').excede);
  ok('solo construcción: la banda del 15 % no se traslada', limiteDeAdicionales('obra', 'Solo construcción', 16).organo !== limiteDeAdicionales('obra', 'Solo construcción', 14).organo);
  const sin = calcular(insumos('adicional', 'obra', 'Diseño y construcción', { monto_original: '1000000' }, { monto_adicional: '100000', adicionales_previos: '0', deductivos: '0' }));
  ok('sin el componente no se calcula sobre el contrato', !sin.some((c) => /%/.test(c.resultado)), sin);
  const met = calcular(insumos('mayores_metrados', 'obra', 'Solo construcción', { monto_original: '1000000' }, { monto_metrados: '400000', metrados_y_adicionales_previos: '100000.01' }));
  ok('mayores metrados: 50,000001 % pasa el límite', met.some((c) => c.impide === true), met);

  console.log('\nResultado del diagnóstico (respuesta 17)');
  const req = (estado: RequisitoEvaluado['estado'], extra: Partial<RequisitoEvaluado> = {}): RequisitoEvaluado => ({ id: 'x', texto: 'Informe', nivel: 1, estado, documento: null, declaracion: null, porQue: '', base: null, ...extra }) as RequisitoEvaluado;
  const completo = [req('acreditado')];
  ok('completo y procede: revisión final', calcularSuficiencia(completo, 'verde').niveles.includes('revision_final'));
  ok('completo y no procede: también, de improcedencia', calcularSuficiencia(completo, 'rojo').niveles.includes('revision_final'));
  ok('completo pero condicionado: borrador', !calcularSuficiencia(completo, 'amarillo').niveles.includes('revision_final'));
  ok('al contratista no se le concluye su improcedencia', !calcularSuficiencia(completo, 'rojo', 'contratista').niveles.includes('revision_final'));
  ok('con un borrador de A-LexIA nunca llega a 90 %', calcularSuficiencia([req('declarado', { borrador: true })], 'verde').porcentaje < 90);
  const res = (suficiencia: number, semaforo: string, niveles: string[]) =>
    resultadoDelDiagnostico({ suficiencia, semaforoInformacion: 'verde', procedencia: { semaforo, razon: '' }, nivelesPermitidos: niveles, contradicciones: [], faltantes: [] } as unknown as AnalisisDeActuacion);
  ok('100 % e improcedente: «Documento de improcedencia»', res(100, 'rojo', ['revision_final']).clave === 'improcedencia');
  ok('100 % y procede: «Documento concluido»', res(100, 'verde', ['revision_final']).clave === 'concluido');
  ok('80 % condicionado: «Requiere información adicional»', res(80, 'amarillo', ['borrador_condicionado']).estado.titulo === 'Requiere información adicional');

  console.log('\nFinalidad (respuesta 18)');
  ok('todos ven los ocho actores', Object.values(PERFILES_POR_ROL).every((x) => x.length === 8));
  ok('la entidad que elige al contratista simula', finalidadSugerida('entity', 'contratista') === 'simulacion' && finalidadSugerida('entity', 'dec') === 'proyecto');
  ok('se guarda y se lee', (['proyecto', 'simulacion', 'preventivo'] as const).every((f) => finalidadDe([respuestaDeFinalidad(f)]) === f && FINALIDADES[f]));
  const e = expedienteDeEjemplo();
  const a = e.actuaciones.find((x) => x.borrador)!;
  const d = { perfil: a.perfil, ficha: e.ficha, anio: 2026, borrador: { ...a.borrador!, nivel: 'revision_final' as const, finalidad: 'simulacion' as const } };
  ok('el Word concluido de una simulación lo dice', /SIMULACIÓN/.test(documentoEnMarkdown(d)));
  ok('y el de un proyecto no', !/SIMULACIÓN/.test(documentoEnMarkdown({ ...d, borrador: { ...d.borrador, finalidad: undefined } })));

  console.log('\nPreguntas (respuestas 1, 2 y 16)');
  const pregunta = (actuacion: Actuacion, respuestas: Record<string, string>, clases: string[] = [], perfil: Perfil = 'dec') => {
    const vistas: string[] = [];
    const r = { ...respuestas };
    for (let i = 0; i < 40; i++) {
      const p = siguientePregunta({ actuacion, perfil, tipo: 'servicios', regimen: 'ley_32069', ficha: {}, respuestas: r, clases: new Set(clases) } as unknown as Parameters<typeof siguientePregunta>[0]);
      if (!p) break;
      vistas.push(p.id);
      r[p.id] = r[p.id] ?? '1';
    }
    return vistas;
  };
  ok('sin bases ni contrato, pregunta qué dicen sobre el descargo', pregunta('penalidad', { tipo_penalidad: 'Otras penalidades' }).includes('descargo_penalidad'));
  ok('con las bases en el expediente, no', !pregunta('penalidad', { tipo_penalidad: 'Otras penalidades' }, ['bases']).includes('descargo_penalidad'));
  ok('la suspensión pregunta la causa', pregunta('suspension', {}).includes('causa_suspension'));

  console.log('\nAntecedentes en borrador (respuesta 3)');
  const t = antecedentesEnTexto([{ titulo: 'Informe técnico', perfil: 'area_usuaria', texto: 'x' }]);
  ok('van marcados como borrador y sin número', /BORRADOR/.test(t) && /número por asignar/.test(t) && antecedentesEnTexto([]) === '');

  console.log('\nLos dos Word (respuesta 11)');
  const xml = async (b: Buffer) => { const z = await JSZip.loadAsync(b); return { doc: await z.file('word/document.xml')!.async('string'), logo: Object.keys(z.files).some((f) => /media\/.+\.png$/.test(f)) }; };
  const [entidad, marca] = await Promise.all([documentoADocx(d), documentoADocx(d, 'a-lexia')].map(async (x) => xml(await x)));
  ok('el de la entidad no lleva franja ni logotipo', !/192D50/.test(entidad.doc) && !entidad.logo);
  ok('el de A-LexIA lleva franja, estado y logotipo', /192D50/.test(marca.doc) && /Simulación/.test(marca.doc) && marca.logo);

  console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}
void main();
