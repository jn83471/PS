"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../../Middlewares/params/auth");
const HourByHourTimeController_1 = require("../../../Controllers/Apps/HourByHour/HourByHourTimeController");
const ValidateMachineId_1 = require("../../../Middlewares/params/ValidateMachineId");
const ValidateHxHEvent_1 = require("../../../Middlewares/params/HXH/ValidateHxHEvent");
const router = (0, express_1.Router)();
router.param('MachineId', ValidateMachineId_1.validateMachineExcist);
router.param('EventId', ValidateHxHEvent_1.ValidateHxHEvent);
router.use(auth_1.autenticate);
router.get('/', HourByHourTimeController_1.HourByHourTimeController.Index);
router.get('/:MachineId', HourByHourTimeController_1.HourByHourTimeController.Show);
router.post('/:MachineId', HourByHourTimeController_1.HourByHourTimeController.Create);
router.put('/:MachineId/:EventId', HourByHourTimeController_1.HourByHourTimeController.Update);
router.delete('/:MachineId/:EventId', HourByHourTimeController_1.HourByHourTimeController.Delete);
exports.default = router;
//# sourceMappingURL=hourByHourTimeRoutes.js.map