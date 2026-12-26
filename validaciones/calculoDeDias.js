export function calcularDiasEsperados(fechaInicioStr, diasSemana) {
  if (!fechaInicioStr || !diasSemana) return 0;

  // 1. Normalizar los días configurados a un arreglo en minúsculas
  const diasProgramados = Array.isArray(diasSemana)
    ? diasSemana.map((d) => d.toLowerCase().trim())
    : diasSemana.split(",").map((d) => d.toLowerCase().trim());

  // Mapeo de getDay() de JS (0 = domingo, 1 = lunes, ..., 6 = sábado)
  const mapaDias = {
    0: "domingo",
    1: "lunes",
    2: "martes",
    3: "miercoles",
    4: "jueves",
    5: "viernes",
    6: "sabado",
  };

  // 2. Normalizar fechas (ignorando la hora para evitar desfases de zona horaria)
  const fechaInicio = new Date(fechaInicioStr);
  fechaInicio.setHours(0, 0, 0, 0);

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  // Si la fecha de inicio es futura, aún hay 0 días esperados
  if (fechaInicio > hoy) return 0;

  let totalDiasEsperados = 0;
  let fechaActual = new Date(fechaInicio);

  // 3. Recorremos día a día hasta llegar a la fecha de hoy
  while (fechaActual <= hoy) {
    const numeroDiaSemana = fechaActual.getDay(); // 0 a 6
    const nombreDia = mapaDias[numeroDiaSemana];

    // Si el día actual de la iteración está en la lista de días asignados al hábito
    if (diasProgramados.includes(nombreDia)) {
      totalDiasEsperados++;
    }

    // Avanzamos 1 día
    fechaActual.setDate(fechaActual.getDate() + 1);
  }

  return totalDiasEsperados;
}
