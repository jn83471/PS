import { Router } from "express";
import { body } from "express-validator";
import { autenticate } from "../../../Middlewares/params/auth";
import { LineMonitorController } from "../../../Controllers/Apps/LineMonitor.ts/LineMonitorController";
import { HourByHourController } from "../../../Controllers/Apps/HourByHour/HourByHourController";
import { DbcController } from "../../../Controllers/Apps/DBC/DbcController";

const router=Router()
/*router.use(autenticate)
router.param('MachineId',validateMachineExcist)
*/
router.get('/',autenticate,DbcController.Index)
router.post('/asn',autenticate,DbcController.GetMasters)
/*router.get('/:MachineId',MachinesController.Show)*/

router.post("/box-info", autenticate, DbcController.GetBoxInfo);
export default router