import { Model } from "sequelize";
export declare class UrsRequestScannHistory extends Model {
    id: number;
    UrsRequestsId: number;
    UrsProcessId: number;
    Box: string;
    Qty: number;
}
