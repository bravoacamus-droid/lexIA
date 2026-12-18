/**
 * El generador que se arma solo (reunión con César del 15/12/2026).
 *
 * Sin IA: las reglas por naturaleza (`naturaleza.ts`) y los apartados
 * propios del reparto. Con `--ia`, dos casos inventados contra el modelo,
 * sin tocar la base: un TDR viejo de mensajería con otra estructura y una
 * camioneta contada en tres líneas.
 *
 * Uso: npx tsx scripts/pruebas/generador-automatico.ts [--ia]
 */
import { writeFileSync } from 'node:fs';
import { config } from 'dotenv';
config({ path: '.env.local', override: true });

import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { decidirPorNaturaleza, NATURALEZAS } from '../../src/lib/generadores/naturaleza';
import { depurarDistribucion, promptDistribucionSistema } from '../../src/lib/generadores/distribuidor';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const bienes = obtenerPlantilla('ps-bienes-general')!;
const bienes8 = obtenerPlantilla('uit-eett')!;
const servicios = obtenerPlantilla('ps-servicios-general')!;
const leche = obtenerPlantilla('ps-vaso-de-leche')!;

console.log('\n— Reglas por la naturaleza —');
{
  const c = decidirPorNaturaleza(bienes, 'Adquisición de camioneta pick up 4x4 doble cabina');
  ok(c.naturalezas.map((n) => n.id).join() === 'vehiculo', 'Una camioneta se reconoce como vehículo');
  ok(c.condiciones.requiere_envase?.valor === false, 'Camioneta: sin envase, embalaje ni rotulado');
  ok(c.condiciones.incluye_transporte?.valor === false, 'Camioneta: sin condiciones de transporte («llega rodando»)');
  ok(c.condiciones.requiere_repuestos?.valor === true, 'Camioneta: con servicio técnico y repuestos');
  ok(c.propuestas.some((p) => p.campo === 'garantia_periodo' && /kil[oó]metros/.test(p.texto)), 'Camioneta: la garantía se propone por kilometraje');
  ok(c.pautas.some((p) => /kilometraje/.test(p)), 'Camioneta: la pauta de garantía va a la redacción');
  ok(!c.pautas.some((p) => /procedimiento —qué se hace/.test(p)), 'Un bien no recibe la pauta de actividades de los servicios');

  const c8 = decidirPorNaturaleza(bienes8, 'Adquisición de una motocicleta para notificaciones');
  ok(c8.propuestas.some((p) => p.campo === 'garantia_periodo'), 'También en el formato de hasta 8 UIT');

  const s = decidirPorNaturaleza(servicios, 'Servicio de mantenimiento preventivo de camionetas');
  ok(s.naturalezas.length === 0, 'Mantener camionetas es un servicio: no se le aplica la regla del vehículo');

  const m = decidirPorNaturaleza(servicios, 'Servicio de mensajería y courier');
  ok(m.naturalezas.some((n) => n.id === 'mensajeria'), 'La mensajería se reconoce');
  ok(m.pautas.some((p) => /27444/.test(p) && /segunda visita/.test(p) && /bajo puerta/.test(p)), 'Mensajería: notificación según la Ley N° 27444');
  ok(m.pautas.some((p) => /LOCAL/.test(p) && /REGIONAL/.test(p) && /NACIONAL/.test(p)), 'Mensajería: envío local, regional y nacional');
  ok(m.pautas.some((p) => /procedimiento —qué se hace/.test(p)), 'Mensajería: las actividades como procedimiento, no títulos');
  ok(m.preguntas.some((q) => /por ámbito/.test(q)), 'Mensajería: el plazo por ámbito se pregunta, no se inventa');
  ok(Object.keys(m.condiciones).length === 0, 'Solo se decide sobre interruptores que existen en el formato');

  const l = decidirPorNaturaleza(leche, 'Adquisición de leche evaporada entera para el Programa del Vaso de Leche');
  ok(l.condiciones.requiere_embalaje?.valor !== false, 'La leche sí lleva embalaje y rotulado');
  ok(l.pautas.some((p) => /Prohibida su venta/.test(p)), 'Alimentos de programa social: «Prohibida su venta» en el rótulo');

  const f = decidirPorNaturaleza(bienes, 'Adquisición de medicamentos oncológicos');
  ok(f.condiciones.incluye_transporte?.valor === true, 'Medicamentos: el transporte sí corresponde');

  const nada = decidirPorNaturaleza(bienes, 'Adquisición de papel bond A4');
  ok(nada.naturalezas.length === 0 && Object.keys(nada.condiciones).length === 0, 'Papel: no se decide nada por naturaleza');

  ok(NATURALEZAS.every((n) => n.preguntas.length > 0 && n.pautas.length > 0), 'Cada naturaleza trae pautas y preguntas');
}

