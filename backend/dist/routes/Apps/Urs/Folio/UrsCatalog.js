"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../../../Middlewares/params/auth");
const UrsCatalogController_1 = require("../../../../Controllers/Apps/Urs/UrsCatalogController");
const router = (0, express_1.Router)();
router.get("/", auth_1.autenticateWithApps, UrsCatalogController_1.UrsCatalogController.Catalog);
exports.default = router;
//# sourceMappingURL=UrsCatalog.js.map