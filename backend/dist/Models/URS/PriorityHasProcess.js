"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriorityHasProcess = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class PriorityHasProcess extends sequelize_1.Model {
}
exports.PriorityHasProcess = PriorityHasProcess;
PriorityHasProcess.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    UrsPriorityId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false
    },
    UrsProcessId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false
    },
    Level: {
        type: sequelize_1.DataTypes.TINYINT,
        allowNull: false
    }
}, {
    timestamps: false,
    sequelize: db_1.sequelize,
    modelName: "PriorityHasProcess",
    tableName: "PriorityHasProcess"
});
//# sourceMappingURL=PriorityHasProcess.js.map