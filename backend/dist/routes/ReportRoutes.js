"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../Middlewares/params/auth");
const ReportController_1 = require("../Controllers/ReportController");
const router = (0, express_1.Router)();
router.get("/production", auth_1.autenticate, ReportController_1.ReportController.Report);
/*
 * Devuelve la información consolidada para Follow Up:
 *
 * - Producción mensual.
 * - Planeación mensual.
 * - Producción y planeación diaria por turno.
 */
router.get("/follow-up", auth_1.autenticate, ReportController_1.ReportController.FollowUp);
/*
 * NUEVA RUTA:
 *
 * Devuelve las piezas individuales que conforman un total
 * de producción mostrado en una gráfica o tabla.
 *
 * Ejemplo general:
 *
 * GET /api/report/follow-up/details
 *     ?fecha=2026-12-01
 *     &machine=085
 *     &day=1
 *     &expectedCount=400
 *
 * Ejemplo por turno:
 *
 * GET /api/report/follow-up/details
 *     ?fecha=2026-12-01
 *     &machine=085
 *     &day=1
 *     &shift=1
 *     &expectedCount=250
 */
router.get("/follow-up/details", auth_1.autenticate, ReportController_1.ReportController.FollowUpDetails);
router.get("/IPD", ReportController_1.ReportController.IPD);
router.get("/IPD/:Plantid", ReportController_1.ReportController.IPDByPlant);
exports.default = router;
//# sourceMappingURL=ReportRoutes.js.map