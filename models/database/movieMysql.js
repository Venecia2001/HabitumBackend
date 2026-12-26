import mysql from "mysql2/promise";

const config = {
  host: "localhost",
  user: "root",
  password: "",
  database: "HabitosDb",
  port: 3308,
};

const connection = await mysql.createConnection(config);

export class HabitosModel {
  static async getAll({ title }) {
    if (title) {
      const titleLowerCase = title.toLowerCase().trim();

      const [ConsultaSql] = await connection.query(
        "SELECT *, BIN_TO_UUID(usuario_id) FROM habitos WHERE LOWER(title) LIKE ?",
        [`%${titleLowerCase}%`],
      );

      if (ConsultaSql.length > 0) {
        console.log(`Sí existen Habitos con este titulo: ${title}`);
        return ConsultaSql;
      } else {
        console.log(`No se encontraron Habitos con ese titulo: ${title}`);
        return [];
      }
    }

    const [result] = await connection.query(
      "SELECT *, BIN_TO_UUID(id), BIN_TO_UUID(usuario_id) FROM habitos",
    );

    return result;
  }

  static async getById({ id }) {
    if (id) {
      const [habitoPorId] = await connection.query(
        "SELECT *, BIN_TO_UUID(id) AS id, BIN_TO_UUID(usuario_id) AS usuario_id FROM habitos WHERE usuario_id = UUID_TO_BIN(?);",
        [id],
      );

      if (habitoPorId.length > 0) {
        console.log(`Sí existen Habitos con este id: ${id}`);
        return habitoPorId;
      } else {
        console.log(`No se encontraron Habitos con ese id: ${id}`);
        return [];
      }
    }
  }

  static async getByIdHabito({ idHabito }) {
    if (!idHabito) return null;

    const [habitos] = await connection.query(
      "SELECT *, BIN_TO_UUID(id) AS id, BIN_TO_UUID(usuario_id) AS usuario_id FROM habitos WHERE id = UUID_TO_BIN(?);",
      [idHabito],
    );

    if (habitos.length > 0) {
      console.log(`Sí existe Hábito con este id: ${idHabito}`);
      // Como el ID es único, es mejor devolver el objeto directamente en lugar de un array
      return habitos[0];
    } else {
      console.log(`No se encontró Hábito con ese id: ${idHabito}`);
      return null;
    }
  }

  static async getHabitoByTitle({ idUser, title }) {
    if (title) {
      const titleLowerCase = title.toLowerCase().trim();

      const [ConsultaSql] = await connection.query(
        `SELECT 
     *, 
     BIN_TO_UUID(id) AS id, 
     BIN_TO_UUID(usuario_id) AS usuario_id 
   FROM habitos 
   WHERE LOWER(title) LIKE ? 
     AND usuario_id = UUID_TO_BIN(?)`,
        [`%${titleLowerCase}%`, idUser],
      );

      if (ConsultaSql.length > 0) {
        console.log(`Sí existen Habitos con este titulo: ${title}`);
        return ConsultaSql;
      } else {
        console.log(`No se encontraron Habitos con ese titulo: ${title}`);
        return [];
      }
    }

    // const [result] = await connection.query(
    //   "SELECT *, BIN_TO_UUID(id), BIN_TO_UUID(usuario_id) FROM habitos",
    // );

    // return result;
  }

