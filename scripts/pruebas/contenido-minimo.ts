/**
 * Prueba sin IA: al generar, lo que nadie menciona y no es contenido
 * mínimo se queda fuera, con un botón para incluirlo (`repartirDecisiones`).
 *
 * El Sr. César, 17/12/2026: «Generar» debe armar el requerimiento
 * «considerando el contenido mínimo de la estructura». Antes esos apartados
 * quedaban encendidos y vacíos, y su requerimiento de ejemplo tenía 30.
 *
 *   npx tsx scripts/pruebas/contenido-minimo.ts
 */
import { repartirDecisiones } from '../../src/lib/generadores/generacion';
import type { DecisionCondicion } from '../../src/lib/generadores/entrevista';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}

const d = (id: string, estado: DecisionCondicion['estado'], razon = ''): DecisionCondicion => ({ id, titulo: id, estado, razon });
const base = {
  confirmados: new Set<string>(),
  descartados: new Set<string>(),
  naturaleza: {} as Record<string, { valor: boolean; razon: string }>,
  noAplica: new Map<string, string>(),
  conDatos: new Set<string>(),
  escritoAMano: new Set<string>(),
  actuales: {} as Record<string, boolean>,
};

const r = repartirDecisiones(
  [
    d('requiere_seguros', 'no_se_sabe', 'A-LexIA no se pronunció sobre este apartado.'),
    d('otorga_adelanto', 'no_se_sabe', 'Lo decide la Entidad. ¿La Entidad otorgará adelanto directo?'),
    d('incluye_transporte', 'corresponde', 'Se entrega en la sede.'),
    d('requiere_muestras', 'no_corresponde', 'No hace falta.'),
  ],
  base,
);
ok(r.condiciones.requiere_seguros === false, 'Lo que nadie menciona queda fuera');
ok(r.condiciones.otorga_adelanto === false, 'También las decisiones de la Entidad que nadie tomó');
ok(r.porDecidir.length === 2 && r.porDecidir.some((p) => p.institucional), 'Y se listan para incluirlas con un clic, las de la Entidad aparte', r.porDecidir);
ok(r.condiciones.incluye_transporte === true && r.condiciones.requiere_muestras === false, 'Lo que el modelo decidió se respeta');
ok(r.decidido.get('requiere_seguros') === 'no_corresponde', 'No se redacta lo que quedó fuera');

const aMano = repartirDecisiones([d('requiere_seguros', 'no_se_sabe', 'A-LexIA no se pronunció.')], { ...base, escritoAMano: new Set(['requiere_seguros']) });
ok(aMano.condiciones.requiere_seguros === undefined, 'Lo que la persona ya escribió a mano no se apaga');

const sinModelo = repartirDecisiones([d('requiere_seguros', 'no_se_sabe', 'A-LexIA no pudo pronunciarse; decídelo tú.')], base);
ok(sinModelo.condiciones.requiere_seguros === undefined && sinModelo.porDecidir.length === 1, 'Si el modelo no respondió, no se apaga nada');

const confirmado = repartirDecisiones([d('requiere_seguros', 'no_se_sabe', 'A-LexIA no se pronunció.')], { ...base, confirmados: new Set(['requiere_seguros']) });
ok(confirmado.condiciones.requiere_seguros === true, 'Lo que la persona incluyó se enciende y se redacta');

const naturaleza = repartirDecisiones([d('requiere_envase', 'no_se_sabe', 'A-LexIA no se pronunció.')], { ...base, naturaleza: { requiere_envase: { valor: true, razon: 'Es un alimento.' } } });
ok(naturaleza.condiciones.requiere_envase === true, 'La naturaleza de lo que se contrata manda sobre el silencio del relato');

const yaApagado = repartirDecisiones([d('requiere_seguros', 'no_se_sabe', 'A-LexIA no se pronunció.')], { ...base, actuales: { requiere_seguros: false } });
ok(yaApagado.porDecidir.length === 0, 'Lo que la persona ya apagó no se vuelve a ofrecer');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
