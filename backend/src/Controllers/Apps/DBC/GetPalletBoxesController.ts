import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - CONSULTA DE CAJAS POR PALLET
//
// Solamente incluye cajas con Box_No válido.
// Conserva Pallets sin cajas escaneables.
// ======================================================

export class GetPalletBoxesController {
  static GetPalletBoxes = async (req: Request, res: Response) => {
    try {
      const { Pallet } = req.body ?? {};

      if (
        typeof Pallet !== "string" ||
        !Pallet.trim() ||
        Pallet.trim().length > 15
      ) {
        return res.status(400).json({
          message: "Se requiere un identificador de Pallet válido",
        });
      }

      const palletNumber = Pallet.trim();

      const { plantId, conn } = await resolveDbcConnection(req);

      const query = `
        SELECT
            P.pallet_sno AS PalletSerial,
            P.master_sno AS MasterSerial,
            P.number_of_boxes AS RegisteredBoxCount,
            P.CloseDTM AS PalletCloseDate,

            M.SHIPMENT_ID AS ShipmentId,

            S.ASN AS AsnNumber,
            S.StartPackDTM AS AsnStartDate,
            S.EndPackDTM AS AsnEndPackDate,
            S.ASNOutDTM AS AsnOutDate,

            B.box_sno AS BoxSerial,
            B.Box_No AS BoxNumber,
            B.box_qty AS BoxQuantity,
            B.sews_part_no AS PartNumber,
            B.mfg_plant AS ManufacturingPlant,
            B.pallet_lod_dtm AS PalletLoadDate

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
        RegisteredBoxCount: number | null;
        PalletCloseDate: string | null;

        ShipmentId: number | null;

        AsnNumber: string | null;
        AsnStartDate: string | null;
        AsnEndPackDate: string | null;
        AsnOutDate: string | null;

        BoxSerial: string | null;
        BoxNumber: string | null;
        BoxQuantity: number | null;
        PartNumber: string | null;
        ManufacturingPlant: string | null;
        PalletLoadDate: string | null;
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

      // Validar que el Pallet tenga una relación única.
      const relationKeys = new Set(
        records.map((record) =>
          JSON.stringify([
            record.MasterSerial,
            record.ShipmentId,
            record.AsnNumber,
            record.AsnOutDate,
          ]),
        ),
      );

      if (relationKeys.size > 1) {
        return res.status(409).json({
          message: "Se encontraron relaciones ambiguas para el Pallet",
          pallet: palletNumber,
        });
      }

      let asnStatus = "Sin ASN";

      if (firstRecord.ShipmentId != null && firstRecord.AsnNumber) {
        asnStatus = firstRecord.AsnOutDate == null ? "Abierto" : "Cerrado";
      }

      // Excluir cajas sin Box_No y evitar duplicados.
      const boxesMap = new Map<
        string,
        {
          serial: string;
          number: string;
          quantity: number | null;
          partNumber: string | null;
          manufacturingPlant: string | null;
          palletLoadDate: string | null;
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
            manufacturingPlant: record.ManufacturingPlant,
            palletLoadDate: record.PalletLoadDate,
          });
        }
      }

      const boxes = Array.from(boxesMap.values());

      const hasCompleteRelation = Boolean(
        firstRecord.PalletSerial &&
        firstRecord.MasterSerial &&
        firstRecord.ShipmentId != null &&
        firstRecord.AsnNumber,
      );

      return res.json({
        message: "Cajas escaneables del Pallet obtenidas correctamente",

        plantId,

        pallet: {
          serial: firstRecord.PalletSerial,
          closeDate: firstRecord.PalletCloseDate,
          registeredBoxCount: firstRecord.RegisteredBoxCount,
        },

        master: {
          serial: firstRecord.MasterSerial,
        },

        shipment: {
          id: firstRecord.ShipmentId,
        },

        asn: {
          number: firstRecord.AsnNumber,
          status: asnStatus,
          startDate: firstRecord.AsnStartDate,
          endPackDate: firstRecord.AsnEndPackDate,
          outDate: firstRecord.AsnOutDate,
        },

        totalBoxes: boxes.length,

        boxes,

        hasCompleteRelation,
      });
    } catch (error) {
      console.error("Error en GetPalletBoxesController.GetPalletBoxes:", error);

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
        message: "No fue posible consultar las cajas del Pallet",
      });
    }
  };
}
