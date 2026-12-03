import {
    useMemo,
    useState,
    type ChangeEvent,
    type Dispatch,
    type MouseEvent,
    type SetStateAction
} from "react"

import dayjs, { type Dayjs } from "dayjs"

import Checkbox from "@mui/material/Checkbox"
import Chip from "@mui/material/Chip"
import FormControl from "@mui/material/FormControl"
import FormControlLabel from "@mui/material/FormControlLabel"
import IconButton from "@mui/material/IconButton"
import InputAdornment from "@mui/material/InputAdornment"
import InputLabel from "@mui/material/InputLabel"
import MenuItem from "@mui/material/MenuItem"
import Select, {
    type SelectChangeEvent
} from "@mui/material/Select"
import TextField from "@mui/material/TextField"
import Tooltip from "@mui/material/Tooltip"

import { DatePicker } from "@mui/x-date-pickers/DatePicker"

import type {
    CellClassParams,
    ColDef,
    ICellRendererParams,
    ValueFormatterParams
} from "ag-grid-community"

import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded"
import ClearRoundedIcon from "@mui/icons-material/ClearRounded"
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined"
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded"
import SearchRoundedIcon from "@mui/icons-material/SearchRounded"
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded"
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded"

import { ReactTable } from "../../../components/Gnr/ReactTable"

import type {
    DailyStatus,
    PlanViewRow
} from "../../../Utils/PlanView/PlanViewTypes"

type PlanViewDesktopProps = {
    fecha: Dayjs | null
    setFecha: Dispatch<SetStateAction<Dayjs | null>>

    plant: string
    setPlant: (plant: string) => void
    plants: string[]

    machine: string
    setMachine: Dispatch<SetStateAction<string>>
    machines: string[]

    plan: PlanViewRow[]

    summarize: boolean
    setSummarize: Dispatch<SetStateAction<boolean>>

    column?: unknown
    shift?: number
    setShift?: Dispatch<SetStateAction<number>>
}

type PlanSummary = {
    delayedRecords: number
    inProgressRecords: number
}

type PlanStatusFilter =
    | "complete"
    | "current"
    | "ahead"
    | "delayed"

type StatusFilterColor =
    | "green"
    | "blue"
    | "amber"
    | "red"

type DailyValueInformation = {
    originalValue: string
    missingValue: number | null
}

type DailyValueCellProps = {
    params: ICellRendererParams<PlanViewRow>
    showMissing: boolean
    onToggle: () => void
}

const formatNumber = (
    value: unknown
): string => {
    const numericValue =
        Number(value ?? 0)

    if (!Number.isFinite(numericValue)) {
        return "0"
    }

    return numericValue.toLocaleString()
}

const calculateAdherence = (
    producedValue: unknown,
    plannedValue: unknown
): number => {
    const produced =
        Number(producedValue ?? 0)

    const planned =
        Number(plannedValue ?? 0)

    if (
        !Number.isFinite(produced) ||
        !Number.isFinite(planned) ||
        planned <= 0
    ) {
        return 0
    }

    const deviationPercentage =
        (
            Math.abs(
                produced - planned
            ) /
            planned
        ) * 100

    return Math.max(
        Number(
            (
                100 -
                deviationPercentage
            ).toFixed(1)
        ),
        0
    )
}

const normalizeSearchText = (
    value: unknown
): string => {
    return String(value ?? "")
        .normalize("NFD")
        .replace(
            /[\u0300-\u036f]/g,
            ""
        )
        .trim()
        .toLocaleLowerCase("es-MX")
}

const getDailyValueInformation = (
    value: unknown
): DailyValueInformation => {
    const originalValue =
        String(value ?? "0").trim()

    const match =
        originalValue.match(
            /^(-?[\d.,]+)\s*\/\s*(-?[\d.,]+)$/
        )

    if (!match) {
        return {
            originalValue,
            missingValue: null
        }
    }

    const produced = Number(
        match[1].replace(/,/g, "")
    )

    const target = Number(
        match[2].replace(/,/g, "")
    )

    if (
        !Number.isFinite(produced) ||
        !Number.isFinite(target)
    ) {
        return {
            originalValue,
            missingValue: null
        }
    }

    return {
        originalValue,
        missingValue: Math.max(
            target - produced,
            0
        )
    }
}

const getOriginalDailyDisplay = (
    value: unknown,
    qty: unknown
): string => {
    const originalValue =
        String(value ?? "0").trim()

    const numericQty =
        Number(qty ?? 0)

    if (numericQty <= 0) {
        const notStartedMatch =
            originalValue.match(
                /^0\s*\/\s*(.+)$/
            )

        if (notStartedMatch) {
            return notStartedMatch[
                1
            ].trim()
        }
    }

    return originalValue === "0"
        ? "-"
        : originalValue
}

