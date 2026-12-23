"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MachineTime = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class MachineTime extends sequelize_1.Model {
}
exports.MachineTime = MachineTime;
MachineTime.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    MachinesId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
        unique: true
    },
    h7: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h8: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h9: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h10: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h11: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h12: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h13: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h14: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h15: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h16: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h17: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h18: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h19: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h20: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h21: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h22: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h23: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h0: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h1: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h2: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h3: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h4: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h5: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 },
    h6: { type: sequelize_1.DataTypes.TINYINT, allowNull: false, defaultValue: 60 }
}, {
    sequelize: db_1.sequelize,
    timestamps: true,
    modelName: "MachineTime",
    tableName: "MachineTime"
});
//# sourceMappingURL=MachineTime.js.map