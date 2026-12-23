import type { Request, Response } from "express";
import { Op, QueryTypes } from "sequelize";

import { DBCHistory } from "../../../Models/DBC/DBCHistory";
import { withTimeout } from "../../../Utils/Gnr";
import { resolveDbcConnection } from "./Helpers/resolveDbcConnection";

// ======================================================
// DBC - RESUMEN DE PALLETS CON PROGRESO
//
// Fuentes:
// FGS: ASN, Masters, Pallets y cajas.
// TKE: DBCHistory.
//
// Reglas:
// - ASNOutDTM NULL = Abierto.
// - Solo cuentan cajas con Box_No válido.
// - LblBox contiene box_sno.
// - Checked se determina por existencia en DBCHistory.
// ======================================================

export class GetPalletSummaryController {
  static GetPalletSummary = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Validar filtros y paginación
      // ==================================================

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

      if (!Number.isSafeInteger(offset)) {
        return res.status(400).json({
          message: "La página solicitada está fuera del rango permitido",
        });
      }

      // ==================================================
      // 2. Obtener conexión FGS
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consultar Pallets de ASN abiertos
      // ==================================================

      const query = `
        SELECT
            S.shipment_id AS ShipmentId,
            S.ASN AS AsnNumber,
            S.StartPackDTM AS StartDate,
            S.OriginatingPlantID AS OriginatingPlant,

            M.MASTER_SNO AS MasterSerial,

            P.pallet_sno AS PalletSerial,

            COUNT(DISTINCT B.box_sno) AS TotalBoxes

        FROM dbo.VW_Shipments AS S

        INNER JOIN dbo.VW_MASTER_LBL_INFO AS M
            ON S.shipment_id = M.SHIPMENT_ID

        INNER JOIN dbo.VW_Pallet_lbl_info AS P
            ON M.MASTER_SNO = P.master_sno

        LEFT JOIN dbo.VW_Box_lbl_info_picture AS B
            ON P.pallet_sno = B.pallet_sno
            AND B.Box_No IS NOT NULL
            AND LTRIM(RTRIM(B.Box_No)) <> ''

        WHERE S.ASNOutDTM IS NULL
          AND S.ASN IS NOT NULL

          AND (
            :Search = ''
            OR S.ASN LIKE :SearchPattern
            OR M.MASTER_SNO LIKE :SearchPattern
            OR P.pallet_sno LIKE :SearchPattern
          )
          AND S.RET_FLAG IS NULL

        GROUP BY
            S.shipment_id,
            S.ASN,
            S.StartPackDTM,
            S.OriginatingPlantID,
            M.MASTER_SNO,
            P.pallet_sno

        ORDER BY
            S.StartPackDTM DESC,
            S.shipment_id DESC,
            M.MASTER_SNO,
            P.pallet_sno

        OFFSET :Offset ROWS
        FETCH NEXT :PageSize ROWS ONLY;
      `;

      type PalletSummaryRecord = {
        ShipmentId: number;
        AsnNumber: string;
        StartDate: string | null;
        OriginatingPlant: string | null;
        MasterSerial: string;
        PalletSerial: string;
        TotalBoxes: number;
      };

