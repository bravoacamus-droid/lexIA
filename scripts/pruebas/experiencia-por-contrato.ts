/**
 * La experiencia del postor, cada contrato por separado (César, 22/12/2026),
 * también en lo evaluado antes de las tarjetas y después de que alguien
 * decidió el requisito. Con texto inventado. Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/experiencia-por-contrato.ts
 */
import type { ContratacionEvaluada, FichaRequisito } from '../../src/lib/evaluacion/etapas';
import { cuentaDeLaExperiencia, type Contratacion } from '../../src/lib/evaluacion/experiencia';
import { separarExperiencia } from '../../src/lib/evaluacion/experiencia-por-contrato';
import { sustentoDeLaFicha } from '../../src/lib/evaluacion/items-de-ficha';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const ficha: FichaRequisito = { id: 'experiencia', requisito: 'Experiencia del postor en la especialidad', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Acredita.', jurisprudencia: [], resultado: 'cumple', confianza: 'alta' };
const contrato = (n: string, x: Partial<Contratacion> = {}): Contratacion =>
  ({
    n, cliente: `Municipalidad de ejemplo ${n}`, objeto: `Supervisión de la obra de ejemplo ${n}: vías — tramo norte`, tipo: 'servicio', folio: `páginas ${n}1 a ${n}9`, montoDeclarado: 100_000, montoQueConsta: 100_000,
    documentoDeCierre: `Constancia de prestación, página ${n}9 (original)`, participacion: 100, consorcioSinPorcentaje: false, tieneModificaciones: false, sustentoModificaciones: '', montoFinalCierto: null, notas: [], descartada: false,
    similarDudoso: '', incongruencias: [], montoIncongruente: false, ...x,
  }) as Contratacion;
const EXTRACTO = 'Monto facturado acumulado equivalente a S/ 300,000.00. Acreditación: contratos u órdenes de servicio con su conformidad o constancia de prestación, o comprobantes de pago cancelados.';
const cuenta = (lista: Contratacion[], general: number | null = 300_000) => cuentaDeLaExperiencia({ ficha, extracto: EXTRACTO, objeto: 'servicio', esMype: false, general, mype: null, fallidas: 0, lista });

const clave = (c: ContratacionEvaluada) => [c.n, c.cliente, c.folios, c.objeto, c.especialidad ?? '', c.montoDeclarado, c.montoQueConsta, c.participacion, c.importe, c.documentoDeCierre, c.estado].join('|');

console.log('— Del texto salen las mismas tarjetas que guarda la cuenta —');
const casos: Array<[string, Contratacion[]]> = [
  ['todas computan', [contrato('1'), contrato('2', { participacion: 40, montoQueConsta: 192_109.24, montoDeclarado: 76_843.7, especialidad: 'Vías urbanas' }), contrato('3')]],
  ['sin monto, solo SIAF y consorcio sin porcentaje', [contrato('1'), contrato('2', { montoQueConsta: null, documentoDeCierre: 'Certificado de conformidad, página 29, no indica monto' }), contrato('3', { montoQueConsta: null, notas: ['solo presenta el reporte SIAF'] }), contrato('4', { consorcioSinPorcentaje: true, participacion: 50 })]],
  ['lo que no cuadra entre documentos', [contrato('1', { incongruencias: ['según su lectura, la conformidad (página 60) dice 90 días y el contrato (página 39), 180 días'] }), contrato('2', { participacion: 50, montoQueConsta: 200_000 }), contrato('3')]],
  ['cliente con coma y con paréntesis', [contrato('1', { cliente: 'Empresa de ejemplo S.A. (en liquidación), sede norte', documentoDeCierre: '', montoQueConsta: null }), contrato('2')]],
];
for (const [nombre, lista] of casos) {
  const r = cuenta(lista);
  const s = separarExperiencia(r.hallazgo);
  const a = (r.contrataciones ?? []).map(clave);
  // Sin observaciones, el texto no nombra al cliente ni los folios.
  const b = (s?.contrataciones ?? []).map((c, i) => clave(c.cliente ? c : { ...c, cliente: r.contrataciones![i].cliente, folios: r.contrataciones![i].folios }));
  ok(s && JSON.stringify(a) === JSON.stringify(b), nombre);
  if (JSON.stringify(a) !== JSON.stringify(b)) console.log(a.filter((x, i) => x !== b[i]), b.filter((x, i) => x !== a[i]));
  ok(JSON.stringify(s?.montos) === JSON.stringify(r.montosDeLaExperiencia), `  y los mismos montos de cabecera (${JSON.stringify(s?.montos)})`);
  ok(s && !/Contrataciones revisadas|Contratación \S+ \([^)]*\): /.test(s.breve) && /^Conclusión/.test(s.breve), '  el sustento queda en la conclusión');
}

console.log('\n— Después de decidir —');
{
  const r = cuenta(casos[1][1]);
  const decidida: FichaRequisito = { ...r, resultado: 'no_cumple', hallazgo: `Decisión de quien evalúa: No consta el monto (página 29). (Lo que advirtió el análisis: ${r.hallazgo})` };
  const s = sustentoDeLaFicha(decidida);
  ok(s.conTarjetas && s.contrataciones?.length === 4, 'las tarjetas siguen ahí');
  ok(s.despues.length === 1 && s.despues[0].texto === 'No consta el monto (página 29).', 'lo decidido se muestra aparte del análisis');
  ok(!/Contrataciones revisadas/.test(s.analisis) && s.texto.startsWith('Decisión de quien evalúa: ') && s.texto.endsWith(')'), 'y el acta lleva la decisión con la conclusión, sin el detalle repetido');
  const { contrataciones: _c, sustentoBreve: _s, largoDelHallazgo: _l, montosDeLaExperiencia: _m, ...antigua } = decidida;
  const t = sustentoDeLaFicha(antigua);
  ok(t.conTarjetas && t.contrataciones?.length === 4 && t.montos?.exigido === 300_000, 'una evaluación anterior, ya decidida, también se separa');
  const dos = sustentoDeLaFicha({ ...antigua, hallazgo: `Decisión de quien evalúa: Conforme. (Lo que advirtió el análisis: Subsanación: presentó la constancia. (Observación original: ${r.hallazgo}))` });
  ok(dos.despues.length === 2 && dos.contrataciones?.length === 4, 'decidida después de subsanar');
}

console.log('\n— Lo que no calza se deja entero —');
{
  const otro = 'Conclusión: cumple. Contrataciones revisadas: tres contratos conformes.';
  const s = sustentoDeLaFicha({ hallazgo: otro });
  ok(!s.conTarjetas && s.texto === otro && s.analisis === otro, 'un texto con otra forma no se parte');
  const f = sustentoDeLaFicha({ hallazgo: 'Decisión de quien evalúa: Conforme. (Lo que advirtió el análisis: Falta la firma.)' });
  ok(f.despues[0].texto === 'Conforme.' && f.analisis === 'Falta la firma.' && !f.conTarjetas, 'en cualquier requisito la decisión se lee aparte');
  const r = cuenta(casos[0][1]);
  const m = separarExperiencia(r.hallazgo.replace(/monto computable S\/ [\d,.]+/, 'monto computable S/ 999,999.00'));
  ok(m && m.contrataciones.every((c) => c.importe === null), 'si los importes no suman lo concluido, no se afirma el de cada uno');
}

console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo en orden');
process.exit(fallas ? 1 : 0);
