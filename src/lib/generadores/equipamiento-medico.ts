/**
 * Equipamiento médico: se compra «llave en mano con mantenimiento».
 *
 * Reglamento, artículo 129, literal b): «Este sistema de entrega es
 * obligatorio para adquirir equipamiento médico, para garantizar su ciclo de
 * vida y operatividad». El formato de bienes lo dice en una nota y César lo
 * pone entre lo que hay que cuidar (prototipo v5, 15/12/2026), pero un
 * tomógrafo pedido como compra simple pasaba sin aviso. El OECE lo ha hecho
 * corregir en la integración de bases de un videobroncoscopio (Pronunciamiento
 * N° 509-2025/OECE-DSAT) y de un desfibrilador con monitores (N° 234-2026).
 *
 * Se mira solo el NOMBRE de la contratación: «repuestos para el tomógrafo» o
 * «reactivos para el equipo» no compran el equipo. Lo dudoso no se marca.
 */
const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const EQUIPO =
  /\b(?:equip(?:os?|amientos?) (?:de uso )?(?:bio)?medic[oa]s?|equip(?:os?|amientos?) (?:hospitalarios?|odontologicos?|electromedicos?)|(?:equipos? de )?rayos x|ecografos?|tomografos?|mamografos?|resonador(?:es)?(?: magneticos?)?|desfibrilador(?:es)?|electrocardiografos?|(?:video)?(?:broncoscopios?|colonoscopios?|gastroscopios?|laparoscopios?|endoscopios?)|electrobisturis?|incubadoras? neonatal(?:es)?|ventilador(?:es)? (?:mecanicos?|volumetricos?|pulmonar(?:es)?)|monitor(?:es)? (?:multiparametr\w*|fetal(?:es)?|de (?:signos|funciones) vitales)|maquinas? de (?:anestesia|hemodialisis)|bombas? de infusion|unidad(?:es)? dental(?:es)?|densitometros? oseos?)\b/;
/** Lo que se compra PARA un equipo, o el servicio sobre él. */
const NO_ES_EL_EQUIPO =
  /\b(?:repuestos?|accesorios?|partes?|insumos?|consumibles?|reactivos?|peliculas?|placas?|papel|gel(?:es)?|electrodos?|sensor(?:es)?|transductor(?:es)?|cables?|baterias?|software|licencias?|mobiliario|muebles?|mantenimiento|reparacion|calibracion|alquiler|servicio|medicamentos?|material(?:es)?)\b/;

export function esEquipamientoMedico(denominacion: string): boolean {
  const s = plano(denominacion.split('\n')[0] ?? '');
  const m = EQUIPO.exec(s);
  return !!m && !NO_ES_EL_EQUIPO.test(s.slice(0, m.index));
}

export const NORMA_EQUIPAMIENTO_MEDICO = 'Reglamento, art. 129, literal b)';
