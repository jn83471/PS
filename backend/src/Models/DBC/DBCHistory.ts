import { DataTypes, Model } from "sequelize";
import { Users } from "../Users";
import { sequelize } from "../../config/db";

export class DBCHistory extends Model {
    declare id: number;
    declare PlanCode: string | null;
    declare LblBox: string | null;
    declare PalletChecked: string | null;
    declare MasterChecked: string | null;
    declare AsnChecked: string | null;
    declare CheckedBy: number | null;
    declare createdAt: Date;
    declare updatedAt: Date;
}

DBCHistory.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false
        },
        PlanCode: {
            type: DataTypes.STRING(6),
            allowNull: true
        },
        LblBox: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        PalletChecked: {
            type: DataTypes.STRING(150),
            allowNull: true
        },
        MasterChecked: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        AsnChecked: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        CheckedBy: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        updatedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        }
    },
    {
        sequelize,
        modelName: "DBCHistory",
        tableName: "DBCHistory",
        schema: "dbo",
        timestamps: true
    }
);

// Relaciones
DBCHistory.belongsTo(Users, {
    foreignKey: "CheckedBy",
    as: "User",
    onUpdate: "CASCADE",
    onDelete: "CASCADE"
});