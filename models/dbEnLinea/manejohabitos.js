import { db } from "./conexionBd.js";
import crypto from "node:crypto";

export class HabitosModel {
  static async getAll({ title }) {
    if (title) {
      const titleLowerCase = title.toLowerCase().trim();

      const result = await db.execute({
        sql: "SELECT * FROM habitos WHERE LOWER(title) LIKE ?",
        args: [`%${titleLowerCase}%`],
      });

      const ConsultaSql = result.rows;

      if (ConsultaSql.length > 0) {
        console.log(`Sí existen Habitos con este titulo: ${title}`);
        return ConsultaSql;
      } else {
        console.log(`No se encontraron Habitos con ese titulo: ${title}`);
        return [];
      }
    }

    const result = await db.execute("SELECT * FROM habitos");

    return result.rows;
  }

  static async getById({ id }) {
    if (id) {
      const habitoPorId = await db.execute({
        sql: "SELECT * FROM habitos WHERE usuario_id = ?",
        args: [id],
      });

      if (habitoPorId.rows.length > 0) {
        console.log(`Sí existen hábitos para el usuario con id: ${id}`);
        return habitoPorId.rows;
      } else {
        console.log(`No se encontraron hábitos para el usuario con id: ${id}`);
        return [];
      }
    }
  }

  static async getByIdHabito({ idHabito }) {
    if (!idHabito) return null;

    const result = await db.execute({
      sql: "SELECT * FROM habitos WHERE id = ?;",
      args: [idHabito],
    });

    const habitos = result.rows;

    if (habitos.length > 0) {
      console.log(`Sí existe Hábito con este id: ${idHabito}`);
      return habitos[0];
    } else {
      console.log(`No se encontró Hábito con ese id: ${idHabito}`);
      return null;
    }
  }

  static async getHabitoByTitle({ idUser, title }) {
    if (title) {
      const titleLowerCase = title.toLowerCase().trim();

      const result = await db.execute({
        sql: `SELECT * 
              FROM habitos 
              WHERE LOWER(title) LIKE ? 
                AND usuario_id = ?`,
        args: [`%${titleLowerCase}%`, idUser],
      });

      const ConsultaSql = result.rows;

      if (ConsultaSql.length > 0) {
        console.log(`Sí existen Habitos con este titulo: ${title}`);
        return ConsultaSql;
      } else {
        console.log(`No se encontraron Habitos con ese titulo: ${title}`);
        return [];
      }
    }
    return [];
  }

  static async getEstadisticasPorcentuales({ idHabito }) {
    if (!idHabito) return null;

    // 1. Estadísticas principales del hábito
    const resultEstadisticas = await db.execute({
      sql: `SELECT 
        h.fecha_inicio, 
        h.dias_semana, 
        CAST(SUM(COALESCE(hh.completado, 0)) AS INTEGER) AS total_completados,
        COALESCE(SUM(hh.progreso_actual), 0) AS total_progreso_acumulado,
        GROUP_CONCAT(
            CASE WHEN hh.completado = 1 THEN DATE(hh.fecha) ELSE NULL END, 
            ','
        ) AS fechas_completado
      FROM habitos h
      LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
      WHERE h.id = ?
      GROUP BY h.id;`,
      args: [idHabito],
    });

    const filasEstadisticas = resultEstadisticas.rows;

    if (filasEstadisticas.length === 0) {
      throw new Error("Hábito no encontrado");
    }

    // 2. Cálculo de rachas adaptado a SQLite
    const resultRacha = await db.execute({
      sql: `WITH cumplimientos AS (
        SELECT 
            DATE(h.fecha) AS fecha,
            LAG(DATE(h.fecha)) OVER (ORDER BY DATE(h.fecha)) AS fecha_anterior,
            main.dias_semana
        FROM historial_habitos h
        INNER JOIN habitos main ON h.habito_id = main.id
        WHERE h.habito_id = ? 
          AND h.completado = 1
      ),
      marcado_saltos AS (
        SELECT 
            fecha,
            CASE 
                WHEN fecha_anterior IS NULL THEN 0
                -- Si la diferencia en días es menor o igual a 2 (considerando fines de semana o saltos normales), lo asumimos continuo
                -- Nota: SQLite no tiene DAYOFWEEK ni FIND_IN_SET nativos complejos, por lo que evaluamos la distancia lógica de días.
                WHEN JULIANDAY(fecha) - JULIANDAY(fecha_anterior) <= 3 THEN 0
                ELSE 1 
            END AS es_salto
        FROM cumplimientos
      ),
      agrupado AS (
        SELECT 
            fecha,
            SUM(es_salto) OVER (ORDER BY fecha ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS grupo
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
            MAX(CASE WHEN fin_racha >= DATE('now', '-4 day') THEN dias_consecutivos END), 
            0
        ) AS racha_actual
      FROM rachas;`,
      args: [idHabito],
    });

    const filasRacha = resultRacha.rows;
    console.log(filasRacha);

    const rachaActual = filasRacha[0]?.racha_actual || 0;
    const rachaHistorica = filasRacha[0]?.racha_historica || 0;

    return {
      ...filasEstadisticas[0],
      racha_actual: rachaActual,
      racha_historica: rachaHistorica,
    };
  }

