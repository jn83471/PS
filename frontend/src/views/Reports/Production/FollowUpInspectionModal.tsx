import { useMemo, useState, type ChangeEvent } from "react";

import { useQuery } from "@tanstack/react-query";

import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";

import { GetFollowUpDetails } from "../../../api/ReportApi";

import type {
  FollowUpInspectionPiece,
  GetFollowUpDetailsParameters,
} from "../../../types/FollowUpTypes";

type FollowUpInspectionModalProps = {
  open: boolean;

  parameters: GetFollowUpDetailsParameters | null;

  lineName: string;

  plantName: string;

  onClose: () => void;
};

/*
 * Extract evita que keyof incluya number o symbol.
 *
 * React solamente acepta string o number como key
 * de un elemento.
 */
type InspectionPieceKey = Extract<keyof FollowUpInspectionPiece, string>;

/*
 * Shortpart es una columna calculada que no existe
 * como propiedad dentro de FollowUpInspectionPiece.
 */
type CalculatedInspectionPieceKey = "shortpart";

/*
 * Las columnas pueden representar:
 *
 * - Una propiedad real de FollowUpInspectionPiece.
 * - Una propiedad calculada, como Shortpart.
 */
type InspectionColumnKey = InspectionPieceKey | CalculatedInspectionPieceKey;

type InspectionColumn = {
  key: InspectionColumnKey;

  label: string;

  format?: (value: unknown, piece: FollowUpInspectionPiece) => string;
};

/*
 * Obtiene Shortpart a partir de la etiqueta completa.
 *
 * Regla equivalente en SQL Server:
 *
 * SUBSTRING(prodlbl_no, 5, 4)
 *
 * JavaScript utiliza índices desde cero, por lo que:
 *
 * slice(4, 8)
 *
 * toma los caracteres en las posiciones 5, 6, 7 y 8.
 *
 * Ejemplo:
 *
 * 5UCPL3C900237 -> L3C9
 */
const getShortpartFromLabel = (value: unknown): string => {
  const label = String(value ?? "").trim();

  /*
   * Se requieren al menos ocho caracteres para obtener
   * el Shortpart completo de cuatro posiciones.
   */
  if (label.length < 8) {
    return "-";
  }

  return label.slice(4, 8);
};

/*
 * El backend entrega la fecha con formato ISO y sufijo Z.
 *
 * El datetime de SQL Server representa la hora registrada
 * por GACS. Se elimina el indicador de zona antes de
 * mostrarla para evitar que el navegador desplace la hora.
 */
const formatInspectionDate = (value: unknown): string => {
  const text = String(value ?? "").trim();

  if (text === "") {
    return "-";
  }

  /*
   * Ejemplo:
   *
   * 2026-12-01T07:44:33.000Z
   *
   * se convierte temporalmente en:
   *
   * 2026-12-01T07:44:33
   */
  const withoutTimezone = text.replace(/Z$/, "").replace(/\.(\d{3})$/, "");

  const match = withoutTimezone.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/,
  );

  if (!match) {
    return text;
  }

  const [, year, month, day, hour, minute, second] = match;

  return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
};

/*
 * Columnas visibles en la tabla.
 *
 * Los demás campos siguen formando parte de cada objeto
 * FollowUpInspectionPiece y continúan disponibles en la
 * respuesta del endpoint. Solamente se ocultan de la tabla
 * para simplificar la vista.
 */
const columns: InspectionColumn[] = [
  {
    key: "prodlbl_no",

    label: "Etiqueta",
  },

  {
    key: "shortpart",

    label: "Shortpart",

    format: (_, piece) => getShortpartFromLabel(piece.prodlbl_no),
  },

  {
    key: "insp_dt",

    label: "Fecha y hora",

    format: (value) => formatInspectionDate(value),
  },

  {
    key: "operationalShift",

    label: "Turno",
  },

  {
    key: "product_no",

    label: "Número de parte",
  },

  {
    key: "caselbl_no",

    label: "Etiqueta de caja",
  },

  {
    key: "case_qty",

    label: "Cantidad caja",
  },

  {
    key: "worker_c1",

    label: "Operador 1",
  },

  {
    key: "worker_c2",

    label: "Operador 2",
  },
];