console.log('\n— Lo que no cabe en el formato, como apartado propio —');
{
  const sistema = promptDistribucionSistema(servicios, { conPropios: true });
  ok(/"propios"/.test(sistema), 'El reparto con documento pide apartados propios');
  ok(!/"propios"/.test(promptDistribucionSistema(servicios)), 'El reparto del relato no los pide');
  const d = depurarDistribucion(
    {
      asignaciones: [],
      propios: [
        { titulo: 'Clasificación del tipo de envío', texto: 'Local: dentro de Lima Metropolitana. Regional y nacional.' },
        { titulo: 'x', texto: 'muy corto' },
      ],
    },
    [],
    [],
  );
  ok(d.propios.length === 1 && d.propios[0].titulo.startsWith('Clasificación'), 'Se quedan los propios con título y texto');
}

const MENSAJERIA = `TÉRMINOS DE REFERENCIA
SERVICIO DE MENSAJERÍA Y COURIER

1. ÁREA USUARIA
Unidad de Trámite Documentario.

2. FINALIDAD PÚBLICA
Garantizar la entrega oportuna de los documentos que emite la Entidad a los administrados, para que sean atendidos dentro de los plazos legales.

3. ANTECEDENTES
El contrato vigente del servicio de mensajería vence en febrero de 2027 y la Entidad emite en promedio 1 200 documentos al mes.

4. OBJETIVOS DE LA CONTRATACIÓN
Contratar el traslado, entrega y notificación de documentos a nivel local, regional y nacional.

5. CARACTERÍSTICAS DEL SERVICIO
5.1 Clasificación del tipo de envío: local (dentro de Lima Metropolitana), regional y nacional.
5.2 Recojo de la correspondencia en la sede central, de lunes a viernes a las 16:00 horas.
5.3 Notificación: si el destinatario no se encuentra, se deja aviso y se realiza una segunda visita.
5.4 Devolución de cargos dentro de las 48 horas siguientes a la entrega.

6. PLAZO DE ENVÍO Y DEVOLUCIÓN
Local: 3 días calendario. Regional: 4 días calendario. Nacional: 6 días calendario.

7. PLAZO DEL SERVICIO
Doce (12) meses desde el día siguiente de suscrito el contrato.

8. FORMA DE PAGO
Pagos mensuales según los envíos efectivamente realizados, previa conformidad.`;

/** Con `--guardar <carpeta>` deja el resultado entero para leerlo. */
function guardar(nombre: string, x: unknown) {
  const i = process.argv.indexOf('--guardar');
  if (i < 0 || !process.argv[i + 1]) return;
  writeFileSync(`${process.argv[i + 1]}/${nombre}.json`, JSON.stringify(x, null, 2));
}

