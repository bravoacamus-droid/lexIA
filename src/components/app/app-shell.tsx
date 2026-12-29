'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AppSidebar } from '@/components/app/app-sidebar';
import { AppTopbar } from '@/components/app/app-topbar';
import { BarraInferiorMovil } from '@/components/app/barra-inferior-movil';
import { CommandPalette } from '@/components/app/command-palette';
import { NavProgress } from '@/components/app/nav-progress';
import { familiaDeLaRuta } from '@/lib/navegacion/familia-de-la-ruta';
import { useUiStore } from '@/lib/stores/ui';
import type { ResumenDePlan } from '@/lib/billing/resumen-de-tarjeta';
import type { Permiso } from '@/lib/auth/permisos';

export interface AppUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  profile_role: 'entity' | 'provider' | 'consultant' | null;
  organization_name: string | null;
  /** Tiene algún permiso del panel: se le muestra la entrada a /admin. */
  is_admin: boolean;
  /** Sus permisos administrativos (`src/lib/auth/permisos.ts`). */
  permisos: Permiso[];
}

/**
 * Lo que la barra lateral necesita saber del plan. Se calcula en el
 * layout (servidor) y baja como propiedad: la barra es un componente de
 * cliente y no puede consultar la base. La forma vive en
 * `resumen-de-tarjeta.ts` porque la tarjeta también la recalcula sola
 * cuando el saldo cambia.
 */
export type { ResumenDePlan } from '@/lib/billing/resumen-de-tarjeta';

interface Props {
  user: AppUser;
  plan: ResumenDePlan | null;
  children: React.ReactNode;
}

export function AppShell({ user, plan, children }: Props) {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const familia = familiaDeLaRuta(usePathname());

  // Las ventanas y los menús se pintan fuera de <main>: toman el color de aquí.
  useEffect(() => {
    document.documentElement.dataset.familia = familia;
    return () => {
      delete document.documentElement.dataset.familia;
    };
  }, [familia]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // En escritorio el margen depende de si la barra está plegada (solo
  // después de montar, para no chocar con el valor guardado en
  // localStorage). En móvil no hay margen: la barra es un cajón.
  const margenDeEscritorio = mounted && sidebarCollapsed ? '64px' : '264px';

  return (
    <div className="flex min-h-screen bg-lienzo">
      <NavProgress />
      <div data-familia="neutra" className="contents">
        <AppSidebar
          user={user}
          plan={plan}
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />
      </div>
      <div
        className="flex min-w-0 flex-1 flex-col transition-[margin] duration-200 md:[margin-left:var(--margen-escritorio)]"
        style={{ ['--margen-escritorio' as never]: margenDeEscritorio }}
      >
        <div data-familia="neutra" className="contents">
          <AppTopbar
            user={user}
            onOpenPalette={() => setPaletteOpen(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          />
        </div>
        {/* IMPORTANTE (fallo reportado por César el 08/07/2026):
            antes había `overflow-x-hidden` para contener elementos anchos
            que provocaban desplazamiento horizontal. Pero cualquier
            `overflow` —`overflow-x` incluido— rompe el `position: sticky`
            de TODOS los descendientes, y por eso el índice «Contenido»
            de la biblioteca no se quedaba pegado al desplazar.
            `overflow-x-clip` recorta el desborde SIN crear un contexto de
            desplazamiento, así que los `sticky` de dentro siguen vivos.
            El `pb-16 md:pb-0` deja sitio a la barra inferior del móvil. */}
        <main data-familia={familia} className="min-w-0 flex-1 overflow-x-clip bg-lienzo pb-16 md:pb-0">{children}</main>
      </div>
      <div data-familia="neutra" className="contents">
        <BarraInferiorMovil role={user.profile_role} permisos={user.permisos} />
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
