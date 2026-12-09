import type { Request, Response } from "express";

import { Op, QueryTypes, Sequelize } from "sequelize";

import { Machine } from "../Models/Machine";

import { Codes } from "../Models/Index";

import { DBConfig, TenantConnection } from "../config/TenantConnection";

import type {
  FollowUpDailyProduction,
  FollowUpLine,
  FollowUpResponse,
  ProductionRow,
} from "../types/MachineProduction";

import { decrypt } from "../Utils/crypto";

import { Plants } from "../Models/Plants";

import { formatDate } from "../Utils/Gnr";

import { Plans } from "../Models/Plan";

/*
 * Representa una fila devuelta por las bases GACS
 * para la consulta específica de Follow Up.
 */
type FollowUpProductionRow = {
  line_c: string;
  DAY: number | string;
  SHIFT: number | string;
  PROD: number | string;
};

/*
 * Relaciona un código de máquina con su planta.
 */
type FollowUpMachineCatalog = {
  machine: string;
  plantId: number | null;
  plantName: string;
};

/*
 * Forma mínima de un registro de planeación
 * utilizada para consolidar Follow Up.
 */
type FollowUpPlanRow = {
  machine?: string | null;
  Line?: string | null;
  Program?: string | null;
  Shift?: string | number | null;
  [key: string]: unknown;
};

/*
 * Formatea una fecha local como YYYY-MM-DD.
 *
 * No se reutiliza formatDate porque esa función aplica
 * una transformación adicional al mes y, para diciembre,
 * genera valores inválidos como 2026-13-01.
 */
