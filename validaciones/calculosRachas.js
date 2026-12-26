export function calcularRachasJS(
  diasSemanaString,
  listaFechasCompletadas,
  fechaInicioHabito,
  totalCompletados,
) {
  const fechasSet = new Set(listaFechasCompletadas);
  const diasComprometidos = diasSemanaString
    .toLowerCase()
    .replace(/\s/g, "")
    .split(",");
  const nombresDias = [
    "domingo",
    "lunes",
    "martes",
    "miercoles",
    "jueves",
    "viernes",
    "sabado",
  ];

  const formatFechaLocal = (date) => {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Caracas",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const year = partes.find((p) => p.type === "year").value;
    const month = partes.find((p) => p.type === "month").value;
    const day = partes.find((p) => p.type === "day").value;
    return `${year}-${month}-${day}`;
  };

  const hoyString = formatFechaLocal(new Date());
  let rachaActual = 0;
  let rachaHistorica = 0;
  let rachaTemp = 0;
  let rachaActualCompletada = false;

  // Nuevo contador para días programados desde el inicio
  let diasHabilesTrascurridos = 0;

  let fechaCursor = new Date();
  const limiteInferior = new Date(fechaInicioHabito || "2024-01-01");

  while (fechaCursor >= limiteInferior) {
    const isoFecha = formatFechaLocal(fechaCursor);
    const diaNombre = nombresDias[fechaCursor.getDay()];

    if (diasComprometidos.includes(diaNombre)) {
      // 1. Cada día hábil/comprometido que ha pasado suma al total
      diasHabilesTrascurridos++;

      if (fechasSet.has(isoFecha)) {
        rachaTemp++;
        if (!rachaActualCompletada) rachaActual++;
      } else {
        if (isoFecha !== hoyString) {
          rachaActualCompletada = true;
          rachaTemp = 0;
        }
      }
    }

    if (rachaTemp > rachaHistorica) {
      rachaHistorica = rachaTemp;
    }

    fechaCursor.setDate(fechaCursor.getDate() - 1);
  }

  // 2. Cálculo del porcentaje
  const completadosNum = Number(totalCompletados) || 0;
  const porcentajeCompletado =
    diasHabilesTrascurridos > 0
      ? Math.round((completadosNum / diasHabilesTrascurridos) * 100)
      : 0;

  return {
    rachaActual,
    rachaHistorica,
    diasHabilesTrascurridos,
    porcentajeCompletado,
  };
}
