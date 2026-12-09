import { isAxiosError } from "axios";

import api from "../lib/axios";

import type { FollowUpResponse } from "../types/FollowUpTypes";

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
