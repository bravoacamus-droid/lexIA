/**
 * Fase A del evaluador de ofertas con el documento 22 de César
 * («Evaluación de ofertas», 10/12/2026). Sin IA y sin tocar la base:
 *   · límites de la oferta al céntimo, sin tolerancia;
 *   · bonificaciones MYPE y por provincia con su estado (otorgada,
 *     no otorgada, no aplica, pendiente). El 5 % MYPE se suma con la
 *     solicitud desde la respuesta de César a la pregunta 14 (11/12/2026);
 *     las demás respuestas, en `respuestas-cesar-ofertas.ts`;
 *   · el precio negociado no cambia los puntajes ni la prelación;
 *   · los casos de la guía para las etapas 4 a 7 y para el precio.
 * Uso: npx tsx scripts/pruebas/ofertas-fase-a.ts
 */
import {
  decidirColindancia,
  anioDelProcedimiento,
  decidirMype,
  constanciaDe,
  distintaDeLaFija,
  domiciliosDelRnp,
  fueraDelRango,
  limitesDeLaOferta,
  prelacionCondicionada,
} from '../../src/lib/evaluacion/limites-y-bonificaciones';
import { etapasFinales } from '../../src/lib/evaluacion/economica';
import { antecedentesDe } from '../../src/lib/evaluacion/antecedentes';
import { seccionesDe } from '../../src/lib/evaluacion/jurisprudencia';
import type { ResultadoPostor, SolicitudesDeBonificacion } from '../../src/lib/evaluacion/etapas';
import type { PerfilProcedimiento } from '../../src/lib/evaluacion/procedimiento';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

// ── 1. Límites ──
console.log('\n— Límites de la oferta —');
{
  // 95 % de 1 000 000,01 = 950 000,0095 → sube a 950 000,01.
  const l = limitesDeLaOferta(1_000_000.01, { minimo: 0.95, maximo: 1.1 });
  ok(l.minimo === 950_000.01, `el límite inferior con más de dos decimales sube al céntimo (${l.minimo})`);
  ok(l.maximo === 1_100_000.01, `el superior se trunca al céntimo (${l.maximo})`);
  ok(fueraDelRango(950_000.0, 1_000_000.01, { minimo: 0.95, maximo: 1.1 }) !== '', 'un céntimo por debajo del inferior queda fuera (antes se toleraba medio céntimo)');
  ok(fueraDelRango(950_000.01, 1_000_000.01, { minimo: 0.95, maximo: 1.1 }) === '', 'el inferior exacto está dentro: los límites son inclusivos');
  ok(fueraDelRango(1_100_000.0, 1_000_000, { minimo: 0.95, maximo: 1.1 }) === '', 'el 110 % exacto está dentro');
  ok(fueraDelRango(1_100_000.01, 1_000_000, { minimo: 0.95, maximo: 1.1 }) !== '', '110,01 % queda fuera');
  ok(fueraDelRango(949_999.99, 1_000_000, { minimo: 0.95, maximo: 1.1 }) !== '', '94,99 % queda fuera');
  ok(distintaDeLaFija(500_000.01, 500_000), 'oferta fija: S/ 0,01 de diferencia ya es distinta (antes se toleraban S/ 0,50)');
  ok(!distintaDeLaFija(500_000.0, 500_000), 'oferta fija igual a la cuantía');
}

