import { Model } from "sequelize";
import { Codes } from "../Codes";
import { UrsRequestScannHistory } from "./UrsRequestScannHistory";
export declare class UrsRequests extends Model {
    id: number;
    UrsRequestsFolioId: number;
    CodeId: number;
    PartNumber: string;
    CustomerPartNumber: string;
    Customer: string;
    Qty: number;
    Scann?: number;
    Reason: number;
    Process: string;
    UrsPriorityId: number;
    Codes?: Codes;
    UrsRequestScannHistory?: UrsRequestScannHistory[];
    PlantId: number;
}
