/**
 * Los rubros del documento de información complementaria (DIC).
 *
 * El DIC dice, para cada ficha técnica, qué habilitación y qué documentos
 * se exigen. Viene por rubros en el PDF de cada publicación de Perú Compras.
 * Lista y enlaces de César (propuesta v4, 14/12/2026): las versiones son las
 * que vio él ese día; antes de usarlas se confirma en la publicación, por eso
 * el enlace va a la página y no solo al PDF.
 */
export interface RubroDic {
  numero: number;
  rubro: string;
  pagina: string;
  pdf: string;
  version: number | null;
  resolucion: string;
}

export const RUBROS_DIC: RubroDic[] = [
  {
    numero: 2,
    rubro: "Alimentos y bebidas para consumo humano",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4564472-rubro-alimentos-bebidas-y-productos-detabaco",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5036769/4564472-dic-aprobado-rubro-alimentos-y-bebidas-para-consumo-humano-version-24.pdf?v=1758580156",
    version: 24,
    resolucion: "RJ D 000067-2025",
  },
  {
    numero: 3,
    rubro: "Combustibles, aditivos para combustibles, lubricantes y materiales anticorrosivos",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4577640-rubro-combustibles-aditivos-paracombustibles-lubricantes-y-materiales-anticorrosivos",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5053870/4577640-dic-aprobado-del-rubro-combustibles-aditivos-para-combustibles-lubricantes-y-materiales-anticorrosivos-v10.pdf?v=1754426379",
    version: 10,
    resolucion: "RJ D 000042-2025",
  },
  {
    numero: 4,
    rubro: "Componentes y suministros de construcciones, estructuras y obras",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4578849-rubro-componentes-y-suministros-deconstrucciones-estructuras-y-obras",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5054790/4578849-dic-aprobado-rubro-componentes-y-suministros-de-construcciones-estructuras-y-obras-version-18.pdf?v=1793659717",
    version: 18,
    resolucion: "RJ 000143-2026",
  },
  {
    numero: 5,
    rubro: "Componentes y suministros de fabricación",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4579071-rubro-componentes-y-suministros-defabricacion",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5054895/4579071-dic-aprobado-rubro-componentes-y-suministros-de-fabricacion-version-9-2909.pdf?v=1759157666",
    version: 9,
    resolucion: "RJ D 000072-2025",
  },
  {
    numero: 6,
    rubro: "Componentes, equipos y sistemas de acondicionamiento y de distribución",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4579302-rubro-componentes-equipos-y-sistemasde-acondicionamiento-y-de-distribucion",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5054954/4579302-dic-aprobado-rubro-componentes-equipos-y-sistemas-de-acondicionamiento-y-de-distribucion-version-9.pdf?v=1758298619",
    version: 9,
    resolucion: "RJ D 000066-2025",
  },
  {
    numero: 7,
    rubro: "Electrodomésticos, productos electrónicos, enseres, ropa de cama, toallas y otros accesorios",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4579395-rubro-electrodomesticos-productoselectronicos-enseres-ropa-de-cama-toallas-y-otros-accesorios",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5054979/4579395-dic-aprobado-rubro-electrodomesticos-productos-electronicos-enseres-ropa-de-cama-toallas-y-otros-accesorios-version-6.pdf?v=1726844520",
    version: 6,
    resolucion: "RJ 000165-2024",
  },
  {
    numero: 8,
    rubro: "Equipos, accesorios y suministros médicos",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4579687-rubro-equipos-accesorios-y-suministrosmedicos",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5055099/4579687-dic-aprobado-rubro-equipos-accesorios-y-suministros-medicos-version-8.pdf?v=1728594825",
    version: 8,
    resolucion: "RJ 000176-2024",
  },
  {
    numero: 9,
    rubro: "Maquinaria y accesorios para generación y distribución de energía",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4896532-rubro-maquinaria-y-accesorios-para-generacion-y-distribucion-de-energia",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5491268/4896532-dic-aprobado-rubro-maquinaria-y-accesorios-para-generacion-y-distribucion-de-energia.pdf?v=1767647753",
    version: 2,
    resolucion: "RJ 000117-2025",
  },
  {
    numero: 10,
    rubro: "Material, accesorios y suministros de plantas y animales vivos",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4579785-rubro-material-accesorios-y-suministrosde-plantas-y-animales-vivos",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5055191/4579785-dic-aprobado-rubro-material-accesorios-y-suministros-de-plantas-y-animales-vivos-version-10.pdf?v=1737136263",
    version: 10,
    resolucion: "RJ 000004-2025",
  },
  {
    numero: 11,
    rubro: "Materiales de minerales, tejidos, plantas y animales no comestibles",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580788-rubro-materiales-de-minerales-tejidosplantas-y-animales-no-comestibles",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056399/4580788-dic-aprobado-rubro-materiales-de-minerales-tejidos-plantas-y-animales-no-comestibles-version-8.pdf?v=1727457766",
    version: 8,
    resolucion: "RJ 000169-2024",
  },
  {
    numero: 12,
    rubro: "Productos farmacéuticos incluidos anticonceptivos y vacunas",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580829-rubro-medicamentos-y-productosfarmaceuticos",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056456/DIC-aprobado-medicamentos-y-productos-farmaceuticos.pdf?v=1701364899",
    version: 4,
    resolucion: "RJ 000101-2023",
  },
  {
    numero: 13,
    rubro: "Productos para el cuidado personal, equipaje y vestimenta",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580906-rubro-productos-para-el-cuidadopersonal-equipaje-y-vestimenta",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056617/4580906-dic-aprobado-rubro-productos-para-el-cuidado-personal-equipaje-y-vestimenta-v7.pdf?v=1738358089",
    version: 7,
    resolucion: "RJ 000011-2025",
  },
  {
    numero: 14,
    rubro: "Productos químicos, bioquímicos y gases industriales",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580929-rubro-productos-quimicos-bioquimicos-ygases-industriales",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056666/4580929-dic-aprobado-rubro-productos-quimicos-bioquimicos-y-gases-industriales-v6.pdf?v=1755185341",
    version: 6,
    resolucion: "RJ D 000047-2025",
  },
  {
    numero: 15,
    rubro: "Servicios financieros y de seguros",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580945-rubro-servicios-financieros-y-de-seguros",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056698/DIC-aprobado-servicios-financieros-y-de-seguros.pdf?v=1693255161",
    version: 2,
    resolucion: "RJ 081-2016",
  },
  {
    numero: 16,
    rubro: "Suministros y equipos de limpieza",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580953-rubro-suministros-y-equipos-de-limpieza",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056716/4580953-dic-aprobado-rubro-suministros-y-equipos-de-limpieza-02092024.pdf?v=1725291479",
    version: 4,
    resolucion: "RJ 0000149-2024",
  },
  {
    numero: 17,
    rubro: "Suministros, componentes y accesorios eléctricos y de iluminación",
    pagina: "https://www.gob.pe/institucion/perucompras/informes-publicaciones/4580974-rubro-suministros-componentes-yaccesorios-electricos-y-de-iluminacion",
    pdf: "https://cdn.www.gob.pe/uploads/document/file/5056759/4580974-dic-aprobado-rubro-suministros-componentes-y-accesorios-electricos-y-de-iluminacion-v4.pdf?v=1757947782",
    version: 4,
    resolucion: "RJ D 000063-2025",
  },
];
