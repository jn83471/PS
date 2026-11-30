/*Private tiempo As Integer =  'turno A
Private tiempoB As Integer = 26700*/
import type { Request, Response } from "express";
import { formatDateNow, timeToMinutes, withTimeout } from "../../../Utils/Gnr";
import { QueryTypes, Sequelize } from "sequelize";
import { Machine } from "../../../Models/Machine";
import { DBConfig, TenantConnection } from "../../../config/TenantConnection";
import { decrypt } from "../../../Utils/crypto";
import { Codes } from "../../../Models/Codes";
import { MachineEvents, MachineTime } from "../../../Models/HourByHour/HourByHourIndex";
import { formDateHours } from "../../../Utils/GetTimeZone";
import colors from 'colors'

export class HourByHourTimeController {
    static Index: any = async (req: Request, res: Response) => {
        const Events = await MachineEvents.findAll({
            include: [
                {
                    model: Machine,
                    as: "Machine"
                }
            ]
        })
        const Times = await MachineTime.findAll({
            include: [
                {
                    model: Machine,
                    as: "Machine"
                }
            ]
        })
        return res.json({ Events, Times })
    }
    static Show: any = async (req: Request, res: Response) => {
        const { MachineId } = req.params
        const Events = await MachineEvents.findAll({
            where: [{
                MachinesId: MachineId
            }],
            include: [
                {
                    model: Machine,
                    as: "Machine"
                }
            ]
        })
        return res.json(Events)
    }
    static Create: any = async (req: Request, res: Response) => {
        const { MachineId } = req.params
        const { Description, End, Start, Type } = req.body

        const insertedEvent = await MachineEvents.create(
            {
                MachinesId: MachineId,
                Description, End, Start, Type

            }
        )

        const productiveHours = {};

        for (let h = 0; h < 24; h++) {
            productiveHours[h] = {
                used: new Set()
            };
        }

        const events = await MachineEvents.findAll({
            where: {
                MachinesId: MachineId
            }
        });

        for (const event of events) {

            const [startHour, startMinute] =
                formDateHours(new Date(event.Start), 'UTC',false).trim().split(" ")[0].split(':').map(Number);

            const [endHour, endMinute] =
                formDateHours(new Date(event.End), 'UTC',false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);

            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);

            while (current < end) {

                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());

                current.setMinutes(
                    current.getMinutes() + 1
                );
            }
        }
        const updateData = {};

        for (let h = 0; h < 24; h++) {
            const downtime =
                productiveHours[h].used.size;

            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await MachineTime.findOne({
            where: {
                MachinesId: MachineId
            }
        })
        if (VerificateTimes) {
            await MachineTime.update(
                updateData,
                {
                    where: {
                        MachinesId: MachineId
                    }
                }
            );
        }
        else {
            await MachineTime.create({
                MachinesId: MachineId,
                ...updateData
            })
        }

        return res.send("Se ha insertado el evento")
    }
    static Update: any = async (req: Request, res: Response) => {
        const { Description, End, Start, Type } = req.body
        if (req.machines.id != req.MachineEvents.MachinesId) {
            const error = new Error('Los criterios no coinciden.')
            return res.status(401).json({ error: error.message })
        }

        const insertedEvent = await MachineEvents.update(
            {
                Description, End, Start, Type
            },
            {
                where: {
                    id: req.MachineEvents.id
                }
            }
        )

        const productiveHours = {};

        for (let h = 0; h < 24; h++) {
            productiveHours[h] = {
                used: new Set()
            };
        }

        const events = await MachineEvents.findAll({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });

        for (const event of events) {

            const [startHour, startMinute] =
                formDateHours(new Date(event.Start), 'UTC',false).trim().split(" ")[0].split(':').map(Number);

            const [endHour, endMinute] =
                formDateHours(new Date(event.End), 'UTC',false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);

            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);

            while (current < end) {

                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());

                current.setMinutes(
                    current.getMinutes() + 1
                );
            }
        }
        const updateData = {};

        for (let h = 0; h < 24; h++) {
            const downtime =
                productiveHours[h].used.size;

            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await MachineTime.findOne({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        })
        if (VerificateTimes) {
            await MachineTime.update(
                updateData,
                {
                    where: {
                        MachinesId: req.MachineEvents.MachinesId
                    }
                }
            );
        }
        else {
            await MachineTime.create({
                MachinesId: req.MachineEvents.MachinesId,
                ...updateData
            })
        }



        return res.send("Se ha modificado el evento")
    }
    static Delete: any = async (req: Request, res: Response) => {
        await MachineEvents.destroy({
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

        const events = await MachineEvents.findAll({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        });

        for (const event of events) {

            const [startHour, startMinute] =
                formDateHours(new Date(event.Start), 'UTC',false).trim().split(" ")[0].split(':').map(Number);

            const [endHour, endMinute] =
                formDateHours(new Date(event.End), 'UTC',false).trim().split(" ")[0].split(':').map(Number);
            const current = new Date();
            current.setHours(startHour, startMinute, 0, 0);

            const end = new Date();
            end.setHours(endHour, endMinute, 0, 0);

            while (current < end) {

                productiveHours[current.getHours()]
                    .used
                    .add(current.getMinutes());

                current.setMinutes(
                    current.getMinutes() + 1
                );
            }
        }
        const updateData = {};

        for (let h = 0; h < 24; h++) {
            const downtime =
                productiveHours[h].used.size;

            updateData[`h${h}`] =
                60 - downtime;
        }
        const VerificateTimes = await MachineTime.findOne({
            where: {
                MachinesId: req.MachineEvents.MachinesId
            }
        })
        if (VerificateTimes) {
            await MachineTime.update(
                updateData,
                {
                    where: {
                        MachinesId: req.MachineEvents.MachinesId
                    }
                }
            );
        }
        else {
            await MachineTime.create({
                MachinesId: req.MachineEvents.MachinesId,
                ...updateData
            })
        }
        
        return res.send("Se ha modificado el evento")
    }



}