  static async getEstadisticasPorcentuales({ idHabito }) {
    if (!idHabito) return null;

    const [filasEstadisticas] = await connection.query(
      `SELECT 
    h.fecha_inicio, 
    h.dias_semana, 
    CAST(SUM(IFNULL(hh.completado, 0)) AS UNSIGNED) AS total_completados,
    IFNULL(SUM(hh.progreso_actual), 0) AS total_progreso_acumulado,
    /* Filtra solo las fechas donde completado = 1 */
    GROUP_CONCAT(
        IF(hh.completado = 1, DATE(hh.fecha), NULL) 
        ORDER BY hh.fecha ASC 
        SEPARATOR ','
    ) AS fechas_completado
      FROM habitos h
      LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
      WHERE h.id = UUID_TO_BIN(?)
      GROUP BY h.id;`,
      [idHabito],
    );

    if (filasEstadisticas.length === 0) {
      throw new Error("Hábito no encontrado");
    }

    // 2. Inmediatamente calculas la racha actualizada
    const [filasRacha] = await connection.query(
      `WITH cumplimientos AS (
    SELECT 
        DATE(h.fecha) AS fecha,
        LAG(DATE(h.fecha)) OVER (ORDER BY DATE(h.fecha)) AS fecha_anterior,
        main.dias_semana
    FROM historial_habitos h
    INNER JOIN habitos main ON h.habito_id = main.id
    WHERE h.habito_id = UUID_TO_BIN(?) 
      AND h.completado = 1
      AND FIND_IN_SET(
            LOWER(ELT(DAYOFWEEK(h.fecha), 'domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado')), 
            LOWER(REPLACE(main.dias_semana, ' ', ''))
          ) > 0
),
marcado_saltos AS (
    SELECT 
        fecha,
        CASE 
            WHEN fecha_anterior IS NULL THEN 0
            
            -- 1. Hábitos de 1 solo día a la semana (ej. Solo Viernes)
            WHEN CHAR_LENGTH(dias_semana) - CHAR_LENGTH(REPLACE(dias_semana, ',', '')) = 0
                 AND DATEDIFF(fecha, fecha_anterior) <= 7 THEN 0

            -- 2. Regla Universal para cualquier combinación (Lunes y Jueves, Fines de Semana, etc.)
            -- Calcula la distancia exacta permitida entre el día anterior y el actual
            WHEN DATEDIFF(fecha, fecha_anterior) <= 
                 CASE 
                    -- De Jueves (5) a Lunes (2): Salto natural de 4 días
                    WHEN DAYOFWEEK(fecha_anterior) = 5 AND DAYOFWEEK(fecha) = 2 THEN 4
                    -- De Lunes (2) a Jueves (5): Salto natural de 3 días
                    WHEN DAYOFWEEK(fecha_anterior) = 2 AND DAYOFWEEK(fecha) = 5 THEN 3
                    -- De Viernes (6) o Sábado (7) a Lunes (2): Salto natural de 2 a 3 días
                    WHEN DAYOFWEEK(fecha_anterior) IN (6, 7) AND DAYOFWEEK(fecha) = 2 THEN 3
                    -- De Domingo (1) a Sábado (7): Salto natural de 6 días (Hábitos de Fin de semana)
                    WHEN DAYOFWEEK(fecha_anterior) = 1 AND DAYOFWEEK(fecha) = 7 THEN 6
                    -- Distancia por defecto para días consecutivos en el calendario (ej. Lunes a Martes = 1)
                    ELSE 2
                 END THEN 0

            ELSE 1 
        END AS es_salto
    FROM cumplimientos
),
agrupado AS (
    SELECT 
        fecha,
        SUM(es_salto) OVER (ORDER BY fecha) AS grupo
    FROM marcado_saltos
),
rachas AS (
    SELECT 
        COUNT(*) AS dias_consecutivos,
        MAX(fecha) AS fin_racha
    FROM agrupado
    GROUP BY grupo
)
SELECT 
    COALESCE(MAX(dias_consecutivos), 0) AS racha_historica,
    COALESCE(
        MAX(CASE WHEN fin_racha >= DATE_SUB(CURRENT_DATE, INTERVAL 4 DAY) THEN dias_consecutivos END), 
        0
    ) AS racha_actual
FROM rachas;`,
      [idHabito],
    );

    console.log(filasRacha);

    const rachaActual = filasRacha[0]?.racha_actual || 0;
    const rachaHistorica = filasRacha[0]?.racha_historica || 0;

    // return filasEstadisticas[0];
    return {
      ...filasEstadisticas[0], // Copia todas las propiedades de las estadísticas
      racha_actual: rachaActual, // Agrega la racha (o 0 si no hay registros)
      racha_historica: rachaHistorica,
    };
  }

  static async getRachas({ idHabito }) {
    if (!idHabito) return null;

    // 1. Una sola consulta SQL limpia
    const [filasEstadisticas] = await connection.query(
      `SELECT 
      h.fecha_inicio, 
      h.dias_semana, 
      CAST(SUM(IFNULL(hh.completado, 0)) AS UNSIGNED) AS total_completados,
      IFNULL(SUM(hh.progreso_actual), 0) AS total_progreso_acumulado,
      GROUP_CONCAT(
        IF(hh.completado = 1, DATE_FORMAT(hh.fecha, '%Y-%m-%d'), NULL) 
        ORDER BY hh.fecha ASC 
        SEPARATOR ','
      ) AS fechas_completado
    FROM habitos h
    LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
    WHERE h.id = UUID_TO_BIN(?)
    GROUP BY h.id;`,
      [idHabito],
    );

    if (filasEstadisticas.length === 0) {
      throw new Error("Hábito no encontrado");
    }

    return filasEstadisticas[0];
  }

  static async getByDia({ idUser, dia }) {
    const fechaConsulta = new Date().toLocaleDateString("sv-SE");

    const [habitoPorDia] = await connection.query(
      `
      SELECT 
        BIN_TO_UUID(h.id) AS id, 
        BIN_TO_UUID(h.usuario_id) AS usuario_id,
        h.title,
        h.lugar,
        h.meta_objetivo,
        h.unidad_medida,
        h.dias_semana,
        h.es_cuantificable,
        -- Estado del historial para el día especificado:
        COALESCE(hh.completado, FALSE) AS completado,
        COALESCE(hh.progreso_actual, 0) AS progreso_actual
      FROM habitos h
      LEFT JOIN historial_habitos hh 
             ON h.id = hh.habito_id 
            AND hh.fecha = ?
      WHERE h.usuario_id = UUID_TO_BIN(?) 
        AND FIND_IN_SET(?, h.dias_semana) > 0;
    `,
      [fechaConsulta, idUser, dia],
    );

    return habitoPorDia;
  }

