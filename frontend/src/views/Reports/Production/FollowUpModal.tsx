import { useMemo, useState } from "react";

import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

import Highcharts from "highcharts";

import { HighchartsReact } from "highcharts-react-official";

import type {
  FollowUpDailyProduction,
  FollowUpLine,
  GetFollowUpDetailsParameters,
} from "../../../types/FollowUpTypes";

import { FollowUpInspectionModal } from "./FollowUpInspectionModal";

type FollowUpModalProps = {
  open: boolean;

  line: FollowUpLine | null;

  month: string;

  onClose: () => void;
};

type ProducedDetailSelection = {
  parameters: GetFollowUpDetailsParameters;

  sectionTitle: string;
};

type ChartSectionProps = {
  title: string;

  subtitle: string;

  daily: FollowUpDailyProduction[];

  producedValues: number[];

  plannedValues: number[];

  /*
   * Si no se proporciona un turno, la sección representa
   * el total general del día operativo.
   */
  shift?: 1 | 2 | 3;

  onProducedClick: (
    day: number,
    produced: number,
    shift: 1 | 2 | 3 | undefined,
    sectionTitle: string,
  ) => void;
};

type ShiftChartInformation = {
  shift: 1 | 2 | 3;

  title: string;

  schedule: string;

  produced: number[];

  planned: number[];
};

const PLANNED_COLOR = "#7c3aed";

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
 * Las columnas azules y las celdas de la fila
 * "Producidas" permiten abrir el detalle de las piezas
 * que conforman el total seleccionado.
 */
