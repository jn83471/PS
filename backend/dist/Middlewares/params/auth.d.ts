import type { Request, Response, NextFunction } from 'express';
import { Users } from '../../Models/Index';
import { UserHasPermisions } from '../../Models/UserHasPermisions';
declare global {
    namespace Express {
        interface Request {
            User?: Users;
            UserHasPermisions?: UserHasPermisions[];
        }
    }
}
export declare const autenticate: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const autenticateWithApps: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