      const records = await withTimeout(
        conn.query<PalletSummaryRecord>(query, {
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

      // ==================================================
      // 4. Consultar total de Pallets para paginación
      // ==================================================

      const countQuery = `
        SELECT COUNT(*) AS Total
        FROM (
          SELECT
              S.shipment_id,
              M.MASTER_SNO,
              P.pallet_sno

          FROM dbo.VW_Shipments AS S

          INNER JOIN dbo.VW_MASTER_LBL_INFO AS M
              ON S.shipment_id = M.SHIPMENT_ID

          INNER JOIN dbo.VW_Pallet_lbl_info AS P
              ON M.MASTER_SNO = P.master_sno

          WHERE S.ASNOutDTM IS NULL
            AND S.ASN IS NOT NULL

            AND (
              :Search = ''
              OR S.ASN LIKE :SearchPattern
              OR M.MASTER_SNO LIKE :SearchPattern
              OR P.pallet_sno LIKE :SearchPattern
            )
              AND S.RET_FLAG IS NULL

          GROUP BY
              S.shipment_id,
              M.MASTER_SNO,
              P.pallet_sno
        ) AS PalletResults;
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

      // ==================================================
      // 5. Respuesta vacía
      // ==================================================

      if (records.length === 0) {
        return res.json({
          message: "Resumen de Pallets obtenido correctamente",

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

          pallets: [],
        });
      }

      // ==================================================
      // 6. Obtener Pallets de la página actual
      // ==================================================

      const palletIds = [
        ...new Set(records.map((record) => record.PalletSerial)),
      ];

      // ==================================================
      // 7. Consultar cajas escaneables en FGS
      // ==================================================

      const boxesQuery = `
        SELECT DISTINCT
            B.pallet_sno AS PalletSerial,
            B.box_sno AS BoxSerial

        FROM dbo.VW_Box_lbl_info_picture AS B

        WHERE B.pallet_sno IN (:PalletIds)
          AND B.Box_No IS NOT NULL
          AND LTRIM(RTRIM(B.Box_No)) <> ''
          AND B.box_sno IS NOT NULL;
      `;

      type BoxRecord = {
        PalletSerial: string;
        BoxSerial: string;
      };

      const boxRecords = await withTimeout(
        conn.query<BoxRecord>(boxesQuery, {
          replacements: {
            PalletIds: palletIds,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // ==================================================
      // 8. Agrupar cajas por Pallet
      // ==================================================

      const boxesByPallet = new Map<string, Set<string>>();

      for (const record of boxRecords) {
        if (!boxesByPallet.has(record.PalletSerial)) {
          boxesByPallet.set(record.PalletSerial, new Set<string>());
        }

        boxesByPallet.get(record.PalletSerial)!.add(record.BoxSerial);
      }

      // ==================================================
      // 9. Consultar Checks en TKE
      // ==================================================

      const historyFilters = records
        .filter((record) => Boolean(record.OriginatingPlant))
        .map((record) => ({
          PlanCode: record.OriginatingPlant!,
          AsnChecked: record.AsnNumber,
          PalletChecked: record.PalletSerial,
          MasterChecked: record.MasterSerial,
        }));

      type CheckRecord = {
        PlanCode: string | null;
        AsnChecked: string | null;
        PalletChecked: string | null;
        MasterChecked: string | null;
        LblBox: string | null;
      };

      let historyRecords: CheckRecord[] = [];

      if (historyFilters.length > 0) {
        const checks = await DBCHistory.findAll({
          where: {
            [Op.or]: historyFilters,
          },

          attributes: [
            "PlanCode",
            "AsnChecked",
            "PalletChecked",
            "MasterChecked",
            "LblBox",
          ],

          raw: true,
        });

        historyRecords = checks as CheckRecord[];
      }

      // ==================================================
      // 10. Indexar Checks
      //
      // Set evita contar registros duplicados.
      // ==================================================

      const makeKey = (
        planCode: string,
        asn: string,
        master: string,
        pallet: string,
      ) => JSON.stringify([planCode, asn, master, pallet]);

      const checksByPallet = new Map<string, Set<string>>();

      for (const check of historyRecords) {
        if (
          !check.PlanCode ||
          !check.AsnChecked ||
          !check.PalletChecked ||
          !check.MasterChecked ||
          !check.LblBox
        ) {
          continue;
        }

        const key = makeKey(
          check.PlanCode,
          check.AsnChecked,
          check.MasterChecked,
          check.PalletChecked,
        );

        if (!checksByPallet.has(key)) {
          checksByPallet.set(key, new Set<string>());
        }

        checksByPallet.get(key)!.add(check.LblBox);
      }

      // ==================================================
      // 11. Calcular progreso por Pallet
      // ==================================================

      const pallets = records.map((record) => {
        const validBoxes =
          boxesByPallet.get(record.PalletSerial) ?? new Set<string>();

        const key = record.OriginatingPlant
          ? makeKey(
              record.OriginatingPlant,
              record.AsnNumber,
              record.MasterSerial,
              record.PalletSerial,
            )
          : "";

        const checkedBoxes = checksByPallet.get(key) ?? new Set<string>();

        let totalChecked = 0;

        for (const boxSerial of validBoxes) {
          if (checkedBoxes.has(boxSerial)) {
            totalChecked++;
          }
        }

        const totalBoxes = validBoxes.size;

        const totalUnchecked = totalBoxes - totalChecked;

        const progress =
          totalBoxes > 0
            ? Number(((totalChecked / totalBoxes) * 100).toFixed(2))
            : 0;

        return {
          shipmentId: record.ShipmentId,
          asn: record.AsnNumber,
          asnStatus: "Abierto",
          startDate: record.StartDate,
          originatingPlant: record.OriginatingPlant,
          master: record.MasterSerial,
          pallet: record.PalletSerial,
          totalBoxes,
          totalChecked,
          totalUnchecked,
          progress,
        };
      });

      // ==================================================
      // 12. Devolver resultados
      // ==================================================

      return res.json({
        message: "Resumen de Pallets obtenido correctamente",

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

        pallets,
      });
    } catch (error) {
      console.error(
        "Error en GetPalletSummaryController.GetPalletSummary:",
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
        message: "No fue posible consultar el resumen de Pallets",
      });
    }
  };
}
