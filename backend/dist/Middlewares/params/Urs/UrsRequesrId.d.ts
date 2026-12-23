import type { Request, Response, NextFunction } from 'express';
import { UrsRequests } from '../../../Models/URS/UrsRequests';
declare global {
    namespace Express {
        interface Request {
            UrsRequests: UrsRequests;
        }
    }
}
export declare const validateUrsRequestId: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