const getDailyCellKey = (
    row: PlanViewRow | undefined,
    field: string
): string => {
    if (!row) {
        return `unknown::${field}`
    }

    return [
        row.id ?? "",
        row.machine ?? "",
        row.Shortpart ?? "",
        row.PartNumber ?? "",
        row.Shift ?? "",
        field
    ]
        .map(value =>
            String(value).trim()
        )
        .join("::")
}

const DailyValueCell = ({
    params,
    showMissing,
    onToggle
}: DailyValueCellProps) => {
    const information =
        getDailyValueInformation(
            params.value
        )

    const originalDisplay =
        getOriginalDailyDisplay(
            params.value,
            params.data?.qty
        )

    const canToggle =
        information.missingValue !==
        null

    const displayedValue =
        showMissing &&
        information.missingValue !==
            null
            ? information.missingValue.toLocaleString()
            : originalDisplay

    const handleClick = (
        event:
            MouseEvent<HTMLButtonElement>
    ) => {
        event.stopPropagation()

        if (!canToggle) {
            return
        }

        onToggle()
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            disabled={!canToggle}
            title={
                canToggle
                    ? showMissing
                        ? `Avance: ${information.originalValue}`
                        : `Pendiente de producción: ${information.missingValue}`
                    : undefined
            }
            aria-label={
                canToggle
                    ? showMissing
                        ? `Faltan ${information.missingValue} piezas. Pulsa para mostrar el avance.`
                        : `Avance ${information.originalValue}. Pulsa para mostrar las piezas faltantes.`
                    : displayedValue
            }
            className={[
                "flex",
                "h-full",
                "w-full",
                "items-center",
                "justify-center",
                "border-0",
                "bg-transparent",
                "p-0",
                "font-inherit",
                "text-inherit",
                canToggle
                    ? "cursor-pointer"
                    : "cursor-default"
            ].join(" ")}
        >
            {displayedValue}
        </button>
    )
}

const getDailyCellClasses = (
    status: DailyStatus,
    day: number,
    currentDay: number
): string[] => {
    switch (status) {
        case "complete":
            return [
                "plan-day-cell",
                "plan-day-complete"
            ]

        case "delayed":
            return [
                "plan-day-cell",
                "plan-day-delayed"
            ]

        case "progress":
            if (day > currentDay) {
                return [
                    "plan-day-cell",
                    "plan-day-ahead"
                ]
            }

            return [
                "plan-day-cell",
                "plan-day-progress"
            ]

        default:
            return [
                "plan-day-cell",
                "plan-day-pending"
            ]
    }
}

const rowMatchesStatusFilter = (
    row: PlanViewRow,
    filter: PlanStatusFilter,
    currentDay: number
): boolean => {
    if (filter === "complete") {
        const produced =
            Number(row.qty ?? 0)

        const plannedToDate =
            Number(
                row.acumulate ?? 0
            )

        return (
            plannedToDate > 0 &&
            produced >= plannedToDate
        )
    }

    for (
        let day = 1;
        day <= 31;
        day++
    ) {
        const status = (
            row[`d${day}_status`] ??
            "pending"
        ) as DailyStatus

        if (
            filter === "delayed" &&
            status === "delayed"
        ) {
            return true
        }

        if (
            filter === "current" &&
            status === "progress" &&
            day <= currentDay
        ) {
            return true
        }

        if (
            filter === "ahead" &&
            status === "progress" &&
            day > currentDay
        ) {
            return true
        }
    }

    return false
}

