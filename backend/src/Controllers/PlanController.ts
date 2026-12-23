import type { Request, Response } from "express";
import { Machine, Codes } from "../Models/Index";
import { Plans } from "../Models/Plan";
import { Smhcas } from "../Models/Smhcas";
import XLSX from "xlsx";
import { Op, QueryTypes, Sequelize } from "sequelize";
import { DBConfig, TenantConnection } from "../config/TenantConnection";
import { decrypt } from "../Utils/crypto";
import { normalizes, withTimeout } from "../Utils/Gnr";
import { formatDateUTCFromDate } from "../Utils/GetTimeZone";
import { TimePlanAction } from "../Models/HourByHour/MachineTimePlanAction";

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

type ExcelRow = {
  excelRow: number;
  [key: string]: unknown;
};

type DayKey = Extract<keyof Plans, `d${number}`>;
type DailyValues = Partial<Record<DayKey, number>>;
type NormalizedPlan = DailyValues & {
  excelRow: number;
  machine: string;
  Capacity: number;
  Line: string;
  Program: string;
  Shift: string;
  PartNumber: string;
  Customer: string;
  LevenDesign: string;
  Shortpart: string;
  Kmh: number;
};
type PlanUpdate = DailyValues & Pick<NormalizedPlan, "Line" | "Program" | "Capacity" | "Kmh">;
type CombinedPlan = DailyValues & Pick<Plans,
  "id" | "machine" | "Capacity" | "Line" | "Program" | "Shift" |
  "PartNumber" | "Customer" | "LevenDesign" | "Shortpart" | "Kmh"
>;

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}

function normalizeNumber(
  value: unknown,
  defaultValue = 0,
  excelRow?: number,
  columnName?: string,
): number {
  if (value === null || value === undefined) {
    return defaultValue;
  }

  const text = String(value).trim().replace(",", ".");

  if (text === "") {
    return defaultValue;
  }

  const numericValue = Number(text);

  if (!Number.isFinite(numericValue)) {
    const location =
      excelRow !== undefined
        ? ` en la fila ${excelRow}, columna ${columnName ?? "desconocida"}`
        : "";

    throw new Error(`Valor numérico inválido: "${text}"${location}`);
  }

  return numericValue;
}

function normalizeDecimal(
  value: unknown,
  decimals = 4,
  excelRow?: number,
  columnName?: string,
): number {
  const number = normalizeNumber(value, 0, excelRow, columnName);

  return Number(number.toFixed(decimals));
}

function normalizeInteger(
  value: unknown,
  excelRow?: number,
  columnName?: string,
): number {
  return Math.trunc(normalizeNumber(value, 0, excelRow, columnName));
}

function normalizeShift(value: unknown): string {
  return normalizeText(value).charAt(0);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocurrió un error inesperado.";
}

function getMonthRange(fecha: string) {
  const [year, month] = fecha.split("-").map(Number);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    throw new Error("La fecha proporcionada no es válida.");
  }

  const dt = new Date(year, month - 1, 2);

  const inicioSiguienteMes = new Date(year, month, 1);

  const insert = new Date(dt);
  insert.setDate(insert.getDate() + 1);

  return {
    dt,
    inicioSiguienteMes,
    insert,
  };
}

function buildPlanKey(
  machine: unknown,
  shift: unknown,
  partNumber: unknown,
  customer: unknown,
  levelDesign: unknown,
  shortPart: unknown,
): string {
  return JSON.stringify([
    normalizeText(machine),
    normalizeShift(shift),
    normalizeText(partNumber),
    normalizeText(customer),
    normalizeText(levelDesign),
    normalizeText(shortPart),
  ]);
}

// ============================================================
// CONTROLADOR
// ============================================================

export class PlanController {
  // ==========================================================
  // CONSULTAR PLANES
  // ==========================================================

