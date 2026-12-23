import type { Request, Response, NextFunction } from 'express';
import { MachineEvents } from '../../../Models/HourByHour/MachineEvents';
declare global {
    namespace Express {
        interface Request {
            MachineEvents: MachineEvents;
        }
    }
}
export declare const ValidateHxHEvent: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
