"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsRequestScannHistory = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class UrsRequestScannHistory extends sequelize_1.Model {
}
exports.UrsRequestScannHistory = UrsRequestScannHistory;
UrsRequestScannHistory.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    UrsRequestsId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
    },
    UrsProcessId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
    },
    Box: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    Qty: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    }
}, {
    sequelize: db_1.sequelize,
    modelName: "UrsRequestScannHistory",
    tableName: "UrsRequestScannHistory"
});
//# sourceMappingURL=UrsRequestScannHistory.js.map