import { type Request, type Response } from "express";
import { Sequelize } from "sequelize";
export declare class UrsScannController {
    static ScannHistory: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static quitarSInicio(texto: any): any;
    static Scann: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static getInfoFgss: (sequelize: Sequelize, box: string) => Promise<{
        cust_part_no: string;
    }[]>;
}
