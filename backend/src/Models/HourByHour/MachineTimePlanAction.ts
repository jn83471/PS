import { DataTypes, Model } from "sequelize";
import { sequelize } from "../../config/db";

export class TimePlanAction extends Model {
    declare idLine: number;

    declare LineName: string | null;
    declare Supervisor: string | null;
    declare Lider: string | null;
    declare NoPart: string | null;
    declare Total: number | null;
    declare Formation: string | null;
    declare Shift: string | null;

    declare CreateAt: Date;
    declare comments: string | null;

    declare Reals: number | null;
    declare Starts: number | null;

    declare FirstHour: number | null;
    declare SecondHour: number | null;
    declare ThirdHour: number | null;
    declare FourthHour: number | null;
    declare FifthhHour: number | null;
    declare SixthHour: number | null;
    declare SeventhHour: number | null;
    declare EighthHour: number | null;
    declare NinethHour: number | null;
    declare TenththHour: number | null;
}

TimePlanAction.init(
    {
        idLine: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false
        },

        LineName: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        Supervisor: {
            type: DataTypes.STRING(150),
            allowNull: true
        },
        Lider: {
            type: DataTypes.STRING(150),
            allowNull: true
        },
        NoPart: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        Total: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        Formation: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        Shift: {
            type: DataTypes.STRING(50),
            allowNull: true
        },


        comments: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        Reals: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        Starts: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        FirstHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        SecondHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        ThirdHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        FourthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        FifthhHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        SixthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        SeventhHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        EighthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        NinethHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        TenththHour: {
            type: DataTypes.INTEGER,
            allowNull: true
        }
    },
    {
        sequelize,
        modelName: "TimePlanAction",
        tableName: "TimePlanAction",
        schema: "dbo",
    }
);