import type { Request, Response, NextFunction } from 'express';
import { Machine } from '../../Models/Machine';
declare global {
    namespace Express {
        interface Request {
            machines: Machine;
        }
    }
}
export declare const validateMachineExcist: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
