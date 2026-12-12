import { MapaDeRutas } from '@/components/app/evaluator/mapa-de-rutas';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';

export const metadata = { title: 'Rutas de evaluación' };

export default function RutasDeEvaluacionPage() {
  return (
    <Pagina className="max-w-[1180px]">
      <MigaDePan trozos={[{ label: 'Evaluar', href: '/evaluar' }, { label: 'Ofertas', href: '/evaluador' }, { label: 'Rutas de evaluación' }]} />
      <header>
        <h1 className="text-balance text-3xl font-bold tracking-tight">Rutas de evaluación</h1>
        <p className="mt-2 max-w-[65ch] text-pretty text-[15px] leading-relaxed text-muted-foreground">Elige la familia del procedimiento y consulta en qué orden se evalúa, quién decide y con qué artículos.</p>
      </header>
      <MapaDeRutas />
    </Pagina>
  );
}
