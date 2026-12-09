import { useMemo, useState } from "react";

import { Outlet } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";

import type { Dayjs } from "dayjs";

import dayjs from "dayjs";

import { GetFollowUp } from "../../../api/ReportApi";

export const Production = () => {
  const [fecha, setFecha] = useState<Dayjs | null>(dayjs());

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["FollowUp", fecha?.format("YYYY-MM-DD")],

    queryFn: () => GetFollowUp(fecha?.format("YYYY-MM-DD") ?? ""),

    enabled: fecha !== null,

    retry: false,

    staleTime: 30 * 1000,

    refetchInterval: 30 * 1000,
  });

  /*
   * Omite las líneas que no tienen producción
   * ni planeación.
   *
   * Una línea permanece visible si cumple al menos
   * una de estas condiciones:
   *
   * - Tiene producción real.
   * - Tiene producción planeada.
   *
   * Ejemplos:
   *
   * produced: 0, planned: 0
   * Resultado: se omite.
   *
   * produced: 0, planned: 500
   * Resultado: se muestra para identificar que todavía
   * no ha iniciado la producción planeada.
   *
   * produced: 300, planned: 0
   * Resultado: se muestra para identificar producción
   * realizada sin planeación.
   */
  const relevantLines = useMemo(() => {
    const lines = data?.lines ?? [];

    return lines.filter((line) => {
      const produced = Number(line.produced ?? 0);

      const planned = Number(line.planned ?? 0);

      return produced !== 0 || planned !== 0;
    });
  }, [data?.lines]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />

          <p className="mt-3 text-sm font-medium text-gray-600">
            Cargando Follow Up...
          </p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4">
        <h2 className="font-bold text-red-700">
          No fue posible cargar Follow Up
        </h2>

        <p className="mt-1 text-sm text-red-600">
          {error instanceof Error
            ? error.message
            : "Ocurrió un error inesperado."}
        </p>
      </div>
    );
  }

  return (
    <Outlet
      context={{
        data,
        lines: relevantLines,
        fecha,
        setFecha,
        refetch,
      }}
    />
  );
};
