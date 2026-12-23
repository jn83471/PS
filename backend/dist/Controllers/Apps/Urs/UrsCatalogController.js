"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UrsCatalogController = void 0;
const Codes_1 = require("../../../Models/Codes");
const sequelize_1 = require("sequelize");
const Index_1 = require("../../../Models/Index");
const UrsIndex_1 = require("../../../Models/URS/UrsIndex");
class UrsCatalogController {
    static Catalog = async (req, res) => {
        try {
            const codes = await Codes_1.Codes.findAll({
                where: {
                    status: true,
                }
            });
            const priority = await UrsIndex_1.UrsPriority.findAll({
                where: [{
                        Level: {
                            [sequelize_1.Op.gt]: 0
                        }
                    }
                ]
            });
            const plants = await Index_1.Plants.findAll({
                where: {
                    status: true,
                }
            });
            return res.json({ permision: req.UserHasPermisions, codes, priority, plants });
        }
        catch (error) {
        }
    };
}
exports.UrsCatalogController = UrsCatalogController;
//# sourceMappingURL=UrsCatalogController.js.map