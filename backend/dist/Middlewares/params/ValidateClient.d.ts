import type { Request, Response, NextFunction } from 'express';
import { Clients } from '../../Models/Client';
declare global {
    namespace Express {
        interface Request {
            Client: Clients;
        }
    }
}
export declare const validateClientExcist: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