  static Index = async (req: Request, res: Response) => {
    try {
      const fecha = req.body?.fecha || req.query?.fecha;

      if (typeof fecha !== "string") {
        return res.status(400).json({
          error: "Debe proporcionar una fecha válida.",
        });
      }

      const { dt, inicioSiguienteMes } = getMonthRange(fecha);

      const whereMachine: { status: boolean; PlantId?: number } = {
        status: true,
      };

      if (req.User.PlantId != null) {
        whereMachine.PlantId = req.User.PlantId;
      }

      const machineRows = await Machine.findAll({
        where: whereMachine,
      });

      const machines = machineRows.map((row) => row.machineCode);

      const plan = await Plans.findAll({
        where: {
          createdAt: {
            [Op.gte]: dt,
            [Op.lt]: inicioSiguienteMes,
          },
          machine: {
            [Op.in]: machines,
          },
        },
      });

      return res.json(plan);
    } catch (error: unknown) {
      console.error("Error al consultar planes:", error);

      return res.status(500).json({
        error: getErrorMessage(error),
      });
    }
  };

  // ==========================================================
  // CARGAR PLAN DESDE EXCEL
  // ==========================================================

  static Plan = async (req: Request, res: Response) => {
    try {
      // ------------------------------------------------------
      // 1. VALIDAR ARCHIVO Y FECHA
      // ------------------------------------------------------

      if (!req.file?.buffer) {
        return res.status(400).json({
          error: "Debe seleccionar un archivo Excel.",
        });
      }

      const { fecha } = req.body;

      if (typeof fecha !== "string") {
        return res.status(400).json({
          error: "Debe proporcionar una fecha válida.",
        });
      }

      const { dt, inicioSiguienteMes, insert } = getMonthRange(fecha);

      // ------------------------------------------------------
      // 2. OBTENER MÁQUINAS AUTORIZADAS
      // ------------------------------------------------------

      const whereMachine: { status: boolean; PlantId?: number } = {
        status: true,
      };

      if (req.User.PlantId != null) {
        whereMachine.PlantId = req.User.PlantId;
      }

      const machineRows = await Machine.findAll({
        where: whereMachine,
      });

      const machines = new Set(
        machineRows.map((row) => normalizeText(row.machineCode)),
      );

      // ------------------------------------------------------
      // 3. LEER ARCHIVO EXCEL
      // ------------------------------------------------------

      const workbook = XLSX.read(req.file.buffer, {
        type: "buffer",
      });

      const sheetName = workbook.SheetNames[0];

      if (!sheetName) {
        return res.status(400).json({
          error: "El archivo no contiene hojas.",
        });
      }

      const sheet = workbook.Sheets[sheetName];

      const datos = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
        blankrows: false,
      });

      const resultado: ExcelRow[] = [];

      // Los datos comienzan en la fila 7 del Excel.

      for (let i = 6; i < datos.length; i++) {
        const filaActual = datos[i] ?? [];

        const registro: ExcelRow = {
          excelRow: i + 1,
        };

        for (let j = 0; j <= 40; j++) {
          registro[`col${j}`] = filaActual[j] ?? "";
        }

        const tieneDatos = Array.from(
          { length: 41 },
          (_, index) => normalizeText(registro[`col${index}`]) !== "",
        ).some(Boolean);

        if (tieneDatos) {
          resultado.push(registro);
        }
      }

      if (resultado.length === 0) {
        return res.status(400).json({
          error: "El archivo no contiene registros.",
        });
      }

      // ------------------------------------------------------
      // 4. VALIDAR SHORTPART OBLIGATORIO
      // ------------------------------------------------------

      const filasSinShortPart = resultado
        .filter((row) => normalizeText(row.col8) === "")
        .map((row) => row.excelRow);

      if (filasSinShortPart.length > 0) {
        return res.status(400).json({
          error:
            "ShortPart es obligatorio. " +
            "Está vacío en las filas: " +
            filasSinShortPart.join(", "),
        });
      }

      // ------------------------------------------------------
      // 5. VALIDAR Y NORMALIZAR REGISTROS
      // ------------------------------------------------------

      const registrosNormalizados: NormalizedPlan[] = [];

