import { Model } from "sequelize";
export declare class MachineEvents extends Model {
    id: number;
    MachinesId: number;
    Type: number;
    Description: string;
    Start: string;
    End: string;
}
