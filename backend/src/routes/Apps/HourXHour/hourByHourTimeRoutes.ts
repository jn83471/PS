import { Router } from "express";
import { autenticate } from "../../../Middlewares/params/auth";
import { HourByHourTimeController } from "../../../Controllers/Apps/HourByHour/HourByHourTimeController";
import { validateMachineExcist } from "../../../Middlewares/params/ValidateMachineId";
import { ValidateHxHEvent } from "../../../Middlewares/params/HXH/ValidateHxHEvent";




const router=Router()
router.param('MachineId',validateMachineExcist)
router.param('EventId',ValidateHxHEvent)
router.use(autenticate)

router.get('/',HourByHourTimeController.Index)
router.get('/:MachineId',HourByHourTimeController.Show)
router.post('/:MachineId',HourByHourTimeController.Create)
router.put('/:MachineId/:EventId',HourByHourTimeController.Update)
router.delete('/:MachineId/:EventId',HourByHourTimeController.Delete)



export default router