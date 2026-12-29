'use client';

/**
 * «Evaluación de bases»: la portada del módulo, con la forma del prototipo de
 * César (alexia-evaluacion-bases, 27/11/2026): los tres pasos de la revisión,
 * «Mis evaluaciones» y «Evaluar bases» en una ventana. Es la que César puso de
 * modelo para las demás el 28/12/2026, así que la cabecera, los pasos y la
 * lista son ahora piezas comunes (`seccion/`).
 */
import { useState } from 'react';
import { FileSearch, FileText, ListChecks, Plus, ScrollText, Target } from 'lucide-react';
import { avisoDeOriginales } from '@/lib/archivos/plazo-originales';
import { Button } from '@/components/ui/button';
import { ROBOT_DE } from '@/components/marca/robots';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ListaDeTrabajo, estadoDeEvaluacion, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { CabeceraDeModulo, PasosDelModulo } from '@/components/app/seccion/modulo';
import { BasesWizard } from './bases-wizard';
import { EliminarEvaluacion } from './eliminar-evaluacion';
import { AccionesDePapelera } from './acciones-de-papelera';

export interface FilaDeBases {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  estandar: string | null;
  hallazgos: number | null;
  criticos: number;
  /** Cuándo se movió a la papelera. */
  eliminada_en?: string | null;
}

type Ficha = FichaDeTrabajo & { fila: FilaDeBases };

const aFicha = (f: FilaDeBases): Ficha => {
  const n = f.hallazgos ?? 0;
  return {
    fila: f,
    id: f.id,
    titulo: f.title,
    href: `/evaluar/bases/${f.id}`,
    icono: ScrollText,
    sobre: f.estandar ?? (f.status === 'done' ? 'Bases estándar por confirmar' : undefined),
    detalles: [f.status === 'done' && f.criticos > 0 && `${f.criticos} ${f.criticos === 1 ? 'hallazgo crítico' : 'hallazgos críticos'}`],
    estado: estadoDeEvaluacion(f.status, n > 0 ? { texto: `${n} ${n === 1 ? 'hallazgo' : 'hallazgos'}`, tono: 'violeta' } : { texto: 'Sin hallazgos', tono: 'verde', icono: 'listo' }),
    cuando: `${f.completed_at ? 'Evaluada' : 'Creada'} el ${fechaDeFicha(f.completed_at ?? f.created_at)}`,
    aviso: avisoDeOriginales(f.created_at),
    abrir: f.status === 'done' ? 'Abrir' : f.status === 'failed' ? 'Ver detalle' : 'Ver avance',
    eliminadaEn: f.eliminada_en,
  };
};

export function ListaDeBases({ filas, papelera = [], esProveedor, paraFormular = false }: { filas: FilaDeBases[]; papelera?: FilaDeBases[]; esProveedor: boolean; /** Se llegó desde «Nueva formulación». */ paraFormular?: boolean }) {
  const [nueva, setNueva] = useState(false);
  const evaluar = (
    <Button variant="evaluar" size="lg" onClick={() => setNueva(true)}>
      <Plus className="h-4 w-4" /> Evaluar bases
    </Button>
  );

  return (
    <>
      <CabeceraDeModulo
        icono={ScrollText}
        familia="evaluar"
        etiqueta="Revisión documental"
        titulo="Evaluación de bases"
        bajada={`Compara las bases del procedimiento, revisa las diferencias y decide qué ${esProveedor ? 'consultar u observar' : 'corregir antes de publicar'}.`}
        robot={ROBOT_DE.evaluarBases}
      >
        {evaluar}
      </CabeceraDeModulo>

      {/* La formulación empieza en la evaluación de las bases (César, doc 29, 21/12/2026). */}
      {paraFormular && (
        <p className="rounded-2xl border border-evaluar-100 bg-evaluar-50 px-5 py-4 text-[14px] leading-relaxed text-evaluar-900 dark:border-evaluar-900 dark:bg-evaluar-900/30 dark:text-evaluar-100">
          <strong>Vas a formular consultas y observaciones.</strong> Evalúa las bases, o abre una evaluación que ya tengas, elige los hallazgos en «Formular consultas u observaciones» y llévalos a tu pliego. Los datos y las bases se reutilizan.
        </p>
      )}

      <PasosDelModulo
        pasos={[
          { icono: FileSearch, titulo: 'Confirma la referencia', texto: 'Comprueba el tipo de procedimiento y las bases estándar con que se cotejan.' },
          { icono: ListChecks, titulo: 'Compara los textos', texto: 'Revisa cada diferencia en su capítulo, numeral y página.' },
          { icono: Target, titulo: 'Prepara tu siguiente paso', texto: esProveedor ? 'Selecciona los hallazgos para tu pliego de consultas u observaciones.' : 'Descarga la matriz con lo que conviene corregir antes de publicar.' },
        ]}
      />

      <ListaDeTrabajo
        id="mis-evaluaciones"
        titulo="Mis evaluaciones"
        bajada="Abre una para retomar la revisión donde la dejaste."
        que={['evaluación', 'evaluaciones']}
        femenino
        familia="evaluar"
        fichas={filas.map(aFicha)}
        papelera={papelera.map(aFicha)}
        filtros={FILTROS}
        buscarPor="Buscar por nombre o procedimiento"
        vacio={{ titulo: 'Aún no has evaluado ninguna base', texto: 'Sube las bases en PDF o Word: sabrás qué difiere del estándar y qué conviene consultar, observar o corregir.', accion: evaluar }}
        accionesDe={({ fila: f }) => <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />}
        accionesDePapelera={({ fila: f }) => <AccionesDePapelera id={f.id} titulo={f.title} />}
      />

      <Dialog open={nueva} onOpenChange={setNueva}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-evaluar-600 dark:text-evaluar-400" aria-hidden /> Evaluar bases
            </DialogTitle>
            <DialogDescription>Sube las bases del procedimiento en PDF o Word. A-LexIA detecta las bases estándar y las puedes corregir después.</DialogDescription>
          </DialogHeader>
          <BasesWizard enDialogo />
        </DialogContent>
      </Dialog>
    </>
  );
}

const FILTROS = [{ id: 'criticos', etiqueta: 'Con hallazgos críticos', pasa: (f: Ficha) => f.fila.criticos > 0 }];
