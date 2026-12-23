"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../../Middlewares/params/auth");
const HourByHourController_1 = require("../../../Controllers/Apps/HourByHour/HourByHourController");
const router = (0, express_1.Router)();
/*router.use(autenticate)
router.param('MachineId',validateMachineExcist)
*/
router.post('/Details', auth_1.autenticate, HourByHourController_1.HourByHourController.Details);
/*router.get('/:MachineId',MachinesController.Show)*/
exports.default = router;
//# sourceMappingURL=HourByHourRoutes.js.map