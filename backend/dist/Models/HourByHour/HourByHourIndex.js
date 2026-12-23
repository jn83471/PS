"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MachineTime = exports.MachineEvents = void 0;
const Machine_1 = require("../Machine");
const MachineEvents_1 = require("./MachineEvents");
Object.defineProperty(exports, "MachineEvents", { enumerable: true, get: function () { return MachineEvents_1.MachineEvents; } });
const MachineTime_1 = require("./MachineTime");
Object.defineProperty(exports, "MachineTime", { enumerable: true, get: function () { return MachineTime_1.MachineTime; } });
Machine_1.Machine.hasMany(MachineEvents_1.MachineEvents, {
    foreignKey: "MachinesId",
    as: "MachineEvents"
});
MachineEvents_1.MachineEvents.belongsTo(Machine_1.Machine, {
    foreignKey: "MachinesId",
    as: "Machine"
});
Machine_1.Machine.hasOne(MachineTime_1.MachineTime, {
    foreignKey: "MachinesId",
    as: "MachineTime"
});
MachineTime_1.MachineTime.belongsTo(Machine_1.Machine, {
    foreignKey: "MachinesId",
    as: "Machine"
});
//# sourceMappingURL=HourByHourIndex.js.map