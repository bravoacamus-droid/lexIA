/**
 * Ejecución contractual: lo que el documento 28 de César (21/12/2026) y sus
 * modelos corrigen de lo que ya había. Sin base, sin red, sin IA.
 *
 *   · La DEC no firma el acta de suspensión: emite el informe técnico, y el
 *     acta la suscriben la Entidad y el contratista.
 *   · La penalidad no se resuelve: se comunica al contratista.
 *   · El complementario es un contrato nuevo, no una resolución.
 *
 *   npx tsx scripts/pruebas/doc28-ejecucion.ts
 */
import { documentoRecomendado, MATRIZ, type Contexto } from '../../src/lib/ejecucion/matriz';
import { apartadosDe } from '../../src/lib/ejecucion/redaccion';
import { documentoADocx, documentoEnMarkdown } from '../../src/lib/ejecucion/documento';
import type { Perfil } from '../../src/lib/ejecucion/catalogo';
import { calcular, centimos, r2, type Insumos } from '../../src/lib/ejecucion/calculos';
import { montosQueNoCuadran } from '../../src/lib/ejecucion/auditoria';
import type { BorradorDeDocumento, Ficha } from '../../src/lib/ejecucion/tipos';

let fallas = 0;
function ok(cond: boolean, msg: string, detalle?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (detalle !== undefined) console.log('   ', typeof detalle === 'string' ? detalle.slice(0, 400) : detalle);
  }
}

const ctx = (perfil: Perfil, extra: Partial<Contexto> = {}): Contexto => ({ perfil, tipo: 'servicios', sistemaEntrega: null, supervisado: null, regimen: 'ley_32069', respuestas: {}, ...extra });

