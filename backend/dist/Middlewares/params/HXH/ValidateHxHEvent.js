"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidateHxHEvent = void 0;
const MachineEvents_1 = require("../../../Models/HourByHour/MachineEvents");
const ValidateHxHEvent = async (req, res, next) => {
    try {
        const { EventId } = req.params;
        const machineEvents = await MachineEvents_1.MachineEvents.findOne({
            where: [
                {
                    id: EventId
                }
            ]
        });
        if (!machineEvents) {
            return res.status(404).json("Evento no encontrada");
        }
        req.MachineEvents = machineEvents;
        return next();
    }
    catch (error) {
        return res.status(500).json({ error: 'Hubo un error en la busqueda' });
    }
};
exports.ValidateHxHEvent = ValidateHxHEvent;
//# sourceMappingURL=ValidateHxHEvent.js.map