"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HourByHourTimeController = void 0;
const Machine_1 = require("../../../Models/Machine");
const HourByHourIndex_1 = require("../../../Models/HourByHour/HourByHourIndex");
const GetTimeZone_1 = require("../../../Utils/GetTimeZone");
class HourByHourTimeController {
    static Index = async (req, res) => {
        const Events = await HourByHourIndex_1.MachineEvents.findAll({
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine"
                }
            ]
        });
        const Times = await HourByHourIndex_1.MachineTime.findAll({
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine"
                }
            ]
        });
        return res.json({ Events, Times });
    };
    static Show = async (req, res) => {
        const { MachineId } = req.params;
        const Events = await HourByHourIndex_1.MachineEvents.findAll({
            where: [{
                    MachinesId: MachineId
                }],
            include: [
                {
                    model: Machine_1.Machine,
                    as: "Machine"
                }
            ]
        });
        return res.json(Events);
    };
    static Create = async (req, res) => {
        const { MachineId } = req.params;
        const { Description, End, Start, Type } = req.body;
        const insertedEvent = await HourByHourIndex_1.MachineEvents.create({
            MachinesId: MachineId,
            Description, End, Start, Type
        });
        const productiveHours = {};
        for (let h = 0; h < 24; h++) {
            productiveHours[h] = {
                used: new Set()
            };
        }
        const events = await HourByHourIndex_1.MachineEvents.findAll({
            where: {
                MachinesId: MachineId
            }
        });
        for (const event of events) {
            const [startHour, startMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.Start), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const [endHour, endMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.End), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);
            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);
            while (current < end) {
                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());
                current.setMinutes(current.getMinutes() + 1);
            }
        }
        const updateData = {};
        for (let h = 0; h < 24; h++) {
            const downtime = productiveHours[h].used.size;
            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await HourByHourIndex_1.MachineTime.findOne({
            where: {
                MachinesId: MachineId
            }
        });
        if (VerificateTimes) {
            await HourByHourIndex_1.MachineTime.update(updateData, {
                where: {
                    MachinesId: MachineId
                }
            });
        }
        else {
            await HourByHourIndex_1.MachineTime.create({
                MachinesId: MachineId,
                ...updateData
            });
        }
        return res.send("Se ha insertado el evento");
    };
    static Update = async (req, res) => {
        const { Description, End, Start, Type } = req.body;
        if (req.machines.id != req.MachineEvents.MachinesId) {
            const error = new Error('Los criterios no coinciden.');
            return res.status(401).json({ error: error.message });
        }
        const insertedEvent = await HourByHourIndex_1.MachineEvents.update({
            Description, End, Start, Type
        }, {
            where: {
                id: req.MachineEvents.id
            }
        });
        const productiveHours = {};
        for (let h = 0; h < 24; h++) {
            productiveHours[h] = {
                used: new Set()
            };
        }
        const events = await HourByHourIndex_1.MachineEvents.findAll({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });
        for (const event of events) {
            const [startHour, startMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.Start), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const [endHour, endMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.End), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);
            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);
            while (current < end) {
                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());
                current.setMinutes(current.getMinutes() + 1);
            }
        }
        const updateData = {};
        for (let h = 0; h < 24; h++) {
            const downtime = productiveHours[h].used.size;
            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await HourByHourIndex_1.MachineTime.findOne({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });
        if (VerificateTimes) {
            await HourByHourIndex_1.MachineTime.update(updateData, {
                where: {
                    MachinesId: req.MachineEvents.MachinesId
                }
            });
        }
        else {
            await HourByHourIndex_1.MachineTime.create({
                MachinesId: req.MachineEvents.MachinesId,
                ...updateData
            });
        }
        return res.send("Se ha modificado el evento");
    };
    static Delete = async (req, res) => {
        await HourByHourIndex_1.MachineEvents.destroy({
            where: {
                id: req.MachineEvents.id
            }
        });
        const productiveHours = {};
        for (let h = 0; h < 24; h++) {
            productiveHours[h] = {
                used: new Set()
            };
        }
        const events = await HourByHourIndex_1.MachineEvents.findAll({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });
        for (const event of events) {
            const [startHour, startMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.Start), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const [endHour, endMinute] = (0, GetTimeZone_1.formDateHours)(new Date(event.End), 'UTC', false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);
            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);
            while (current < end) {
                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());
                current.setMinutes(current.getMinutes() + 1);
            }
        }
        const updateData = {};
        for (let h = 0; h < 24; h++) {
            const downtime = productiveHours[h].used.size;
            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await HourByHourIndex_1.MachineTime.findOne({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });
        if (VerificateTimes) {
            await HourByHourIndex_1.MachineTime.update(updateData, {
                where: {
                    MachinesId: req.MachineEvents.MachinesId
                }
            });
        }
        else {
            await HourByHourIndex_1.MachineTime.create({
                MachinesId: req.MachineEvents.MachinesId,
                ...updateData
            });
        }
        return res.send("Se ha modificado el evento");
    };
}
exports.HourByHourTimeController = HourByHourTimeController;
//# sourceMappingURL=HourByHourTimeController.js.map