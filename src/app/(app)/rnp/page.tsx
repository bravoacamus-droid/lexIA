import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { CabeceraDeModulo, NotaDelModulo } from '@/components/app/seccion/modulo';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { ROBOT_DE } from '@/components/marca/robots';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, IdCard, ListChecks, TrendingUp } from 'lucide-react';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trámites RNP' };

/**
 * Los que aún no existen no llevan enlace: hasta el 17/08/2026 la tarjeta
 * llevaba a un 404 y prometía un asistente que no estaba construido.
 */
const EN_CAMINO = [
  {
    icono: TrendingUp,
    titulo: 'Aumento de capacidad máxima',
    texto: 'La solicitud ante el RNP con el sustento de obras ejecutadas y la mejora patrimonial.',
  },
  {
    icono: FileSpreadsheet,
    titulo: 'Actualización financiera (Anexo N° 06)',
    texto: 'Balance general, estado de resultados, ratios y declaración jurada de veracidad.',
  },
];

export default async function RnpHubPage() {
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
        moduleName="Trámites RNP"
        reason="El Registro Nacional de Proveedores es una herramienta para los proveedores del Estado."
      />
    );
  }

  return (
    <Pagina>
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Trámites RNP' }]} />

      <CabeceraDeModulo
        icono={IdCard}
        familia="consultar"
        etiqueta="Registro Nacional de Proveedores"
        titulo="Trámites RNP"
        bajada="Qué te pide el OECE en cada trámite de ejecutor y consultor de obras, para reunirlo antes de presentarlo."
        robot={ROBOT_DE.tramitesRnp}
      >
        <Button asChild size="lg">
          <Link href="/rnp/requisitos">
            <ListChecks className="h-4 w-4" /> Ver los requisitos
          </Link>
        </Button>
      </CabeceraDeModulo>

      <section aria-labelledby="en-camino" className="space-y-3">
        <h2 id="en-camino" className="text-lg font-bold tracking-tight">Próximamente</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {EN_CAMINO.map((t) => (
            <li key={t.titulo} className="flex items-start gap-3.5 rounded-2xl border border-dashed border-border bg-card/60 p-5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                <t.icono className="h-5 w-5" strokeWidth={1.9} aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold leading-snug">{t.titulo}</h3>
                <p className="mt-1 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">{t.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <NotaDelModulo>Los trámites se presentan en la sede digital del OECE, con el pago de la tasa que fije su TUPA vigente.</NotaDelModulo>
    </Pagina>
  );
}
