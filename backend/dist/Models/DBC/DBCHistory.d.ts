import { Model } from "sequelize";
export declare class PalletChecked extends Model {
    id: number;
    PlanCode: string | null;
    LblBox: string | null;
    PalletChecked: string | null;
    MasterChecked: string | null;
    AsnChecked: string | null;
    CheckedBy: number | null;
    createdAt: Date;
    updatedAt: Date;
}