// ── 2. Bonificaciones ──
console.log('\n— Bonificación MYPE (75.5) —');
const servicioAbreviado: Pick<PerfilProcedimiento, 'clase' | 'bonificaciones'> = { clase: 'servicios', bonificaciones: { mype: true, provincia: true } };
const pide = (s: Partial<SolicitudesDeBonificacion>): SolicitudesDeBonificacion => ({ mype: false, remype: false, provincia: false, ...s });
{
  const d = decidirMype(pide({ mype: true, remype: true }), servicioAbreviado, 200_000, 80, false)!;
  ok(d.estado === 'otorgada', 'con la solicitud se suma (César, pregunta 14)');
  ok(/80 \+ 4 = 84/.test(d.detalle), 'dice la cuenta: 80 + 4 = 84');
  ok(/REMYPE/.test(d.detalle) && /antes de oficializar/.test(d.detalle), 'y que la DEC constata el REMYPE antes de oficializar el acta');
  ok(decidirMype(pide({}), servicioAbreviado, 200_000, 80, false) === null, 'sin solicitud no hay decisión');
  ok(decidirMype(pide({ mype: true }), { clase: 'servicios', bonificaciones: { mype: false, provincia: false } }, 200_000, 80, false)!.estado === 'no_aplica', 'las bases no la prevén: no aplica');
  ok(decidirMype(pide({ mype: true }), servicioAbreviado, 600_000, 80, false, undefined, 2026)!.estado === 'no_aplica', 'cuantía de servicios sobre S/ 485 000: no aplica aunque las bases traigan el anexo');
  const sinCargar = decidirMype(pide({ mype: true }), servicioAbreviado, 600_000, 80, false, undefined, 2031)!;
  ok(sinCargar.estado === 'otorgada' && /No se comprobó/.test(sinCargar.detalle) && /2031/.test(sinCargar.detalle), 'un año con montos sin cargar no se mide con los de 2026: lo verifica el comité');
  ok(anioDelProcedimiento('LP-ABR-5-2026-ENTIDAD/C-1') === 2026 && anioDelProcedimiento('CP ABR N° 012-2025-ENTIDAD') === 2025, 'el año sale de la nomenclatura del procedimiento');
  ok(decidirMype(pide({ mype: true }), { clase: 'obra', bonificaciones: { mype: true, provincia: true } }, 3_000_000, 80, false)!.estado === 'otorgada', 'obra de S/ 3 000 000: dentro del margen de la abreviada de obras');
  ok(/cada integrante/.test(decidirMype(pide({ mype: true }), servicioAbreviado, 200_000, 80, true)!.detalle), 'en consorcio pide verificar a cada integrante');
}

console.log('\n— Bonificación por provincia (75.6) —');
{
  const rnp = (nombre: string, provincia: string) => ({ nombre, provincia, deRnp: true });
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Lima', domicilios: [rnp('A', 'Lima')] }), servicioAbreviado, 80, [])!.estado === 'no_aplica',
    'ejecución en Lima: no aplica aunque el domicilio esté en Lima',
  );
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Callao', domicilios: [rnp('A', 'Callao')] }), servicioAbreviado, 80, [])!.estado === 'no_aplica',
    'ejecución en el Callao: no aplica',
  );
  const otorgada = decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [rnp('A', 'Huamanga')] }), servicioAbreviado, 80, [])!;
  ok(otorgada.estado === 'otorgada' && /80 \+ 8 = 88/.test(otorgada.detalle), 'misma provincia según el RNP: otorgada, 80 + 8 = 88');
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [{ nombre: 'A', provincia: 'Huamanga', deRnp: false }] }), servicioAbreviado, 80, [])!.estado === 'pendiente',
    'domicilio que sale de la declaración jurada o la ficha RUC, no del RNP: pendiente',
  );
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [rnp('A', 'Huanta')] }), servicioAbreviado, 80, [])!.estado === 'otorgada',
    'provincia colindante según el INEI: otorgada',
  );
  const consorcio = decidirColindancia(
    pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [rnp('A', 'Huamanga'), rnp('B', 'Arequipa')] }),
    servicioAbreviado,
    80,
    ['A', 'B'],
  )!;
  ok(consorcio.estado === 'no_otorgada' && /B, domicilio en el RNP en Arequipa/.test(consorcio.detalle), 'consorcio con un integrante en una provincia que no colinda: denegada y lo nombra');
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [rnp('A', 'Huamanga')] }), servicioAbreviado, 80, ['A', 'B'])!.estado === 'pendiente',
    'consorcio al que le falta el domicilio de un integrante: pendiente',
  );
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [rnp('A', 'Huamanga'), rnp('B', 'Huamanga')] }), servicioAbreviado, 80, ['A', 'B'])!.estado === 'otorgada',
    'consorcio con todos en la provincia: otorgada',
  );
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga', provinciaDomicilio: 'Huamanga' }), servicioAbreviado, 80, [])!.estado === 'otorgada',
    'evaluación guardada antes del cambio (solo provinciaDomicilio): se sigue leyendo',
  );
  ok(
    decidirColindancia(pide({ provincia: true, provinciaEjecucion: 'Huamanga' }), { bonificaciones: { mype: true, provincia: false } }, 80, [])!.estado === 'no_aplica',
    'las bases no la prevén (bienes o sobre el tope de cuantía): no aplica',
  );
  const aviso = prelacionCondicionada({ postor: 'Primero', puntajeTotal: 90 }, [{ postor: 'Segundo', base: 85, otorgado: 0, pendiente: 0.1 }]);
  ok(/Segundo llegaría a 93,5|Segundo llegaría a 93.5/.test(aviso), `avisa si una bonificación pendiente puede cambiar el primer lugar («${aviso.trim().slice(0, 90)}…»)`);
  ok(prelacionCondicionada({ postor: 'Primero', puntajeTotal: 99 }, [{ postor: 'Segundo', base: 85, otorgado: 0, pendiente: 0.1 }]) === '', 'no avisa si no alcanza');
}

