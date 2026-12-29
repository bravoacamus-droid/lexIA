'use client';

/**
 * «Evaluación de requerimientos»: la portada del módulo (prototipo de César,
 * alexia-evaluacion-requerimientos, 27/11/2026). «Evaluar requerimiento» abre
 * la nueva evaluación en una ventana, sin salir de la lista. Era una tabla
 * unida; desde el 28/12/2026 usa la cabecera y la lista comunes.
 */
import { useState } from 'react';
import { Download, FileText, ListChecks, ScanSearch, Upload } from 'lucide-react';
import { avisoDeOriginales } from '@/lib/archivos/plazo-originales';
import { Button } from '@/components/ui/button';
import { ROBOT_DE } from '@/components/marca/robots';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ListaDeTrabajo, estadoDeEvaluacion, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { CabeceraDeModulo, NotaDelModulo, PasosDelModulo } from '@/components/app/seccion/modulo';
import { TdrAuditWizard } from './tdr-audit-wizard';
import { EliminarEvaluacion } from './eliminar-evaluacion';
import { AccionesDePapelera } from './acciones-de-papelera';

export interface FilaDeRequerimiento {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  regimen: 'menor_8uit' | 'seleccion' | null;
  objeto_contratacion: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  /** Observaciones de A-LexIA, si terminó. */
  observaciones: number | null;
  /** Cuándo se movió a la papelera. */
  eliminada_en?: string | null;
}

const OBJETO = { bienes: 'Bienes', servicios: 'Servicios', consultoria_obras: 'Consultoría de obras', obras: 'Ejecución de obras' } as const;

type Ficha = FichaDeTrabajo & { fila: FilaDeRequerimiento };

const aFicha = (f: FilaDeRequerimiento): Ficha => {
  const n = f.observaciones ?? 0;
  return {
    fila: f,
    id: f.id,
    titulo: f.title,
    href: `/revisor-tdr/${f.id}`,
    icono: FileText,
    sobre: f.objeto_contratacion ? OBJETO[f.objeto_contratacion] : 'Requerimiento',
    detalles: [f.regimen === 'menor_8uit' ? 'Contrato menor' : f.regimen === 'seleccion' && 'Procedimiento de selección'],
    estado: estadoDeEvaluacion(f.status, n > 0 ? { texto: `${n} ${n === 1 ? 'observación' : 'observaciones'}`, tono: 'violeta' } : { texto: 'Sin observaciones', tono: 'verde', icono: 'listo' }),
    cuando: `${f.completed_at ? 'Evaluada' : 'Creada'} el ${fechaDeFicha(f.completed_at ?? f.created_at)}`,
    aviso: avisoDeOriginales(f.created_at),
    abrir: f.status === 'done' ? 'Revisar' : f.status === 'failed' ? 'Ver detalle' : 'Ver avance',
    eliminadaEn: f.eliminada_en,
  };
};

const FILTROS = [{ id: 'con-hallazgos', etiqueta: 'Con observaciones', pasa: (f: Ficha) => (f.fila.observaciones ?? 0) > 0 }];
const ORDENES = [
  { id: 'recientes', etiqueta: 'Más recientes', comparar: (a: Ficha, b: Ficha) => b.fila.created_at.localeCompare(a.fila.created_at) },
  { id: 'observaciones', etiqueta: 'Más observaciones', comparar: (a: Ficha, b: Ficha) => (b.fila.observaciones ?? -1) - (a.fila.observaciones ?? -1) },
  { id: 'nombre', etiqueta: 'Por nombre', comparar: (a: Ficha, b: Ficha) => a.titulo.localeCompare(b.titulo, 'es') },
];

export function ListaDeRequerimientos({ filas, papelera = [] }: { filas: FilaDeRequerimiento[]; papelera?: FilaDeRequerimiento[] }) {
  const [nueva, setNueva] = useState(false);
  const evaluar = (
    <Button variant="evaluar" size="lg" onClick={() => setNueva(true)}>
      <Upload className="h-4 w-4" /> Evaluar requerimiento
    </Button>
  );
  return (
    <>
      <CabeceraDeModulo
        icono={FileText}
        familia="evaluar"
        etiqueta="Revisión preventiva"
        titulo="Evaluación de requerimientos"
        bajada="Detecta riesgos, entiende el sustento y mejora tu documento antes de llevarlo al mercado."
        robot={ROBOT_DE.evaluarRequerimiento}
      >
        {evaluar}
      </CabeceraDeModulo>

      <PasosDelModulo
        pasos={[
          { icono: ScanSearch, titulo: 'Sube el documento', texto: 'PDF o Word de bienes, servicios, consultoría u obras; también contratos menores.' },
          { icono: ListChecks, titulo: 'Revisa las observaciones', texto: 'Cada una con su página, su norma y la redacción que se propone.' },
          { icono: Download, titulo: 'Exporta tu selección', texto: 'Descarga en Word solo las que decidas remitir al área usuaria.' },
        ]}
      />

      <ListaDeTrabajo
        id="mis-evaluaciones"
        titulo="Mis evaluaciones"
        bajada="Clasifica, precisa y exporta las observaciones que necesitas."
        que={['evaluación', 'evaluaciones']}
        femenino
        familia="evaluar"
        fichas={filas.map(aFicha)}
        papelera={papelera.map(aFicha)}
        filtros={FILTROS}
        ordenes={ORDENES}
        buscarPor="Buscar por nombre u objeto"
        vacio={{ titulo: 'Aún no has evaluado ningún requerimiento', texto: 'Súbelo antes de llevarlo al mercado: sabrás qué corregir y dónde está el riesgo.', accion: evaluar }}
        accionesDe={({ fila: f }) => <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />}
        accionesDePapelera={({ fila: f }) => <AccionesDePapelera id={f.id} titulo={f.title} />}
      />

      <NotaDelModulo>La decisión final sigue siendo tuya: revisa la vigencia de las fuentes y su aplicación al caso antes de incorporar cambios.</NotaDelModulo>

      <Dialog open={nueva} onOpenChange={setNueva}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nueva evaluación</DialogTitle>
            <DialogDescription>Una misma clasificación para bienes, servicios, consultoría y ejecución de obras.</DialogDescription>
          </DialogHeader>
          <TdrAuditWizard enDialogo />
        </DialogContent>
      </Dialog>
    </>
  );
}
