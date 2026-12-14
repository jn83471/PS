import { Router } from "express";

import { autenticate } from "../Middlewares/params/auth";

import { ReportController } from "../Controllers/ReportController";

const router = Router();

router.get("/production", autenticate, ReportController.Report);

/*
 * Devuelve la información consolidada para Follow Up:
 *
 * - Producción mensual.
 * - Planeación mensual.
 * - Producción y planeación diaria por turno.
 */
router.get("/follow-up", autenticate, ReportController.FollowUp);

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
router.get("/follow-up/details", autenticate, ReportController.FollowUpDetails);

router.get("/IPD", ReportController.IPD);

router.get("/IPD/:Plantid", ReportController.IPDByPlant);

export default router;
