import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class DbcController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static GetBoxInfo: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static GetMasters: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static getInfoFgss: (sequelize: Sequelize, asn: string) => Promise<{
        master_label_serial_number: string;
    }[]>;
}