const getStatusFilterButtonClasses = (
    isSelected: boolean,
    color: StatusFilterColor
): string => {
    const baseClasses = [
        "flex",
        "items-center",
        "gap-2",
        "rounded-full",
        "border",
        "px-3",
        "py-1.5",
        "text-xs",
        "font-semibold",
        "transition-all",
        "duration-150",
        "focus:outline-none",
        "focus:ring-2",
        "focus:ring-offset-2",
        "active:scale-95"
    ]

    const colorClasses = {
        green: isSelected
            ? [
                "border-green-600",
                "bg-green-600",
                "text-white",
                "shadow-sm",
                "focus:ring-green-500"
            ]
            : [
                "border-green-200",
                "bg-green-50",
                "text-green-700",
                "hover:border-green-400",
                "hover:bg-green-100",
                "focus:ring-green-500"
            ],

        blue: isSelected
            ? [
                "border-blue-600",
                "bg-blue-600",
                "text-white",
                "shadow-sm",
                "focus:ring-blue-500"
            ]
            : [
                "border-blue-200",
                "bg-blue-50",
                "text-blue-700",
                "hover:border-blue-400",
                "hover:bg-blue-100",
                "focus:ring-blue-500"
            ],

        amber: isSelected
            ? [
                "border-amber-500",
                "bg-amber-500",
                "text-white",
                "shadow-sm",
                "focus:ring-amber-500"
            ]
            : [
                "border-amber-300",
                "bg-amber-50",
                "text-amber-800",
                "hover:border-amber-400",
                "hover:bg-amber-100",
                "focus:ring-amber-500"
            ],

        red: isSelected
            ? [
                "border-red-600",
                "bg-red-600",
                "text-white",
                "shadow-sm",
                "focus:ring-red-500"
            ]
            : [
                "border-red-300",
                "bg-red-50",
                "text-red-700",
                "hover:border-red-400",
                "hover:bg-red-100",
                "focus:ring-red-500"
            ]
    }

    return [
        ...baseClasses,
        ...colorClasses[color]
    ].join(" ")
}

