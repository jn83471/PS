import { isAxiosError } from "axios"
import api from "../../../lib/axios"

export type LineMonitorResponse = {
    data: {
        LineId: string
        SewsPartNumber: string
        ShortPartNumber: string
        HourId: number
        Produced: number
        Defects: number
    }[]
    plants: {
        id: number
        name: string
        Machine: { machineCode: string }[]
    }[]
    smhcas: {
        ShortPart: string
        Kmh: number
    }[]
}

export async function GetLineMonitor(fecha: string, shift: number) {
    try {
        //console.log(formData)
        const url = `/apps/linemonitor`
        const { data } = await api.get<LineMonitorResponse>(url, {
            params: {
                fecha,
                shift
            }

        })
        console.log(data)
        return data
    }
    catch (error) {
        console.log("paso")
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error)
        }
    }
}