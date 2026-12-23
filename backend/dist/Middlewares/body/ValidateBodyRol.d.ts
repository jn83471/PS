import type { Request, Response, NextFunction } from 'express';
export declare const ValidateBodyRol: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