(async () => {
  console.log('— Qué documento emite cada uno —');
  const susDec = documentoRecomendado('dec', 'suspension', ctx('dec'));
  ok(susDec.tipo === 'informe_dec' && /Informe técnico/.test(susDec.titulo), 'suspensión: la DEC emite el informe técnico', susDec);
  ok(documentoRecomendado('aga', 'suspension', ctx('aga')).tipo === 'acta', 'suspensión: el acta queda para quien la suscribe');
  const penAga = documentoRecomendado('aga', 'penalidad', ctx('aga'));
  ok(penAga.tipo === 'carta' && /Comunicación de la penalidad/.test(penAga.titulo), 'penalidad: la autoridad la comunica, no la resuelve', penAga);
  ok(documentoRecomendado('titular', 'penalidad', ctx('titular')).tipo === 'carta', 'lo mismo si firma el Titular');
  ok(documentoRecomendado('dec', 'penalidad', ctx('dec')).tipo === 'informe_dec', 'la DEC sigue calculándola en su informe');
  ok(/descargo/i.test(documentoRecomendado('contratista', 'penalidad', ctx('contratista')).titulo), 'el contratista sigue con su carta de descargo');
  const comp = documentoRecomendado('aga', 'complementario', ctx('aga'));
  ok(comp.tipo === 'contrato' && comp.titulo === 'Contrato complementario', 'complementario: un contrato nuevo, sin resolución', comp);
  ok(documentoRecomendado('aga', 'liquidacion', ctx('aga')).tipo === 'resolucion', 'la liquidación no cambia');

  console.log('\n— La cadena documental —');
  const cadenaSus = MATRIZ.suspension.cadena(ctx('dec'));
  ok(cadenaSus.some((p) => p.perfil === 'aga' && /Acta de suspensión/.test(p.documento)) && !cadenaSus.some((p) => p.perfil === 'dec' && /Acta/.test(p.documento)), 'el acta de suspensión no es de la DEC');
  const cadenaPen = MATRIZ.penalidad.cadena(ctx('dec')).map((p) => p.documento);
  ok(cadenaPen.findIndex((d) => /Comunicación/.test(d)) > cadenaPen.findIndex((d) => /cálculo/.test(d)), 'la penalidad se comunica después del informe de cálculo', cadenaPen);

  console.log('\n— Los apartados —');
  ok(apartadosDe('carta', 'penalidad', 'aga').join('|') === 'Antecedentes|De la penalidad|Del importe y su aplicación', 'la comunicación de la penalidad tiene sus tres apartados');
  ok(apartadosDe('carta', 'penalidad', 'contratista').includes('PETITORIO'), 'la carta del contratista conserva los suyos');
  const clausulas = apartadosDe('contrato', 'complementario');
  ok(clausulas.length === 19 && clausulas[0] === 'ANTECEDENTES' && clausulas.includes('PENALIDAD POR MORA') && clausulas.at(-1) === 'DOMICILIO Y COMUNICACIONES', 'el contrato complementario con sus cláusulas');

  console.log('\n— El Word del contrato complementario —');
  const ficha: Ficha = {
    numero_contrato: { valor: 'Contrato N.° 001-2026-EJ' },
    objeto: { valor: 'el servicio de limpieza de la sede de ejemplo' },
    entidad: { valor: 'Entidad de ejemplo' },
    contratista: { valor: 'Servicios de Ejemplo S.A.C.' },
  } as never;
  const borrador: BorradorDeDocumento = {
    generadoEn: '2026-12-21T15:00:00Z',
    version: 1,
    nivel: 'borrador_condicionado',
    tipo: 'contrato',
    titulo: 'Contrato complementario',
    asunto: 'Contrato complementario',
    referencias: [],
    secciones: clausulas.map((t) => ({ titulo: t, parrafos: [`Texto de la cláusula ${t.toLowerCase()}.`] })),
    pendientes: [],
    actuacion: 'complementario',
  } as never;
  const md = documentoEnMarkdown({ borrador, perfil: 'aga', ficha, anio: 2026 });
  ok(/CONTRATO COMPLEMENTARIO N\.° \[●\]/.test(md) && /DERIVADO DEL CONTRATO N\.° 001-2026-EJ/.test(md), 'el título dice que es un contrato derivado del original', md.slice(0, 300));
  ok(/la contratación complementaria del servicio de limpieza/.test(md) && !/ de el /.test(md), '«del servicio», no «de el servicio»');
  ok(/«LA ENTIDAD»/.test(md) && /«EL CONTRATISTA»/.test(md), 'la introducción identifica a las partes');
  ok(/CLÁUSULA DÉCIMA NOVENA: DOMICILIO Y COMUNICACIONES/.test(md) && !/CLÁUSULA 1\d/.test(md), 'las cláusulas pasan de la décima con su ordinal');
  ok(!/ADENDA|SE RESUELVE/.test(md), 'no es una adenda ni una resolución');
  ok(/las partes lo firman por duplicado/.test(md) && /EL CONTRATISTA/.test(md), 'cierra con las firmas de las partes');
  const docx = await documentoADocx({ borrador, perfil: 'aga', ficha, anio: 2026 });
  ok(docx.length > 5000, 'el Word se compone');

  console.log('\n— Las cuentas, exactas (doc 28, §6.3) —');
  ok(centimos(1.005) === 101 && r2(1.005) === 1.01, '1.005 se redondea a 1.01 (la coma flotante daba 1.00)', r2(1.005));
  ok(r2(0.1 + 0.2) === 0.3 && r2(-1.005) === -1.01 && r2(2.675) === 2.68, 'sumas y negativos sin ruido');
  const insumos = (respuestas: Record<string, string>, monto = 'S/ 4,569.43', plazo = '16'): Insumos => ({
    actuacion: 'penalidad',
    tipo: 'bienes',
    sistemaEntrega: null,
    ficha: { monto_original: { valor: monto }, monto_vigente: { valor: monto }, plazo_dias: { valor: plazo } },
    respuestas,
    hoy: '2026-12-21',
    regimen: 'ley_32069',
  });
  const mora = calcular(insumos({ tipo_penalidad: 'Penalidad por mora', dias_atraso: '3', mora_previa: '0', otras_previas: '0' })).find((c) => c.concepto === 'Penalidad por mora');
  ok(/= S\/ 71\.40\./.test(mora?.detalle ?? '') && mora?.resultado === 'S/ 214.20', 'la mora del modelo: 0.10 × 4,569.43 / (0.40 × 16) = S/ 71.40 por día', mora);
  const ejemplo = calcular(insumos({ tipo_penalidad: 'Penalidad por mora', dias_atraso: '1', mora_previa: '0', otras_previas: '0' }, 'S/ 10,000.00', '20')).find((c) => c.concepto === 'Penalidad por mora');
  ok(ejemplo?.resultado === 'S/ 125.00', 'y el ejemplo del documento: S/ 125.00 por día', ejemplo);
  const otras = calcular(insumos({ tipo_penalidad: 'Otras penalidades', otras_penalidades: 'Prendas excedentes: 0.5 % UIT 2026 × 12\nRetraso en guías: S/ 80.00 por 2', mora_previa: '0', otras_previas: '0' })).find((c) => c.concepto === 'Otras penalidades');
  ok(otras?.resultado === 'S/ 490.00' && /0\.5 % de la UIT 2026 \(S\/ 5,500\.00\) = S\/ 27\.50 × 12 = S\/ 330\.00/.test(otras.detalle), 'otras penalidades con la UIT y en soles, sumadas', otras);

  console.log('\n— Montos en cifras y en letras —');
  ok(montosQueNoCuadran('El importe asciende a S/ 1,250.00 (mil doscientos cincuenta con 00/100 soles).').length === 0, 'cifra y letras iguales: nada que decir');
  const malo = montosQueNoCuadran('El importe asciende a S/ 1,250.00 (mil doscientos cinco con 00/100 soles), que se deducirá.');
  ok(malo.length === 1 && malo[0].dice === 1205, 'cifra y letras distintas: se detiene', malo);
  ok(montosQueNoCuadran('la suma de trescientos treinta con 00/100 soles (S/ 333.00) por').length === 1, 'también con las letras primero');
  ok(montosQueNoCuadran('S/ 214.20 (Informe N.° 12-2026, folio 3)').length === 0, 'un paréntesis que no es un monto no se coteja');

  console.log('\n— Reducciones y adicionales acumulados (A01 y A02) —');
  const caso = (actuacion: 'reduccion' | 'adicional', respuestas: Record<string, string>, tipo: 'servicios' | 'obra' = 'servicios'): Insumos => ({
    actuacion,
    tipo,
    sistemaEntrega: null,
    ficha: { monto_original: { valor: 'S/ 480,000.00' }, monto_vigente: { valor: 'S/ 480,000.00' } },
    respuestas,
    hoy: '2026-12-21',
    regimen: 'ley_32069',
  });
  const red = (r: Record<string, string>) => calcular(caso('reduccion', r)).find((c) => /reducci/i.test(c.concepto));
  const sola = red({ monto_reduccion: '60000' });
  ok(!sola?.impide && /queda un margen de S\/ 60,000\.00/.test(sola?.detalle ?? '') && /S\/ 420,000\.00/.test(sola?.detalle ?? ''), 'una reducción del 12.5 %: margen de S/ 60,000 y nuevo vigente', sola);
  const acum = red({ monto_reduccion: '60000', reducciones_previas: '70000' });
  ok(!!acum?.impide && acum.concepto === 'Porcentaje acumulado de reducciones' && /se excede en S\/ 10,000\.00/.test(acum.detalle) && /hasta S\/ 50,000\.00/.test(acum.detalle), 'con S/ 70,000 anteriores el acumulado supera el 25 %: dice el exceso y lo que cabía', acum);
  const justo = red({ monto_reduccion: '50000', reducciones_previas: '70000' });
  ok(!justo?.impide && /margen de S\/ 0\.00/.test(justo?.detalle ?? ''), 'el 25 % exacto no excede', justo);
  const centimo = red({ monto_reduccion: '50000.01', reducciones_previas: '70000' });
  ok(!!centimo?.impide && centimo.resultado.startsWith('25.00 %'), 'un céntimo más ya excede aunque redondeado diga 25.00 %', centimo);
  const ad = calcular(caso('adicional', { monto_adicional: '72000.01', adicionales_previos: '0' }, 'obra')).find((c) => /adicionales/.test(c.concepto));
  ok(/Titular de la Entidad/.test(ad?.detalle ?? '') && /Hasta el 30 % quedan S\/ 71,999\.99/.test(ad?.detalle ?? ''), 'obra: 15 % y un céntimo ya es del Titular, con su margen hasta el 30 %', ad);

  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
  process.exit(fallas ? 1 : 0);
})();
