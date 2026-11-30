import type { Request, Response, NextFunction } from 'express'
import { MachineEvents } from '../../../Models/HourByHour/MachineEvents'

declare global{
    namespace Express{
        interface Request{
            MachineEvents:MachineEvents
        }
    }
}

export const ValidateHxHEvent:any = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { EventId } = req.params
        const machineEvents = await MachineEvents.findOne({
            where:[
                {
                    id:EventId
                }
            ]
        })
        if (!machineEvents) {
            return res.status(404).json("Evento no encontrada")
        }
        req.MachineEvents=machineEvents
        return next()
    }
    catch (error) {
        return res.status(500).json({ error: 'Hubo un error en la busqueda' })
    }
}
    