import type { Request, Response } from "express";
export declare class UserController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Show: (req: Request, res: Response) => Promise<void>;
    static Create: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Update: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Delete: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Login: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static ConfirmAccount: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
