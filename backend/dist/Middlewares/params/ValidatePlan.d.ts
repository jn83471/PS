import type { Request, Response, NextFunction } from 'express';
import { Plans } from "../../Models/Plan";
declare global {
    namespace Express {
        interface Request {
            Plans: Plans;
        }
    }
}
export declare const ValindatePlans: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
