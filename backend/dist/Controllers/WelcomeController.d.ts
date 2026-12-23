import type { Request, Response } from "express";
export declare class WelcomeController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