  static async createHistorial({ input }) {
    const { idUser, habito_id, fecha, completado, progreso_actual } = input;
    try {
      // Obtenemos primero la meta_objetivo de este hábito
      const [habitos] = await connection.query(
        `SELECT meta_objetivo FROM habitos WHERE id = UUID_TO_BIN(?);`,
        [habito_id],
      );

      const metaObjetivo = habitos[0]?.meta_objetivo || 0;

      await connection.query(
        `INSERT INTO historial_habitos (habito_id, fecha, progreso_actual, completado) 
         VALUES (
            UUID_TO_BIN(?), 
            ?, 
            ?, 
            IF(? >= ?, 1, 0) -- Evaluamos si se completó desde el primer INSERT
         ) 
         ON DUPLICATE KEY UPDATE 
            progreso_actual = progreso_actual + VALUES(progreso_actual), 
            completado = IF(progreso_actual >= ?, 1, 0);`,
        [
          habito_id,
          fecha,
          progreso_actual,
          progreso_actual,
          metaObjetivo, // Variables para el IF del INSERT
          metaObjetivo, // Variable para el IF del UPDATE
        ],
      );

      // 2. Consultar el registro insertado/actualizado
      const [filas] = await connection.query(
        `SELECT id, 
              BIN_TO_UUID(habito_id) AS habito_id, 
              fecha, 
              progreso_actual, 
              completado 
       FROM historial_habitos 
       WHERE habito_id = UUID_TO_BIN(?) AND fecha = ?;`,
        [habito_id, fecha],
      );

      // Retorna la primera fila encontrada
      return filas[0];
    } catch (e) {
      // puede enviar informacion sencible por lo cual hay que saberlo manejar
      console.error("Detalle del error en MySQL:", e);
      throw new Error("error al craer historial");
    }
  }

  static async createHabito({ input }) {
    const {
      idUser,
      title,
      fecha_inicio,
      lugar,
      nota,
      cuantificable,
      meta_objetivo,
      unidad_medida,
      dias_semana,
    } = input;

    const diasParaGuardar = dias_semana || null;
    const notaTratada = nota ?? null;
    const cuantificableNumero = cuantificable ? 1 : 0;

    const metaFinal = meta_objetivo ?? null; // En lugar de ?? null
    const unidadFinal = unidad_medida ?? null; // En lugar de ?? check

    const [uuidResult] = await connection.query("SELECT UUID() uuid");
    const [{ uuid }] = uuidResult;

    try {
      await connection.query(
        "INSERT INTO habitos (id, usuario_id, title, nota, lugar, fecha_inicio, es_cuantificable, meta_objetivo, unidad_medida, dias_semana) VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),?,?,?,?,?,?,?,?);",
        [
          uuid,
          idUser,
          title,
          notaTratada,
          lugar,
          fecha_inicio,
          cuantificableNumero,
          metaFinal,
          unidadFinal,
          diasParaGuardar,
        ],
      );
    } catch (e) {
      // puede enviar informacion sencible por lo cual hay que saberlo manejar
      console.error("Detalle del error en MySQL:", e);
      throw new Error("error al craer habito");
    }

    const habitoCreado = await connection.query(
      "SELECT *, BIN_TO_UUID(id) FROM habitos WHERE id = UUID_TO_BIN(?)",
      [uuid],
    );

    console.log(habitoCreado[0]);
    // return habitoCreado[0];
    return habitoCreado[0][0];
  }

  static async updateHabitos({ id, input }) {
    const mapper = {
      title: "title",
      fecha_inicio: "fecha_inicio",
      lugar: "lugar",
      nota: "nota",
      cuantificable: "es_cuantificable",
      meta_objetivo: "meta_objetivo",
      unidad_medida: "unidad_medida",
      dias_semana: "dias_semana",
    };

    // 2. Creamos un nuevo objeto limpio con los nombres de la DB
    const dbInput = {};

    for (const key in input) {
      const dbKey = mapper[key]; // Buscamos la traducción
      if (dbKey) {
        dbInput[dbKey] = input[key]; // Asignamos el valor al nombre de la DB
      }
    }

    const fields = Object.keys(dbInput);
    if (fields.length === 0) return false;

    const queryString = fields.map((field) => `${field} = ?`).join(", ");
    const values = Object.values(dbInput);

    try {
      const [result] = await connection.query(
        `UPDATE habitos SET ${queryString} WHERE id = UUID_TO_BIN(?);`,
        [...values, id],
      );

      if (result.affectedRows === 0) return false;

      const [habitos] = await connection.query(
        "SELECT *, BIN_TO_UUID(id) as id FROM habitos WHERE id = UUID_TO_BIN(?);",
        [id],
      );
      return habitos[0];
    } catch (e) {
      console.error(e);
      throw new Error("Error al actualizar el habito");
    }
  }

  static async deteleHabitos({ id }) {
    if (id) {
      const [result] = await connection.query(
        "DELETE FROM habitos WHERE id = UUID_TO_BIN(?);",
        [id],
      );

      if (result.affectedRows === 0) {
        throw new Error("habito no encontrado");
      }

      return { message: "habito eliminado con éxito" };
    }

    return false;
  }
}
