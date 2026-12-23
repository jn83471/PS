import type { Request, Response } from "express";
export declare class PlantsController {
    static Index: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static GetAllPlants: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Show: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Create: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Update: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
    static Delete: (req: Request, res: Response) => Promise<Response<any, Record<string, any>>>;
}
