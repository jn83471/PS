"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsProcess = exports.UrsRequests = exports.PriorityHasProcess = exports.UrsPriority = exports.UrsRequestsFolio = void 0;
const Codes_1 = require("../Codes");
const Plants_1 = require("../Plants");
const Users_1 = require("../Users");
const PriorityHasProcess_1 = require("./PriorityHasProcess");
Object.defineProperty(exports, "PriorityHasProcess", { enumerable: true, get: function () { return PriorityHasProcess_1.PriorityHasProcess; } });
const UrsFolioPictures_1 = require("./UrsFolioPictures");
const UrsPriority_1 = require("./UrsPriority");
Object.defineProperty(exports, "UrsPriority", { enumerable: true, get: function () { return UrsPriority_1.UrsPriority; } });
const UrsProcess_1 = require("./UrsProcess");
Object.defineProperty(exports, "UrsProcess", { enumerable: true, get: function () { return UrsProcess_1.UrsProcess; } });
const UrsRequests_1 = require("./UrsRequests");
Object.defineProperty(exports, "UrsRequests", { enumerable: true, get: function () { return UrsRequests_1.UrsRequests; } });
const UrsRequestScannHistory_1 = require("./UrsRequestScannHistory");
const UrsRequestsFolio_1 = require("./UrsRequestsFolio");
Object.defineProperty(exports, "UrsRequestsFolio", { enumerable: true, get: function () { return UrsRequestsFolio_1.UrsRequestsFolio; } });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(UrsPriority_1.UrsPriority, { foreignKey: "UrsPriorityId", as: "UrsPriority" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "RequestUserId", as: "RequestUser" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "AprovedUserBy", as: "AprovedUser" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "FinishUserBy", as: "FinishUser" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "RecibedUserBy", as: "RecibedUser" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "FinishUserSMTSBy", as: "FinishUserSMTS" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "ClosedUserId", as: "ClosedUser" });
UrsRequestsFolio_1.UrsRequestsFolio.belongsTo(Users_1.Users, { foreignKey: "SMTSLastVerificationUser", as: "SMTSLastVerificationU" });
UrsRequests_1.UrsRequests.belongsTo(UrsRequestsFolio_1.UrsRequestsFolio, { foreignKey: "UrsRequestsFolioId", as: "UrsRequestsFolio" });
UrsRequests_1.UrsRequests.belongsTo(Plants_1.Plants, { foreignKey: "PlantId", as: "Plant" });
UrsRequestsFolio_1.UrsRequestsFolio.hasMany(UrsRequests_1.UrsRequests, {
    foreignKey: "UrsRequestsFolioId",
    as: "UrsRequests"
});
UrsRequests_1.UrsRequests.belongsTo(Codes_1.Codes, { foreignKey: "CodeId", as: "Codes" });
UrsRequests_1.UrsRequests.belongsTo(UrsPriority_1.UrsPriority, { foreignKey: "UrsPriorityId", as: "UrsPriority" });
PriorityHasProcess_1.PriorityHasProcess.belongsTo(UrsPriority_1.UrsPriority, { foreignKey: "UrsPriorityId", as: "UrsPriority" });
UrsPriority_1.UrsPriority.hasMany(PriorityHasProcess_1.PriorityHasProcess, {
    foreignKey: "UrsPriorityId",
    as: "PriorityHasProcess"
});
PriorityHasProcess_1.PriorityHasProcess.belongsTo(UrsProcess_1.UrsProcess, { foreignKey: "UrsProcessId", as: "UrsProcess" });
UrsRequestScannHistory_1.UrsRequestScannHistory.belongsTo(UrsRequests_1.UrsRequests, { foreignKey: "UrsRequestsId", as: "UrsRequests" });
UrsRequests_1.UrsRequests.hasMany(UrsRequestScannHistory_1.UrsRequestScannHistory, {
    foreignKey: "UrsRequestsId",
    as: "UrsRequestScannHistory"
});
UrsFolioPictures_1.UrsFolioPictures.belongsTo(UrsRequestsFolio_1.UrsRequestsFolio, {
    foreignKey: "UrsRequestsFolioId",
    as: "UrsRequestsFolio"
});
UrsFolioPictures_1.UrsFolioPictures.belongsTo(UrsProcess_1.UrsProcess, {
    foreignKey: "UrsProcessId",
    as: "UrsProcess"
});
UrsRequestsFolio_1.UrsRequestsFolio.hasMany(UrsFolioPictures_1.UrsFolioPictures, {
    foreignKey: "UrsRequestsFolioId",
    as: "UrsFolioPictures"
});
UrsProcess_1.UrsProcess.hasMany(UrsFolioPictures_1.UrsFolioPictures, {
    foreignKey: "UrsProcessId",
    as: "UrsFolioPictures"
});
//# sourceMappingURL=UrsIndex.js.map