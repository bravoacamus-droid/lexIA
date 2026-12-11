/**
 * La papelera de las evaluaciones (prototipos de César, 27/11/2026;
 * migración 0095, que tiene que estar aplicada): lo terminado se puede
 * restaurar con todo su resultado, lo que no terminó se borra de una vez, y
 * nadie toca la papelera de otro.
 *
 * ESCRIBE EN LA BASE: crea dos usuarios temporales con evaluaciones y un
 * archivo suyos, y lo borra todo al final. Con `--sin-base` solo comprueba
 * la regla, sin conexión.
 *
 * Uso: npx tsx scripts/pruebas/papelera.ts [--sin-base]
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { isDeepStrictEqual } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { eliminarEvaluacion, restaurarEvaluacion, tieneResultado, vaciarPapelera } from '../../src/lib/evaluacion/papelera';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

ok(tieneResultado({ status: 'done' }), 'una evaluación terminada va a la papelera');
ok(!tieneResultado({ status: 'pending' }), 'una pendiente se borra');
ok(!tieneResultado({ status: 'processing' }), 'una que está corriendo por primera vez se borra (y así se detiene)');
ok(!tieneResultado({ status: 'failed', error: 'no se pudo leer' }), 'una que falló se borra');
ok(tieneResultado({ status: 'processing', version: 'etapas-1' }), 'con la segunda evaluación en curso, va a la papelera: la primera ya tiene resultado');

async function conBase() {
  const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const admin = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const usuarios: string[] = [];
  const nuevoUsuario = async (n: string) => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `prueba-papelera-${n}-${Date.now()}@ejemplo.test`,
      password: `Prueba-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      email_confirm: true,
    });
    if (error) throw new Error(`no se creó el usuario: ${error.message}`);
    usuarios.push(data.user.id);
    return data.user.id;
  };
  const archivos: string[] = [];
  try {
    const uid = await nuevoUsuario('a');
    const otro = await nuevoUsuario('b');
    const ruta = `${uid}/prueba-papelera.pdf`;
    const { error: eSube } = await admin.storage.from('uploads').upload(ruta, Buffer.from('%PDF-1.4 prueba'), { contentType: 'application/pdf' });
    if (eSube) throw new Error(`no se subió el archivo: ${eSube.message}`);
    archivos.push(ruta);
    const hayArchivo = async () => ((await admin.storage.from('uploads').list(uid)).data ?? []).some((a) => a.name === 'prueba-papelera.pdf');

    const crear = async (fila: Record<string, unknown>) => {
      const { data, error } = await admin
        .from('evaluations')
        .insert({ user_id: uid, title: 'prueba papelera', mode: 'tdr_audit', offer_files: [], bases_file_path: null, ...fila } as never)
        .select('id')
        .single();
      if (error) throw new Error(`no se creó la evaluación: ${error.message}`);
      return (data as { id: string }).id;
    };
    const leer = async (id: string) =>
      (await admin.from('evaluations').select('eliminada_en, result').eq('id', id).maybeSingle()).data as { eliminada_en: string | null; result: unknown } | null;

    const resultado = { hallazgos: [{ id: 'h1', seleccionado: true, redaccion: 'Propuesta editada por el usuario' }] };
    const id = await crear({ status: 'done', result: resultado, bases_file_path: ruta });

    ok((await eliminarEvaluacion(admin, uid, id, { definitivo: true })).estado === 'no_esta_en_papelera', 'no se borra para siempre algo que no está en la papelera');
    ok((await eliminarEvaluacion(admin, otro, id)).estado === 'no_encontrada', 'otro usuario no la puede eliminar');

    ok((await eliminarEvaluacion(admin, uid, id)).estado === 'papelera', 'la terminada se mueve a la papelera');
    ok(!!(await leer(id))?.eliminada_en && (await hayArchivo()), 'conserva la fila y el archivo del requerimiento');
    const { data: activas } = await admin.from('evaluations').select('id').eq('user_id', uid).is('eliminada_en', null);
    ok(activas?.length === 0, 'ya no sale entre las activas');

    ok(!(await restaurarEvaluacion(admin, otro, id)), 'otro usuario no la puede restaurar');
    ok(await restaurarEvaluacion(admin, uid, id), 'su dueño la restaura');
    const vuelta = await leer(id);
    // Por contenido: jsonb no conserva el orden de las claves.
    ok(vuelta && !vuelta.eliminada_en && isDeepStrictEqual(vuelta.result, resultado), 'vuelve con sus selecciones y propuestas editadas');
    ok(!(await restaurarEvaluacion(admin, uid, id)), 'restaurar una activa no hace nada');

    await eliminarEvaluacion(admin, uid, id);
    ok((await eliminarEvaluacion(admin, otro, id, { definitivo: true })).estado === 'no_encontrada', 'otro usuario no la puede borrar de la papelera');
    ok((await eliminarEvaluacion(admin, uid, id, { definitivo: true })).estado === 'borrada', 'desde la papelera se borra para siempre');
    ok(!(await leer(id)) && !(await hayArchivo()), 'y se van la fila y el archivo');

    // Vaciado a los 30 días (César, 11/12/2026). Solo las de este usuario:
    // la función, sin `dueno`, vacía las de todos.
    const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
    const vencida = await crear({ status: 'done', result: resultado, eliminada_en: hace(31) });
    const reciente = await crear({ status: 'done', result: resultado, eliminada_en: hace(29) });
    const activa = await crear({ status: 'done', result: resultado });
    const vaciado = await vaciarPapelera(admin, { dueno: uid });
    ok(vaciado.vencidas === 1 && vaciado.borradas === 1 && !(await leer(vencida)), 'a los 31 días se borra sola');
    ok(!!(await leer(reciente)) && !!(await leer(activa)), 'la de 29 días y la activa siguen');

    const fallida = await crear({ status: 'failed', result: { error: 'no se pudo leer' } });
    ok((await eliminarEvaluacion(admin, uid, fallida)).estado === 'borrada' && !(await leer(fallida)), 'la que falló se borra de una vez');
  } finally {
    if (archivos.length) await admin.storage.from('uploads').remove(archivos);
    for (const u of usuarios) await admin.auth.admin.deleteUser(u);
  }
}

void (async () => {
  if (!process.argv.includes('--sin-base')) await conBase();
  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
