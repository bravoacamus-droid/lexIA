/**
 * El proyecto de bases estándar 2027 (serie 8666162) en la evaluación de
 * bases (`bases/proyecto-2027.ts`, César 10/12/2026). Sin modelo y sin
 * escribir en la base:
 *   1. qué portada elige un formato del proyecto y cuál no;
 *   2. las tres bases reales siguen con la serie vigente;
 *   3. los formatos 20 a 28 en blanco, leídos como si fueran unas bases, se
 *      cotejan con su formato del proyecto y pasan por las reglas fijas del
 *      formato vigente equivalente;
 *   4. las novedades de un formato vigente.
 * Los Word del proyecto están en el equipo del usuario: si no están, se
 * omite la parte 3.
 * Uso: npx tsx scripts/pruebas/proyecto-2027.ts
 */
import { existsSync, readFileSync } from 'node:fs';
import mammoth from 'mammoth';
import { leerBases } from '@/lib/evaluacion/bases/leer';
import { cotejarBases, identificarEstandar, prepararBases, type BasesEstandar } from '@/lib/evaluacion/bases/cotejo';
import { partirEnCapitulos } from '@/lib/evaluacion/bases/capitulos';
import { capitulosDe } from '@/lib/evaluacion/bases/evaluar';
import { aplicarReglasFijas } from '@/lib/evaluacion/bases/reglas-fijas';
import {
  FORMATOS_DEL_PROYECTO,
  formatoDelProyectoEnLaPortada,
  idParaLasReglas,
  novedadesDelProyecto,
} from '@/lib/evaluacion/bases/proyecto-2027';
import estandaresJson from '@/lib/evaluacion/bases/estandar.generado.json';

const ESTANDARES = estandaresJson as unknown as BasesEstandar[];
const RAIZ = '2. DOCUMENTOS PARA PROCEDIMIENTOS DE SELECCIÓN/2. BASES LLENADAS';
const PROYECTO = 'C:/Users/luigi/Documents/imrepser/PROYECTO DE BASES/PROYECTO DE BASES';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

