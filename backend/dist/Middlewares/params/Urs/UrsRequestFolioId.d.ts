import type { Request, Response, NextFunction } from 'express';
import { UrsRequestsFolio } from '../../../Models/URS/UrsRequestsFolio';
declare global {
    namespace Express {
        interface Request {
            UrsRequestsFolio: UrsRequestsFolio;
        }
    }
}
export declare const validateUrsRequestFolioId: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
