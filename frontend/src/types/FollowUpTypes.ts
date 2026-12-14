import type { Dispatch, SetStateAction } from "react";

import type { Dayjs } from "dayjs";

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

export type FollowUpShiftTotals = {
  shift1: number;
  shift2: number;
  shift3: number;
};

export type FollowUpPlannedShiftTotals = {
  shift1: number;
  shift2: number;
  shift3: number;
};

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

export type FollowUpResponse = {
  month: string;

  generatedAt: string;

  lines: FollowUpLine[];
};

export type FollowUpOutletContext = {
  data: FollowUpResponse | undefined;

  lines: FollowUpLine[];

  fecha: Dayjs | null;

  setFecha: Dispatch<SetStateAction<Dayjs | null>>;

  refetch: () => unknown;
};

/*
 * Representa una pieza individual inspeccionada en GACS.
 *
 * Las propiedades corresponden a las columnas recuperadas
 * de la tabla insp_res.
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

  operationalDay: number;

  operationalShift: 1 | 2 | 3;

  source: string;
};

/*
 * Parámetros enviados al endpoint de detalle.
 *
 * Si shift no se incluye, la consulta devuelve todos
 * los turnos del día operativo.
 */
export type GetFollowUpDetailsParameters = {
  fecha: string;

  machine: string;

  day: number;

  shift?: 1 | 2 | 3;

  expectedCount: number;
};

/*
 * Respuesta del endpoint de piezas inspeccionadas.
 */
export type FollowUpInspectionDetailResponse = {
  filters: {
    fecha: string;

    machine: string;

    day: number;

    shift: 1 | 2 | 3 | null;
  };

  operationalRange: {
    startDate: string;

    endDate: string;
  };

  expectedCount: number | null;

  returnedCount: number;

  generatedAt: string;

  pieces: FollowUpInspectionPiece[];
};
