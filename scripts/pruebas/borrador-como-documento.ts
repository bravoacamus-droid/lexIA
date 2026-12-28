/**
 * Prueba sin red ni base: el borrador se muestra como documento y se edita por
 * apartados (`tramos` del ensamblador), y los datos que la redacción dejó por
 * precisar se cuentan y se rellenan (`huecos-en-el-texto.ts`).
 *
 * 28/12/2026: César dijo que al generador «le falta mejorar bastante». El
 * borrador era un formulario de 30 000 píxeles y no se veía el documento.
 *
 *   npx tsx scripts/pruebas/borrador-como-documento.ts
 */
import { listarPlantillas } from '../../src/lib/generadores/plantillas';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { condicionesPorApartado, construirIndice } from '../../src/lib/generadores/indice';
import { huecosEnElTexto, queFalta, rellenarHueco } from '../../src/lib/generadores/huecos-en-el-texto';

const PLANTILLAS = listarPlantillas();
let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}

console.log('\n— Cada pieza del documento es de un apartado, en todos los formatos —');
const malos: string[] = [];
const sinTramo: string[] = [];
const sinMarca: string[] = [];
for (const p of PLANTILLAS) {
  const r = normalizarRespuestas({}, 'Contratación de prueba', p);
  // Todo encendido, y dos apartados propios: uno suelto y otro dentro de un numeral.
  for (const g of condicionesPorApartado(p.secciones)) for (const c of g.condiciones) r.condiciones[c.id] = true;
  const conHijas = p.secciones.find((s) => s.subsecciones?.length);
  r.extras = [
    { id: 'extra-1', titulo: 'Apartado suelto', texto: 'Texto propio.' },
    ...(conHijas ? [{ id: 'extra-2', titulo: 'Numeral propio', texto: '', dentroDe: conHijas.id }] : []),
  ] as typeof r.extras;
  const d = ensamblarRequerimiento(p, r, {});
  // Los tramos cubren el documento sin huecos ni solapes, desde el primero.
  let hasta = d.tramos[0]?.desde ?? -1;
  for (const t of d.tramos) {
    if (t.desde !== hasta || t.hasta < t.desde) malos.push(`${p.id}:${t.id}`);
    if (t.conTitulo && d.piezas[t.desde]?.clase !== 'titulo') malos.push(`${p.id}:${t.id} sin título`);
    hasta = t.hasta;
  }
  if (hasta !== d.piezas.length) malos.push(`${p.id}: sobran ${d.piezas.length - hasta}`);
  // Y todo lo que el índice da por pendiente se puede abrir en el documento.
  const ids = new Set(d.tramos.map((t) => t.id));
  for (const g of construirIndice(p, r)) {
    if (!ids.has(g.id)) sinTramo.push(`${p.id}:${g.id}`);
    if (g.pendientes === 0) continue;
    const t = d.tramos.find((x) => x.id === g.id);
    const suyas = JSON.stringify(t ? d.piezas.slice(t.desde, t.hasta) : []);
    if (!/PENDIENTE|"pendiente"|"conContenido":false|"filas":\[\]/.test(suyas)) sinMarca.push(`${p.id}:${g.id}`);
  }
}
ok(malos.length === 0, `Los apartados cubren las piezas de los ${PLANTILLAS.length} formatos, sin huecos ni solapes`, malos.slice(0, 8));
ok(sinTramo.length === 0, 'Todo grupo del índice tiene su apartado en el documento', sinTramo.slice(0, 8));
ok(sinMarca.length === 0, 'Donde el índice dice que falta algo, el documento lo resalta', sinMarca.slice(0, 8));

