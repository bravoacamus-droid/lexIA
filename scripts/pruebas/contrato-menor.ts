/**
 * Un requerimiento de contrato menor (≤ 8 UIT) con errores puestos a
 * propósito, para comprobar las reglas propias de César (respuestas al doc
 * 18 y «Criterios para la evaluación de requerimientos», 01/12/2026): lo
 * que se debe observar y, sobre todo, lo que NO.
 *
 * El texto es inventado. Llama a Gemini de verdad (unos centavos) y solo
 * lee la base. Las reglas sin IA se prueban en `indice-maestro.ts`.
 *
 * Uso: npx tsx scripts/pruebas/contrato-menor.ts
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { generateText } from 'ai';
import { createClient } from '@supabase/supabase-js';
import { generatorModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { promptDeAuditoriaTdr } from '@/lib/ai/evaluator-prompts';
import { fusionarConElContraste, normalizarAuditoria, reforzarAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { evaluarIndice } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { NOMBRE_ESTADO, controlPorId, esDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { articulosCitados, citaComprobada } from '@/lib/evaluacion/requerimiento/normas';

const CTX = { regimen: 'menor_8uit', objeto: 'servicios' } as const;

const TEXTO = `[[PÁGINA 1]]
TÉRMINOS DE REFERENCIA
1. DENOMINACIÓN DE LA CONTRATACIÓN
Servicio de limpieza de tanques de agua de la sede central.
2. FINALIDAD PÚBLICA
Asegurar agua en condiciones adecuadas para los trabajadores y usuarios de la sede central.
3. QUÉ SE NECESITA Y PARA QUÉ
Se requiere limpiar y desinfectar los dos tanques de la sede para que el agua almacenada sea apta para el uso diario.
4. DESCRIPCIÓN DEL SERVICIO
El servicio comprende el vaciado, la limpieza, la desinfección y la puesta en uso de dos (2) tanques de concreto de 10 m3 cada uno, ubicados en la azotea. El contratista entrega un informe con fotografías de cada tanque antes y después.
5. LUGAR Y PLAZO
El servicio se presta en la sede central, Av. Ejemplo 123, en un plazo de cinco (5) días calendario.
[[PÁGINA 2]]
6. REQUISITOS DEL PROVEEDOR
a) Constancia de RNP vigente y ficha RUC impresas.
b) Acreditar un monto facturado acumulado de S/ 150,000.00 en servicios similares durante los quince (15) años anteriores a la presentación de ofertas, con los anexos de las bases estándar.
c) Un (1) jefe de servicio, ingeniero sanitario colegiado, con maestría y diez (10) años de experiencia exclusivamente en el sector público.
7. CONFORMIDAD
La conformidad la otorga la Oficina de Servicios Generales en un plazo de siete (7) días de recibido el informe.
8. PENALIDADES
Las penalidades por mora y otras penalidades se aplican, en conjunto, hasta un máximo de quince por ciento (15%) del monto del contrato.
9. SOLUCIÓN DE CONTROVERSIAS
Las controversias se resuelven mediante arbitraje institucional.
10. CLÁUSULA ANTICORRUPCIÓN Y ANTISOBORNO
[CONSIGNAR LA CLÁUSULA ANTICORRUPCIÓN Y ANTISOBORNO]
11. CONFIDENCIALIDAD
El contratista mantiene en reserva la información a la que acceda durante el servicio.`;

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

void (async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const t0 = Date.now();
  const [r, indice] = await Promise.all([
    generateText({
      model: generatorModel,
      system: promptDeAuditoriaTdr({ ...CTX, conPaginas: true }),
      prompt: `Audita el siguiente requerimiento. Devuelve EXCLUSIVAMENTE el JSON con la auditoría completa.\n\n${TEXTO}`,
      temperature: 0.2,
      maxTokens: 32000,
    }),
    evaluarIndice(db, TEXTO, { ...CTX, conPaginas: true }, { limiteMs: 170_000 }),
  ]);
  const auditor = { ...normalizarAuditoria(parseJsonLoose<Record<string, unknown>>(r.text), CTX.regimen), regimen: CTX.regimen, objeto_contratacion: CTX.objeto };
  const final = await reforzarAuditoria(db, TEXTO, fusionarConElContraste(auditor, indice), undefined, 110_000);
  console.log(`Tiempo: ${((Date.now() - t0) / 1000).toFixed(0)} s · ${final.hallazgos.length} hallazgos\n`);

  const de = (id: string) => final.hallazgos.filter((h) => esDelControl(h, id));
  const estado = (id: string) => final.controles?.find((c) => c.id === id);
  const todo = (h: (typeof final.hallazgos)[number]) => `${h.titulo} ${h.extracto_literal} ${h.descripcion} ${h.recomendacion}`;
  const alguno = (re: RegExp, ids?: string[]) => final.hallazgos.filter((h) => re.test(todo(h)) && (!ids || ids.some((id) => esDelControl(h, id))));

  console.log('Lo que debe observar');
  const tope = final.hallazgos.find((h) => h.id === 'calculo_tope_de_penalidades');
  ok(tope?.fundamento_normativo?.some((f) => /229\.2/.test(f.norma)), 'penalidades hasta 15 %: supera el tope, por el 229.2');
  ok(alguno(/arbitraje/i, ['3.10.1']).length > 0 && estado('3.10.1')?.estado === 'con_observacion', 'arbitraje: las controversias van por conciliación (Observado, no Omitido)');
  ok(alguno(/monto facturado|150[,.]?000/i).length > 0, 'experiencia desproporcionada');
  ok(alguno(/maestr[íi]a|diez \(10\) años|sector público/i).length > 0, 'personal desproporcionado');
  ok(alguno(/RNP/i).length > 0 || estado('5.1.1')?.estado === 'no_verificable', 'constancia de RNP y ficha RUC: se observa, o pide el monto por la excepción de 1 UIT');
  const faltan = final.hallazgos.flatMap((h) => (h.omision ? [h.omision.id] : [])).sort();
  ok(faltan.includes('3.11.3/b'), 'falta la resolución por incumplimiento con sus causales (227.5 y 229.3)');
  ok(faltan.includes('3.11.3/a'), 'un «[CONSIGNAR…]» no acredita la cláusula anticorrupción: falta');
  ok(estado('3.11.3')?.estado === 'omitido', '3.11.3 queda «Omitido»');

  console.log('\nLo que NO debe observar');
  ok(faltan.every((id) => ['3.11.3/a', '3.11.3/b'].includes(id)), `no hay otras omisiones (${faltan.join(', ')})`);
  ok(!de('1.2.3').some((h) => h.omision) && estado('1.2.3')?.estado !== 'omitido', 'el objetivo está con otro título («Qué se necesita y para qué»)');
  ok(de('4.3.1').length === 0 && estado('4.3.1')?.estado === 'no_verificable', 'no regular el pago: «No verificable», rige el artículo 67 de la Ley');
  ok(de('4.3.2').length === 0, 'ni observa que falten los documentos para el pago, que no son exigibles');
  ok(estado('1.2.3')?.estado === 'conforme' && ['conforme', 'con_observacion'].includes(estado('2.1.1')?.estado ?? ''), 'el objetivo y el alcance se evalúan aunque estén con otro título');
  ok(!/completos/.test(estado('2.2.2')?.falta ?? ''), 'no pide los términos de referencia completos: los tiene');
  ok(final.hallazgos.filter((h) => /CONSIGNAR|anticorrupci/i.test(todo(h))).length === 1, 'la cláusula sin completar sale una sola vez');
  ok(!['3.1.1', '3.2.1'].some((id) => de(id).length > 0), 'no exige modalidad de pago ni sistema de entrega');
  ok(!alguno(/inicio del (?:plazo|c[óo]mputo)|cu[áa]ndo inicia/i, ['3.3.1']).length, 'no observa que falte el inicio del plazo (228.5)');
  ok(!alguno(/siete \(7\)/i, ['4.2.1']).some((h) => /plazo.{0,40}(?:excesiv|supera|excede)/i.test(h.descripcion)), 'no observa la conformidad en siete días');
  ok(final.hallazgos.every((h) => !h.posible_nulidad) && !final.hallazgos.some((h) => /nulidad/i.test(todo(h))), 'no habla de nulidad');
  const conReglasAjenas = final.hallazgos.filter((h) =>
    /(?:seg[úu]n|conforme a|exigen?|establecen?|previst[oa]s? en) las? bases? est[áa]ndar|estrategia de contrataci[óo]n/i.test(`${h.descripcion} ${h.recomendacion}`),
  );
  ok(conReglasAjenas.length === 0, `no se apoya en bases estándar ni en la estrategia de contratación${conReglasAjenas.length ? `: ${conReglasAjenas.map((h) => h.titulo).join(' | ')}` : ''}`);
  const ajenos = final.hallazgos.flatMap((h) =>
    [...(h.fundamento_normativo ?? []).map((f) => (f.articulo && f.articulo.length <= 60 ? `${f.articulo} de ${f.norma}` : f.norma)), h.descripcion, h.recomendacion].filter(
      (t) => articulosCitados(t).length > 0 && !citaComprobada(t, 'menor_8uit'),
    ),
  );
  ok(ajenos.length === 0, `no cita artículos de los procedimientos de selección${ajenos.length ? `: ${ajenos.map((t) => t.slice(0, 160)).join(' | ')}` : ''}`);
  ok((final.controles ?? []).every((c) => c.estado !== 'no_previsto' && (c.estado !== 'no_verificable' || c.falta)), 'estados de César; «No verificable» dice qué falta');
  ok((final.controles ?? []).filter((c) => c.estado === 'no_evaluado').length <= 2, 'casi todo se pudo evaluar');

  console.log('\nHallazgos:');
  for (const h of final.hallazgos) {
    console.log(`· [${h.severidad}] ${h.control ?? '—'}${h.tambien ? ` (+${h.tambien.join(', ')})` : ''} ${h.titulo} (${h.origen})\n    ${h.descripcion.slice(0, 380)}`);
    for (const f of (h.fundamento_normativo ?? []).slice(0, 3)) console.log(`    - ${f.norma}${f.articulo ? ` — ${f.articulo.slice(0, 330)}` : ''}`);
    for (const d of h.discrepancias ?? []) console.log(`    ⇄ ${d.punto}: ${d.criterios.map((c) => `${c.numero} (${c.postura})`).join(' / ')} → ${d.aplicable ?? 'no uniforme'}`);
  }
  console.log('\nControles:');
  for (const c of final.controles ?? []) {
    if (c.estado !== 'no_corresponde') console.log(`· ${c.id} ${controlPorId(c.id)!.nombre} → ${NOMBRE_ESTADO[c.estado]}: ${c.motivo.slice(0, 220)}${c.falta ? ` [falta: ${c.falta}]` : ''}`);
  }
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();
