/**
 * «Consideraciones para bonificaciones» de César (11/12/2026): domicilio del
 * RNP para el 10 %, REMYPE para el 5 % y el cuadro de plataformas.
 *
 * Sin red, sin IA y sin base: empresas inventadas.
 *
 * Uso: npx tsx scripts/pruebas/bonificaciones-plataformas.ts
 */
import { construirActa } from '../../src/lib/evaluacion/acta';
import { colindan } from '../../src/lib/evaluacion/colindancia';
import { COLINDANTES } from '../../src/lib/evaluacion/provincias-colindantes.generado';
import { recalcular } from '../../src/lib/evaluacion/impedimento';
import { decidirColindancia, decidirMype, domiciliosParaColindancia } from '../../src/lib/evaluacion/limites-y-bonificaciones';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import type { ResultadoEtapa, ResultadoPostor, SolicitudesDeBonificacion } from '../../src/lib/evaluacion/etapas';
import type { EtapasFinales } from '../../src/lib/evaluacion/economica';
import { controlDePlataformas } from '../../src/lib/evaluacion/plataformas';
import type { ConsultaDeProveedor } from '../../src/lib/evaluacion/proveedores-oece';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const perfil = { clase: 'servicios' as const, bonificaciones: { mype: true, provincia: true } };
const pide = (s: Partial<SolicitudesDeBonificacion>): SolicitudesDeBonificacion => ({ mype: false, remype: false, provincia: false, ...s });
const fecha = '2026-12-11T15:00:00Z';
const ficha = (nombre: string, provincia?: string): ConsultaDeProveedor => ({ nombre, ruc: '20999999901', estado: 'consultado', consultado: fecha, hallazgos: [], ...(provincia ? { domicilio: { departamento: 'X', provincia } } : {}) });

console.log('── REMYPE: 5 % ──');
const mype = (remype?: ResultadoPostor['remype'], consorcio = false) => decidirMype(pide({ mype: true }), perfil, 200_000, 80, consorcio, remype)!;
ok(mype().estado === 'otorgada', 'con la solicitud se suma desde ya (opción B de César)');
const si = mype({ fecha, sujetos: [{ nombre: 'A', acreditado: true }] });
ok(si.estado === 'otorgada' && /«Acreditada» activa en el portal del REMYPE el 11\/12\/2026\. Bonificación del 5 % confirmada/.test(si.detalle), 'acreditado: confirmada, con la constancia que redactó César');
const no = mype({ fecha, sujetos: [{ nombre: 'A', acreditado: false }] });
ok(no.estado === 'no_otorgada' && /NO ACREDITADO \/ INACTIVO.*puntaje queda en 80/.test(no.detalle), 'no acreditado: se retira y dice el puntaje sin bonificación');
const parcial = mype({ fecha, sujetos: [{ nombre: 'A', acreditado: true }, { nombre: 'B', acreditado: false }] }, true);
ok(parcial.estado === 'no_otorgada' && /: B figura|2026 B figura/.test(parcial.detalle), 'en consorcio basta un integrante sin acreditar, y dice cuál');

