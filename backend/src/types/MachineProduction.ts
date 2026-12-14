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
/*
 * Representa una pieza individual inspeccionada en GACS.
 *
 * Las propiedades corresponden a las 49 columnas existentes
 * en la tabla insp_res.
 *
 * Los campos char y varchar pueden contener espacios finales
 * en SQL Server. El controlador los normalizará antes de
 * devolverlos al frontend.
 */
export type FollowUpInspectionPiece = {
  prodlbl_no: string;
  wrkproc_c: string;
  insp_dt: string;

  caselbl_no: string | null;
  case_qty: number;
  stkin_dt: string | null;

  prod_section_c: string;
  insp_section_c: string;
  sub_section_c: string | null;

  line_c: string;
  group_c: string | null;

  shift: string;
  shift_st_dt: string | null;

  inspatrn_c: string | null;

  worker_c1: string;
  worker_c2: string | null;
  worker_c3: string | null;
  worker_c4: string | null;
  worker_c5: string | null;
  worker_c6: string | null;
  worker_c7: string | null;
  worker_c8: string | null;

  crct_brd_no: string | null;

  product_no: string;

  cusdesch_c1: string;
  cusdesch_c2: string;
  intdesch_c: string | null;

  dlvy_note_no: string | null;

  cust_c: string;
  carmdl_c: string;

  rslt_flg: boolean;

  action_tp: string;
  stkin_tp: string;

  prod_cat: string | null;
  recv_reinsp_tp: string | null;

  old_prodlbl_no: string | null;
  std_prod_ref: string | null;

  lot_no: string | null;

  USER_ID: string;
  trml_nm: string;

  ent_dt: string;
  upd_dt: string;

  ProdID_Sd_S: string | null;
  ProdID_Sd_L: string | null;
  ProdID_Sd_R: string | null;

  qasending_flg: string | null;

  QRlbl_no: string | null;
  Prodlblserial: string | null;
  Caselblserial: string | null;

  /*
   * Campos calculados por el nuevo endpoint.
   *
   * No existen físicamente en insp_res.
   */
  operationalDay: number;
  operationalShift: 1 | 2 | 3;

  /*
   * Identifica la fuente GACS donde se encontró
   * el registro.
   */
  source: string;
};

/*
 * Filtros aceptados por el endpoint de detalle.
 *
 * shift es opcional:
 *
 * Sin shift:
 * devuelve todos los turnos del día operativo.
 *
 * Con shift:
 * devuelve únicamente el turno solicitado.
 */
export type FollowUpInspectionDetailFilters = {
  fecha: string;
  machine: string;
  day: number;
  shift: 1 | 2 | 3 | null;
};

/*
 * Respuesta completa del endpoint de detalle.
 *
 * La propiedad expectedCount contiene el valor mostrado
 * en la gráfica o tabla.
 *
 * La propiedad returnedCount indica cuántas piezas fueron
 * encontradas realmente en insp_res.
 *
 * Esto permitirá detectar inmediatamente cualquier
 * diferencia entre el total agrupado y el detalle.
 */
export type FollowUpInspectionDetailResponse = {
  filters: FollowUpInspectionDetailFilters;

  operationalRange: {
    startDate: string;
    endDate: string;
  };

  expectedCount: number | null;
  returnedCount: number;

  generatedAt: string;

  pieces: FollowUpInspectionPiece[];
};
