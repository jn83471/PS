import { Router } from "express";
import { autenticate } from "../../../Middlewares/params/auth";
import { DbcController } from "../../../Controllers/Apps/DBC/DbcController";

const router = Router();
router.get("/", autenticate, DbcController.Index);
router.post("/asn", autenticate, DbcController.GetMasters);
router.post("/box-info", autenticate, DbcController.GetBoxInfo);
router.post("/pallet-boxes", autenticate, DbcController.GetPalletBoxes);
router.post("/open-shipments", autenticate, DbcController.GetOpenShipments);
router.post("/masters-by-asn", autenticate, DbcController.GetMastersByAsn);
router.post("/pallet-summary", autenticate, DbcController.GetPalletSummary);
router.post("/check-box", autenticate, DbcController.CheckBox);
router.post("/box-checks", autenticate, DbcController.GetBoxChecks);

export default router;
