import type { Request, Response, NextFunction } from 'express';
import { Codes } from '../../Models/Codes';
declare global {
    namespace Express {
        interface Request {
            codes: Codes;
        }
    }
}
export declare const CodeBodyExist: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