console.log('\n— Domicilio de la constancia del RNP, por código —');
{
  // Textos de las constancias de la evaluación de mantenimiento vial de Ayacucho.
  const texto = [
    'CONSTANCIA DE INSCRIPCIÓN PARA SER PARTICIPANTE, POSTOR Y CONTRATISTA KAMETSA CONSULTORES Y CONSTRUCTORES GENERALES S.A.C. Domiciliado en: Ca. JOSE OLAYA BALANDRA N°973 OTR. CALLE JOSE OLAYA BALANDRA -ICA- ICA- LA TINGUIÑA (Según información declarada en la SUNAT) Se encuentra con inscripción vigente',
    'CONSTANCIA DE INSCRIPCIÓN PARA SER PARTICIPANTE, POSTOR Y CONTRATISTA CORPORACION CAFAT S.A.C. Domiciliado en: AV.JAVIER PRADO ESTE NRO. 560 INT. 2302 URB. JAVIER PRADO ESTE LIMA - LIMA - SAN ISIDRO (Según información declarada en la SUNAT)',
    'CONSTANCIA DE INSCRIPCIÓN PARA SER PARTICIPANTE, POSTOR Y CONTRATISTA CONSTRUCTORA NEPAL S.A.C. CONSULTORES Y CONTRATISTAS GENERALES Domiciliado en: MZA. K LOTE. 13 URB. MARISCAL CACERES AYACUCHO - HUAMANGA - AYACUCHO (Según información declarada en la SUNAT)',
  ].join('\n');
  const c = domiciliosDelRnp(texto);
  ok(c.length === 3, `lee las tres constancias (${c.length})`);
  ok(constanciaDe('KAMETSA CONSULTORES Y CONSTRUCTORES GENERALES S.A.C.', c)?.provincia === 'ICA', 'KAMETSA: Ica');
  ok(constanciaDe('CORPORACION CAFAT S.A.C.', c)?.provincia === 'LIMA', 'CAFAT: Lima (el penúltimo tramo, no el distrito)');
  ok(constanciaDe('CONSTRUCTORA NEPAL S.A.C. CONSULTORES Y CONTRATISTAS GENERALES', c)?.provincia === 'HUAMANGA', 'NEPAL: Huamanga, aunque el departamento también aparezca');
  ok(!constanciaDe('GRUPO CONSTRUCTOR ORE E.I.R.L.', c), 'un integrante sin constancia no toma la de otro');
}

