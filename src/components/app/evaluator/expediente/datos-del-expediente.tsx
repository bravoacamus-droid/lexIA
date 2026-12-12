'use client';

/**
 * Los datos del procedimiento y de quien evalúa (paso «Confirma los datos»
 * del prototipo de César, 12/12/2026). Todo es opcional: lo que falte sale
 * en rojo en el acta. Lo usan la creación de la evaluación y el expediente.
 */
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OBJETO, ORGANO, type DatosDelExpediente, type OrganoEvaluador } from '@/lib/evaluacion/expediente';
import { RUTAS } from '@/lib/evaluacion/rutas-de-evaluacion';
import { Opciones } from './piezas';

export function Campo({ etiqueta, ayuda, htmlFor, children, className }: { etiqueta: string; ayuda?: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} className="text-[13.5px] font-medium">
        {etiqueta}
      </Label>
      <div className="mt-1.5">{children}</div>
      {ayuda && <p className="mt-1.5 text-pretty text-xs leading-relaxed text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

/** «1234567.5» escrito con comas, espacios o «S/». */
export function montoEscrito(t: string): number | undefined {
  const n = Number(t.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
}

export function CampoDeMonto({ id, valor, alCambiar, placeholder = '0.00' }: { id: string; valor: string; alCambiar: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        S/
      </span>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={valor}
        placeholder={placeholder}
        onChange={(e) => alCambiar(e.target.value.replace(/[^\d.,]/g, ''))}
        onBlur={() => {
          const n = montoEscrito(valor);
          if (n) alCambiar(n.toLocaleString('es-PE', { minimumFractionDigits: 2 }));
        }}
        className="h-11 pl-9 tabular-nums"
      />
    </div>
  );
}

/** El formulario guarda la cuantía como texto mientras se escribe. */
export interface Borrador extends Omit<DatosDelExpediente, 'cuantia'> {
  cuantia: string;
}
export const borradorDe = (d?: DatosDelExpediente | null): Borrador => ({ ...d, cuantia: d?.cuantia ? d.cuantia.toLocaleString('es-PE', { minimumFractionDigits: 2 }) : '' });

const sinVacios = <T extends object>(o?: T): T | undefined => {
  const e = Object.entries(o ?? {}).filter(([, v]) => v !== undefined && v !== '');
  return e.length ? (Object.fromEntries(e) as T) : undefined;
};
export function datosDe(b: Borrador): DatosDelExpediente {
  const integrantes = (b.integrantes ?? []).filter((i) => i.nombre?.trim());
  return (
    sinVacios({
      ...b,
      cuantia: montoEscrito(b.cuantia),
      designacion: sinVacios(b.designacion),
      sesion: sinVacios(b.sesion),
      integrantes: integrantes.length ? integrantes : undefined,
    }) ?? {}
  );
}

export function FormularioDelProcedimiento({ valor, alCambiar, conRuta = true }: { valor: Borrador; alCambiar: (b: Borrador) => void; conRuta?: boolean }) {
  const poner = (x: Partial<Borrador>) => alCambiar({ ...valor, ...x });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {conRuta && (
        <Campo etiqueta="Ruta del procedimiento" className="sm:col-span-2" ayuda="Si no estás seguro, deja la que indican las Bases: A-LexIA la reconoce al leerlas.">
          <Select value={valor.ruta ?? 'bases'} onValueChange={(v) => poner({ ruta: v === 'bases' ? undefined : v })}>
            <SelectTrigger aria-label="Ruta del procedimiento" className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bases">La que indican las Bases</SelectItem>
              {RUTAS.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
      )}
      <Campo etiqueta="Nomenclatura del procedimiento" htmlFor="exp-nomenclatura">
        <Input id="exp-nomenclatura" autoComplete="off" className="h-11" value={valor.nomenclatura ?? ''} onChange={(e) => poner({ nomenclatura: e.target.value })} placeholder="CP-SER-SM-6-2026-…" maxLength={200} />
      </Campo>
      <Campo etiqueta="Cuantía de la contratación" htmlFor="exp-cuantia" ayuda="Sin ella no se comprueba el rango de las ofertas ni si alguna la supera. Las Bases no siempre la publican.">
        <CampoDeMonto id="exp-cuantia" valor={valor.cuantia} alCambiar={(cuantia) => poner({ cuantia })} />
      </Campo>
      <Campo etiqueta="Objeto de la contratación" className="sm:col-span-2">
        <Opciones etiqueta="Objeto de la contratación" valor={valor.objeto} opciones={Object.entries(OBJETO) as Array<[keyof typeof OBJETO, string]>} alElegir={(o) => poner({ objeto: valor.objeto === o ? undefined : o })} />
      </Campo>
      {(valor.objeto === 'bienes' || valor.muestras) && (
        <Campo etiqueta="¿Las Bases exigen muestras físicas?" className="sm:col-span-2" ayuda="A-LexIA no puede verlas: el resultado lo registras tú en el expediente y cuenta en la admisión.">
          <Opciones etiqueta="Muestras físicas" valor={valor.muestras === undefined ? null : valor.muestras ? 'si' : 'no'} opciones={[['si', 'Sí'], ['no', 'No']]} alElegir={(v) => poner({ muestras: v === 'si' })} />
        </Campo>
      )}
    </div>
  );
}

export function FormularioDelOrgano({ valor, alCambiar }: { valor: Borrador; alCambiar: (b: Borrador) => void }) {
  const poner = (x: Partial<Borrador>) => alCambiar({ ...valor, ...x });
  const organo = valor.organo ? ORGANO[valor.organo] : undefined;
  const filas = Math.max(organo?.miembros ?? 0, valor.integrantes?.length ?? 0);
  const integrantes = Array.from({ length: filas }, (_, i) => valor.integrantes?.[i] ?? { cargo: organo?.cargos[i] ?? 'Integrante' });
  const ponerIntegrante = (i: number, x: Partial<(typeof integrantes)[number]>) => poner({ integrantes: integrantes.map((m, k) => (k === i ? { ...m, ...x } : m)) });
  function elegir(o: OrganoEvaluador) {
    const { cargos, miembros } = ORGANO[o];
    // Se conservan los nombres ya escritos; los cargos son los del órgano nuevo.
    poner({ organo: o, integrantes: Array.from({ length: miembros }, (_, i) => ({ ...valor.integrantes?.[i], cargo: cargos[i] ?? 'Integrante' })) });
  }
  return (
    <div className="space-y-5">
      <Campo etiqueta="¿Quién evalúa las ofertas?">
        <Opciones etiqueta="Quién evalúa" valor={valor.organo} opciones={(Object.keys(ORGANO) as OrganoEvaluador[]).map((o) => [o, ORGANO[o].nombre])} alElegir={elegir} />
      </Campo>
      {organo && (
        <>
          {valor.organo === 'jurado' && <p className="text-pretty text-[13px] leading-relaxed text-muted-foreground">Con jurado, los requisitos de calificación los revisa la DEC, que puede pedir la opinión de sus miembros (art. 72.2 del Reglamento).</p>}
          <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
            <Campo etiqueta="Documento de designación" htmlFor="exp-designacion">
              <Input id="exp-designacion" autoComplete="off" className="h-11" value={valor.designacion?.documento ?? ''} onChange={(e) => poner({ designacion: { ...valor.designacion, documento: e.target.value } })} placeholder="Resolución Gerencial N.° 045-2026" maxLength={200} />
            </Campo>
            <Campo etiqueta="Fecha" htmlFor="exp-designacion-fecha">
              <Input id="exp-designacion-fecha" type="date" className="h-11" value={valor.designacion?.fecha ?? ''} onChange={(e) => poner({ designacion: { ...valor.designacion, fecha: e.target.value } })} />
            </Campo>
          </div>
          <fieldset className="space-y-3">
            <legend className="text-[13.5px] font-medium">{filas === 1 ? 'Responsable' : 'Integrantes'}</legend>
            {integrantes.map((m, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-border bg-secondary/30 p-3 sm:grid-cols-[1.3fr_0.8fr_1fr]">
                <Input aria-label={`Nombres y apellidos ${i + 1}`} autoComplete="off" value={m.nombre ?? ''} onChange={(e) => ponerIntegrante(i, { nombre: e.target.value })} placeholder="Nombres y apellidos" maxLength={200} />
                <Input aria-label={`Cargo ${i + 1}`} autoComplete="off" value={m.cargo ?? ''} onChange={(e) => ponerIntegrante(i, { cargo: e.target.value })} placeholder="Cargo" maxLength={120} />
                <Input aria-label={`Condición ${i + 1}`} autoComplete="off" value={m.condicion ?? ''} onChange={(e) => ponerIntegrante(i, { condicion: e.target.value })} placeholder="Comprador público, experto…" maxLength={160} />
              </div>
            ))}
            {valor.organo === 'jurado' && filas < 5 && (
              <button type="button" className="text-[13px] font-medium text-evaluar-600 hover:underline dark:text-evaluar-400" onClick={() => poner({ integrantes: [...integrantes, { cargo: 'Integrante' }] })}>
                Agregar un miembro
              </button>
            )}
          </fieldset>
        </>
      )}
    </div>
  );
}

export function FormularioDeLaSesion({ valor, alCambiar }: { valor: Borrador; alCambiar: (b: Borrador) => void }) {
  const s = valor.sesion ?? {};
  const poner = (x: Partial<NonNullable<Borrador['sesion']>>) => alCambiar({ ...valor, sesion: { ...s, ...x } });
  return (
    <div className="grid content-start gap-5 sm:grid-cols-2">
      <Campo etiqueta="Número del acta" htmlFor="exp-acta">
        <Input id="exp-acta" autoComplete="off" className="h-11" value={s.numeroActa ?? ''} onChange={(e) => poner({ numeroActa: e.target.value })} placeholder="001-2026-CS" maxLength={80} />
      </Campo>
      <Campo etiqueta="Ciudad" htmlFor="exp-ciudad">
        <Input id="exp-ciudad" autoComplete="off" className="h-11" value={s.ciudad ?? ''} onChange={(e) => poner({ ciudad: e.target.value })} maxLength={80} />
      </Campo>
      <Campo etiqueta="Fecha de la sesión" htmlFor="exp-sesion-fecha">
        <Input id="exp-sesion-fecha" type="date" className="h-11" value={s.fecha ?? ''} onChange={(e) => poner({ fecha: e.target.value })} />
      </Campo>
      <Campo etiqueta="Hora" htmlFor="exp-sesion-hora">
        <Input id="exp-sesion-hora" type="time" className="h-11" value={s.hora ?? ''} onChange={(e) => poner({ hora: e.target.value })} />
      </Campo>
      <Campo etiqueta="Modalidad" className="sm:col-span-2">
        <Opciones etiqueta="Modalidad de la sesión" valor={s.modalidad} opciones={[['presencial', 'Presencial'], ['virtual', 'Virtual'], ['mixta', 'Mixta']]} alElegir={(modalidad) => poner({ modalidad })} />
      </Campo>
    </div>
  );
}
