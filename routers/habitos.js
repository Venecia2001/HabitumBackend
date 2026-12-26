import { Router } from "express";
import { HabitosControllers } from "../controllers/habitosControl.js";

export const createHabitosRouter = ({ habitoModel }) => {
  const habitosRouter = Router();

  const habitosControllers = new HabitosControllers({ habitoModel });

  habitosRouter.get("/", habitosControllers.getAll);

  habitosRouter.get("/por-dia", habitosControllers.getHabitosPorDia);

  habitosRouter.get("/:id", habitosControllers.getById);

  habitosRouter.get("/uuidHabito/:idHabito", habitosControllers.getByIdHabito);

  habitosRouter.get(
    "/habitosHistoricos/:userId",
    habitosControllers.getByIdHabitoHistoricos,
  );

  habitosRouter.post("/searchTitle/:idUser", habitosControllers.getHabitoTitle);

  habitosRouter.get(
    "/porcentajes/:idHabito",
    habitosControllers.getPorcentajesHbts,
  );

  habitosRouter.get(
    "/calculoRacha/:idHabito",
    habitosControllers.getCalculoRachas,
  );

  habitosRouter.post("/historial", habitosControllers.createHistorialNew);

  habitosRouter.post("/", habitosControllers.create);

  habitosRouter.patch("/:id", habitosControllers.update);

  habitosRouter.delete("/:id", habitosControllers.delete);

  return habitosRouter;
};
