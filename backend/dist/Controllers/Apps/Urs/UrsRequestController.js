"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsRequestController = void 0;
const Codes_1 = require("../../../Models/Codes");
const Index_1 = require("../../../Models/Index");
const UrsIndex_1 = require("../../../Models/URS/UrsIndex");
class UrsRequestController {
    static Index = async (req, res) => {
        try {
            const { ursFolioId } = req.params;
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            const UrsRequestData = await UrsIndex_1.UrsRequests.findAll({
                where: {
                    UrsRequestsFolioId: ursFolioId
                },
                include: [
                    {
                        model: Codes_1.Codes,
                        as: "Codes"
                    },
                    {
                        model: UrsIndex_1.UrsPriority,
                        as: "UrsPriority"
                    },
                    {
                        model: Index_1.Plants,
                        as: "Plant"
                    }
                ]
            });
            return res.send(UrsRequestData);
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
    static Create = async (req, res) => {
        try {
            const { ursFolioId } = req.params;
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            const { CodesId, PartNumber, CustomerPartNumber, Customer, Qty, motive, UrsPriorityId, PlantId } = req.body;
            //const validateRequest=await UrsRequests.findOne
            if (req.UrsRequestsFolio.Verify >= 2) {
                const error = new Error('Se ha aprobado la solicitud por parte de cpLocal no se pueden incluir productos nuevos.');
                return res.status(401).json({ error: error.message });
            }
            const UrsRequestData = await UrsIndex_1.UrsRequests.create({
                UrsRequestsFolioId: ursFolioId,
                CodeId: CodesId,
                PartNumber,
                CustomerPartNumber,
                Customer,
                Qty,
                Reason: motive,
                Process: 0,
                UrsPriorityId,
                PlantId
            });
            req.UrsRequestsFolio.Qty += parseInt(Qty);
            await UrsIndex_1.UrsRequestsFolio.update({
                Qty: req.UrsRequestsFolio.Qty
            }, {
                where: {
                    id: ursFolioId
                }
            });
            return res.send(ursFolioId);
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
    static Update = async (req, res) => {
        try {
            const { ursFolioId, UrsRequestId } = req.params;
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            const { CodesId, PartNumber, CustomerPartNumber, Customer, Qty, motive, UrsPriorityId, PlantId } = req.body;
            const validateRequest = await UrsIndex_1.UrsRequests.findOne({
                where: {
                    id: UrsRequestId
                }
            });
            if (!validateRequest) {
                const error = new Error('Solicitud no encontrada.');
                return res.status(401).json({ error: error.message });
            }
            if (req.UrsRequestsFolio.Verify >= 2) {
                const error = new Error('Se ha aprobado la solicitud por parte de cpLocal no puede ser editada.');
                return res.status(401).json({ error: error.message });
            }
            const UrsRequestData = await UrsIndex_1.UrsRequests.update({
                UrsRequestsFolioId: ursFolioId,
                CodeId: CodesId,
                PartNumber,
                CustomerPartNumber,
                Customer,
                Qty,
                Reason: motive,
                Process: 0,
                UrsPriorityId,
                PlantId
            }, {
                where: {
                    id: UrsRequestId
                }
            });
            req.UrsRequestsFolio.Qty += parseInt(Qty) - validateRequest.Qty;
            await UrsIndex_1.UrsRequestsFolio.update({
                Qty: req.UrsRequestsFolio.Qty
            }, {
                where: {
                    id: ursFolioId
                }
            });
            return res.send("Se ha realizado la corrección.");
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
    static UpdateMotive = async (req, res) => {
        try {
            const { ursFolioId, UrsRequestId } = req.params;
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            const { motive, UrsPriorityId, PlantId } = req.body;
            const validateRequest = await UrsIndex_1.UrsRequests.findOne({
                where: {
                    id: UrsRequestId
                }
            });
            if (!validateRequest) {
                const error = new Error('Solicitud no encontrada.');
                return res.status(401).json({ error: error.message });
            }
            const UrsRequestData = await UrsIndex_1.UrsRequests.update({
                Reason: motive,
                UrsPriorityId,
                PlantId
            }, {
                where: {
                    id: UrsRequestId
                }
            });
            return res.send("Se ha cambiado la informacion correctamente");
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
    static Cancel = async (req, res) => {
        try {
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            else if (req.UrsRequestsFolio.id != req.UrsRequests.UrsRequestsFolioId) {
                const error = new Error('La requisición no coincide con el folio.');
                return res.status(401).json({ error: error.message });
            }
            else if (req.UrsRequests.Process == "99") {
                const error = new Error('La requisición ya ha sido cancelada.');
                return res.status(401).json({ error: error.message });
            }
            const validateRequest = await UrsIndex_1.UrsRequests.findAll({
                where: {
                    UrsRequestsFolioId: req.UrsRequestsFolio.id,
                    Process: 0
                }
            });
            if (validateRequest.length <= 1) {
                const error = new Error('No se puede cancelar todas ordenes');
                return res.status(401).json({ error: error.message });
            }
            const product = await UrsIndex_1.UrsRequests.update({
                Process: 99
            }, {
                where: [{
                        id: req.UrsRequests.id
                    }]
            });
            const folio = await UrsIndex_1.UrsRequestsFolio.update({
                Qty: req.UrsRequestsFolio.Qty - req.UrsRequests.Qty
            }, {
                where: [{
                        id: req.UrsRequestsFolio.id
                    }]
            });
            return res.send("Se ha cancelado la requisición de material.");
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
    static ProposedDate = async (req, res) => {
        try {
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            else if (req.UrsRequestsFolio.id != req.UrsRequests.UrsRequestsFolioId) {
                const error = new Error('La requisición no coincide con el folio.');
                return res.status(401).json({ error: error.message });
            }
            else if (req.UrsRequests.Process == "99") {
                const error = new Error('La requisición ya ha sido cancelada.');
                return res.status(401).json({ error: error.message });
            }
            const { ProposedDate } = req.body;
            const dt = await UrsIndex_1.UrsRequests.update({
                ProposedDate: ProposedDate
            }, {
                where: [{
                        id: req.UrsRequests.id
                    }]
            });
            return res.send("Se ha modificado la fecha propuesta de producto.");
        }
        catch (error) {
            const errors = new Error('Hubo algun problema en la solicitud.');
            return res.status(401).json({ error: errors.message });
        }
    };
}
exports.UrsRequestController = UrsRequestController;
/*id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false
        },
        CodeId:{
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        PartNumber: {
            type: DataTypes.STRING,
            allowNull: false
        },
        CustomerPartNumber: {
            type: DataTypes.STRING,
            allowNull: false
        },
        Customer: {
            type: DataTypes.STRING,
            allowNull: false
        },
        Qty: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },
        Reason: {
            type: DataTypes.STRING,
            allowNull: false
        },
        Process: {
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue:0
        },
        UrsPriorityId: {
            type: DataTypes.INTEGER,
            allowNull: false
        },*/ 
//# sourceMappingURL=UrsRequestController.js.map