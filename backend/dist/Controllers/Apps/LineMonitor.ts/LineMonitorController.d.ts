import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class LineMonitorController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static GetKmh: (sequelize: Sequelize, fecha: Date, shift: number) => Promise<{
        line_c: string;
        DAY: number;
        SHIFT: number;
        PROD: number;
    }[]>;
}
