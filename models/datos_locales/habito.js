import habitos from "../../datosHabitos/repositorioHabitos.json" with { type: "json" };
import crypto from "node:crypto"; // Módulo nativo de Node.js para generar IDs

export class HabitosModel {
  static async getAll({ title }) {
    let habitosFiltrados = habitos;
    if (title) {
      const lowerCaseTitle = title.toLowerCase().trim(); // .trim() borra espacios fantasmas

      // Filtramos el array original
      const habitosFiltrados = habitos.filter((habito) =>
        habito.title.toLowerCase().includes(lowerCaseTitle),
      );
    }

    return habitosFiltrados;
  }

  static async getById({ id }) {
    if (id) {
      const habitosPorId = habitos.find((habito) => habito.id === id);
      return habitosPorId;
    } else {
      return { mensaje: "error no existe el id" };
    }
  }

  static async createHabito({ input }) {
    const newHabito = {
      id: crypto.randomUUID(),
      ...input,
    };

    habitos.push(newHabito);
    return newHabito;
  }

  static async updateHabitos({ id, input }) {
    const habitoIndex = habitos.findIndex((habito) => habito.id === id);

    if (habitoIndex === -1) return false;

    habitos[habitoIndex] = {
      ...habitos[habitoIndex],
      ...input,
    };

    return habitos[habitoIndex];
  }

  static async deteleHabitos({ id }) {
    const habitoIndex = habitos.findIndex((habito) => habito.id === id);

    if (habitoIndex === -1) return false;

    habitos.splice(habitoIndex, 1);
    return true;
  }
}
