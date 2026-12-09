export type ProductionRow = {
  line_c: string;
  DAY: number;
  SHIFT: number;
  PROD: number;
  Def?: number;
  MONTH?: number;
};

/*
 * Información diaria de una línea.
 *
 * La producción y la planeación se conservan
 * separadas por turno para poder construir:
 *
 * - La gráfica general.
 * - La gráfica del turno 1.
 * - La gráfica del turno 2.
 * - La gráfica del turno 3.
 */
export type FollowUpDailyProduction = {
  day: number;

  shift1: number;
  shift2: number;
  shift3: number;

  plannedShift1: number;
  plannedShift2: number;
  plannedShift3: number;

  total: number;
  planned: number;
};

/*
 * Producción mensual acumulada por turno.
 */
export type FollowUpShiftTotals = {
  shift1: number;
  shift2: number;
  shift3: number;
};

/*
 * Planeación mensual acumulada por turno.
 */
export type FollowUpPlannedShiftTotals = {
  shift1: number;
  shift2: number;
  shift3: number;
};

/*
 * Información consolidada de una línea.
 */
export type FollowUpLine = {
  machine: string;

  lineName: string;

  programs: string[];

  plantId: number | null;
  plantName: string;

  produced: number;
  planned: number;

  adherence: number;

  missing: number;
  excess: number;

  shifts: FollowUpShiftTotals;

  plannedShifts: FollowUpPlannedShiftTotals;

  daily: FollowUpDailyProduction[];
};

/*
 * Respuesta completa del endpoint:
 *
 * GET /api/report/follow-up?fecha=2026-12-07
 */
export type FollowUpResponse = {
  month: string;

  generatedAt: string;

  lines: FollowUpLine[];
};
