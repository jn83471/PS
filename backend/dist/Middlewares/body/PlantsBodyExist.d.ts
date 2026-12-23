import type { Request, Response, NextFunction } from 'express';
import { Plants } from '../../Models/Plants';
declare global {
    namespace Express {
        interface Request {
            plants: Plants;
        }
    }
}
export declare const PlantsBodyExist: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
