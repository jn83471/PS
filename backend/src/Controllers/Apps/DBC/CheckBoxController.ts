import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { DBCHistory } from "../../../Models/DBC/DBCHistory";
import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - REGISTRO DE CHECKS
//
// Busca mediante Box_No.
// Guarda box_sno en DBCHistory.LblBox.
//
// Solo registra si:
// - La caja existe.
// - Pertenece al Pallet seleccionado.
// - Tiene relación completa con ASN.
// - El ASN está abierto.
// - No existe un Check previo.
//
// IMPORTANTE:
// La protección actual contra duplicados es secuencial.
// No garantiza exclusión ante solicitudes simultáneas.
// ======================================================

export class CheckBoxController {
  static CheckBox = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Validar parámetros
      // ==================================================

      const { Box, Pallet } = req.body ?? {};

      if (typeof Box !== "string" || !Box.trim() || Box.trim().length > 15) {
        return res.status(400).json({
          message: "Se requiere una etiqueta de caja válida",
        });
      }

      if (
        typeof Pallet !== "string" ||
        !Pallet.trim() ||
        Pallet.trim().length > 15
      ) {
        return res.status(400).json({
          message: "Se requiere un Pallet válido",
        });
      }

      const boxNumber = Box.trim();
      const selectedPallet = Pallet.trim();

      const userId = Number(req.User?.id);

      if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(401).json({
          message: "No fue posible identificar al usuario",
        });
      }

      // ==================================================
      // 2. Obtener conexión FGS
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consultar caja mediante Box_No
      // ==================================================

      const query = `
        SELECT
            B.box_sno AS BoxSerial,
            B.Box_No AS BoxNumber,
            B.pallet_sno AS PalletSerial,

            P.master_sno AS MasterSerial,

            M.SHIPMENT_ID AS ShipmentId,

            S.ASN AS AsnNumber,
            S.ASNOutDTM AS AsnOutDate,
            S.OriginatingPlantID AS OriginatingPlant

        FROM dbo.VW_Box_lbl_info_picture AS B

        LEFT JOIN dbo.VW_Pallet_lbl_info AS P
            ON B.pallet_sno = P.pallet_sno

        LEFT JOIN dbo.VW_MASTER_LBL_INFO AS M
            ON P.master_sno = M.MASTER_SNO

        LEFT JOIN dbo.VW_Shipments AS S
            ON M.SHIPMENT_ID = S.shipment_id AND S.RET_FLAG IS NULL

        WHERE B.Box_No = :Box ;
      `;

      type BoxRecord = {
        BoxSerial: string;
        BoxNumber: string | null;
        PalletSerial: string | null;
        MasterSerial: string | null;
        ShipmentId: number | null;
        AsnNumber: string | null;
        AsnOutDate: Date | string | null;
        OriginatingPlant: string | null;
      };

      const records = await withTimeout(
        conn.query<BoxRecord>(query, {
          replacements: {
            Box: boxNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // ==================================================
      // 4. Validar existencia y ambigüedad
      // ==================================================

      if (records.length === 0) {
        return res.status(404).json({
          message: "Caja no encontrada en FGS",
          box: boxNumber,
        });
      }

      if (records.length > 1) {
        return res.status(409).json({
          message: "Se encontraron múltiples registros para la caja",
          box: boxNumber,
        });
      }

      const boxInfo = records[0];

      const boxSerial = boxInfo.BoxSerial;

      if (!boxSerial) {
        return res.status(409).json({
          message: "No fue posible identificar el serial interno de la caja",
          box: boxNumber,
        });
      }

      // ==================================================
      // 5. Validar Pallet asignado
      // ==================================================

      if (!boxInfo.PalletSerial) {
        return res.status(409).json({
          message: "La caja no tiene un Pallet asignado",
          box: boxNumber,
        });
      }

      // ==================================================
      // 6. Validar pertenencia al Pallet seleccionado
      // ==================================================

      if (boxInfo.PalletSerial !== selectedPallet) {
        return res.status(409).json({
          message: "La caja pertenece a otro Pallet",

          box: boxNumber,
          boxSerial,

          selectedPallet,

          correctPallet: boxInfo.PalletSerial,
          correctMaster: boxInfo.MasterSerial,
          correctAsn: boxInfo.AsnNumber,
        });
      }

      // ==================================================
      // 7. Validar relación completa con ASN
      // ==================================================

      if (
        !boxInfo.MasterSerial ||
        boxInfo.ShipmentId == null ||
        !boxInfo.AsnNumber ||
        !boxInfo.OriginatingPlant
      ) {
        return res.status(409).json({
          message: "La caja no tiene una relación completa con un ASN",

          box: boxNumber,
          boxSerial,
          pallet: selectedPallet,
        });
      }

      // ==================================================
      // 8. Validar ASN abierto
      // ==================================================

      if (boxInfo.AsnOutDate != null) {
        return res.status(409).json({
          message: "No se puede realizar el Check porque el ASN está cerrado",

          box: boxNumber,
          boxSerial,

          pallet: selectedPallet,

          asn: boxInfo.AsnNumber,
          asnStatus: "Cerrado",
        });
      }

      // ==================================================
      // 9. Comprobar Check previo en TKE
      //
      // LblBox utiliza el serial interno box_sno.
      // ==================================================

      const existingCheck = await DBCHistory.findOne({
        where: {
          PlanCode: boxInfo.OriginatingPlant,
          AsnChecked: boxInfo.AsnNumber,
          LblBox: boxSerial,
        },
      });

      if (existingCheck) {
        return res.status(409).json({
          message: "Esta caja ya fue verificada anteriormente",

          box: boxNumber,
          boxSerial,

          pallet: existingCheck.PalletChecked,
          master: existingCheck.MasterChecked,
          asn: existingCheck.AsnChecked,

          checkedAt: existingCheck.createdAt,
          checkedBy: existingCheck.CheckedBy,
        });
      }

      // ==================================================
      // 10. Registrar Check en TKE
      // ==================================================

      const check = await DBCHistory.create({
        PlanCode: boxInfo.OriginatingPlant,

        LblBox: boxSerial,

        PalletChecked: boxInfo.PalletSerial,

        MasterChecked: boxInfo.MasterSerial,

        AsnChecked: boxInfo.AsnNumber,

        CheckedBy: userId,
      });

      // ==================================================
      // 11. Confirmación
      // ==================================================

      return res.status(201).json({
        message: "Caja verificada correctamente",

        status: "Checked",

        check: {
          id: check.id,

          plantId,

          planCode: check.PlanCode,

          box: boxNumber,
          boxSerial: check.LblBox,

          pallet: check.PalletChecked,
          master: check.MasterChecked,
          asn: check.AsnChecked,

          checkedBy: check.CheckedBy,
          checkedAt: check.createdAt,
        },
      });
    } catch (error) {
      console.error("Error en CheckBoxController.CheckBox:", error);

      if (error instanceof Error) {
        if (error.message === "PLANT_REQUIRED") {
          return res.status(400).json({
            message: "Debes seleccionar una planta",
          });
        }

        if (error.message === "INVALID_PLANT") {
          return res.status(400).json({
            message: "El identificador de planta no es válido",
          });
        }

        if (error.message === "PLANT_NOT_CONFIGURED") {
          return res.status(404).json({
            message: "La planta no existe o no tiene conexión FGS configurada",
          });
        }

        if (error.message === "INVALID_FGS_CONFIG") {
          return res.status(500).json({
            message: "La configuración FGS de la planta no es válida",
          });
        }
      }

      return res.status(500).json({
        message: "No fue posible registrar el Check de la caja",
      });
    }
  };
}