console.log('\n— Lo que salió al generar un servicio de limpieza (28/12/2026) —');
{
  const p = PLANTILLAS.find((x) => x.id === 'ps-servicios-general')!;
  const arma = (campos: Record<string, string>, condiciones: Record<string, boolean> = {}) => {
    const r = normalizarRespuestas({}, 'Servicio de limpieza', p);
    r.campos = { ...r.campos, ...campos };
    for (const g of condicionesPorApartado(p.secciones)) for (const c of g.condiciones) r.condiciones[c.id] = false;
    Object.assign(r.condiciones, condiciones);
    return { r, md: ensamblarRequerimiento(p, r, {}).markdown };
  };
  const pago = (detalle: string) => arma({ modalidad_pago_principal: 'pagos a cuenta', modalidad_pago_detalle: detalle }).md;
  ok(pago('pago mensual').includes('mediante pagos a cuenta, pago mensual.'), 'El detalle del pago escrito a mano no sale pegado');
  ok(pago(', de periodicidad mensual').includes('mediante pagos a cuenta, de periodicidad mensual.'), 'El de la lista sale igual que siempre');
  ok(pago('').includes('mediante pagos a cuenta.'), 'Sin detalle, la frase se cierra');
  const apagada = arma({});
  ok(!/Confidencialidad, seguridad/.test(apagada.md) && !construirIndice(p, apagada.r).some((g) => g.id === 'confidencialidad'), 'Un título al que no le quedó nada dentro no sale, ni en el índice');
  ok(/Confidencialidad, seguridad/.test(arma({}, { aplica_confidencialidad: true }).md), 'Con un apartado dentro, vuelve a salir');
}

console.log('\n— Un cuadro que trae el nombre de sus filas —');
{
  const p = PLANTILLAS.find((x) => JSON.stringify(x.secciones).includes('"id":"datos_tramo"'))!;
  const con = (filas?: string[][]) => {
    const r = normalizarRespuestas({}, 'Mantenimiento de una vía', p);
    if (filas) r.tablas = { ...r.tablas, datos_tramo: filas };
    const enIndice = construirIndice(p, r).flatMap((g) => g.entradas).find((e) => e.id === 'datos_tramo')!.estado === 'pendiente';
    const enWord = ensamblarRequerimiento(p, r, {}).faltantes.some((f) => f.bloque === 'datos_tramo');
    return enIndice === enWord ? enIndice : 'no coinciden';
  };
  ok(con() === true, 'Con los nombres y sin los datos, falta: en el índice y en el Word', con());
  ok(con([['Tipo de mantenimiento', 'Rutinario'], ['Longitud', ''], ['Ubicación', 'Distrito']]) === true, 'Con una fila por llenar, sigue faltando');
  ok(con([['Tipo de mantenimiento', 'Rutinario'], ['Longitud', '12 km'], ['Ubicación', 'Distrito']]) === false, 'Lleno, ya no falta');
}

console.log('\n— Los datos que la redacción dejó por precisar —');
ok(queFalta('[Pendiente: indicar el plazo máximo de atención]') === 'plazo máximo de atención', 'El hueco se nombra sin el «indicar el»');
ok(queFalta('[Pendiente]') === 'dato por completar', 'Un hueco sin nombre también se dice');
{
  const p = PLANTILLAS.find((x) => x.id === 'ps-bienes-general')!;
  let r = normalizarRespuestas({}, 'Adquisición de una camioneta', p);
  const indice = () => construirIndice(p, r);
  const red = indice().flatMap((g) => g.entradas.map((e) => ({ g: g.id, e: e.id }))).filter((x) => p.secciones.some((s) => JSON.stringify(s).includes(`"clase":"redactado","id":"${x.e}"`)));
  const [uno, dos] = red;
  r = { ...r, redacciones: { ...r.redacciones, [uno.e]: 'Color: [Pendiente: color]. Potencia: [Pendiente: indicar la potencia] y [Pendiente: color].', [dos.e]: 'Sin huecos. [Nota: otra cosa]' } };
  const h = huecosEnElTexto(indice(), r);
  ok(h.length === 3 && h.every((x) => x.grupo === uno.g), 'Se cuentan los tres, y no otro corchete', h);
  ok(construirIndice(p, r).find((g) => g.id === uno.g)!.entradas.find((e) => e.id === uno.e)!.estado === 'completo', 'El índice sigue coincidiendo con el Word: el apartado no está en blanco');
  r = rellenarHueco(r, indice(), uno.g, '[Pendiente: color]', ' Blanco $& ');
  ok(r.redacciones[uno.e] === 'Color: Blanco $&. Potencia: [Pendiente: indicar la potencia] y [Pendiente: color].', 'Se rellena solo el primero y el dato entra tal cual', r.redacciones[uno.e]);
  const antes = r;
  ok(rellenarHueco(r, indice(), uno.g, '[Pendiente: no existe]', 'x') === antes && rellenarHueco(r, indice(), uno.g, '[Pendiente: color]', '  ') === antes, 'Sin hueco o sin dato no cambia nada');
}

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
