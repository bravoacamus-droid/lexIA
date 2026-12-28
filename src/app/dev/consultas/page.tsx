import { notFound } from 'next/navigation';
import { EditorDePliego } from '@/components/app/consultas/editor-de-pliego';
import { ListadoDePliegos } from '@/components/app/consultas/listado-de-pliegos';
import { Pagina } from '@/components/app/seccion/piezas';
import type { ResumenCompleto } from '@/lib/consultas/resumen';
import type { PliegoGuardado } from '@/lib/consultas/repositorio';

/**
 * Vista previa del módulo de consultas y observaciones con un pliego
 * inventado. Solo en desarrollo. `?cara=absolucion` para el lado del
 * comité, `?ver=lista` para la portada, `?ver=vacio` sin registros. Guardar o redactar desde aquí
 * falla: las filas no existen en la base.
 */
export const metadata = { title: 'Vista previa · Consultas y observaciones', robots: { index: false, follow: false } };

const RESUMEN: ResumenCompleto = { id: '', cara: 'formulacion', denominacion: '', nomenclatura: '', entidad: 'Entidad de ejemplo (ficticia)', referencia: 'Bases administrativas · bases-de-ejemplo.pdf', registros: 0, revisados: 0, creado: '2026-12-21T15:00:00Z', actualizado: '2026-12-21T15:00:00Z', eliminadoEn: null };
const FORMULACION: ResumenCompleto = { ...RESUMEN, id: 'a', denominacion: 'Servicio de mantenimiento de una vía de ejemplo', nomenclatura: 'Concurso público N.° 001-2026-EJ/CS-1', registros: 3 };

const referencia = (texto: string) => ({ rotulo: 'Referencia', parrafos: [texto] });

export default function Page({ searchParams }: { searchParams: { cara?: string; ver?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound();
  if (searchParams.ver === 'lista') {
    return (
      <Pagina className="max-w-[1100px]">
        <ListadoDePliegos
          puedeAbsolver
          puedeFormular
          pliegos={[
            { ...RESUMEN, id: 'c', cara: 'absolucion', denominacion: 'Compra de bienes de ejemplo para un programa', nomenclatura: 'LP-ABR-7-2026-EJ-1', registros: 39, revisados: 12 },
            FORMULACION,
          ]}
          papelera={[{ ...RESUMEN, id: 'b', cara: 'absolucion', denominacion: 'Suministro de ejemplo', nomenclatura: '004-2026-EJ', registros: 7, revisados: 7, eliminadoEn: '2026-12-14T10:00:00Z' }]}
        />
      </Pagina>
    );
  }
  const esAbsolucion = searchParams.cara === 'absolucion';
  const pliego: PliegoGuardado = {
    id: 'ejemplo',
    cara: esAbsolucion ? 'absolucion' : 'formulacion',
    status: 'draft',
    basesNombre: esAbsolucion ? 'bases-de-ejemplo.pdf' : null,
    conBases: esAbsolucion,
    actualizado: '2026-12-21T15:00:00Z',
    creado: '2026-12-21T15:00:00Z',
    eliminadoEn: null,
    encabezado: { procedimiento: 'Concurso público de ejemplo', numeroProcedimiento: '001-2026-EJ/CS-1', objeto: 'Servicio de mantenimiento de una vía de ejemplo', participante: 'Empresa de ejemplo S.A.C. (ficticia)', entidad: 'Entidad de ejemplo (ficticia)', referenciaBases: 'Bases administrativas · bases-de-ejemplo.pdf' },
    formulaciones: [
      {
        id: 'f1', numero: 1, tipo: 'observacion', participante: 'Empresa de ejemplo S.A.C. (ficticia)', tema: 'Experiencia del personal clave',
        ubicacion: { seccion: 'Específica', numeral: '3.2', literal: 'B.3', pagina: '45' },
        cuerpo: [
          referencia('Sección Específica, Capítulo III, numeral 3.2, literal B.3 (folio 45).'),
          { rotulo: 'Qué dicen las bases', parrafos: ['Las bases exigen **sesenta (60) meses** de experiencia al residente.'] },
          { rotulo: 'Qué dice la norma', parrafos: ['Se vulneran:'], vinetas: [{ titulo: 'Libertad de concurrencia (art. 5 de la Ley N° 32069)', texto: 'las entidades promueven la participación de proveedores.' }] },
          { rotulo: 'Por qué no se cumple', parrafos: ['El plazo excede lo usual para un servicio de esta magnitud y las bases no dicen por qué se pide.'] },
          { rotulo: 'Qué puede pasar si queda así', parrafos: ['Participarían menos proveedores que pueden prestar el servicio.'] },
          { rotulo: 'Solicitud', parrafos: ['Se solicita al comité reducir el plazo a treinta y seis (36) meses.'] },
        ],
        normaVulnerada: 'Artículo 5 de la Ley N° 32069.',
        avisos: [],
      },
      {
        id: 'f2', numero: 2, tipo: 'consulta', participante: 'Otra empresa de ejemplo (ficticia)', tema: 'Vicios ocultos',
        ubicacion: { seccion: 'Específica', numeral: '19.', literal: 'g), h), i) y j)', pagina: '65' },
        cuerpo: [referencia('Folio 65, numeral 19.'), { rotulo: 'Qué dicen las bases', parrafos: ['Las bases piden una declaración jurada de vicios ocultos.'] }, { rotulo: 'Solicitud', parrafos: ['¿En qué momento se presenta la declaración jurada de vicios ocultos?'] }],
        normaVulnerada: '',
        avisos: [],
        registradaEnSeace: '2026-12-21T16:00:00Z',
      },
      {
        id: 'f3', numero: 3, tipo: 'observacion', participante: 'Empresa de ejemplo S.A.C. (ficticia)', tema: 'Equipamiento',
        ubicacion: { seccion: 'Específica', numeral: '3.1', literal: 'C', pagina: '40' },
        cuerpo: [],
        normaVulnerada: '',
        avisos: [],
      },
    ],
    absoluciones: esAbsolucion
      ? [
          {
            id: 'f1', numero: 1, decision: 'acoge_parcialmente',
            fundamentos: [{ rotulo: 'Razonabilidad y Proporcionalidad', parrafos: ['El plazo de sesenta meses puede reducirse sin afectar la calidad del servicio.'] }],
            conclusion: 'En consecuencia, se reduce la experiencia a cuarenta y ocho (48) meses.',
            precisionEnBases: 'Literal B.3: «Acreditar una experiencia mínima de treinta y seis (36) meses».',
            avisos: [],
          },
          {
            id: 'f2', numero: 2, decision: 'aclara', termino: 'SE PRECISA',
            fundamentos: [{ rotulo: 'Sujeción a las Bases Estándar', parrafos: ['La declaración jurada se presenta para la suscripción del contrato.'] }],
            conclusion: 'En consecuencia, se precisa que se presenta en [precisar: la mesa de partes que corresponda].',
            precisionEnBases: '',
            avisos: [],
            precisiones: [{ pregunta: '¿En qué mesa de partes, física o digital, se recibe la declaración jurada?', respuesta: '' }],
          },
        ]
      : [],
  };
  return (
    <Pagina className="max-w-[1200px]">
      <EditorDePliego pliego={searchParams.ver === 'vacio' ? { ...pliego, formulaciones: [], absoluciones: [] } : pliego} otros={esAbsolucion ? [FORMULACION, { ...FORMULACION, id: 'd', denominacion: 'Otra contratación de ejemplo', nomenclatura: 'CP-ABR-9-2026-EJ-1' }] : []} />
    </Pagina>
  );
}
