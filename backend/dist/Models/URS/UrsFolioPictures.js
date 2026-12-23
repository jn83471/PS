"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsFolioPictures = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../../config/db");
class UrsFolioPictures extends sequelize_1.Model {
}
exports.UrsFolioPictures = UrsFolioPictures;
UrsFolioPictures.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    UrsRequestsFolioId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    Verify: {
        type: sequelize_1.DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0
    },
    UrsProcessId: {
        type: sequelize_1.DataTypes.INTEGER,
        allowNull: true
    },
    Name: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    }
}, {
    sequelize: db_1.sequelize,
    modelName: "UrsFolioPictures",
    tableName: "UrsFolioPictures"
});
//# sourceMappingURL=UrsFolioPictures.js.map