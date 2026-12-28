/**
 * Documento 32 de César (28/12/2026): «carreras afines», personal no clave
 * para perfeccionar el contrato, funciones del personal y garantía
 * comercial. En el requerimiento y en las bases, por código.
 *
 * Sin red, sin IA y con textos inventados:
 *   npx tsx scripts/pruebas/doc32-reglas.ts
 */
import {
  PRECEDENTES,
  carrerasAfines,
  fichaDelPunto,
  garantiaComercial,
  loResuelto,
  noClaveParaElContrato,
  personalSinFunciones,
  personalYGarantia,
} from '@/lib/evaluacion/bases/personal-y-garantia';
import { bloquesDelAnalisis } from '@/lib/evaluacion/bases/analisis-en-bloques';
import { controlDePersonalYGarantia, sinLoQueCubrenLosControles } from '@/lib/evaluacion/bases/evaluar';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import type { FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { aplicarPersonalYGarantia } from '@/lib/evaluacion/requerimiento/personal-y-garantia';
import { apartadosDeLaObservacion } from '@/lib/evaluacion/requerimiento/informe-observaciones';
import { controlPorId } from '@/lib/evaluacion/requerimiento/indice-maestro';

let fallos = 0;
function ok(nombre: string, cond: boolean, detalle?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${nombre}${cond || detalle === undefined ? '' : `\n   ${JSON.stringify(detalle)}`}`);
  if (!cond) fallos++;
}

// ── Carreras afines ──
const si = (t: string) => !!carrerasAfines(t);
ok('«Ingeniería Civil o carreras afines» se observa', si('Jefe de proyecto: título profesional en Ingeniería Civil o carreras afines.'));
ok('«Contabilidad, Economía o afines» también, sin la palabra «carreras»', si('Bachiller en Contabilidad, Economía o afines.'));
ok('Con «tales como» sigue abierto', si('Profesional de carreras afines al objeto del servicio, tales como Ingeniería Industrial o Ingeniería Ambiental.'));
ok('Con «entre otras» también', si('Titulado en carreras afines (Biología, Química, entre otras).'));
ok('Si después las enumera, no', !si('Titulado en las carreras afines siguientes: Biología, Química e Ingeniería Ambiental.'));
ok('Ni si las cierra entre paréntesis', !si('Título en carreras afines (Biología, Química e Ingeniería Ambiental).'));
ok('«Servicios similares o afines» es la experiencia, no la carrera', !si('El ingeniero acredita experiencia de tres años en servicios similares o afines.'));
ok('«Edificaciones y afines» es la especialidad de la obra', !si('Ingeniero civil con experiencia en la especialidad de edificaciones y afines.'));
ok('«Cursos afines» tampoco', !si('Técnico en cocina con capacitación en cursos afines al servicio.'));
ok('«No se aceptan carreras afines» tampoco', !si('Título de abogado. No se aceptarán carreras afines.'));
ok('El texto del Reglamento sobre los gerentes de proyecto no se observa', !si('Profesional colegiado de la carrera de ingeniería, arquitectura o afines a la gestión de proyectos.'));
const dos = carrerasAfines('Jefe: título en Ingeniería Civil o afines. Asistente: bachiller en Arquitectura o carreras afines.');
ok('Dos cargos con «afines» son una sola observación, que nombra los dos', dos?.repetido.length === 1 && /Arquitectura/.test(fichaDelPunto(dos!, 'El requerimiento').problema), dos);

// ── Personal no clave ──
ok('No clave acreditado para suscribir el contrato: se consulta', !!noClaveParaElContrato('Para la suscripción del contrato se presentará copia del título y de las constancias de trabajo del personal no clave.'));
ok('También cuando lo dice el rótulo', !!noClaveParaElContrato(`2.3 REQUISITOS PARA PERFECCIONAR EL CONTRATO. a) Garantía de fiel cumplimiento. b) Documentos que acreditan la formación del personal no clave.`));
ok('Si se acredita antes de que participe, no', !noClaveParaElContrato('Los documentos del personal no clave se presentan antes de su participación efectiva en el servicio.'));
ok('Si dice que no se exige para el contrato, tampoco', !noClaveParaElContrato('Para la suscripción del contrato no se exigirá acreditar al personal no clave.'));
ok('Ni la nota del formato del requerimiento', !noClaveParaElContrato('La acreditación del personal no clave se realizará para la suscripción del contrato, salvo disposición distinta establecida en los Términos de Referencia.'));
ok('El personal clave no entra aquí', !noClaveParaElContrato('Para la suscripción del contrato se acredita la formación del personal clave.'));
const ncl = noClaveParaElContrato('Para la suscripción del contrato se presentará copia del título del personal no clave.')!;
ok('Sale como consulta', fichaDelPunto(ncl, 'Las bases').tipo === 'consulta');

// ── Funciones ──
const SIN = 'PERSONAL CLAVE. Un jefe de servicio: título de Ingeniero Industrial y experiencia de tres años.';
ok('Personal clave sin funciones en todo el documento', !!personalSinFunciones(SIN));
ok('Con «Funciones: …», no', !personalSinFunciones(`${SIN} Funciones: coordinar los turnos y reportar incidencias.`));
ok('Con «Actividades a desarrollar», tampoco', !personalSinFunciones(`${SIN} Actividades a desarrollar por el jefe de servicio: coordinar los turnos.`));
ok('Con «encargado de…», tampoco', !personalSinFunciones(`${SIN} El jefe es el encargado de coordinar los turnos.`));
ok(
  'La fórmula de las bases estándar no cuenta como funciones',
  !!personalSinFunciones(
    `${SIN} El tiempo de experiencia debe ser congruente con el periodo en el cual el personal ejecutará las actividades para las que se le requiere. Se debe validar la experiencia si las actividades que realizó el personal corresponden con la función propia del cargo o puesto requerido en las bases.`,
  ),
);
ok('Sin personal clave no se observa', !personalSinFunciones('Compra de papel bond A4 de 75 gramos.'));

// ── Garantía comercial ──
const COMPLETA =
  '6. GARANTÍA COMERCIAL. El plazo mínimo es de doce (12) meses, contados desde el día siguiente de la conformidad. Cubre defectos de diseño y de fabricación, fallas de funcionamiento y averías por el uso normal. El contratista asume la reparación o el cambio del equipo, los repuestos y la mano de obra, sin costo para la Entidad. Atiende en un plazo máximo de 48 horas de comunicada la falla. 7. FORMA DE PAGO. Pago único.';
ok('La que dice las cuatro cosas no se observa', !garantiaComercial(COMPLETA), garantiaComercial(COMPLETA)?.falta);
const aspectos = (t: string, completo = true) => garantiaComercial(t, completo)?.falta?.map((f) => f.aspecto + (f.parcial ? '*' : '')).join(',') ?? '';
ok('«12 meses» a secas: faltan el inicio, el alcance y la atención', aspectos('6. GARANTÍA COMERCIAL: 12 meses. 7. FORMA DE PAGO. Pago único.').replace(/,alcance\*/g, '') === 'inicio,alcance,atencion', aspectos('6. GARANTÍA COMERCIAL: 12 meses. 7. FORMA DE PAGO. Pago único.'));
const malo = COMPLETA.replace('desde el día siguiente de la conformidad', 'desde la suscripción del contrato');
ok('Contada desde la firma del contrato: se observa solo eso', aspectos(malo) === 'inicio' && /desde antes de la conformidad/.test(fichaDelPunto(garantiaComercial(malo)!, 'El requerimiento').titulo), aspectos(malo));
ok('Contada desde la orden de compra, igual', aspectos(COMPLETA.replace('desde el día siguiente de la conformidad', 'desde la notificación de la orden de compra')) === 'inicio');
const sinDiseno = COMPLETA.replace('de diseño y de fabricación', 'de fabricación');
ok('Si solo le falta una parte del alcance, dice cuál y es leve', aspectos(sinDiseno) === 'alcance*' && /diseño/.test(garantiaComercial(sinDiseno)!.falta![0].dicho) && fichaDelPunto(garantiaComercial(sinDiseno)!, 'El requerimiento').severidad === 'bajo', garantiaComercial(sinDiseno)?.falta);
ok('Con páginas sin leer no dice que falta nada', aspectos('6. GARANTÍA COMERCIAL: 12 meses.', false) === '');
ok('Pero lo que está mal sí', aspectos(malo, false) === 'inicio');
ok('En un alimento basta con que se reemplace hasta su vencimiento', !garantiaComercial('6. GARANTÍA COMERCIAL. Cubre el reemplazo de los productos que, con posterioridad a la conformidad, presenten defectos de fabricación. Se extiende hasta la fecha de vencimiento. El cambio se hace en 5 días calendario, sin costo para la Entidad.'), garantiaComercial('6. GARANTÍA COMERCIAL. Cubre el reemplazo de los productos que, con posterioridad a la conformidad, presenten defectos de fabricación. Se extiende hasta la fecha de vencimiento. El cambio se hace en 5 días calendario, sin costo para la Entidad.')?.falta);
ok('El factor de evaluación no es el apartado', !garantiaComercial('F. GARANTÍA COMERCIAL DEL POSTOR. Se evalúa el tiempo de garantía comercial ofertada. Más de 24 meses: 5 puntos.'));
ok('La garantía de fiel cumplimiento tampoco', !garantiaComercial('Garantía de fiel cumplimiento por el 10 % del contrato.'));
ok('Ni mencionarla en una lista de documentos', !garantiaComercial('Presentar ficha técnica, catálogo y declaración de garantía comercial.'));

// ── Precedentes ──
const todos: FuenteCitada[] = Object.values(PRECEDENTES).flat().map((p, i) => ({ ...p, documentId: `d${i}` }));
ok('No se citan los que no resuelven el punto', !todos.some((p) => /397-2026|585-2026|004-2025|349-2023/.test(p.numero)));
const nc = loResuelto('no_clave', todos.filter((t) => PRECEDENTES.no_clave.some((p) => p.numero === t.numero)));
ok('Las dos posiciones sobre el personal no clave van aparte', /Lo admiten[\s\S]*080-2025[\s\S]*550-2026[\s\S]*Lo dejan[\s\S]*329-2026[\s\S]*024-2025/.test(nc), nc);

// ── En el requerimiento ──
const TDR = `[[PÁGINA 1]]
1. OBJETO. Servicio de mantenimiento de equipos de laboratorio.
[[PÁGINA 2]]
5. PERSONAL CLAVE. Un jefe de servicio: título de Ingeniero Electrónico o carreras afines y experiencia de tres años.
[[PÁGINA 3]]
6. SUSCRIPCIÓN DEL CONTRATO. Para la suscripción del contrato se presentará copia del título del personal no clave.
7. GARANTÍA COMERCIAL. La garantía es de 12 meses contados desde la firma del contrato.
8. FORMA DE PAGO. Pago único.`;
const hallazgo = (o: Partial<HallazgoDeAuditoria>): HallazgoDeAuditoria => ({
  id: 'm1', control: '5.3.1', categoria: 'personal_desproporcionado', severidad: 'medio', titulo: '', descripcion: '', recomendacion: '',
  ubicacion: '', extracto_literal: '', fundamento_normativo: [], ...o,
} as HallazgoDeAuditoria);
const base = {
  regimen: 'seleccion',
  objeto_contratacion: 'servicios',
  resumen_ejecutivo: '',
  stats: { criticos: 0, altos: 0, medios: 2, bajos: 0 },
  hallazgos: [
    hallazgo({ id: 'm1', titulo: 'La expresión «carreras afines» es imprecisa', recomendacion: 'Precisar las carreras afines.', extracto_literal: 'título de Ingeniero Electrónico o carreras afines' }),
    hallazgo({ id: 'm2', control: '6.2.2', titulo: 'Los años de experiencia son excesivos', recomendacion: 'Reducir los años de experiencia.', extracto_literal: 'título de Ingeniero Electrónico o carreras afines y experiencia de tres años' }),
  ],
  consultas: [],
  controles: ['5.3.1', '5.3.2', '2.2.7', '6.2.2'].map((id) => ({ id, estado: 'conforme', motivo: 'x' })),
} as unknown as AuditoriaDeRequerimiento;
const r = aplicarPersonalYGarantia(base, TDR, todos);
const de = (regla: string) => [...r.hallazgos, ...(r.consultas ?? [])].find((h) => h.id === `personal_y_garantia_${regla}`);
ok('Salen las cuatro', ['afines', 'funciones', 'garantia', 'no_clave'].every((x) => !!de(x)), r.hallazgos.map((h) => h.id));
ok('El no clave va en las consultas', (r.consultas ?? []).some((h) => h.id.endsWith('no_clave')) && !r.hallazgos.some((h) => h.id.endsWith('no_clave')));
ok('Cada una con su página', /Pág\. 2/.test(de('afines')!.ubicacion) && /Pág\. 3/.test(de('garantia')!.ubicacion) && /Pág\. 3/.test(de('no_clave')!.ubicacion), [de('afines')!.ubicacion, de('garantia')!.ubicacion]);
ok('Lo que el modelo dijo de «afines» se reemplaza', !r.hallazgos.some((h) => h.id === 'm1'));
ok('Los años de experiencia, que es otra cosa, se quedan', r.hallazgos.some((h) => h.id === 'm2'));
ok('Cita solo los suyos', de('afines')!.fuentes!.every((f) => PRECEDENTES.afines.some((p) => p.numero === f.numero)) && de('afines')!.fuentes!.length === 5);
ok('La cita de las funciones no se pasa al apartado siguiente', !/SUSCRIPCIÓN/.test(de('funciones')!.extracto_literal), de('funciones')!.extracto_literal);
const enElWord = JSON.stringify(apartadosDeLaObservacion(de('garantia')!));
ok('En el Word cada pronunciamiento se cuenta una sola vez', enElWord.split('241-2026').length === 2, enElWord.split('241-2026').length - 1);
ok('Los controles quedan al día', ['5.3.1', '2.2.7'].every((id) => r.controles!.find((c) => c.id === id)!.estado === 'con_observacion') && r.controles!.find((c) => c.id === '5.3.2')!.estado === 'no_verificable', r.controles);
ok('Y la cuenta también', r.stats.altos + r.stats.medios + r.stats.bajos + r.stats.criticos === r.hallazgos.length);
const conLista = aplicarPersonalYGarantia(
  { ...base, hallazgos: [hallazgo({ id: 'm3', control: '6.2.1', titulo: 'Uso del término «carreras afines» y omisión de profesiones', recomendacion: 'Eliminar «carreras afines» e incluir Ingeniería Mecatrónica.', extracto_literal: 'título de Ingeniero Electrónico o carreras afines' })] },
  TDR,
  todos,
);
ok('Las carreras que propuso el modelo no se pierden', !conLista.hallazgos.some((h) => h.id === 'm3') && /Mecatrónica/.test(conLista.hallazgos.find((h) => h.id.endsWith('afines'))!.recomendacion));
const menor = aplicarPersonalYGarantia({ ...base, regimen: 'menor_8uit' }, TDR, todos);
ok('En un contrato menor, solo carreras y garantía, y sin precedentes', menor.hallazgos.filter((h) => h.id.startsWith('personal_y')).map((h) => h.id).sort().join() === 'personal_y_garantia_afines,personal_y_garantia_garantia' && !menor.consultas?.length && menor.hallazgos.every((h) => !h.fuentes?.length));
ok('No se cita el artículo 40 de la Ley ni se escribe «Pronunciamiento N° N°»', !JSON.stringify(r).match(/rtículo 40 de la Ley|N° N/));

// ── En las bases ──
(async () => {
  const texto = TDR.replace(/\[\[PÁGINA \d+\]\]\n/g, '').replace(/\n/g, ' ');
  const b = { texto } as Parameters<typeof controlDePersonalYGarantia>[0];
  const x = await controlDePersonalYGarantia(b, [], undefined, undefined);
  ok('En las bases, las mismas cuatro', x.hallazgos.length === 4, x.hallazgos.map((h) => h.id));
  ok('Con el análisis por partes', x.hallazgos.every((h) => bloquesDelAnalisis(h.analisis).filter((p) => p.subtitulo).length >= 3));
  ok('La del personal no clave, como consulta', x.hallazgos.find((h) => h.id.endsWith('no_clave'))?.paraElProveedor.tipo === 'consulta');
  const delModelo = (titulo: string, enLasBases: string) => ({ titulo, enLasBases, analisis: '' }) as HallazgoBases;
  const quedan = sinLoQueCubrenLosControles(
    [
      delModelo('«Afines» es un término impreciso', 'título de Ingeniero Electrónico o carreras afines'),
      delModelo('Los años de experiencia son excesivos', 'título de Ingeniero Electrónico o carreras afines y experiencia de tres años'),
      delModelo('No se consignan las funciones del personal clave', ''),
    ],
    x.controles,
    texto,
  );
  ok('Lo que el modelo repite se quita y lo demás queda', quedan.length === 1 && /años/.test(quedan[0].titulo), quedan);
  ok('Con páginas sin leer no se dice que faltan las funciones', !(await controlDePersonalYGarantia(b, [], undefined, undefined, [3])).hallazgos.some((h) => h.id.endsWith('funciones')));
  ok('Unas bases sin nada de esto no traen nada', personalYGarantia('Compra de papel bond.').length === 0);

  // ── Lo que lee el modelo ──
  const revisar = controlPorId('5.3.1')!.revisar.join(' ');
  ok('El índice ya no dice que las carreras admiten «afines»', !/admiten afines/.test(revisar) && /término abierto/.test(revisar));

  console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
})();
