"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.upload = void 0;
const express_1 = require("express");
const UrsRequestFolioController_1 = require("../../../../Controllers/Apps/Urs/UrsRequestFolioController");
const auth_1 = require("../../../../Middlewares/params/auth");
const UrsRequestFolioId_1 = require("../../../../Middlewares/params/Urs/UrsRequestFolioId");
const server_1 = require("../../../../server");
const multer_1 = __importDefault(require("multer"));
const router = (0, express_1.Router)();
exports.upload = (0, multer_1.default)({
    storage: server_1.storage,
    fileFilter: server_1.fileFilter,
    limits: { fileSize: 100 * 1024 * 1024 } // 5MB
});
router.param("ursFolioId", UrsRequestFolioId_1.validateUrsRequestFolioId);
router.get("/", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.Index);
router.get("/:ursFolioId", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.Show);
router.delete("/:ursFolioId", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.Cancel);
router.post("/", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.Create);
router.post("/:ursFolioId/ChangePickUp", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.ChangePickUp);
router.post("/:ursFolioId/Verify", auth_1.autenticateWithApps, exports.upload.array("files"), UrsRequestFolioController_1.UrsRequestFolioController.Verify);
router.get("/download/:ursFolioId", auth_1.autenticateWithApps, UrsRequestFolioController_1.UrsRequestFolioController.DownloadAsn);
exports.default = router;
//# sourceMappingURL=UrsRequestFolioController.js.map