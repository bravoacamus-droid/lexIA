'use client';

/**
 * Las dos ventanas del final, como el prototipo de César (21/12/2026): el
 * diagnóstico del pliego, con lo que le falta a cada registro, y la
 * preparación para el SEACE en cuatro pasos. El SEACE no tiene carga masiva
 * ni API: la persona entra con su usuario y registra (`consultas/seace.ts`).
 */
import { ClipboardCheck, ExternalLink, Pencil, Search, Sheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { comoTarea, diagnosticar, estadoDelRegistro, TEXTO_ESTADO, type EntradaDelPliego } from '@/lib/consultas/diagnostico';
import { PORTAL_DEL_SEACE } from '@/lib/consultas/seace';
import { temaDe } from '@/lib/consultas/tipos';
import { Etiqueta, Nota, Ventana } from './piezas';

export function DiagnosticoDelPliego({ abierta, alCerrar, entradas, esAbsolucion, alRevisar }: { abierta: boolean; alCerrar: () => void; entradas: EntradaDelPliego[]; esAbsolucion: boolean; alRevisar: (id: string) => void }) {
  const pendientes = entradas.map((e) => ({ e, estado: estadoDelRegistro(e, esAbsolucion), d: diagnosticar(e, esAbsolucion) })).filter((x) => x.estado !== 'revisado');
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} titulo="Diagnóstico del pliego" acciones={<Button variant="outline" onClick={alCerrar}>Cerrar</Button>}>
      {entradas.length === 0 ? (
        <Nota tono="ambar">El pliego todavía no tiene registros.</Nota>
      ) : pendientes.length === 0 ? (
        <Nota tono="verde">
          <strong>Todos los registros fueron revisados.</strong> El pliego está listo para prepararlo para el SEACE.
        </Nota>
      ) : (
        <Nota tono="ambar">
          <strong>{pendientes.length === 1 ? 'Un registro requiere revisión.' : `${pendientes.length} registros requieren revisión.`}</strong> Es un control de lo que debe tener cada uno; la conformidad jurídica la da quien firma.
        </Nota>
      )}
      {pendientes.map(({ e, estado, d }) => (
        <div key={e.id} className="rounded-xl border border-border p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 break-words text-[14.5px] font-bold">
              N.° {e.numero} · {temaDe(e) || 'Sin tema'}
            </h3>
            <Etiqueta tono={estado === 'pendiente' ? 'ambar' : 'azul'}>{TEXTO_ESTADO[estado]}</Etiqueta>
          </div>
          <ListaDeFaltas faltan={d.faltan} conviene={d.conviene} completo="Está completo: falta tu revisión." />
          <Button variant="subtle" className="mt-3" onClick={() => alRevisar(e.id)}>
            <Pencil className="h-4 w-4" /> Revisar registro
          </Button>
        </div>
      ))}
    </Ventana>
  );
}

export function ListaDeFaltas({ faltan, conviene, completo }: { faltan: string[]; conviene: string[]; completo: string }) {
  return (
    <div className="mt-2 space-y-2 text-[13.5px] leading-relaxed">
      {faltan.length === 0 && <p className="text-emerald-700 dark:text-emerald-300">{completo}</p>}
      {faltan.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5">
          {faltan.map((f) => (
            <li key={f}>{comoTarea(f)}</li>
          ))}
        </ul>
      )}
      {conviene.length > 0 && (
        <p className="text-[13px] text-muted-foreground">
          Conviene {conviene.join('; ')}.
        </p>
      )}
    </div>
  );
}

const PASOS = ['Validar registros', 'Descargar el Excel', 'Abrir el SEACE', 'Registrar y publicar allí'];

export function PrepararSeace({ abierta, alCerrar, entradas, esAbsolucion, nomenclatura, excel, alDiagnostico, alMarcar }: { abierta: boolean; alCerrar: () => void; entradas: EntradaDelPliego[]; esAbsolucion: boolean; nomenclatura: string; excel: string; alDiagnostico: () => void; alMarcar: () => void }) {
  const sinRevisar = entradas.filter((e) => estadoDelRegistro(e, esAbsolucion) !== 'revisado').length;
  const registradas = entradas.filter((e) => e.registradaEnSeace).length;
  const n = entradas.length;
  const portal = (
    <a href={PORTAL_DEL_SEACE} target="_blank" rel="noopener noreferrer">
      <ExternalLink className="h-4 w-4" /> Abrir el SEACE
    </a>
  );
  return (
    <Ventana
      abierta={abierta}
      alCerrar={alCerrar}
      titulo="Preparar para el SEACE"
      acciones={
        <>
          <Button variant="outline" onClick={alCerrar}>
            Cerrar
          </Button>
          {sinRevisar > 0 ? (
            <Button onClick={alDiagnostico}>
              <Search className="h-4 w-4" /> Ir al diagnóstico
            </Button>
          ) : (
            <Button asChild>{portal}</Button>
          )}
        </>
      }
    >
      <Nota>
        <strong>{nomenclatura || 'Sin nomenclatura'}</strong> · {n} {n === 1 ? 'registro' : 'registros'} · {esAbsolucion ? 'Absolución' : 'Formulación'}
        <br />
        Entras al SEACE con tu propio usuario. A-LexIA no te pide la contraseña.
      </Nota>
      <ol className="flex flex-wrap gap-2">
        {PASOS.map((p, i) => (
          <li key={p} className="rounded-lg bg-secondary px-3 py-2 text-[13px] font-semibold">
            {i + 1} · {p}
          </li>
        ))}
      </ol>
      {sinRevisar > 0 && (
        <Nota tono="ambar">
          <strong>{sinRevisar === 1 ? 'Un registro sin revisar.' : `${sinRevisar} registros sin revisar.`}</strong> Puedes descargar el Excel para trabajar; revísalos antes de registrarlos.
        </Nota>
      )}
      <div className="rounded-xl border border-border p-4">
        <h3 className="text-[14.5px] font-bold">Excel con los campos del SEACE</h3>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
          Trae cada campo del formulario en su orden y en texto plano. El SEACE no admite carga masiva: se copia registro por registro. En «Revisar» tienes cada campo con su botón «Copiar» y su límite de caracteres.
        </p>
        <Button asChild variant="subtle" className="mt-3">
          <a href={excel}>
            <Sheet className="h-4 w-4" /> Descargar Excel
          </a>
        </Button>
      </div>
      <div className="rounded-xl border border-border p-4">
        <h3 className="text-[14.5px] font-bold">Registro en el portal oficial</h3>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
          Elige el procedimiento y la actividad que corresponde. {registradas > 0 ? `Llevas ${registradas} de ${n} registradas.` : 'Marca aquí las que vayas registrando para saber cuáles faltan.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild variant="outline">
            {portal}
          </Button>
          <Button variant="outline" onClick={alMarcar} disabled={!n || registradas === n}>
            <ClipboardCheck className="h-4 w-4" /> Marcar {n === 1 ? 'el registro' : `los ${n}`} como {n === 1 ? 'registrado' : 'registrados'}
          </Button>
        </div>
      </div>
    </Ventana>
  );
}
