/**
 * Documento 32 de César, fase 3 (28/12/2026): capacidad legal, experiencia,
 * capacitación, equipamiento, infraestructura y consorcio. Sin red ni base.
 * Todos los textos son inventados, salvo los de las bases estándar.
 *
 *   npx tsx scripts/pruebas/doc32-requisitos.ts
 */
import fs from 'node:fs';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import type { CapituloDeLasBases } from '@/lib/evaluacion/bases/capitulos';
import { aplanarBases } from '@/lib/evaluacion/bases/cotejo';
import { controlDePersonalYGarantia, sinLoQueCubrenLosControles } from '@/lib/evaluacion/bases/evaluar';
import type { FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import { PRECEDENTES, analisisDelPunto, fichaDelPunto } from '@/lib/evaluacion/bases/personal-y-garantia';
import { PRECEDENTES_DE_CUENTAS } from '../../src/lib/evaluacion/bases/cuentas';
import { cuentasDelConsorcio, requisitosDeCalificacion, type OpcionesDeCalificacion } from '@/lib/evaluacion/bases/requisitos-de-calificacion';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import { controlPorId } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { aplicarPersonalYGarantia } from '@/lib/evaluacion/requerimiento/personal-y-garantia';

let fallos = 0;
const ok = (nombre: string, bien: boolean, detalle?: unknown) => {
  if (!bien) fallos++;
  console.log(`${bien ? '✅' : '❌'} ${nombre}${bien || detalle === undefined ? '' : `\n     ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};
const ver = (t: string, o?: OpcionesDeCalificacion) => requisitosDeCalificacion(aplanarBases(t), o);
const reglas = (t: string, o?: OpcionesDeCalificacion) => ver(t, o).map((x) => x.regla);

const LEGAL = 'A. CAPACIDAD LEGAL Requisitos: ';
const POSTOR = 'B. EXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD Requisitos: ';
const PERSONAL = 'C.2.1 EXPERIENCIA DEL PERSONAL CLAVE Requisitos: ';
const CURSOS = 'C.2.2 CAPACITACIÓN DEL PERSONAL CLAVE Requisitos: ';
const EQUIPO = 'C.3 EQUIPAMIENTO ESTRATÉGICO Requisitos: ';
const INFRA = 'C.4 INFRAESTRUCTURA ESTRATÉGICA Requisitos: ';
const CONSORCIO = 'D. PARTICIPACIÓN EN CONSORCIO Requisitos: ';
const DISPONIBLE = ' Acreditación: Copia simple de los documentos que sustenten la propiedad, la posesión, el compromiso de compraventa o alquiler, u otro documento que acredite la disponibilidad.';

console.log('── Lo que se ve ──');
const SE_VE: Array<[string, string]> = [
  ['legal_ajeno', `${LEGAL}Licencia municipal de funcionamiento vigente. Acreditación: Copia simple.`],
  ['legal_ajeno', `${LEGAL}Ficha RUC en la que figure como actividad económica principal la venta de alimentos. Acreditación: Copia.`],
  ['legal_ajeno', `${LEGAL}Contar con certificación ISO 9001 vigente. Acreditación: Copia del certificado.`],
  ['legal_ajeno', `${LEGAL}Certificado de calidad del producto. Ficha técnica del fabricante. Acreditación: Copia.`],
  ['legal_generico', `${LEGAL}Contar con las autorizaciones y permisos correspondientes. Acreditación: Copia simple.`],
  ['legal_generico', `${LEGAL}Licencias exigidas por la normativa vigente. Acreditación: Copia simple.`],
  ['postor_minimos', `${POSTOR}Acreditar un mínimo de tres (3) contratos por un monto acumulado de S/ 300 000.00.`],
  ['postor_minimos', `${POSTOR}Monto acumulado de S/ 300 000.00, donde cada contrato debe ser no menor a S/ 100 000.00.`],
  ['postor_minimos', `${POSTOR}Monto de S/ 300 000.00, que se acredita en un solo contrato.`],
  ['postor_tipologias', `${POSTOR}Especialidad: vías urbanas. Subespecialidad: calles y subespecialidades afines.`],
  ['solo_publico', `${PERSONAL}Tres (3) años de experiencia como supervisor de limpieza en entidades públicas.`],
  ['solo_publico', 'PERFIL. El profesional acredita experiencia mínima de dos años en el sector público.'],
  ['desde_colegiatura', `${PERSONAL}Dos años de experiencia como administrador, contados a partir de la colegiatura.`],
  ['horas_lectivas', `${CURSOS}Cuarenta (40) horas lectivas en seguridad y salud en el trabajo.`],
  ['sin_horas', `${CURSOS}Curso de seguridad y salud en el trabajo para el supervisor. Acreditación: constancias o certificados.`],
  ['emisor', `${CURSOS}Curso de 40 horas en gestión de riesgos, dictado únicamente por universidades.`],
  ['certificacion', `${CURSOS}Certificación PMP vigente del jefe de proyecto, 40 horas.`],
  ['certificacion', `${CURSOS}Soldador homologado 3G y 4G, 20 horas.`],
  ['equipo_condiciones', `${EQUIPO}Una (1) camioneta con antigüedad no mayor de cinco años.${DISPONIBLE}`],
  ['equipo_condiciones', `${EQUIPO}Dos (2) computadoras de última generación.${DISPONIBLE}`],
  ['equipo_condiciones', `${EQUIPO}Una (1) camioneta 4x4. Acreditación: tarjeta de propiedad y SOAT vigente.`],
  ['equipo_accesorios', `${EQUIPO}Diez (10) linternas y herramientas manuales.${DISPONIBLE}`],
  ['equipo_local', `${EQUIPO}Una (1) impresora. Una (1) oficina en la ciudad de la obra.${DISPONIBLE}`],
  ['propio', `${EQUIPO}Un (1) camión cisterna de propiedad del postor. Acreditación: Copia de la factura.`],
  ['propio', `${INFRA}Un taller. Acreditación: Título del local propio.`],
  ['propio', `${EQUIPO}Un (1) camión cisterna. Acreditación: no se aceptarán contratos de alquiler.`],
  ['infra_oficina', `${INFRA}Una (1) oficina administrativa.${DISPONIBLE}`],
  ['infra_medidas', `${INFRA}Un taller con un área mínima de 400 m2.${DISPONIBLE}`],
  ['infra_medidas', `${INFRA}Un taller a una distancia no mayor de 5 km de la sede.${DISPONIBLE}`],
  ['infra_medidas', `${INFRA}Un taller ubicado en el distrito de la sede.${DISPONIBLE}`],
  ['infra_medidas', `${INFRA}Una oficina en el distrito de la sede.${DISPONIBLE}`],
  ['infra_anticipada', `${INFRA}Un taller implementado antes de la presentación de la oferta.${DISPONIBLE}`],
  ['infra_anticipada', `${INFRA}Un taller de uso exclusivo para este servicio.${DISPONIBLE}`],
  ['infra_vaga', `${INFRA}Un local amplio y moderno para el servicio.${DISPONIBLE}`],
  ['infra_equipos', `${INFRA}Tres computadoras y conexión a internet.${DISPONIBLE}`],
  ['infra_licencia', `${INFRA}Un taller. Licencia de funcionamiento del taller.${DISPONIBLE}`],
  ['consorcio_cuentas', `${CONSORCIO}D.1 El número máximo de consorciados es de tres (3) integrantes. D.2 El porcentaje mínimo de participación de cada consorciado es de 40%.`],
  ['consorcio_cuentas', 'El número máximo de integrantes es de 3. El porcentaje mínimo de participación de cada consorciado es de 40%.'],
  ['consorcio_integrantes', `${CONSORCIO}D.1 El número máximo de consorciados es de 2. D.2 El porcentaje mínimo de participación de cada consorciado es de dos (2) integrantes.`],
  ['consorcio_fijo', `${CONSORCIO}D.1 El número máximo de consorciados es de 2. D.2 El porcentaje mínimo de participación de cada consorciado es de 50%.`],
  ['consorcio_todos', `${CONSORCIO}Cada integrante del consorcio deberá acreditar el 100% de la experiencia exigida.`],
  ['consorcio_prohibido', 'PARTICIPACIÓN. No se permite la participación en consorcio.'],
  ['consorcio_contrato', `${CONSORCIO}Máximo 3 integrantes. Acreditación: Se acredita con el contrato de consorcio con firmas legalizadas.`],
];
for (const [regla, t] of SE_VE) ok(`${regla}: ${t.replace(/^[A-Z.\d ]*[A-ZÁÉÍÓÚÑ ]+Requisitos: /, '').slice(0, 85)}`, reglas(t).includes(regla as never), reglas(t));

console.log('\n── Lo que no se observa ──');
const NORMALES: Array<[string, string]> = [
  ['La autorización sanitaria', `${LEGAL}Resolución directoral de autorización sanitaria de funcionamiento emitida por la DIGEMID. Acreditación: Copia.`],
  ['La autorización de la SUCAMEC', `${LEGAL}Autorización de funcionamiento emitida por la SUCAMEC para prestar vigilancia privada. Acreditación: Copia.`],
  ['La nota que niega', `${LEGAL}Registro de empresas de intermediación laboral. No corresponde exigir licencia de funcionamiento. Acreditación: Copia.`],
  ['No aplica', `${LEGAL}No aplica. ${EQUIPO}No aplica. ${INFRA}No corresponde.`],
  ['La experiencia del estándar', `${POSTOR}Monto facturado acumulado de S/ 300 000.00 durante los quince años anteriores, con un máximo de veinte contrataciones.`],
  ['Público o privado', `${PERSONAL}Dos años de experiencia como supervisor en entidades públicas o privadas.`],
  ['Un curso de gestión pública', 'PERFIL. Con experiencia de dos años y diplomado en gestión pública dictado para entidades públicas.'],
  ['La colegiatura con su ley', `${PERSONAL}Dos años de experiencia como residente, contados desde la colegiatura, según la Ley N° 28858.`],
  ['El campo sin llenar', 'El inicio de plazo de la experiencia requerida debe ser [CONSIGNAR DESDE BACHILLER O DESDE LA COLEGIATURA, DE SER EL CASO].'],
  ['Las horas del estándar', `${CURSOS}40 horas lectivas en seguridad. Las horas indicadas pueden ser lectivas, académicas y/o pedagógicas sin distinción entre estas.`],
  ['La capacitación que da el contratista', 'CAPACITACIÓN. El contratista impartirá una capacitación de ocho (8) horas lectivas a los servidores de la Entidad.'],
  ['Universidades u otras instituciones', `${CURSOS}40 horas en gestión, en cursos dictados por universidades u otras instituciones.`],
  ['El equipo y su cantidad', `${EQUIPO}Una (1) camioneta 4x4 y dos (2) computadoras para la oficina técnica.${DISPONIBLE}`],
  ['El taller, sin límites', `${INFRA}Un taller con capacidad para atender tres vehículos a la vez.${DISPONIBLE}`],
  ['Una herramienta fuera del requisito', '5.4 EQUIPAMIENTO NO ESTRATÉGICO. Diez linternas, herramientas manuales y uniformes.'],
  ['Un consorcio que cuadra', `${CONSORCIO}D.1 El número máximo de consorciados es de 3. D.2 El porcentaje mínimo de participación de cada consorciado es de 20%. D.3 El porcentaje mínimo de participación, para el integrante que acredite mayor experiencia, es de 40%. Acreditación: Se acredita con la promesa de consorcio.`],
  ['La capacidad legal del consorcio', 'En el caso de consorcios, cada integrante del consorcio que se hubiera comprometido a ejecutar las obligaciones vinculadas directamente al objeto debe acreditar este requisito.'],
  ['Un postor en dos consorcios', 'No se permite que un proveedor participe en más de un consorcio en el mismo ítem.'],
  ['El factor de evaluación', 'CAPACITACIÓN DEL PERSONAL CLAVE Evaluación: Se evalúa en función del tiempo de capacitación en horas lectivas. Más de 60 horas: 10 puntos.'],
];
for (const [n, t] of NORMALES) ok(n, reglas(t).length === 0, ver(t).map((x) => [x.regla, x.frase]));

console.log('\n── Las bases estándar, enteras, no se observan ──');
const DIR = 'src/lib/evaluacion/bases/capitulos';
const formatos = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
const conAlgo = formatos.flatMap((f) => {
  const t = (JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')) as Array<{ texto: string }>).map((c) => c.texto).join('\n');
  return ver(t).map((x) => `${f}: ${x.regla}: ${x.frase.slice(0, 120)}`);
});
ok(`Los ${formatos.length} formatos salen limpios`, formatos.length > 20 && conAlgo.length === 0, conAlgo);

console.log('\n── Las cuentas del consorcio (los casos de César) ──');
const cuenta = (maximo?: number, cadaUno?: number, mayor?: number) => cuentasDelConsorcio({ maximo, cadaUno, mayor });
ok('3, 30 % y 60 %: solo alcanza para 2', cuenta(3, 30, 60).problema === 'menos_integrantes' && cuenta(3, 30, 60).efectivo === 2);
ok('2, 40 % y 70 %: imposible', cuenta(2, 40, 70).problema === 'imposible');
ok('3 y 40 %: solo alcanza para 2', cuenta(3, 40).problema === 'menos_integrantes' && cuenta(3, 40).efectivo === 2);
ok('Máximo uno: no hay consorcio', cuenta(1).problema === 'uno_solo');
ok('60 % cada uno, sin máximo: imposible', cuenta(undefined, 60).problema === 'imposible');
ok('3, 40 % y 30 %: primero, que no alcanza', cuenta(3, 40, 30).problema === 'menos_integrantes');
ok('2, 40 % y 30 %: el mayor es menor', cuenta(2, 40, 30).problema === 'mayor_es_menor');
ok('2, 30 % y 70 %: se puede', cuenta(2, 30, 70).problema === null);
ok('3 y 33,33 %: se puede', cuenta(3, 33.33).problema === null);
ok('5 y 20 %: se puede', cuenta(5, 20).problema === null);
const ficha = (t: string) => {
  const x = ver(t).find((y) => y.regla === 'consorcio_cuentas')!;
  return fichaDelPunto(x, 'Las bases');
};
const alcanza = ficha(`${CONSORCIO}D.1 El número máximo de consorciados es de 3. D.2 El porcentaje mínimo de participación de cada consorciado es de 30%. D.3 El porcentaje mínimo de participación, para el integrante que acredite mayor experiencia, es de 60%.`);
ok('No se dice que es imposible: el máximo real es 2', alcanza.severidad === 'alto' && /máximo real es 2/.test(alcanza.problema) && !/imposible|ningún consorcio/i.test(JSON.stringify(alcanza)), alcanza);
ok('Con la suma a la vista', /120 % en total/.test(alcanza.problema) && /90 % en total/.test(alcanza.problema), alcanza.problema);
const nadie = ficha(`${CONSORCIO}D.1 El número máximo de consorciados es de 2. D.2 El porcentaje mínimo de participación de cada consorciado es de 40%. D.3 El porcentaje mínimo de participación, para el integrante que acredite mayor experiencia, es de 70%.`);
ok('Imposible con dos: crítico', nadie.severidad === 'critico' && /110 % en total/.test(nadie.problema), nadie);
ok('Lee el dato aunque falte el signo %', ver(`${CONSORCIO}D.1 El número máximo de consorciados es de 3. D.2 El porcentaje mínimo de participación de cada consorciado es de 40. Acreditación: promesa.`).some((x) => x.regla === 'consorcio_cuentas'));
ok('Un corchete sin llenar no toma el número de otro literal', reglas(`${CONSORCIO}D.1 El número máximo de consorciados es de [CONSIGNAR]. D.2 El porcentaje mínimo de participación de cada consorciado es de [CONSIGNAR EL PORCENTAJE]. D.3 El porcentaje.`).length === 0);

console.log('\n── Lo que se dice ──');
const TODAS = Object.keys(PRECEDENTES);
const probadas = new Map(SE_VE.map(([regla, t]) => [regla, ver(t).find((x) => x.regla === regla)!]));
const fichas = [...probadas].map(([regla, x]) => ({ regla, x, f: fichaDelPunto(x, 'Las bases') }));
ok('Hay un caso de cada regla de calificación', TODAS.filter((r) => !(r in PRECEDENTES_DE_CUENTAS) && !['afines', 'no_clave', 'funciones', 'garantia', 'duracion', 'proteccion', 'no_previsto'].includes(r)).every((r) => probadas.has(r)), TODAS.filter((r) => !probadas.has(r)));
ok('Todas, en un control que existe', fichas.every(({ f }) => !!controlPorId(f.control)));
ok('Sin «undefined» ni huecos', fichas.every(({ x, f }) => !/undefined|NaN|,\s*,|: \.|\s\./.test(analisisDelPunto(x, f, []) + f.solicitud + f.correccion)), fichas.filter(({ x, f }) => /undefined|NaN|,\s*,|: \.|\s\./.test(analisisDelPunto(x, f, []) + f.solicitud + f.correccion)).map(({ regla }) => regla));
ok('Lo que la Entidad pudo sustentar se consulta', fichas.filter(({ f }) => f.tipo === 'consulta').map(({ regla }) => regla).sort().join() === 'consorcio_fijo,consorcio_prohibido,desde_colegiatura,infra_medidas,infra_oficina', fichas.filter(({ f }) => f.tipo === 'consulta').map(({ regla }) => regla));
ok('No se proponen porcentajes del consorcio', !/\b(?:33|50|20|10)\s*%/.test(alcanza.correccion + nadie.correccion + alcanza.solicitud));
ok('Una resolución no se llama pronunciamiento', (() => {
  const x = probadas.get('horas_lectivas')!;
  const t = analisisDelPunto(x, fichaDelPunto(x, 'Las bases'), PRECEDENTES.horas_lectivas.map((p) => ({ ...p, documentId: 'd' }) as FuenteCitada));
  return /Qué han resuelto el Tribunal y el OECE/.test(t) && /• Resolución N° 3168-2026-TCP-S4: .*nulidad/.test(t) && /• Pronunciamiento N° 240-2026/.test(t);
})());

console.log('\n── En el requerimiento ──');
const TDR = `[[PÁGINA 1]]
8. REQUISITOS DE CALIFICACIÓN
A. CAPACIDAD LEGAL
Requisitos:
Licencia municipal de funcionamiento vigente.
Acreditación:
Copia simple.
[[PÁGINA 2]]
C.3 EQUIPAMIENTO ESTRATÉGICO
Requisitos:
Una (1) camioneta con antigüedad no mayor de cinco años.
Acreditación:
Copia simple de los documentos que sustenten la propiedad, la posesión o el alquiler.
[[PÁGINA 3]]
D. PARTICIPACIÓN EN CONSORCIO
D.1 El número máximo de consorciados es de tres (3).
D.2 El porcentaje mínimo de participación de cada consorciado es de 40%.`;
const hallazgo = (o: Partial<HallazgoDeAuditoria>) =>
  ({ id: 'm', control: '6.1.1', categoria: 'otro', severidad: 'medio', titulo: '', descripcion: '', recomendacion: '', ubicacion: '', extracto_literal: '', fundamento_normativo: [], ...o }) as HallazgoDeAuditoria;
const base = {
  regimen: 'seleccion', objeto_contratacion: 'servicios', resumen_ejecutivo: '', stats: { criticos: 0, altos: 0, medios: 3, bajos: 0 }, consultas: [],
  hallazgos: [
    hallazgo({ id: 'm1', titulo: 'La licencia de funcionamiento no es una habilitación', extracto_literal: 'Licencia municipal de funcionamiento vigente' }),
    hallazgo({ id: 'm2', control: '6.3.3', titulo: 'Los porcentajes del consorcio suman 120 %', extracto_literal: 'El porcentaje mínimo de participación de cada consorciado es de 40%' }),
    hallazgo({ id: 'm3', control: '6.3.1', titulo: 'No se dice la capacidad de carga', extracto_literal: 'Una (1) camioneta con antigüedad no mayor de cinco años', recomendacion: 'Indicar la capacidad.' }),
  ],
  controles: ['6.1.1', '6.3.1', '6.3.3', '6.3.2'].map((id) => ({ id, estado: 'conforme', motivo: 'x' })),
} as unknown as AuditoriaDeRequerimiento;
const fuentes = Object.values(PRECEDENTES).flat().map((p) => ({ ...p, documentId: 'd' }) as FuenteCitada);
const r = aplicarPersonalYGarantia(base, TDR, fuentes);
const de = (x: string) => [...r.hallazgos, ...(r.consultas ?? [])].find((h) => h.id === `personal_y_garantia_${x}`);
ok('Salen los tres', !!de('legal_ajeno') && !!de('equipo_condiciones') && !!de('consorcio_cuentas'), r.hallazgos.map((h) => h.id));
ok('Lo que el modelo dijo de lo mismo se quita; lo demás se queda', !r.hallazgos.some((h) => ['m1', 'm2'].includes(h.id)) && r.hallazgos.some((h) => h.id === 'm3'), r.hallazgos.map((h) => h.id));
ok('Cada uno en su página', /Pág\. 1/.test(de('legal_ajeno')?.ubicacion ?? '') && /Pág\. 2/.test(de('equipo_condiciones')?.ubicacion ?? '') && /Pág\. 3/.test(de('consorcio_cuentas')?.ubicacion ?? ''), [de('legal_ajeno')?.ubicacion, de('consorcio_cuentas')?.ubicacion]);
ok('Los controles quedan con observación', ['6.1.1', '6.3.1', '6.3.3'].every((id) => r.controles?.find((c) => c.id === id)?.estado === 'con_observacion') && r.controles?.find((c) => c.id === '6.3.2')?.estado === 'conforme');
const CARGO = `[[PÁGINA 1]]\nA. CAPACIDAD LEGAL\nRequisitos:\nLicencia municipal de funcionamiento vigente.\nAcreditación: Copia.\nC.2.1 EXPERIENCIA DEL PERSONAL CLAVE\nRequisitos:\nQuince (15) años de experiencia solo con el cargo de «Supervisor Integral» en entidades públicas.`;
const cita = 'Quince (15) años de experiencia solo con el cargo de «Supervisor Integral» en entidades públicas.';
const conMas = aplicarPersonalYGarantia({ ...base, controles: undefined, hallazgos: [
  hallazgo({ id: 'soloPublico', control: '6.2.2', titulo: 'Solo se admite el sector público', extracto_literal: cita, recomendacion: 'Admitir entidades privadas.' }),
  hallazgo({ id: 'cargo', control: '6.2.2', titulo: 'Restringe a un cargo y a entidades públicas', extracto_literal: cita, recomendacion: 'Admitir cargos equivalentes.' }),
  hallazgo({ id: 'todo', control: '6.2.2', titulo: 'Experiencia desproporcionada en entidades públicas', extracto_literal: cita, recomendacion: 'Reducir el tiempo solicitado y admitir cargos equivalentes en entidades públicas o privadas.' }),
  hallazgo({ id: 'sectorial', titulo: 'La licencia no es la habilitación del sector', extracto_literal: 'Licencia municipal de funcionamiento vigente', recomendacion: 'Exigir la autorización emitida por la SUCAMEC.' }),
] } as AuditoriaDeRequerimiento, CARGO, fuentes).hallazgos.map((h) => h.id);
ok('Lo que el modelo vio de más no se pierde: los años, el cargo y la habilitación que faltaba', conMas.includes('todo') && conMas.includes('sectorial') && conMas.includes('personal_y_garantia_solo_publico'), conMas);
ok('Y quien repite con menos, sí', !conMas.includes('soloPublico') && !conMas.includes('cargo'), conMas);
ok('En una compra de bienes, el equipamiento no está previsto', (() => {
  const b = aplicarPersonalYGarantia({ ...base, objeto_contratacion: 'bienes' }, TDR, fuentes);
  const h = b.hallazgos.find((x) => x.id === 'personal_y_garantia_no_previsto-equipamiento');
  return h?.severidad === 'critico' && b.stats.criticos === 1 && !b.hallazgos.some((x) => x.id.includes('equipo_condiciones'));
})());
ok('En un contrato menor no hay requisitos de las bases estándar', !aplicarPersonalYGarantia({ ...base, regimen: 'menor_8uit' }, TDR, fuentes).hallazgos.some((h) => h.id.startsWith('personal_y_garantia')));

void (async () => {
  console.log('\n── En las bases ──');
  const texto = aplanarBases(TDR.replace(/\[\[PÁGINA \d+\]\]\n/g, ''));
  const b = { texto } as Parameters<typeof controlDePersonalYGarantia>[0];
  const cap = (estandar: string) => [{ rotulo: 'CAPÍTULO III', titulo: 'REQUERIMIENTO', desde: 0, bases: texto, estandar }] as unknown as CapituloDeLasBases[];
  const c = await controlDePersonalYGarantia(b, cap('REQUISITOS DE CALIFICACIÓN EQUIPAMIENTO ESTRATÉGICO INFRAESTRUCTURA ESTRATÉGICA'), undefined, undefined);
  ok('Los mismos tres', ['legal_ajeno', 'equipo_condiciones', 'consorcio_cuentas'].every((k) => c.hallazgos.some((h) => h.id.endsWith(k))), c.hallazgos.map((h) => h.id));
  const sin = await controlDePersonalYGarantia(b, cap('REQUISITOS DE CALIFICACIÓN CAPACIDAD LEGAL'), undefined, undefined);
  ok('Si el formato no trae el equipamiento, se dice eso', sin.hallazgos.some((h) => h.id.endsWith('no_previsto-equipamiento') && h.severidad === 'critico'), sin.hallazgos.map((h) => h.id));
  const nada = await controlDePersonalYGarantia(b, [], undefined, undefined);
  ok('Sin el Capítulo III no se afirma', !nada.hallazgos.some((h) => h.id.includes('no_previsto')));
  const quedan = sinLoQueCubrenLosControles([{ titulo: 'La licencia no es habilitación', enLasBases: 'Licencia municipal de funcionamiento vigente', analisis: '' } as HallazgoBases], c.controles, texto);
  ok('Y lo que el modelo repite se quita', quedan.length === 0);

  console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
})();