      for (const row of resultado) {
        const machine = normalizeText(row.col0);
        const shortPart = normalizeText(row.col8);
        const shift = normalizeShift(row.col4);

        // Solo se procesan máquinas autorizadas.

        if (!machines.has(machine)) {
          console.warn(
            `Fila ${row.excelRow}: máquina ${machine} no autorizada o inactiva.`,
          );

          continue;
        }

        if (!machine) {
          throw new Error(`Código de máquina vacío en fila ${row.excelRow}.`);
        }

        if (!shortPart) {
          throw new Error(`ShortPart vacío en fila ${row.excelRow}.`);
        }

        if (shift !== "1" && shift !== "2") {
          throw new Error(
            `Turno inválido en fila ${row.excelRow}: ${row.col4}`,
          );
        }

        const dailyValues: DailyValues = {};

        for (let day = 1; day <= 31; day++) {
          dailyValues[`d${day}` as DayKey] = normalizeInteger(
            row[`col${day + 9}`],
            row.excelRow,
            `Día ${day}`,
          );
        }

        const registro = {
          excelRow: row.excelRow,

          machine,

          Capacity: normalizeDecimal(row.col1, 4, row.excelRow, "Capacity"),

          Line: normalizeText(row.col2),

          Program: normalizeText(row.col3),

          Shift: shift,

          PartNumber: normalizeText(row.col5),

          Customer: normalizeText(row.col6),

          LevenDesign: normalizeText(row.col7),

          Shortpart: shortPart,

          Kmh: normalizeDecimal(row.col9, 4, row.excelRow, "KMH ASSY"),

          ...dailyValues,
        };

        registrosNormalizados.push(registro);
      }

      // ------------------------------------------------------
      // 6. PREPARAR SMHCAS
      // ------------------------------------------------------

      const smhcas = await Smhcas.findAll();

      const smhcasMap = new Map(
        smhcas.map((item) => [normalizeText(item.ShortPart), item]),
      );

      const nuevosSmhcas = new Map<
        string,
        {
          ShortPart: string;
          Kmh: number;
        }
      >();

      const actualizacionesSmhcas = new Map<
        string,
        {
          id: number;
          Kmh: number;
        }
      >();

      // Primero se comprueba todo el archivo.
      // No se modifica Smhcas durante esta validación.

      for (const row of registrosNormalizados) {
        const shortPart = row.Shortpart;
        const kmh = row.Kmh;

        const existente = smhcasMap.get(shortPart);

        if (!existente) {
          const pendiente = nuevosSmhcas.get(shortPart);

          if (!pendiente) {
            nuevosSmhcas.set(shortPart, {
              ShortPart: shortPart,
              Kmh: kmh,
            });
          } else if (pendiente.Kmh !== kmh) {
            throw new Error(
              `ShortPart ${shortPart} tiene diferentes valores KMH. ` +
                `Conflicto detectado en fila ${row.excelRow}.`,
            );
          }

          continue;
        }

        const kmhAnterior = normalizeDecimal(existente.Kmh, 4);

        const actualizacionPendiente = actualizacionesSmhcas.get(shortPart);

        if (actualizacionPendiente && actualizacionPendiente.Kmh !== kmh) {
          throw new Error(
            `ShortPart ${shortPart} tiene diferentes valores KMH ` +
              `en el archivo. Fila ${row.excelRow}.`,
          );
        }

        if (kmhAnterior !== kmh) {
          actualizacionesSmhcas.set(shortPart, {
            id: existente.id,
            Kmh: kmh,
          });
        }
      }

      // ------------------------------------------------------
      // 7. CONSULTAR PLANES EXISTENTES
      // ------------------------------------------------------

      const planesExistentes = await Plans.findAll({
        where: {
          createdAt: {
            [Op.gte]: dt,
            [Op.lt]: inicioSiguienteMes,
          },
          machine: {
            [Op.in]: Array.from(machines),
          },
        },
      });

      const planesMap = new Map<string, Plans>();

