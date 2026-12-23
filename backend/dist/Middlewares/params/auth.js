"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.autenticateWithApps = exports.autenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const Rols_1 = require("../../Models/Rols");
const Plants_1 = require("../../Models/Plants");
const Department_1 = require("../../Models/Department");
const UserHasApps_1 = require("../../Models/UserHasApps");
const Apps_1 = require("../../Models/Apps");
const AppsPermision_1 = require("../../Models/AppsPermision");
const Index_1 = require("../../Models/Index");
const UserHasPermisions_1 = require("../../Models/UserHasPermisions");
const autenticate = async (req, res, next) => {
    const bearer = req.headers.authorization;
    if (!bearer) {
        const error = new Error('No autorizado');
        return res.status(500).json({ error: error.message });
    }
    const [, token] = bearer.split(' ');
    try {
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWTSECRET);
        if (typeof decoded === 'object' && decoded.id) {
            const user = await Index_1.Users.findOne({
                where: [
                    {
                        id: decoded.id
                    }
                ],
                include: [
                    {
                        model: Rols_1.Rols,
                        as: "Rols"
                    },
                    {
                        model: Plants_1.Plants,
                        as: "Plants",
                        required: false
                    },
                    {
                        model: Department_1.Departament,
                        as: "Departament"
                    },
                    {
                        model: UserHasApps_1.UserHasApps,
                        as: "UserHasApps",
                        include: [
                            {
                                model: Apps_1.Apps,
                                as: "Apps",
                            }
                        ]
                    },
                ],
                logging: false
            });
            if (!user) {
                res.status(500).json({ error: "Token no valido" });
            }
            req.User = user;
        }
        else {
            res.status(500).json({ error: "Token no valido" });
        }
    }
    catch (error) {
        console.log(error.message);
        res.status(500).json({ error: "Token no valido" });
    }
    next();
};
exports.autenticate = autenticate;
const autenticateWithApps = async (req, res, next) => {
    const bearer = req.headers.authorization;
    if (!bearer) {
        const error = new Error('No autorizado');
        return res.status(500).json({ error: error.message });
    }
    const [, token] = bearer.split(' ');
    try {
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWTSECRET);
        if (typeof decoded === 'object' && decoded.id) {
            const user = await Index_1.Users.findOne({
                where: [
                    {
                        id: decoded.id
                    }
                ],
                include: [
                    {
                        model: Rols_1.Rols,
                        as: "Rols"
                    },
                    {
                        model: Plants_1.Plants,
                        as: "Plants",
                        required: false
                    },
                    {
                        model: Department_1.Departament,
                        as: "Departament"
                    },
                    {
                        model: UserHasApps_1.UserHasApps,
                        as: "UserHasApps",
                        include: [
                            {
                                model: Apps_1.Apps,
                                as: "Apps",
                                include: [
                                    {
                                        model: AppsPermision_1.AppsPermision,
                                        as: "AppsPermision",
                                        required: false,
                                        include: [
                                            {
                                                model: UserHasPermisions_1.UserHasPermisions,
                                                as: "UserHasPermisions",
                                                required: false,
                                                where: {
                                                    UserId: decoded.id
                                                },
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                ],
                logging: false
            });
            if (!user) {
                res.status(500).json({ error: "Token no valido" });
            }
            const apps = await UserHasPermisions_1.UserHasPermisions.findAll({
                where: [{
                        UserId: user.id
                    }],
                include: [
                    {
                        model: AppsPermision_1.AppsPermision,
                        as: "AppsPermision",
                        include: [{
                                model: Apps_1.Apps,
                                as: "Apps"
                            }]
                    }
                ]
            });
            /*UserHasPermisions.belongsTo(Apps, { foreignKey: "AppsPermisionId", as: "Apps" });
Apps.hasMany(AppsPermision, {
  foreignKey: "AppsPermisionId",
  as: "UserHasPermisions"
});*/
            req.UserHasPermisions = apps;
            req.User = user;
        }
        else {
            res.status(500).json({ error: "Token no valido" });
        }
    }
    catch (error) {
        console.log(error.message);
        console.log(AppsPermision_1.AppsPermision.associations);
        console.log(AppsPermision_1.AppsPermision.getAttributes());
        res.status(500).json({ error: "Hubo algun error en la consulta de informacion" });
    }
    next();
};
exports.autenticateWithApps = autenticateWithApps;
//# sourceMappingURL=auth.js.map