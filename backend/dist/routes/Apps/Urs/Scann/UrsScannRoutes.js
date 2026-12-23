"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../../../Middlewares/params/auth");
const UrsScannController_1 = require("../../../../Controllers/Apps/Urs/UrsScannController");
const UrsRequestFolioId_1 = require("../../../../Middlewares/params/Urs/UrsRequestFolioId");
const router = (0, express_1.Router)();
router.param("ursFolioId", UrsRequestFolioId_1.validateUrsRequestFolioId);
router.get("/:ursFolioId", auth_1.autenticateWithApps, UrsScannController_1.UrsScannController.ScannHistory);
router.post("/:ursFolioId", auth_1.autenticateWithApps, UrsScannController_1.UrsScannController.Scann);
exports.default = router;
//# sourceMappingURL=UrsScannRoutes.js.map