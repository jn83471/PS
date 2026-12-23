"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsPriorityController = void 0;
const sequelize_1 = require("sequelize");
const UrsIndex_1 = require("../../../Models/URS/UrsIndex");
class UrsPriorityController {
    static Index = async (req, res) => {
        const priority = await UrsIndex_1.UrsPriority.findAll({
            where: [{
                    Level: {
                        [sequelize_1.Op.gt]: 0
                    }
                }]
        });
        return res.json(priority);
    };
}
exports.UrsPriorityController = UrsPriorityController;
//# sourceMappingURL=UrsPriorityController.js.map