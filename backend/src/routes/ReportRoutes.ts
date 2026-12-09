import {
    Router
} from "express"

import {
    autenticate
} from "../Middlewares/params/auth"

import {
    ReportController
} from "../Controllers/ReportController"

const router =
    Router()

router.get(
    "/production",
    autenticate,
    ReportController.Report
)

/*
 * NUEVA RUTA:
 *
 * Devuelve la información consolidada para Follow Up:
 *
 * - Producción mensual por línea.
 * - Planeación mensual por línea.
 * - Producción diaria por turno.
 * - Totales de los turnos 1, 2 y 3.
 *
 * Se crea como una ruta independiente para evitar modificar
 * el comportamiento actual de /report/production.
 *
 * Ejemplo:
 *
 * GET /api/report/follow-up?fecha=2026-12-07
 */
router.get(
    "/follow-up",
    autenticate,
    ReportController.FollowUp
)

router.get(
    "/IPD",
    ReportController.IPD
)

router.get(
    "/IPD/:Plantid",
    ReportController.IPDByPlant
)

export default router