export const PlanViewDesktop = ({
    fecha,
    setFecha,
    plant,
    setPlant,
    plants,
    machine,
    setMachine,
    machines,
    plan,
    summarize,
    setSummarize
}: PlanViewDesktopProps) => {
    const [
        searchText,
        setSearchText
    ] = useState<string>("")

    const [
        selectedStatusFilters,
        setSelectedStatusFilters
    ] = useState<
        Set<PlanStatusFilter>
    >(
        () => new Set()
    )

    const [
        missingDailyCells,
        setMissingDailyCells
    ] = useState<Set<string>>(
        () => new Set()
    )

    const toggleDailyCell = (
        cellKey: string
    ) => {
        setMissingDailyCells(
            currentCells => {
                const nextCells =
                    new Set(
                        currentCells
                    )

                if (
                    nextCells.has(
                        cellKey
                    )
                ) {
                    nextCells.delete(
                        cellKey
                    )
                } else {
                    nextCells.add(
                        cellKey
                    )
                }

                return nextCells
            }
        )
    }

    const toggleStatusFilter = (
        statusFilter:
            PlanStatusFilter
    ) => {
        setSelectedStatusFilters(
            currentFilters => {
                const nextFilters =
                    new Set(
                        currentFilters
                    )

                if (
                    nextFilters.has(
                        statusFilter
                    )
                ) {
                    nextFilters.delete(
                        statusFilter
                    )
                } else {
                    nextFilters.add(
                        statusFilter
                    )
                }

                return nextFilters
            }
        )
    }

    const currentDay = useMemo(() => {
        const today = dayjs()

        const selectedDate =
            fecha ?? today

        const isCurrentMonth =
            selectedDate.year() ===
                today.year() &&
            selectedDate.month() ===
                today.month()

        return isCurrentMonth
            ? today.date()
            : selectedDate.daysInMonth()
    }, [fecha])

    const filteredPlan =
        useMemo<PlanViewRow[]>(() => {
            const normalizedSearch =
                normalizeSearchText(
                    searchText
                )

            return plan.filter(row => {
                if (
                    normalizedSearch !== ""
                ) {
                    const searchableValues = [
                        row.Line,
                        row.machine,
                        row.PartNumber,
                        row.Shortpart,
                        row.Customer,
                        row.Program,
                        row.Shift
                    ]

                    const matchesSearch =
                        searchableValues.some(
                            value =>
                                normalizeSearchText(
                                    value
                                ).includes(
                                    normalizedSearch
                                )
                        )

                    if (!matchesSearch) {
                        return false
                    }
                }

                if (
                    selectedStatusFilters
                        .size === 0
                ) {
                    return true
                }

                return Array.from(
                    selectedStatusFilters
                ).some(statusFilter =>
                    rowMatchesStatusFilter(
                        row,
                        statusFilter,
                        currentDay
                    )
                )
            })
        }, [
            plan,
            searchText,
            selectedStatusFilters,
            currentDay
        ])

    const summary =
        useMemo<PlanSummary>(() => {
            let delayedRecords = 0
            let inProgressRecords = 0

            filteredPlan.forEach(row => {
                let hasDelayedDay =
                    false

                let hasProgressDay =
                    false

                for (
                    let day = 1;
                    day <= 31;
                    day++
                ) {
                    const status =
                        row[
                            `d${day}_status`
                        ] as
                            | DailyStatus
                            | undefined

                    if (
                        status === "delayed"
                    ) {
                        hasDelayedDay =
                            true
                    }

                    if (
                        status === "progress"
                    ) {
                        hasProgressDay =
                            true
                    }
                }

                if (hasDelayedDay) {
                    delayedRecords++
                }

                if (hasProgressDay) {
                    inProgressRecords++
                }
            })

            return {
                delayedRecords,
                inProgressRecords
            }
        }, [filteredPlan])

    const columns =
        useMemo<
            ColDef<PlanViewRow>[]
        >(() => {
            const fixedColumns:
                ColDef<PlanViewRow>[] = [
                {
                    field: "machine",
                    headerName: "Línea",
                    width: 150,
                    minWidth: 150,
                    maxWidth: 150,
                    pinned: "left",
                    lockPinned: true,
                    suppressMovable: true,
                    filter:
                        "agTextColumnFilter",
                    floatingFilter: true
                },
                {
                    field: "PartNumber",
                    headerName:
                        "Número de parte",
                    width: 150,
                    minWidth: 150,
                    maxWidth: 150,
                    pinned: "left",
                    lockPinned: true,
                    suppressMovable: true,
                    filter:
                        "agTextColumnFilter",
                    floatingFilter: true
                },
                {
                    field: "Customer",
                    headerName: "Cliente",
                    width: 105,
                    minWidth: 105,
                    maxWidth: 105,
                    pinned: "left",
                    lockPinned: true,
                    suppressMovable: true,
                    filter:
                        "agTextColumnFilter",
                    floatingFilter: true
                }
            ]

            const dayColumns:
                ColDef<PlanViewRow>[] =
                Array.from(
                    { length: 31 },
                    (_, index) => {
                        const day =
                            index + 1

                        const field =
                            `d${day}`

                        return {
                            field,
                            headerName:
                                `${day}`,
                            width: 92,
                            minWidth: 92,
                            maxWidth: 92,
                            sortable: false,
                            filter: false,
                            suppressMovable:
                                true,
                            floatingFilter:
                                false,
                            resizable: false,
                            headerClass:
                                "plan-day-header",

                            cellClass: (
                                params:
                                    CellClassParams<PlanViewRow>
                            ) => {
                                const status =
                                    (
                                        params
                                            .data?.[
                                            `${field}_status`
                                        ] ??
                                        "pending"
                                    ) as DailyStatus

                                return getDailyCellClasses(
                                    status,
                                    day,
                                    currentDay
                                )
                            },

                            cellRenderer: (
                                params:
                                    ICellRendererParams<PlanViewRow>
                            ) => {
                                const cellKey =
                                    getDailyCellKey(
                                        params.data,
                                        field
                                    )

                                return (
                                    <DailyValueCell
                                        params={
                                            params
                                        }
                                        showMissing={
                                            missingDailyCells.has(
                                                cellKey
                                            )
                                        }
                                        onToggle={() =>
                                            toggleDailyCell(
                                                cellKey
                                            )
                                        }
                                    />
                                )
                            }
                        } as ColDef<PlanViewRow>
                    }
                )

            const resultColumns:
                ColDef<PlanViewRow>[] = [
                {
                    field: "acumulate",
                    headerName: "Planeado",
                    width: 130,
                    minWidth: 130,
                    filter:
                        "agNumberColumnFilter",
                    floatingFilter: true,

                    valueFormatter: (
                        params:
                            ValueFormatterParams<PlanViewRow>
                    ) => {
                        return formatNumber(
                            params.value
                        )
                    },

                    cellClass:
                        "plan-result-cell plan-result-planned"
                },
                {
                    field: "qty",
                    headerName:
                        "Producción",
                    width: 120,
                    minWidth: 120,
                    filter: false,
                    floatingFilter: false,

                    valueFormatter: (
                        params:
                            ValueFormatterParams<PlanViewRow>
                    ) => {
                        return formatNumber(
                            params.value
                        )
                    },

                    cellClass: params => {
                        const produced =
                            Number(
                                params.data
                                    ?.qty ?? 0
                            )

                        const planned =
                            Number(
                                params.data
                                    ?.acumulate ??
                                    0
                            )

                        return produced >=
                            planned &&
                            planned > 0
                            ? "plan-result-cell plan-production-complete"
                            : "plan-result-cell plan-production-progress"
                    }
                },
                {
                    colId: "adherence",
                    headerName:
                        "Adherencia",
                    width: 125,
                    minWidth: 125,
                    filter: false,
                    floatingFilter: false,

                    valueGetter: params => {
                        return calculateAdherence(
                            params.data
                                ?.qty,
                            params.data
                                ?.acumulate
                        )
                    },

                    valueFormatter:
                        params => {
                            const percentage =
                                Number(
                                    params.value ??
                                    0
                                )

                            return `${percentage.toFixed(
                                1
                            )}%`
                        },

                    cellClass: params => {
                        const percentage =
                            Number(
                                params.value ??
                                0
                            )

                        if (
                            percentage >= 100
                        ) {
                            return "plan-compliance plan-compliance-complete"
                        }

                        if (
                            percentage >= 90
                        ) {
                            return "plan-compliance plan-compliance-warning"
                        }

                        return "plan-compliance plan-compliance-low"
                    }
                }
            ]

            return [
                ...fixedColumns,
                ...dayColumns,
                ...resultColumns
            ]
        }, [
            currentDay,
            missingDailyCells
        ])

    const handleDateChange = (
        newValue: Dayjs | null
    ) => {
        if (!newValue) {
            return
        }

        setFecha(
            newValue.startOf(
                "month"
            )
        )
    }

    const handlePlantChange = (
        event:
            SelectChangeEvent<string>
    ) => {
        setPlant(
            event.target.value
        )
    }

    const handleMachineChange = (
        event:
            SelectChangeEvent<string>
    ) => {
        setMachine(
            event.target.value
        )
    }

    const handleSearchChange = (
        event:
            ChangeEvent<HTMLInputElement>
    ) => {
        setSearchText(
            event.target.value
        )
    }

    const handleClearSearch = () => {
        setSearchText("")
    }

    const tableTitle = useMemo(() => {
        const titleParts:
            string[] = []

        titleParts.push(
            plant ||
                "Todas las plantas"
        )

        titleParts.push(
            machine ||
                "Todas las líneas"
        )

        const machineCodes = [
            ...new Set(
                filteredPlan
                    .map(row =>
                        String(
                            row.machine ??
                            ""
                        ).trim()
                    )
                    .filter(Boolean)
            )
        ]

        const programs = [
            ...new Set(
                filteredPlan
                    .map(row =>
                        String(
                            row.Program ??
                            ""
                        ).trim()
                    )
                    .filter(Boolean)
            )
        ]

        if (
            machineCodes.length > 0
        ) {
            titleParts.push(
                machineCodes.join(", ")
            )
        }

        if (programs.length > 0) {
            titleParts.push(
                programs.join(", ")
            )
        }

        return titleParts.join(" - ")
    }, [
        plant,
        machine,
        filteredPlan
    ])

    const selectSx = {
        backgroundColor: "white",
        borderRadius: "10px",
        color: "#111827",

        "& .MuiSelect-select": {
            color: "#111827",
            WebkitTextFillColor:
                "#111827"
        },

        "& .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#d1d5db"
            },

        "&:hover .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#9ca3af"
            },

        "&.Mui-focused .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#2563eb"
            },

        "& .MuiSvgIcon-root": {
            color: "#4b5563"
        }
    }

    const searchFieldSx = {
        width: {
            xs: "100%",
            sm: 260
        },

        "& .MuiInputBase-root": {
            backgroundColor: "white",
            borderRadius: "10px"
        },

        "& .MuiInputBase-input": {
            color: "#111827",
            WebkitTextFillColor:
                "#111827"
        },

        "& .MuiInputLabel-root": {
            color: "#4b5563"
        },

        "& .MuiInputLabel-root.Mui-focused":
            {
                color: "#2563eb"
            },

        "& .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#d1d5db"
            },

        "&:hover .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#9ca3af"
            },

        "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
            {
                borderColor:
                    "#2563eb"
            }
    }

    return (
        <main className="flex h-[calc(100vh-64px)] min-h-0 flex-1 flex-col overflow-hidden bg-gray-100">
            <header className="shrink-0 border-b border-gray-200 bg-white px-5 py-3 shadow-sm">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            Producción
                        </p>

                        <div className="mt-1 flex items-center gap-3">
                            <h1 className="text-2xl font-bold text-gray-900">
                                PlanView
                            </h1>

                            <Chip
                                label={`${filteredPlan.length} ${
                                    filteredPlan.length ===
                                    1
                                        ? "registro"
                                        : "registros"
                                }`}
                                size="small"
                                sx={{
                                    backgroundColor:
                                        "#f3f4f6",
                                    color:
                                        "#374151",
                                    fontWeight:
                                        700
                                }}
                            />
                        </div>

                        <p className="mt-1 text-xs text-gray-500">
                            Seguimiento del
                            plan mensual y
                            avance de
                            producción
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
                        <DatePicker
                            label="Mes"
                            openTo="month"
                            views={[
                                "year",
                                "month"
                            ]}
                            yearsOrder="desc"
                            value={fecha}
                            onChange={
                                handleDateChange
                            }
                            slotProps={{
                                textField: {
                                    size:
                                        "small"
                                }
                            }}
                            sx={{
                                width: 190,

                                "& .MuiInputBase-root":
                                    {
                                        backgroundColor:
                                            "white",
                                        borderRadius:
                                            "10px"
                                    },

                                "& .MuiInputBase-input":
                                    {
                                        color:
                                            "#111827",
                                        WebkitTextFillColor:
                                            "#111827"
                                    },

                                "& .MuiInputLabel-root":
                                    {
                                        color:
                                            "#4b5563"
                                    },

                                "& .MuiInputLabel-root.Mui-focused":
                                    {
                                        color:
                                            "#2563eb"
                                    },

                                "& .MuiSvgIcon-root":
                                    {
                                        color:
                                            "#4b5563"
                                    },

                                "& .MuiOutlinedInput-notchedOutline":
                                    {
                                        borderColor:
                                            "#d1d5db"
                                    },

                                "&:hover .MuiOutlinedInput-notchedOutline":
                                    {
                                        borderColor:
                                            "#9ca3af"
                                    },

                                "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                                    {
                                        borderColor:
                                            "#2563eb"
                                    }
                            }}
                        />

                        <FormControl
                            size="small"
                            sx={{
                                minWidth: 180
                            }}
                        >
                            <InputLabel id="desktop-plant-label">
                                Planta
                            </InputLabel>

                            <Select
                                labelId="desktop-plant-label"
                                id="desktop-plant-select"
                                value={plant}
                                label="Planta"
                                onChange={
                                    handlePlantChange
                                }
                                sx={selectSx}
                            >
                                <MenuItem value="">
                                    Todas las
                                    plantas
                                </MenuItem>

                                {plants.map(
                                    plantName => (
                                        <MenuItem
                                            key={
                                                plantName
                                            }
                                            value={
                                                plantName
                                            }
                                        >
                                            {
                                                plantName
                                            }
                                        </MenuItem>
                                    )
                                )}
                            </Select>
                        </FormControl>

                        <FormControl
                            size="small"
                            sx={{
                                minWidth: 220
                            }}
                        >
                            <InputLabel id="desktop-line-label">
                                Nombre de línea
                            </InputLabel>

                            <Select
                                labelId="desktop-line-label"
                                id="desktop-line-select"
                                value={machine}
                                label="Nombre de línea"
                                onChange={
                                    handleMachineChange
                                }
                                sx={selectSx}
                            >
                                <MenuItem value="">
                                    Todas las
                                    líneas
                                </MenuItem>

                                {machines.map(
                                    lineName => (
                                        <MenuItem
                                            key={
                                                lineName
                                            }
                                            value={
                                                lineName
                                            }
                                        >
                                            {
                                                lineName
                                            }
                                        </MenuItem>
                                    )
                                )}
                            </Select>
                        </FormControl>

                        <TextField
                            id="desktop-plan-search"
                            label="Buscar"
                            placeholder="Línea, parte, cliente..."
                            value={searchText}
                            onChange={
                                handleSearchChange
                            }
                            size="small"
                            autoComplete="off"
                            slotProps={{
                                htmlInput: {
                                    "aria-label":
                                        "Buscar registros del PlanView"
                                },

                                input: {
                                    startAdornment:
                                        (
                                            <InputAdornment position="start">
                                                <SearchRoundedIcon
                                                    sx={{
                                                        color:
                                                            "#6b7280"
                                                    }}
                                                />
                                            </InputAdornment>
                                        ),

                                    endAdornment:
                                        searchText !==
                                        "" ? (
                                            <InputAdornment position="end">
                                                <Tooltip title="Limpiar búsqueda">
                                                    <IconButton
                                                        type="button"
                                                        size="small"
                                                        aria-label="Limpiar búsqueda"
                                                        onClick={
                                                            handleClearSearch
                                                        }
                                                        edge="end"
                                                    >
                                                        <ClearRoundedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </InputAdornment>
                                        ) : undefined
                                }
                            }}
                            sx={searchFieldSx}
                        />

                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={
                                        summarize
                                    }
                                    onChange={
                                        event => {
                                            setSummarize(
                                                event
                                                    .target
                                                    .checked
                                            )
                                        }
                                    }
                                    size="small"
                                    sx={{
                                        color:
                                            "#6b7280",

                                        "&.Mui-checked":
                                            {
                                                color:
                                                    "#2563eb"
                                            }
                                    }}
                                />
                            }
                            label="Agrupar y sumar"
                            title="Agrupar por turno y Shortpart"
                            sx={{
                                marginLeft: 0,
                                marginRight: 0,

                                "& .MuiFormControlLabel-label":
                                    {
                                        color:
                                            "#374151",
                                        fontSize:
                                            "13px",
                                        fontWeight:
                                            600,
                                        whiteSpace:
                                            "nowrap"
                                    }
                            }}
                        />
                    </div>
                </div>
            </header>

            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
                <section className="flex shrink-0 flex-col gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-sm font-bold text-gray-900">
                            Estado del plan
                            diario
                        </h2>

                        <p className="mt-0.5 text-xs text-gray-500">
                            Selecciona uno o
                            varios estados para
                            filtrar los
                            registros.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() =>
                                toggleStatusFilter(
                                    "complete"
                                )
                            }
                            aria-pressed={
                                selectedStatusFilters.has(
                                    "complete"
                                )
                            }
                            title={
                                selectedStatusFilters.has(
                                    "complete"
                                )
                                    ? "Quitar filtro de registros cubiertos"
                                    : "Mostrar registros que cumplieron el plan hasta hoy"
                            }
                            className={getStatusFilterButtonClasses(
                                selectedStatusFilters.has(
                                    "complete"
                                ),
                                "green"
                            )}
                        >
                            <CheckCircleOutlineRoundedIcon fontSize="small" />

                            Cubierto

                            {selectedStatusFilters.has(
                                "complete"
                            ) && (
                                <span
                                    aria-hidden="true"
                                    className="ml-0.5 text-sm leading-none"
                                >
                                    ×
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                toggleStatusFilter(
                                    "current"
                                )
                            }
                            aria-pressed={
                                selectedStatusFilters.has(
                                    "current"
                                )
                            }
                            title={
                                selectedStatusFilters.has(
                                    "current"
                                )
                                    ? "Quitar filtro de registros al día"
                                    : "Mostrar registros al día"
                            }
                            className={getStatusFilterButtonClasses(
                                selectedStatusFilters.has(
                                    "current"
                                ),
                                "blue"
                            )}
                        >
                            <ScheduleRoundedIcon fontSize="small" />

                            Al día

                            {selectedStatusFilters.has(
                                "current"
                            ) && (
                                <span
                                    aria-hidden="true"
                                    className="ml-0.5 text-sm leading-none"
                                >
                                    ×
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                toggleStatusFilter(
                                    "ahead"
                                )
                            }
                            aria-pressed={
                                selectedStatusFilters.has(
                                    "ahead"
                                )
                            }
                            title={
                                selectedStatusFilters.has(
                                    "ahead"
                                )
                                    ? "Quitar filtro de producción adelantada"
                                    : "Mostrar producción adelantada"
                            }
                            className={getStatusFilterButtonClasses(
                                selectedStatusFilters.has(
                                    "ahead"
                                ),
                                "amber"
                            )}
                        >
                            <TrendingUpRoundedIcon fontSize="small" />

                            Adelantada

                            {selectedStatusFilters.has(
                                "ahead"
                            ) && (
                                <span
                                    aria-hidden="true"
                                    className="ml-0.5 text-sm leading-none"
                                >
                                    ×
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                toggleStatusFilter(
                                    "delayed"
                                )
                            }
                            aria-pressed={
                                selectedStatusFilters.has(
                                    "delayed"
                                )
                            }
                            title={
                                selectedStatusFilters.has(
                                    "delayed"
                                )
                                    ? "Quitar filtro de registros atrasados"
                                    : "Mostrar registros atrasados"
                            }
                            className={getStatusFilterButtonClasses(
                                selectedStatusFilters.has(
                                    "delayed"
                                ),
                                "red"
                            )}
                        >
                            <WarningAmberRoundedIcon fontSize="small" />

                            Atrasada

                            {selectedStatusFilters.has(
                                "delayed"
                            ) && (
                                <span
                                    aria-hidden="true"
                                    className="ml-0.5 text-sm leading-none"
                                >
                                    ×
                                </span>
                            )}
                        </button>
                    </div>
                </section>

                <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                    <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-2.5">
                        <div>
                            <h2 className="text-sm font-bold text-gray-900">
                                Líneas
                            </h2>

                            <p className="text-xs text-gray-500">
                                Puedes combinar
                                el buscador con
                                los filtros de
                                estado y columna.
                            </p>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-gray-500">
                            <span>
                                En proceso:{" "}
                                <strong className="text-blue-700">
                                    {
                                        summary.inProgressRecords
                                    }
                                </strong>
                            </span>

                            <span>
                                Atrasados:{" "}
                                <strong className="text-red-700">
                                    {
                                        summary.delayedRecords
                                    }
                                </strong>
                            </span>
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-hidden">
                        {filteredPlan.length >
                        0 ? (
                            <ReactTable
                                header={true}
                                rowspaning={
                                    false
                                }
                                setId={null}
                                setModal={null}
                                title={
                                    tableTitle
                                }
                                data={
                                    filteredPlan
                                }
                                size={10}
                                columns={
                                    columns
                                }
                                text="Nueva planta"
                                showSearch={
                                    false
                                }
                                showClearFilters={
                                    false
                                }
                                showFloatingFilters={
                                    false
                                }
                            />
                        ) : (
                            <div className="flex h-full min-h-0 items-center justify-center px-6">
                                <div className="max-w-sm text-center">
                                    <Inventory2OutlinedIcon
                                        sx={{
                                            fontSize:
                                                48,
                                            color:
                                                "#9ca3af"
                                        }}
                                    />

                                    <h2 className="mt-3 text-lg font-bold text-gray-800">
                                        No hay
                                        registros
                                    </h2>

                                    <p className="mt-1 text-sm text-gray-500">
                                        {searchText.trim() !==
                                        ""
                                            ? `No se encontraron coincidencias para "${searchText.trim()}".`
                                            : selectedStatusFilters.size >
                                                0
                                              ? "No se encontraron registros que coincidan con los estados seleccionados."
                                              : "No se encontraron registros para el mes, la planta y la línea seleccionados."}
                                    </p>

                                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                                        {searchText.trim() !==
                                            "" && (
                                            <button
                                                type="button"
                                                onClick={
                                                    handleClearSearch
                                                }
                                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                                            >
                                                Limpiar
                                                búsqueda
                                            </button>
                                        )}

                                        {selectedStatusFilters.size >
                                            0 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSelectedStatusFilters(
                                                        new Set()
                                                    )
                                                }
                                                className="rounded-lg bg-gray-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                                            >
                                                Limpiar
                                                estados
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            </div>

            <style>
                {`
                    .plan-day-header {
                        text-align: center;
                    }

                    .plan-day-cell {
                        display: flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        height: 32px !important;
                        margin-top: 6px;
                        border-radius: 8px;
                        border: 1px solid #e5e7eb !important;
                        font-size: 11px;
                        font-weight: 700;
                        text-align: center;
                        overflow: hidden;
                    }

                    .plan-day-cell button:focus-visible {
                        outline: 2px solid #2563eb;
                        outline-offset: -2px;
                        border-radius: 6px;
                    }

                    .plan-day-complete {
                        background-color: #16a34a !important;
                        border-color: #16a34a !important;
                        color: #ffffff !important;
                    }

                    .plan-day-progress {
                        background-color: #eff6ff !important;
                        border: 2px solid #3b82f6 !important;
                        color: #1e3a8a !important;
                    }

                    .plan-day-ahead {
                        background-color: #fef3c7 !important;
                        border: 2px solid #f59e0b !important;
                        color: #78350f !important;
                    }

                    .plan-day-delayed {
                        background-color: #fee2e2 !important;
                        border: 2px solid #ef4444 !important;
                        color: #991b1b !important;
                    }

                    .plan-day-pending {
                        background-color: #ffffff !important;
                        border-color: #e5e7eb !important;
                        color: #4b5563 !important;
                    }

                    .last-pinned-column,
                    .last-pinned-header {
                        box-shadow:
                            4px 0 8px
                            rgba(15, 23, 42, 0.12);
                    }

                    .plan-result-cell {
                        display: flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        font-weight: 700;
                    }

                    .plan-result-planned {
                        color: #374151 !important;
                    }

                    .plan-production-complete {
                        color: #15803d !important;
                    }

                    .plan-production-progress {
                        color: #1d4ed8 !important;
                    }

                    .plan-compliance {
                        display: flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        font-size: 12px;
                        font-weight: 700;
                    }

                    .plan-compliance-complete {
                        color: #15803d !important;
                    }

                    .plan-compliance-warning {
                        color: #b45309 !important;
                    }

                    .plan-compliance-low {
                        color: #b91c1c !important;
                    }
                `}
            </style>
        </main>
    )
}