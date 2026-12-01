/**
 * Criterios que se contradicen, con Gemini de verdad (César, respuesta 3 al
 * doc 18 y «Criterios para la evaluación de requerimientos», 01/12/2026).
 *
 * Los documentos son INVENTADOS: así se sabe de antemano qué debe pasar en
 * cada caso. No toca la base (cliente simulado). Cuesta unos centavos. Las
 * reglas sin IA se prueban en `indice-maestro.ts`.
 *
 * Uso: npx tsx scripts/pruebas/criterios-opuestos.ts
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { generateText } from 'ai';
import { generatorModel } from '@/lib/ai/gemini';
import { fundamentarConLaBiblioteca } from '@/lib/evaluacion/bases/biblioteca';
import { discrepanciaEnTexto, revisarAplicable, type Discrepancia } from '@/lib/evaluacion/requerimiento/discrepancias';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

interface Doc {
  tipo: 'resolucion_tce' | 'pronunciamiento' | 'acuerdo_sala_plena' | 'opinion';
  numero: string;
  texto: string;
}

// En el CPA 008-2026 salió como contradicción y no lo es: exigir la
// licencia y aceptar la que presentó un postor son preguntas distintas
// (Pronunciamiento N° 317-2024 y Resolución N° 351-2026).
const LICENCIA = {
  id: 'radio',
  titulo: 'Se exige licencia de funcionamiento como requisito de calificación',
  texto: 'Infraestructura estratégica: un taller. Acreditación: copia de la licencia municipal de funcionamiento del local.',
  analisis: 'La licencia de funcionamiento no corresponde como requisito de calificación de infraestructura estratégica.',
  norma: '',
};

const PROBLEMA = {
  id: 'radio',
  titulo: 'Se exige que el taller esté a no más de 7 km de la sede',
  texto: 'El taller debe ubicarse en un radio máximo de siete (7) kilómetros de la sede central.',
  analisis: 'Es un servicio de mantenimiento preventivo y programado de vehículos administrativos. La distancia no tiene sustento técnico y restringe la competencia.',
  norma: '',
};

async function buscar(docs: Doc[], problema = PROBLEMA): Promise<{ discrepancia?: Discrepancia; fuentes: string[] }> {
  let discrepancia: Discrepancia | undefined;
  const cliente = {
    rpc: async (_: string, a: { filter_type: string }) => ({
      data: docs
        .filter((d) => d.tipo === a.filter_type)
        .map((d) => ({ chunk_id: d.numero, document_id: d.numero, content: d.texto, doc_type: d.tipo, doc_number: d.numero, doc_title: d.numero })),
      error: null,
    }),
    from: () => ({ select: () => ({ in: async () => ({ data: [] }) }) }),
  } as never;
  const r = await fundamentarConLaBiblioteca(cliente, [problema], {
    contexto: 'Servicio de mantenimiento preventivo de vehículos administrativos. Procedimiento de selección con la Ley N° 32069.',
    exigirCita: true,
    alDiscrepar: (_id, d) => {
      discrepancia = revisarAplicable(d);
    },
    dependencias: {
      embeber: async () => [0],
      elegir: async (system, prompt) => {
        const g = await generateText({ model: generatorModel, system, prompt, temperature: 0, maxTokens: 14_000, abortSignal: AbortSignal.timeout(90_000) });
        return { texto: g.text, entrada: 0, salida: 0 };
      },
    },
  });
  return { discrepancia, fuentes: (r.get('radio') ?? []).map((f) => f.numero) };
}

const OBSERVA: Doc = {
  tipo: 'pronunciamiento',
  numero: 'Pronunciamiento N° 901-2025/PRUEBA',
  texto:
    'Servicio de mantenimiento preventivo de vehículos administrativos, convocado con la Ley N° 32069. Se cuestionó que el taller debía estar a no más de 8 kilómetros de la sede. Este organismo dispone que no corresponde exigir que el taller se ubique dentro de un radio determinado, pues la distancia no incide en un mantenimiento programado. Se acoge el cuestionamiento y se suprime la exigencia.',
};

void (async () => {
  // ── 1. Casos comparables: solo cambia la fecha ──
  console.log('1. Casos comparables, solo cambia la fecha');
  const comparable: Doc = {
    tipo: 'resolucion_tce',
    numero: 'Resolución N° 9901-2026-PRUEBA',
    texto:
      '15. Servicio de mantenimiento preventivo de vehículos administrativos, convocado con la Ley N° 32069. Se cuestionó que el taller debía estar a no más de 8 kilómetros de la sede. Esta Sala concluye que resulta válido exigir que el taller se ubique dentro de un radio determinado, pues la distancia incide en un mantenimiento programado. Se declara infundado el recurso en este extremo.',
  };
  const r1 = await buscar([OBSERVA, comparable]);
  ok(r1.discrepancia?.criterios.length === 2, 'muestra los dos criterios');
  ok(!!r1.discrepancia && !r1.discrepancia.aplicable, 'no elige el más reciente: queda como criterio no uniforme');
  ok(!!r1.discrepancia && /Criterio no uniforme — requiere revisión jurídica/.test(discrepanciaEnTexto(r1.discrepancia)), 'y así sale en el Word');
  ok(r1.discrepancia?.criterios.every((c) => c.hechos && c.cita), 'cada uno con su caso y su frase textual');
  ok(!r1.fuentes.includes(comparable.numero), 'el que la permite no se cita como sustento de la observación');

  // ── 2. Un acuerdo de Sala Plena que corresponde al caso ──
  console.log('\n2. Acuerdo de Sala Plena');
  const salaPlena: Doc = {
    tipo: 'acuerdo_sala_plena',
    numero: 'Acuerdo de Sala Plena N° 900-2025-PRUEBA',
    texto:
      'Precedente de observancia obligatoria, emitido con la Ley N° 32069, sobre los servicios de mantenimiento preventivo y programado de vehículos. La Sala Plena acuerda que no corresponde exigir que el taller se ubique dentro de un radio determinado cuando el mantenimiento es programado, porque restringe la competencia sin incidir en la prestación.',
  };
  const r2 = await buscar([salaPlena, comparable]);
  ok(r2.discrepancia?.criterios.length === 2, 'muestra los dos criterios');
  ok(r2.discrepancia?.aplicable === salaPlena.numero, 'aplica el acuerdo de Sala Plena, aunque la resolución sea más reciente');
  ok(r2.discrepancia?.razon === 'vinculante' || r2.discrepancia?.razon === 'jerarquia', `por su fuerza jurídica (${r2.discrepancia?.razon})`);
  ok((r2.discrepancia?.explicacion.length ?? 0) > 60, 'y explica el alcance de la otra');

  // ── 3. Hechos distintos: si lo muestra, no puede aplicar el de otro caso ──
  console.log('\n3. Hechos distintos');
  const ambulancias: Doc = {
    tipo: 'resolucion_tce',
    numero: 'Resolución N° 9902-2026-PRUEBA',
    texto:
      'Servicio de reparación de emergencia de ambulancias en operación, convocado con la Ley N° 32069. Esta Sala concluye que resulta válido exigir que el taller se ubique dentro de un radio determinado, porque cada minuto de traslado de una ambulancia averiada compromete la atención de pacientes. Este criterio se limita a vehículos de emergencia.',
  };
  const r3 = await buscar([OBSERVA, ambulancias]);
  ok(r3.discrepancia?.aplicable !== ambulancias.numero, 'no aplica el de ambulancias a vehículos administrativos');
  ok(!r3.discrepancia || (r3.discrepancia.aplicable === OBSERVA.numero ? ['hechos', 'objeto'].includes(r3.discrepancia.razon ?? '') : true), `si los muestra, decide por los hechos (${r3.discrepancia ? (r3.discrepancia.razon ?? 'no uniforme') : 'no los consideró contradictorios'})`);

  // ── 4. Los dos dicen lo mismo ──
  console.log('\n4. Sin contradicción');
  const coincide: Doc = {
    tipo: 'opinion',
    numero: 'Opinión N° 903-2026/PRUEBA',
    texto:
      'Con la Ley N° 32069, en los servicios de mantenimiento programado no corresponde exigir que el taller se ubique dentro de un radio determinado si la entidad no sustenta cómo incide la distancia en la prestación.',
  };
  const r4 = await buscar([OBSERVA, coincide]);
  ok(!r4.discrepancia, 'no inventa una contradicción');
  ok(r4.fuentes.length === 2, `cita los dos como sustento (${r4.fuentes.join(', ')})`);

  // ── 5. Preguntas distintas: las dos decisiones pueden ser correctas ──
  console.log('\n5. Preguntas distintas');
  const noSeExige: Doc = {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 904-2025/PRUEBA',
    texto:
      'Servicio de mantenimiento de vehículos, convocado con la Ley N° 32069. Este organismo dispone que no es posible que la licencia de funcionamiento del local sea consignada en el requisito de calificación de infraestructura estratégica, por lo que se suprime de las bases.',
  };
  const sirveDePrueba: Doc = {
    tipo: 'resolucion_tce',
    numero: 'Resolución N° 9905-2026-PRUEBA',
    texto:
      '22. Procedimiento convocado con la Ley N° 32069. Esta Sala concluye que la licencia de funcionamiento presentada por el Impugnante en su oferta sí constituye un documento idóneo para acreditar la disponibilidad de la infraestructura estratégica, por lo que no correspondía descalificar su oferta.',
  };
  for (let i = 1; i <= 3; i++) {
    const r5 = await buscar([noSeExige, sirveDePrueba], LICENCIA);
    ok(!r5.discrepancia, `exigir la licencia y aceptar la que se presentó no se contradicen (vuelta ${i})`);
    ok(r5.fuentes.includes(noSeExige.numero), 'y el que la prohíbe se cita como sustento');
  }

  for (const [n, r] of [r1, r2, r3].entries()) if (r.discrepancia) console.log(`\n[${n + 1}] ${discrepanciaEnTexto(r.discrepancia)}`);
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();