      for (const item of planesExistentes) {
        const key = buildPlanKey(
          item.machine,
          item.Shift,
          item.PartNumber,
          item.Customer,
          item.LevenDesign,
          item.Shortpart,
        );

        planesMap.set(key, item);
      }

      // ------------------------------------------------------
      // 8. PREPARAR PLANES NUEVOS Y ACTUALIZACIONES
      // ------------------------------------------------------

      const nuevosPlanes = new Map<string, Omit<NormalizedPlan, "excelRow"> & { createdAt: Date }>();

      const actualizacionesPlanes = new Map<
        string,
        {
          id: number;
          values: PlanUpdate;
        }
      >();

      for (const row of registrosNormalizados) {
        const key = buildPlanKey(
          row.machine,
          row.Shift,
          row.PartNumber,
          row.Customer,
          row.LevenDesign,
          row.Shortpart,
        );

        const values: PlanUpdate = {
          Line: row.Line,
          Program: row.Program,
          Capacity: row.Capacity,
          Kmh: row.Kmh,
        };

        for (let day = 1; day <= 31; day++) {
          values[`d${day}` as DayKey] = row[`d${day}` as DayKey];
        }

        const existingPlan = planesMap.get(key);

        if (!existingPlan) {
          if (nuevosPlanes.has(key)) {
            console.warn(
              `Fila ${row.excelRow}: plan duplicado dentro del Excel.`,
            );

            continue;
          }

          const { excelRow, ...planData } = row;

          nuevosPlanes.set(key, {
            ...planData,
            createdAt: insert,
          });

          continue;
        }

        let tieneCambios =
          normalizeText(existingPlan.Line) !== row.Line ||
          normalizeText(existingPlan.Program) !== row.Program ||
          normalizeDecimal(existingPlan.Capacity, 4) !== row.Capacity ||
          normalizeDecimal(existingPlan.Kmh, 4) !== row.Kmh;

        for (let day = 1; day <= 31; day++) {
          const oldValue = normalizeInteger(existingPlan[`d${day}` as DayKey]);

          const newValue = row[`d${day}` as DayKey];

          if (oldValue !== newValue) {
            tieneCambios = true;
          }
        }

        if (tieneCambios) {
          actualizacionesPlanes.set(key, {
            id: existingPlan.id,
            values,
          });
        }
      }

      // ------------------------------------------------------
      // 9. GUARDAR CAMBIOS
      // ------------------------------------------------------

      // Los datos ya están normalizados y validados.
      // Se ejecutan las operaciones dentro de una transacción.

      const sequelize = Plans.sequelize;

      if (!sequelize) {
        throw new Error(
          "No se encontró la conexión Sequelize del modelo Plans.",
        );
      }

      const transaction = await sequelize.transaction();