// ── 3. Etapas finales completas ──
console.log('\n— Etapas finales —');
const lectura = {
  procedimiento: { cuantiaMonto: 300_000 },
  evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: 30 },
  puntajeTecnicoMinimo: null,
} as unknown as LecturaBases;
const perfil = {
  clase: 'servicios',
  nombre: 'Concurso Público Abreviado de Servicios',
  abreviada: true,
  secuencia: [],
  conTecnica: true,
  economica: { tipo: 'simultanea', puntajeMaximo: 30 },
  puntajeTecnicoMinimo: null,
  rechazo: false,
  bonificaciones: { mype: true, provincia: true },
  reglas: [],
  avisos: [],
} as PerfilProcedimiento;
const postor = (nombre: string, tecnico: number, extra: Partial<ResultadoPostor> = {}): ResultadoPostor => ({
  postor: nombre,
  etapas: [{ etapa: 'evaluacion', fichas: [], resultado: 'cumple', puntaje: tecnico, subsanaciones: [], fundamento: '' }],
  puntajeTecnico: tecnico,
  resultadoFinal: 'Evaluado',
  ...extra,
});
{
  const a = postor('Alfa', 65);
  const b = postor('Beta', 60, {
    bonificacion: { mype: true, remype: true, provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [{ nombre: 'Beta', provincia: 'Huamanga', deRnp: true }] },
  });
  const montos = new Map([
    ['Alfa', { monto: 310_000, moneda: 'PEN', cita: '' }],
    ['Beta', { monto: 300_000, moneda: 'PEN', cita: '' }],
  ]);
  const f = etapasFinales([a, b], montos, lectura, perfil);
  const bb = f.bonificaciones?.filter((x) => x.postor === 'Beta') ?? [];
  ok(bb.find((x) => /MYPE|5 %/.test(x.detalle))?.estado === 'otorgada', 'Beta: MYPE otorgada');
  ok(bb.find((x) => /10 %/.test(x.detalle))?.estado === 'otorgada', 'Beta: provincia otorgada');
  ok(b.bonificacionesAplicadas?.join() === 'MYPE 5 %,Provincia 10 %', `se suman las dos (${b.bonificacionesAplicadas?.join(', ')})`);
  ok(b.puntajeTotal === Math.round((60 + 30) * 1.15 * 100) / 100, `Beta: (60 + 30) × 1,15 = ${b.puntajeTotal}`);
  ok(f.buenaPro.postor === 'Beta', 'el primer lugar es Beta');
  ok((f.antecedentes ?? []).some((x) => x.etapa === 'bonificaciones'), 'trae casos de la guía de bonificaciones (secciones 5.1 y 5.2)');
}
{
  // El primero supera la cuantía y acepta reducir: los puntajes no cambian.
  const a = postor('Alfa', 70);
  const b = postor('Beta', 60);
  const montos = new Map([
    ['Alfa', { monto: 320_000, moneda: 'PEN', cita: '' }],
    ['Beta', { monto: 290_000, moneda: 'PEN', cita: '' }],
  ]);
  const antes = etapasFinales([a, b], montos, lectura, perfil);
  const puntajesAntes = [a.puntajeTotal, b.puntajeTotal].join();
  ok(antes.negociacion?.postor === 'Alfa' && /art\. 132/.test(antes.negociacion.fundamento), 'supera la cuantía: negociación del art. 132');
  a.montoNegociado = { monto: 300_000, fundamento: 'Acta de negociación del 05/12/2026.' };
  const despues = etapasFinales([a, b], montos, lectura, perfil);
  ok([a.puntajeTotal, b.puntajeTotal].join() === puntajesAntes, `el precio negociado no recalcula los puntajes (${puntajesAntes})`);
  ok(despues.buenaPro.postor === 'Alfa' && /precio negociado de S\/ 300/.test(despues.buenaPro.fundamento), 'la buena pro sale con el precio negociado');
  ok(/se conservan/.test(despues.negociacion?.fundamento ?? ''), 'el fundamento dice que los puntajes y la prelación se conservan');
  ok((despues.antecedentes ?? []).some((x) => x.etapa === 'negociacion'), 'trae casos de la guía de negociación (secciones 6.1 a 6.4)');
  const obra = etapasFinales([postor('Alfa', 70), postor('Beta', 60)], montos, lectura, { ...perfil, clase: 'obra' });
  ok(/art\. 167/.test(obra.negociacion?.fundamento ?? ''), 'en obras cita el art. 167');
}
{
  // Guía de ofertas de César (30/12/2026), casos de comprobación 9 y 10.
  const montos = new Map([
    ['Alfa', { monto: 290_000, moneda: 'PEN', cita: '' }],
    ['Beta', { monto: 320_000, moneda: 'PEN', cita: '' }],
  ]);
  const f = etapasFinales([postor('Alfa', 70), postor('Beta', 60)], montos, lectura, perfil);
  ok(!f.negociacion && f.buenaPro.postor === 'Alfa', 'el primero está dentro de la cuantía: que el segundo la supere no activa nada');
  const c = postor('Consorcio', 60, {
    consorcio: [{ nombre: 'A' }, { nombre: 'B' }] as ResultadoPostor['consorcio'],
    remype: { fecha: '2026-12-11T15:00:00Z', sujetos: [{ nombre: 'A', acreditado: false }, { nombre: 'B', acreditado: true }] },
    bonificacion: { mype: true, remype: true, provincia: true, provinciaEjecucion: 'Huamanga', domicilios: [{ nombre: 'A', provincia: 'Huamanga', deRnp: true }, { nombre: 'B', provincia: 'Huamanga', deRnp: true }] },
  });
  const g = etapasFinales([c], new Map([['Consorcio', { monto: 290_000, moneda: 'PEN', cita: '' }]]), lectura, perfil);
  ok(g.bonificaciones?.map((x) => x.estado).join() === 'no_otorgada,otorgada', `un integrante sin REMYPE quita el 5 % y no el 10 % (${g.bonificaciones?.map((x) => x.estado).join()})`);
  ok(c.puntajeTotal === Math.round(c.puntajeSinBonificacion! * 1.1 * 100) / 100, `solo se suma el 10 % (${c.puntajeTotal})`);
}

// ── 4. Casos de la guía ──
console.log('\n— Casos de la guía —');
ok(seccionesDe('evaluacion', 'Precio')[0] === '3.2', 'el factor precio consulta la sección 3.2 (evaluación económica)');
ok(seccionesDe('evaluacion', 'Experiencia del postor en la especialidad').join() === '3.1', 'los demás factores siguen con la 3.1');
ok(antecedentesDe('rechazo', ['4.1'], 'oferta por debajo de la cuantía sustento de costos').length > 0, 'rechazo: sección 4.1');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
