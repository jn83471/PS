export type ProductionRow = {
    line_c: string
    DAY: number
    SHIFT: number
    PROD: number
    Def?: number
    MONTH?: number
}

/*
 * Producción de una línea durante un día operativo.
 *
 * El día operativo comienza a las 06:51 y termina
 * a las 06:50 del día siguiente.
 */
export type FollowUpDailyProduction = {
    day: number

    shift1: number
    shift2: number
    shift3: number

    total: number
}

/*
 * Producción mensual acumulada por turno.
 */
export type FollowUpShiftTotals = {
    shift1: number
    shift2: number
    shift3: number
}

/*
 * Información consolidada de una línea.
 *
 * Una línea puede tener varios registros de planeación
 * asociados a distintos Shortpart. El campo planned
 * contendrá la suma de d1 a d31 de todos esos registros.
 *
 * El campo produced contendrá toda la producción real
 * registrada para el mismo código de máquina.
 */
export type FollowUpLine = {
    machine: string

    lineName: string

    programs: string[]

    plantId: number | null
    plantName: string

    produced: number
    planned: number

    adherence: number

    missing: number
    excess: number

    shifts: FollowUpShiftTotals

    daily: FollowUpDailyProduction[]
}

/*
 * Respuesta completa del endpoint:
 *
 * GET /api/report/follow-up?fecha=2026-12-07
 */
export type FollowUpResponse = {
    month: string

    generatedAt: string

    lines: FollowUpLine[]
}