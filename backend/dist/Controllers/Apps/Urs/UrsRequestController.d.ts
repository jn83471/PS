import type { Request, Response } from "express";
export declare class UrsRequestController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Create: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Update: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static UpdateMotive: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Cancel: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ProposedDate: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