const formatFollowUpDate = (date: Date): string => {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export class ReportController {
  /*
   * FOLLOW UP
   *
   * Devuelve información consolidada para la galería
   * y la ventana de detalle de Follow Up.
   *
   * Esta ruta es independiente de /report/production
   * y /plan/planview.
   *
   * GET /api/report/follow-up?fecha=2026-12-07
   */
  static FollowUp: any = async (req: Request, res: Response) => {
    try {
      const fechaValue =
        req.params?.fecha || req.body?.fecha || req.query?.fecha;

      const fecha = String(fechaValue ?? "").trim();

      const dateMatch = fecha.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);

      if (!dateMatch) {
        return res.status(400).json({
          error: "La fecha debe tener el formato YYYY-MM-DD.",
        });
      }

      const year = Number(dateMatch[1]);

      const month = Number(dateMatch[2]);

      if (
        !Number.isInteger(year) ||
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12
      ) {
        return res.status(400).json({
          error: "El año o el mes recibido no es válido.",
        });
      }

      /*
       * JavaScript normaliza el cambio de diciembre
       * al mes de enero del siguiente año.
       *
       * Por ejemplo:
       *
       * new Date(2026, 12, 1)
       * equivale al 1 de enero de 2027.
       */
      const monthStart = new Date(year, month - 1, 1);

      const nextMonthStart = new Date(year, month, 1);

      /*
       * La jornada operativa comienza a las 06:51.
       */
      /*
       * Se utiliza un formateador específico para Follow Up.
       *
       * Para diciembre de 2026 produce:
       *
       * startDate: 2026-12-01 06:51:00
       * endDate:   2027-01-01 06:51:00
       */
      const startDate = `${formatFollowUpDate(monthStart)} 06:51:00`;

      const endDate = `${formatFollowUpDate(nextMonthStart)} 06:51:00`;

      console.log("Rango de Follow Up:", {
        startDate,
        endDate,
      });

      /*
       * Consulta únicamente las plantas y máquinas
       * que puede ver el usuario autenticado.
       */
      const plants = await Plants.findAll({
        where:
          req.User.PlantId == null
            ? {
                status: true,
              }
            : {
                status: true,
                id: req.User.PlantId,
              },
        include: [
          {
            model: Machine,
            as: "Machine",
            required: true,
            where: {
              status: true,
            },
          },
        ],
        logging: false,
      });

      const machineCatalog = new Map<string, FollowUpMachineCatalog>();

      plants.forEach((plant) => {
        plant.Machine.forEach((machine) => {
          const machineCode = String(machine.machineCode ?? "")
            .trim()
            .toUpperCase();

          if (machineCode === "") {
            return;
          }

          machineCatalog.set(machineCode, {
            machine: machineCode,
            plantId: Number(plant.id),
            plantName: String(plant.name ?? "").trim(),
          });
        });
      });

      const machineCodes = Array.from(machineCatalog.keys());

      if (machineCodes.length === 0) {
        const emptyResponse: FollowUpResponse = {
          month: `${year}-${String(month).padStart(2, "0")}`,
          generatedAt: new Date().toISOString(),
          lines: [],
        };

        return res.json(emptyResponse);
      }

      /*
       * Obtiene todos los planes del mes.
       *
       * Posteriormente se sumarán los valores d1 a d31
       * de todos los registros de una misma máquina.
       */
      const monthlyPlans = await Plans.findAll({
        where: {
          createdAt: {
            [Op.gte]: monthStart,
            [Op.lt]: nextMonthStart,
          },
          machine: {
            [Op.in]: machineCodes,
          },
        },
        logging: false,
      });

      /*
       * Construye la lista de fuentes GACS asociadas
       * con las máquinas disponibles.
       */
      const tenantsGacs: DBConfig[] = [];

      const servers = await Codes.findAll({
        attributes: ["key", "type", "cryServer"],
        include: [
          {
            model: Machine,
            required: true,
            as: "Machine",
            where: {
              machineCode: {
                [Op.in]: machineCodes,
              },
            },
            attributes: [],
          },
        ],
        logging: false,
      });

      servers.forEach((server) => {
        try {
          /*
           * type 2 representa las fuentes GACS
           * que contienen la tabla insp_res.
           */
          if (Number(server.type) !== 2) {
            return;
          }

          const decryptedServer = decrypt(server.cryServer);

          const [host, database] = decryptedServer.split("|");

          if (!host || !database) {
            console.error(
              "Follow Up encontró una configuración GACS inválida:",
              {
                key: server.key,
              },
            );

            return;
          }

          /*
           * Evita consultar dos veces el mismo
           * servidor y la misma base de datos.
           */
          const alreadyExists = tenantsGacs.some(
            (tenant) => tenant.host === host && tenant.database === database,
          );

          if (alreadyExists) {
            return;
          }

          /*
           * Se conserva la configuración de conexión
           * ya utilizada por el proyecto.
           */
          tenantsGacs.push({
            name: server.key,
            host,
            database,
            username: "tepicsa",
            password: "tepsa59$",
          });
        } catch (error) {
          console.error(
            "No fue posible preparar una fuente GACS para Follow Up:",
            {
              key: server.key,
              error,
            },
          );
        }
      });

      console.log(
        "Fuentes GACS de Follow Up:",
        tenantsGacs.map((tenant) => ({
          name: tenant.name,
          host: tenant.host,
          database: tenant.database,
        })),
      );

      /*
       * Consulta todas las fuentes en paralelo.
       *
       * Promise.allSettled permite conservar los datos
       * válidos aunque una fuente no esté disponible.
       */
      const productionPromises = tenantsGacs.map(async (tenant) => {
        const connection = await TenantConnection(tenant);

        const production = await this.withTimeout(
          this.getFollowUpProductionACS(connection, startDate, endDate),
          30000,
        );

        return {
          tenant: tenant.name,
          production,
        };
      });

      const productionResults = await Promise.allSettled(productionPromises);

      const production: FollowUpProductionRow[] = [];

      productionResults.forEach((result, index) => {
        if (result.status === "rejected") {
          console.error("Una fuente GACS de Follow Up no pudo consultarse:", {
            tenant: tenantsGacs[index]?.name,
            host: tenantsGacs[index]?.host,
            database: tenantsGacs[index]?.database,
            reason: result.reason,
          });

          return;
        }

        result.value.production.forEach((productionRow) => {
          const machine = String(productionRow.line_c ?? "")
            .trim()
            .toUpperCase();

          const day = Number(productionRow.DAY);

          const shift = Number(productionRow.SHIFT);

          const quantity = Number(productionRow.PROD ?? 0);

          if (
            machine === "" ||
            !machineCatalog.has(machine) ||
            day < 1 ||
            day > 31 ||
            shift < 1 ||
            shift > 3 ||
            !Number.isFinite(quantity)
          ) {
            return;
          }

          const existing = production.find(
            (item) =>
              String(item.line_c).trim().toUpperCase() === machine &&
              Number(item.DAY) === day &&
              Number(item.SHIFT) === shift,
          );

          if (existing) {
            existing.PROD = Number(existing.PROD ?? 0) + quantity;

            return;
          }

          production.push({
            line_c: machine,
            DAY: day,
            SHIFT: shift,
            PROD: quantity,
          });
        });
      });

      const lineMap = new Map<string, FollowUpLine>();

      const daysInMonth = new Date(year, month, 0).getDate();

      /*
       * Crea el registro consolidado de una línea
       * cuando aparece por primera vez.
       */
      const ensureLine = (machineValue: unknown): FollowUpLine | null => {
        const machine = String(machineValue ?? "")
          .trim()
          .toUpperCase();

        if (machine === "" || !machineCatalog.has(machine)) {
          return null;
        }

        const existing = lineMap.get(machine);

        if (existing) {
          return existing;
        }

        const catalog = machineCatalog.get(machine);

        /*
         * Cada día conserva producción y planeación
         * separadas por turno.
         */
        const daily: FollowUpDailyProduction[] = Array.from(
          {
            length: daysInMonth,
          },
          (_, index) => ({
            day: index + 1,

            shift1: 0,

            shift2: 0,

            shift3: 0,

            plannedShift1: 0,

            plannedShift2: 0,

            plannedShift3: 0,

            total: 0,

            planned: 0,
          }),
        );

        const line: FollowUpLine = {
          machine,

          lineName: "",

          programs: [],

          plantId: catalog?.plantId ?? null,

          plantName: catalog?.plantName ?? "",

          produced: 0,

          planned: 0,

          adherence: 0,

          missing: 0,

          excess: 0,

          shifts: {
            shift1: 0,

            shift2: 0,

            shift3: 0,
          },

          /*
           * Planeación mensual acumulada por turno.
           */
          plannedShifts: {
            shift1: 0,

            shift2: 0,

            shift3: 0,
          },

          daily,
        };

        lineMap.set(machine, line);

        return line;
      };

      /*
       * Consolida la planeación mensual por máquina,
       * día y turno.
       *
       * Cada registro de Plans contiene:
       *
       * - machine
       * - Shift
       * - d1 a d31
       *
       * Una misma máquina puede tener varios registros por
       * Shortpart, programa o turno. Todos se suman.
       */
      monthlyPlans.forEach((planModel) => {
        const plan = planModel.get({
          plain: true,
        }) as FollowUpPlanRow;

        const line = ensureLine(plan.machine);

        if (!line) {
          return;
        }

        const lineName = String(plan.Line ?? "").trim();

        if (line.lineName === "" && lineName !== "") {
          line.lineName = lineName;
        }

        const program = String(plan.Program ?? "").trim();

        const programAlreadyExists = line.programs.some(
          (existingProgram) =>
            existingProgram.toLocaleUpperCase("es-MX") ===
            program.toLocaleUpperCase("es-MX"),
        );

        if (program !== "" && !programAlreadyExists) {
          line.programs.push(program);
        }

        /*
         * Normaliza el turno del plan.
         *
         * Se admiten valores:
         *
         * 1, 2, 3
         * A, B, C
         * TA, TB, TC
         */
        const rawShift = String(plan.Shift ?? "")
          .trim()
          .toUpperCase();

        let planShift: 1 | 2 | 3 | null = null;

        if (rawShift === "1" || rawShift === "A" || rawShift === "TA") {
          planShift = 1;
        } else if (rawShift === "2" || rawShift === "B" || rawShift === "TB") {
          planShift = 2;
        } else if (rawShift === "3" || rawShift === "C" || rawShift === "TC") {
          planShift = 3;
        }

        for (let day = 1; day <= daysInMonth; day++) {
          const plannedValue = Number(plan[`d${day}`] ?? 0);

          if (!Number.isFinite(plannedValue)) {
            continue;
          }

          const daily = line.daily.find((item) => item.day === day);

          if (!daily) {
            continue;
          }

          /*
           * Planeación general diaria y mensual.
           */
          daily.planned += plannedValue;

          line.planned += plannedValue;

          /*
           * Planeación diaria y mensual por turno.
           */
          if (planShift === 1) {
            daily.plannedShift1 += plannedValue;

            line.plannedShifts.shift1 += plannedValue;
          } else if (planShift === 2) {
            daily.plannedShift2 += plannedValue;

            line.plannedShifts.shift2 += plannedValue;
          } else if (planShift === 3) {
            daily.plannedShift3 += plannedValue;

            line.plannedShifts.shift3 += plannedValue;
          }
        }
      });

      /*
       * Consolida la producción por línea,
       * día operativo y turno.
       */
      production.forEach((productionRow) => {
        const line = ensureLine(productionRow.line_c);

        if (!line) {
          return;
        }

        const day = Number(productionRow.DAY);

        const shift = Number(productionRow.SHIFT);

        const quantity = Number(productionRow.PROD ?? 0);

        const daily = line.daily.find((item) => item.day === day);

        if (!daily) {
          return;
        }

        if (shift === 1) {
          daily.shift1 += quantity;

          line.shifts.shift1 += quantity;
        } else if (shift === 2) {
          daily.shift2 += quantity;

          line.shifts.shift2 += quantity;
        } else if (shift === 3) {
          daily.shift3 += quantity;

          line.shifts.shift3 += quantity;
        }

        daily.total += quantity;

        line.produced += quantity;
      });

      /*
       * Calcula adherencia, faltante y excedente.
       *
       * La adherencia disminuye cuando existe
       * producción faltante o excedente.
       */
      const lines = Array.from(lineMap.values())
        .map((line) => {
          line.programs.sort((first, second) =>
            first.localeCompare(second, "es-MX"),
          );
          line.missing = Math.max(line.planned - line.produced, 0);

          line.excess = Math.max(line.produced - line.planned, 0);

          if (line.planned > 0) {
            const deviation =
              (Math.abs(line.produced - line.planned) / line.planned) * 100;

            line.adherence = Math.max(Number((100 - deviation).toFixed(1)), 0);
          }

          return line;
        })
        .sort((first, second) => first.machine.localeCompare(second.machine));

      const response: FollowUpResponse = {
        month: `${year}-${String(month).padStart(2, "0")}`,
        generatedAt: new Date().toISOString(),
        lines,
      };

      console.log("Follow Up generado:", {
        month: response.month,
        sources: tenantsGacs.length,
        productionRows: production.length,
        planRows: monthlyPlans.length,
        lines: response.lines.length,
        firstLine: response.lines[0] ?? null,
      });

      return res.json(response);
    } catch (error) {
      console.error("No fue posible generar Follow Up:", error);

      return res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "No fue posible generar Follow Up.",
      });
    }
  };

  /*
   * Consulta producción de las bases GACS para Follow Up.
   *
   * Turno 1:
   * 06:51:00 a 16:50:59.
   *
   * Turno 2:
   * 16:51:00 a 01:49:59.
   *
   * Turno 3:
   * 01:50:00 a 06:50:59.
   *
   * La producción registrada antes de las 06:51
   * se asigna al día operativo anterior.
   */
  static getFollowUpProductionACS = async (
    sequelize: Sequelize,
    startDate: string,
    endDate: string,
  ): Promise<FollowUpProductionRow[]> => {
    /*
     * Se calcula el minuto del día:
     *
     * 06:51 = 411
     * 16:51 = 1011
     * 01:50 = 110
     */

    /*
     * PRUEBA TEMPORAL:
     *
     * Busca todas las piezas inspeccionadas de la línea 085
     * dentro del mes seleccionado y muestra la etiqueta
     * completa prodlbl_no.
     *
     * Eliminar este bloque después de terminar la validación.
     */
    const line085InspectionLabels = await sequelize.query<{
      line_c: string;
      prodlbl_no: string;
      insp_dt: Date | string;
      wrkproc_c: string;
    }>(
      `
        SELECT
            line_c,
            prodlbl_no,
            insp_dt,
            wrkproc_c
        FROM insp_res
        WHERE
            LTRIM(RTRIM(line_c)) LIKE :LINE
            AND insp_dt >= :START
            AND insp_dt < :ENDS
            AND UPPER(
                LTRIM(
                    RTRIM(
                        wrkproc_c
                    )
                )
            ) = 'P2'
        ORDER BY
            insp_dt ASC
        `,
      {
        replacements: {
          LINE: "%085",
          START: startDate,
          ENDS: endDate,
        },
        type: QueryTypes.SELECT,
        logging: false,
      },
    );

    console.log("Prueba de etiquetas completas para la línea 085:", {
      startDate,
      endDate,
      total: line085InspectionLabels.length,
    });

    console.table(line085InspectionLabels);
    const query = `
                SELECT
                    line_c,
                    DAY,
                    SHIFT,
                    COUNT(*) AS PROD
                FROM (
                    SELECT
                        line_c,

                        DATEPART(
                            DAY,
                            CASE
                                WHEN
                                    (
                                        DATEPART(
                                            HOUR,
                                            insp_dt
                                        ) * 60
                                    ) +
                                    DATEPART(
                                        MINUTE,
                                        insp_dt
                                    ) < 411
                                THEN
                                    DATEADD(
                                        DAY,
                                        -1,
                                        insp_dt
                                    )
                                ELSE
                                    insp_dt
                            END
                        ) AS DAY,

                        CASE
                            WHEN
                                (
                                    (
                                        DATEPART(
                                            HOUR,
                                            insp_dt
                                        ) * 60
                                    ) +
                                    DATEPART(
                                        MINUTE,
                                        insp_dt
                                    )
                                ) >= 411
                                AND
                                (
                                    (
                                        DATEPART(
                                            HOUR,
                                            insp_dt
                                        ) * 60
                                    ) +
                                    DATEPART(
                                        MINUTE,
                                        insp_dt
                                    )
                                ) < 1011
                            THEN 1

                            WHEN
                                (
                                    (
                                        DATEPART(
                                            HOUR,
                                            insp_dt
                                        ) * 60
                                    ) +
                                    DATEPART(
                                        MINUTE,
                                        insp_dt
                                    )
                                ) >= 1011
                                OR
                                (
                                    (
                                        DATEPART(
                                            HOUR,
                                            insp_dt
                                        ) * 60
                                    ) +
                                    DATEPART(
                                        MINUTE,
                                        insp_dt
                                    )
                                ) < 110
                            THEN 2

                            ELSE 3
                        END AS SHIFT
                    FROM
                        insp_res
                    WHERE
                        insp_dt >=
                            :START
                        AND insp_dt <
                            :ENDS
                        AND wrkproc_c =
                            'P2'
                ) AS FollowUpProduction
                WHERE
                    DAY > 0
                GROUP BY
                    line_c,
                    DAY,
                    SHIFT
                ORDER BY
                    line_c,
                    DAY,
                    SHIFT
            `;

    return sequelize.query<FollowUpProductionRow>(query, {
      replacements: {
        START: startDate,
        ENDS: endDate,
      },
      type: QueryTypes.SELECT,
      logging: false,
    });
  };

  /*
   * REPORTE DE PRODUCCIÓN EXISTENTE
   *
   * Este método se conserva para no modificar
   * el comportamiento actual de /report/production.
   */
  static Report: any = async (req: Request, res: Response) => {
    const tenantsGacs: DBConfig[] = [];

    const tenantsIGHS: DBConfig[] = [];

    const fecha = req.params?.fecha || req.body?.fecha || req.query?.fecha;

    console.error("fecha: " + fecha);

    const dt = new Date((fecha ?? "2025-04-01").toString());

    console.log(dt);

    dt.setDate(0);

    console.log(dt);

    const inicioSiguienteMes = new Date(dt.getFullYear(), dt.getMonth() + 1, 1);

    console.log(inicioSiguienteMes);

    let data: ProductionRow[] = [];

    const servers = await Codes.findAll({
      attributes: ["key", "type", "cryServer"],
      include: [
        {
          model: Machine,
          required: true,
          as: "Machine",
          attributes: [],
        },
      ],
    });

    for (let index = 0; index < servers.length; index++) {
      try {
        if (servers[index].type == 2) {
          if (
            tenantsGacs.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cry = decrypt(servers[index].cryServer);

            tenantsGacs.push({
              name: servers[index].key,
              host: cry.split("|")[0],
              database: cry.split("|")[1],
              username: "tepicsa",
              password: "tepsa59$",
            });
          }
        } else if (servers[index].type == 1) {
          if (
            tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cryighs = decrypt(servers[index].cryServer);

            const host = this.normalizes(cryighs.split("|")[0]);

            tenantsIGHS.push({
              name: servers[index].key,
              host: "IGHS-ATN-L3-02\\IGHSATNL302",
              database: cryighs.split("|")[1],
              username: "LC_USR1",
              password: "G8sfxhkM",
            });
          }
        }
      } catch (error) {
        console.log(error);
      }
    }

    console.log(tenantsIGHS);

    const promises = tenantsGacs.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(
        this.getReportACS(connection, dt, inicioSiguienteMes),
        10000,
      );
    });

    const promisesIGHS = tenantsIGHS.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(this.getReportIGHS(connection), 10000);
    });

    const results = await Promise.allSettled(promises);

    console.log("completo");
    console.log(results);

    for (let index = 0; index < results.length; index++) {
      const result = results[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta fue rechazada:", result.reason);

        continue;
      }

      /*
       * Después de comprobar que result.status es
       * "fulfilled", TypeScript reconoce que result
       * contiene la propiedad value.
       */
      const machine: ProductionRow[] = result.value;

      if (index === 0) {
        data = machine;
        continue;
      }

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const resultsIGHS = await Promise.allSettled(promisesIGHS);

    for (let index = 0; index < resultsIGHS.length; index++) {
      const result = resultsIGHS[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta IGHS fue rechazada:", result.reason);

        continue;
      }

      /*
       * result.value solamente se utiliza después
       * de confirmar que la promesa fue completada.
       */
      const machine: ProductionRow[] = result.value;

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const plantMachines = await Plants.findAll({
      where: {
        status: true,
      },
      include: [
        {
          model: Machine,
          as: "Machine",
          required: true,
        },
        {
          model: Codes,
          as: "Codes",
          required: true,
        },
      ],
    });

    return res.json({
      plant: plantMachines,
      data,
    });
  };

  static IPD: any = async (req: Request, res: Response) => {
    const tenantsGacs: DBConfig[] = [];

    const tenantsIGHS: DBConfig[] = [];

    let data: ProductionRow[] = [];

    const servers = await Codes.findAll({
      attributes: ["key", "type", "cryServer"],
      include: [
        {
          model: Machine,
          required: true,
          as: "Machine",
          attributes: [],
        },
      ],
    });

    for (let index = 0; index < servers.length; index++) {
      try {
        if (servers[index].type == 2) {
          if (
            tenantsGacs.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cry = decrypt(servers[index].cryServer);

            tenantsGacs.push({
              name: servers[index].key,
              host: cry.split("|")[0],
              database: cry.split("|")[1],
              username: "tepicsa",
              password: "tepsa59$",
            });
          }
        } else if (servers[index].type == 1) {
          if (
            tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cryighs = decrypt(servers[index].cryServer);

            const host = this.normalizes(cryighs.split("|")[0]);

            tenantsIGHS.push({
              name: servers[index].key,
              host: "IGHS-ATN-L3-02\\IGHSATNL302",
              database: cryighs.split("|")[1],
              username: "LC_USR1",
              password: "G8sfxhkM",
            });
          }
        }
      } catch (error) {
        console.log(error);
      }
    }

    const promises = tenantsGacs.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(this.getReportAllACS(connection), 10000);
    });

    const promisesIGHS = tenantsIGHS.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(this.getReportAllIGHS(connection), 10000);
    });

    const results = await Promise.allSettled(promises);

    for (let index = 0; index < results.length; index++) {
      const result = results[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta fue rechazada:", result.reason);

        continue;
      }

      /*
       * Después de comprobar que result.status es
       * "fulfilled", TypeScript reconoce que result
       * contiene la propiedad value.
       */
      const machine: ProductionRow[] = result.value;

      if (index === 0) {
        data = machine;
        continue;
      }

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const resultsIGHS = await Promise.allSettled(promisesIGHS);

    for (let index = 0; index < resultsIGHS.length; index++) {
      const result = resultsIGHS[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta IGHS fue rechazada:", result.reason);

        continue;
      }

      /*
       * result.value solamente se utiliza después
       * de confirmar que la promesa fue completada.
       */
      const machine: ProductionRow[] = result.value;

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const plantMachines = await Plants.findAll({
      where: {
        status: true,
      },
      include: [
        {
          model: Machine,
          as: "Machine",
          required: true,
        },
        {
          model: Codes,
          as: "Codes",
          required: true,
        },
      ],
    });

    const report: Array<{
      name: string;
      Prod: number;
      Def: number;
      IPD: number;
    }> = [];

    plantMachines.forEach((plant) => {
      const machines = plant.Machine.map((machine) => machine.machineCode);

      const prod = data
        .filter((row) => machines.includes(row.line_c))
        .reduce((total, row) => total + Number(row.PROD ?? 0), 0);

      const def = data
        .filter((row) => machines.includes(row.line_c))
        .reduce((total, row) => total + Number(row.Def ?? 0), 0);

      report.push({
        name: plant.name,
        Prod: prod,
        Def: def,
        IPD: prod + def > 0 ? (def / (prod + def)) * 100 : 0,
      });
    });

    return res.json(report);
  };

  static IPDByPlant: any = async (req: Request, res: Response) => {
    const { Plantid } = req.params;

    const tenantsGacs: DBConfig[] = [];

    const tenantsIGHS: DBConfig[] = [];

    let data: ProductionRow[] = [];

    const servers = await Codes.findAll({
      attributes: ["key", "type", "cryServer"],
      include: [
        {
          model: Machine,
          required: true,
          as: "Machine",
          attributes: [],
          where: [
            {
              PlantId: Plantid,
            },
          ],
        },
      ],
    });

    for (let index = 0; index < servers.length; index++) {
      try {
        if (servers[index].type == 2) {
          if (
            tenantsGacs.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cry = decrypt(servers[index].cryServer);

            tenantsGacs.push({
              name: servers[index].key,
              host: cry.split("|")[0],
              database: cry.split("|")[1],
              username: "tepicsa",
              password: "tepsa59$",
            });
          }
        } else if (servers[index].type == 1) {
          if (
            tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0
          ) {
            const cryighs = decrypt(servers[index].cryServer);

            const host = this.normalizes(cryighs.split("|")[0]);

            tenantsIGHS.push({
              name: servers[index].key,
              host: "IGHS-ATN-L3-02\\IGHSATNL302",
              database: cryighs.split("|")[1],
              username: "LC_USR1",
              password: "G8sfxhkM",
            });
          }
        }
      } catch (error) {
        console.log(error);
      }
    }

    const promises = tenantsGacs.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(this.getReportAllByYearACS(connection), 10000);
    });

    const promisesIGHS = tenantsIGHS.map(async (tenant) => {
      const connection = await TenantConnection(tenant);

      return this.withTimeout(this.getReportAllByYearIGHS(connection), 10000);
    });

    const results = await Promise.allSettled(promises);

    for (let index = 0; index < results.length; index++) {
      const result = results[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta fue rechazada:", result.reason);

        continue;
      }

      /*
       * Después de comprobar que result.status es
       * "fulfilled", TypeScript reconoce que result
       * contiene la propiedad value.
       */
      const machine: ProductionRow[] = result.value;

      if (index === 0) {
        data = machine;
        continue;
      }

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const resultsIGHS = await Promise.allSettled(promisesIGHS);

    for (let index = 0; index < resultsIGHS.length; index++) {
      const result = resultsIGHS[index];

      if (result.status !== "fulfilled") {
        console.error("La consulta IGHS fue rechazada:", result.reason);

        continue;
      }

      /*
       * result.value solamente se utiliza después
       * de confirmar que la promesa fue completada.
       */
      const machine: ProductionRow[] = result.value;

      machine.forEach((element) => {
        const existing = data.find(
          (current) =>
            current.line_c === element.line_c &&
            Number(current.DAY) === Number(element.DAY) &&
            Number(current.SHIFT) === Number(element.SHIFT),
        );

        if (existing) {
          existing.PROD =
            Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);

          return;
        }

        data.push(element);
      });
    }

    const plantMachines = await Plants.findAll({
      where: {
        status: true,
        id: Plantid,
      },
      include: [
        {
          model: Machine,
          as: "Machine",
          required: true,
        },
        {
          model: Codes,
          as: "Codes",
          required: true,
        },
      ],
    });

    const report: Array<{
      name: string;
      Prod: number;
      MONTH: number;
      Def: number;
      IPD: number;
    }> = [];

    plantMachines.forEach((plant) => {
      for (let index = 0; index <= new Date().getMonth(); index++) {
        const prod = data
          .filter((row) => Number(row.MONTH) === index + 1)
          .reduce((total, row) => total + Number(row.PROD ?? 0), 0);

        const def = data
          .filter((row) => Number(row.MONTH) === index + 1)
          .reduce((total, row) => total + Number(row.Def ?? 0), 0);

        report.push({
          name: plant.name,
          Prod: prod + def,
          MONTH: index + 1,
          Def: def,
          IPD: prod + def > 0 ? (def / (prod + def)) * 100 : 0,
        });
      }
    });

    return res.json(report);
  };

  static normalizes = (text: string) => {
    return text.replace(/\\+/g, "\\");
  };

  static getReportACS = async (
    sequelize: Sequelize,
    fecha: Date,
    fin: Date,
  ) => {
    const dt = {
      START: "",
      END: "",
    };

    const data = process.env.HOURSTA.split("|");

    dt.START = formatDate(new Date(fecha)) + " " + data[0] + ":00:00";

    dt.END = formatDate(new Date(fin)) + " " + data[0] + ":00:00";

    console.log({
      fecha: dt.START,
      fin: dt.END,
    });

    const query = `
            SELECT
                line_c,
                DAY,
                SHIFT,
                COUNT(SHIFT) AS PROD
            FROM (
                SELECT
                    line_c,
                    CASE
                        WHEN DATEPART(
                            HH,
                            insp_dt
                        ) < 7
                        THEN DATEPART(
                            DAY,
                            DATEADD(
                                DAY,
                                -1,
                                insp_dt
                            )
                        )
                        ELSE DATEPART(
                            DAY,
                            insp_dt
                        )
                    END AS DAY,
                    CASE
                        WHEN
                            DATEPART(
                                HH,
                                insp_dt
                            ) < 2
                            OR
                            DATEPART(
                                HH,
                                insp_dt
                            ) >= 17
                        THEN 2
                        WHEN DATEPART(
                            HH,
                            insp_dt
                        ) >= 7
                        THEN 1
                        ELSE 3
                    END AS SHIFT
                FROM
                    insp_res
                WHERE
                    insp_dt >=
                        :START
                    AND insp_dt <
                        :ENDS
                    AND wrkproc_c =
                        'P2'
            ) TEMP1
            WHERE
                DAY > 0
            GROUP BY
                line_c,
                DAY,
                SHIFT
            ORDER BY
                line_c,
                DAY,
                SHIFT
        `;

    return sequelize.query<ProductionRow>(query, {
      replacements: {
        START: dt.START,
        ENDS: dt.END,
      },
      type: QueryTypes.SELECT,
    });
  };

  static getReportAllACS = async (sequelize: Sequelize) => {
    const query = `
                SELECT
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT,
                    COUNT(
                        TEMP1.SHIFT
                    ) AS PROD,
                    ISNULL(
                        MAX(
                            TEMP2.PROD
                        ),
                        0
                    ) AS Def
                FROM (
                    SELECT
                        line_c,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_dt
                            ) < 7
                            THEN DATEPART(
                                DAY,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_dt
                                )
                            )
                            ELSE DATEPART(
                                DAY,
                                insp_dt
                            )
                        END AS DAY,
                        CASE
                            WHEN
                                DATEPART(
                                    HH,
                                    insp_dt
                                ) < 2
                                OR
                                DATEPART(
                                    HH,
                                    insp_dt
                                ) >= 17
                            THEN 2
                            WHEN DATEPART(
                                HH,
                                insp_dt
                            ) >= 7
                            THEN 1
                            ELSE 3
                        END AS SHIFT
                    FROM
                        insp_res
                    WHERE
                        insp_dt >=
                            '2026-05-01 7:00:00'
                        AND wrkproc_c =
                            'p2'
                ) TEMP1
                LEFT JOIN (
                    SELECT
                        line_c,
                        DAY,
                        SHIFT,
                        COUNT(
                            SHIFT
                        ) AS PROD
                    FROM (
                        SELECT
                            D.line_c,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    insp_dt
                                ) < 7
                                THEN DATEPART(
                                    DAY,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        insp_dt
                                    )
                                )
                                ELSE DATEPART(
                                    DAY,
                                    insp_dt
                                )
                            END AS DAY,
                            CASE
                                WHEN
                                    DATEPART(
                                        HH,
                                        insp_dt
                                    ) < 2
                                    OR
                                    DATEPART(
                                        HH,
                                        insp_dt
                                    ) >= 17
                                THEN 2
                                WHEN DATEPART(
                                    HH,
                                    insp_dt
                                ) >= 7
                                THEN 1
                                ELSE 3
                            END AS SHIFT
                        FROM
                            defect_res D
                        WHERE
                            insp_dt >=
                                '2026-05-01 7:00:00'
                    ) AS TMPDef
                    GROUP BY
                        line_c,
                        DAY,
                        SHIFT
                ) TEMP2
                    ON TEMP2.line_c =
                        TEMP1.line_c
                    AND TEMP2.SHIFT =
                        TEMP1.SHIFT
                    AND TEMP2.DAY =
                        TEMP1.DAY
                WHERE
                    TEMP1.DAY > 0
                GROUP BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT
                ORDER BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT
            `;

    return sequelize.query<ProductionRow>(query, {
      type: QueryTypes.SELECT,
    });
  };

  static getReportAllByYearACS = async (sequelize: Sequelize) => {
    const query = `
                SELECT
                    TEMP1.line_c,
                    TEMP1.MONTH,
                    TEMP1.DAY,
                    TEMP1.SHIFT,
                    COUNT(
                        TEMP1.SHIFT
                    ) AS PROD,
                    ISNULL(
                        MAX(
                            TEMP2.PROD
                        ),
                        0
                    ) AS Def
                FROM (
                    SELECT
                        line_c,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_dt
                            ) < 7
                            THEN DATEPART(
                                MONTH,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_dt
                                )
                            )
                            ELSE DATEPART(
                                MONTH,
                                insp_dt
                            )
                        END AS MONTH,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_dt
                            ) < 7
                            THEN DATEPART(
                                DAY,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_dt
                                )
                            )
                            ELSE DATEPART(
                                DAY,
                                insp_dt
                            )
                        END AS DAY,
                        CASE
                            WHEN
                                DATEPART(
                                    HH,
                                    insp_dt
                                ) < 2
                                OR
                                DATEPART(
                                    HH,
                                    insp_dt
                                ) >= 17
                            THEN 2
                            WHEN DATEPART(
                                HH,
                                insp_dt
                            ) >= 7
                            THEN 1
                            ELSE 3
                        END AS SHIFT
                    FROM
                        insp_res
                    WHERE
                        insp_dt >=
                            '2026-01-01 7:00:00'
                        AND wrkproc_c =
                            'p2'
                ) TEMP1
                LEFT JOIN (
                    SELECT
                        line_c,
                        MONTH,
                        DAY,
                        SHIFT,
                        COUNT(
                            SHIFT
                        ) AS PROD
                    FROM (
                        SELECT
                            D.line_c,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    insp_dt
                                ) < 7
                                THEN DATEPART(
                                    MONTH,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        insp_dt
                                    )
                                )
                                ELSE DATEPART(
                                    MONTH,
                                    insp_dt
                                )
                            END AS MONTH,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    insp_dt
                                ) < 7
                                THEN DATEPART(
                                    DAY,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        insp_dt
                                    )
                                )
                                ELSE DATEPART(
                                    DAY,
                                    insp_dt
                                )
                            END AS DAY,
                            CASE
                                WHEN
                                    DATEPART(
                                        HH,
                                        insp_dt
                                    ) < 2
                                    OR
                                    DATEPART(
                                        HH,
                                        insp_dt
                                    ) >= 17
                                THEN 2
                                WHEN DATEPART(
                                    HH,
                                    insp_dt
                                ) >= 7
                                THEN 1
                                ELSE 3
                            END AS SHIFT
                        FROM
                            defect_res D
                        WHERE
                            insp_dt >=
                                '2026-01-01 7:00:00'
                    ) AS TMPDef
                    GROUP BY
                        line_c,
                        DAY,
                        SHIFT,
                        MONTH
                ) TEMP2
                    ON TEMP2.line_c =
                        TEMP1.line_c
                    AND TEMP2.SHIFT =
                        TEMP1.SHIFT
                    AND TEMP2.DAY =
                        TEMP1.DAY
                    AND TEMP2.MONTH =
                        TEMP1.MONTH
                WHERE
                    TEMP1.DAY > 0
                GROUP BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT,
                    TEMP1.MONTH
                ORDER BY
                    TEMP1.line_c,
                    TEMP1.MONTH,
                    TEMP1.DAY,
                    TEMP1.SHIFT
            `;

    return sequelize.query<ProductionRow>(query, {
      type: QueryTypes.SELECT,
    });
  };

  static getReportIGHS = async (sequelize: Sequelize) => {
    const query = `
            SELECT
                line_c,
                DAY,
                SHIFT,
                COUNT(SHIFT) AS PROD
            FROM (
                SELECT
                    line_cd AS line_c,
                    CASE
                        WHEN DATEPART(
                            HH,
                            insp_st_dtm
                        ) < 7
                        THEN DATEPART(
                            DAY,
                            DATEADD(
                                DAY,
                                -1,
                                insp_st_dtm
                            )
                        )
                        ELSE DATEPART(
                            DAY,
                            insp_st_dtm
                        )
                    END AS DAY,
                    CASE
                        WHEN
                            DATEPART(
                                HH,
                                insp_st_dtm
                            ) < 2
                            OR
                            DATEPART(
                                HH,
                                insp_st_dtm
                            ) >= 17
                        THEN 2
                        WHEN DATEPART(
                            HH,
                            insp_st_dtm
                        ) >= 7
                        THEN 1
                        ELSE 3
                    END AS SHIFT
                FROM
                    c2v_assy_insp_rslt RS
                    WITH(NOLOCK)
                WHERE
                    PRCS_CD =
                        'G5170'
                    AND insp_st_dtm >=
                        '2026-05-01 7:00:00'
            ) TEMP1
            WHERE
                DAY > 0
            GROUP BY
                line_c,
                DAY,
                SHIFT
            ORDER BY
                line_c,
                DAY,
                SHIFT
        `;

    return sequelize.query<ProductionRow>(query, {
      type: QueryTypes.SELECT,
    });
  };

  static getReportAllIGHS = async (sequelize: Sequelize) => {
    const query = `
                SELECT
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT,
                    COUNT(
                        TEMP1.SHIFT
                    ) AS PROD,
                    ISNULL(
                        MAX(
                            TEMP2.PROD
                        ),
                        0
                    ) AS Def
                FROM (
                    SELECT
                        line_cd AS line_c,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_st_dtm
                            ) < 7
                            THEN DATEPART(
                                DAY,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_st_dtm
                                )
                            )
                            ELSE DATEPART(
                                DAY,
                                insp_st_dtm
                            )
                        END AS DAY,
                        CASE
                            WHEN
                                DATEPART(
                                    HH,
                                    insp_st_dtm
                                ) < 2
                                OR
                                DATEPART(
                                    HH,
                                    insp_st_dtm
                                ) >= 17
                            THEN 2
                            WHEN DATEPART(
                                HH,
                                insp_st_dtm
                            ) >= 7
                            THEN 1
                            ELSE 3
                        END AS SHIFT
                    FROM
                        c2v_assy_insp_rslt RS
                        WITH(NOLOCK)
                    WHERE
                        PRCS_CD =
                            'G5170'
                        AND insp_st_dtm >=
                            '2026-05-01 7:00:00'
                ) TEMP1
                LEFT JOIN (
                    SELECT
                        line_c,
                        DAY,
                        SHIFT,
                        COUNT(
                            SHIFT
                        ) AS PROD
                    FROM (
                        SELECT
                            line_cd AS line_c,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    B.pms_i_ymd
                                ) < 7
                                THEN DATEPART(
                                    DAY,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        B.pms_i_ymd
                                    )
                                )
                                ELSE DATEPART(
                                    DAY,
                                    B.pms_i_ymd
                                )
                            END AS DAY,
                            CASE
                                WHEN
                                    DATEPART(
                                        HH,
                                        B.pms_i_ymd
                                    ) < 2
                                    OR
                                    DATEPART(
                                        HH,
                                        B.pms_i_ymd
                                    ) >= 17
                                THEN 2
                                WHEN DATEPART(
                                    HH,
                                    B.pms_i_ymd
                                ) >= 7
                                THEN 1
                                ELSE 3
                            END AS SHIFT
                        FROM
                            c2e_assy_insp_rslt_dfct_rslt_map A
                        INNER JOIN
                            c2e_assy_insp_rslt B
                            ON A.assy_insp_rslt_id =
                                B.assy_insp_rslt_id
                            AND A.site_cd =
                                B.site_cd
                        WHERE
                            B.pms_i_ymd >=
                                '2026-05-01 7:00:00'
                    ) AS TMPDef
                    GROUP BY
                        line_c,
                        DAY,
                        SHIFT
                ) TEMP2
                    ON TEMP2.line_c =
                        TEMP1.line_c
                    AND TEMP2.SHIFT =
                        TEMP1.SHIFT
                    AND TEMP2.DAY =
                        TEMP1.DAY
                WHERE
                    TEMP1.DAY > 0
                GROUP BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT
                ORDER BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.SHIFT
            `;

    return sequelize.query<ProductionRow>(query, {
      type: QueryTypes.SELECT,
    });
  };

  static getReportAllByYearIGHS = async (sequelize: Sequelize) => {
    const query = `
                SELECT
                    TEMP1.line_c,
                    TEMP1.MONTH,
                    TEMP1.DAY,
                    TEMP1.SHIFT,
                    COUNT(
                        TEMP1.SHIFT
                    ) AS PROD,
                    ISNULL(
                        MAX(
                            TEMP2.PROD
                        ),
                        0
                    ) AS Def
                FROM (
                    SELECT
                        line_cd AS line_c,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_st_dtm
                            ) < 7
                            THEN DATEPART(
                                MONTH,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_st_dtm
                                )
                            )
                            ELSE DATEPART(
                                MONTH,
                                insp_st_dtm
                            )
                        END AS MONTH,
                        CASE
                            WHEN DATEPART(
                                HH,
                                insp_st_dtm
                            ) < 7
                            THEN DATEPART(
                                DAY,
                                DATEADD(
                                    DAY,
                                    -1,
                                    insp_st_dtm
                                )
                            )
                            ELSE DATEPART(
                                DAY,
                                insp_st_dtm
                            )
                        END AS DAY,
                        CASE
                            WHEN
                                DATEPART(
                                    HH,
                                    insp_st_dtm
                                ) < 2
                                OR
                                DATEPART(
                                    HH,
                                    insp_st_dtm
                                ) >= 17
                            THEN 2
                            WHEN DATEPART(
                                HH,
                                insp_st_dtm
                            ) >= 7
                            THEN 1
                            ELSE 3
                        END AS SHIFT
                    FROM
                        c2v_assy_insp_rslt RS
                        WITH(NOLOCK)
                    WHERE
                        PRCS_CD =
                            'G5170'
                        AND insp_st_dtm >=
                            '2026-01-01 7:00:00'
                ) TEMP1
                LEFT JOIN (
                    SELECT
                        line_c,
                        MONTH,
                        DAY,
                        SHIFT,
                        COUNT(
                            SHIFT
                        ) AS PROD
                    FROM (
                        SELECT
                            line_cd AS line_c,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    B.pms_i_ymd
                                ) < 7
                                THEN DATEPART(
                                    MONTH,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        B.pms_i_ymd
                                    )
                                )
                                ELSE DATEPART(
                                    MONTH,
                                    B.pms_i_ymd
                                )
                            END AS MONTH,
                            CASE
                                WHEN DATEPART(
                                    HH,
                                    B.pms_i_ymd
                                ) < 7
                                THEN DATEPART(
                                    DAY,
                                    DATEADD(
                                        DAY,
                                        -1,
                                        B.pms_i_ymd
                                    )
                                )
                                ELSE DATEPART(
                                    DAY,
                                    B.pms_i_ymd
                                )
                            END AS DAY,
                            CASE
                                WHEN
                                    DATEPART(
                                        HH,
                                        B.pms_i_ymd
                                    ) < 2
                                    OR
                                    DATEPART(
                                        HH,
                                        B.pms_i_ymd
                                    ) >= 17
                                THEN 2
                                WHEN DATEPART(
                                    HH,
                                    B.pms_i_ymd
                                ) >= 7
                                THEN 1
                                ELSE 3
                            END AS SHIFT
                        FROM
                            c2e_assy_insp_rslt_dfct_rslt_map A
                        INNER JOIN
                            c2e_assy_insp_rslt B
                            ON A.assy_insp_rslt_id =
                                B.assy_insp_rslt_id
                            AND A.site_cd =
                                B.site_cd
                        WHERE
                            B.pms_i_ymd >=
                                '2026-01-01 7:00:00'
                    ) AS TMPDef
                    GROUP BY
                        line_c,
                        DAY,
                        SHIFT,
                        MONTH
                ) TEMP2
                    ON TEMP2.line_c =
                        TEMP1.line_c
                    AND TEMP2.SHIFT =
                        TEMP1.SHIFT
                    AND TEMP2.DAY =
                        TEMP1.DAY
                    AND TEMP2.MONTH =
                        TEMP1.MONTH
                WHERE
                    TEMP1.DAY > 0
                GROUP BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.MONTH,
                    TEMP1.SHIFT
                ORDER BY
                    TEMP1.line_c,
                    TEMP1.DAY,
                    TEMP1.MONTH,
                    TEMP1.SHIFT
            `;

    return sequelize.query<ProductionRow>(query, {
      type: QueryTypes.SELECT,
    });
  };

  static withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error("Timeout")), ms),
      ),
    ]);
  };
}