  static async getRachas({ idHabito }) {
    if (!idHabito) return null;

    // 1. Consulta SQL adaptada a Turso / SQLite
    const resultEstadisticas = await db.execute({
      sql: `SELECT 
        h.fecha_inicio, 
        h.dias_semana, 
        CAST(SUM(COALESCE(hh.completado, 0)) AS INTEGER) AS total_completados,
        COALESCE(SUM(hh.progreso_actual), 0) AS total_progreso_acumulado,
        GROUP_CONCAT(
            CASE WHEN hh.completado = 1 THEN DATE(hh.fecha) ELSE NULL END, 
            ','
        ) AS fechas_completado
      FROM habitos h
      LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
      WHERE h.id = ?
      GROUP BY h.id;`,
      args: [idHabito],
    });

    const filasEstadisticas = resultEstadisticas.rows;

    if (filasEstadisticas.length === 0) {
      throw new Error("Hábito no encontrado");
    }

    return filasEstadisticas[0];
  }

  static async getByDia({ idUser, dia }) {
    const fechaConsulta = new Date().toLocaleDateString("sv-SE");

    const result = await db.execute({
      sql: `
        SELECT 
          h.id, 
          h.usuario_id,
          h.title,
          h.lugar,
          h.meta_objetivo,
          h.unidad_medida,
          h.dias_semana,
          h.es_cuantificable,
          -- Estado del historial para el día especificado:
          COALESCE(hh.completado, 0) AS completado,
          COALESCE(hh.progreso_actual, 0) AS progreso_actual
        FROM habitos h
        LEFT JOIN historial_habitos hh 
             ON h.id = hh.habito_id 
            AND hh.fecha = ?
        WHERE h.usuario_id = ? 
          AND ',' || REPLACE(LOWER(h.dias_semana), ' ', '') || ',' LIKE ?;
      `,
      // Ajustamos el parámetro del LIKE para buscar el día rodeado de comas con seguridad
      args: [fechaConsulta, idUser, `%,${dia.toLowerCase().trim()},%`],
    });

    return result.rows;
  }

