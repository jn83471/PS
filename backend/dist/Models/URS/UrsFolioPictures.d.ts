import { Model } from "sequelize";
import { UrsRequestsFolio } from "./UrsRequestsFolio";
import { UrsProcess } from "./UrsProcess";
export declare class UrsFolioPictures extends Model {
    id: number;
    UrsRequestsFolioId: number;
    Verify: number;
    UrsProcessId: number;
    Name: string;
    UrsRequestsFolio?: UrsRequestsFolio;
    UrsProcess?: UrsProcess;
}
