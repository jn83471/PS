"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PalletChecked = void 0;
const sequelize_1 = require("sequelize");
const Users_1 = require("../Users");
const db_1 = require("../../config/db");
class PalletChecked extends sequelize_1.Model {
}
exports.PalletChecked = PalletChecked;
PalletChecked.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    PlanCode: {
        type: sequelize_1.DataTypes.STRING(6),
        allowNull: true
    },
    LblBox: {
        type: sequelize_1.DataTypes.STRING(20),
        allowNull: true
    },
    PalletChecked: {
        type: sequelize_1.DataTypes.STRING(150),
        allowNull: true
    },
    MasterChecked: {
        type: sequelize_1.DataTypes.STRING(100),
        allowNull: true
    },
    AsnChecked: {
        type: sequelize_1.DataTypes.STRING(100),
        allowNull: true
    },
    CheckedBy: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    createdAt: {
        type: sequelize_1.DataTypes.DATE,
        allowNull: false,
        defaultValue: sequelize_1.DataTypes.NOW
    },
    updatedAt: {
        type: sequelize_1.DataTypes.DATE,
        allowNull: false,
        defaultValue: sequelize_1.DataTypes.NOW
    }
}, {
    sequelize: db_1.sequelize,
    modelName: "PalletChecked",
    tableName: "PalletChecked",
    timestamps: true
});
// Relaciones
PalletChecked.belongsTo(Users_1.Users, {
    foreignKey: "CheckedBy",
    as: "User",
    onUpdate: "CASCADE",
    onDelete: "CASCADE"
});
//# sourceMappingURL=DBCHistory.js.map