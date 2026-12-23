"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateUrsRequestId = void 0;
const UrsRequests_1 = require("../../../Models/URS/UrsRequests");
const validateUrsRequestId = async (req, res, next) => {
    try {
        const { ursRequestId } = req.params;
        const request = await UrsRequests_1.UrsRequests.findOne({
            where: [
                {
                    id: ursRequestId
                }
            ]
        });
        if (!request) {
            return res.status(404).json("Requisición no encontrada");
        }
        req.UrsRequests = request;
        return next();
    }
    catch (error) {
        console.log(error.message);
        return res.status(500).json({ error: 'Hubo un error en la busqueda' });
    }
};
exports.validateUrsRequestId = validateUrsRequestId;
//# sourceMappingURL=UrsRequesrId.js.map