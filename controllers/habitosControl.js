import {
  validarParcialHbts,
  validarSchemaHabitos,
} from "../validaciones/validacionTotal.js";
import { validarHistorial } from "../validaciones/validacionHistorial.js";
import { calcularDiasEsperados } from "../validaciones/calculoDeDias.js";
import { calcularRachasJS } from "../validaciones/calculosRachas.js";

export class HabitosControllers {
  constructor({ habitoModel }) {
    this.habitoModel = habitoModel;
  }

  getAll = async (req, res) => {
    const { title } = req.query;
    const habitos = await this.habitoModel.getAll({ title });
    res.json(habitos);
  };

  getHabitosPorDia = async (req, res) => {
    const { idUser, dia } = req.query;

    if (!idUser) {
      return res.status(400).json({ error: "El idUser es obligatorio" });
    }

    if (dia) {
      // Busca hábitos de ese usuario para un día específico
      const habitosFiltradosDias = await this.habitoModel.getByDia({
        idUser,
        dia,
      });
      return res.json(habitosFiltradosDias);
    }
  };

  getById = async (req, res) => {
    const { id } = req.params;

    console.log("este es el id para trael la tabla habitos", id);

    const habitos = await this.habitoModel.getById({ id });
    if (habitos) return res.json(habitos);
    res.status(404).json({ mensaje: "habito no encontrado" });
  };

  getByIdHabito = async (req, res) => {
    const { idHabito } = req.params;
    const habitos = await this.habitoModel.getByIdHabito({ idHabito });
    if (habitos) return res.json(habitos);
    res
      .status(404)
      .json({ mensaje: "habito no encontrado desde el controlador" });
  };

  getHabitoTitle = async (req, res) => {
    const { idUser } = req.params;
    const resultValidation = validarParcialHbts(req.body);

    if (resultValidation.error) {
      return res
        .status(400)
        .json({ error: JSON.parse(resultValidation.error.message) });
    }

    const { title } = resultValidation.data;

    console.log("bueno esto es lo que se va a filtrar", title);

    const consultaDeBusqueda = await this.habitoModel.getHabitoByTitle({
      idUser,
      title,
    });
    if (consultaDeBusqueda) return res.json(consultaDeBusqueda);
    res
      .status(404)
      .json({ mensaje: "habito no encontrado desde el controlador" });
  };

  getPorcentajesHbts = async (req, res) => {
    const { idHabito } = req.params;

    const dias_totalCompletado =
      await this.habitoModel.getEstadisticasPorcentuales({ idHabito });

    const {
      fecha_inicio,
      dias_semana,
      total_completados,
      total_progreso_acumulado,
      fechas_completado,
      racha_actual,
      racha_historica,
    } = dias_totalCompletado;

    const diasEsperados = calcularDiasEsperados(fecha_inicio, dias_semana);

    // 3. Calcular la tasa porcentaje de forma segura (evitando división por cero)
    let tasaPorcentaje = 0;
    if (diasEsperados > 0) {
      tasaPorcentaje = Number(
        ((total_completados / diasEsperados) * 100).toFixed(2),
      );

      // Si por algún desajuste supera el 100%, lo topamos a 100%
      if (tasaPorcentaje > 100) tasaPorcentaje = 100;
    }

    return res.status(200).json({
      dias_esperados: diasEsperados,
      total_completados: total_completados || 0,
      tasa_porcentaje: tasaPorcentaje,
      total_progreso_acumulado: total_progreso_acumulado,
      fechas_completado: fechas_completado,
      racha_actual: racha_actual,
      racha_historica: racha_historica,
    });
  };

  createHistorialNew = async (req, res) => {
    const result = validarHistorial(req.body);
    if (result.error) {
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }
    const nuevoHistorialEnHabito = await this.habitoModel.createHistorial({
      input: result.data,
    });

    res.status(201).json(nuevoHistorialEnHabito);
  };

  getByIdHabitoHistoricos = async (req, res) => {
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    const rachaHistoricaDeUsuario = await this.habitoModel.rachaHistorica({
      userId: userId,
    });

    res.status(201).json(rachaHistoricaDeUsuario);
  };

  create = async (req, res) => {
    const result = validarSchemaHabitos(req.body);
    if (result.error) {
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }
    const nuevoHabito = await this.habitoModel.createHabito({
      input: result.data,
    });

    res.status(201).json(nuevoHabito);
  };

  update = async (req, res) => {
    const result = validarSchemaHabitos(req.body);

    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    const { id } = req.params;
    const updateHabito = await this.habitoModel.updateHabitos({
      id,
      input: result.data,
    });

    if (updateHabito === false) {
      return res.status(404).json({ message: "habito no found" });
    }

    // ✅ RESPUESTA EXITOSA: Devuelve el hábito actualizado
    return res.status(200).json(updateHabito);
  };

  delete = async (req, res) => {
    const { id } = req.params;
    const result = await this.habitoModel.deteleHabitos({ id });

    if (result === false) {
      return res.status(404).json({ message: "habito no found" });
    }

    return res.json({ message: "habito delete" });
  };

  getCalculoRachas = async (req, res) => {
    const { idHabito } = req.params;

    const diasRachasCalculadas = await this.habitoModel.getRachas({
      idHabito,
    });

    const habito = diasRachasCalculadas;

    // 2. Calculamos rachas, días hábiles y porcentaje en JS
    const {
      rachaActual,
      rachaHistorica,
      diasHabilesTrascurridos,
      porcentajeCompletado,
    } = calcularRachasJS(
      habito.dias_semana,
      habito.fechas_completado ? habito.fechas_completado.split(",") : [],
      habito.fecha_inicio,
      habito.total_completados,
    );

    res.json({
      ...habito,
      racha_actual: rachaActual,
      racha_historica: rachaHistorica,
      dias_habiles_trascurridos: diasHabilesTrascurridos,
      porcentaje_completado: porcentajeCompletado,
    });

    // res.json(diasRachasCalculadas);
  };
}
