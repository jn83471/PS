"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportController = void 0;
const sequelize_1 = require("sequelize");
const Machine_1 = require("../Models/Machine");
const Index_1 = require("../Models/Index");
const TenantConnection_1 = require("../config/TenantConnection");
const crypto_1 = require("../Utils/crypto");
const Plants_1 = require("../Models/Plants");
const Gnr_1 = require("../Utils/Gnr");
const Plan_1 = require("../Models/Plan");
/*
 * Formatea una fecha local como YYYY-MM-DD.
 *
 * No se reutiliza formatDate porque esa función aplica
 * una transformación adicional al mes y, para diciembre,
 * genera valores inválidos como 2026-13-01.
 */
const formatFollowUpDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};
class ReportController {
    /*
     * Elimina espacios adicionales de campos char y varchar.
     */
    static normalizeInspectionText = (value) => {
        return String(value ?? "").trim();
    };
    /*
     * Normaliza texto opcional conservando null.
     */
    static normalizeNullableInspectionText = (value) => {
        if (value === null || value === undefined) {
            return null;
        }
        return String(value).trim();
    };
    /*
     * Convierte fechas devueltas por Sequelize a texto ISO.
     */
    static normalizeInspectionDate = (value) => {
        if (value === null || value === undefined || value === "") {
            return "";
        }
        if (value instanceof Date) {
            return value.toISOString();
        }
        const parsedDate = new Date(String(value));
        if (Number.isNaN(parsedDate.getTime())) {
            return String(value);
        }
        return parsedDate.toISOString();
    };
    /*
     * Normaliza fechas opcionales conservando null.
     */
    static normalizeNullableInspectionDate = (value) => {
        if (value === null || value === undefined || value === "") {
            return null;
        }
        return this.normalizeInspectionDate(value);
    };
    /*
     * Convierte una fila de insp_res a la estructura utilizada
     * por la modal de piezas inspeccionadas.
     */
    static normalizeInspectionPiece = (row, source) => {
        const caseQuantity = Number(row.case_qty ?? 0);
        const operationalDay = Number(row.operationalDay);
        const operationalShift = Number(row.operationalShift);
        return {
            prodlbl_no: this.normalizeInspectionText(row.prodlbl_no),
            wrkproc_c: this.normalizeInspectionText(row.wrkproc_c),
            insp_dt: this.normalizeInspectionDate(row.insp_dt),
            caselbl_no: this.normalizeNullableInspectionText(row.caselbl_no),
            case_qty: Number.isFinite(caseQuantity) ? caseQuantity : 0,
            stkin_dt: this.normalizeNullableInspectionDate(row.stkin_dt),
            prod_section_c: this.normalizeInspectionText(row.prod_section_c),
            insp_section_c: this.normalizeInspectionText(row.insp_section_c),
            sub_section_c: this.normalizeNullableInspectionText(row.sub_section_c),
            line_c: this.normalizeInspectionText(row.line_c).toUpperCase(),
            group_c: this.normalizeNullableInspectionText(row.group_c),
            shift: this.normalizeInspectionText(row.shift),
            shift_st_dt: this.normalizeNullableInspectionDate(row.shift_st_dt),
            inspatrn_c: this.normalizeNullableInspectionText(row.inspatrn_c),
            worker_c1: this.normalizeInspectionText(row.worker_c1),
            worker_c2: this.normalizeNullableInspectionText(row.worker_c2),
            worker_c3: this.normalizeNullableInspectionText(row.worker_c3),
            worker_c4: this.normalizeNullableInspectionText(row.worker_c4),
            worker_c5: this.normalizeNullableInspectionText(row.worker_c5),
            worker_c6: this.normalizeNullableInspectionText(row.worker_c6),
            worker_c7: this.normalizeNullableInspectionText(row.worker_c7),
            worker_c8: this.normalizeNullableInspectionText(row.worker_c8),
            crct_brd_no: this.normalizeNullableInspectionText(row.crct_brd_no),
            product_no: this.normalizeInspectionText(row.product_no),
            cusdesch_c1: this.normalizeInspectionText(row.cusdesch_c1),
            cusdesch_c2: this.normalizeInspectionText(row.cusdesch_c2),
            intdesch_c: this.normalizeNullableInspectionText(row.intdesch_c),
            dlvy_note_no: this.normalizeNullableInspectionText(row.dlvy_note_no),
            cust_c: this.normalizeInspectionText(row.cust_c),
            carmdl_c: this.normalizeInspectionText(row.carmdl_c),
            rslt_flg: row.rslt_flg === true || row.rslt_flg === 1 || row.rslt_flg === "1",
            action_tp: this.normalizeInspectionText(row.action_tp),
            stkin_tp: this.normalizeInspectionText(row.stkin_tp),
            prod_cat: this.normalizeNullableInspectionText(row.prod_cat),
            recv_reinsp_tp: this.normalizeNullableInspectionText(row.recv_reinsp_tp),
            old_prodlbl_no: this.normalizeNullableInspectionText(row.old_prodlbl_no),
            std_prod_ref: this.normalizeNullableInspectionText(row.std_prod_ref),
            lot_no: this.normalizeNullableInspectionText(row.lot_no),
            USER_ID: this.normalizeInspectionText(row.USER_ID),
            trml_nm: this.normalizeInspectionText(row.trml_nm),
            ent_dt: this.normalizeInspectionDate(row.ent_dt),
            upd_dt: this.normalizeInspectionDate(row.upd_dt),
            ProdID_Sd_S: this.normalizeNullableInspectionText(row.ProdID_Sd_S),
            ProdID_Sd_L: this.normalizeNullableInspectionText(row.ProdID_Sd_L),
            ProdID_Sd_R: this.normalizeNullableInspectionText(row.ProdID_Sd_R),
            qasending_flg: this.normalizeNullableInspectionText(row.qasending_flg),
            QRlbl_no: this.normalizeNullableInspectionText(row.QRlbl_no),
            Prodlblserial: this.normalizeNullableInspectionText(row.Prodlblserial),
            Caselblserial: this.normalizeNullableInspectionText(row.Caselblserial),
            operationalDay: Number.isFinite(operationalDay) ? operationalDay : 0,
            operationalShift: operationalShift,
            source,
        };
    };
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
    static FollowUp = async (req, res) => {
        try {
            const fechaValue = req.params?.fecha || req.body?.fecha || req.query?.fecha;
            const fecha = String(fechaValue ?? "").trim();
            const dateMatch = fecha.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
            if (!dateMatch) {
                return res.status(400).json({
                    error: "La fecha debe tener el formato YYYY-MM-DD.",
                });
            }
            const year = Number(dateMatch[1]);
            const month = Number(dateMatch[2]);
            if (!Number.isInteger(year) ||
                !Number.isInteger(month) ||
                month < 1 ||
                month > 12) {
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
            const plants = await Plants_1.Plants.findAll({
                where: req.User.PlantId == null
                    ? {
                        status: true,
                    }
                    : {
                        status: true,
                        id: req.User.PlantId,
                    },
                include: [
                    {
                        model: Machine_1.Machine,
                        as: "Machine",
                        required: true,
                        where: {
                            status: true,
                        },
                    },
                ],
                logging: false,
            });
            const machineCatalog = new Map();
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
                const emptyResponse = {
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
            const monthlyPlans = await Plan_1.Plans.findAll({
                where: {
                    createdAt: {
                        [sequelize_1.Op.gte]: monthStart,
                        [sequelize_1.Op.lt]: nextMonthStart,
                    },
                    machine: {
                        [sequelize_1.Op.in]: machineCodes,
                    },
                },
                logging: false,
            });
            /*
             * Construye la lista de fuentes GACS asociadas
             * con las máquinas disponibles.
             */
            const tenantsGacs = [];
            const servers = await Index_1.Codes.findAll({
                attributes: ["key", "type", "cryServer"],
                include: [
                    {
                        model: Machine_1.Machine,
                        required: true,
                        as: "Machine",
                        where: {
                            machineCode: {
                                [sequelize_1.Op.in]: machineCodes,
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
                    const decryptedServer = (0, crypto_1.decrypt)(server.cryServer);
                    const [host, database] = decryptedServer.split("|");
                    if (!host || !database) {
                        console.error("Follow Up encontró una configuración GACS inválida:", {
                            key: server.key,
                        });
                        return;
                    }
                    /*
                     * Evita consultar dos veces el mismo
                     * servidor y la misma base de datos.
                     */
                    const alreadyExists = tenantsGacs.some((tenant) => tenant.host === host && tenant.database === database);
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
                }
                catch (error) {
                    console.error("No fue posible preparar una fuente GACS para Follow Up:", {
                        key: server.key,
                        error,
                    });
                }
            });
            console.log("Fuentes GACS de Follow Up:", tenantsGacs.map((tenant) => ({
                name: tenant.name,
                host: tenant.host,
                database: tenant.database,
            })));
            /*
             * Consulta todas las fuentes en paralelo.
             *
             * Promise.allSettled permite conservar los datos
             * válidos aunque una fuente no esté disponible.
             */
            const productionPromises = tenantsGacs.map(async (tenant) => {
                const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
                const production = await this.withTimeout(this.getFollowUpProductionACS(connection, startDate, endDate), 30000);
                return {
                    tenant: tenant.name,
                    production,
                };
            });
            const productionResults = await Promise.allSettled(productionPromises);
            const production = [];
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
                    const shortpart = String(productionRow.SHORTPART ?? "")
                        .trim()
                        .toUpperCase();
                    if (machine === "" ||
                        shortpart === "" ||
                        !machineCatalog.has(machine) ||
                        day < 1 ||
                        day > 31 ||
                        shift < 1 ||
                        shift > 3 ||
                        !Number.isFinite(quantity)) {
                        return;
                    }
                    const existing = production.find((item) => String(item.line_c).trim().toUpperCase() === machine &&
                        String(item.SHORTPART).trim().toUpperCase() === shortpart &&
                        Number(item.DAY) === day &&
                        Number(item.SHIFT) === shift);
                    if (existing) {
                        existing.PROD = Number(existing.PROD ?? 0) + quantity;
                        return;
                    }
                    production.push({
                        line_c: machine,
                        SHORTPART: shortpart,
                        DAY: day,
                        SHIFT: shift,
                        PROD: quantity,
                    });
                });
            });
            /*
             * DIAGNÓSTICO TEMPORAL:
             *
             * Comprueba que cada combinación machine + Shortpart
             * encontrada en producción tenga un valor Kmh dentro
             * del plan mensual.
             */
            const kmhByMachineAndShortpart = new Map();
            monthlyPlans.forEach((planModel) => {
                const plan = planModel.get({
                    plain: true,
                });
                const machine = String(plan.machine ?? "")
                    .trim()
                    .toUpperCase();
                const shortpart = String(plan.Shortpart ?? "")
                    .trim()
                    .toUpperCase();
                const kmh = Number(plan.Kmh ?? 0);
                if (machine === "" ||
                    shortpart === "" ||
                    !Number.isFinite(kmh) ||
                    kmh <= 0) {
                    return;
                }
                kmhByMachineAndShortpart.set(`${machine}|${shortpart}`, kmh);
            });
            const productionKmhCoverage = new Map();
            production.forEach((productionRow) => {
                const machine = String(productionRow.line_c ?? "")
                    .trim()
                    .toUpperCase();
                const shortpart = String(productionRow.SHORTPART ?? "")
                    .trim()
                    .toUpperCase();
                const quantity = Number(productionRow.PROD ?? 0);
                if (machine === "" || shortpart === "" || !Number.isFinite(quantity)) {
                    return;
                }
                const current = productionKmhCoverage.get(machine) ?? {
                    machine,
                    totalPieces: 0,
                    matchedPieces: 0,
                    unmatchedPieces: 0,
                    unmatchedShortparts: new Map(),
                };
                current.totalPieces += quantity;
                const hasKmh = kmhByMachineAndShortpart.has(`${machine}|${shortpart}`);
                if (hasKmh) {
                    current.matchedPieces += quantity;
                }
                else {
                    current.unmatchedPieces += quantity;
                    current.unmatchedShortparts.set(shortpart, (current.unmatchedShortparts.get(shortpart) ?? 0) + quantity);
                }
                productionKmhCoverage.set(machine, current);
            });
            const productionKmhCoverageSummary = Array.from(productionKmhCoverage.values())
                .map((item) => ({
                machine: item.machine,
                totalPieces: item.totalPieces,
                matchedPieces: item.matchedPieces,
                unmatchedPieces: item.unmatchedPieces,
                coveragePercent: item.totalPieces > 0
                    ? Number(((item.matchedPieces / item.totalPieces) * 100).toFixed(2))
                    : 100,
                unmatchedShortparts: Array.from(item.unmatchedShortparts.entries()).map(([shortpart, pieces]) => ({
                    shortpart,
                    pieces,
                })),
            }))
                .filter((item) => item.unmatchedPieces > 0)
                .sort((first, second) => second.unmatchedPieces - first.unmatchedPieces);
            console.log("COBERTURA KMH DE PRODUCCIÓN:");
            console.dir(productionKmhCoverageSummary, {
                depth: null,
            });
            const lineMap = new Map();
            const daysInMonth = new Date(year, month, 0).getDate();
            /*
             * Crea el registro consolidado de una línea
             * cuando aparece por primera vez.
             */
            const ensureLine = (machineValue) => {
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
                const daily = Array.from({
                    length: daysInMonth,
                }, (_, index) => ({
                    day: index + 1,
                    shift1: 0,
                    shift2: 0,
                    shift3: 0,
                    plannedShift1: 0,
                    plannedShift2: 0,
                    plannedShift3: 0,
                    total: 0,
                    planned: 0,
                }));
                const line = {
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
                });
                const line = ensureLine(plan.machine);
                if (!line) {
                    return;
                }
                const lineName = String(plan.Line ?? "").trim();
                if (line.lineName === "" && lineName !== "") {
                    line.lineName = lineName;
                }
                const program = String(plan.Program ?? "").trim();
                const programAlreadyExists = line.programs.some((existingProgram) => existingProgram.toLocaleUpperCase("es-MX") ===
                    program.toLocaleUpperCase("es-MX"));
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
                let planShift = null;
                if (rawShift === "1" || rawShift === "A" || rawShift === "TA") {
                    planShift = 1;
                }
                else if (rawShift === "2" || rawShift === "B" || rawShift === "TB") {
                    planShift = 2;
                }
                else if (rawShift === "3" || rawShift === "C" || rawShift === "TC") {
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
                    }
                    else if (planShift === 2) {
                        daily.plannedShift2 += plannedValue;
                        line.plannedShifts.shift2 += plannedValue;
                    }
                    else if (planShift === 3) {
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
                }
                else if (shift === 2) {
                    daily.shift2 += quantity;
                    line.shifts.shift2 += quantity;
                }
                else if (shift === 3) {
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
                line.programs.sort((first, second) => first.localeCompare(second, "es-MX"));
                line.missing = Math.max(line.planned - line.produced, 0);
                line.excess = Math.max(line.produced - line.planned, 0);
                if (line.planned > 0) {
                    const deviation = (Math.abs(line.produced - line.planned) / line.planned) * 100;
                    line.adherence = Math.max(Number((100 - deviation).toFixed(1)), 0);
                }
                return line;
            })
                .sort((first, second) => first.machine.localeCompare(second.machine));
            const response = {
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
        }
        catch (error) {
            console.error("No fue posible generar Follow Up:", error);
            return res.status(500).json({
                error: error instanceof Error
                    ? error.message
                    : "No fue posible generar Follow Up.",
            });
        }
    };
    /*
     * FOLLOW UP DETAILS
     *
     * Devuelve las piezas individuales que conforman un total
     * de producción mostrado en la gráfica o en la tabla.
     *
     * GET /api/report/follow-up/details
     *
     * Parámetros:
     *
     * fecha=2026-12-01
     * machine=C001
     * day=1
     * shift=1             opcional
     * expectedCount=259
     */
    static FollowUpDetails = async (req, res) => {
        try {
            const fecha = String(req.query?.fecha ?? "").trim();
            const machine = String(req.query?.machine ?? "")
                .trim()
                .toUpperCase();
            const day = Number(req.query?.day);
            const shiftText = String(req.query?.shift ?? "").trim();
            const expectedCountText = String(req.query?.expectedCount ?? "").trim();
            const dateMatch = fecha.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
            if (!dateMatch) {
                return res.status(400).json({
                    error: "La fecha debe tener el formato YYYY-MM-DD.",
                });
            }
            const year = Number(dateMatch[1]);
            const month = Number(dateMatch[2]);
            if (!Number.isInteger(year) ||
                !Number.isInteger(month) ||
                month < 1 ||
                month > 12) {
                return res.status(400).json({
                    error: "El año o el mes recibido no es válido.",
                });
            }
            if (machine === "") {
                return res.status(400).json({
                    error: "El código de máquina es obligatorio.",
                });
            }
            const daysInMonth = new Date(year, month, 0).getDate();
            if (!Number.isInteger(day) || day < 1 || day > daysInMonth) {
                return res.status(400).json({
                    error: `El día debe estar entre 1 y ${daysInMonth}.`,
                });
            }
            let shift = null;
            if (shiftText !== "") {
                const numericShift = Number(shiftText);
                if (numericShift !== 1 && numericShift !== 2 && numericShift !== 3) {
                    return res.status(400).json({
                        error: "El turno debe ser 1, 2 o 3.",
                    });
                }
                shift = numericShift;
            }
            let expectedCount = null;
            if (expectedCountText !== "") {
                const parsedExpectedCount = Number(expectedCountText);
                if (!Number.isInteger(parsedExpectedCount) || parsedExpectedCount < 0) {
                    return res.status(400).json({
                        error: "expectedCount debe ser un entero igual o mayor que cero.",
                    });
                }
                expectedCount = parsedExpectedCount;
            }
            /*
             * Comprueba que la máquina exista y que el usuario
             * tenga permiso para consultar su planta.
             */
            const authorizedPlants = await Plants_1.Plants.findAll({
                where: req.User.PlantId == null
                    ? {
                        status: true,
                    }
                    : {
                        status: true,
                        id: req.User.PlantId,
                    },
                include: [
                    {
                        model: Machine_1.Machine,
                        as: "Machine",
                        required: true,
                        where: {
                            status: true,
                            machineCode: machine,
                        },
                    },
                ],
                logging: false,
            });
            if (authorizedPlants.length === 0) {
                return res.status(404).json({
                    error: "La máquina no existe o no está disponible para el usuario autenticado.",
                });
            }
            /*
             * Día operativo:
             *
             * Inicio: día seleccionado a las 06:51.
             * Fin: día siguiente a las 06:51.
             */
            const operationalStart = new Date(year, month - 1, day, 6, 51, 0, 0);
            const operationalEnd = new Date(year, month - 1, day + 1, 6, 51, 0, 0);
            const startDate = `${formatFollowUpDate(operationalStart)} 06:51:00`;
            const endDate = `${formatFollowUpDate(operationalEnd)} 06:51:00`;
            /*
             * Obtiene todas las máquinas activas que puede consultar
             * el usuario autenticado.
             *
             * Esta consulta es independiente de authorizedPlants:
             *
             * authorizedPlants valida el acceso a la máquina específica.
             *
             * allAuthorizedPlants obtiene todas las fuentes GACS que
             * participan en el Follow Up general del usuario.
             */
            const allAuthorizedPlants = await Plants_1.Plants.findAll({
                where: req.User.PlantId == null
                    ? {
                        status: true,
                    }
                    : {
                        status: true,
                        id: req.User.PlantId,
                    },
                include: [
                    {
                        model: Machine_1.Machine,
                        as: "Machine",
                        required: true,
                        where: {
                            status: true,
                        },
                        attributes: ["machineCode"],
                    },
                ],
                logging: false,
            });
            /*
             * Construye la lista de códigos de máquinas autorizadas
             * sin valores vacíos ni duplicados.
             */
            const authorizedMachineCodes = [
                ...new Set(allAuthorizedPlants
                    .flatMap((plant) => plant.Machine.map((allowedMachine) => String(allowedMachine.machineCode ?? "")
                    .trim()
                    .toUpperCase()))
                    .filter((machineCode) => machineCode !== "")),
            ];
            if (authorizedMachineCodes.length === 0) {
                return res.status(404).json({
                    error: "No se encontraron máquinas activas disponibles para el usuario autenticado.",
                });
            }
            /*
             * Recupera todas las fuentes relacionadas con las máquinas
             * autorizadas.
             *
             * Esto replica el alcance de fuentes utilizado por el
             * Follow Up general. La consulta SQL posterior seguirá
             * filtrando únicamente la máquina seleccionada.
             */
            const servers = await Index_1.Codes.findAll({
                attributes: ["key", "type", "cryServer"],
                include: [
                    {
                        model: Machine_1.Machine,
                        required: true,
                        as: "Machine",
                        where: {
                            status: true,
                            machineCode: {
                                [sequelize_1.Op.in]: authorizedMachineCodes,
                            },
                        },
                        attributes: [],
                    },
                ],
                logging: false,
            });
            const tenantsGacs = [];
            servers.forEach((server) => {
                try {
                    if (Number(server.type) !== 2) {
                        return;
                    }
                    const decryptedServer = (0, crypto_1.decrypt)(server.cryServer);
                    const [host, database] = decryptedServer.split("|");
                    if (!host || !database) {
                        console.error("Follow Up Details encontró una configuración GACS inválida:", {
                            key: server.key,
                        });
                        return;
                    }
                    const alreadyExists = tenantsGacs.some((tenant) => tenant.host === host && tenant.database === database);
                    if (alreadyExists) {
                        return;
                    }
                    tenantsGacs.push({
                        name: server.key,
                        host,
                        database,
                        username: "tepicsa",
                        password: "tepsa59$",
                    });
                }
                catch (error) {
                    console.error("No fue posible preparar una fuente para Follow Up Details:", {
                        key: server.key,
                        error,
                    });
                }
            });
            if (tenantsGacs.length === 0) {
                return res.status(404).json({
                    error: "No se encontró una fuente GACS asociada con la máquina solicitada.",
                });
            }
            const detailPromises = tenantsGacs.map(async (tenant) => {
                const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
                const pieces = await this.withTimeout(this.getFollowUpInspectionDetailsACS(connection, machine, startDate, endDate, shift), 30000);
                const result = {
                    source: String(tenant.name),
                    pieces,
                };
                console.log("Resultado por fuente de Follow Up Details:", {
                    machine,
                    day,
                    shift,
                    source: tenant.name,
                    host: tenant.host,
                    database: tenant.database,
                    pieces: pieces.length,
                    firstLabel: pieces[0]?.prodlbl_no ?? null,
                });
                return result;
            });
            /*
             * Si una fuente falla, se conservan los resultados
             * obtenidos de las demás fuentes.
             */
            const detailResults = await Promise.allSettled(detailPromises);
            const pieces = [];
            detailResults.forEach((result, index) => {
                if (result.status === "rejected") {
                    console.error("Una fuente GACS de Follow Up Details no pudo consultarse:", {
                        tenant: tenantsGacs[index]?.name,
                        host: tenantsGacs[index]?.host,
                        database: tenantsGacs[index]?.database,
                        reason: result.reason,
                    });
                    return;
                }
                result.value.pieces.forEach((rawPiece) => {
                    pieces.push(this.normalizeInspectionPiece(rawPiece, result.value.source));
                });
            });
            /*
             * Orden cronológico de inspección.
             */
            pieces.sort((first, second) => {
                const firstDate = new Date(first.insp_dt).getTime();
                const secondDate = new Date(second.insp_dt).getTime();
                if (Number.isNaN(firstDate) || Number.isNaN(secondDate)) {
                    return first.prodlbl_no.localeCompare(second.prodlbl_no);
                }
                return firstDate - secondDate;
            });
            const response = {
                filters: {
                    fecha: `${year}-${String(month).padStart(2, "0")}-01`,
                    machine,
                    day,
                    shift,
                },
                operationalRange: {
                    startDate,
                    endDate,
                },
                expectedCount,
                returnedCount: pieces.length,
                generatedAt: new Date().toISOString(),
                pieces,
            };
            console.log("Follow Up Details generado:", {
                machine,
                day,
                shift,
                expectedCount,
                returnedCount: response.returnedCount,
                sources: tenantsGacs.length,
            });
            return res.json(response);
        }
        catch (error) {
            console.error("No fue posible generar Follow Up Details:", error);
            return res.status(500).json({
                error: error instanceof Error
                    ? error.message
                    : "No fue posible obtener el detalle de las piezas inspeccionadas.",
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
    static getFollowUpProductionACS = async (sequelize, startDate, endDate) => {
        /*
         * Se calcula el minuto del día:
         *
         * 06:51 = 411
         * 16:51 = 1011
         * 01:50 = 110
         */
        const query = `
                SELECT
            line_c,
            SHORTPART,
            DAY,
            SHIFT,
            COUNT(*) AS PROD
        FROM (
            SELECT
                line_c,

                UPPER(
                    LTRIM(
                        RTRIM(
                            SUBSTRING(
                                prodlbl_no,
                                5,
                                4
                            )
                        )
                    )
                ) AS SHORTPART,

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
                AND UPPER(
                    LTRIM(
                        RTRIM(
                            wrkproc_c
                        )
                    )
                ) =
                    'P2'
        ) AS FollowUpProduction
        WHERE
            DAY > 0
        GROUP BY
            line_c,
            SHORTPART,
            DAY,
            SHIFT
        ORDER BY
            line_c,
            SHORTPART,
            DAY,
            SHIFT
    `;
        return sequelize.query(query, {
            replacements: {
                START: startDate,
                ENDS: endDate,
            },
            type: sequelize_1.QueryTypes.SELECT,
            logging: false,
        });
    };
    /*
     * Obtiene las piezas individuales de una máquina dentro
     * de un día operativo y, opcionalmente, de un turno.
     */
    static getFollowUpInspectionDetailsACS = async (sequelize, machine, startDate, endDate, shift) => {
        const query = `
        SELECT
            Detail.prodlbl_no,
            Detail.wrkproc_c,
            Detail.insp_dt,
            Detail.caselbl_no,
            Detail.case_qty,
            Detail.stkin_dt,
            Detail.prod_section_c,
            Detail.insp_section_c,
            Detail.sub_section_c,
            Detail.line_c,
            Detail.group_c,
            Detail.shift,
            Detail.shift_st_dt,
            Detail.inspatrn_c,
            Detail.worker_c1,
            Detail.worker_c2,
            Detail.worker_c3,
            Detail.crct_brd_no,
            Detail.product_no,
            Detail.cusdesch_c1,
            Detail.cusdesch_c2,
            Detail.intdesch_c,
            Detail.dlvy_note_no,
            Detail.cust_c,
            Detail.carmdl_c,
            Detail.rslt_flg,
            Detail.action_tp,
            Detail.stkin_tp,
            Detail.prod_cat,
            Detail.recv_reinsp_tp,
            Detail.old_prodlbl_no,
            Detail.std_prod_ref,
            Detail.lot_no,
            Detail.USER_ID,
            Detail.trml_nm,
            Detail.ent_dt,
            Detail.upd_dt,
            Detail.worker_c4,
            Detail.worker_c5,
            Detail.worker_c6,
            Detail.worker_c7,
            Detail.worker_c8,
            Detail.ProdID_Sd_S,
            Detail.ProdID_Sd_L,
            Detail.ProdID_Sd_R,
            Detail.qasending_flg,
            Detail.QRlbl_no,
            Detail.Prodlblserial,
            Detail.Caselblserial,
            Detail.operationalDay,
            Detail.operationalShift
        FROM (
            SELECT
                R.*,

                DATEPART(
                    DAY,
                    CASE
                        WHEN
                            (
                                DATEPART(
                                    HOUR,
                                    R.insp_dt
                                ) * 60
                            ) +
                            DATEPART(
                                MINUTE,
                                R.insp_dt
                            ) < 411
                        THEN
                            DATEADD(
                                DAY,
                                -1,
                                R.insp_dt
                            )
                        ELSE
                            R.insp_dt
                    END
                ) AS operationalDay,

                CASE
                    WHEN
                        (
                            (
                                DATEPART(
                                    HOUR,
                                    R.insp_dt
                                ) * 60
                            ) +
                            DATEPART(
                                MINUTE,
                                R.insp_dt
                            )
                        ) >= 411
                        AND
                        (
                            (
                                DATEPART(
                                    HOUR,
                                    R.insp_dt
                                ) * 60
                            ) +
                            DATEPART(
                                MINUTE,
                                R.insp_dt
                            )
                        ) < 1011
                    THEN 1

                    WHEN
                        (
                            (
                                DATEPART(
                                    HOUR,
                                    R.insp_dt
                                ) * 60
                            ) +
                            DATEPART(
                                MINUTE,
                                R.insp_dt
                            )
                        ) >= 1011
                        OR
                        (
                            (
                                DATEPART(
                                    HOUR,
                                    R.insp_dt
                                ) * 60
                            ) +
                            DATEPART(
                                MINUTE,
                                R.insp_dt
                            )
                        ) < 110
                    THEN 2

                    ELSE 3
                END AS operationalShift
            FROM
                insp_res R
            WHERE
                R.insp_dt >=
                    :START
                AND R.insp_dt <
                    :ENDS
                AND UPPER(
                    LTRIM(
                        RTRIM(
                            R.line_c
                        )
                    )
                ) =
                    :MACHINE
                AND UPPER(
                    LTRIM(
                        RTRIM(
                            R.wrkproc_c
                        )
                    )
                ) =
                    'P2'
        ) AS Detail
        WHERE
            (
                :SHIFT IS NULL
                OR Detail.operationalShift =
                    :SHIFT
            )
        ORDER BY
            Detail.insp_dt ASC,
            Detail.prodlbl_no ASC
    `;
        return sequelize.query(query, {
            replacements: {
                START: startDate,
                ENDS: endDate,
                MACHINE: machine,
                SHIFT: shift,
            },
            type: sequelize_1.QueryTypes.SELECT,
            logging: false,
        });
    };
    /*
     * REPORTE DE PRODUCCIÓN EXISTENTE
     *
     * Este método se conserva para no modificar
     * el comportamiento actual de /report/production.
     */
    static Report = async (req, res) => {
        const tenantsGacs = [];
        const tenantsIGHS = [];
        const fecha = req.params?.fecha || req.body?.fecha || req.query?.fecha;
        console.error("fecha: " + fecha);
        const dt = new Date((fecha ?? "2025-04-01").toString());
        console.log(dt);
        dt.setDate(0);
        console.log(dt);
        const inicioSiguienteMes = new Date(dt.getFullYear(), dt.getMonth() + 1, 1);
        console.log(inicioSiguienteMes);
        let data = [];
        const servers = await Index_1.Codes.findAll({
            attributes: ["key", "type", "cryServer"],
            include: [
                {
                    model: Machine_1.Machine,
                    required: true,
                    as: "Machine",
                    attributes: [],
                },
            ],
        });
        for (let index = 0; index < servers.length; index++) {
            try {
                if (servers[index].type == 2) {
                    if (tenantsGacs.filter((x) => x.name == servers[index].name).length == 0) {
                        const cry = (0, crypto_1.decrypt)(servers[index].cryServer);
                        tenantsGacs.push({
                            name: servers[index].key,
                            host: cry.split("|")[0],
                            database: cry.split("|")[1],
                            username: "tepicsa",
                            password: "tepsa59$",
                        });
                    }
                }
                else if (servers[index].type == 1) {
                    if (tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0) {
                        const cryighs = (0, crypto_1.decrypt)(servers[index].cryServer);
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
            }
            catch (error) {
                console.log(error);
            }
        }
        console.log(tenantsIGHS);
        const promises = tenantsGacs.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
            return this.withTimeout(this.getReportACS(connection, dt, inicioSiguienteMes), 10000);
        });
        const promisesIGHS = tenantsIGHS.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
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
            const machine = result.value;
            if (index === 0) {
                data = machine;
                continue;
            }
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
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
            const machine = result.value;
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
                if (existing) {
                    existing.PROD =
                        Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);
                    return;
                }
                data.push(element);
            });
        }
        const plantMachines = await Plants_1.Plants.findAll({
            where: {
                status: true,
            },
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine",
                    required: true,
                },
                {
                    model: Index_1.Codes,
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
    static IPD = async (req, res) => {
        const tenantsGacs = [];
        const tenantsIGHS = [];
        let data = [];
        const servers = await Index_1.Codes.findAll({
            attributes: ["key", "type", "cryServer"],
            include: [
                {
                    model: Machine_1.Machine,
                    required: true,
                    as: "Machine",
                    attributes: [],
                },
            ],
        });
        for (let index = 0; index < servers.length; index++) {
            try {
                if (servers[index].type == 2) {
                    if (tenantsGacs.filter((x) => x.name == servers[index].name).length == 0) {
                        const cry = (0, crypto_1.decrypt)(servers[index].cryServer);
                        tenantsGacs.push({
                            name: servers[index].key,
                            host: cry.split("|")[0],
                            database: cry.split("|")[1],
                            username: "tepicsa",
                            password: "tepsa59$",
                        });
                    }
                }
                else if (servers[index].type == 1) {
                    if (tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0) {
                        const cryighs = (0, crypto_1.decrypt)(servers[index].cryServer);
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
            }
            catch (error) {
                console.log(error);
            }
        }
        const promises = tenantsGacs.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
            return this.withTimeout(this.getReportAllACS(connection), 10000);
        });
        const promisesIGHS = tenantsIGHS.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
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
            const machine = result.value;
            if (index === 0) {
                data = machine;
                continue;
            }
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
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
            const machine = result.value;
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
                if (existing) {
                    existing.PROD =
                        Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);
                    return;
                }
                data.push(element);
            });
        }
        const plantMachines = await Plants_1.Plants.findAll({
            where: {
                status: true,
            },
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine",
                    required: true,
                },
                {
                    model: Index_1.Codes,
                    as: "Codes",
                    required: true,
                },
            ],
        });
        const report = [];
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
    static IPDByPlant = async (req, res) => {
        const { Plantid } = req.params;
        const tenantsGacs = [];
        const tenantsIGHS = [];
        let data = [];
        const servers = await Index_1.Codes.findAll({
            attributes: ["key", "type", "cryServer"],
            include: [
                {
                    model: Machine_1.Machine,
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
                    if (tenantsGacs.filter((x) => x.name == servers[index].name).length == 0) {
                        const cry = (0, crypto_1.decrypt)(servers[index].cryServer);
                        tenantsGacs.push({
                            name: servers[index].key,
                            host: cry.split("|")[0],
                            database: cry.split("|")[1],
                            username: "tepicsa",
                            password: "tepsa59$",
                        });
                    }
                }
                else if (servers[index].type == 1) {
                    if (tenantsIGHS.filter((x) => x.name == servers[index].name).length == 0) {
                        const cryighs = (0, crypto_1.decrypt)(servers[index].cryServer);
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
            }
            catch (error) {
                console.log(error);
            }
        }
        const promises = tenantsGacs.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
            return this.withTimeout(this.getReportAllByYearACS(connection), 10000);
        });
        const promisesIGHS = tenantsIGHS.map(async (tenant) => {
            const connection = await (0, TenantConnection_1.TenantConnection)(tenant);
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
            const machine = result.value;
            if (index === 0) {
                data = machine;
                continue;
            }
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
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
            const machine = result.value;
            machine.forEach((element) => {
                const existing = data.find((current) => current.line_c === element.line_c &&
                    Number(current.DAY) === Number(element.DAY) &&
                    Number(current.SHIFT) === Number(element.SHIFT));
                if (existing) {
                    existing.PROD =
                        Number(existing.PROD ?? 0) + Number(element.PROD ?? 0);
                    return;
                }
                data.push(element);
            });
        }
        const plantMachines = await Plants_1.Plants.findAll({
            where: {
                status: true,
                id: Plantid,
            },
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine",
                    required: true,
                },
                {
                    model: Index_1.Codes,
                    as: "Codes",
                    required: true,
                },
            ],
        });
        const report = [];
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
    static normalizes = (text) => {
        return text.replace(/\\+/g, "\\");
    };
    static getReportACS = async (sequelize, fecha, fin) => {
        const dt = {
            START: "",
            END: "",
        };
        const data = process.env.HOURSTA.split("|");
        dt.START = (0, Gnr_1.formatDate)(new Date(fecha)) + " " + data[0] + ":00:00";
        dt.END = (0, Gnr_1.formatDate)(new Date(fin)) + " " + data[0] + ":00:00";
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
        return sequelize.query(query, {
            replacements: {
                START: dt.START,
                ENDS: dt.END,
            },
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static getReportAllACS = async (sequelize) => {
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
        return sequelize.query(query, {
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static getReportAllByYearACS = async (sequelize) => {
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
        return sequelize.query(query, {
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static getReportIGHS = async (sequelize) => {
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
        return sequelize.query(query, {
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static getReportAllIGHS = async (sequelize) => {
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
        return sequelize.query(query, {
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static getReportAllByYearIGHS = async (sequelize) => {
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
        return sequelize.query(query, {
            type: sequelize_1.QueryTypes.SELECT,
        });
    };
    static withTimeout = (promise, ms) => {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), ms)),
        ]);
    };
}
exports.ReportController = ReportController;
//# sourceMappingURL=ReportController.js.map