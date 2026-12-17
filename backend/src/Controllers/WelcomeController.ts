import type { Request, Response } from "express";
import { Apps } from "../Models/Apps";

export class WelcomeController {
    static Index = async (req: Request, res: Response) => {
        try {
            const plants = await Apps.findAll()
            return res.json(plants)
        } catch (error) {

            console.error(error);               // full error
            console.error(error.message);       // main message
            console.error(error.original);      // MSSQL error
            res.status(500).json({ error: error.message });

        }

    }
}