const ChartSection = ({
  title,
  subtitle,
  daily,
  producedValues,
  plannedValues,
  shift,
  onProducedClick,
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

        reflow: true,
      },

      title: {
        text: undefined,
      },

      credits: {
        enabled: false,
      },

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
              color: PLANNED_COLOR,

              fontWeight: "600",
            },
          },

          labels: {
            style: {
              color: PLANNED_COLOR,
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

          cursor: "pointer",

          point: {
            events: {
              click: function () {
                const index = this.index;

                const day = daily[index]?.day;

                const produced = normalizedProducedValues[index] ?? 0;

                /*
                 * Los valores cero no abren el detalle
                 * porque no existen piezas que consultar.
                 */
                if (!day || produced <= 0) {
                  return;
                }

                onProducedClick(day, produced, shift, title);
              },
            },
          },
        },

        line: {
          lineWidth: 3,

          marker: {
            enabled: true,

            radius: 3,

            lineWidth: 1,

            lineColor: PLANNED_COLOR,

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

          color: PLANNED_COLOR,

          zIndex: 3,

          data: normalizedPlannedValues,
        },
      ],
    }),
    [
      categories,
      daily,
      normalizedProducedValues,
      normalizedPlannedValues,
      onProducedClick,
      shift,
      title,
    ],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 px-5 py-4">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>

        <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
      </div>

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

      {/*
       * La tabla utiliza todo el ancho disponible y reparte
       * uniformemente el espacio restante entre los días.
       *
       * El primer encabezado conserva un ancho fijo para los
       * nombres Producidas, Planeadas y Diferencia.
       *
       * Los encabezados diarios muestran únicamente el número,
       * en lugar de "Día 1", para aprovechar mejor el espacio.
       */}
      <div className="w-full overflow-hidden border-t border-gray-200">
        <table className="w-full table-fixed border-collapse text-center text-[9px] leading-tight">
          <colgroup>
            <col className="w-[92px]" />

            {daily.map((item) => (
              <col key={`column-day-${item.day}`} />
            ))}
          </colgroup>

          <thead>
            <tr className="bg-gray-50">
              <th className="border-b border-r border-gray-200 bg-gray-50 px-1.5 py-1.5 text-left text-[10px] font-bold text-gray-700">
              
              </th>

              {daily.map((item) => (
                <th
                  key={item.day}
                  className="overflow-hidden border-b border-r border-gray-200 px-0.5 py-1.5 font-bold text-gray-600"
                  title={`Día ${item.day}`}
                >
                  {item.day}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            <tr>
              <th className="border-b border-r border-gray-200 bg-blue-50 px-1.5 py-1.5 text-left text-[10px] font-bold text-blue-800">
                Producidas
              </th>

              {normalizedProducedValues.map((value, index) => {
                const day = daily[index]?.day;

                const hasProduction = value > 0 && day !== undefined;

                return (
                  <td
                    key={`produced-${day ?? index}`}
                    className="overflow-hidden border-b border-r border-gray-200 bg-blue-50/40 p-0 font-semibold text-blue-800"
                  >
                    <button
                      type="button"
                      disabled={!hasProduction}
                      onClick={() => {
                        if (!hasProduction || day === undefined) {
                          return;
                        }

                        onProducedClick(day, value, shift, title);
                      }}
                      title={
                        hasProduction
                          ? `Consultar ${formatNumber(
                              value,
                            )} piezas producidas del día ${day}`
                          : "No hay piezas producidas"
                      }
                      aria-label={
                        hasProduction
                          ? `Consultar ${formatNumber(
                              value,
                            )} piezas producidas del día ${day}`
                          : `Día ${day}: sin piezas producidas`
                      }
                      className={[
                        "block",
                        "w-full",
                        "overflow-hidden",
                        "px-0.5",
                        "py-1.5",
                        "text-center",
                        "text-[9px]",
                        "font-semibold",
                        "leading-tight",
                        "transition-colors",
                        "focus:outline-none",
                        "focus:ring-2",
                        "focus:ring-inset",
                        "focus:ring-blue-500",
                        hasProduction
                          ? "cursor-pointer hover:bg-blue-100 hover:text-blue-900"
                          : "cursor-default text-blue-800",
                      ].join(" ")}
                    >
                      <span className="block overflow-hidden text-ellipsis whitespace-nowrap">
                        {formatNumber(value)}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>

            <tr>
              <th className="border-b border-r border-violet-200 bg-violet-50 px-1.5 py-1.5 text-left text-[10px] font-bold text-violet-800">
                Planeadas
              </th>

              {normalizedPlannedValues.map((value, index) => (
                <td
                  key={`planned-${daily[index]?.day ?? index}`}
                  className="overflow-hidden border-b border-r border-violet-200 bg-violet-50/50 px-0.5 py-1.5 font-semibold text-violet-800"
                  title={formatNumber(value)}
                >
                  <span className="block overflow-hidden text-ellipsis whitespace-nowrap">
                    {formatNumber(value)}
                  </span>
                </td>
              ))}
            </tr>

            <tr>
              <th className="border-r border-gray-200 bg-gray-100 px-1.5 py-1.5 text-left text-[10px] font-bold text-gray-800">
                Diferencia
              </th>

              {differences.map((value, index) => (
                <td
                  key={`difference-${daily[index]?.day ?? index}`}
                  className={[
                    "overflow-hidden",
                    "border-r",
                    "border-gray-200",
                    "px-0.5",
                    "py-1.5",
                    "font-bold",
                    getDifferenceClasses(value),
                  ].join(" ")}
                  title={formatNumber(value)}
                >
                  <span className="block overflow-hidden text-ellipsis whitespace-nowrap">
                    {formatNumber(value)}
                  </span>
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
  /*
   * Parámetros utilizados para abrir la segunda modal.
   *
   * null significa que no existe un detalle seleccionado.
   */
  const [detailSelection, setDetailSelection] =
    useState<ProducedDetailSelection | null>(null);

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
      (shiftInformation) =>
        shiftInformation.produced.some((value) => value !== 0) ||
        shiftInformation.planned.some((value) => value !== 0),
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

  const handleProducedClick = (
    day: number,
    produced: number,
    shift: 1 | 2 | 3 | undefined,
    sectionTitle: string,
  ) => {
    if (!line || produced <= 0 || month === "") {
      return;
    }

    /*
     * month llega con formato YYYY-MM.
     *
     * El endpoint necesita una fecha completa, pero
     * únicamente utiliza el año y el mes.
     */
    const fecha = `${month}-01`;

    setDetailSelection({
      parameters: {
        fecha,

        machine: line.machine,

        day,

        /*
         * Cuando shift es undefined, Axios no agrega
         * el parámetro y el backend devuelve los tres
         * turnos del día operativo.
         */
        shift,

        expectedCount: produced,
      },

      sectionTitle,
    });
  };

  const handleCloseDetail = () => {
    setDetailSelection(null);
  };

  const handleCloseFollowUp = () => {
    /*
     * También se cierra cualquier detalle que pudiera
     * permanecer seleccionado.
     */
    setDetailSelection(null);

    onClose();
  };

  if (!line) {
    return null;
  }

  const programs =
    line.programs.length > 0 ? line.programs.join(", ") : "Sin Program";

  return (
    <>
      <Dialog
        open={open}
        onClose={handleCloseFollowUp}
        fullWidth
        maxWidth={false}
        slotProps={{
          paper: {
            sx: {
              /*
               * Se amplía la modal para que las tablas de hasta
               * 31 días tengan el mayor ancho posible.
               */
              width: "min(99vw, 1800px)",

              maxWidth: "1800px",

              height: "95vh",

              maxHeight: "95vh",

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
            <IconButton
              type="button"
              aria-label="Cerrar modal"
              onClick={handleCloseFollowUp}
            >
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
          <div className="space-y-4 p-3 sm:p-4">
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Producidas
                </p>

                <p className="mt-1 text-2xl font-black text-blue-700">
                  {formatNumber(line.produced)}
                </p>
              </div>

              <div className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Planeadas
                </p>

                <p className="mt-1 text-2xl font-black text-violet-700">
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
              onProducedClick={handleProducedClick}
            />

            {visibleShifts.map((shiftInformation) => (
              <ChartSection
                key={shiftInformation.shift}
                title={shiftInformation.title}
                subtitle={`Horario operativo: ${shiftInformation.schedule}. La producción posterior a medianoche pertenece al día en que inició el turno.`}
                daily={line.daily}
                producedValues={shiftInformation.produced}
                plannedValues={shiftInformation.planned}
                shift={shiftInformation.shift}
                onProducedClick={handleProducedClick}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <FollowUpInspectionModal
        open={detailSelection !== null}
        parameters={detailSelection?.parameters ?? null}
        lineName={
          detailSelection
            ? `${line.lineName || "Sin nombre de línea"} • ${
                detailSelection.sectionTitle
              }`
            : line.lineName
        }
        plantName={line.plantName}
        onClose={handleCloseDetail}
      />
    </>
  );
};
