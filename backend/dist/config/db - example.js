"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sequelize = void 0;
const sequelize_1 = require("sequelize");
exports.sequelize = new sequelize_1.Sequelize("", "", "", {
    host: "",
    dialect: "mssql",
    dialectOptions: {
        options: {
            encrypt: false, // required for Azure SQL
            trustServerCertificate: true // for local dev
        }
    }
});
//# sourceMappingURL=db%20-%20example.js.map