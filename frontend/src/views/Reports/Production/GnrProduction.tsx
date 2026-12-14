import { useMemo, useState, type ChangeEvent } from "react";

import { useOutletContext } from "react-router-dom";

import type { Dayjs } from "dayjs";

import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select, { type SelectChangeEvent } from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";

import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import ClearRoundedIcon from "@mui/icons-material/ClearRounded";
import CheckIcon from "@mui/icons-material/Check";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ScheduleIcon from "@mui/icons-material/Schedule";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";

import type {
  FollowUpLine,
  FollowUpOutletContext,
} from "../../../types/FollowUpTypes";

import { FollowUpModal } from "./FollowUpModal";

/*
 * Convierte cualquier valor a un texto normalizado.
 *
 * Esto permite que la búsqueda ignore:
 *
 * - Mayúsculas y minúsculas.
 * - Acentos.
 * - Espacios al inicio y al final.
 */
const normalizeSearchText = (value: unknown): string => {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-MX");
};

/*
 * Muestra cantidades con separador de miles.
 *
 * Ejemplo:
 *
 * 15420 -> 15,420
 *
 * También conserva el signo para las diferencias:
 *
 * -120 -> -120
 */
const formatNumber = (value: unknown): string => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) {
    return "0";
  }

  return numericValue.toLocaleString("es-MX");
};

/*
 * Determina los colores de la barra de avance.
 *
 * Verde:
 * adherencia igual o mayor a 85%.
 *
 * Azul:
 * adherencia de 60% a 84.9%.
 *
 * Ámbar:
 * adherencia menor a 60%.
 */
const getProgressColor = (adherence: number): string => {
  if (adherence >= 85) {
    return "bg-green-600";
  }

  if (adherence >= 60) {
    return "bg-blue-600";
  }

  return "bg-amber-500";
};

/*
 * Determina los colores de la etiqueta de adherencia
 * que aparece en cada tarjeta.
 */
const getAdherenceClasses = (adherence: number): string => {
  if (adherence >= 85) {
    return ["border-green-200", "bg-green-50", "text-green-700"].join(" ");
  }

  if (adherence >= 60) {
    return ["border-blue-200", "bg-blue-50", "text-blue-700"].join(" ");
  }

  return ["border-amber-200", "bg-amber-50", "text-amber-700"].join(" ");
};

/*
 * Determina los colores del recuadro de diferencia.
 *
 * La diferencia se calcula como:
 *
 * producidas - planeadas
 *
 * Positivo:
 * se produjeron más piezas de las planeadas.
 *
 * Negativo:
 * existe producción faltante respecto a la planeación.
 *
 * Cero:
 * la producción coincide exactamente con la planeación.
 */
const getDifferenceCardClasses = (difference: number): string => {
  if (difference > 0) {
    return ["border-green-200", "bg-green-50", "text-green-700"].join(" ");
  }

  if (difference < 0) {
    return ["border-red-200", "bg-red-50", "text-red-700"].join(" ");
  }

  return ["border-gray-200", "bg-gray-50", "text-gray-700"].join(" ");
};

/*
 * Determina el color principal del valor de diferencia.
 */
const getDifferenceValueClass = (difference: number): string => {
  if (difference > 0) {
    return "text-green-700";
  }

  if (difference < 0) {
    return "text-red-700";
  }

  return "text-gray-900";
};

/*
 * Compara dos textos ignorando:
 *
 * - Mayúsculas y minúsculas.
 * - Acentos.
 * - Espacios adicionales.
 *
 * Se utiliza para comparar Program de forma consistente.
 */
const textMatches = (firstValue: unknown, secondValue: unknown): boolean => {
  return normalizeSearchText(firstValue) === normalizeSearchText(secondValue);
};

