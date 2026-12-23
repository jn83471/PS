import { Model } from "sequelize";
export declare class PriorityHasProcess extends Model {
    id: number;
    UrsPriorityId: number;
    UrsProcessId: number;
    Level: number;
}
