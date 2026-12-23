"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsRequests = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class UrsRequests extends sequelize_1.Model {
}
exports.UrsRequests = UrsRequests;
UrsRequests.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    UrsRequestsFolioId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
    },
    CodeId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
    },
    PartNumber: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    CustomerPartNumber: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    Customer: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    Qty: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
    },
    Scann: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    Reason: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    Process: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false,
        defaultValue: 0
    },
    ProposedDate: {
        type: sequelize_1.DataTypes.DATE,
        allowNull: true
    },
    UrsPriorityId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: false
    },
    PlantId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    }
}, {
    sequelize: db_1.sequelize,
    modelName: "UrsRequests",
    tableName: "UrsRequests"
});
//# sourceMappingURL=UrsRequests.js.map