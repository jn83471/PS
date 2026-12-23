import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - CONSULTA DE MASTERS POR ASN
//
// Obtiene Masters y Pallets de un ASN abierto.
// No registra Checks.
// ======================================================

export class GetMastersByAsnController {
  static GetMastersByAsn = async (req: Request, res: Response) => {
    try {
      const { Asn } = req.body ?? {};

      if (typeof Asn !== "string" || !Asn.trim() || Asn.trim().length > 12) {
        return res.status(400).json({
          message: "Se requiere un ASN válido",
        });
      }

      const asnNumber = Asn.trim();

      const { plantId, conn } = await resolveDbcConnection(req);

      const query = `
        SELECT
            S.shipment_id AS ShipmentId,
            S.ASN AS AsnNumber,
            S.StartPackDTM AS StartDate,
            S.EndPackDTM AS EndPackDate,
            S.ASNOutDTM AS OutDate,
            S.OriginatingPlantID AS OriginatingPlant,
            S.DestinationID AS Destination,

            M.MASTER_SNO AS MasterSerial,
            M.LBL_PRNT_DTM AS MasterPrintDate,

            P.pallet_sno AS PalletSerial,
            P.CloseDTM AS PalletCloseDate

        FROM dbo.VW_Shipments AS S

        LEFT JOIN dbo.VW_MASTER_LBL_INFO AS M
            ON S.shipment_id = M.SHIPMENT_ID

        LEFT JOIN dbo.VW_Pallet_lbl_info AS P
            ON M.MASTER_SNO = P.master_sno

        WHERE S.ASN = :Asn
          AND S.ASNOutDTM IS NULL 
          AND S.RET_FLAG IS NULL

        ORDER BY
            M.MASTER_SNO,
            P.pallet_sno;
      `;

      type MasterAsnRecord = {
        ShipmentId: number;
        AsnNumber: string;
        StartDate: string | null;
        EndPackDate: string | null;
        OutDate: string | null;
        OriginatingPlant: string | null;
        Destination: string | null;

        MasterSerial: string | null;
        MasterPrintDate: string | null;

        PalletSerial: string | null;
        PalletCloseDate: string | null;
      };

      const records = await withTimeout(
        conn.query<MasterAsnRecord>(query, {
          replacements: {
            Asn: asnNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      if (records.length === 0) {
        return res.status(404).json({
          message: "ASN abierto no encontrado en FGS",
          asn: asnNumber,
        });
      }

      // Validar que el ASN no tenga múltiples Shipments.
      const shipmentIds = new Set(records.map((record) => record.ShipmentId));

      if (shipmentIds.size > 1) {
        return res.status(409).json({
          message: "Se encontraron múltiples Shipments para el ASN",
          asn: asnNumber,
          shipmentIds: Array.from(shipmentIds),
        });
      }

      const firstRecord = records[0];

      // Agrupar Masters y validar relación única con Pallet.
      const mastersMap = new Map<
        string,
        {
          serial: string;
          printDate: string | null;
          pallet: {
            serial: string | null;
            closeDate: string | null;
          };
        }
      >();

      for (const record of records) {
        if (!record.MasterSerial) {
          continue;
        }

        if (!mastersMap.has(record.MasterSerial)) {
          mastersMap.set(record.MasterSerial, {
            serial: record.MasterSerial,
            printDate: record.MasterPrintDate,

            pallet: {
              serial: record.PalletSerial,
              closeDate: record.PalletCloseDate,
            },
          });
        } else {
          const existing = mastersMap.get(record.MasterSerial)!;

          if (existing.pallet.serial !== record.PalletSerial) {
            return res.status(409).json({
              message:
                "Una Etiqueta Master aparece asociada a múltiples Pallets",
              master: record.MasterSerial,
            });
          }
        }
      }

      const masters = Array.from(mastersMap.values());

      return res.json({
        message: "Masters del ASN obtenidos correctamente",

        plantId,

        asn: {
          number: firstRecord.AsnNumber,
          status: "Abierto",
          shipmentId: firstRecord.ShipmentId,
          startDate: firstRecord.StartDate,
          endPackDate: firstRecord.EndPackDate,
          outDate: firstRecord.OutDate,
          originatingPlant: firstRecord.OriginatingPlant,
          destination: firstRecord.Destination,
        },

        totalMasters: masters.length,

        masters,
      });
    } catch (error) {
      console.error(
        "Error en GetMastersByAsnController.GetMastersByAsn:",
        error,
      );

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
        message: "No fue posible consultar los Masters del ASN",
      });
    }
  };
}
