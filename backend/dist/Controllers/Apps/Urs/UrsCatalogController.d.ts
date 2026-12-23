import type { Request, Response } from "express";
export declare class UrsCatalogController {
    static Catalog: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
