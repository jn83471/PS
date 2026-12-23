import { Model } from "sequelize";
import { PriorityHasProcess } from "./PriorityHasProcess";
export declare class UrsPriority extends Model {
    id: number;
    Qty: number;
    Verify: number;
    Process: number;
    PriorityHasProcess?: PriorityHasProcess[];
}
