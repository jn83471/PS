"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateUrsRequestFolioId = void 0;
const UrsRequestsFolio_1 = require("../../../Models/URS/UrsRequestsFolio");
const Index_1 = require("../../../Models/Index");
const UrsIndex_1 = require("../../../Models/URS/UrsIndex");
const UrsIndex_2 = require("../../../Models/URS/UrsIndex");
const UrsFolioPictures_1 = require("../../../Models/URS/UrsFolioPictures");
const validateUrsRequestFolioId = async (req, res, next) => {
    try {
        const { ursFolioId } = req.params;
        const machine = await UrsRequestsFolio_1.UrsRequestsFolio.findOne({
            where: [
                {
                    id: ursFolioId
                }
            ],
            include: [
                {
                    model: Index_1.Users,
                    as: "RequestUser"
                },
                {
                    model: Index_1.Users,
                    as: "AprovedUser"
                },
                {
                    model: Index_1.Users,
                    as: "FinishUser"
                },
                {
                    model: Index_1.Users,
                    as: "RecibedUser"
                },
                {
                    model: Index_1.Users,
                    as: "FinishUserSMTS"
                },
                {
                    model: UrsIndex_1.UrsPriority,
                    as: "UrsPriority",
                    include: [
                        {
                            model: UrsIndex_2.PriorityHasProcess,
                            as: "PriorityHasProcess",
                            include: [
                                {
                                    model: UrsIndex_1.UrsProcess,
                                    as: "UrsProcess"
                                }
                            ]
                        }
                    ]
                },
                {
                    model: UrsFolioPictures_1.UrsFolioPictures,
                    as: "UrsFolioPictures"
                }
            ]
        });
        if (!machine) {
            return res.status(404).json("Solicitud no encontrada");
        }
        req.UrsRequestsFolio = machine;
        return next();
    }
    catch (error) {
        console.log(error.message);
        return res.status(500).json({ error: 'Hubo un error en la busqueda' });
    }
};
exports.validateUrsRequestFolioId = validateUrsRequestFolioId;
//# sourceMappingURL=UrsRequestFolioId.js.map