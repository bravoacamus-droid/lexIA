/**
 * La papelera de los expedientes de ejecución y de los pliegos de consultas
 * (prototipos de César, 21/12/2026; migración 0096, que tiene que estar
 * aplicada): eliminar mueve a la papelera con todo lo suyo, se restaura, se
 * borra para siempre solo desde la papelera, a los 30 días se va con sus
 * archivos, y nadie toca la papelera de otro.
 *
 * ESCRIBE EN LA BASE: crea dos usuarios temporales con un expediente, un
 * documento, un archivo y un pliego con una entrada, y lo borra todo al
 * final (los usuarios se llevan sus filas en cascada).
 *
 * Uso: npx tsx scripts/pruebas/papelera-expedientes.ts
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { createClient } from '@supabase/supabase-js';
import { eliminarRegistro, restaurarRegistro, vaciarPapeleraDe } from '../../src/lib/papelera/registros';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

(async () => {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const usuarios: string[] = [];
  const archivos: string[] = [];
  const nuevoUsuario = async (n: string) => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `prueba-papelera-exp-${n}-${Date.now()}@ejemplo.test`,
      password: `Prueba-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      email_confirm: true,
    });
    if (error) throw new Error(`no se creó el usuario: ${error.message}`);
    usuarios.push(data.user.id);
    return data.user.id;
  };
  try {
    const uid = await nuevoUsuario('a');
    const otro = await nuevoUsuario('b');
    const ruta = `${uid}/prueba-papelera-expediente.pdf`;
    const { error: eSube } = await admin.storage.from('uploads').upload(ruta, Buffer.from('%PDF-1.4 prueba'), { contentType: 'application/pdf' });
    if (eSube) throw new Error(`no se subió el archivo: ${eSube.message}`);
    archivos.push(ruta);
    const hayArchivo = async () => ((await admin.storage.from('uploads').list(uid)).data ?? []).some((a) => a.name === 'prueba-papelera-expediente.pdf');

    // ── Expediente ──
    const { data: exp, error: eExp } = await admin.from('expedientes').insert({ user_id: uid, titulo: 'Prueba de papelera' } as never).select('id').single();
    if (eExp) throw new Error(`no se creó el expediente: ${eExp.message}`);
    const id = (exp as { id: string }).id;
    const { error: eDoc } = await admin.from('expediente_documentos').insert({ expediente_id: id, user_id: uid, nombre: 'Contrato de prueba.pdf', ruta } as never);
    if (eDoc) throw new Error(`no se creó el documento: ${eDoc.message}`);
    const leer = async () => (await admin.from('expedientes').select('eliminado_en').eq('id', id).maybeSingle()).data as { eliminado_en: string | null } | null;
    const documentos = async () => ((await admin.from('expediente_documentos').select('id').eq('expediente_id', id)).data ?? []).length;

    ok((await eliminarRegistro(admin, 'expedientes', uid, id, { definitivo: true })).estado === 'no_esta_en_papelera', 'no se borra para siempre un expediente activo');
    ok((await eliminarRegistro(admin, 'expedientes', otro, id)).estado === 'no_encontrado', 'otro usuario no lo puede eliminar');
    ok((await eliminarRegistro(admin, 'expedientes', uid, id)).estado === 'papelera', 'eliminar lo mueve a la papelera');
    ok(!!(await leer())?.eliminado_en && (await documentos()) === 1 && (await hayArchivo()), 'conserva el expediente, su documento y su archivo');
    const { data: activos } = await admin.from('expedientes').select('id').eq('user_id', uid).is('eliminado_en', null);
    ok(activos?.length === 0, 'ya no sale entre los activos');
    ok(!(await restaurarRegistro(admin, 'expedientes', otro, id)), 'otro usuario no lo puede restaurar');
    ok(await restaurarRegistro(admin, 'expedientes', uid, id), 'su dueño lo restaura');
    ok((await leer())?.eliminado_en === null && (await documentos()) === 1, 'vuelve activo, con su documento');
    ok(!(await restaurarRegistro(admin, 'expedientes', uid, id)), 'restaurar lo que no está en la papelera no hace nada');

    // A los 30 días el cron lo borra con su archivo; antes, no.
    await eliminarRegistro(admin, 'expedientes', uid, id);
    const antes = await vaciarPapeleraDe(admin, 'expedientes', { dueno: uid });
    ok(antes.borrados === 0 && !!(await leer()), 'recién eliminado, el cron no lo toca');
    const despues = await vaciarPapeleraDe(admin, 'expedientes', { dueno: uid, ahora: new Date(Date.now() + 31 * 86_400_000) });
    ok(despues.borrados === 1 && !(await leer()) && (await documentos()) === 0, 'a los 31 días el cron lo borra con sus documentos');
    ok(!(await hayArchivo()), 'y con su archivo');

    // ── Pliego de consultas ──
    const { data: pl, error: ePl } = await admin.from('pliegos_consultas').insert({ user_id: uid, cara: 'formulacion', procedimiento: 'Procedimiento de prueba' } as never).select('id').single();
    if (ePl) throw new Error(`no se creó el pliego: ${ePl.message}`);
    const pid = (pl as { id: string }).id;
    const { error: eEn } = await admin.from('entradas_consulta').insert({ pliego_id: pid, numero: 1, tipo: 'consulta' } as never);
    if (eEn) throw new Error(`no se creó la entrada: ${eEn.message}`);
    const entradas = async () => ((await admin.from('entradas_consulta').select('id').eq('pliego_id', pid)).data ?? []).length;

    ok((await eliminarRegistro(admin, 'pliegos_consultas', otro, pid)).estado === 'no_encontrado', 'otro usuario no puede eliminar el pliego');
    ok((await eliminarRegistro(admin, 'pliegos_consultas', uid, pid)).estado === 'papelera' && (await entradas()) === 1, 'el pliego va a la papelera con su entrada');
    ok(await restaurarRegistro(admin, 'pliegos_consultas', uid, pid), 'y se restaura');
    await eliminarRegistro(admin, 'pliegos_consultas', uid, pid);
    ok((await eliminarRegistro(admin, 'pliegos_consultas', uid, pid, { definitivo: true })).estado === 'borrado' && (await entradas()) === 0, 'desde la papelera se borra para siempre, con sus entradas');
  } catch (e) {
    ok(false, (e as Error).message);
  } finally {
    if (archivos.length) await admin.storage.from('uploads').remove(archivos);
    for (const u of usuarios) await admin.auth.admin.deleteUser(u);
  }
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
  process.exit(fallas ? 1 : 0);
})();
