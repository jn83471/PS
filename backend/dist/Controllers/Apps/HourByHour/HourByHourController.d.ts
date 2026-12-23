import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class HourByHourController {
    static TimeA: number;
    static TimeB: number;
    static TurnInfo: {
        ShiftA: {
            hour: number;
            minutes: number;
            byHour: number;
        }[];
        ShiftB: ({
            hour: number;
            minutes: number;
            byHour: number;
        } | {
            hour: number;
            minutes: number;
            byHour?: undefined;
        })[];
    };
    static Details: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Events: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static calculate(cantidad: any, tciclo: any): number;
    static GetProd: (sequelize: Sequelize, machineName: string, start: Date, end: Date) => Promise<{
        Hour: number;
        Qty: number;
        Def: number;
    }[]>;
}