const normalizeSearchText = (value: unknown): string => {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-MX");
};

const formatCellValue = (
  column: InspectionColumn,
  piece: FollowUpInspectionPiece,
): string => {
  /*
   * Shortpart es una columna calculada.
   *
   * Se obtiene de prodlbl_no y no se espera que llegue
   * como una propiedad adicional desde el backend.
   */
  if (column.key === "shortpart") {
    return getShortpartFromLabel(piece.prodlbl_no);
  }

  /*
   * Después de descartar "shortpart", TypeScript reconoce
   * que column.key pertenece a FollowUpInspectionPiece.
   */
  const value = piece[column.key];

  if (column.format) {
    return column.format(value, piece);
  }

  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return String(value);
};

export const FollowUpInspectionModal = ({
  open,
  parameters,
  lineName,
  plantName,
  onClose,
}: FollowUpInspectionModalProps) => {
  const [searchText, setSearchText] = useState<string>("");

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [
      "FollowUpDetails",
      parameters?.fecha,
      parameters?.machine,
      parameters?.day,
      parameters?.shift ?? "all",
      parameters?.expectedCount,
    ],

    queryFn: () => {
      if (!parameters) {
        throw new Error("No se recibieron los parámetros del detalle.");
      }

      return GetFollowUpDetails(parameters);
    },

    enabled: open && parameters !== null,

    retry: false,

    staleTime: 30 * 1000,
  });

  const filteredPieces = useMemo(() => {
    const pieces = data?.pieces ?? [];

    const normalizedSearch = normalizeSearchText(searchText);

    if (normalizedSearch === "") {
      return pieces;
    }

    /*
     * La búsqueda conserva campos visibles y algunos
     * campos ocultos. Esto permite encontrar una pieza
     * aunque algunos datos no aparezcan como columnas.
     */
    return pieces.filter((piece) => {
      const searchableValues = [
        piece.prodlbl_no,

        getShortpartFromLabel(piece.prodlbl_no),

        piece.product_no,
        piece.caselbl_no,
        piece.worker_c1,
        piece.worker_c2,
        piece.worker_c3,
        piece.lot_no,
        piece.USER_ID,
        piece.trml_nm,
        piece.source,
      ];

      return searchableValues.some((value) =>
        normalizeSearchText(value).includes(normalizedSearch),
      );
    });
  }, [data?.pieces, searchText]);

  const shiftLabel = parameters?.shift
    ? `Turno ${parameters.shift}`
    : "Todos los turnos";

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchText(event.target.value);
  };

  const handleClose = () => {
    setSearchText("");

    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: "min(98vw, 1750px)",

            maxWidth: "1750px",

            height: "92vh",

            maxHeight: "92vh",

            borderRadius: "18px",

            overflow: "hidden",
          },
        },
      }}
    >
      <header className="flex shrink-0 items-start justify-between border-b border-gray-200 bg-white px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Piezas inspeccionadas
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-black text-gray-900">
              {parameters?.machine ?? "-"}
            </h2>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              Día {parameters?.day ?? "-"}
            </span>

            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
              {shiftLabel}
            </span>
          </div>

          <p className="mt-1 text-sm font-semibold text-gray-700">
            {lineName || "Sin nombre de línea"}
          </p>

          <p className="mt-1 text-xs text-gray-500">{plantName}</p>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip title="Actualizar detalle">
            <span>
              <IconButton
                type="button"
                aria-label="Actualizar detalle"
                disabled={isLoading || isFetching}
                onClick={() => {
                  void refetch();
                }}
              >
                <SyncRoundedIcon />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Cerrar">
            <IconButton
              type="button"
              aria-label="Cerrar modal"
              onClick={handleClose}
            >
              <CloseRoundedIcon />
            </IconButton>
          </Tooltip>
        </div>
      </header>

      <DialogContent
        sx={{
          padding: 0,

          backgroundColor: "#f3f4f6",

          display: "flex",

          flexDirection: "column",

          minHeight: 0,
        }}
      >
        {isLoading ? (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-11 w-11 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />

              <p className="mt-3 text-sm font-semibold text-gray-600">
                Consultando piezas inspeccionadas...
              </p>
            </div>
          </div>
        ) : isError ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-6">
            <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
              <ErrorOutlineRoundedIcon
                sx={{
                  fontSize: 48,

                  color: "#dc2626",
                }}
              />

              <h3 className="mt-3 text-lg font-bold text-gray-900">
                No fue posible obtener las piezas
              </h3>

              <p className="mt-2 text-sm text-red-700">
                {error instanceof Error
                  ? error.message
                  : "Ocurrió un error inesperado."}
              </p>

              <button
                type="button"
                onClick={() => {
                  void refetch();
                }}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Intentar nuevamente
              </button>
            </div>
          </div>
        ) : (
          <section className="m-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex shrink-0 flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Registros inspeccionados
                </h3>

                <p className="mt-0.5 text-xs text-gray-500">
                  Mostrando <strong>{filteredPieces.length}</strong> de{" "}
                  <strong>{data?.returnedCount ?? 0}</strong> registros.
                </p>
              </div>

              <TextField
                label="Buscar"
                placeholder="Etiqueta, Shortpart, No. de parte, operador..."
                value={searchText}
                onChange={handleSearchChange}
                size="small"
                autoComplete="off"
                sx={{
                  width: {
                    xs: "100%",

                    sm: 380,
                  },

                  "& .MuiInputBase-root": {
                    backgroundColor: "white",

                    borderRadius: "10px",
                  },
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon
                          sx={{
                            color: "#6b7280",
                          }}
                        />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              {filteredPieces.length > 0 ? (
                <table className="w-full min-w-[1100px] table-fixed border-collapse text-left text-xs">
                  {/*
                   * La tabla contiene once columnas:
                   *
                   * 1. Número de fila.
                   * 2. Etiqueta.
                   * 3. Shortpart.
                   * 4. Fecha y hora.
                   * 5. Turno.
                   * 6. Línea.
                   * 7. Número de parte.
                   * 8. Etiqueta de caja.
                   * 9. Cantidad de caja.
                   * 10. Operador 1.
                   * 11. Operador 2.
                   *
                   * Los porcentajes suman 100%.
                   */}
                  <colgroup>
                    <col className="w-[4%]" />

                    <col className="w-[13%]" />

                    <col className="w-[9%]" />

                    <col className="w-[15%]" />

                    <col className="w-[6%]" />

                    <col className="w-[13%]" />

                    <col className="w-[13%]" />

                    <col className="w-[7%]" />

                    <col className="w-[10%]" />

                    <col className="w-[10%]" />
                  </colgroup>

                  <thead className="sticky top-0 z-20 bg-gray-100">
                    <tr>
                      <th className="sticky left-0 z-30 border-b border-r border-gray-200 bg-gray-100 px-3 py-2 text-center font-bold text-gray-700">
                        #
                      </th>

                      {columns.map((column) => (
                        <th
                          key={column.key}
                          className="overflow-hidden border-b border-r border-gray-200 px-3 py-2 font-bold text-gray-700"
                          title={column.label}
                        >
                          <span className="block truncate">{column.label}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPieces.map((piece, index) => (
                      <tr
                        key={`${piece.source}-${piece.prodlbl_no}-${piece.insp_dt}-${index}`}
                        className="odd:bg-white even:bg-gray-50 hover:bg-blue-50"
                      >
                        <td className="sticky left-0 z-10 border-b border-r border-gray-200 bg-inherit px-3 py-2 text-center font-bold text-gray-500">
                          {index + 1}
                        </td>

                        {columns.map((column) => {
                          const displayValue = formatCellValue(column, piece);

                          return (
                            <td
                              key={column.key}
                              className="overflow-hidden border-b border-r border-gray-200 px-3 py-2 text-gray-700"
                              title={displayValue}
                            >
                              <span className="block truncate">
                                {displayValue}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex h-full min-h-[260px] items-center justify-center p-6">
                  <div className="max-w-sm text-center">
                    <Inventory2OutlinedIcon
                      sx={{
                        fontSize: 48,

                        color: "#9ca3af",
                      }}
                    />

                    <h3 className="mt-3 text-lg font-bold text-gray-800">
                      No hay coincidencias
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      No se encontraron piezas para la búsqueda ingresada.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
};
