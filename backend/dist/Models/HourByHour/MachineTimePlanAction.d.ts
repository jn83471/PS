import { Model } from "sequelize";
export declare class TimePlanAction extends Model {
    idLine: number;
    LineName: string | null;
    Supervisor: string | null;
    Lider: string | null;
    NoPart: string | null;
    Total: number | null;
    Formation: string | null;
    Shift: string | null;
    CreateAt: Date;
    comments: string | null;
    Reals: number | null;
    Starts: number | null;
    FirstHour: number | null;
    SecondHour: number | null;
    ThirdHour: number | null;
    FourthHour: number | null;
    FifthhHour: number | null;
    SixthHour: number | null;
    SeventhHour: number | null;
    EighthHour: number | null;
    NinethHour: number | null;
    TenththHour: number | null;
}
