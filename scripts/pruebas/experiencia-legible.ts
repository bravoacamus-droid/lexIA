#!/usr/bin/env tsx
/**
 * La experiencia como en la maqueta de César (22/12/2026): entidad, número,
 * folios y montos de cada contrato, y observaciones cortas. Con texto
 * inventado. Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/experiencia-legible.ts
 */
import type { ContratacionEvaluada, Evidencia } from '../../src/lib/evaluacion/etapas';
import { contratoEnSusPaginas } from '../../src/lib/evaluacion/experiencia';
import { completarConLaEvidencia, conflictoEnBreve, nombreLegible, observacionesLegibles, resumenDeLaExperiencia } from '../../src/lib/evaluacion/experiencia-legible';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) { fallas++; if (extra !== undefined) console.log('   ', JSON.stringify(extra)); }
};
const c = (n: string, x: Partial<ContratacionEvaluada> = {}): ContratacionEvaluada => ({ n, cliente: '', objeto: `Objeto ${n}`, folios: '', montoDeclarado: 1000 * Number(n), montoQueConsta: 1000 * Number(n), participacion: 100, importe: 1000 * Number(n), documentoDeCierre: 'Constancia', estado: 'computa', observaciones: [], ...x });
const ev = (documento: string, ubicacion: string, cita = ''): Evidencia => ({ documento, ubicacion, cita });
const SIN = 'no consta el monto con la conformidad, la constancia de prestación o el comprobante de pago cancelado que pide la «Acreditación» de las Bases (CERTIFICADO DE CONFORMIDAD DE SERVICIO, página 71, no indica monto); no se computa.';

console.log('— Lo que faltaba sale de la lista de documentos —');
{
  const lista = [c('1', { montoDeclarado: 76_843.7, montoQueConsta: 192_109.24, participacion: 40, importe: 76_843.7 }), c('2', { montoDeclarado: 45_000, montoQueConsta: null, participacion: 90, importe: 0, cliente: 'MUNICIPALIDAD DISTRITAL DE EJEMPLO', folios: 'páginas 63 a 71', estado: 'por_verificar', observaciones: [SIN] })];
  const r = completarConLaEvidencia(lista, [
    ev('Anexo N° 11', 'Folio 017', 'Suman S/ 121,843.70; el primero S/ 76,843.70'),
    ev('Contrato N° 104-2023-EJ y Conformidad', 'Folios 019-029', 'Municipalidad Distrital de Ejemplo Norte, monto S/ 192,109.24, importe S/ 76,843.70'),
    ev('Contrato AMC N° 002-2014-EJ y Constancia', 'Folios 063-071', 'monto S/ 50,000.00, importe S/ 45,000.00'),
  ]);
  const [a, b] = r.contrataciones;
  ok(a.cliente === 'Municipalidad Distrital de Ejemplo Norte' && a.contrato === 'Contrato N° 104-2023-EJ' && a.folios === 'Folios 019-029', 'entidad, número y folios del contrato sin observaciones', a);
  ok(b.contrato === 'Contrato AMC N° 002-2014-EJ' && b.montoDelContrato === 50_000 && b.cliente === 'Municipalidad Distrital de Ejemplo', 'el monto del contrato, por la participación, y el nombre legible', b);
  ok(b.estado === 'no_computa', 'sin monto acreditado: «No computa», como en la maqueta');
  ok(r.sueltas.length === 1 && /Anexo/.test(r.sueltas[0].documento), 'el anexo queda como lo presentado, aunque nombre importes');
  const t = resumenDeLaExperiencia([...r.contrataciones, c('3', { estado: 'por_verificar' })], { exigido: 249_000, declarado: 121_843.7, computable: 76_843.7 }, 'con lo que el postor declara en ellas se alcanzaría lo exigido.');
  ok(/La revisión del contrato 3 queda pendiente del comité; el contrato 2 no se computa por falta de acreditación del monto\./.test(t) && /se alcanzaría lo exigido/.test(t), 'el resumen dice cuáles y por qué', t);
}

