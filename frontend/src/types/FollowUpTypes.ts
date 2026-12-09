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