console.log('\n── Domicilio del RNP: 10 % ──');
const con = (p: Partial<ResultadoPostor>) => ({ postor: 'ALFAMAR S.A.C.', ...p }) as ResultadoPostor;
const bon = (s: Partial<SolicitudesDeBonificacion>) => pide({ provincia: true, provinciaEjecucion: 'Huamanga', ...s });
const [deFicha] = domiciliosParaColindancia(con({ bonificacion: bon({ domicilios: [{ nombre: 'Postor', provincia: 'Huanta', deRnp: false }] }), proveedores: [ficha('ALFAMAR S.A.C.', 'HUAMANGA')] }));
ok(deFicha.provincia === 'HUAMANGA' && deFicha.fuente === 'oece', 'si la oferta no trae la constancia, vale la ficha del proveedor del OECE');
const decidir = (p: ResultadoPostor) => decidirColindancia(p.bonificacion!, perfil, 80, (p.consorcio ?? []).map((c) => c.nombre), domiciliosParaColindancia(p))!;
ok(decidir(con({ bonificacion: bon({}), proveedores: [ficha('ALFAMAR S.A.C.', 'HUAMANGA')] })).estado === 'otorgada', 'con la ficha en la provincia de ejecución, se otorga');
const choque = decidir(con({ bonificacion: bon({ domicilios: [{ nombre: 'Postor', provincia: 'Huamanga', deRnp: true }] }), proveedores: [ficha('ALFAMAR S.A.C.', 'LIMA')] }));
ok(choque.estado === 'pendiente' && /Huamanga y la ficha del proveedor del OECE, LIMA/.test(choque.detalle), 'si la constancia y la ficha no coinciden, lo ve el comité');
ok(decidir(con({ bonificacion: bon({}), proveedores: [{ ...ficha('ALFAMAR S.A.C.', 'HUAMANGA'), estado: 'otro_proveedor' }] })).estado === 'pendiente', 'el domicilio de otra empresa no se usa');

console.log('\n── Matriz de colindantes ──');
const provincias = Object.keys(COLINDANTES);
if (!provincias.length) {
  console.log('⚠️  La matriz todavía no se ha generado: la colindancia queda pendiente del comité.');
  ok(colindan('Huamanga', 'Huanta') === null, 'sin matriz no se inventa la colindancia');
} else {
  ok(provincias.length === 196, `las 196 provincias (${provincias.length})`);
  ok(provincias.every((a) => COLINDANTES[a].every((b) => COLINDANTES[b]?.includes(a))), 'es simétrica');
  ok(provincias.every((a) => COLINDANTES[a].length > 0), 'ninguna queda sola');
  for (const [a, b, r] of [
    ['Huamanga', 'Huanta', true], ['Huamanga', 'Cangallo', true], ['Huamanga', 'La Mar', true], ['Lima', 'Callao', true], ['Lima', 'Huarochirí', true], ['Lima', 'Cañete', true], ['Cusco', 'Urubamba', true],
    ['Huamanga', 'Lima', false], ['Huamanga', 'Ica', false], ['Tumbes', 'Tacna', false], ['Lima', 'Barranca', false], ['Arequipa', 'Cusco', false],
  ] as const) ok(colindan(a, b) === r && colindan(b, a) === r, `${a} y ${b}: ${r ? 'colindan' : 'no colindan'}`);
  ok(colindan('PROVINCIA CONSTITUCIONAL DEL CALLAO', 'LIMA') === true, 'reconoce el Callao con su nombre completo');
  ok(colindan('Santa', 'Santiago de Chuco') === null, 'las que solo se tocan en un punto las ve el comité');
  ok(colindan('Nazca', 'Palpa') === true && colindan('Antonio Raimondi', 'Huari') === true, 'reconoce las otras grafías');
  ok(colindan('Huamanga', 'Provincia inventada') === null, 'una provincia que no existe no se da por ajena');
  const en = (prov: string, ejecucion = 'Huamanga') => decidir(con({ bonificacion: bon({ provinciaEjecucion: ejecucion }), proveedores: [ficha('ALFAMAR S.A.C.', prov)] }));
  ok(en('HUANTA').estado === 'otorgada' && /provincia colindante con Huamanga/.test(en('HUANTA').detalle), 'provincia colindante: otorgada');
  ok(en('LIMA').estado === 'no_otorgada' && /denegada \(0 %\).*RNP en LIMA/.test(en('LIMA').detalle), 'domicilio en Lima: denegada, y dice dónde está');
  ok(en('LIMA', 'Cañete').estado === 'otorgada' && /provincia colindante con Cañete/.test(en('LIMA', 'Cañete').detalle), 'Lima con ejecución en Cañete, que colinda: otorgada (César, 13/12/2026)');
  ok(en('HUANTA', 'Lima').estado === 'no_aplica' && en('LIMA', 'Lima').estado === 'no_aplica', 'si se ejecuta en Lima, no aplica para nadie');
  const consorcio = con({ postor: 'CONSORCIO', consorcio: [{ nombre: 'A' }, { nombre: 'B' }, { nombre: 'C' }], bonificacion: bon({}), proveedores: [ficha('A', 'HUAMANGA'), ficha('B', 'ICA'), ficha('C')] });
  ok(decidir(consorcio).estado === 'no_otorgada' && /B, domicilio en el RNP en ICA/.test(decidir(consorcio).detalle), 'un integrante fuera la descarta, aunque falte el dato de otro');
}

