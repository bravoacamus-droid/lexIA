/**
 * Prueba sin base ni IA: lo que el generador completa por código
 * (`lo-que-ya-se-sabe.ts`) — lo escrito en el asistente, lo que se deduce del
 * relato y cómo sale un plazo en el documento.
 *
 * El Sr. César quiere usarlo «como si fuera a un supermercado» (18/12/2026):
 * una prenda, un artefacto, un mueble. Los casos son inventados.
 *
 *   npx tsx scripts/pruebas/lo-que-ya-se-sabe.ts
 */
import { listarPlantillas, obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { expedienteVacio } from '../../src/lib/generadores/fichas/expediente';
import type { Expediente } from '../../src/lib/generadores/fichas/tipos';
import {
  completarConElAsistente,
  datosDelAsistente,
  loEvidente,
  plazoEnElDocumento,
  seguirAlAsistente,
} from '../../src/lib/generadores/lo-que-ya-se-sabe';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}
const P = (id: string) => obtenerPlantilla(id)!;
const evidente = (id: string, denominacion: string, relato: string, campos: Record<string, string> = {}, documento?: string) => {
  const r = normalizarRespuestas({ campos }, denominacion, P(id));
  const lista = loEvidente(P(id), r, { denominacion, relato, documento });
  return Object.fromEntries(lista.map((e) => [e.campo, e.filas ?? e.valor])) as Record<string, unknown>;
};
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('\n— Cómo sale un plazo en el documento —');
{
  const casos: Array<[string, string, string]> = [
    ['30', ', computado', 'treinta (30) días calendario, computado'],
    ['90', ' días calendario, computados', 'noventa (90) días calendario, computados'],
    ['90', ', días calendario, computados', 'noventa (90) días calendario, computados'],
    ['8', ' días siguientes', 'ocho (8) días siguientes'],
    ['1', ' días calendario siguientes', 'un (1) día calendario siguientes'],
    ['21', ', contado', 'veintiún (21) días calendario, contado'],
    ['Doce (12) meses', ' días calendario, computados', 'doce (12) meses, computados'],
    ['90 días calendario', ' días calendario, computados', '90 días calendario, computados'],
    ['lo que diga el cronograma', ', computado', 'lo que diga el cronograma, computado'],
  ];
  for (const [v, sigue, espera] of casos) {
    const p = plazoEnElDocumento(v, sigue);
    const sale = p.texto + sigue.slice(p.sobra);
    ok(sale === espera, `«${v}» + «${sigue}» → «${espera}»`, sale);
  }
  ok(plazoEnElDocumento('30').texto === 'treinta (30) días calendario', 'Suelto, con su unidad');
  // En todas las plantillas: ningún plazo sin unidad ni con la unidad repetida.
  let mal = 0;
  for (const p of listarPlantillas()) {
    for (const v of ['45', 'Doce (12) meses']) {
      const r = normalizarRespuestas({}, 'x', p);
      for (const k of ['plazo_entrega', 'plazo_servicio', 'plazo_respuesta', 'adelanto_plazo_solicitud', 'adelanto_plazo_entrega']) r.campos[k] = v;
      const m = ensamblarRequerimiento(p, r).markdown;
      if (/meses,?\s+d[ií]as|calendario,?\s+d[ií]as|\{\{|cuarenta y cinco \(45\)(?! d[ií]as)|plazo de 45\b/i.test(m)) {
        mal++;
        console.log('   ', p.id, v);
      }
    }
  }
  ok(mal === 0, `Las ${listarPlantillas().length} plantillas escriben bien el plazo`);
}

console.log('\n— Lo escrito en el asistente llega al documento —');
const ex: Expediente = {
  ...expedienteVacio('seleccion'),
  que: 'Adquisición de escritorios y sillas',
  area: 'Oficina de Administración',
  lugar: 'Almacén central, Jr. Los Pinos 123',
  plazo: '45 días calendario desde la notificación de la orden de compra',
  items: [
    { id: 'i1', nombre: 'Escritorio de melamina', cantidad: '12', unidad: 'Unidad', resultados: {}, decisiones: {} },
    { id: 'i2', nombre: 'Silla giratoria', cantidad: '24', unidad: 'Unidad', resultados: {}, decisiones: {} },
  ],
};
{
  const d = datosDelAsistente(P('ps-bienes-general'), ex);
  ok(d.campos.organo === 'Oficina de Administración', 'El área usuaria');
  ok(d.campos.lugar_entrega === 'Almacén central, Jr. Los Pinos 123' && d.campos.plazo_entrega === '45', 'El lugar y el plazo en días', d.campos);
  ok(igual(d.tablas.items, [['1', '12', 'Unidad', 'Escritorio de melamina'], ['2', '24', 'Unidad', 'Silla giratoria']]), 'Los bienes con su cantidad, cada dato en su columna', d.tablas);
  const cp = datosDelAsistente(P('ps-bienes-comparacion-precios'), ex);
  ok(/orden de compra/.test(cp.campos.hito_inicio ?? '') && cp.campos.area_conformidad === 'Oficina de Administración', 'Desde cuándo se cuenta, y quién da la conformidad', cp.campos);
  const sv = datosDelAsistente(P('ps-servicios-general'), { ...ex, plazo: 'doce meses', items: [] });
  ok(sv.campos.plazo_servicio === 'doce (12) meses' && sv.campos.lugar_servicio?.startsWith('Almacén'), 'En un servicio, el plazo en meses se respeta', sv.campos);
  ok(!datosDelAsistente(P('ps-bienes-general'), { ...ex, plazo: 'lo antes posible' }).campos.plazo_entrega, '«Lo antes posible» no es un plazo');
  ok(!datosDelAsistente(P('ps-bienes-general'), { ...ex, plazo: '30 días la primera entrega y 60 días la segunda' }).campos.plazo_entrega, 'Con dos plazos no elige uno');
  ok(!datosDelAsistente(P('ps-bienes-general'), { ...ex, items: [{ ...ex.items[0], cantidad: '' }] }).tablas.items, 'Sin la cantidad no da el cuadro por completo');
  ok(!datosDelAsistente(P('cat-bienes'), ex).tablas.items, 'En catálogo, sin la ficha-producto tampoco');
  ok(igual(datosDelAsistente(P('ps-bienes-general'), undefined), { campos: {}, tablas: {} }), 'Los creados sin asistente siguen igual');

  const r = normalizarRespuestas({ campos: { lugar_entrega: 'Otra sede' }, expediente: ex }, 'x', P('ps-bienes-general'));
  const puesto = completarConElAsistente(P('ps-bienes-general'), r);
  ok(r.campos.lugar_entrega === 'Otra sede' && !('lugar_entrega' in puesto.campos) && r.campos.organo === 'Oficina de Administración', 'No pisa lo que ya está escrito');

  const pl = P('ps-bienes-general');
  const lleno = normalizarRespuestas({ expediente: ex }, 'x', pl);
  completarConElAsistente(pl, lleno);
  const s1 = seguirAlAsistente(pl, lleno, ex, { ...ex, plazo: '60 días' });
  ok(s1.campos.plazo_entrega === '60' && s1.campos.organo === lleno.campos.organo, 'Si cambia el plazo en el asistente, el documento lo sigue');
  const aMano = { ...lleno, campos: { ...lleno.campos, plazo_entrega: '20' } };
  ok(seguirAlAsistente(pl, aMano, ex, { ...ex, plazo: '60 días' }).campos.plazo_entrega === '20', 'Salvo que ahí se haya escrito otra cosa');
  const menos = seguirAlAsistente(pl, lleno, ex, { ...ex, items: [ex.items[0]] });
  ok(menos.tablas.items.length === 1, 'Y los bienes también');
}

console.log('\n— Lo que se deduce de lo que se cuenta —');
{
  const camioneta = 'Necesitamos una camioneta nueva para supervisar obras en zonas rurales, con cinco personas y equipos topográficos. La que tenemos tiene doce años y pasa más en el taller que en campo. Se entrega en la sede central de la Entidad.';
  const c = evidente('ps-bienes-general', 'Adquisición de camioneta pick up 4x4 doble cabina', camioneta, { organo: 'Gerencia de Obras' });
  ok(igual(c.items, [['1', '1', 'Unidad', 'Camioneta pick up 4x4 doble cabina']]), 'Una camioneta: el cuadro sale completo', c.items);
  ok(c.forma_contratacion === 'item_unico' && c.sistema_entrega === 'no_aplica', 'Ítem único y sin sistema de entrega', c);
  ok(c.lugar_entrega === 'la sede central de la Entidad', 'El lugar que contó', c.lugar_entrega);
  ok(!('plazo_entrega' in c), 'Los doce años de la vieja no son el plazo', c.plazo_entrega);
  ok(c.area_responsable_conformidad === 'Gerencia de Obras', 'La conformidad, el área usuaria');

  const item = (den: string, relato: string) => (evidente('ps-bienes-general', den, relato).items as string[][] | undefined)?.[0];
  ok(igual(item('Compra de 20 casacas para el personal de campo', 'Se necesitan para el invierno.'), ['1', '20', 'Unidad', 'Casacas']), 'Una prenda: «20 casacas»', item('Compra de 20 casacas para el personal de campo', ''));
  ok(igual(item('Adquisición de refrigeradora', 'Necesitamos una refrigeradora de 300 litros para el comedor.'), ['1', '1', 'Unidad', 'Refrigeradora']), 'Un artefacto: «una refrigeradora de 300 litros»');
  ok(igual(item('Adquisición de escritorios de melamina', 'Queremos quince (15) escritorios para la oficina nueva.'), ['1', '15', 'Unidad', 'Escritorios de melamina']), 'Un mueble: «quince (15) escritorios»');
  ok(igual(item('Suministro de papel bond A4', 'Se usarán 500 resmas de papel al año.'), ['1', '500', 'Resmas', 'Papel bond A4']), 'La medida: «500 resmas de papel»', item('Suministro de papel bond A4', 'Se usarán 500 resmas de papel al año.'));
  ok(!item('Adquisición de laptops e impresoras', 'Son 10 laptops y 2 impresoras.'), 'Dos bienes distintos: no los junta en uno');
  ok(!item('Adquisición de camionetas', 'Tenemos dos camionetas malogradas y queremos comprar tres camionetas.'), 'Dos cantidades distintas: no elige');
  ok(!item('Adquisición de camionetas', 'La camioneta actual no sirve, solo queda una camioneta.'), '«Camionetas» y «una camioneta» no cuadran: no elige');
  ok(!item('Adquisición de útiles de escritorio', 'Para todo el año.'), 'Sin cantidad, el cuadro se sigue preguntando');

  const med = evidente('ps-bienes-general', 'Adquisición de ecógrafo', 'Un ecógrafo para el servicio de obstetricia.');
  ok(med.sistema_entrega === 'llave_en_mano_mantenimiento', 'Un equipo médico: llave en mano con mantenimiento, que es obligatorio (Reglamento, art. 129.b)', med);
  ok(!('sistema_entrega' in evidente('ps-bienes-general', 'Adquisición de aire acondicionado', 'Un aire acondicionado con su instalación.')), 'Con instalación, tampoco');
  ok(!('sistema_entrega' in evidente('ps-consultoria-obras', 'Consultoría de obra', 'Para el puente.')), 'En consultoría de obras, sin saber qué se encarga no se toca');

  const plazo = (id: string, relato: string) => { const e = evidente(id, 'Contratación de prueba', relato); return e.plazo_entrega ?? e.plazo_servicio; };
  ok(plazo('ps-bienes-general', 'Los bienes se entregarán en 30 días en el almacén central.') === '30', 'Bienes: «se entregarán en 30 días»');
  ok(plazo('ps-bienes-general', 'La garantía es por doce meses y el plazo de garantía es de 12 meses.') === undefined, 'El plazo de la garantía no es el de entrega');
  ok(plazo('ps-bienes-general', 'El plazo de entrega es de sesenta días calendario. El pago se hará en un plazo de 10 días.') === '60', 'Ni el del pago', plazo('ps-bienes-general', 'El plazo de entrega es de sesenta días calendario. El pago se hará en un plazo de 10 días.'));
  ok(plazo('ps-servicios-general', 'Limpieza de la sede por doce meses, con cuatro operarios.') === 'doce (12) meses', 'Servicios: «por doce meses»');
  ok(plazo('ps-servicios-general', 'El personal tendrá experiencia por 3 años de experiencia en limpieza.') === undefined, 'La experiencia no es el plazo');
  ok(plazo('ps-servicios-general', 'El servicio se presta en 90 días calendario, en tres entregables.') === '90', '«En 90 días», y no los tres entregables');

  const lugar = (relato: string) => evidente('ps-servicios-general', 'Servicio de limpieza', relato).lugar_servicio;
  ok(lugar('El servicio se prestará en el local institucional de la avenida Los Álamos 450, durante doce meses.') === 'el local institucional de la avenida Los Álamos 450', 'El lugar se corta donde empieza el plazo', lugar('El servicio se prestará en el local institucional de la avenida Los Álamos 450, durante doce meses.'));
  ok(lugar('Los informes se entregan en la oficina de trámite y el servicio se presta en la sede principal.') === 'la sede principal', 'Donde se entregan los informes no es donde se presta el servicio', lugar('Los informes se entregan en la oficina de trámite y el servicio se presta en la sede principal.'));
  ok(lugar('El servicio se presta en la sede principal. Los sábados se realiza en el almacén de la periferia.') === undefined, 'Dos lugares distintos: no elige');
  ok(lugar('Se requiere personal entrenado en desinfección.') === undefined, '«En desinfección» no es un lugar');

  const serv = evidente('ps-servicios-general', 'Contratación del servicio de mensajería y courier', 'Llevar documentos.');
  ok(igual(serv.items, [['1', 'Servicio de mensajería y courier']]) && serv.forma_contratacion === 'item_unico', 'Un servicio: su nombre es el renglón', serv);
  ok(!('forma_contratacion' in evidente('ps-servicios-general', 'Servicio de vigilancia', 'Se contrata por ítems: sede norte y sede sur.')), 'Si habla de ítems, la forma de contratación se pregunta');
  ok(!('items' in evidente('ps-vaso-de-leche', 'Adquisición de leche', '500 latas de leche')) && !('items' in evidente('cat-bienes', 'Adquisición de 20 laptops', '')), 'Vaso de Leche y catálogo piden su propio cuadro');

  const r = normalizarRespuestas({ opciones: { sistema_entrega: 'llave_en_mano' }, campos: { lugar_entrega: 'Mi sede' } }, 'Adquisición de camioneta', P('ps-bienes-general'));
  const l = loEvidente(P('ps-bienes-general'), r, { denominacion: 'Adquisición de camioneta', relato: camioneta }).map((e) => e.campo);
  ok(!l.includes('sistema_entrega') && !l.includes('lugar_entrega'), 'No toca lo que ya se decidió o se escribió');
  ok(!loEvidente(P('ps-bienes-general'), normalizarRespuestas({}, 'x', P('ps-bienes-general')), { denominacion: 'Adquisición de camioneta', relato: camioneta, apagado: () => true }).length, 'Ni propone nada en un apartado apagado');
}

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