console.log('\n— Ante la duda no se une nada —');
{
  const iguales = [c('1', { montoDeclarado: 5000 }), c('2', { montoDeclarado: 5000 })];
  const r = completarConLaEvidencia(iguales, [ev('Contrato N° 9-2024-EJ', 'Folio 20', 'S/ 5,000.00')]);
  ok(r.contrataciones.every((x) => !x.contrato) && r.sueltas.length === 1, 'dos contratos del mismo importe: el documento queda aparte');
  const conHojas = completarConLaEvidencia([{ ...iguales[0], folios: 'páginas 10 a 15' }, { ...iguales[1], folios: 'páginas 18 a 25' }], [ev('Contrato N° 9-2024-EJ', 'Folio 20', 'S/ 5,000.00')]);
  ok(conHojas.contrataciones[1].contrato === 'Contrato N° 9-2024-EJ', 'salvo que las hojas digan de cuál es');
  const declarado = completarConLaEvidencia([c('1', { montoDeclarado: 40_000, montoQueConsta: null, participacion: 50 })], [ev('Contrato N° 1-2024-EJ', 'Folio 3', 'monto S/ 40,000.00')]);
  ok(declarado.contrataciones[0].montoDelContrato === undefined, 'lo declarado no se toma por el monto del contrato');
  ok(completarConLaEvidencia([c('1', { contrato: 'Orden de Servicio N° 4', montoDelContrato: 9 })], []).contrataciones[0].contrato === 'Orden de Servicio N° 4', 'lo que ya leyó la evaluación se respeta');
}

console.log('\n— Observaciones cortas —');
{
  const o = observacionesLegibles(c('1', { observaciones: ['no cuadra entre sus documentos —según su lectura, El plazo en la conformidad (página 60) indica 90 días calendario, mientras que el contrato (página 39) indica 180 días calendario (pág. 39, 60); según su lectura, La conformidad (página 60) indica un plazo original de 90 días calendario, mientras que el contrato (página 39) establece un plazo total de 180 días calendario, con 30 para la liquidación (pág. 39, 60)—; el comité debe revisarlo.'] }));
  ok(o.length === 2 && /90 días/.test(o[0]) && o[1] === 'Corresponde al comité verificar la diferencia.' && !/\(pág\./.test(o[0]), 'la misma diferencia leída dos veces sale una', o);
  const dos = observacionesLegibles(c('1', { observaciones: ['no cuadra entre sus documentos —según su lectura, el acta dice julio de 2018 (página 88); según su lectura, la constancia nombra a otra entidad contratante (página 92)—; el comité debe revisarlo.'] }));
  ok(dos.length === 3 && /las diferencias/.test(dos[2]), 'dos diferencias distintas quedan las dos', dos);
  const s = observacionesLegibles(c('1', { observaciones: [SIN] }));
  ok(s[0] === 'Certificado de conformidad de servicio, página 71, no indica monto.' && /conforme a las Bases/.test(s[1]), 'sin monto: qué documento y qué falta', s);
  const conNota = SIN.replace('); no se', '): la conformidad (página 71) es ilegible; no se');
  ok(/ilegible/.test(observacionesLegibles(c('1', { observaciones: [conNota] })).join(' ')), 'si además hay otra razón, no se pierde');
  ok(completarConLaEvidencia([c('1', { montoQueConsta: null, estado: 'no_computa', observaciones: [conNota] })], []).contrataciones[0].estado === 'no_computa', 'y sigue sin computar');
}

console.log('\n— Nombres, choque de criterios y número de contrato —');
ok(nombreLegible('EMPRESA DE EJEMPLO S.A.C.') === 'EMPRESA DE EJEMPLO S.A.C.', 'una razón social no se toca');
ok(/queda para el comité.*«cumple»/.test(conflictoEnBreve('La verificación del requisito concluyó «queda para el comité» y la lectura con la jurisprudencia, «cumple»: texto largo') ?? ''), 'el choque, en una frase');
ok(conflictoEnBreve('La oferta fija un rango de días.') === null, 'otro texto se muestra entero');
ok(contratoEnSusPaginas('Contrato N° 012-2024-EJ', ['CONTRATO Nº 012 - 2024 - EJ del servicio']) && !contratoEnSusPaginas('Contrato N° 013-2024-EJ', ['CONTRATO Nº 012-2024-EJ']) && !contratoEnSusPaginas('', ['x']), 'un número que no está en sus páginas no se guarda');

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);
