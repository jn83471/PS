"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../../Middlewares/params/auth");
const DbcController_1 = require("../../../Controllers/Apps/DBC/DbcController");
const router = (0, express_1.Router)();
/*router.use(autenticate)
router.param('MachineId',validateMachineExcist)
*/
router.get('/', auth_1.autenticate, DbcController_1.DbcController.Index);
router.post('/asn', auth_1.autenticate, DbcController_1.DbcController.GetMasters);
/*router.get('/:MachineId',MachinesController.Show)*/
router.post("/box-info", auth_1.autenticate, DbcController_1.DbcController.GetBoxInfo);
exports.default = router;
//# sourceMappingURL=DbcRoutes.js.map