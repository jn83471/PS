"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsProcess = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class UrsProcess extends sequelize_1.Model {
}
exports.UrsProcess = UrsProcess;
UrsProcess.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    Name: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    status: {
        type: sequelize_1.DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },
}, {
    sequelize: db_1.sequelize,
    modelName: "UrsProcess",
    tableName: "UrsProcess"
});
//# sourceMappingURL=UrsProcess.js.map