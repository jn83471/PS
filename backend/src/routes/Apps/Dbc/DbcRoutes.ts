import { Router } from "express";

import { autenticate } from "../../../Middlewares/params/auth";

// ======================================================
// DBC - CONTROLADOR ORIGINAL
//
// Conserva Index y GetMasters.
// ======================================================

import { DbcController } from "../../../Controllers/Apps/DBC/DbcController";

// ======================================================
// DBC - CONTROLADORES INDEPENDIENTES
// ======================================================

import { GetBoxInfoController } from "../../../Controllers/Apps/DBC/GetBoxInfoController";

import { GetPalletBoxesController } from "../../../Controllers/Apps/DBC/GetPalletBoxesController";

import { GetOpenShipmentsController } from "../../../Controllers/Apps/DBC/GetOpenShipmentsController";

import { GetMastersByAsnController } from "../../../Controllers/Apps/DBC/GetMastersByAsnController";

import { GetPalletSummaryController } from "../../../Controllers/Apps/DBC/GetPalletSummaryController";

import { CheckBoxController } from "../../../Controllers/Apps/DBC/CheckBoxController";

import { GetBoxChecksController } from "../../../Controllers/Apps/DBC/GetBoxChecksController";

const router = Router();

// ======================================================
// RUTAS ORIGINALES
// ======================================================

router.get("/", autenticate, DbcController.Index);

router.post("/asn", autenticate, DbcController.GetMasters);

// ======================================================
// CONSULTA DE INFORMACIÓN DE CAJAS
// ======================================================

router.post("/box-info", autenticate, GetBoxInfoController.GetBoxInfo);

// ======================================================
// CONSULTA DE CAJAS POR PALLET
// ======================================================

router.post(
  "/pallet-boxes",
  autenticate,
  GetPalletBoxesController.GetPalletBoxes,
);

// ======================================================
// CONSULTA DE ASN ABIERTOS
// ======================================================

router.post(
  "/open-shipments",
  autenticate,
  GetOpenShipmentsController.GetOpenShipments,
);

// ======================================================
// CONSULTA DE MASTERS POR ASN
// ======================================================

router.post(
  "/masters-by-asn",
  autenticate,
  GetMastersByAsnController.GetMastersByAsn,
);

// ======================================================
// RESUMEN DE PALLETS CON PROGRESO
// ======================================================

router.post(
  "/pallet-summary",
  autenticate,
  GetPalletSummaryController.GetPalletSummary,
);

// ======================================================
// REGISTRO DE CHECKS
//
// Valida información contra FGS.
// Registra verificaciones en TKE.dbo.DBCHistory.
// ======================================================

router.post("/check-box", autenticate, CheckBoxController.CheckBox);

// ======================================================
// CONSULTA DE CHECKS POR PALLET
//
// Devuelve Checked, Unchecked y progreso.
// ======================================================

router.post("/box-checks", autenticate, GetBoxChecksController.GetBoxChecks);

export default router;
