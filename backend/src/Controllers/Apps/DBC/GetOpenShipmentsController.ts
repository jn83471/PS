import type { Request, Response } from "express";
import { QueryTypes } from "sequelize";

import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - CONSULTA DE ASN ABIERTOS
//
// Regla:
// ASNOutDTM IS NULL -> Abierto.
//
// Incluye búsqueda y paginación.
// ======================================================

export class GetOpenShipmentsController {
  static GetOpenShipments = async (req: Request, res: Response) => {
    try {
      const { Search = "", Page = 1, PageSize = 20 } = req.body ?? {};

      if (typeof Search !== "string" || Search.length > 50) {
        return res.status(400).json({
          message: "El parámetro Search no es válido",
        });
      }

      const search = Search.trim();

      const page = Number(Page);
      const pageSize = Number(PageSize);

      if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100
      ) {
        return res.status(400).json({
          message: "Los parámetros de paginación no son válidos",
        });
      }

      const offset = (page - 1) * pageSize;

      const { plantId, conn } = await resolveDbcConnection(req);

      const query = `
        SELECT
            shipment_id AS ShipmentId,
            ASN AS AsnNumber,
            StartPackDTM AS StartDate,
            EndPackDTM AS EndPackDate,
            ASNOutDTM AS OutDate,
            OriginatingPlantID AS OriginatingPlant,
            DestinationID AS Destination,
            ASN_VERSION AS AsnVersion

        FROM dbo.VW_Shipments

        WHERE ASNOutDTM IS NULL
          AND ASN IS NOT NULL
          AND (
                :Search = ''
                OR ASN LIKE :SearchPattern
              )
          AND RET_FLAG IS NULL

        ORDER BY
            StartPackDTM DESC,
            shipment_id DESC

        OFFSET :Offset ROWS
        FETCH NEXT :PageSize ROWS ONLY;
      `;

      type ShipmentRecord = {
        ShipmentId: number;
        AsnNumber: string;
        StartDate: string | null;
        EndPackDate: string | null;
        OutDate: string | null;
        OriginatingPlant: string | null;
        Destination: string | null;
        AsnVersion: number | null;
      };

      const records = await withTimeout(
        conn.query<ShipmentRecord>(query, {
          replacements: {
            Search: search,
            SearchPattern: `%${search}%`,
            Offset: offset,
            PageSize: pageSize,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // Total de registros para paginación.
      const countQuery = `
        SELECT COUNT(*) AS Total
        FROM dbo.VW_Shipments
        WHERE ASNOutDTM IS NULL
          AND ASN IS NOT NULL
          AND (
                :Search = ''
                OR ASN LIKE :SearchPattern
              )
          AND RET_FLAG IS NULL;
      `;

      const countResult = await withTimeout(
        conn.query<{ Total: number }>(countQuery, {
          replacements: {
            Search: search,
            SearchPattern: `%${search}%`,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      const totalRecords = Number(countResult[0]?.Total ?? 0);

      const shipments = records.map((record) => ({
        shipmentId: record.ShipmentId,
        asn: record.AsnNumber,
        status: "Abierto",
        startDate: record.StartDate,
        endPackDate: record.EndPackDate,
        outDate: record.OutDate,
        originatingPlant: record.OriginatingPlant,
        destination: record.Destination,
        asnVersion: record.AsnVersion,
      }));

      return res.json({
        message: "ASN abiertos obtenidos correctamente",

        plantId,

        filters: {
          search,
          page,
          pageSize,
        },

        pagination: {
          totalRecords,
          totalPages: Math.ceil(totalRecords / pageSize),
          currentPage: page,
          pageSize,
        },

        shipments,
      });
    } catch (error) {
      console.error(
        "Error en GetOpenShipmentsController.GetOpenShipments:",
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
        message: "No fue posible consultar los ASN abiertos",
      });
    }
  };
}