export const GnrProduction = () => {
  const { data, lines, fecha, setFecha } =
    useOutletContext<FollowUpOutletContext>();

  /*
   * Planta seleccionada.
   *
   * Una cadena vacía representa:
   * "Todas las plantas".
   */
  const [selectedPlant, setSelectedPlant] = useState<string>("");

  /*
   * Program seleccionado.
   *
   * Una cadena vacía representa:
   * "Todos los programas".
   */
  const [selectedProgram, setSelectedProgram] = useState<string>("");

  /*
   * Nombre de línea seleccionado.
   *
   * Una cadena vacía representa:
   * "Todas las líneas".
   */
  const [selectedLineName, setSelectedLineName] = useState<string>("");

  /*
   * Texto libre utilizado para buscar por:
   *
   * - Código de máquina.
   * - Nombre de línea.
   * - Nombre de planta.
   * - Program.
   */
  const [searchText, setSearchText] = useState<string>("");

  /*
   * Línea seleccionada para mostrar la modal.
   */
  const [selectedLine, setSelectedLine] = useState<FollowUpLine | null>(null);

  /*
   * Obtiene las plantas disponibles sin duplicados.
   */
  const plantOptions = useMemo<string[]>(() => {
    return [
      ...new Set(
        lines
          .map((line) => String(line.plantName ?? "").trim())
          .filter(Boolean),
      ),
    ].sort((first, second) => first.localeCompare(second, "es-MX"));
  }, [lines]);

  /*
   * Obtiene los programas disponibles sin duplicados.
   *
   * Cuando existe una planta seleccionada, solamente
   * se muestran los programas relacionados con líneas
   * de esa planta.
   */
  const programOptions = useMemo<string[]>(() => {
    const programs = lines
      .filter(
        (line) => selectedPlant === "" || line.plantName === selectedPlant,
      )
      .flatMap((line) => (Array.isArray(line.programs) ? line.programs : []))
      .map((program) => String(program ?? "").trim())
      .filter(Boolean);

    /*
     * Se eliminan duplicados normalizando el texto.
     *
     * Esto evita mostrar dos opciones separadas si
     * existen diferencias únicamente en mayúsculas,
     * minúsculas o acentos.
     */
    const uniquePrograms = new Map<string, string>();

    programs.forEach((program) => {
      const normalizedProgram = normalizeSearchText(program);

      if (normalizedProgram === "" || uniquePrograms.has(normalizedProgram)) {
        return;
      }

      uniquePrograms.set(normalizedProgram, program);
    });

    return Array.from(uniquePrograms.values()).sort((first, second) =>
      first.localeCompare(second, "es-MX"),
    );
  }, [lines, selectedPlant]);

  /*
   * Obtiene los nombres de línea disponibles.
   *
   * Las opciones respetan tanto la planta como el
   * Program seleccionado.
   */
  const lineNameOptions = useMemo<string[]>(() => {
    return [
      ...new Set(
        lines
          .filter((line) => {
            const matchesPlant =
              selectedPlant === "" || line.plantName === selectedPlant;

            if (!matchesPlant) {
              return false;
            }

            if (selectedProgram === "") {
              return true;
            }

            return (
              Array.isArray(line.programs) &&
              line.programs.some((program) =>
                textMatches(program, selectedProgram),
              )
            );
          })
          .map((line) => String(line.lineName ?? "").trim())
          .filter(Boolean),
      ),
    ].sort((first, second) => first.localeCompare(second, "es-MX"));
  }, [lines, selectedPlant, selectedProgram]);

  /*
   * Aplica simultáneamente:
   *
   * - Planta.
   * - Program.
   * - Nombre de línea.
   * - Búsqueda.
   */
  const filteredLines = useMemo<FollowUpLine[]>(() => {
    const normalizedSearch = normalizeSearchText(searchText);

    return lines.filter((line) => {
      const matchesPlant =
        selectedPlant === "" || line.plantName === selectedPlant;

      if (!matchesPlant) {
        return false;
      }

      const matchesProgram =
        selectedProgram === "" ||
        (Array.isArray(line.programs) &&
          line.programs.some((program) =>
            textMatches(program, selectedProgram),
          ));

      if (!matchesProgram) {
        return false;
      }

      const matchesLineName =
        selectedLineName === "" || line.lineName === selectedLineName;

      if (!matchesLineName) {
        return false;
      }

      if (normalizedSearch === "") {
        return true;
      }

      const searchableValues = [
        line.machine,
        line.lineName,
        line.plantName,
        ...(Array.isArray(line.programs) ? line.programs : []),
      ];

      return searchableValues.some((value) =>
        normalizeSearchText(value).includes(normalizedSearch),
      );
    });
  }, [lines, selectedPlant, selectedProgram, selectedLineName, searchText]);

  /*
   * Totales de las líneas visibles después de aplicar
   * todos los filtros.
   */
  const summary = useMemo(() => {
    const produced = filteredLines.reduce(
      (total, line) => total + Number(line.produced ?? 0),
      0,
    );

    const planned = filteredLines.reduce(
      (total, line) => total + Number(line.planned ?? 0),
      0,
    );

    /*
     * Diferencia:
     *
     * Positiva:
     * se produjo más de lo planeado.
     *
     * Negativa:
     * todavía falta producción para alcanzar el plan.
     */
    const difference = produced - planned;

    /*
     * Avance sin límite.
     *
     * Se calcula primero para conservar la fórmula original.
     */
    const rawProgress = planned > 0 ? (produced / planned) * 100 : 0;

    /*
     * El avance visual y numérico se limita a 100%.
     *
     * Ejemplo:
     *
     * Producidas: 1,050
     * Planeadas: 1,000
     * Avance real: 105%
     * Avance mostrado: 100%
     */
    const cappedProgress = Math.min(Math.max(rawProgress, 0), 100);

    return {
      produced,
      planned,
      difference,

      progress: Number(cappedProgress.toFixed(1)),
    };
  }, [filteredLines]);

  /*
   * Cambia el mes consultado.
   *
   * Production.tsx incluye la fecha en queryKey,
   * por lo que React Query ejecutará automáticamente
   * una nueva petición.
   */
  const handleDateChange = (newValue: Dayjs | null) => {
    if (!newValue) {
      return;
    }

    /*
     * Se limpian los filtros dependientes para evitar
     * conservar opciones que no existan en el nuevo mes.
     */
    setSelectedPlant("");

    setSelectedProgram("");

    setSelectedLineName("");

    setFecha(newValue.startOf("month"));
  };

  /*
   * Al cambiar de planta se limpian Program y nombre
   * de línea porque sus opciones dependen de la planta.
   */
  const handlePlantChange = (event: SelectChangeEvent<string>) => {
    setSelectedPlant(event.target.value);

    setSelectedProgram("");

    setSelectedLineName("");
  };

  /*
   * Al cambiar Program se limpia el nombre de línea.
   *
   * El selector de nombre de línea se recalculará para
   * mostrar únicamente las líneas asociadas al programa.
   */
  const handleProgramChange = (event: SelectChangeEvent<string>) => {
    setSelectedProgram(event.target.value);

    setSelectedLineName("");
  };

  const handleLineNameChange = (event: SelectChangeEvent<string>) => {
    setSelectedLineName(event.target.value);
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchText(event.target.value);
  };

  const handleClearSearch = () => {
    setSearchText("");
  };

  const handleOpenLine = (line: FollowUpLine) => {
    setSelectedLine(line);
  };

  const handleCloseLine = () => {
    setSelectedLine(null);
  };

  /*
   * Estilos compartidos por los filtros Select.
   */
  const selectSx = {
    backgroundColor: "white",

    borderRadius: "10px",

    color: "#111827",

    "& .MuiSelect-select": {
      color: "#111827",

      WebkitTextFillColor: "#111827",
    },

    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: "#d1d5db",
    },

    "&:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "#9ca3af",
    },

    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "#2563eb",
    },

    "& .MuiSvgIcon-root": {
      color: "#4b5563",
    },
  };

  /*
   * Estilos del campo de búsqueda.
   */
  const searchFieldSx = {
    width: {
      xs: "100%",

      sm: 260,
    },

    "& .MuiInputBase-root": {
      backgroundColor: "white",

      borderRadius: "10px",
    },

    "& .MuiInputBase-input": {
      color: "#111827",

      WebkitTextFillColor: "#111827",
    },

    "& .MuiInputLabel-root": {
      color: "#4b5563",
    },

    "& .MuiInputLabel-root.Mui-focused": {
      color: "#2563eb",
    },

    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: "#d1d5db",
    },

    "&:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "#9ca3af",
    },

    "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "#2563eb",
    },
  };

  return (
    <main className="flex h-[calc(100vh-64px)] min-h-0 flex-1 flex-col overflow-hidden bg-gray-100">
      {/*
       * ENCABEZADO
       */}
      <header className="shrink-0 border-b border-gray-200 bg-white px-5 py-3 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Producción
            </p>

            <div className="mt-1 flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Follow Up</h1>

              <Chip
                label={`${filteredLines.length} ${
                  filteredLines.length === 1 ? "línea" : "líneas"
                }`}
                size="small"
                sx={{
                  backgroundColor: "#f3f4f6",

                  color: "#374151",

                  fontWeight: 700,
                }}
              />
            </div>

            <p className="mt-1 text-xs text-gray-500">
              Seguimiento mensual de producción por línea y turno
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
            <DatePicker
              label="Mes"
              openTo="month"
              views={["year", "month"]}
              yearsOrder="desc"
              value={fecha}
              onChange={handleDateChange}
              slotProps={{
                textField: {
                  size: "small",
                },
              }}
              sx={{
                width: 190,

                "& .MuiInputBase-root": {
                  backgroundColor: "white",

                  borderRadius: "10px",
                },

                "& .MuiInputBase-input": {
                  color: "#111827",

                  WebkitTextFillColor: "#111827",
                },

                "& .MuiInputLabel-root": {
                  color: "#4b5563",
                },

                "& .MuiInputLabel-root.Mui-focused": {
                  color: "#2563eb",
                },

                "& .MuiSvgIcon-root": {
                  color: "#4b5563",
                },

                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#d1d5db",
                },

                "&:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#9ca3af",
                },

                "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                  {
                    borderColor: "#2563eb",
                  },
              }}
            />

            <FormControl
              size="small"
              sx={{
                minWidth: 180,
              }}
            >
              <InputLabel id="follow-up-plant-label">Planta</InputLabel>

              <Select
                labelId="follow-up-plant-label"
                id="follow-up-plant-select"
                value={selectedPlant}
                label="Planta"
                onChange={handlePlantChange}
                sx={selectSx}
              >
                <MenuItem value="">Todas las plantas</MenuItem>

                {plantOptions.map((plantName) => (
                  <MenuItem key={plantName} value={plantName}>
                    {plantName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl
              size="small"
              sx={{
                minWidth: 190,
              }}
            >
              <InputLabel id="follow-up-program-label">Program</InputLabel>

              <Select
                labelId="follow-up-program-label"
                id="follow-up-program-select"
                value={selectedProgram}
                label="Program"
                onChange={handleProgramChange}
                sx={selectSx}
              >
                <MenuItem value="">Todos los programas</MenuItem>

                {programOptions.map((program) => (
                  <MenuItem key={program} value={program}>
                    {program}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl
              size="small"
              sx={{
                minWidth: 220,
              }}
            >
              <InputLabel id="follow-up-line-label">Nombre de línea</InputLabel>

              <Select
                labelId="follow-up-line-label"
                id="follow-up-line-select"
                value={selectedLineName}
                label="Nombre de línea"
                onChange={handleLineNameChange}
                sx={selectSx}
              >
                <MenuItem value="">Todas las líneas</MenuItem>

                {lineNameOptions.map((lineName) => (
                  <MenuItem key={lineName} value={lineName}>
                    {lineName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              id="follow-up-search"
              label="Buscar"
              placeholder="Código, línea, programa..."
              value={searchText}
              onChange={handleSearchChange}
              size="small"
              autoComplete="off"
              slotProps={{
                htmlInput: {
                  "aria-label": "Buscar líneas de Follow Up",
                },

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

                  endAdornment:
                    searchText !== "" ? (
                      <InputAdornment position="end">
                        <Tooltip title="Limpiar búsqueda">
                          <IconButton
                            type="button"
                            size="small"
                            aria-label="Limpiar búsqueda"
                            onClick={handleClearSearch}
                            edge="end"
                          >
                            <ClearRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ) : undefined,
                },
              }}
              sx={searchFieldSx}
            />
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
        {/*
         * RESUMEN DE LAS LÍNEAS FILTRADAS
         */}
        <section className="grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Producidas
                </p>

                <p className="mt-1 text-2xl font-bold text-gray-900">
                  {formatNumber(summary.produced)}

                  <span className="ml-1 text-sm font-medium text-gray-500">
                    pzas
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-2 text-green-700">
                <CheckIcon />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Planeadas
                </p>

                <p className="mt-1 text-2xl font-bold text-gray-900">
                  {formatNumber(summary.planned)}

                  <span className="ml-1 text-sm font-medium text-gray-500">
                    pzas
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-violet-50 p-2 text-violet-700">
                <ScheduleIcon />
              </div>
            </div>
          </div>

          {/*
           * DIFERENCIA
           *
           * Se calcula como:
           *
           * producidas - planeadas
           */}
          <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Diferencia
                </p>

                <p
                  className={[
                    "mt-1",
                    "text-2xl",
                    "font-bold",
                    getDifferenceValueClass(summary.difference),
                  ].join(" ")}
                >
                  {summary.difference > 0 ? "+" : ""}
                  {formatNumber(summary.difference)}

                  <span className="ml-1 text-sm font-medium text-gray-500">
                    pzas
                  </span>
                </p>
              </div>

              <div
                className={[
                  "rounded-xl",
                  "border",
                  "p-2",
                  getDifferenceCardClasses(summary.difference),
                ].join(" ")}
              >
                <CompareArrowsRoundedIcon />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Avance
                </p>

                <p className="mt-1 text-2xl font-bold text-gray-900">
                  {summary.progress}%
                </p>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getProgressColor(
                      summary.progress,
                    )}`}
                    style={{
                      width: `${summary.progress}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-gray-50 p-2 text-gray-700">
                <TrendingUpRoundedIcon />
              </div>
            </div>
          </div>
        </section>

        {/*
         * GALERÍA DE LÍNEAS
         */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-2.5">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Líneas de producción
              </h2>

              <p className="mt-0.5 text-xs text-gray-500">
                Selecciona una línea para consultar su producción por día y
                turno.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {selectedProgram !== "" && (
                <Chip
                  label={`Program: ${selectedProgram}`}
                  size="small"
                  onDelete={() => {
                    setSelectedProgram("");

                    setSelectedLineName("");
                  }}
                  sx={{
                    backgroundColor: "#eff6ff",

                    color: "#1d4ed8",

                    fontWeight: 700,
                  }}
                />
              )}

              <p className="text-xs font-semibold text-gray-500">
                Mes: <span className="text-gray-800">{data?.month ?? "-"}</span>
              </p>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {filteredLines.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {filteredLines.map((line) => {
                  const progressWidth =
                    line.planned > 0
                      ? Math.min((line.produced / line.planned) * 100, 100)
                      : 0;

                  const programText =
                    Array.isArray(line.programs) && line.programs.length > 0
                      ? line.programs.join(", ")
                      : "Sin Program";

                  return (
                    <button
                      key={line.machine}
                      onClick={() => handleOpenLine(line)}
                      type="button"
                      className={[
                        "group",
                        "relative",
                        "overflow-hidden",
                        "rounded-2xl",
                        "border",
                        "border-gray-200",
                        "bg-white",
                        "p-4",
                        "text-left",
                        "shadow-sm",
                        "transition-all",
                        "duration-150",
                        "hover:-translate-y-1",
                        "hover:border-blue-300",
                        "hover:shadow-lg",
                        "hover:shadow-blue-100",
                        "focus:outline-none",
                        "focus:ring-2",
                        "focus:ring-blue-500",
                        "focus:ring-offset-2",
                        "active:scale-[0.98]",
                      ].join(" ")}
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className="truncate text-[11px] font-semibold text-gray-500"
                            title={line.lineName || "Sin nombre de línea"}
                          >
                            {line.lineName || "Sin nombre"}
                          </p>

                          <p className="mt-0.5 truncate text-[10px] text-gray-400">
                            {line.plantName}
                          </p>
                        </div>

                        <span
                          className={[
                            "shrink-0",
                            "rounded-full",
                            "border",
                            "px-2",
                            "py-0.5",
                            "text-[10px]",
                            "font-bold",
                            getAdherenceClasses(line.adherence),
                          ].join(" ")}
                        >
                          {line.adherence}%
                        </span>
                      </div>

                      <p
                        className="mb-3 truncate rounded-md bg-gray-50 px-2 py-1 text-center text-[10px] font-semibold text-gray-500"
                        title={programText}
                      >
                        {programText}
                      </p>

                      <div className="text-center">
                        <p className="text-2xl font-black tracking-tight text-gray-900">
                          {line.machine}
                        </p>

                        <p className="mt-1 text-sm font-semibold text-gray-600">
                          {formatNumber(line.produced)}/
                          {formatNumber(line.planned)}
                        </p>

                        <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-400">
                          Producidas / Planeadas
                        </p>
                      </div>

                      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${getProgressColor(
                            line.adherence,
                          )}`}
                          style={{
                            width: `${progressWidth}%`,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-full min-h-[300px] items-center justify-center px-6">
                <div className="max-w-sm text-center">
                  <Inventory2OutlinedIcon
                    sx={{
                      fontSize: 48,

                      color: "#9ca3af",
                    }}
                  />

                  <h2 className="mt-3 text-lg font-bold text-gray-800">
                    No hay líneas
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {searchText.trim() !== ""
                      ? `No se encontraron coincidencias para "${searchText.trim()}".`
                      : selectedProgram !== ""
                      ? `No se encontraron líneas para el Program "${selectedProgram}".`
                      : "No se encontraron líneas para los filtros seleccionados."}
                  </p>

                  {searchText.trim() !== "" && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                      Limpiar búsqueda
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <FollowUpModal
        open={selectedLine !== null}
        line={selectedLine}
        month={data?.month ?? ""}
        onClose={handleCloseLine}
      />
    </main>
  );
};
