import { isAxiosError } from "axios";

import api from "../lib/axios";

import type {
  FollowUpInspectionDetailResponse,
  FollowUpResponse,
  GetFollowUpDetailsParameters,
} from "../types/FollowUpTypes";

export type ProductionRecord = {
  line_c: string;
  DAY: number | string;
  SHIFT: number | string;
  PROD: number | string;
};

export type ProductionMachine = {
  id?: number;
  machineCode: string;
  PlantId?: number;
  CodesId?: number;
  status?: boolean;
};

export type ProductionPlantCode = {
  id?: number;
  name?: string;
  key?: string;
};

export type ProductionPlant = {
  id?: number;
  name: string;

  Codes?: ProductionPlantCode | null;

  Machine?: ProductionMachine[];

  Machines?: ProductionMachine[];
};

export type ProductionResponse = {
  data: ProductionRecord[];

  plant: ProductionPlant[];
};

export async function GetProduction(
  fecha: string,
): Promise<ProductionResponse> {
  try {
    const url = "/report/production";

    const { data } = await api.get<ProductionResponse>(url, {
      params: {
        fecha,
      },
    });

    return {
      data: Array.isArray(data?.data) ? data.data : [],

      plant: Array.isArray(data?.plant) ? data.plant : [],
    };
  } catch (error) {
    if (isAxiosError(error)) {
      const responseData = error.response?.data as
        | {
            error?: string;
          }
        | undefined;

      throw new Error(
        responseData?.error ??
          error.message ??
          "No fue posible obtener la producción.",
        {
          cause: error,
        },
      );
    }

    throw new Error("Ocurrió un error inesperado al obtener la producción.", {
      cause: error,
    });
  }
}

/*
 * Obtiene toda la información necesaria para Follow Up:
 *
 * - Planeación y producción mensual por línea.
 * - Producción diaria.
 * - Producción por turno.
 * - Información de planta y nombre de línea.
 */
export async function GetFollowUp(fecha: string): Promise<FollowUpResponse> {
  try {
    const url = "/report/follow-up";

    const { data } = await api.get<FollowUpResponse>(url, {
      params: {
        fecha,
      },
    });

    return {
      month: String(data?.month ?? ""),

      generatedAt: String(data?.generatedAt ?? ""),

      lines: Array.isArray(data?.lines) ? data.lines : [],
    };
  } catch (error) {
    if (isAxiosError(error)) {
      const responseData = error.response?.data as
        | {
            error?: string;
          }
        | undefined;

      throw new Error(
        responseData?.error ??
          error.message ??
          "No fue posible obtener Follow Up.",
        {
          cause: error,
        },
      );
    }

    throw new Error("Ocurrió un error inesperado al obtener Follow Up.", {
      cause: error,
    });
  }
}

/*
 * Obtiene bajo demanda todas las piezas inspeccionadas
 * que conforman un total de producción de Follow Up.
 *
 * Si shift no se proporciona, devuelve las piezas de
 * todos los turnos del día operativo.
 */
export async function GetFollowUpDetails(
  parameters: GetFollowUpDetailsParameters,
): Promise<FollowUpInspectionDetailResponse> {
  try {
    const { data } = await api.get<FollowUpInspectionDetailResponse>(
      "/report/follow-up/details",
      {
        params: {
          fecha: parameters.fecha,

          machine: parameters.machine,

          day: parameters.day,

          /*
           * Axios no agrega este parámetro a la URL
           * cuando su valor es undefined.
           */
          shift: parameters.shift,

          expectedCount: parameters.expectedCount,
        },
      },
    );

    return {
      filters: {
        fecha: String(data.filters.fecha ?? ""),

        machine: String(data.filters.machine ?? ""),

        day: Number(data.filters.day ?? 0),

        shift: data.filters.shift ?? null,
      },

      operationalRange: {
        startDate: String(data.operationalRange.startDate ?? ""),

        endDate: String(data.operationalRange.endDate ?? ""),
      },

      expectedCount: data.expectedCount ?? null,

      returnedCount: Number(data.returnedCount ?? 0),

      generatedAt: String(data.generatedAt ?? ""),

      pieces: Array.isArray(data.pieces) ? data.pieces : [],
    };
  } catch (error) {
    if (isAxiosError(error)) {
      const responseData = error.response?.data as
        | {
            error?: string;
          }
        | undefined;

      throw new Error(
        responseData?.error ??
          error.message ??
          "No fue posible obtener el detalle de las piezas.",
        {
          cause: error,
        },
      );
    }

    throw new Error(
      "Ocurrió un error inesperado al obtener el detalle de las piezas.",
      {
        cause: error,
      },
    );
  }
}