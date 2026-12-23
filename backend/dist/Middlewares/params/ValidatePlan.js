"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValindatePlans = void 0;
const Plan_1 = require("../../Models/Plan");
const ValindatePlans = async (req, res, next) => {
    try {
        const { planId } = req.params;
        const plan = await Plan_1.Plans.findOne({
            where: [
                {
                    id: planId
                }
            ]
        });
        if (!plan) {
            return res.status(404).json("Maquina no encontrada");
        }
        req.Plans = plan;
        return next();
    }
    catch (error) {
        return res.status(500).json({ error: 'Hubo un error en la busqueda' });
    }
};
exports.ValindatePlans = ValindatePlans;
//# sourceMappingURL=ValidatePlan.js.map