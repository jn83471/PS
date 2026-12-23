"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MachineEvents = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class MachineEvents extends sequelize_1.Model {
}
exports.MachineEvents = MachineEvents;
MachineEvents.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    MachinesId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false
    },
    Type: {
        type: sequelize_1.DataTypes.TINYINT,
        allowNull: false
    },
    Description: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    Start: {
        type: sequelize_1.DataTypes.TIME,
        allowNull: false,
        defaultValue: sequelize_1.DataTypes.NOW
    },
    End: {
        type: sequelize_1.DataTypes.TIME,
        allowNull: false,
        defaultValue: sequelize_1.DataTypes.NOW
    }
}, {
    sequelize: db_1.sequelize,
    timestamps: true,
    modelName: "MachineEvents",
    tableName: "MachineEvents"
});
//# sourceMappingURL=MachineEvents.js.map