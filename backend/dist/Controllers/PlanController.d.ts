import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class PlanController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Plan: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static PlanManual: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static PlanEditManual: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static PlanView: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static PartNumberMachine: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static GetAllPiecesByMonth: (sequelize: Sequelize, fechas: Date, shift: number) => Promise<{
        line_c: string;
        ShortPart: string;
        total: number;
    }[]>;
    static DeletePlan: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