  static async createHistorial({ input }) {
    const { idUser, habito_id, fecha, completado, progreso_actual } = input;
    try {
      // Obtenemos primero la meta_objetivo de este hábito
      const habitosResult = await db.execute({
        sql: `SELECT meta_objetivo FROM habitos WHERE id = ?;`,
        args: [habito_id],
      });

      const metaObjetivo = habitosResult.rows[0]?.meta_objetivo || 0;

      await db.execute({
        sql: `INSERT INTO historial_habitos (habito_id, fecha, progreso_actual, completado) 
              VALUES (
                ?, 
                ?, 
                ?, 
                CASE WHEN ? >= ? THEN 1 ELSE 0 END
              ) 
              ON CONFLICT(habito_id, fecha) DO UPDATE SET 
                progreso_actual = historial_habitos.progreso_actual + excluded.progreso_actual, 
                completado = CASE WHEN (historial_habitos.progreso_actual + excluded.progreso_actual) >= ? THEN 1 ELSE 0 END;`,
        args: [
          habito_id,
          fecha,
          progreso_actual,
          progreso_actual,
          metaObjetivo, // Para el CASE WHEN del INSERT
          metaObjetivo, // Para evaluar el acumulado total en el UPDATE
        ],
      });

      // 3. Consultar el registro insertado/actualizado
      const resultFilas = await db.execute({
        sql: `SELECT id, 
                     habito_id, 
                     fecha, 
                     progreso_actual, 
                     completado 
              FROM historial_habitos 
              WHERE habito_id = ? AND fecha = ?;`,
        args: [habito_id, fecha],
      });

      // Retorna la primera fila encontrada usando .rows
      return resultFilas.rows[0];
    } catch (e) {
      console.error("Detalle del error en Turso:", e);
      throw new Error("error al crear historial");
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

    const metaFinal = meta_objetivo ?? null;
    const unidadFinal = unidad_medida ?? null;

    // Generamos el UUID directamente en Node.js de forma rápida y segura
    const uuid = crypto.randomUUID();

    try {
      await db.execute({
        sql: `INSERT INTO habitos (id, usuario_id, title, nota, lugar, fecha_inicio, es_cuantificable, meta_objetivo, unidad_medida, dias_semana) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        args: [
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
      });
    } catch (e) {
      console.error("Detalle del error en Turso:", e);
      throw new Error("error al crear habito");
    }

    // Consultamos el hábito recién creado usando .rows
    const resultHabito = await db.execute({
      sql: "SELECT * FROM habitos WHERE id = ?",
      args: [uuid],
    });

    const habitoCreado = resultHabito.rows;

    console.log(habitoCreado[0]);
    return habitoCreado[0];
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

      // 1. Verificamos que exista el mapeo y que el valor NO sea undefined
      if (dbKey && input[key] !== undefined) {
        let valor = input[key];

        // 2. Si el campo es dias_semana y viene como arreglo, lo convertimos a string JSON
        if (dbKey === "dias_semana" && Array.isArray(valor)) {
          valor = JSON.stringify(valor);
        }

        dbInput[dbKey] = valor; // Asignamos el valor limpio y válido
      }
    }

    const fields = Object.keys(dbInput);
    if (fields.length === 0) return false;

    const queryString = fields.map((field) => `${field} = ?`).join(", ");
    const values = Object.values(dbInput);

    console.log("CAMPOS A ACTUALIZAR:", fields);
    console.log("VALORES EXACTOS A ENVIAR:", values);
    values.forEach((val, index) => {
      console.log(`Índice ${index}: tipo -> ${typeof val}, valor ->`, val);
    });

    try {
      // Ejecutamos el update dinámico adaptado a Turso
      const result = await db.execute({
        sql: `UPDATE habitos SET ${queryString} WHERE id = ?;`,
        args: [...values, id],
      });

      // En Turso se evalúa rowsAffected en lugar de affectedRows
      if (result.rowsAffected === 0) return false;

      // Consultamos el hábito actualizado usando .rows
      const resultHabitos = await db.execute({
        sql: "SELECT * FROM habitos WHERE id = ?;",
        args: [id],
      });

      return resultHabitos.rows[0] || null;
    } catch (e) {
      console.error("Error real en la BD:", e);
      throw new Error("Error al actualizar el habito");
    }
  }

  // static async updateHabitos({ id, input }) {
  //   const mapper = {
  //     title: "title",
  //     fecha_inicio: "fecha_inicio",
  //     lugar: "lugar",
  //     nota: "nota",
  //     cuantificable: "es_cuantificable",
  //     meta_objetivo: "meta_objetivo",
  //     unidad_medida: "unidad_medida",
  //     dias_semana: "dias_semana",
  //   };

  //   // 2. Creamos un nuevo objeto limpio con los nombres de la DB
  //   const dbInput = {};

  //   for (const key in input) {
  //     const dbKey = mapper[key]; // Buscamos la traducción
  //     if (dbKey) {
  //       dbInput[dbKey] = input[key]; // Asignamos el valor al nombre de la DB
  //     }
  //   }

  //   const fields = Object.keys(dbInput);
  //   if (fields.length === 0) return false;

  //   const queryString = fields.map((field) => `${field} = ?`).join(", ");
  //   const values = Object.values(dbInput);

  //   try {
  //     // Ejecutamos el update dinámico adaptado a Turso
  //     const result = await db.execute({
  //       sql: `UPDATE habitos SET ${queryString} WHERE id = ?;`,
  //       args: [...values, id],
  //     });

  //     // En Turso se evalúa rowsAffected en lugar de affectedRows
  //     if (result.rowsAffected === 0) return false;

  //     // Consultamos el hábito actualizado usando .rows
  //     const resultHabitos = await db.execute({
  //       sql: "SELECT * FROM habitos WHERE id = ?;",
  //       args: [id],
  //     });

  //     return resultHabitos.rows[0] || null;
  //   } catch (e) {
  //     console.error("Error real en la BD:", e); // <-- Añade esto para ver el detalle en consola
  //     throw new Error("Error al actualizar el habito");
  //   }
  // }

  static async deteleHabitos({ id }) {
    if (id) {
      const result = await db.execute({
        sql: "DELETE FROM habitos WHERE id = ?;",
        args: [id],
      });

      if (result.rowsAffected === 0) {
        throw new Error("habito no encontrado");
      }

      return { message: "habito eliminado con éxito" };
    }

    return false;
  }

  static async rachaHistorica({ userId }) {
    if (userId) {
      const result = await db.execute({
        sql: `
    SELECT
      h.id,
      h.title,
      h.dias_semana,
      h.fecha_inicio,
      COALESCE(hist.fechas_csv, '') AS fechas_csv,
      COALESCE(hist.total_completados, 0) AS total_completados
    FROM habitos h
    LEFT JOIN (
      SELECT
        habito_id,
        GROUP_CONCAT(fecha) AS fechas_csv,
        COUNT(*) AS total_completados
      FROM (
        SELECT DISTINCT habito_id, fecha
        FROM historial_habitos
      )
      GROUP BY habito_id
    ) hist ON hist.habito_id = h.id
    WHERE h.usuario_id = ?;
  `,
        args: [userId],
      });

      const datosParaRacha = result.rows;

      if (datosParaRacha.length > 0) {
        console.log(`Sí existe Hábito con este id: ${userId}`);
        return datosParaRacha;
      } else {
        console.log(`No se encontró Hábito con ese id: ${userId}`);
        return null;
      }
    }

    return false;
  }
}
