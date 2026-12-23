import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
import type { FollowUpInspectionPiece, ProductionRow } from "../types/MachineProduction";
type FollowUpProductionRow = {
    line_c: string;
    DAY: number | string;
    SHIFT: number | string;
    SHORTPART: string;
    PROD: number | string;
};
type FollowUpInspectionRawRow = Record<string, unknown> & {
    operationalDay: number | string;
    operationalShift: number | string;
};
export declare class ReportController {
    static normalizeInspectionText: (value: unknown) => string;
    static normalizeNullableInspectionText: (value: unknown) => string | null;
    static normalizeInspectionDate: (value: unknown) => string;
    static normalizeNullableInspectionDate: (value: unknown) => string | null;
    static normalizeInspectionPiece: (row: FollowUpInspectionRawRow, source: string) => FollowUpInspectionPiece;
    static FollowUp: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static FollowUpDetails: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static getFollowUpProductionACS: (sequelize: Sequelize, startDate: string, endDate: string) => Promise<FollowUpProductionRow[]>;
    static getFollowUpInspectionDetailsACS: (sequelize: Sequelize, machine: string, startDate: string, endDate: string, shift: 1 | 2 | 3 | null) => Promise<FollowUpInspectionRawRow[]>;
    static Report: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static IPD: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static IPDByPlant: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static normalizes: (text: string) => string;
    static getReportACS: (sequelize: Sequelize, fecha: Date, fin: Date) => Promise<ProductionRow[]>;
    static getReportAllACS: (sequelize: Sequelize) => Promise<ProductionRow[]>;
    static getReportAllByYearACS: (sequelize: Sequelize) => Promise<ProductionRow[]>;
    static getReportIGHS: (sequelize: Sequelize) => Promise<ProductionRow[]>;
    static getReportAllIGHS: (sequelize: Sequelize) => Promise<ProductionRow[]>;
    static getReportAllByYearIGHS: (sequelize: Sequelize) => Promise<ProductionRow[]>;
    static withTimeout: <T>(promise: Promise<T>, ms: number) => Promise<T>;
}
export {};
