'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, BookmarkCheck, Inbox, Folder, BookOpen, Scale, TrendingUp, Bot, Star, Clock, BookMarked } from 'lucide-react';
import { TypeFilter } from '@/components/app/library/type-filter';
import { TagSearchInput } from '@/components/app/library/tag-search-input';
import { LawSelectorCard, type LawFilter } from '@/components/app/law-selector';
import { FoldersPanel } from '@/components/app/library/folders-panel';
import { CabeceraDeModulo } from '@/components/app/seccion/modulo';
import { MigaDePan } from '@/components/app/seccion/piezas';
import { ROBOT_DE } from '@/components/marca/robots';
import {
  agruparEnActos,
  TIPOS_CON_PARTES,
  type ActoInfo,
  type ActoNormativo,
} from '@/lib/normativa/actos';
import { TarjetaDeActo } from '@/components/app/library/tarjeta-de-acto';
import type { PasajeDeTermino } from '@/components/app/library/pasajes-por-termino';
import { DocumentCard } from '@/components/app/library/document-card';
import { SaveToFolderDialog } from '@/components/app/library/save-to-folder';
import type { NormativeDocType } from '@/lib/supabase/types';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn, DOC_TYPE_META } from '@/lib/utils';
import { toast } from 'sonner';

export interface FolderItem {
  id: string;
  name: string;
  color: string;
  icon: string;
  created_at: string;
  count: number;
}

/** Resumen IA — subset que necesitamos para las cards.
 * Soporta ambos formatos: v1 (`de_que_trata`) y v2 (`questions[]`). El
 * renderer usa `getSummarySnippet()` que unifica ambos. */
interface AiSummaryMini {
  de_que_trata?: string;
  temas?: string[];
  questions?: Array<{ key: string; label: string; answer: string }>;
}

/**
 * Filtro por RANGO DE AÑOS con botón Aplicar (pedido de César
 * 01/08/2026). No filtra al vuelo a propósito: el usuario elige desde y
 * hasta, y recién al presionar Aplicar se consulta — así no se disparan
 * búsquedas intermedias mientras ajusta el rango.
 */
function YearRangeFilter({
  anios,
  desde,
  hasta,
  onAplicar,
}: {
  anios: number[];
  desde: number | null;
  hasta: number | null;
  onAplicar: (desde: number | null, hasta: number | null) => void;
}) {
  const [d, setD] = useState<number | null>(desde);
  const [h, setH] = useState<number | null>(hasta);
  useEffect(() => {
    setD(desde);
    setH(hasta);
  }, [desde, hasta]);

  if (anios.length === 0) return null;
  const sinCambios = d === desde && h === hasta;
  const activo = desde !== null || hasta !== null;
  // Rango inválido: desde mayor que hasta.
  const invalido = d !== null && h !== null && d > h;

  const sel =
    'rounded-md border border-border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-400';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mr-1">
        Años
      </span>
      <select
        aria-label="Año desde"
        className={sel}
        value={d ?? ''}
        onChange={(e) => setD(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Desde…</option>
        {anios.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      <span className="text-xs text-muted-foreground">—</span>
      <select
        aria-label="Año hasta"
        className={sel}
        value={h ?? ''}
        onChange={(e) => setH(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Hasta…</option>
        {anios.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={sinCambios || invalido}
        onClick={() => onAplicar(d, h)}
        className={cn(
          'rounded-full px-3 py-1 text-xs font-semibold border transition-colors',
          sinCambios || invalido
            ? 'border-border text-muted-foreground/60 cursor-not-allowed'
            : 'bg-brand-600 text-white border-brand-600 hover:bg-brand-700',
        )}
      >
        Aplicar
      </button>
      {activo && (
        <button
          type="button"
          onClick={() => onAplicar(null, null)}
          className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-foreground/40 transition-colors"
        >
          Todos los años
        </button>
      )}
      {invalido && (
        <span className="text-[11px] text-red-600 dark:text-red-400">
          El año inicial no puede ser mayor que el final
        </span>
      )}
    </div>
  );
}

/** Filtro por entidad emisora, visible solo en Directivas y Lineamientos. */
function EntidadFilter({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const ENTIDADES = ['OECE', 'Perú Compras', 'DGA'];
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mr-1">
        Entidad
      </span>
      <button
        type="button"
        onClick={() => onChange(null)}
        className={cn(
          'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
          value === null
            ? 'bg-foreground text-background border-foreground'
            : 'border-border text-muted-foreground hover:border-foreground/40',
        )}
      >
        Todas
      </button>
      {ENTIDADES.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => onChange(value === e ? null : e)}
          className={cn(
            'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
            value === e
              ? 'bg-brand-600 text-white border-brand-600'
              : 'border-border text-muted-foreground hover:border-brand-400',
          )}
        >
          {e}
        </button>
      ))}
    </div>
  );
}

/**
 * Agrupa documentos por año. Los actos con datos oficiales se ordenan por
 * su fecha, de lo más reciente a lo más antiguo («en la primera fila…
 * el último documento emitido», César, 30/09/2026); el resto conserva el
 * orden en que llegan del servidor, que ya es ese.
 */
function agruparPorAnio(
  docs: BrowseDoc[],
  actosInfo: Record<string, ActoInfo> = {},
): Array<{ anio: string; actos: Array<ActoNormativo<BrowseDoc>> }> {
  const out: Array<{ anio: string; actos: Array<ActoNormativo<BrowseDoc>> }> = [];
  const actos = agruparEnActos(docs, actosInfo);
  if (actos.some((a) => a.info)) {
    actos.sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));
  }
  // Primero se arma el acto y después se reparte por año. Al revés, una
  // norma cuyas piezas tienen fechas distintas —o alguna sin fecha— se
  // parte en dos tarjetas, una bajo cada encabezado, y vuelve a parecer
  // un duplicado.
  for (const acto of actos) {
    const d = acto.principal;
    // Se agrupa por metadata.anio —el año DEL DOCUMENTO, tomado de su
    // numeración— y no por el año de la fecha.
    //
    // Son cosas distintas y en las resoluciones del Tribunal divergen en
    // el 6% de los casos: la "Resolución N° 2931-2026-S3" quedó fechada
    // en 2023 porque la extracción tomó una fecha citada en el texto en
    // vez de la de la firma. Como la lista SÍ se ordena por
    // metadata.anio, agrupar por el año de la fecha producía encabezados
    // alternando "2026 → 2023 → 2026 → 2023..." doce veces en sesenta
    // documentos, y parecía que el orden estaba roto cuando no lo estaba
    // (César, 03/08/2026).
    //
    // Se conserva la lectura del string 'YYYY-MM-DD' como respaldo para
    // los tipos sin metadata.anio, sin pasar por Date() para no depender
    // de la zona horaria (ver formatDate en utils.ts).
    const anio =
      (acto.info && acto.fecha ? acto.fecha.slice(0, 4) : null) ||
      d.metadata?.anio ||
      (acto.fecha ? acto.fecha.slice(0, 4) : 'Sin año');
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo.anio === anio) ultimo.actos.push(acto);
    else out.push({ anio, actos: [acto] });
  }
  return out;
}

