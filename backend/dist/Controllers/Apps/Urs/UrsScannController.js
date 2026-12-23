"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsScannController = void 0;
const UrsRequests_1 = require("../../../Models/URS/UrsRequests");
const sequelize_1 = require("sequelize");
const Codes_1 = require("../../../Models/Codes");
const TenantConnection_1 = require("../../../config/TenantConnection");
const crypto_1 = require("../../../Utils/crypto");
const Gnr_1 = require("../../../Utils/Gnr");
const UrsPriority_1 = require("../../../Models/URS/UrsPriority");
const UrsRequestScannHistory_1 = require("../../../Models/URS/UrsRequestScannHistory");
const server_1 = require("../../../server");
const UrsRequestsFolio_1 = require("../../../Models/URS/UrsRequestsFolio");
const UrsNewRequest_1 = require("../../../Messages/Urs/UrsNewRequest");
const EmailsToSend_1 = require("../../../Models/EmailsToSend");
const Plants_1 = require("../../../Models/Plants");
class UrsScannController {
    static ScannHistory = async (req, res) => {
        try {
            const { ursFolioId } = req.params;
            if (req.UrsRequestsFolio.Process == 99) {
                const error = new Error('El folio ya ha sido cancelado.');
                return res.status(401).json({ error: error.message });
            }
            const UrsRequestData = await UrsRequests_1.UrsRequests.findAll({
                where: {
                    UrsRequestsFolioId: ursFolioId,
                    Process: {
                        [sequelize_1.Op.not]: 99
                    },
                },
                include: [
                    {
                        model: Codes_1.Codes,
                        as: "Codes"
                    },
                    {
                        model: UrsPriority_1.UrsPriority,
                        as: "UrsPriority"
                    },
                    {
                        model: UrsRequestScannHistory_1.UrsRequestScannHistory,
                        as: "UrsRequestScannHistory"
                    },
                    {
                        model: Plants_1.Plants,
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
    static quitarSInicio(texto) {
        if (/^s/i.test(texto)) {
            return texto.substring(1);
        }
        return texto;
    }
    static Scann = async (req, res) => {
        try {
            let { Process, Box } = req.body;
            const priorities = req.UrsRequestsFolio.UrsPriority.PriorityHasProcess;
            const tenantsFgss = [];
            Box = this.quitarSInicio(Box);
            const actualPriority = priorities.find(x => x.UrsProcessId == Process);
            if (!actualPriority) {
                return res.status(500).json({ error: "Proceso no encontrado" });
            }
            if (req.UrsRequestsFolio.Process == 99) {
                return res.status(500).json({ error: "La solicitud ha sido cancelada" });
            }
            if (req.UrsRequestsFolio.Process != 1) {
                const StartScann = await UrsRequestsFolio_1.UrsRequestsFolio.update({
                    Process: 1
                }, {
                    where: {
                        id: req.UrsRequestsFolio.id
                    }
                });
            }
            const UrsRequest = await UrsRequests_1.UrsRequests.findAll({
                where: [{
                        Process: {
                            [sequelize_1.Op.not]: 99
                        },
                        UrsRequestsFolioId: req.UrsRequestsFolio.id
                    },
                ],
                include: [
                    {
                        model: Codes_1.Codes,
                        as: "Codes"
                    },
                    {
                        model: UrsRequestScannHistory_1.UrsRequestScannHistory,
                        as: "UrsRequestScannHistory",
                        required: false,
                        where: [
                            {
                                UrsProcessId: Process
                            }
                        ]
                    }
                ]
            });
            const verifications = await UrsRequestScannHistory_1.UrsRequestScannHistory.findAll({
                where: [
                    {
                        Box: Box
                    }
                ]
            });
            if (actualPriority.Level > 0) {
                const beforeLevel = actualPriority.Level - 1;
                const beforeProcess = priorities.find(x => x.Level == beforeLevel);
                //return res.json(beforeProcess)
                if (!verifications.find(x => x.UrsProcessId == beforeProcess.UrsProcessId)) {
                    return res.status(500).json({ error: "No se ha escaneado en proceso anterior" });
                }
            }
            if (!verifications && actualPriority.Level > 0) {
                return res.status(500).json({ error: "Necesita verificar proceso anterior" });
            }
            if (verifications.find(x => !UrsRequest.map(y => y.id).includes(x.UrsRequestsId))) {
                return res.status(500).json({ error: "Ya se encuentra en escaneado en otra caja" });
            }
            if (verifications.find(x => x.UrsProcessId == Process)) {
                return res.status(500).json({ error: "Ya se ha escaneado esta caja" });
            }
            const servers = [
                ...new Set(UrsRequest.map(item => item.Codes?.fgsServer))
            ].filter(Boolean);
            for (let index = 0; index < servers.length; index++) {
                try {
                    const cry = (0, crypto_1.decrypt)(servers[index].toLocaleString());
                    if (tenantsFgss?.filter(x => x.name == cry.split('|')[0]).length == 0) {
                        tenantsFgss.push({
                            name: cry.split('|')[0],
                            host: cry.split('|')[0],
                            database: cry.split('|')[1],
                            username: "fgssaccess",
                            password: "fgsssql"
                        });
                    }
                }
                catch (error) {
                    console.log(error);
                }
            }
            const promises = tenantsFgss.map(async (t) => {
                const conn = await (0, TenantConnection_1.TenantConnection)(t);
                return (0, Gnr_1.withTimeout)(this.getInfoFgss(conn, Box), 10000 // 3 segundos max
                );
            });
            // return res.json(tenantsIGHS)
            const results = await Promise.allSettled(promises);
            const dt = [];
            for (let index = 0; index < results.length; index++) {
                dt.push(...results[index]["value"]);
            }
            for (let index = 0; index < UrsRequest.length; index++) {
                const urs = dt.find(x => x.mfg_plant == UrsRequest[index].Codes.key &&
                    x.sews_part_no == UrsRequest[index].PartNumber &&
                    x.cust_part_no == UrsRequest[index].CustomerPartNumber &&
                    x.customer_id == UrsRequest[index].Customer &&
                    UrsRequest[index].Qty > UrsRequest[index].Scann &&
                    UrsRequest[index].Qty > UrsRequest[index].UrsRequestScannHistory.reduce((acc, x) => acc + x.Qty, 0));
                console.log("index=" + index.toString());
                //console.log(UrsRequest[index])
                if (urs) {
                    const data = await UrsRequestScannHistory_1.UrsRequestScannHistory.create({
                        UrsRequestsId: UrsRequest[index].id,
                        UrsProcessId: Process,
                        Box: Box,
                        Qty: urs.box_qty
                    });
                    if (actualPriority.Level == Math.max(...priorities.map(item => item.Level))) {
                        const upd = await UrsRequests_1.UrsRequests.update({
                            Scann: (UrsRequest[index].Scann + urs.box_qty)
                        }, {
                            where: [{
                                    id: UrsRequest[index].id
                                }]
                        });
                    }
                    const UrsRequestData = await UrsRequests_1.UrsRequests.findOne({
                        where: {
                            UrsRequestsFolioId: req.UrsRequestsFolio.id,
                            id: UrsRequest[index].id
                        },
                        include: [
                            {
                                model: Codes_1.Codes,
                                as: "Codes"
                            },
                            {
                                model: UrsPriority_1.UrsPriority,
                                as: "UrsPriority"
                            },
                            {
                                model: UrsRequestScannHistory_1.UrsRequestScannHistory,
                                as: "UrsRequestScannHistory"
                            }
                        ]
                    });
                    const rqv = await UrsRequests_1.UrsRequests.findAll({
                        where: {
                            Scann: {
                                [sequelize_1.Op.lt]: sequelize_1.Sequelize.col('Qty')
                            },
                            UrsRequestsFolioId: req.UrsRequestsFolio.id
                        }
                    });
                    console.log("pasa o no pasa");
                    console.log(rqv);
                    if (rqv.length == 0) {
                        const upd = await UrsRequestsFolio_1.UrsRequestsFolio.update({
                            RecibedUserBy: req.User.id,
                            LastProcessDay: new Date()
                        }, {
                            where: [
                                {
                                    id: req.UrsRequestsFolio.id
                                }
                            ]
                        });
                        const Emails = await EmailsToSend_1.EmailsToSend.findOne({
                            where: [
                                {
                                    Key: "UrsProd"
                                }
                            ]
                        });
                        const UrsRequestData = await UrsRequests_1.UrsRequests.findAll({
                            where: {
                                UrsRequestsFolioId: req.UrsRequestsFolio.id,
                                Process: {
                                    [sequelize_1.Op.not]: 99
                                }
                            },
                            include: [
                                {
                                    model: Codes_1.Codes,
                                    as: "Codes"
                                },
                                {
                                    model: UrsPriority_1.UrsPriority,
                                    as: "UrsPriority"
                                }
                            ]
                        });
                        const dt = {
                            data: UrsRequestData,
                            folio: req.UrsRequestsFolio,
                            title: "Solicitud de verificación",
                            to: Emails.Emails
                        };
                        await (0, UrsNewRequest_1.UrsSendNewRequestVerification32)(dt);
                    }
                    server_1.io.to("Urs").emit("newScann", UrsRequestData);
                    return res.json("Escaneo realizado");
                }
                else {
                    //console.log(error.message)
                    //return res.status(500).json({ error: `Esta caja no coincide con ningun material solicitado ${UrsRequest[index].Qty} ${UrsRequest[index].UrsRequestScannHistory.length}` })
                }
            }
            return res.status(500).json({ error: "La caja no coincide con ninguna requisicion seleccionada" });
            return res.status(500).json({ servers, UrsRequest, dt });
        }
        catch (error) {
            console.log(error.message);
            return res.status(500).send("no se ha podido generar el cliente debido a algun problema");
        }
    };
    static getInfoFgss = async (sequelize, box) => {
        const query = `
             SELECT mfg_plant,sews_part_no,cust_part_no,customer_id,box_qty
  FROM VW_Box_lbl_info_picture
  where box_sno like :BOX

  /*FROM VW_XREF
  WHERE mfg_plant=:CODE AND sews_part_no=:NUPART
  ORDER BY cust_part_no ASC*/
        `;
        const result = await sequelize.query(query, {
            replacements: {
                BOX: box
            },
            type: sequelize_1.QueryTypes.SELECT,
        });
        return result;
    };
}
exports.UrsScannController = UrsScannController;
//# sourceMappingURL=UrsScannController.js.map