console.log('\n── El recálculo y el cuadro ──');
const etapa = (e: string, puntaje?: number) => ({ etapa: e, fichas: [], resultado: 'cumple', subsanaciones: [], fundamento: '', puntaje }) as unknown as ResultadoEtapa;
const postor = (nombre: string, tecnico: number, mas: Partial<ResultadoPostor> = {}): ResultadoPostor => ({
  postor: nombre, etapas: [etapa('admision'), etapa('calificacion'), etapa('evaluacion', tecnico)], puntajeTecnico: tecnico, resultadoFinal: 'Evaluado', ofertaEconomica: { monto: 100_000, moneda: 'PEN', cita: '' }, proveedores: [ficha(nombre)], ...mas,
});
const BASES = { procedimiento: { cuantiaMonto: 120_000 }, admision: [], calificacion: [], factores: [], evaluacionEconomica: { puntajeMaximo: 60 }, advertencias: [] } as unknown as LecturaBases;
const previas = { perfil: { clase: 'servicios', nombre: 'CP abreviado', secuencia: ['Admisión'], reglas: [], avisos: [], conTecnica: true, rechazo: false, puntajeTecnicoMinimo: null, economica: { tipo: 'simultanea', puntajeMaximo: 60 }, bonificaciones: { mype: true, provincia: true } } } as unknown as EtapasFinales;
const lista = [postor('ALFAMAR S.A.C.', 32), postor('BETASUR E.I.R.L.', 30, { bonificacion: pide({ mype: true, remype: true }) })];
recalcular(lista, BASES, previas);
ok(lista[1].prelacion === 1 && lista[1].puntajeTotal === 94.5, 'con el 5 % va primera (90 + 4,5)');
lista[1] = { ...lista[1], remype: { fecha, sujetos: [{ nombre: 'BETASUR E.I.R.L.', acreditado: false }] } };
const f = recalcular(lista, BASES, previas);
ok(lista[0].prelacion === 1 && lista[1].puntajeTotal === 90 && f.buenaPro.postor === 'ALFAMAR S.A.C.', 'sin acreditación vuelve a 90 y pierde el primer lugar');
const filas = controlDePlataformas(lista, f);
ok(filas.filter((x) => x.postor === 'ALFAMAR S.A.C.').length === 1, 'quien no pidió bonificación solo lleva la fila del OECE');
ok(filas.some((x) => /REMYPE/.test(x.plataforma) && /no acreditado/.test(x.resultado) && /5\u00a0%: no$/.test(x.impacto)), 'el cuadro dice el estado en el REMYPE y su efecto');
ok(/CONTROL DE PLATAFORMAS PÚBLICAS EXTERNAS/.test(construirActa({ bases: BASES, postores: lista, finales: f })), 'el acta lleva el cuadro');
lista[1] = { ...lista[1], remype: undefined };
ok(controlDePlataformas(lista, recalcular(lista, BASES, previas)).some((x) => /Pendiente de consulta/.test(x.resultado) && /por constatar/.test(x.impacto)), 'sin consultar, el cuadro no lo da por acreditado');

console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
process.exit(fallas ? 1 : 0);
