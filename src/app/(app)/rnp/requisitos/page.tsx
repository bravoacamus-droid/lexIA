import { createClient } from '@/lib/supabase/server';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { NotaDelModulo } from '@/components/app/seccion/modulo';
import { EncabezadoDeSeccion, MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { FileText, ListChecks } from 'lucide-react';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Requisitos del trámite RNP' };

export default async function RequisitosRnpPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('profile_role')
    .eq('id', user.id)
    .maybeSingle();
  const userRole = (profile?.profile_role as ProfileRole | null) || null;

  if (!isRoleAllowed(userRole, ['provider', 'consultant'])) {
    return (
      <RoleGateBlocked
        allow={['provider', 'consultant']}
        userRole={userRole}
        moduleName="Requisitos del trámite RNP"
        reason="Este contenido informativo está pensado para proveedores."
      />
    );
  }

  // Las fichas técnicas oficiales viven en generator_templates como
  // few-shot del slug rnp_aumento_cmc. Acá las mostramos como referencia.
  const { data: templates } = await supabase
    .from('generator_templates')
    .select('id, label, sample_text, notes')
    .eq('slug', 'rnp_aumento_cmc')
    .eq('active', true);

  const items = (templates || []) as Array<{
    id: string;
    label: string;
    sample_text: string;
    notes: string | null;
  }>;

  return (
    <Pagina className="max-w-[960px]">
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Trámites RNP', href: '/rnp' }, { label: 'Requisitos' }]} />
      <EncabezadoDeSeccion
        icono={ListChecks}
        familia="consultar"
        etiqueta="Trámites RNP"
        titulo="Requisitos del trámite"
        bajada="Fichas técnicas del OECE para ejecutor y consultor de obras, persona jurídica o natural, nacional."
      />

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-[14px] text-muted-foreground">Aún no se han cargado las fichas técnicas.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((t) => (
            <li key={t.id} className="rounded-2xl border border-border bg-card p-5 shadow-ficha sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-consultar-50 text-consultar-600 dark:bg-consultar-900/40 dark:text-consultar-400">
                  <FileText className="h-5 w-5" strokeWidth={1.9} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold leading-snug">{t.label}</h2>
                  {t.notes && <p className="mt-0.5 text-[13px] text-muted-foreground">{t.notes}</p>}
                </div>
              </div>
              <div tabIndex={0} role="region" aria-label={t.label} className="mt-4 max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-secondary/50 p-4 text-[14px] leading-relaxed text-foreground/90">
                {t.sample_text}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Antes remitía a «Aumento de CMC», una página que no existe. */}
      <NotaDelModulo>Es una guía de qué documentos reunir. Antes de presentar, confirma los requisitos y la tasa en el TUPA vigente del OECE.</NotaDelModulo>
    </Pagina>
  );
}
