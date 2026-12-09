import { useMemo } from "react";

import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

/*
 * Highcharts debe importarse como instancia predeterminada.
 *
 * El wrapper utiliza internamente:
 *
 * highcharts[constructorType](...)
 *
 * Con "import * as Highcharts", Vite puede entregar el objeto
 * completo del módulo y no la instancia que contiene chart().
 */
import Highcharts from "highcharts";

/*
 * En la versión instalada del wrapper, la exportación nombrada
 * se resuelve correctamente como componente React.
 */
import { HighchartsReact } from "highcharts-react-official";

import type {
  FollowUpDailyProduction,
  FollowUpLine,
} from "../../../types/FollowUpTypes";

type FollowUpModalProps = {
  open: boolean;

  line: FollowUpLine | null;

  month: string;

  onClose: () => void;
};

type ChartSectionProps = {
  title: string;

  subtitle: string;

  daily: FollowUpDailyProduction[];

  producedValues: number[];

  plannedValues: number[];
};

type ShiftChartInformation = {
  shift: number;

  title: string;

  schedule: string;

  produced: number[];

  planned: number[];
};

const formatNumber = (value: unknown): string => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) {
    return "0";
  }

  return numericValue.toLocaleString("es-MX");
};

const formatMonth = (month: string): string => {
  const match = month.match(/^(\d{4})-(\d{2})$/);

  if (!match) {
    return month;
  }

  const year = Number(match[1]);

  const monthIndex = Number(match[2]) - 1;

  return new Intl.DateTimeFormat("es-MX", {
    month: "long",

    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
};

const getDifferenceClasses = (value: number): string => {
  if (value < 0) {
    return ["bg-red-50", "text-red-700"].join(" ");
  }

  if (value > 0) {
    return ["bg-green-50", "text-green-700"].join(" ");
  }

  return ["bg-gray-50", "text-gray-600"].join(" ");
};

/*
 * Muestra una gráfica combinada y su tabla diaria.
 *
 * Producción:
 * columnas azules en el eje Y izquierdo.
 *
 * Planeación:
 * línea roja en el eje Y derecho.
 */
const ChartSection = ({
  title,
  subtitle,
  daily,
  producedValues,
  plannedValues,
}: ChartSectionProps) => {
  const categories = useMemo(
    () => daily.map((item) => String(item.day)),
    [daily],
  );

  const normalizedProducedValues = useMemo(
    () =>
      daily.map((_, index) => {
        const value = Number(producedValues[index] ?? 0);

        return Number.isFinite(value) ? value : 0;
      }),
    [daily, producedValues],
  );

  const normalizedPlannedValues = useMemo(
    () =>
      daily.map((_, index) => {
        const value = Number(plannedValues[index] ?? 0);

        return Number.isFinite(value) ? value : 0;
      }),
    [daily, plannedValues],
  );

  const differences = useMemo(
    () =>
      normalizedProducedValues.map(
        (produced, index) => produced - normalizedPlannedValues[index],
      ),
    [normalizedProducedValues, normalizedPlannedValues],
  );

  const options = useMemo<Highcharts.Options>(
    () => ({
      chart: {
        type: "column",

        backgroundColor: "transparent",

        height: 360,

        spacingTop: 20,

        spacingRight: 30,

        spacingBottom: 10,

        spacingLeft: 20,

        /*
         * Permite ajustar la gráfica cuando la modal
         * cambia de tamaño.
         */
        reflow: true,
      },

      title: {
        text: undefined,
      },

      credits: {
        enabled: false,
      },

      /*
       * No requiere cargar el módulo exporting porque
       * el botón permanece deshabilitado.
       */
      exporting: {
        enabled: false,
      },

      legend: {
        enabled: true,

        align: "center",

        verticalAlign: "bottom",

        itemStyle: {
          color: "#374151",

          fontWeight: "600",
        },
      },

      xAxis: {
        categories,

        title: {
          text: "Día del mes",

          style: {
            color: "#4b5563",

            fontWeight: "600",
          },
        },

        /*
         * Highcharts 13 espera un arreglo de ángulos.
         *
         * Un arreglo vacío desactiva la rotación
         * automática sin producir error de TypeScript.
         */
        labels: {
          autoRotation: [],

          rotation: 0,

          step: 1,

          style: {
            color: "#4b5563",

            fontSize: "10px",
          },
        },

        tickInterval: 1,

        tickLength: 4,

        lineColor: "#d1d5db",

        tickColor: "#d1d5db",
      },

      yAxis: [
        {
          min: 0,

          allowDecimals: false,

          title: {
            text: "Piezas producidas",

            style: {
              color: "#2563eb",

              fontWeight: "600",
            },
          },

          labels: {
            style: {
              color: "#4b5563",
            },
          },

          gridLineColor: "#e5e7eb",

          gridLineDashStyle: "Dash",
        },

        {
          min: 0,

          allowDecimals: false,

          title: {
            text: "Piezas planeadas",

            style: {
              color: "#dc2626",

              fontWeight: "600",
            },
          },

          labels: {
            style: {
              color: "#dc2626",
            },
          },

          opposite: true,

          gridLineWidth: 0,
        },
      ],

      tooltip: {
        shared: true,

        valueDecimals: 0,

        valueSuffix: " pzas",

        borderColor: "#d1d5db",

        backgroundColor: "rgba(255, 255, 255, 0.96)",
      },

      plotOptions: {
        series: {
          animation: {
            duration: 250,
          },

          states: {
            inactive: {
              opacity: 1,
            },
          },
        },

        column: {
          borderRadius: 3,

          borderWidth: 0,

          pointPadding: 0.08,

          groupPadding: 0.08,

          maxPointWidth: 28,
        },

        line: {
          lineWidth: 3,

          marker: {
            enabled: true,

            radius: 3,

            lineWidth: 1,

            lineColor: "#dc2626",

            fillColor: "#ffffff",
          },
        },
      },

      series: [
        {
          type: "column",

          id: "produced-series",

          name: "Producidas",

          yAxis: 0,

          color: "#2563eb",

          data: normalizedProducedValues,
        },

        {
          type: "line",

          id: "planned-series",

          name: "Planeadas",

          yAxis: 0,

          color: "#dc2626",

          zIndex: 3,

          data: normalizedPlannedValues,
        },
      ],
    }),
    [categories, normalizedProducedValues, normalizedPlannedValues],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 px-5 py-4">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>

        <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
      </div>

      {/*
       * El ancho y la altura explícitos garantizan que
       * Highcharts encuentre espacio para dibujar dentro
       * del Dialog de Material UI.
       */}
      <div className="h-[380px] w-full px-3 py-4 sm:px-5">
        <HighchartsReact
          highcharts={Highcharts}
          constructorType="chart"
          options={options}
          containerProps={{
            style: {
              width: "100%",

              height: "100%",
            },
          }}
        />
      </div>

      <div className="overflow-x-auto border-t border-gray-200">
        <table className="min-w-max border-collapse text-center text-xs">
          <thead>
            <tr className="bg-gray-50">
              <th className="sticky left-0 z-10 min-w-32 border-b border-r border-gray-200 bg-gray-50 px-3 py-2 text-left font-bold text-gray-700"></th>

              {daily.map((item) => (
                <th
                  key={item.day}
                  className="min-w-16 border-b border-r border-gray-200 px-2 py-2 font-bold text-gray-600"
                >
                  Día {item.day}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            <tr>
              <th className="sticky left-0 z-10 border-b border-r border-gray-200 bg-blue-50 px-3 py-2 text-left font-bold text-blue-800">
                Producidas
              </th>

              {normalizedProducedValues.map((value, index) => (
                <td
                  key={`produced-${daily[index]?.day ?? index}`}
                  className="border-b border-r border-gray-200 bg-blue-50/40 px-2 py-2 font-semibold text-blue-800"
                >
                  {formatNumber(value)}
                </td>
              ))}
            </tr>

            <tr>
              <th className="sticky left-0 z-10 border-b border-r border-gray-200 bg-red-50 px-3 py-2 text-left font-bold text-red-800">
                Planeadas
              </th>

              {normalizedPlannedValues.map((value, index) => (
                <td
                  key={`planned-${daily[index]?.day ?? index}`}
                  className="border-b border-r border-gray-200 bg-red-50/40 px-2 py-2 font-semibold text-red-800"
                >
                  {formatNumber(value)}
                </td>
              ))}
            </tr>

            <tr>
              <th className="sticky left-0 z-10 border-r border-gray-200 bg-gray-100 px-3 py-2 text-left font-bold text-gray-800">
                Diferencia
              </th>

              {differences.map((value, index) => (
                <td
                  key={`difference-${daily[index]?.day ?? index}`}
                  className={[
                    "border-r",
                    "border-gray-200",
                    "px-2",
                    "py-2",
                    "font-bold",
                    getDifferenceClasses(value),
                  ].join(" ")}
                >
                  {formatNumber(value)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const FollowUpModal = ({
  open,
  line,
  month,
  onClose,
}: FollowUpModalProps) => {
  const visibleShifts = useMemo<ShiftChartInformation[]>(() => {
    if (!line) {
      return [];
    }

    const shifts: ShiftChartInformation[] = [
      {
        shift: 1,

        title: "Turno 1",

        schedule: "06:51 a 16:50",

        produced: line.daily.map((item) => Number(item.shift1 ?? 0)),

        planned: line.daily.map((item) => Number(item.plannedShift1 ?? 0)),
      },

      {
        shift: 2,

        title: "Turno 2",

        schedule: "16:51 a 01:49",

        produced: line.daily.map((item) => Number(item.shift2 ?? 0)),

        planned: line.daily.map((item) => Number(item.plannedShift2 ?? 0)),
      },

      {
        shift: 3,

        title: "Turno 3",

        schedule: "01:50 a 06:50",

        produced: line.daily.map((item) => Number(item.shift3 ?? 0)),

        planned: line.daily.map((item) => Number(item.plannedShift3 ?? 0)),
      },
    ];

    return shifts.filter(
      (shift) =>
        shift.produced.some((value) => value !== 0) ||
        shift.planned.some((value) => value !== 0),
    );
  }, [line]);

  const generalProduced = useMemo(
    () => line?.daily.map((item) => Number(item.total ?? 0)) ?? [],
    [line],
  );

  const generalPlanned = useMemo(
    () => line?.daily.map((item) => Number(item.planned ?? 0)) ?? [],
    [line],
  );

  if (!line) {
    return null;
  }

  const programs =
    line.programs.length > 0 ? line.programs.join(", ") : "Sin Program";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: "min(96vw, 1500px)",

            maxWidth: "1500px",

            height: "92vh",

            maxHeight: "92vh",

            borderRadius: "18px",

            overflow: "hidden",
          },
        },
      }}
    >
      <div className="flex items-start justify-between border-b border-gray-200 bg-white px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Follow Up de línea
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-black text-gray-900">
              {line.machine}
            </h2>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              {formatMonth(month)}
            </span>
          </div>

          <p className="mt-1 text-sm font-semibold text-gray-700">
            {line.lineName || "Sin nombre de línea"}
          </p>

          <p className="mt-1 text-xs text-gray-500">
            {line.plantName}
            {" • "}
            {programs}
          </p>
        </div>

        <Tooltip title="Cerrar">
          <IconButton type="button" aria-label="Cerrar modal" onClick={onClose}>
            <CloseRoundedIcon />
          </IconButton>
        </Tooltip>
      </div>

      <DialogContent
        sx={{
          padding: 0,

          backgroundColor: "#f3f4f6",
        }}
      >
        <div className="space-y-4 p-4 sm:p-5">
          <section className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Producidas
              </p>

              <p className="mt-1 text-2xl font-black text-blue-700">
                {formatNumber(line.produced)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Planeadas
              </p>

              <p className="mt-1 text-2xl font-black text-red-700">
                {formatNumber(line.planned)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Adherencia
              </p>

              <p className="mt-1 text-2xl font-black text-gray-900">
                {line.adherence}%
              </p>
            </div>
          </section>

          <ChartSection
            title="Producción total"
            subtitle="Comparación diaria de producción total contra planeación total."
            daily={line.daily}
            producedValues={generalProduced}
            plannedValues={generalPlanned}
          />

          {visibleShifts.map((shift) => (
            <ChartSection
              key={shift.shift}
              title={shift.title}
              subtitle={`Horario operativo: ${shift.schedule}. La producción posterior a medianoche pertenece al día en que inició el turno.`}
              daily={line.daily}
              producedValues={shift.produced}
              plannedValues={shift.planned}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
