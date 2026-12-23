"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailsToSend = void 0;
const sequelize_1 = require("sequelize");
const db_1 = require("../config/db");
class EmailsToSend extends sequelize_1.Model {
}
exports.EmailsToSend = EmailsToSend;
EmailsToSend.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    Key: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    Emails: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
}, {
    sequelize: db_1.sequelize,
    modelName: "EmailsToSend",
    tableName: "EmailsToSend"
});
//# sourceMappingURL=EmailsToSend.js.map