async function conIA() {
  const { generarRequerimiento } = await import('../../src/lib/generadores/generacion');
  const { ensamblarRequerimiento } = await import('../../src/lib/generadores/ensamblador');
  /** Cuántos apartados quedan sin completar después de aplicar lo generado, como en el editor. */
  let plantillaActual = servicios;
  const sinCompletar = (x: { condiciones: Record<string, boolean>; opciones: Record<string, string>; cambios: Array<{ destino: string; bloqueId: string; texto: string; filas?: string[][] }>; extras: Array<{ titulo: string; texto: string }> }) => {
    const r = normalizarRespuestas({}, 'x', plantillaActual);
    Object.assign(r.condiciones, x.condiciones);
    Object.assign(r.opciones, x.opciones);
    for (const c of x.cambios) {
      if (c.destino === 'campos') r.campos[c.bloqueId] = c.texto;
      else if (c.destino === 'redacciones') r.redacciones[c.bloqueId] = c.texto;
      else if (c.destino === 'tablas' && c.filas?.length) r.tablas[c.bloqueId] = c.filas;
    }
    return ensamblarRequerimiento(plantillaActual, r).faltantes.length;
  };
  const todo = (x: { cambios: Array<{ texto: string; filas?: string[][] }>; extras: Array<{ titulo: string; texto: string }> }) =>
    [...x.cambios.map((c) => c.texto + (c.filas ?? []).flat().join(' ')), ...x.extras.map((e) => `${e.titulo} ${e.texto}`)].join('\n');

  console.log('\n— Con IA: TDR viejo de mensajería adjunto —');
  {
    const den = 'Servicio de mensajería y courier';
    const t0 = Date.now();
    const x = await generarRequerimiento(servicios, normalizarRespuestas({}, den, servicios), {
      relato: '',
      denominacion: den,
      documento: MENSAJERIA,
    });
    const texto = todo(x);
    guardar('mensajeria', x);
    console.log(`   ${Math.round((Date.now() - t0) / 1000)} s · del documento ${x.resumen.delDocumento} · redactados ${x.resumen.redactados} · propios ${x.extras.length} · apagados ${x.resumen.apagados.length} · por decidir ${x.resumen.porDecidir.filter((p) => !p.institucional).length} (+${x.resumen.porDecidir.filter((p) => p.institucional).length} de la Entidad) · fallidos ${x.resumen.fallidos}`);
    console.log(`   propios: ${x.extras.map((e) => e.titulo).join(' | ') || '—'}`);
    console.log(`   sin ubicar: ${x.resumen.sinUbicar.join(' | ') || '—'}`);
    ok(x.resumen.delDocumento >= 5, `Pasan al formato al menos 5 apartados del documento (${x.resumen.delDocumento})`);
    ok(/regional/i.test(texto) && /nacional/i.test(texto), 'La clasificación local, regional y nacional no se pierde');
    ok(/3 d[ií]as|tres \(3\) d[ií]as/i.test(texto) && /6 d[ií]as|seis \(6\) d[ií]as/i.test(texto), 'Los plazos por ámbito del documento llegan al requerimiento');
    ok(/doce \(12\) meses|12 meses/i.test(texto), 'El plazo del servicio llega');
    ok(/segunda visita/i.test(texto) && /bajo puerta/i.test(texto), 'La notificación sigue la Ley N° 27444: segunda visita y bajo puerta');
    ok(/27444/.test(texto), 'Se cita la Ley N° 27444');
    ok(x.resumen.naturaleza.includes('mensajería'), 'El resumen dice que lo trató como mensajería');
    ok(x.resumen.redactados >= 8, `Redacta el resto del documento (${x.resumen.redactados})`);
    ok(x.resumen.porDecidir.every((p) => x.condiciones[p.id] === false), 'Lo que nadie menciona queda fuera, con «Incluir» (César, 17/12/2026)');
    console.log(`   sin completar en el documento: ${sinCompletar(x)}`);
    ok(!/30225/.test(texto), 'No arrastra la Ley N° 30225');
  }

  console.log('\n— Con IA: camioneta contada en tres líneas —');
  {
    plantillaActual = bienes;
    const den = 'Adquisición de camioneta pick up 4x4 doble cabina';
    const relato =
      'Necesitamos una camioneta nueva para supervisar obras en zonas rurales, por trochas carrozables, con cinco personas y equipos topográficos. La que tenemos tiene doce años y pasa más en el taller que en campo. Se entrega en la sede central de Huamanga.';
    const t0 = Date.now();
    const x = await generarRequerimiento(bienes, normalizarRespuestas({}, den, bienes), { relato, denominacion: den });
    const texto = todo(x);
    guardar('camioneta', x);
    console.log(`   ${Math.round((Date.now() - t0) / 1000)} s · datos ${x.resumen.datos} · redactados ${x.resumen.redactados} · apagados ${x.resumen.apagados.length} · por decidir ${x.resumen.porDecidir.filter((p) => !p.institucional).length} (+${x.resumen.porDecidir.filter((p) => p.institucional).length} de la Entidad) · fallidos ${x.resumen.fallidos}`);
    console.log(`   apagados: ${x.resumen.apagados.map((a) => a.titulo).join(' | ')}`);
    ok(x.condiciones.requiere_envase === false, 'Embalaje y rotulado: no aplica, sin preguntar');
    ok(x.condiciones.incluye_transporte === false, 'Transporte: no aplica, sin preguntar');
    ok(x.resumen.propuestos.some((p) => /kil[oó]metros/.test(p.texto)), 'Garantía propuesta por kilometraje');
    ok(/kilometraje|kil[oó]metros/i.test(texto), 'El documento habla de kilometraje');
    ok(!/rotulad/i.test(x.cambios.filter((c) => c.bloqueId !== 'garantia_periodo').map((c) => c.texto).join(' ')), 'No redacta exigencias de rotulado');
    ok(/4x4|doble tracci[oó]n|tracci[oó]n/i.test(texto), 'Las características salen del uso (trocha, tracción)');
    ok(!/toyota|nissan|mitsubishi|hilux|frontier/i.test(texto), 'Sin marcas');
    ok(x.resumen.redactados >= 6, `Redacta el resto del documento (${x.resumen.redactados})`);
    ok(x.resumen.porDecidir.every((p) => x.condiciones[p.id] === false), 'Lo que nadie menciona queda fuera, con «Incluir» (César, 17/12/2026)');
    console.log(`   sin completar en el documento: ${sinCompletar(x)}`);
  }
}

(async () => {
  if (process.argv.includes('--ia')) await conIA();
  console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();
