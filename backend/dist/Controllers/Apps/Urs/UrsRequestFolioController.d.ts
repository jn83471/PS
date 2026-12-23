import type { Request, Response } from "express";
import { Sequelize } from "sequelize";
export declare class UrsRequestFolioController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Show: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Deteail: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Create: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ChangePickUp: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Verify: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Cancel: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static DownloadAsn: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static getInfoASN: (sequelize: Sequelize, boxes: string[]) => Promise<{
        mfg_plant: string;
        asn_number: string;
        asn_version: number;
        TruckInfo: string;
        ACCT_DATE: string;
        master_label_serial_number: string;
        Description: string | null;
        cust_part_no: string;
        sews_design_level: string;
        qty: number;
        total: number;
        weight: number;
    }[]>;
}