      try {
        // Actualizar Smhcas existentes.

        for (const item of actualizacionesSmhcas.values()) {
          await Smhcas.update(
            {
              Kmh: item.Kmh,
            },
            {
              where: {
                id: item.id,
              },
              transaction,
            },
          );
        }

        // Insertar nuevos Smhcas.

        if (nuevosSmhcas.size > 0) {
          await Smhcas.bulkCreate(Array.from(nuevosSmhcas.values()), {
            transaction,
          });
        }

        // Actualizar planes existentes.

        for (const item of actualizacionesPlanes.values()) {
          await Plans.update(item.values, {
            where: {
              id: item.id,
            },
            transaction,
            logging: false,
          });
        }

        // Insertar planes nuevos.

        if (nuevosPlanes.size > 0) {
          await Plans.bulkCreate(Array.from(nuevosPlanes.values()), {
            transaction,
            logging: false,
          });
        }

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // ------------------------------------------------------
      // 10. RESPUESTA
      // ------------------------------------------------------

      return res.status(200).json({
        message: "Plan cargado correctamente.",
        fecha,
        totalFilas: resultado.length,
        filasProcesadas: registrosNormalizados.length,
        nuevosPlanes: nuevosPlanes.size,
        planesActualizados: actualizacionesPlanes.size,
        nuevosShortParts: nuevosSmhcas.size,
        shortPartsActualizados: actualizacionesSmhcas.size,
      });
    } catch (error: unknown) {
      console.error("Error al cargar el plan:", error);

      const message = getErrorMessage(error);

      const validationError =
        message.includes("ShortPart") ||
        message.includes("inválido") ||
        message.includes("diferentes valores") ||
        message.includes("vacío");

      return res.status(validationError ? 400 : 500).json({
        error: message,
      });
    }
  };

  // ==========================================================
  // CREAR PLAN MANUAL
  // ==========================================================

  static PlanManual = async (req: Request, res: Response) => {
    try {
      const {
        fecha,
        Capacity,
        Shortpart,
        Kmh,
        machine,
        Line,
        Program,
        Shift,
        PartNumber,
        Customer,
        LevenDesign,
        ...days
      } = req.body;

      const shortPart = normalizeText(Shortpart);

      if (!shortPart) {
        return res.status(400).json({
          error: "ShortPart es obligatorio.",
        });
      }

      const { dt, inicioSiguienteMes, insert } = getMonthRange(fecha);

      const kmh = normalizeDecimal(Kmh, 4);

      const smhcas = await Smhcas.findOne({
        where: {
          ShortPart: shortPart,
        },
      });

      const sequelize = Plans.sequelize;

      if (!sequelize) {
        throw new Error("Conexión Sequelize no disponible.");
      }

      const transaction = await sequelize.transaction();

      try {
        if (smhcas) {
          await Smhcas.update(
            {
              Kmh: kmh,
            },
            {
              where: {
                id: smhcas.id,
              },
              transaction,
            },
          );
        } else {
          await Smhcas.create(
            {
              ShortPart: shortPart,
              Kmh: kmh,
            },
            {
              transaction,
            },
          );
        }

        const plan = await Plans.findOne({
          where: {
            machine: normalizeText(machine),
            Shift: normalizeShift(Shift),
            PartNumber: normalizeText(PartNumber),
            Customer: normalizeText(Customer),
            LevenDesign: normalizeText(LevenDesign),
            Shortpart: shortPart,
            createdAt: {
              [Op.gte]: dt,
              [Op.lt]: inicioSiguienteMes,
            },
          },
          transaction,
        });

        const dailyValues: Record<string, number> = {};

        for (let day = 1; day <= 31; day++) {
          dailyValues[`d${day}`] = normalizeInteger(days[`d${day}`]);
        }

        const values = {
          machine: normalizeText(machine),
          Capacity: normalizeDecimal(Capacity, 4),
          Line: normalizeText(Line),
          Program: normalizeText(Program),
          Shift: normalizeShift(Shift),
          PartNumber: normalizeText(PartNumber),
          Customer: normalizeText(Customer),
          LevenDesign: normalizeText(LevenDesign),
          Shortpart: shortPart,
          Kmh: kmh,
          ...dailyValues,
        };

        if (!plan) {
          await Plans.create(
            {
              ...values,
              createdAt: insert,
            },
            {
              transaction,
            },
          );
        } else {
          await Plans.update(values, {
            where: {
              id: plan.id,
            },
            transaction,
          });
        }

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      return res.send("Se ha generado el plan de manera manual.");
    } catch (error: unknown) {
      console.error("Error en PlanManual:", error);

      return res.status(500).json({
        error: getErrorMessage(error),
      });
    }
  };

  // ==========================================================
  // EDITAR PLAN MANUAL
  // ==========================================================

  static PlanEditManual = async (req: Request, res: Response) => {
    try {
      const {
        fecha,
        Capacity,
        Shortpart,
        Kmh,
        machine,
        Line,
        Program,
        Shift,
        PartNumber,
        Customer,
        LevenDesign,
        ...days
      } = req.body;

      const shortPart = normalizeText(Shortpart);

      if (!shortPart) {
        return res.status(400).json({
          error: "ShortPart es obligatorio.",
        });
      }

      const { dt, inicioSiguienteMes } = getMonthRange(fecha);

      const plan = await Plans.findOne({
        where: {
          machine: normalizeText(machine),
          Shift: normalizeShift(Shift),
          PartNumber: normalizeText(PartNumber),
          Customer: normalizeText(Customer),
          LevenDesign: normalizeText(LevenDesign),
          Shortpart: shortPart,
          id: {
            [Op.not]: req.Plans.id,
          },
          createdAt: {
            [Op.gte]: dt,
            [Op.lt]: inicioSiguienteMes,
          },
        },
      });

      if (plan) {
        return res.status(409).json({
          error: "Ya existe un plan con la misma combinación de datos.",
        });
      }

      const kmh = normalizeDecimal(Kmh, 4);

      const dailyValues: Record<string, number> = {};

      for (let day = 1; day <= 31; day++) {
        dailyValues[`d${day}`] = normalizeInteger(days[`d${day}`]);
      }

      const sequelize = Plans.sequelize;

      if (!sequelize) {
        throw new Error("Conexión Sequelize no disponible.");
      }

      const transaction = await sequelize.transaction();

      try {
        const smhcas = await Smhcas.findOne({
          where: {
            ShortPart: shortPart,
          },
          transaction,
        });

        if (smhcas) {
          await Smhcas.update(
            {
              Kmh: kmh,
            },
            {
              where: {
                id: smhcas.id,
              },
              transaction,
            },
          );
        } else {
          await Smhcas.create(
            {
              ShortPart: shortPart,
              Kmh: kmh,
            },
            {
              transaction,
            },
          );
        }

        await Plans.update(
          {
            machine: normalizeText(machine),
            Capacity: normalizeDecimal(Capacity, 4),
            Line: normalizeText(Line),
            Program: normalizeText(Program),
            Shift: normalizeShift(Shift),
            PartNumber: normalizeText(PartNumber),
            Customer: normalizeText(Customer),
            LevenDesign: normalizeText(LevenDesign),
            Shortpart: shortPart,
            Kmh: kmh,
            ...dailyValues,
          },
          {
            where: {
              id: req.Plans.id,
            },
            transaction,
          },
        );

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      return res.send("Se ha actualizado el plan correctamente.");
    } catch (error: unknown) {
      console.error("Error en PlanEditManual:", error);

      return res.status(500).json({
        error: getErrorMessage(error),
      });
    }
  };

  // ==========================================================
  // PLAN VIEW
  // ==========================================================

  static PlanView = async (req: Request, res: Response) => {
    const tenantsGacs: DBConfig[] = [];
    const tenantsIGHS: DBConfig[] = [];

    const fecha = req.body?.fecha || req.query?.fecha;
    const shift = Number(req.body?.shift ?? req.query?.shift ?? 0);

    const [year, month] = String(fecha).split("-").map(Number);

    const dt = new Date(year, month - 1, 1);

    const inicioSiguienteMes = new Date(dt.getFullYear(), dt.getMonth() + 1, 1);

    let machines: string[] = [];

    if (req.User.PlantId == null) {
      const machine = await Machine.findAll({
        where: {
          status: true,
        },
        logging: false,
      });

      machines = machine.map((row) => row.machineCode);
    } else {
      const machine = await Machine.findAll({
        where: {
          status: true,
          PlantId: req.User.PlantId,
        },
        logging: false,
      });

      machines = machine.map((row) => row.machineCode);
    }

    const servers = await Codes.findAll({
      attributes: ["key", "type", "cryServer"],
      include: [
        {
          model: Machine,
          required: true,
          as: "Machine",
          where: {
            machineCode: {
              [Op.in]: machines,
            },
          },
          attributes: [],
        },
      ],
    });

    for (const server of servers) {
      try {
        if (server.type == 2) {
          if (!tenantsGacs.some((item) => item.name === server.key)) {
            const cry = decrypt(server.cryServer);

            tenantsGacs.push({
              name: server.key,
              host: cry.split("|")[0],
              database: cry.split("|")[1],
              username: process.env.GACS_USERNAME ?? "",
              password: process.env.GACS_PASSWORD ?? "",
            });
          }
        } else if (server.type == 1) {
          if (!tenantsIGHS.some((item) => item.name === server.key)) {
            const cry = decrypt(server.cryServer);

            tenantsIGHS.push({
              name: server.key,
              host: process.env.IGHS_HOST ?? normalizes(cry.split("|")[0]),
              database: cry.split("|")[1],
              username: process.env.IGHS_USERNAME ?? "",
              password: process.env.IGHS_PASSWORD ?? "",
            });
          }
        }
      } catch (error) {
        console.error("Error procesando servidor:", error);
      }
    }

    const promises = tenantsGacs.map(async (tenant) => {
      const conn = await TenantConnection(tenant);

      return withTimeout(this.GetAllPiecesByMonth(conn, dt, shift), 10000);
    });

    const results = await Promise.allSettled(promises);

    const data: Awaited<ReturnType<typeof PlanController.GetAllPiecesByMonth>> = [];

    for (const result of results) {
      if (result.status === "fulfilled") {
        data.push(...result.value);
      }
    }

    if (shift === 0) {
      const plan = await Plans.findAll({
        where: {
          createdAt: {
            [Op.gte]: dt,
            [Op.lt]: inicioSiguienteMes,
          },
          machine: {
            [Op.in]: machines,
          },
        },
        logging: false,
      });

      const plantConvert: CombinedPlan[] = [];

      for (const p of plan) {
        const exist = plantConvert.find(
          (item) =>
            item.machine === p.machine &&
            item.PartNumber === p.PartNumber &&
            item.Customer === p.Customer &&
            item.LevenDesign === p.LevenDesign &&
            item.Shortpart === p.Shortpart,
        );

        if (exist) {
          for (let day = 1; day <= 31; day++) {
            exist[`d${day}` as DayKey] += normalizeInteger(p[`d${day}` as DayKey]);
          }
        } else {
          const converted: CombinedPlan = {
            id: p.id,
            machine: p.machine,
            Capacity: p.Capacity,
            Line: p.Line,
            Program: p.Program,
            Shift: "0",
            PartNumber: p.PartNumber,
            Customer: p.Customer,
            LevenDesign: p.LevenDesign,
            Shortpart: p.Shortpart,
            Kmh: p.Kmh,
          };

          for (let day = 1; day <= 31; day++) {
            converted[`d${day}` as DayKey] = normalizeInteger(p[`d${day}` as DayKey]);
          }

          plantConvert.push(converted);
        }
      }

      return res.json({
        send: data,
        plan: plantConvert,
      });
    }

    const plan = await Plans.findAll({
      where: {
        createdAt: {
          [Op.gte]: dt,
          [Op.lt]: inicioSiguienteMes,
        },
        machine: {
          [Op.in]: machines,
        },
        Shift: String(shift),
      },
    });

    return res.json({
      send: data,
      plan,
    });
  };

  // ==========================================================
  // CONSULTAR NÚMEROS DE PARTE
  // ==========================================================

  static PartNumberMachine = async (req: Request, res: Response) => {
    const { machineId } = req.params;

    const machine = await Machine.findOne({
      where: {
        status: true,
        id: machineId,
      },
      include: [
        {
          model: Codes,
          as: "Codes",
        },
      ],
    });

    if (!machine) {
      return res.status(404).json({
        error: "La máquina no fue encontrada.",
      });
    }

    if (req.User.PlantId != null && machine.PlantId != req.User.PlantId) {
      return res.status(404).json({
        error: "La máquina no fue encontrada.",
      });
    }

    const partNumbers = await Plans.findAll({
      attributes: ["PartNumber"],
      group: ["PartNumber"],
      raw: true,
      where: {
        machine: machine.machineCode,
        [Op.and]: [
          Sequelize.where(
            Sequelize.fn("YEAR", Sequelize.col("createdAt")),
            Sequelize.fn("YEAR", Sequelize.fn("GETDATE")),
          ),
          Sequelize.where(
            Sequelize.fn("MONTH", Sequelize.col("createdAt")),
            Sequelize.fn("MONTH", Sequelize.fn("GETDATE")),
          ),
        ],
      },
    });
    const actions=await TimePlanAction.findOne({
      where: {
        MachinesId: machineId,
        [Op.and]: [
          Sequelize.where(
            Sequelize.fn("YEAR", Sequelize.col("createdAt")),
            Sequelize.fn("YEAR", Sequelize.fn("GETDATE")),
          ),
          Sequelize.where(
            Sequelize.fn("MONTH", Sequelize.col("createdAt")),
            Sequelize.fn("MONTH", Sequelize.fn("GETDATE")),
          ),
           Sequelize.where(
            Sequelize.fn("DAY", Sequelize.col("createdAt")),
            Sequelize.fn("DAY", Sequelize.fn("GETDATE")),
          ),
        ],
      },
    });

    return res.json({partNumbers, actions});
  };

  // ==========================================================
  // CONSULTAR PRODUCCIÓN MENSUAL
  // ==========================================================

  static GetAllPiecesByMonth = async (
    sequelize: Sequelize,
    fechas: Date,
    shift: number,
  ) => {
    const fecha = new Date(fechas);

    const hours =
      shift === 1
        ? (process.env.HOURSTA ?? "7|17|0").split("|")
        : (process.env.HOURSTB ?? "17|2|1").split("|");

    const query = `
      SELECT
        line_c,
        SUBSTRING(prodlbl_no, 5, 4) AS ShortPart,
        COUNT(line_c) AS total
      FROM insp_res
      WHERE
        wrkproc_c = 'p2'
        AND insp_dt >= :START
        AND insp_dt < :ENDS
        ${
          shift === 0
            ? ""
            : parseInt(hours[0]) > parseInt(hours[1])
              ? `
                AND (
                  DATEPART(HH, insp_dt) >= :ST
                  OR DATEPART(HH, insp_dt) < :EN
                )
              `
              : `
                AND (
                  DATEPART(HH, insp_dt) >= :ST
                  AND DATEPART(HH, insp_dt) < :EN
                )
              `
        }
      GROUP BY
        line_c,
        SUBSTRING(prodlbl_no, 5, 4)
    `;

    const dt = {
      START: "",
      END: "",
      ST: hours[0],
      EN: hours[1],
    };

    if (shift === 0) {
      const data = (process.env.HOURSTA ?? "7|17|0").split("|");

      dt.START = formatDateUTCFromDate(fecha) + " " + data[0] + ":00:00";

      const nextMonth = new Date(fecha);
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      dt.END = formatDateUTCFromDate(nextMonth) + " " + data[0] + ":00:00";
    } else if (shift === 1) {
      const data = (process.env.HOURSTA ?? "7|17|0").split("|");

      dt.START = formatDateUTCFromDate(fecha) + " " + data[0] + ":00:00";

      const nextMonth = new Date(fecha);
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      dt.END = formatDateUTCFromDate(nextMonth) + " " + data[1] + ":00:00";
    } else {
      const data = (process.env.HOURSTB ?? "17|2|1").split("|");

      dt.START = formatDateUTCFromDate(fecha) + " " + data[0] + ":00:00";

      dt.END = formatDateUTCFromDate(fecha) + " " + data[1] + ":00:00";
    }

    const result = await sequelize.query<{
      line_c: string;
      ShortPart: string;
      total: number;
    }>(query, {
      replacements: {
        START: dt.START,
        ENDS: dt.END,
        ST: hours[0],
        EN: hours[1],
      },
      type: QueryTypes.SELECT,
      logging: false,
    });

    return result;
  };

  // ==========================================================
  // ELIMINAR PLAN
  // ==========================================================

  static DeletePlan = async (req: Request, res: Response) => {
    try {
      await Plans.destroy({
        where: {
          id: req.Plans.id,
        },
      });

      return res.send("Se ha eliminado el plan.");
    } catch (error: unknown) {
      console.error("Error al eliminar el plan:", error);

      return res.status(500).json({
        error: "No se pudo eliminar el plan.",
      });
    }
  };
}
