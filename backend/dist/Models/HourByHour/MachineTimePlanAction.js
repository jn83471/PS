"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TimePlanAction = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class TimePlanAction extends sequelize_1.Model {
}
exports.TimePlanAction = TimePlanAction;
TimePlanAction.init({
    idLine: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    LineName: {
        type: sequelize_1.DataTypes.STRING(100),
        allowNull: true
    },
    Supervisor: {
        type: sequelize_1.DataTypes.STRING(150),
        allowNull: true
    },
    Lider: {
        type: sequelize_1.DataTypes.STRING(150),
        allowNull: true
    },
    NoPart: {
        type: sequelize_1.DataTypes.STRING(100),
        allowNull: true
    },
    Total: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    Formation: {
        type: sequelize_1.DataTypes.STRING(100),
        allowNull: true
    },
    Shift: {
        type: sequelize_1.DataTypes.STRING(50),
        allowNull: true
    },
    comments: {
        type: sequelize_1.DataTypes.TEXT,
        allowNull: true
    },
    Reals: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    Starts: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    FirstHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    SecondHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    ThirdHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    FourthHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    FifthhHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    SixthHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    SeventhHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    EighthHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    NinethHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    TenththHour: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    }
}, {
    sequelize: db_1.sequelize,
    modelName: "TimePlanAction",
    tableName: "TimePlanAction",
    schema: "dbo",
});
//# sourceMappingURL=MachineTimePlanAction.js.map