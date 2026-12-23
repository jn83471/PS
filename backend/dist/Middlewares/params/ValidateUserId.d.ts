import type { Request, Response, NextFunction } from 'express';
import { Users } from '../../Models/Users';
declare global {
    namespace Express {
        interface Request {
            users: Users;
        }
    }
}
export declare const ValidateUserExcist: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
