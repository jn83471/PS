import { Model } from "sequelize";
import { Codes } from "./Codes";
export declare class Machine extends Model {
    id: number;
    PlantId: number;
    name: string;
    machineCode: string;
    status: boolean;
    Codes: Codes;
}