void (async () => {
  console.log('— Portadas —');
  const portadas: Array<[string, string | null]> = [
    ['BASES INTEGRADAS LICITACIÓN PÚBLICA PARA BIENES ESPECIALIZADOS N° 1-2027', 'pe-20'],
    ['LICITACIÓN PÚBLICA DE OBRAS CON PRECALIFICACIÓN N° 3-2027', 'pe-21'],
    ['CONCURSO PÚBLICO CON PRECALIFICACIÓN PARA CONSULTORÍA DE OBRA N° 2-2027', 'pe-22'],
    ['CONCURSO PÚBLICO CON PRECALIFICACIÓN PARA SERVICIOS DE MANTENIMIENTO VIAL', 'pe-23'],
    ['CONCURSO PÚBLICO CON PRECALIFICACIÓN PARA SERVICIO ESPECIALIZADO DE GESTIÓN DE INSTALACIONES', 'pe-24'],
    ['LICITACIÓN PÚBLICA DE OBRAS CON PRECALIFICACIÓN — CONTRATO ESTANDARIZADO NEC', 'pe-25'],
    ['CONCURSO PÚBLICO CON PRECALIFICACIÓN PARA CONSULTORÍA DE OBRA CONTRATO ESTANDARIZADO', 'pe-26'],
    ['LICITACIÓN PÚBLICA ABREVIADA DE OBRAS N° 01-2026', null],
    ['CONCURSO PÚBLICO DE SERVICIOS N° 8-2026', null],
    ['LICITACIÓN PÚBLICA PARA BIENES N° 2-2026', null],
  ];
  for (const [t, esperado] of portadas) ok(formatoDelProyectoEnLaPortada(t) === esperado, `${t.slice(0, 70)} → ${esperado ?? 'serie vigente'}`);

  console.log('\n— Bases reales: siguen con la serie vigente —');
  const reales = [
    { nombre: 'bienes (LP, ANIN)', ruta: `${RAIZ}/MODELO DE BIENES/BASES++INTEGRADASRRR_20260427_234320_130.pdf`, esperado: 'be-1' },
    { nombre: 'servicios (CPA 008-2026)', ruta: `${RAIZ}/MODELO DE SERVICIOS/2.- BASES INTEGRADAS CPA 008-2026[R][R][R].pdf`, esperado: 'be-9' },
    {
      nombre: 'obras (LP abreviada)',
      ruta: `${RAIZ}/MODELO DE EJECUCIÓN DE OBRAS/9.+basesintegradaslicitacionpublicaabreviadadeobras+SEGUNDA+CONVOCATORIA_20260420_183112_651.pdf`,
      esperado: 'be-6',
    },
  ];
  for (const r of reales) {
    if (!existsSync(r.ruta)) {
      console.log(`· ${r.nombre}: no está en este equipo, se omite`);
      continue;
    }
    const admin = { storage: { from: () => ({ download: async () => ({ data: new Blob([readFileSync(r.ruta)]), error: null }) }) } } as never;
    const l = await leerBases(admin, 'x/bases.pdf', { transcribir: false });
    const b = prepararBases(l.texto);
    ok(formatoDelProyectoEnLaPortada(b.texto) === null, `${r.nombre}: la portada no nombra un formato del proyecto`);
    ok(identificarEstandar(b, ESTANDARES)[0].estandar.id === r.esperado, `${r.nombre}: sigue con ${r.esperado}`);
  }

  console.log('\n— Formatos 20 a 28 en blanco, como si fueran bases —');
  if (!existsSync(PROYECTO)) console.log('· Los Word del proyecto no están en este equipo, se omite');
  else {
    for (const n of [20, 21, 22, 23, 24, 25, 26, 27, 28]) {
      const archivo = (await import('node:fs')).readdirSync(PROYECTO).find((x) => x.startsWith(`8666162-${n}-`));
      if (!archivo) continue;
      const { value } = await mammoth.extractRawText({ path: `${PROYECTO}/${archivo}` });
      const b = prepararBases(value);
      const id = formatoDelProyectoEnLaPortada(b.texto);
      const antes = identificarEstandar(b, ESTANDARES)[0].estandar.id;
      ok(id === `pe-${n}`, `pe-${n}: la portada lo elige (${id ?? 'ninguno'}); antes se cotejaba con ${antes}`);
      const estandar = FORMATOS_DEL_PROYECTO.find((e) => e.id === `pe-${n}`)!;
      const cotejo = cotejarBases(b, estandar);
      const general = cotejo.filter((r) => r.fijo.s === 'general');
      const presentes = general.filter((r) => r.estado === 'esta').length / Math.max(1, general.length);
      ok(presentes > 0.9, `pe-${n}: la Sección General del proyecto está en el formato (${Math.round(presentes * 100)} %)`);
      const capitulos = partirEnCapitulos(b, cotejo, await capitulosDe(estandar.id));
      ok(capitulos.filter((c) => c.bases.length > 400).length >= 3, `pe-${n}: se parte en capítulos (${capitulos.map((c) => c.rotulo).join(', ')})`);
      const fijas = aplicarReglasFijas({ texto: b.texto, capitulos, estandarId: idParaLasReglas(estandar.id), paginas: undefined });
      ok(Array.isArray(fijas.hallazgos), `pe-${n}: reglas fijas de ${idParaLasReglas(estandar.id)} (${fijas.hallazgos.length} avisos en el formato en blanco)`);
    }
  }

  console.log('\n— Novedades del proyecto en un formato vigente —');
  const nov = novedadesDelProyecto('be-9');
  ok(nov && nov.nuevos.some((x) => /presentar nuevamente el Anexo N° 6/.test(x.texto)), 'be-9: el Anexo N° 6 de nuevo tras reducir la oferta está entre lo nuevo');
  ok(!novedadesDelProyecto('pe-21'), 'los formatos del proyecto no tienen novedades (no hay vigente con qué compararlos)');

  console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();
