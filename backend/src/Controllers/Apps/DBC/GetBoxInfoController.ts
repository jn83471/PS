import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - CONSULTA DE INFORMACIÓN DE CAJAS
//
// Relación:
// Caja -> Pallet -> Master -> Shipment -> ASN
//
// La búsqueda utiliza Box_No.
// No registra Checks.
// ======================================================

export class GetBoxInfoController {
  static GetBoxInfo = async (req: Request, res: Response) => {
    try {
      const { Box } = req.body;

      if (typeof Box !== "string" || !Box.trim() || Box.trim().length > 15) {
        return res.status(400).json({
          message: "Se requiere una etiqueta de caja válida",
        });
      }

      const boxNumber = Box.trim();

      const { plantId, conn } = await resolveDbcConnection(req);

      const query = `
        SELECT
            B.box_sno AS BoxSerial,
            B.Box_No AS BoxNumber,
            B.box_qty AS BoxQuantity,
            B.sews_part_no AS PartNumber,
            B.mfg_plant AS ManufacturingPlant,

            B.pallet_sno AS PalletSerial,

            P.master_sno AS MasterSerial,
            P.CloseDTM AS PalletCloseDate,

            M.SHIPMENT_ID AS ShipmentId,
            M.TRUCK_LOD_DTM AS TruckLoadDate,

            S.ASN AS AsnNumber,
            S.StartPackDTM AS AsnStartDate,
            S.EndPackDTM AS AsnEndPackDate,
            S.ASNOutDTM AS AsnOutDate,
            S.OriginatingPlantID AS OriginatingPlant,
            S.DestinationID AS Destination

        FROM dbo.VW_Box_lbl_info_picture AS B

        LEFT JOIN dbo.VW_Pallet_lbl_info AS P
            ON B.pallet_sno = P.pallet_sno

        LEFT JOIN dbo.VW_MASTER_LBL_INFO AS M
            ON P.master_sno = M.MASTER_SNO

        LEFT JOIN dbo.VW_Shipments AS S
            ON M.SHIPMENT_ID = S.shipment_id AND S.RET_FLAG IS NULL

        WHERE B.Box_No = :Box;
      `;

      type BoxRecord = {
        BoxSerial: string;
        BoxNumber: string | null;
        BoxQuantity: number | null;
        PartNumber: string | null;
        ManufacturingPlant: string | null;
        PalletSerial: string | null;
        MasterSerial: string | null;
        PalletCloseDate: string | null;
        ShipmentId: number | null;
        TruckLoadDate: string | null;
        AsnNumber: string | null;
        AsnStartDate: string | null;
        AsnEndPackDate: string | null;
        AsnOutDate: string | null;
        OriginatingPlant: string | null;
        Destination: string | null;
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
          totalRecords: records.length,
        });
      }

      const boxInfo = records[0];

      let asnStatus = "Sin ASN";

      if (boxInfo.ShipmentId != null && boxInfo.AsnNumber) {
        asnStatus = boxInfo.AsnOutDate == null ? "Abierto" : "Cerrado";
      }

      const hasCompleteRelation = Boolean(
        boxInfo.PalletSerial &&
        boxInfo.MasterSerial &&
        boxInfo.ShipmentId != null &&
        boxInfo.AsnNumber,
      );

      return res.json({
        message: "Información de caja obtenida correctamente",

        plantId,

        box: {
          serial: boxInfo.BoxSerial,
          number: boxInfo.BoxNumber,
          quantity: boxInfo.BoxQuantity,
          partNumber: boxInfo.PartNumber,
          manufacturingPlant: boxInfo.ManufacturingPlant,
        },

        pallet: {
          serial: boxInfo.PalletSerial,
          closeDate: boxInfo.PalletCloseDate,
        },

        master: {
          serial: boxInfo.MasterSerial,
        },

        shipment: {
          id: boxInfo.ShipmentId,
          truckLoadDate: boxInfo.TruckLoadDate,
        },

        asn: {
          number: boxInfo.AsnNumber,
          status: asnStatus,
          startDate: boxInfo.AsnStartDate,
          endPackDate: boxInfo.AsnEndPackDate,
          outDate: boxInfo.AsnOutDate,
          originatingPlant: boxInfo.OriginatingPlant,
          destination: boxInfo.Destination,
        },

        hasCompleteRelation,
      });
    } catch (error) {
      console.error("Error en GetBoxInfoController.GetBoxInfo:", error);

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
        message: "No fue posible consultar la información de la caja",
      });
    }
  };
}
