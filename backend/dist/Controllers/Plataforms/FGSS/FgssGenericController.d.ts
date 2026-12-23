import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class FgssGenericController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ParNumberList: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ParNumberListCustomers: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ParNumberListCustomersCustom: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static getReportNuParts: (sequelize: Sequelize, code: string) => Promise<{
        sews_part_no: string;
    }[]>;
    static getReportNuPartsCustomers: (sequelize: Sequelize, code: string, nuPart: string) => Promise<{
        cust_part_no: string;
    }[]>;
    static getReportNuPartsCustomersCust: (sequelize: Sequelize, code: string, nuPart: string, customerpart: string) => Promise<{
        cust_part_no: string;
    }[]>;
}
