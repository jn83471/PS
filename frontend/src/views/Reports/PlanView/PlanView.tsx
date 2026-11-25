import { useMemo, useState } from "react"
import dayjs, { type Dayjs } from "dayjs"
import type { GridColDef } from "@mui/x-data-grid"
import { useQuery } from "@tanstack/react-query"

import { GetPlanView } from "../../../api/PlanApi"

import { GetMachines } from "../../../api/MachineApis"

import { createPlanviewColumns } from "../../../Utils/PlanView/CreatePlanViewColumn"
import { buildDailyProgress } from "../../../Utils/PlanView/buildDailyProgress"

import type {
    MachineCatalogItem,
    PlanViewRow
} from "../../../Utils/PlanView/PlanViewTypes"

import { isMobile, isTabletOnly } from "../../../Utils/Media"

import { PlanViewDesktop } from "./PlanViewDesktop"
import { PlanViewMobile } from "./PlanViewMobile"

/*
 * Normaliza los códigos de línea para evitar problemas
 * por espacios o diferencias entre mayúsculas y minúsculas.
 */
const normalizeMachineCode = (
    value: unknown
): string => {
    return String(value ?? "")
        .trim()
        .toUpperCase()
}

export const PlanView = () => {
    const [shift, setShift] =
        useState<number>(0)

    /*
     * Aunque la variable se llama machine, almacena
     * el nombre de línea, es decir, row.Line.
     */
    const [machine, setMachine] =
        useState<string>("")

    /*
     * Planta seleccionada.
     *
     * Un valor vacío representa todas las plantas.
     */
    const [plant, setPlant] =
        useState<string>("")

    /*
     * Controla si los registros deben agruparse
     * por Shift y Shortpart.
     */
    const [summarize, setSummarize] =
        useState<boolean>(false)

    const [fecha, setFecha] =
        useState<Dayjs | null>(dayjs())

    /*
     * Consulta del PlanView.
     */
    const {
        data,
        isError,
        isLoading,
        error
    } = useQuery({
        queryKey: [
            "PlanView",
            fecha?.format("YYYY-MM-DD"),
            shift
        ],

        queryFn: () =>
            GetPlanView(
                fecha?.format("YYYY-MM-DD"),
                shift
            ),

        retry: false,
        refetchInterval: 30000
    })

    /*
     * Consulta del catálogo de líneas.
     *
     * El catálogo permite relacionar:
     *
     * data.plan[].machine
     * con
     * machineCatalog[].machineCode
     *
     * y obtener la planta mediante:
     *
     * machineCatalog[].plant.name
     */
    const {
        data: machinesResponse,
        isError: isMachinesError,
        isLoading: isLoadingMachines,
        error: machinesError
    } = useQuery({
        queryKey: [
            "PlanViewMachineCatalog"
        ],

        queryFn: GetMachines,

        retry: false,

        /*
         * El catálogo no necesita actualizarse
         * cada 30 segundos.
         */
        staleTime: 5 * 60 * 1000
    })

    /*
     * Normaliza la respuesta del endpoint de líneas.
     *
     * Soporta estos formatos:
     *
     * 1. [...]
     *
     * 2. { machines: [...] }
     *
     * 3. { machine: [...] }
     *
     * 4. { data: [...] }
     */
    const machineCatalog =
        useMemo<MachineCatalogItem[]>(() => {
            if (
                Array.isArray(
                    machinesResponse
                )
            ) {
                return machinesResponse
            }

            if (
                machinesResponse &&
                Array.isArray(
                    machinesResponse.machines
                )
            ) {
                return machinesResponse.machines
            }

            if (
                machinesResponse &&
                Array.isArray(
                    machinesResponse.machine
                )
            ) {
                return machinesResponse.machine
            }

            if (
                machinesResponse &&
                Array.isArray(
                    machinesResponse.data
                )
            ) {
                return machinesResponse.data
            }

            return []
        }, [machinesResponse])

    /*
     * Crea un índice para encontrar rápidamente
     * el registro del catálogo por machineCode.
     *
     * Ejemplo:
     *
     * "C002" => {
     *     machineCode: "C002",
     *     PlantId: 3,
     *     plant: {
     *         id: 3,
     *         name: "Planta 4"
     *     }
     * }
     */
    const machineCatalogByCode =
        useMemo(() => {
            const catalogMap =
                new Map<
                    string,
                    MachineCatalogItem
                >()

            machineCatalog.forEach(item => {
                const machineCode =
                    normalizeMachineCode(
                        item.machineCode
                    )

                if (machineCode === "") {
                    return
                }

                /*
                 * Si la línea tiene status false,
                 * no se utiliza en los filtros.
                 *
                 * Si status no viene informado,
                 * se considera válida.
                 */
                if (item.status === false) {
                    return
                }

                /*
                 * Si la planta está inactiva,
                 * tampoco se utiliza.
                 */
                if (
                    item.plant?.status ===
                    false
                ) {
                    return
                }

                catalogMap.set(
                    machineCode,
                    item
                )
            })

            return catalogMap
        }, [machineCatalog])

    /*
     * Obtiene únicamente las plantas que tienen
     * al menos una línea presente en data.plan.
     */
    const plants =
        useMemo<string[]>(() => {
            if (!data?.plan) {
                return []
            }

            const availablePlants =
                new Set<string>()

            data.plan.forEach(
                (row: PlanViewRow) => {
                    const machineCode =
                        normalizeMachineCode(
                            row.machine
                        )

                    const catalogItem =
                        machineCatalogByCode.get(
                            machineCode
                        )

                    const plantName =
                        String(
                            catalogItem
                                ?.plant
                                ?.name ?? ""
                        ).trim()

                    if (plantName !== "") {
                        availablePlants.add(
                            plantName
                        )
                    }
                }
            )

            return Array.from(
                availablePlants
            ).sort((a, b) =>
                a.localeCompare(b)
            )
        }, [
            data,
            machineCatalogByCode
        ])

    /*
     * Genera las opciones del selector de líneas.
     *
     * Si no hay una planta seleccionada, muestra
     * todas las líneas disponibles.
     *
     * Si existe una planta seleccionada, sólo
     * muestra las líneas pertenecientes a esa planta.
     */
    const machines =
        useMemo<string[]>(() => {
            if (!data?.plan) {
                return []
            }

            const availableLines =
                new Set<string>()

            data.plan.forEach(
                (row: PlanViewRow) => {
                    const machineCode =
                        normalizeMachineCode(
                            row.machine
                        )

                    const catalogItem =
                        machineCatalogByCode.get(
                            machineCode
                        )

                    const rowPlant =
                        String(
                            catalogItem
                                ?.plant
                                ?.name ?? ""
                        ).trim()

                    /*
                     * Cuando hay una planta seleccionada,
                     * excluye las máquinas que pertenecen
                     * a otra planta.
                     */
                    if (
                        plant !== "" &&
                        rowPlant !== plant
                    ) {
                        return
                    }

                    const lineName =
                        String(
                            row.Line ?? ""
                        ).trim()

                    if (lineName !== "") {
                        availableLines.add(
                            lineName
                        )
                    }
                }
            )

            return Array.from(
                availableLines
            ).sort((a, b) =>
                a.localeCompare(b)
            )
        }, [
            data,
            plant,
            machineCatalogByCode
        ])

    /*
     * Cambia la planta y limpia la línea seleccionada.
     *
     * Esto evita conservar una línea perteneciente
     * a la planta seleccionada anteriormente.
     */
    const handlePlantChange = (
        newPlant: string
    ) => {
        setPlant(newPlant)
        setMachine("")
    }

    /*
     * Une la planeación con la producción real
     * y aplica los filtros existentes.
     */
    const plan =
        useMemo<PlanViewRow[]>(() => {
            if (!data?.plan) {
                return []
            }

            const send = data.send ?? []

            return data.plan
                .map((row: PlanViewRow) => {
                    const productionRecord =
                        send.find(
                            (
                                production: any
                            ) =>
                                production.line_c ===
                                    row.machine &&
                                production.ShortPart ===
                                    row.Shortpart
                        )

                    const qty = Number(
                        productionRecord?.total ??
                            0
                    )

                    const acumuladoTotal =
                        Array.from(
                            { length: 31 },
                            (_, index) => {
                                const key =
                                    `d${index + 1}`

                                return Number(
                                    row[key] ?? 0
                                )
                            }
                        ).reduce(
                            (
                                total,
                                value
                            ) =>
                                total +
                                value,
                            0
                        )

                    return {
                        ...row,
                        qty,
                        acumuladoTotal
                    }
                })
                .filter(
                    (
                        row: PlanViewRow
                    ) => {
                        const shortpart =
                            String(
                                row.Shortpart ??
                                    ""
                            ).trim()

                        if (
                            shortpart === ""
                        ) {
                            return false
                        }

                        const qty =
                            Number(
                                row.qty ?? 0
                            )

                        const acumuladoTotal =
                            Number(
                                row.acumuladoTotal ??
                                    0
                            )

                        /*
                         * Se conserva el filtro existente:
                         * ocultar cuando producción y plan
                         * son cero.
                         */
                        if (
                            qty <= 0 &&
                            acumuladoTotal <=
                                0
                        ) {
                            return false
                        }

                        /*
                         * Obtiene la planta correspondiente
                         * al código row.machine.
                         */
                        const machineCode =
                            normalizeMachineCode(
                                row.machine
                            )

                        const catalogItem =
                            machineCatalogByCode.get(
                                machineCode
                            )

                        const rowPlant =
                            String(
                                catalogItem
                                    ?.plant
                                    ?.name ?? ""
                            ).trim()

                        /*
                         * Filtro por planta.
                         */
                        if (
                            plant !== "" &&
                            rowPlant !== plant
                        ) {
                            return false
                        }

                        /*
                         * Filtro por nombre de línea.
                         */
                        if (
                            machine !== "" &&
                            String(
                                row.Line ??
                                    ""
                            ).trim() !==
                                machine
                        ) {
                            return false
                        }

                        return true
                    }
                )
        }, [
            data,
            machine,
            plant,
            machineCatalogByCode
        ])

    /*
     * Agrupa únicamente cuando summarize está activado.
     *
     * La agrupación usa:
     *
     * Shift + Shortpart
     *
     * Y suma:
     *
     * qty
     * d1 ... d31
     */
    const summarizedPlan =
        useMemo<PlanViewRow[]>(() => {
            if (!summarize) {
                return plan
            }

            const groupedRows =
                new Map<
                    string,
                    PlanViewRow
                >()

            plan.forEach(row => {
                const normalizedShift =
                    String(
                        row.Shift ?? ""
                    ).trim()

                const normalizedShortpart =
                    String(
                        row.Shortpart ?? ""
                    ).trim()

                const groupKey =
                    `${normalizedShift}::${normalizedShortpart}`

                const existingRow =
                    groupedRows.get(
                        groupKey
                    )

                /*
                 * Primer registro encontrado
                 * para el grupo.
                 */
                if (!existingRow) {
                    const initialRow:
                        PlanViewRow = {
                        ...row,
                        qty: Number(
                            row.qty ?? 0
                        )
                    }

                    for (
                        let day = 1;
                        day <= 31;
                        day++
                    ) {
                        const dayKey =
                            `d${day}`

                        initialRow[dayKey] =
                            Number(
                                row[
                                    dayKey
                                ] ?? 0
                            )
                    }

                    initialRow.acumuladoTotal =
                        Array.from(
                            { length: 31 },
                            (_, index) => {
                                const dayKey =
                                    `d${index + 1}`

                                return Number(
                                    initialRow[
                                        dayKey
                                    ] ?? 0
                                )
                            }
                        ).reduce(
                            (
                                total,
                                value
                            ) =>
                                total +
                                value,
                            0
                        )

                    groupedRows.set(
                        groupKey,
                        initialRow
                    )

                    return
                }

                /*
                 * Combina los códigos de línea
                 * sin repetirlos.
                 *
                 * Ejemplo:
                 * JO25 + JO26 = "JO25, JO26"
                 */
                const machineCodes =
                    new Set(
                        String(
                            existingRow.machine ??
                                ""
                        )
                            .split(",")
                            .map(value =>
                                value.trim()
                            )
                            .filter(Boolean)
                    )

                const currentMachine =
                    String(
                        row.machine ?? ""
                    ).trim()

                if (
                    currentMachine !== ""
                ) {
                    machineCodes.add(
                        currentMachine
                    )
                }

                existingRow.machine =
                    Array.from(
                        machineCodes
                    ).join(", ")

                /*
                 * Suma la producción.
                 */
                existingRow.qty =
                    Number(
                        existingRow.qty ??
                            0
                    ) +
                    Number(
                        row.qty ?? 0
                    )

                /*
                 * Suma la planeación
                 * de todos los días.
                 */
                for (
                    let day = 1;
                    day <= 31;
                    day++
                ) {
                    const dayKey =
                        `d${day}`

                    existingRow[dayKey] =
                        Number(
                            existingRow[
                                dayKey
                            ] ?? 0
                        ) +
                        Number(
                            row[
                                dayKey
                            ] ?? 0
                        )
                }

                /*
                 * Recalcula el acumulado total
                 * después de sumar el registro.
                 */
                existingRow.acumuladoTotal =
                    Array.from(
                        { length: 31 },
                        (_, index) => {
                            const dayKey =
                                `d${index + 1}`

                            return Number(
                                existingRow[
                                    dayKey
                                ] ?? 0
                            )
                        }
                    ).reduce(
                        (
                            total,
                            value
                        ) =>
                            total +
                            value,
                        0
                    )
            })

            return Array.from(
                groupedRows.values()
            )
        }, [plan, summarize])

    /*
     * El progreso se calcula después de agrupar.
     *
     * Esto permite distribuir el qty sumado sobre
     * el plan diario también sumado.
     */
    const processedPlan =
        useMemo<PlanViewRow[]>(() => {
            return summarizedPlan.map(
                row =>
                    buildDailyProgress(
                        row,
                        fecha
                    )
            )
        }, [
            summarizedPlan,
            fecha
        ])

    /*
     * Se conserva porque ya existía en el archivo.
     */
    const columns =
        useMemo<GridColDef[]>(() => {
            return createPlanviewColumns()
        }, [])

    if (
        isLoading ||
        isLoadingMachines
    ) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />

                    <p className="mt-3 text-sm font-medium text-gray-600">
                        Cargando PlanView...
                    </p>
                </div>
            </div>
        )
    }

    if (
        isError ||
        isMachinesError
    ) {
        const currentError =
            isError
                ? error
                : machinesError

        return (
            <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4">
                <h2 className="font-bold text-red-700">
                    No fue posible cargar el
                    plan
                </h2>

                <p className="mt-1 text-sm text-red-600">
                    {currentError instanceof
                    Error
                        ? currentError.message
                        : "Ocurrió un error inesperado."}
                </p>
            </div>
        )
    }

    if (
        isMobile &&
        !isTabletOnly
    ) {
        return (
            <PlanViewMobile
                fecha={fecha}
                setFecha={setFecha}
                machine={machine}
                setMachine={setMachine}
                machines={machines}
                plan={processedPlan}
                summarize={summarize}
                setSummarize={
                    setSummarize
                }
            />
        )
    }

    return (
        <PlanViewDesktop
            fecha={fecha}
            setFecha={setFecha}
            shift={shift}
            setShift={setShift}
            plant={plant}
            setPlant={
                handlePlantChange
            }
            plants={plants}
            machine={machine}
            setMachine={setMachine}
            machines={machines}
            plan={processedPlan}
            summarize={summarize}
            setSummarize={
                setSummarize
            }
            // column={columns}
        />
    )
}