/** Dónde estaba el usuario antes de abrir un documento (ver anotarRetorno). */
const CLAVE_RETORNO = 'lexia.biblioteca.retorno';

interface BrowseDoc {
  id: string;
  type: NormativeDocType;
  number: string | null;
  title: string;
  summary: string | null;
  date: string | null;
  source_url: string | null;
  ai_summary?: AiSummaryMini | null;
  /** metadata.entidad — OECE / Perú Compras / DGA / SUNARP.
   *  metadata.anio — año del documento según su numeración; es el que
   *  manda para ordenar y agrupar. */
  /** `package_folder` es la carpeta del acto: la clave con la que se
   *  juntan la directiva, su resolución aprobatoria, sus
   *  modificatorias y sus anexos en una sola tarjeta. */
  metadata?: {
    entidad?: string | null;
    anio?: string | null;
    package_folder?: string | null;
    parte_rol?: string | null;
    parte_etiqueta?: string | null;
    parte_fecha?: string | null;
    parte_url?: string | null;
  } | null;
  /** El acto normativo al que pertenece (tabla normative_acts). */
  acto_clave?: string | null;
}

interface SearchResult {
  document_id: string;
  doc_type: NormativeDocType;
  doc_number: string | null;
  doc_title: string;
  summary: string | null;
  date: string | null;
  source_url: string | null;
  topChunkContent: string;
  score: number;
  chunkCount: number;
  ai_summary?: AiSummaryMini | null;
  /** Cuántas de las queries multi-tag matchearon en este documento. */
  matchedCount?: number;
  /** Índices de queries que matchearon, alineado a `tags` del componente. */
  matchedQueries?: number[];
  /** Búsqueda por chips: dónde aparece cada palabra (ver /api/search). */
  pasajes?: PasajeDeTermino[];
  bajada?: string | null;
}

export interface LibraryStats {
  /** Total de documentos indexados en la biblioteca. */
  totalDocuments: number;
  /** Nuevos en los últimos 7 días. */
  newThisWeek: number;
  /** % de documentos con resumen IA generado (cobertura real). */
  aiCoveragePct: number;
}

interface Props {
  initialFolders: FolderItem[];
  unfiledCount: number;
  initialDocuments: BrowseDoc[];
  initialTotal: number;
  pageSize: number;
  savedDocIds: string[];
  typeCounts: Record<string, number>;
  /** Años presentes en el corpus, descendente — para el filtro de rango. */
  aniosDisponibles?: number[];
  stats: LibraryStats;
  /**
   * Un cliente ve solo sus guardados: la biblioteca completa es del equipo
   * (César, reunión del 27/11/2026). El filtro queda fijo en «guardados».
   */
  soloGuardados?: boolean;
}

/**
 * Preguntas curadas que se muestran como chips debajo del buscador para
 * orientar al usuario nuevo. Al hacer click se copian al buscador y
 * disparan la búsqueda. Están verificadas contra la BD real (todas
 * traen chunks relevantes con similarity ≥ 0.70).
 */
const SUGGESTED_QUERIES: Array<{ label: string; query: string }> = [
  {
    label: '¿Cómo acreditar experiencia del postor?',
    query: 'acreditar experiencia del postor documentos válidos',
  },
  {
    label: '¿Cuándo procede una ampliación de plazo?',
    query: 'causales de ampliación de plazo contractual',
  },
  {
    label: '¿Qué es el direccionamiento a marca?',
    query: 'direccionamiento a marca en las bases',
  },
  {
    label: '¿Plazo del recurso de apelación?',
    query: 'plazo recurso apelación ante Tribunal',
  },
  {
    label: '¿Qué establece el Art. 66.6?',
    query: 'divergencia pliego absolutorio bases integradas prevalencia',
  },
];

