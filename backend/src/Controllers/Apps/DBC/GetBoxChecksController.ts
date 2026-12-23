import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { DBCHistory } from "../../../Models/DBC/DBCHistory";
import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - CONSULTA DE CHECKS POR PALLET
//
// FGS proporciona las cajas escaneables.
// TKE proporciona los Checks registrados.
//
// Checked: existe registro en DBCHistory.
// Unchecked: no existe registro.
//
// No modifica información.
// ======================================================

export class GetBoxChecksController {
  static GetBoxChecks = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Validar Pallet
      // ==================================================

      const { Pallet } = req.body ?? {};

      if (
        typeof Pallet !== "string" ||
        !Pallet.trim() ||
        Pallet.trim().length > 15
      ) {
        return res.status(400).json({
          message: "Se requiere un Pallet válido",
        });
      }

      const palletNumber = Pallet.trim();

      // ==================================================
      // 2. Obtener conexión FGS
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consultar Pallet y cajas escaneables
      // ==================================================

      const query = `
        SELECT
            P.pallet_sno AS PalletSerial,
            P.master_sno AS MasterSerial,

            M.SHIPMENT_ID AS ShipmentId,

            S.ASN AS AsnNumber,
            S.ASNOutDTM AS AsnOutDate,
            S.OriginatingPlantID AS OriginatingPlant,

            B.box_sno AS BoxSerial,
            B.Box_No AS BoxNumber,
            B.box_qty AS BoxQuantity,
            B.sews_part_no AS PartNumber

        FROM dbo.VW_Pallet_lbl_info AS P

        LEFT JOIN dbo.VW_MASTER_LBL_INFO AS M
            ON P.master_sno = M.MASTER_SNO

        LEFT JOIN dbo.VW_Shipments AS S
            ON M.SHIPMENT_ID = S.shipment_id AND S.RET_FLAG IS NULL

        LEFT JOIN dbo.VW_Box_lbl_info_picture AS B
            ON P.pallet_sno = B.pallet_sno
            AND B.Box_No IS NOT NULL
            AND LTRIM(RTRIM(B.Box_No)) <> ''

        WHERE P.pallet_sno = :Pallet

        ORDER BY B.box_sno;
      `;

      type PalletBoxRecord = {
        PalletSerial: string;
        MasterSerial: string | null;
        ShipmentId: number | null;
        AsnNumber: string | null;
        AsnOutDate: Date | string | null;
        OriginatingPlant: string | null;

        BoxSerial: string | null;
        BoxNumber: string | null;
        BoxQuantity: number | null;
        PartNumber: string | null;
      };

      const records = await withTimeout(
        conn.query<PalletBoxRecord>(query, {
          replacements: {
            Pallet: palletNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      if (records.length === 0) {
        return res.status(404).json({
          message: "Pallet no encontrado en FGS",
          pallet: palletNumber,
        });
      }

      const firstRecord = records[0];

      // ==================================================
      // 4. Validar relaciones ambiguas
      // ==================================================

      const relationKeys = new Set(
        records.map((record) =>
          JSON.stringify([
            record.MasterSerial,
            record.ShipmentId,
            record.AsnNumber,
            record.OriginatingPlant,
          ]),
        ),
      );

      if (relationKeys.size > 1) {
        return res.status(409).json({
          message: "Se encontraron relaciones ambiguas para el Pallet",
          pallet: palletNumber,
        });
      }

      // ==================================================
      // 5. Validar relación completa
      // ==================================================

      if (
        !firstRecord.MasterSerial ||
        firstRecord.ShipmentId == null ||
        !firstRecord.AsnNumber ||
        !firstRecord.OriginatingPlant
      ) {
        return res.status(409).json({
          message: "El Pallet no tiene una relación completa con un ASN",
          pallet: palletNumber,
        });
      }

      // ==================================================
      // 6. Construir listado de cajas escaneables
      // ==================================================

      const boxesMap = new Map<
        string,
        {
          serial: string;
          number: string;
          quantity: number | null;
          partNumber: string | null;
        }
      >();

      for (const record of records) {
        if (
          !record.BoxSerial ||
          !record.BoxNumber ||
          !record.BoxNumber.trim()
        ) {
          continue;
        }

        if (!boxesMap.has(record.BoxSerial)) {
          boxesMap.set(record.BoxSerial, {
            serial: record.BoxSerial,
            number: record.BoxNumber,
            quantity: record.BoxQuantity,
            partNumber: record.PartNumber,
          });
        }
      }

      const boxes = Array.from(boxesMap.values());

      // ==================================================
      // 7. Consultar historial en TKE
      // ==================================================

      const checks = await DBCHistory.findAll({
        where: {
          PlanCode: firstRecord.OriginatingPlant,
          AsnChecked: firstRecord.AsnNumber,
          PalletChecked: palletNumber,
        },

        attributes: [
          "id",
          "LblBox",
          "PalletChecked",
          "MasterChecked",
          "AsnChecked",
          "CheckedBy",
          "createdAt",
        ],

        raw: true,
      });

      // ==================================================
      // 8. Indexar Checks por serial interno
      // ==================================================

      type CheckRecord = {
        id: number;
        LblBox: string | null;
        PalletChecked: string | null;
        MasterChecked: string | null;
        AsnChecked: string | null;
        CheckedBy: number | null;
        createdAt: Date;
      };

      const checksMap = new Map<string, CheckRecord>();

      for (const check of checks) {
        if (!check.LblBox) {
          continue;
        }

        const existing = checksMap.get(check.LblBox);

        if (
          !existing ||
          new Date(check.createdAt).getTime() >
            new Date(existing.createdAt).getTime()
        ) {
          checksMap.set(check.LblBox, check);
        }
      }

      // ==================================================
      // 9. Relacionar cajas con Checks
      // ==================================================

      let totalChecked = 0;

      const boxDetails = boxes.map((box) => {
        const check = checksMap.get(box.serial);

        const isChecked = Boolean(check);

        if (isChecked) {
          totalChecked++;
        }

        return {
          serial: box.serial,
          number: box.number,
          quantity: box.quantity,
          partNumber: box.partNumber,

          status: isChecked ? "Checked" : "Unchecked",

          checkedAt: check?.createdAt ?? null,
          checkedBy: check?.CheckedBy ?? null,
          checkId: check?.id ?? null,
        };
      });

      // ==================================================
      // 10. Calcular progreso
      // ==================================================

      const totalBoxes = boxes.length;

      const totalUnchecked = totalBoxes - totalChecked;

      const progress =
        totalBoxes > 0
          ? Number(((totalChecked / totalBoxes) * 100).toFixed(2))
          : 0;

      const asnStatus = firstRecord.AsnOutDate == null ? "Abierto" : "Cerrado";

      // ==================================================
      // 11. Devolver resultados
      // ==================================================

      return res.json({
        message: "Checks del Pallet obtenidos correctamente",

        plantId,

        pallet: {
          serial: firstRecord.PalletSerial,
        },

        master: {
          serial: firstRecord.MasterSerial,
        },

        asn: {
          number: firstRecord.AsnNumber,
          status: asnStatus,
        },

        summary: {
          totalBoxes,
          totalChecked,
          totalUnchecked,
          progress,
        },

        boxes: boxDetails,
      });
    } catch (error) {
      console.error("Error en GetBoxChecksController.GetBoxChecks:", error);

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
        message: "No fue posible consultar los Checks del Pallet",
      });
    }
  };
}