export function LibraryView({
  initialFolders,
  unfiledCount: initialUnfiled,
  initialDocuments,
  initialTotal,
  pageSize,
  savedDocIds: initialSavedIds,
  typeCounts,
  aniosDisponibles = [],
  stats,
  soloGuardados = false,
}: Props) {
  const [folders, setFolders] = useState<FolderItem[]>(initialFolders);
  const [unfiledCount, setUnfiledCount] = useState(initialUnfiled);
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(initialSavedIds),
  );

  // Los filtros viven en la URL para que "Volver" desde el visor
  // restaure exactamente la vista (César 01/08/2026: "al hacer clic en
  // volver no retorna a la ubicación anterior... debiendo volver a la
  // carpeta de opiniones dado que estoy en opiniones"). De paso, la vista
  // filtrada se puede compartir y el botón atrás del navegador funciona.
  // Desde el 30/09/2026 también la búsqueda, las palabras clave, la
  // carpeta y la página: «al volver debe seguir mostrando la Directiva
  // 007-2025 y no la primera página».
  const router = useRouter();
  const urlParams = useSearchParams();
  const [query, setQuery] = useState(urlParams.get('q') || '');
  const [debounced, setDebounced] = useState((urlParams.get('q') || '').trim());
  const [tags, setTags] = useState<string[]>(
    urlParams.get('chips') ? urlParams.get('chips')!.split('|').filter(Boolean) : [],
  );
  const [type, setType] = useState<NormativeDocType | null>(
    (urlParams.get('tipo') as NormativeDocType | null) || null,
  );
  /** Entidad emisora — solo aplica a Directivas y Lineamientos, que son
   *  los tipos que emiten OECE, Perú Compras y la DGA (pedido de César
   *  01/08/2026). Se limpia al cambiar de tipo. */
  const [entidad, setEntidad] = useState<string | null>(urlParams.get('entidad'));
  const [anioDesde, setAnioDesde] = useState<number | null>(
    urlParams.get('desde') ? Number(urlParams.get('desde')) : null,
  );
  const [anioHasta, setAnioHasta] = useState<number | null>(
    urlParams.get('hasta') ? Number(urlParams.get('hasta')) : null,
  );
  // Filtro de ley aplicable (null = ambas). Persiste solo durante la
  // navegación; al recargar Biblioteca vuelve a Ambas.
  const [lawFilter, setLawFilter] = useState<LawFilter>(
    urlParams.get('ley') ? ([urlParams.get('ley')] as LawFilter) : null,
  );
  // Filtro rápido: 'favorites' = solo docs guardados por el usuario;
  // 'recent' = últimos 30 días indexados en la base. null = sin filtro.
  // Feedback César 01/07/2026 (ref UI cliente): agregar toggles visibles.
  // `?guardados=1` abre la biblioteca directamente en lo guardado: es
  // la puerta que usa «Mi espacio › Guardados» en la barra lateral, y
  // hacía falta que el filtro se pudiera pedir desde la URL y no solo
  // con un clic dentro de la página.
  const [quickFilter, setQuickFilter] = useState<'favorites' | 'recent' | null>(
    soloGuardados || urlParams.get('guardados') ? 'favorites' : urlParams.get('recientes') ? 'recent' : null,
  );
  useEffect(() => {
    if (soloGuardados && quickFilter !== 'favorites') setQuickFilter('favorites');
  }, [soloGuardados, quickFilter]);
  /** Corte del filtro "Recientes": hoy menos 30 días, en YYYY-MM-DD. */
  const fechaCorteRecientes = () =>
    new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const [selectedFolderId, setSelectedFolderId] = useState<
    string | null | 'unfiled' | 'all-saved'
  >(urlParams.get('carpeta'));
  const [browseDocs, setBrowseDocs] = useState<BrowseDoc[]>(initialDocuments);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [mode, setMode] = useState<'browse' | 'search' | 'folder'>('browse');
  const [loading, setLoading] = useState(false);

  const [browseTotal, setBrowseTotal] = useState<number>(initialTotal);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  /**
   * Página actual del listado (base 0).
   *
   * Sustituye al scroll infinito. Con 313 documentos aquello funcionaba;
   * con 18,691 son más de 600 cargas para llegar al final, no hay forma
   * de saber dónde estás ni de volver a donde estabas, y al abrir un
   * documento y regresar se pierde todo lo cargado.
   */
  const [pagina, setPagina] = useState(urlParams.get('pag') ? Math.max(Number(urlParams.get('pag')) - 1, 0) : 0);

  /** Los datos oficiales de los actos que se están listando. */
  const [actosInfo, setActosInfo] = useState<Record<string, ActoInfo>>({});
  /** Los actos con sus partes desplegadas (se recuerdan al volver). */
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  /** Ya llegó la primera respuesta del servidor (la lista del SSR va en otro orden). */
  const [primeraCarga, setPrimeraCarga] = useState(false);

  // Save modal state
  const [savingDocId, setSavingDocId] = useState<string | null>(null);

  // Debounce input → searched query
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 280);
    return () => clearTimeout(t);
  }, [query]);

  // Fetch on debounced/type/folder change — reset paginación al cambiar filtros
  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setExhausted(false);
      try {
        // quickFilter='favorites' se implementa reutilizando la ruta de
        // documentos guardados (todos los saved del usuario). Se activa
        // aunque el usuario no haya elegido carpeta.
        const effectiveFolderId =
          quickFilter === 'favorites' ? 'all-saved' : selectedFolderId;

        // Si hay carpeta/saved seleccionado y NO hay query, traer documentos guardados.
        // Si hay query, ignorar la selección y buscar normalmente.
        if (effectiveFolderId && !debounced) {
          // 'all-saved' → todos los saved del usuario (sin filtro de folder)
          // 'unfiled'   → saved con folder_id null
          // <uuid>      → saved con ese folder_id
          const folderParam =
            effectiveFolderId === 'all-saved' ? 'all' : effectiveFolderId;
          const res = await fetch(`/api/saved-documents?folder=${folderParam}`);
          const json = await res.json();
          if (cancelled) return;
          const docs = (json.saved || [])
            .map((s: { normative_documents: BrowseDoc | null }) => s.normative_documents)
            .filter((d: BrowseDoc | null): d is BrowseDoc => d !== null);
          setBrowseDocs(docs);
          setMode('folder');
          setExhausted(true);
          return;
        }

        // En modo browse sin query: usar limit más alto para tener pesado inicial
        const hasSearchInput = debounced.length > 0 || tags.length > 0;
        // Los tipos que se muestran agrupados —directivas,
        // lineamientos, código de ética, bases estándar— se juntan en
        // el cliente, así que un acto partido entre dos páginas se
        // vería como dos actos distintos. Son menos de cien
        // documentos en total: caben en una página.
        const porActos = type != null && TIPOS_CON_PARTES.has(type);
        const initialLimit = hasSearchInput ? 12 : porActos ? 300 : pageSize;
        const law = lawFilter && lawFilter.length === 1 ? lawFilter[0] : null;
        const res = await fetch('/api/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: debounced,
            queries: tags,
            type,
            entidad,
            yearFrom: anioDesde,
            yearTo: anioHasta,
            law,
            dateFrom: quickFilter === 'recent' ? fechaCorteRecientes() : null,
            limit: initialLimit,
            // Paginado: cada página REEMPLAZA la lista, no se acumula.
            offset: hasSearchInput || porActos ? 0 : pagina * pageSize,
          }),
        });
        const json = await res.json();
        if (cancelled) return;
        if (json.mode === 'search') {
          setMode('search');
          setResults(json.results || []);
          setExhausted(true); // los modos search no paginan (devuelve los top N)
        } else {
          setMode('browse');
          const docs = (json.documents || []) as BrowseDoc[];
          // "Recientes" ya viene filtrado y ordenado por el servidor
          // (dateFrom). Antes se recortaba aquí la página descargada, y
          // con 4 mil resoluciones eso mostraba la lista vacía: ninguno
          // de los primeros 30 documentos caía en los últimos 30 días
          // aunque en la biblioteca hubiera cientos que sí.
          if (typeof json.total === 'number') {
            setBrowseTotal(json.total);
            setExhausted(json.hasMore === false);
          }
          setBrowseDocs(docs);
          if (json.actos) setActosInfo((prev) => ({ ...prev, ...json.actos }));
        }
      } catch {
        toast.error('Error al buscar. Intenta de nuevo.');
      } finally {
        if (!cancelled) {
          setLoading(false);
          setPrimeraCarga(true);
        }
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [debounced, type, entidad, anioDesde, anioHasta, selectedFolderId, pageSize, lawFilter, tags, quickFilter, pagina]);

  /**
   * Al cambiar cualquier filtro se vuelve a la página 1.
   *
   * Sin esto, quien esté en la página 40 de resoluciones y pulse el chip
   * de Opiniones —que tiene 726— pediría un tramo que no existe y vería
   * la lista vacía sin entender por qué.
   */
  // La primera vez no: la página puede venir de la URL al volver del visor.
  const filtrosMontados = useRef(false);
  useEffect(() => {
    if (!filtrosMontados.current) {
      filtrosMontados.current = true;
      return;
    }
    setPagina(0);
  }, [debounced, type, entidad, anioDesde, anioHasta, lawFilter, tags, quickFilter, selectedFolderId]);

  /**
   * Firma de los filtros vigentes. El scroll infinito la captura antes
   * de pedir la página siguiente y la vuelve a comparar al recibirla: si
   * el usuario cambió de filtro mientras la petición viajaba, la
   * respuesta se descarta en vez de anexarse.
   *
   * Sin esto, cambiar filtros seguidos mezclaba resultados: los
   * documentos de la búsqueda anterior aparecían pegados al final de la
   * lista nueva (reportado por César 01/08/2026 al probar el rango de
   * años). Se guarda en un ref y no en estado para no provocar renders.
   */
  const filtroKey = JSON.stringify({
    type,
    entidad,
    anioDesde,
    anioHasta,
    law: lawFilter,
    debounced,
    tags,
    selectedFolderId,
  });
  const filtroKeyRef = useRef(filtroKey);
  filtroKeyRef.current = filtroKey;

  // El listado general PAGINA; ya no hay scroll infinito.
  //
  // Con 313 documentos acumular funcionaba. Con 18,691 son más de 600
  // cargas para llegar al final, no hay forma de saber dónde estás, y al
  // abrir un documento y volver se pierde todo lo cargado. El efecto que
  // observaba el sentinel se eliminó entero: dejarlo con una guarda
  // muerta habría sido peor que quitarlo.

  async function onSave(documentId: string) {
    setSavingDocId(documentId);
  }

  function onSaveSuccess(documentId: string, folderId: string | null) {
    setSavedIds((prev) => new Set([...prev, documentId]));
    // Refresh folder counts (optimistic)
    if (folderId) {
      setFolders((prev) =>
        prev.map((f) => (f.id === folderId ? { ...f, count: f.count + 1 } : f)),
      );
    } else {
      setUnfiledCount((c) => c + 1);
    }
  }

  async function onUnsave(documentId: string) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.delete(documentId);
      return next;
    });
    const res = await fetch(`/api/saved-documents/${documentId}`, { method: 'DELETE' });
    if (!res.ok) {
      setSavedIds((prev) => new Set([...prev, documentId]));
      toast.error('No se pudo eliminar de la biblioteca');
    } else {
      toast.success('Eliminado de la biblioteca');
      // Reload folder counts approximately — just refresh the page or refetch
      const r = await fetch('/api/folders');
      if (r.ok) {
        const j = await r.json();
        setFolders(j.folders);
        setUnfiledCount(j.unfiledCount || 0);
      }
    }
  }

  /** Ruta actual de la biblioteca con sus filtros — se pasa al visor. */
  const volverHref = (() => {
    const p = new URLSearchParams();
    if (type) p.set('tipo', type);
    if (entidad) p.set('entidad', entidad);
    if (lawFilter && lawFilter.length === 1) p.set('ley', lawFilter[0]);
    if (anioDesde) p.set('desde', String(anioDesde));
    if (anioHasta) p.set('hasta', String(anioHasta));
    if (debounced) p.set('q', debounced);
    if (tags.length > 0) p.set('chips', tags.join('|'));
    if (selectedFolderId) p.set('carpeta', selectedFolderId);
    if (pagina > 0) p.set('pag', String(pagina + 1));
    // El filtro rápido también va en la URL. Sin él, entrar por
    // «Mi espacio › Guardados» duraba un instante: al montar, este
    // efecto reescribía la dirección sin el parámetro, el filtro
    // sobrevivía pero el menú dejaba de saber dónde estabas.
    if (quickFilter === 'favorites') p.set('guardados', '1');
    if (quickFilter === 'recent') p.set('recientes', '1');
    const qs = p.toString();
    return qs ? `/biblioteca?${qs}` : '/biblioteca';
  })();

  // Reflejar los filtros en la barra de direcciones (sin recargar ni
  // ensuciar el historial: replace, no push).
  useEffect(() => {
    const actual = `${window.location.pathname}${window.location.search}`;
    if (actual !== volverHref) router.replace(volverHref, { scroll: false });
  }, [volverHref, router]);

  // Y al revés: si la dirección cambia desde fuera —el menú, la barra
  // superior, el botón atrás—, los filtros se leen de nuevo. Next reutiliza
  // la página y los useState de arriba solo miran la URL al montar: desde
  // «Guardados», pulsar «Biblioteca normativa» dejaba puesto el filtro de
  // favoritos y el efecto de arriba volvía a escribir `?guardados=1`
  // (observación del usuario, 27/09/2026: «cuando inicio la búsqueda
  // inicia en favoritos»). Lo que escribió la propia página no se relee.
  const hrefRef = useRef(volverHref);
  hrefRef.current = volverHref;
  useEffect(() => {
    const deLaUrl = urlParams.toString();
    const nuestro = hrefRef.current.split('?')[1] ?? '';
    if (deLaUrl === nuestro) return;
    setType((urlParams.get('tipo') as NormativeDocType | null) || null);
    setEntidad(urlParams.get('entidad'));
    setAnioDesde(urlParams.get('desde') ? Number(urlParams.get('desde')) : null);
    setAnioHasta(urlParams.get('hasta') ? Number(urlParams.get('hasta')) : null);
    setLawFilter(urlParams.get('ley') ? ([urlParams.get('ley')] as LawFilter) : null);
    setQuickFilter(urlParams.get('guardados') ? 'favorites' : urlParams.get('recientes') ? 'recent' : null);
    setQuery(urlParams.get('q') || '');
    setTags(urlParams.get('chips') ? urlParams.get('chips')!.split('|').filter(Boolean) : []);
    setSelectedFolderId(urlParams.get('carpeta'));
    setPagina(urlParams.get('pag') ? Math.max(Number(urlParams.get('pag')) - 1, 0) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlParams]);

  /**
   * Volver al mismo punto de la lista (documento 11 de César, 30/09/2026:
   * «al volver no solo debe volver a la fuente de donde partió sino a la
   * parte de donde partió»). Al abrir un documento se anota qué tarjeta
   * era, qué actos estaban desplegados y el desplazamiento; al volver a
   * la misma lista, en cuanto llegan los datos, se despliegan otra vez y
   * la tarjeta queda a la vista, marcada un instante.
   */
  function anotarRetorno(e: React.MouseEvent) {
    const objetivo = e.target as HTMLElement;
    if (!objetivo.closest('a[href^="/biblioteca/documento/"]')) return;
    const tarjeta = objetivo.closest('[data-ancla]');
    try {
      sessionStorage.setItem(
        CLAVE_RETORNO,
        JSON.stringify({
          href: volverHref,
          ancla: tarjeta?.getAttribute('data-ancla') ?? null,
          y: window.scrollY,
          abiertos: Array.from(abiertos),
        }),
      );
    } catch {
      // Sin almacenamiento de sesión se vuelve a la lista, pero arriba.
    }
  }
  const retornoHecho = useRef(false);
  useEffect(() => {
    if (retornoHecho.current || !primeraCarga || loading) return;
    retornoHecho.current = true;
    let r: { href: string; ancla: string | null; y: number; abiertos: string[] } | null = null;
    try {
      r = JSON.parse(sessionStorage.getItem(CLAVE_RETORNO) || 'null');
      sessionStorage.removeItem(CLAVE_RETORNO);
    } catch {
      r = null;
    }
    if (!r || r.href !== `${window.location.pathname}${window.location.search}`) return;
    setAbiertos(new Set(r.abiertos || []));
    const destino = r;
    window.setTimeout(() => {
      const el = destino.ancla ? document.querySelector(`[data-ancla="${CSS.escape(destino.ancla)}"]`) : null;
      if (el) {
        el.scrollIntoView({ block: 'center' });
        el.classList.add('retorno-resaltado');
        window.setTimeout(() => el.classList.remove('retorno-resaltado'), 2400);
      } else {
        window.scrollTo({ top: destino.y });
      }
    }, 120);
  }, [primeraCarga, loading]);

  function onFolderCreated(folder: FolderItem) {
    setFolders((prev) => [...prev, folder]);
  }

  return (
    /* Feedback César 30/06/2026: "en biblioteca por qué no usas más el
       ancho si tiene espacio a la izquierda". Ampliamos de max-w-7xl
       (1280px) a full width con padding responsivo — aprovecha todo el
       ancho del main del app-shell. */
    <div className="w-full max-w-none px-4 sm:px-6 lg:px-10 xl:px-14 py-8 space-y-6">
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: soloGuardados ? 'Guardados' : 'Biblioteca' }]} />

      {/* La cabecera de todos los módulos (César, reunión del 28/12/2026). */}
      <CabeceraDeModulo
        icono={BookMarked}
        familia="consultar"
        etiqueta={soloGuardados ? 'Guardados' : 'Biblioteca'}
        titulo={soloGuardados ? 'Tus documentos guardados' : 'Biblioteca jurídica inteligente'}
        bajada={
          soloGuardados
            ? 'Las normas, opiniones y resoluciones que guardaste desde tus consultas, ordenadas en tus carpetas.'
            : 'El conocimiento que sustenta las consultas, evaluaciones y documentos generados por A-LexIA.'
        }
        robot={ROBOT_DE.biblioteca}
      />

      {/* Cuánto contiene la biblioteca es del equipo (César, 27/11/2026): en
          Guardados no se muestra. */}
      {!soloGuardados && <StatsHero stats={stats} />}

      {/* Selector de Régimen Normativo — apartado independiente, prominente.
          Feedback César 01/07/2026: "debe tener un apartado independiente,
          ser más visible y más grande". Se elige ANTES de filtrar por tipo
          o buscar, para no mezclar jurisprudencia de ambas leyes. */}
      {!soloGuardados && <LawSelectorCard value={lawFilter} onChange={setLawFilter} />}

      {/* Search + preguntas sugeridas + filtros.
          STICKY (pedido de César 01/08/2026: "al descender, esta parte no
          debería ocultarse, debe mantenerse visualizando"). Se ancla bajo
          el header del app-shell (top-14). El fondo opaco + blur evita que
          las tarjetas se vean por debajo al hacer scroll.
          OJO: si algún ancestro tiene `overflow-x-hidden`, position:sticky
          deja de funcionar en TODOS sus descendientes — en el app-shell se
          usa `overflow-x-clip` justamente por eso. */}
      <div className="sticky top-14 z-20 -mx-4 sm:-mx-6 lg:-mx-10 xl:-mx-14 px-4 sm:px-6 lg:px-10 xl:px-14 py-3 bg-background/95 backdrop-blur-sm border-b border-border/60 space-y-3">
        <TagSearchInput
          tags={tags}
          input={query}
          onTagsChange={setTags}
          onInputChange={setQuery}
          loading={loading}
          placeholder={
            soloGuardados
              ? 'Busca en tus documentos guardados…'
              : quickFilter === 'favorites'
              ? 'Buscar solo en tus favoritos… (quita «Favoritos» para buscar en toda la biblioteca)'
              : 'Pregunta en lenguaje natural o busca un documento…'
          }
        />
        {!soloGuardados && tags.length === 0 && query.length === 0 && (
          <SuggestedQueries onPick={(q) => setQuery(q)} />
        )}
        {tags.length > 0 && (
          <p className="text-[11px] text-muted-foreground -mt-1.5">
            {tags.length === 1 ? (
              <>Documentos que contienen esta palabra.</>
            ) : (
              <>
                Documentos que contienen <strong>las {tags.length} palabras</strong>, con el pasaje
                donde aparece cada una.
              </>
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <TypeFilter
            value={type}
            onChange={(t) => {
              setType(t);
              setEntidad(null);
            }}
            counts={typeCounts}
          />
          {(type === 'directiva' || type === 'lineamiento') && (
            <EntidadFilter value={entidad} onChange={setEntidad} />
          )}
          <YearRangeFilter
            anios={aniosDisponibles}
            desde={anioDesde}
            hasta={anioHasta}
            onAplicar={(d, h) => {
              setAnioDesde(d);
              setAnioHasta(h);
            }}
          />
          {!soloGuardados && (
            <QuickFilters
              value={quickFilter}
              onChange={setQuickFilter}
              favoritesCount={savedIds.size}
            />
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Sidebar — folders */}
        <aside className="lg:col-span-3">
          <FoldersPanel
            folders={folders}
            unfiledCount={unfiledCount}
            selectedFolderId={selectedFolderId}
            onSelectFolder={(id) => {
              setSelectedFolderId(id);
              setQuery(''); // limpia el buscador al cambiar de carpeta
            }}
            onCreated={onFolderCreated}
            onChanged={(f) => setFolders(f)}
          />
        </aside>

        {/* Main — results */}
        <section className="lg:col-span-9 min-w-0" onClickCapture={anotarRetorno}>
          {/* Badge removible cuando hay carpeta activa */}
          {mode === 'folder' && selectedFolderId && (
            <ActiveFolderBadge
              folderId={selectedFolderId}
              folders={folders}
              docCount={browseDocs.length}
              onClear={() => setSelectedFolderId(null)}
            />
          )}

          {mode === 'search' ? (
            <SearchResultsList
              volverHref={volverHref}
              results={results}
              loading={loading}
              savedIds={savedIds}
              onSave={onSave}
              onUnsave={onUnsave}
              query={debounced}
              highlightTerms={tags.length > 0 ? tags : debounced ? [debounced] : []}
            />
          ) : (
            <BrowseList
              volverHref={volverHref}
              sinGuardados={soloGuardados && savedIds.size === 0}
              filtrosActivos={{
                tipo: type,
                entidad,
                ley: lawFilter && lawFilter.length === 1 ? lawFilter[0] : null,
                anios:
                  anioDesde || anioHasta
                    ? `${anioDesde ?? 'inicio'}–${anioHasta ?? 'hoy'}`
                    : null,
                // El estado vacío omitía este filtro y decía "Ningún
                // documento cumple a la vez: Resolución TCE" cuando en
                // realidad también estaba activo "Recientes" (César,
                // 03/08/2026). Un mensaje que no nombra todos los
                // filtros manda a buscar el error donde no está.
                rapido:
                  quickFilter === 'recent'
                    ? 'publicados en los últimos 30 días'
                    : quickFilter === 'favorites'
                      ? 'solo favoritos'
                      : null,
              }}
              onLimpiarFiltros={() => {
                setType(null);
                setEntidad(null);
                setLawFilter(null);
                setAnioDesde(null);
                setAnioHasta(null);
                // También el filtro rápido: si no, "Quitar filtros"
                // dejaba la lista igual de vacía y parecía no hacer nada.
                setQuickFilter(null);
              }}
              docs={browseDocs}
              actosInfo={actosInfo}
              abiertos={abiertos}
              onAlternar={(clave) =>
                setAbiertos((prev) => {
                  const next = new Set(prev);
                  if (next.has(clave)) next.delete(clave);
                  else next.add(clave);
                  return next;
                })
              }
              loading={loading}
              loadingMore={loadingMore}
              exhausted={exhausted}
              total={mode === 'browse' && !selectedFolderId ? browseTotal : null}
              sentinelRef={sentinelRef}
              pagina={pagina}
              porPagina={pageSize}
              // Los tipos que se agrupan en actos llegan enteros: no hay páginas.
              onPagina={type != null && TIPOS_CON_PARTES.has(type) ? undefined : (p) => {
                setPagina(p);
                // Volver arriba: sin esto quedas a media lista de la
                // página nueva sin darte cuenta de que cambió.
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              savedIds={savedIds}
              onSave={onSave}
              onUnsave={onUnsave}
              folderName={
                mode === 'folder'
                  ? selectedFolderId === 'all-saved'
                    ? 'Todos mis guardados'
                    : selectedFolderId === 'unfiled'
                      ? 'Sin clasificar'
                      : folders.find((f) => f.id === selectedFolderId)?.name || null
                  : null
              }
            />
          )}
        </section>
      </div>

      <SaveToFolderDialog
        documentId={savingDocId}
        folders={folders}
        onClose={() => setSavingDocId(null)}
        onSaved={(folderId) => {
          if (savingDocId) onSaveSuccess(savingDocId, folderId);
          setSavingDocId(null);
        }}
        onFolderCreated={onFolderCreated}
      />
    </div>
  );
}

interface ResultsProps {
  results: SearchResult[];
  loading: boolean;
  savedIds: Set<string>;
  onSave: (id: string) => void;
  onUnsave: (id: string) => void;
  query: string;
  /** Términos para resaltar en title/excerpt. Si vacío, sin highlight. */
  highlightTerms: string[];
  /** Biblioteca con sus filtros — a donde debe volver el visor. */
  volverHref?: string;
}

function SearchResultsList({
  results,
  loading,
  savedIds,
  onSave,
  onUnsave,
  query,
  highlightTerms,
  volverHref,
}: ResultsProps) {
  if (loading && results.length === 0) {
    return <LoadingSkeleton />;
  }
  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-10 text-center">
        <Sparkles className="mx-auto h-6 w-6 text-muted-foreground mb-2" />
        <p className="text-sm font-medium">Sin resultados para "{query}"</p>
        <p className="text-xs text-muted-foreground mt-1">
          Prueba con otros términos o quita los filtros de tipo.
        </p>
      </div>
    );
  }

  // Contar resultados por tipo para el badge de resumen
  const countsByType = new Map<string, number>();
  for (const r of results) {
    countsByType.set(r.doc_type, (countsByType.get(r.doc_type) || 0) + 1);
  }
  const typeBreakdown = Array.from(countsByType.entries()).sort(
    (a, b) => b[1] - a[1],
  );

  return (
    <div>
      {/* Breakdown prominente por tipo — feedback César 01/07/2026 (ref UI):
          la ref del cliente muestra "Resoluciones del TCP (334) · Pronunciamientos
          (17)" como chips destacados encima de los resultados para orientar
          al usuario sobre qué tipos de fuente matchearon su búsqueda. */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <p className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mr-1">
          {results.length} resultado{results.length !== 1 ? 's' : ''} en
        </p>
        {typeBreakdown.map(([t, n]) => {
          const meta = DOC_TYPE_META[t as NormativeDocType];
          if (!meta) return null;
          return (
            <span
              key={t}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                meta.bg,
                meta.color,
                'border-transparent',
              )}
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: meta.tagColor }}
              />
              {meta.label}
              <span className="font-mono text-[10px] opacity-70">({n})</span>
            </span>
          );
        })}
      </div>
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {results.map((r, i) => (
            <motion.div
              key={r.document_id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, delay: i * 0.02 }}
            >
              <DocumentCard
                document={{
                  id: r.document_id,
                  type: r.doc_type,
                  number: r.doc_number,
                  title: r.doc_title,
                  summary: r.summary,
                  date: r.date,
                  source_url: r.source_url,
                  ai_summary: r.ai_summary,
                }}
                volverHref={volverHref}
                excerpt={r.pasajes ? undefined : r.topChunkContent}
                pasajes={r.pasajes}
                bajada={r.bajada}
                highlightTerms={highlightTerms}
                matchedCount={r.matchedCount}
                totalQueries={highlightTerms.length}
                isSaved={savedIds.has(r.document_id)}
                onSave={() => onSave(r.document_id)}
                onUnsave={() => onUnsave(r.document_id)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface BrowseProps {
  /** Un cliente que aún no guardó nada: no hay filtros que quitar. */
  sinGuardados?: boolean;
  docs: BrowseDoc[];
  actosInfo: Record<string, ActoInfo>;
  abiertos: Set<string>;
  onAlternar: (clave: string) => void;
  loading: boolean;
  loadingMore: boolean;
  exhausted: boolean;
  total: number | null;
  sentinelRef: React.RefObject<HTMLDivElement>;
  /** Paginación del listado general (ausente en carpetas y búsqueda). */
  pagina?: number;
  porPagina?: number;
  onPagina?: (p: number) => void;
  savedIds: Set<string>;
  onSave: (id: string) => void;
  onUnsave: (id: string) => void;
  folderName?: string | null;
  /** Biblioteca con sus filtros — a donde debe volver el visor. */
  volverHref?: string;
  /** Filtros activos — para explicar por qué la lista salió vacía. */
  filtrosActivos?: {
    tipo?: string | null;
    entidad?: string | null;
    ley?: string | null;
    anios?: string | null;
    rapido?: string | null;
  };
  onLimpiarFiltros?: () => void;
}

function BrowseList({
  sinGuardados = false,
  docs,
  actosInfo,
  abiertos,
  onAlternar,
  loading,
  loadingMore,
  exhausted,
  total,
  sentinelRef,
  pagina,
  porPagina,
  onPagina,
  savedIds,
  onSave,
  onUnsave,
  folderName,
  filtrosActivos,
  onLimpiarFiltros,
  volverHref,
}: BrowseProps) {
  if (loading && docs.length === 0) return <LoadingSkeleton />;
  if (docs.length === 0 && sinGuardados) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <p className="text-[15px] font-semibold">Aún no has guardado documentos</p>
        <p className="mx-auto mt-1 max-w-md text-pretty text-[13.5px] text-muted-foreground">
          Cuando A-LexIA te cite una norma o una resolución, ábrela y guárdala: la tendrás aquí, en la carpeta que elijas.
        </p>
      </div>
    );
  }
  if (docs.length === 0) {
    // Los contadores de los chips se calculan sobre TODA la biblioteca,
    // sin aplicar el filtro de ley ni el de entidad. Por eso un chip
    // podía decir "Lineamiento 11" y la lista salir vacía sin explicar
    // nada (César, 01/08/2026). Aquí se nombran los filtros activos y se
    // ofrece quitarlos.
    const activos: string[] = [];
    if (filtrosActivos?.tipo) activos.push(DOC_TYPE_META[filtrosActivos.tipo as NormativeDocType]?.label ?? filtrosActivos.tipo);
    if (filtrosActivos?.entidad) activos.push(`entidad ${filtrosActivos.entidad}`);
    if (filtrosActivos?.ley)
      activos.push(filtrosActivos.ley === 'ley_32069' ? 'Ley 32069' : 'Ley 30225');
    if (filtrosActivos?.anios) activos.push(`años ${filtrosActivos.anios}`);
    if (filtrosActivos?.rapido) activos.push(filtrosActivos.rapido);

    return (
      <div className="rounded-xl border border-dashed border-border p-10 text-center">
        <p className="text-sm font-medium">
          {folderName
            ? `La carpeta "${folderName}" está vacía`
            : activos.length > 0
              ? `Ningún documento cumple a la vez: ${activos.join(' + ')}`
              : 'No hay documentos para mostrar.'}
        </p>
        {!folderName && activos.length > 0 && (
          <>
            <p className="text-xs text-muted-foreground mt-1">
              Los números de los filtros de arriba cuentan toda la biblioteca,
              sin aplicar el filtro de ley ni el de entidad.
            </p>
            {onLimpiarFiltros && (
              <button
                type="button"
                onClick={onLimpiarFiltros}
                className="mt-3 rounded-full border border-brand-300 bg-brand-50 dark:bg-brand-950/40 px-3 py-1 text-xs font-medium text-brand-700 dark:text-brand-300 hover:border-brand-500 transition-colors"
              >
                Quitar filtros
              </button>
            )}
          </>
        )}
        {folderName && (
          <p className="text-xs text-muted-foreground mt-1">
            Busca documentos y guárdalos con la ⭐ para verlos aquí.
          </p>
        )}
      </div>
    );
  }
  return (
    <div>
      {/* El recuento cuenta lo que se ve. Con las directivas agrupadas,
          decir «62 de 62» y pintar 34 tarjetas es una contradicción a la
          vista; se dice cuántos actos son y de cuántas piezas salen. */}
      {(() => {
        const actos = agruparEnActos(docs, actosInfo).length;
        const piezas = docs.length;
        const cuenta =
          actos === piezas
            ? `${piezas} documento${piezas === 1 ? '' : 's'}`
            : `${actos} norma${actos === 1 ? '' : 's'} · ${piezas} documento${piezas === 1 ? '' : 's'}`;
        return (
          <p className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-3">
            {folderName
              ? `${folderName} · ${cuenta}`
              : total != null && total !== piezas
                ? `Recientes · ${cuenta} de ${total}`
                : `Recientes · ${cuenta}`}
          </p>
        );
      })()}
      {/* Agrupación por AÑO (pedido de César 01/08/2026: "ordenar por
          tipo de documento y año para que se vea más ordenado"). El
          endpoint ya entrega ordenado por fecha descendente, así que
          basta con insertar el encabezado al cambiar de año. */}
      <div className="space-y-3">
        {agruparPorAnio(docs, actosInfo).map(({ anio, actos }) => (
          <section key={anio} className="space-y-3">
            <div className="flex items-center gap-2 pt-2">
              <h3 className="text-sm font-bold tracking-tight">{anio}</h3>
              <span className="text-[11px] text-muted-foreground">
                {actos.length} {actos.length === 1 ? 'documento' : 'documentos'}
              </span>
              <div className="flex-1 h-px bg-border" />
            </div>
            {/* Un acto con varias piezas se pinta una sola vez; uno
                con una sola pieza, como la tarjeta de siempre. Así la
                lista no tiene dos aspectos distintos sin motivo. */}
            {actos.map((acto) =>
              // Un acto con datos oficiales se pinta como acto aunque tenga
              // una sola pieza: así lleva su número, título y fuente oficial.
              acto.partes.length > 1 || acto.info ? (
                <TarjetaDeActo
                  key={acto.clave}
                  acto={acto}
                  abierto={abiertos.has(acto.clave)}
                  onAlternar={() => onAlternar(acto.clave)}
                  volverHref={volverHref}
                  savedIds={savedIds}
                  onSave={onSave}
                  onUnsave={onUnsave}
                />
              ) : (
                <DocumentCard
                  key={acto.clave}
                  document={acto.principal}
                  volverHref={volverHref}
                  isSaved={savedIds.has(acto.principal.id)}
                  onSave={() => onSave(acto.principal.id)}
                  onUnsave={() => onUnsave(acto.principal.id)}
                />
              ),
            )}
          </section>
        ))}
      </div>
      {!folderName && (
        <div ref={sentinelRef} className="mt-6">
          {loadingMore && <LoadingSkeleton compact />}
          {onPagina && total != null && total > 0 && (
            <Paginador
              pagina={pagina ?? 0}
              porPagina={porPagina ?? 30}
              total={total}
              onPagina={onPagina}
            />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Navegación por páginas del listado.
 *
 * Muestra un tramo de números alrededor de la actual en vez de todas:
 * con 18,691 documentos hay más de 600 páginas y pintarlas todas sería
 * absurdo. Se incluyen siempre la primera y la última para poder saltar
 * a los extremos.
 */
function Paginador({
  pagina,
  porPagina,
  total,
  onPagina,
}: {
  pagina: number;
  porPagina: number;
  total: number;
  onPagina: (p: number) => void;
}) {
  const paginas = Math.ceil(total / porPagina);
  if (paginas <= 1) return null;

  const desde = pagina * porPagina + 1;
  const hasta = Math.min((pagina + 1) * porPagina, total);

  // Tramo visible: la actual con dos vecinas a cada lado.
  const numeros: number[] = [];
  for (let p = Math.max(0, pagina - 2); p <= Math.min(paginas - 1, pagina + 2); p++) {
    numeros.push(p);
  }

  const boton =
    'min-w-[2rem] rounded-md border px-2 py-1 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <nav
      className="flex flex-col items-center gap-2 py-6"
      aria-label="Paginación de la biblioteca"
    >
      <p className="text-xs text-muted-foreground">
        {desde.toLocaleString('es-PE')}–{hasta.toLocaleString('es-PE')} de{' '}
        {total.toLocaleString('es-PE')} documentos
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1">
        <button
          type="button"
          className={cn(boton, 'border-border hover:border-foreground/40')}
          disabled={pagina === 0}
          onClick={() => onPagina(pagina - 1)}
        >
          Anterior
        </button>

        {numeros[0] > 0 && (
          <>
            <button
              type="button"
              className={cn(boton, 'border-border hover:border-foreground/40')}
              onClick={() => onPagina(0)}
            >
              1
            </button>
            {numeros[0] > 1 && (
              <span className="px-1 text-xs text-muted-foreground">…</span>
            )}
          </>
        )}

        {numeros.map((p) => (
          <button
            key={p}
            type="button"
            aria-current={p === pagina ? 'page' : undefined}
            className={cn(
              boton,
              p === pagina
                ? 'bg-brand-600 text-white border-brand-600'
                : 'border-border hover:border-foreground/40',
            )}
            onClick={() => onPagina(p)}
          >
            {p + 1}
          </button>
        ))}

        {numeros[numeros.length - 1] < paginas - 1 && (
          <>
            {numeros[numeros.length - 1] < paginas - 2 && (
              <span className="px-1 text-xs text-muted-foreground">…</span>
            )}
            <button
              type="button"
              className={cn(boton, 'border-border hover:border-foreground/40')}
              onClick={() => onPagina(paginas - 1)}
            >
              {paginas}
            </button>
          </>
        )}

        <button
          type="button"
          className={cn(boton, 'border-border hover:border-foreground/40')}
          disabled={pagina >= paginas - 1}
          onClick={() => onPagina(pagina + 1)}
        >
          Siguiente
        </button>
      </div>
    </nav>
  );
}

interface ActiveFolderBadgeProps {
  folderId: string | 'unfiled' | 'all-saved';
  folders: FolderItem[];
  docCount: number;
  onClear: () => void;
}

function ActiveFolderBadge({
  folderId,
  folders,
  docCount,
  onClear,
}: ActiveFolderBadgeProps) {
  let icon: React.ReactNode;
  let name: string;
  if (folderId === 'all-saved') {
    icon = <BookmarkCheck className="h-3.5 w-3.5" />;
    name = 'Todos mis guardados';
  } else if (folderId === 'unfiled') {
    icon = <Inbox className="h-3.5 w-3.5" />;
    name = 'Sin clasificar';
  } else {
    icon = <Folder className="h-3.5 w-3.5" />;
    name = folders.find((f) => f.id === folderId)?.name || 'Carpeta';
  }

  return (
    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 dark:border-brand-900 bg-brand-50 dark:bg-brand-950/50 px-3 py-1.5">
      <span className="text-brand-700 dark:text-brand-400">{icon}</span>
      <span className="text-xs font-medium text-brand-900 dark:text-brand-200">
        Filtrando por: <strong>{name}</strong>
      </span>
      <span className="text-[10px] font-mono text-brand-700 dark:text-brand-400 tabular-nums">
        {docCount} doc{docCount === 1 ? '' : 's'}
      </span>
      <button
        onClick={onClear}
        className="ml-1 rounded-full p-0.5 hover:bg-brand-200 dark:hover:bg-brand-900 text-brand-700 dark:text-brand-400 transition-colors"
        aria-label="Quitar filtro"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function LoadingSkeleton({ compact = false }: { compact?: boolean }) {
  const count = compact ? 2 : 3;
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) => i + 1).map((i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-5 animate-pulse-soft">
          <div className="h-3 w-20 bg-secondary rounded mb-3" />
          <div className="h-5 w-3/4 bg-secondary rounded mb-2" />
          <div className="h-3 w-full bg-secondary rounded" />
        </div>
      ))}
    </div>
  );
}

/**
 * Hero de estadísticas de la biblioteca — 4 tarjetas horizontales.
 * Feedback César 01/07/2026: adoptar el patrón de la Ref UI enviada por
 * el cliente con métricas visibles al ingresar a la biblioteca.
 */
function StatsHero({ stats }: { stats: LibraryStats }) {
  const items = [
    {
      icon: BookOpen,
      label: 'Documentos indexados',
      value: stats.totalDocuments.toLocaleString('es-PE'),
      delta:
        stats.newThisWeek > 0
          ? `+${stats.newThisWeek} esta semana`
          : 'Sin novedades esta semana',
      color: 'text-brand-600 dark:text-brand-400',
      bg: 'bg-brand-50 dark:bg-brand-950/40',
      ring: 'ring-brand-100 dark:ring-brand-900/40',
    },
    {
      icon: Scale,
      label: 'Normativa vigente',
      value: 'Ley 32069',
      delta: 'y su Reglamento (DS 009-2025-EF)',
      color: 'text-violet-600 dark:text-violet-400',
      bg: 'bg-violet-50 dark:bg-violet-950/40',
      ring: 'ring-violet-100 dark:ring-violet-900/40',
    },
    {
      icon: TrendingUp,
      label: 'Nuevas publicaciones',
      value: stats.newThisWeek.toString(),
      delta: 'últimos 7 días',
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-50 dark:bg-amber-950/40',
      ring: 'ring-amber-100 dark:ring-amber-900/40',
    },
    {
      icon: Bot,
      label: 'Cobertura IA',
      value: `${stats.aiCoveragePct}%`,
      delta: 'documentos con resumen',
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40',
      ring: 'ring-emerald-100 dark:ring-emerald-900/40',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((it) => (
        <div
          key={it.label}
          className="rounded-xl border border-border bg-card p-4 flex items-center gap-3 transition-shadow hover:shadow-sm"
        >
          <div
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ring-1 ${it.ring} ${it.bg}`}
          >
            <it.icon className={`h-5 w-5 ${it.color}`} strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium truncate">
              {it.label}
            </p>
            <p className="text-lg font-semibold leading-none mt-1 truncate">
              {it.value}
            </p>
            <p className="text-[11px] text-muted-foreground/80 truncate mt-1">
              {it.delta}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Chips de preguntas sugeridas debajo del buscador. Al clickear se copia
 * al input y ejecuta la búsqueda automáticamente (debounce lo dispara).
 * Solo se muestran cuando el buscador está vacío para no distraer.
 */
function SuggestedQueries({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground mr-1">
        Prueba con
      </span>
      {SUGGESTED_QUERIES.map((s) => (
        <button
          key={s.label}
          type="button"
          onClick={() => onPick(s.query)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background hover:bg-brand-50 dark:hover:bg-brand-950/40 hover:border-brand-300 dark:hover:border-brand-700 px-3 py-1 text-xs text-foreground/80 transition-colors"
        >
          <Sparkles className="h-3 w-3 text-brand-500" />
          {s.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Toggles rápidos: Favoritos y Recientes. Feedback César 01/07/2026
 * inspirado en la ref UI del cliente que muestra filtros rápidos junto
 * a los filtros por tipo. Se puede tener activo solo uno a la vez —
 * clickear el mismo lo desactiva.
 */
function QuickFilters({
  value,
  onChange,
  favoritesCount,
}: {
  value: 'favorites' | 'recent' | null;
  onChange: (v: 'favorites' | 'recent' | null) => void;
  favoritesCount: number;
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/60 p-0.5">
      <button
        type="button"
        onClick={() => onChange(value === 'favorites' ? null : 'favorites')}
        title="Mostrar solo documentos guardados"
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
          value === 'favorites'
            ? 'bg-amber-500 text-white shadow-sm'
            : 'text-muted-foreground hover:text-foreground hover:bg-secondary',
        )}
      >
        <Star
          className="h-3.5 w-3.5"
          fill={value === 'favorites' ? 'currentColor' : 'none'}
        />
        Favoritos
        {favoritesCount > 0 && (
          <span
            className={cn(
              'ml-0.5 font-mono text-[10px] opacity-70',
              value === 'favorites' ? 'text-white' : '',
            )}
          >
            {favoritesCount}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onChange(value === 'recent' ? null : 'recent')}
        title="Documentos publicados en los últimos 30 días"
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
          value === 'recent'
            ? 'bg-brand-600 text-white shadow-sm'
            : 'text-muted-foreground hover:text-foreground hover:bg-secondary',
        )}
      >
        <Clock className="h-3.5 w-3.5" />
        Recientes
      </button>
    </div>
  );
}
