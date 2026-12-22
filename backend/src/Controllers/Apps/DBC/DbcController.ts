import type { Request, Response } from "express";

import { DBConfig, TenantConnection } from "../../../config/TenantConnection";
import { Plants } from "../../../Models/Plants";
import { Codes } from "../../../Models/Index";
import { decrypt } from "../../../Utils/crypto";
import { withTimeout } from "../../../Utils/Gnr";
import { Op, QueryTypes, Sequelize } from "sequelize";

import { DBCHistory } from "../../../Models/DBC/DBCHistory";

// ======================================================
// DBC - RESOLUCIÓN DE PLANTA Y CONEXIÓN FGS
//
// Objetivo:
// Centralizar la selección de planta para los métodos
// de consulta de Double Check.
//
// Reglas:
// 1. Usuario con PlantId:
//    Utiliza obligatoriamente su planta asignada.
//
// 2. Usuario sin PlantId:
//    Debe proporcionar un PlantId válido.
//
// 3. No permite sustituir la planta asignada
//    mediante parámetros enviados desde el frontend.
//
// IMPORTANTE:
// Este método no modifica datos de FGS.
// ======================================================

async function resolveDbcConnection(req: Request) {
  const userPlantId = req.User?.PlantId;
  const requestedPlantId = req.body?.PlantId;

  let plantId: number;

  // Usuario con planta asignada.
  if (userPlantId != null) {
    plantId = Number(userPlantId);
  } else {
    // Usuario sin planta asignada.
    if (requestedPlantId == null || requestedPlantId === "") {
      throw new Error("PLANT_REQUIRED");
    }

    plantId = Number(requestedPlantId);
  }

  // Validar identificador.
  if (!Number.isSafeInteger(plantId) || plantId <= 0) {
    throw new Error("INVALID_PLANT");
  }

  // Buscar configuración de planta.
  const plant = await Plants.findByPk(plantId, {
    include: [
      {
        model: Codes,
        as: "Code",
      },
    ],
  });

  if (!plant?.Code?.fgsServer) {
    throw new Error("PLANT_NOT_CONFIGURED");
  }

  // Obtener conexión FGS.
  const cry = decrypt(plant.Code.fgsServer);

  const [host, database] = cry.split("|");

  if (!host || !database) {
    throw new Error("INVALID_FGS_CONFIG");
  }

  const tenant: DBConfig = {
    name: host,
    host,
    database,
    username: "fgssaccess",
    password: "fgsssql",
  };

  const conn = await TenantConnection(tenant);

  return {
    plantId,
    conn,
  };
}

export class DbcController {
  static Index = async (req: Request, res: Response) => {
    return res.json({ message: "DBC Index" });
  };

  // ======================================================
  // DBC - CONSULTA DE INFORMACIÓN DE CAJAS
  // Método: GetBoxInfo
  //
  // Objetivo:
  // Obtener la información completa de una caja desde FGS.
  //
  // Relación:
  // Caja -> Pallet -> Master -> Shipment -> ASN
  //
  // Vistas utilizadas:
  // - dbo.VW_Box_lbl_info_picture
  // - dbo.VW_Pallet_lbl_info
  // - dbo.VW_MASTER_LBL_INFO
  // - dbo.VW_Shipments
  //
  // Regla de negocio DBC:
  // ASNOutDTM = NULL  -> ASN abierto
  // ASNOutDTM != NULL -> ASN cerrado
  //
  // IMPORTANTE:
  // - Consulta de solo lectura.
  // - No registra Checks.
  // - No modifica información de FGS.
  // - Utiliza la planta del usuario autenticado.
  // ======================================================

  static GetBoxInfo = async (req: Request, res: Response) => {
    try {
      // 1. Obtener el identificador de la caja.
      const { Box } = req.body;

      // Validar identificador de caja.
      if (typeof Box !== "string" || !Box.trim() || Box.trim().length > 15) {
        return res.status(400).json({
          message: "Se requiere una etiqueta de caja válida",
        });
      }

      const boxNumber = Box.trim();

      // ======================================================
      // Obtener la conexión FGS correspondiente.
      //
      // Usuario con planta:
      // Utiliza automáticamente su planta asignada.
      //
      // Usuario sin planta:
      // Utiliza PlantId enviado desde el frontend.
      // ======================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // 6. Consultar la relación completa de la caja.
      //
      // LEFT JOIN permite conservar la información
      // de la caja aunque alguna relación posterior
      // todavía no esté registrada en FGS.
      //
      // No se utiliza ASNOutDTM como filtro porque
      // también necesitamos identificar ASN cerrados.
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
                ON M.SHIPMENT_ID = S.shipment_id

            WHERE B.Box_No = :Box;
        `;

      // 7. Ejecutar consulta parametrizada.
      const records = await withTimeout(
        conn.query(query, {
          replacements: {
            Box: boxNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // 8. Comprobar si la caja existe.
      if (records.length === 0) {
        return res.status(404).json({
          message: "Caja no encontrada en FGS",
          box: boxNumber,
        });
      }

      // 9. Validar que no existan relaciones ambiguas.
      //
      // Una caja debería tener una relación vigente
      // inequívoca para poder utilizarla en DBC.
      //
      // No seleccionamos arbitrariamente el primer
      // registro si aparecen múltiples coincidencias.
      if (records.length > 1) {
        return res.status(409).json({
          message: "Se encontraron múltiples registros para la caja",
          box: boxNumber,
          totalRecords: records.length,
        });
      }

      // 10. Obtener el registro encontrado.
      const boxInfo = records[0] as {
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

      // 11. Determinar el estado del ASN.
      //
      // IMPORTANTE:
      // Si no existe ASN o Shipment, el estado
      // será "Sin ASN", no "Abierto".
      let asnStatus = "Sin ASN";

      if (boxInfo.ShipmentId != null && boxInfo.AsnNumber) {
        asnStatus = boxInfo.AsnOutDate == null ? "Abierto" : "Cerrado";
      }

      // 12. Comprobar si tenemos la relación completa.
      const hasCompleteRelation = Boolean(
        boxInfo.PalletSerial &&
        boxInfo.MasterSerial &&
        boxInfo.ShipmentId != null &&
        boxInfo.AsnNumber,
      );

      // 13. Devolver información.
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
      console.error("Error en DbcController.GetBoxInfo:", error);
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

  // ======================================================
  // DBC - CONSULTA DE CAJAS POR PALLET
  // Método: GetPalletBoxes
  //
  // Objetivo:
  // Obtener únicamente las cajas escaneables de un Pallet.
  //
  // Regla:
  // Solo se consideran cajas con Box_No válido.
  //
  // Vistas:
  // - VW_Box_lbl_info_picture
  // - VW_Pallet_lbl_info
  // - VW_MASTER_LBL_INFO
  // - VW_Shipments
  //
  // Consulta de solo lectura.
  // ======================================================

  static GetPalletBoxes: any = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Validar parámetros
      // ==================================================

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

      // ==================================================
      // 2. Obtener conexión FGS
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consultar Pallet y cajas
      //
      // IMPORTANTE:
      // Se utiliza LEFT JOIN para conservar el Pallet
      // aunque no tenga cajas escaneables.
      //
      // El filtro de Box_No se coloca en el JOIN,
      // no en WHERE.
      // ==================================================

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
          ON M.SHIPMENT_ID = S.shipment_id

      LEFT JOIN dbo.VW_Box_lbl_info_picture AS B
          ON P.pallet_sno = B.pallet_sno
          AND B.Box_No IS NOT NULL
          AND LTRIM(RTRIM(B.Box_No)) <> ''

      WHERE P.pallet_sno = :Pallet

      ORDER BY B.box_sno;
    `;

      const records = await withTimeout(
        conn.query(query, {
          replacements: {
            Pallet: palletNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // ==================================================
      // 4. Comprobar existencia del Pallet
      // ==================================================

      if (records.length === 0) {
        return res.status(404).json({
          message: "Pallet no encontrado en FGS",
          pallet: palletNumber,
        });
      }

      // ==================================================
      // 5. Tipos de registros
      // ==================================================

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

      const palletRecords = records as PalletBoxRecord[];

      const firstRecord = palletRecords[0];

      // ==================================================
      // 6. Validar relaciones ambiguas
      // ==================================================

      const relationKeys = new Set(
        palletRecords.map((record) =>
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

      // ==================================================
      // 7. Determinar estado del ASN
      // ==================================================

      let asnStatus = "Sin ASN";

      if (firstRecord.ShipmentId != null && firstRecord.AsnNumber) {
        asnStatus = firstRecord.AsnOutDate == null ? "Abierto" : "Cerrado";
      }

      // ==================================================
      // 8. Construir listado de cajas escaneables
      //
      // Se omiten:
      // - Box_No NULL.
      // - Box_No vacío.
      // - Box_No con espacios.
      //
      // Se evitan duplicados mediante box_sno.
      // ==================================================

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

      for (const record of palletRecords) {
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

      // ==================================================
      // 9. Comprobar relación completa
      // ==================================================

      const hasCompleteRelation = Boolean(
        firstRecord.PalletSerial &&
        firstRecord.MasterSerial &&
        firstRecord.ShipmentId != null &&
        firstRecord.AsnNumber,
      );

      // ==================================================
      // 10. Devolver resultados
      // ==================================================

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
      console.error("Error en DbcController.GetPalletBoxes:", error);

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

  // ======================================================
  // DBC - CONSULTA DE ASN ABIERTOS
  // Método: GetOpenShipments
  //
  // Objetivo:
  // Consultar los ASN abiertos disponibles en FGS.
  //
  // Vista:
  // dbo.VW_Shipments
  //
  // Regla de negocio acordada:
  // ASNOutDTM = NULL -> ASN abierto.
  //
  // Funcionalidades:
  // - Selección de planta según el usuario.
  // - Búsqueda por ASN.
  // - Paginación.
  // - Ordenamiento por fecha de inicio.
  //
  // IMPORTANTE:
  // - Consulta de solo lectura.
  // - No modifica información de FGS.
  // - No registra Checks.
  // - Utiliza resolveDbcConnection.
  // ======================================================

  static GetOpenShipments = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Obtener parámetros de consulta
      // ==================================================

      const { Search = "", Page = 1, PageSize = 20 } = req.body ?? {};

      // Validar búsqueda.
      if (typeof Search !== "string" || Search.length > 50) {
        return res.status(400).json({
          message: "El parámetro Search no es válido",
        });
      }

      const search = Search.trim();

      // Validar paginación.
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

      // ==================================================
      // 2. Obtener conexión FGS según la planta
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consulta de ASN abiertos
      //
      // ASNOutDTM IS NULL:
      // Regla acordada para considerar un ASN abierto.
      //
      // ASN IS NOT NULL:
      // Evita registros sin número ASN.
      //
      // ORDER BY:
      // Muestra primero los embarques más recientes.
      // ==================================================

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

            ORDER BY
                StartPackDTM DESC,
                shipment_id DESC

            OFFSET :Offset ROWS
            FETCH NEXT :PageSize ROWS ONLY;
        `;

      // ==================================================
      // 4. Ejecutar consulta
      // ==================================================

      const records = await withTimeout(
        conn.query(query, {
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
      // 5. Consultar cantidad total
      //
      // Necesario para calcular la paginación.
      // ==================================================

      const countQuery = `
            SELECT COUNT(*) AS Total
            FROM dbo.VW_Shipments
            WHERE ASNOutDTM IS NULL
              AND ASN IS NOT NULL
              AND (
                    :Search = ''
                    OR ASN LIKE :SearchPattern
                  );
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
      // 6. Preparar resultados
      // ==================================================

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

      const shipments = (records as ShipmentRecord[]).map((record) => ({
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

      // ==================================================
      // 7. Devolver resultados
      // ==================================================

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
      console.error("Error en DbcController.GetOpenShipments:", error);

      // Errores de selección de planta.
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

  // ======================================================
  // DBC - CONSULTA DE MASTERS POR ASN
  // Método: GetMastersByAsn
  //
  // Objetivo:
  // Obtener las Etiquetas Master y sus Pallets
  // asociados a un ASN abierto.
  //
  // Vistas utilizadas:
  // - dbo.VW_Shipments
  // - dbo.VW_MASTER_LBL_INFO
  // - dbo.VW_Pallet_lbl_info
  //
  // Regla de negocio:
  // ASNOutDTM = NULL -> ASN abierto.
  //
  // IMPORTANTE:
  // - Consulta de solo lectura.
  // - No registra Checks.
  // - No modifica información de FGS.
  // - Utiliza resolveDbcConnection.
  // ======================================================

  static GetMastersByAsn = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. Obtener ASN
      // ==================================================

      const { Asn } = req.body ?? {};

      if (typeof Asn !== "string" || !Asn.trim() || Asn.trim().length > 12) {
        return res.status(400).json({
          message: "Se requiere un ASN válido",
        });
      }

      const asnNumber = Asn.trim();

      // ==================================================
      // 2. Obtener conexión FGS
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. Consultar ASN y Masters
      //
      // Comenzamos desde VW_Shipments para identificar
      // el ASN incluso si no tiene Masters asociados.
      //
      // LEFT JOIN conserva los datos del ASN aunque
      // no existan Masters o Pallets relacionados.
      //
      // Sólo se consultan ASN abiertos.
      // ==================================================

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

            ORDER BY
                M.MASTER_SNO,
                P.pallet_sno;
        `;

      // ==================================================
      // 4. Ejecutar consulta
      // ==================================================

      const records = await withTimeout(
        conn.query(query, {
          replacements: {
            Asn: asnNumber,
          },
          type: QueryTypes.SELECT,
        }),
        10000,
      );

      // ==================================================
      // 5. Comprobar si encontramos un ASN abierto
      // ==================================================

      if (records.length === 0) {
        return res.status(404).json({
          message: "ASN abierto no encontrado en FGS",
          asn: asnNumber,
        });
      }

      // ==================================================
      // 6. Definir estructura
      // ==================================================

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

      const asnRecords = records as MasterAsnRecord[];

      // ==================================================
      // 7. Validar que el ASN no tenga múltiples
      //    Shipment ID diferentes.
      //
      // Evitamos seleccionar arbitrariamente una
      // relación potencialmente ambigua.
      // ==================================================

      const shipmentIds = new Set(
        asnRecords.map((record) => record.ShipmentId),
      );

      if (shipmentIds.size > 1) {
        return res.status(409).json({
          message: "Se encontraron múltiples Shipments para el ASN",
          asn: asnNumber,
          shipmentIds: Array.from(shipmentIds),
        });
      }

      // ==================================================
      // 8. Obtener información general del ASN
      // ==================================================

      const firstRecord = asnRecords[0];

      // ==================================================
      // 9. Agrupar Masters y Pallets
      //
      // Un Master puede tener un Pallet asociado.
      //
      // Utilizamos Map para evitar duplicados.
      // ==================================================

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

      for (const record of asnRecords) {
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
          // Comprobar que un mismo Master no
          // aparezca asociado a Pallets distintos.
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

      // ==================================================
      // 10. Devolver resultados
      // ==================================================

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
      console.error("Error en DbcController.GetMastersByAsn:", error);

      // Errores relacionados con la planta.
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

  // ======================================================
  // DBC - RESUMEN DE PALLETS CON PROGRESO
  // Método: GetPalletSummary
  //
  // Objetivo:
  // Obtener Pallets pertenecientes a ASN abiertos,
  // incluyendo el progreso real de verificación.
  //
  // Fuentes FGS:
  // - VW_Shipments
  // - VW_MASTER_LBL_INFO
  // - VW_Pallet_lbl_info
  // - VW_Box_lbl_info_picture
  //
  // Fuente TKE:
  // - dbo.DBCHistory
  //
  // Reglas:
  // - ASNOutDTM = NULL -> ASN abierto.
  // - Solo cuentan cajas con Box_No válido.
  // - LblBox contiene box_sno.
  // - Un registro en DBCHistory representa Checked.
  // - La ausencia de registro representa Unchecked.
  //
  // IMPORTANTE:
  // - Consulta de solo lectura.
  // - No registra Checks.
  // - No modifica información de FGS ni TKE.
  // - Conserva búsqueda y paginación.
  // ======================================================

  static GetPalletSummary = async (req: Request, res: Response) => {
    try {
      // ==================================================
      // 1. VALIDAR FILTROS Y PAGINACIÓN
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
      // 2. OBTENER CONEXIÓN FGS
      //
      // Respeta la planta del usuario autenticado.
      //
      // Si PlantId es NULL, utiliza la planta
      // seleccionada desde el frontend.
      // ==================================================

      const { plantId, conn } = await resolveDbcConnection(req);

      // ==================================================
      // 3. CONSULTAR PALLETS DE ASN ABIERTOS
      //
      // Solo se cuentan cajas con Box_No válido.
      //
      // Se conserva la paginación original.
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
      // 4. CONSULTAR TOTAL DE PALLETS
      //
      // Este conteo se utiliza para la paginación.
      // No representa la cantidad de cajas.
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
      // 5. SI NO HAY PALLETS, DEVOLVER RESULTADO VACÍO
      //
      // Evitamos consultas innecesarias a FGS y TKE.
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
      // 6. OBTENER LOS PALLETS DE LA PÁGINA ACTUAL
      //
      // Solo consultaremos las cajas de estos Pallets.
      //
      // Esto evita consultar las cajas de todos los
      // embarques de FGS para calcular el progreso.
      // ==================================================

      const palletIds = [
        ...new Set(records.map((record) => record.PalletSerial)),
      ];

      // ==================================================
      // 7. CONSULTAR CAJAS ESCANEABLES EN FGS
      //
      // Se utiliza Box_No para identificar las cajas
      // que físicamente pueden escanearse.
      //
      // Se devuelve box_sno para relacionarlo con
      // DBCHistory.LblBox.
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
      // 8. AGRUPAR CAJAS POR PALLET
      //
      // Set evita contar dos veces el mismo box_sno.
      // ==================================================

      const boxesByPallet = new Map<string, Set<string>>();

      for (const record of boxRecords) {
        if (!boxesByPallet.has(record.PalletSerial)) {
          boxesByPallet.set(record.PalletSerial, new Set<string>());
        }

        boxesByPallet.get(record.PalletSerial)!.add(record.BoxSerial);
      }

      // ==================================================
      // 9. CONSULTAR CHECKS EN TKE
      //
      // Consultamos únicamente las combinaciones
      // de planta, ASN y Pallet de la página actual.
      //
      // No consultamos todo DBCHistory.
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
      // 10. CREAR ÍNDICE DE CHECKS
      //
      // Identificamos cada conjunto mediante:
      //
      // PlanCode + ASN + Master + Pallet
      //
      // Set evita que registros duplicados en
      // DBCHistory incrementen artificialmente
      // la cantidad de cajas verificadas.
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
      // 11. CALCULAR PROGRESO DE CADA PALLET
      //
      // Solo cuentan los Checks de cajas que:
      //
      // 1. Existen actualmente en FGS.
      // 2. Tienen Box_No válido.
      // 3. Pertenecen al Pallet consultado.
      // 4. Coinciden con planta, ASN y Master.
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
      // 12. DEVOLVER RESULTADOS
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
      console.error("Error en DbcController.GetPalletSummary:", error);

      // ==================================================
      // ERRORES DE SELECCIÓN DE PLANTA
      // ==================================================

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

  // ======================================================
  // DBC - REGISTRO DE CHECKS DE CAJAS
  // Método: CheckBox
  //
  // Objetivo:
  // Verificar físicamente una caja contra el Pallet
  // seleccionado y registrar el Check en TKE.
  //
  // Fuentes FGS:
  // - VW_Box_lbl_info_picture
  // - VW_Pallet_lbl_info
  // - VW_MASTER_LBL_INFO
  // - VW_Shipments
  //
  // Tabla de escritura:
  // - TKE.dbo.DBCHistory
  //
  // Reglas:
  // - La caja debe pertenecer al Pallet seleccionado.
  // - El Master y ASN deben estar identificados.
  // - ASNOutDTM debe ser NULL.
  // - No debe existir un Check previo.
  //
  // IMPORTANTE:
  // No modifica información de FGS.
  // ======================================================

  // ======================================================
  // DBC - REGISTRO DE CHECKS DE CAJAS
  // Método: CheckBox
  //
  // Objetivo:
  // Verificar una caja contra el Pallet seleccionado
  // y registrar el Check en TKE.dbo.DBCHistory.
  //
  // Identificadores:
  // - Box_No: código físico escaneado (ej. S6YBC9P0XB).
  // - box_sno: identificador interno (ej. 6YBC9P0XB).
  //
  // Reglas:
  // - La búsqueda en FGS se realiza mediante Box_No.
  // - Los Checks se registran utilizando box_sno.
  // - La caja debe pertenecer al Pallet seleccionado.
  // - El ASN debe estar abierto.
  // - No debe existir un Check previo.
  //
  // IMPORTANTE:
  // - No modifica información de FGS.
  // - Los registros se guardan en TKE.
  // ======================================================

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

      // Código físico recibido desde el escáner.
      // Ejemplo: S6YBC9P0XB
      const boxNumber = Box.trim();

      const selectedPallet = Pallet.trim();

      // El usuario que realiza el Check se obtiene
      // exclusivamente de la sesión autenticada.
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
      // 3. Consultar la relación completa de la caja
      //
      // IMPORTANTE:
      // Buscamos mediante B.Box_No porque es el código
      // impreso que recibe el escáner físico.
      //
      // También recuperamos B.box_sno para utilizarlo
      // como identificador interno en DBCHistory.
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
          ON M.SHIPMENT_ID = S.shipment_id

      WHERE B.Box_No = :Box;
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
      // 4. Comprobar existencia de la caja
      // ==================================================

      if (records.length === 0) {
        return res.status(404).json({
          message: "Caja no encontrada en FGS",
          box: boxNumber,
        });
      }

      // Evitar seleccionar relaciones ambiguas.
      if (records.length > 1) {
        return res.status(409).json({
          message: "Se encontraron múltiples registros para la caja",
          box: boxNumber,
        });
      }

      const boxInfo = records[0];

      // ==================================================
      // NUEVO: Obtener identificador interno de la caja
      //
      // boxNumber:
      // Código físico escaneado.
      //
      // boxSerial:
      // Identificador interno utilizado en DBCHistory.
      //
      // Ejemplo:
      // boxNumber = S6YBC9P0XB
      // boxSerial = 6YBC9P0XB
      // ==================================================

      const boxSerial = boxInfo.BoxSerial;

      if (!boxSerial) {
        return res.status(409).json({
          message: "No fue posible identificar el serial interno de la caja",
          box: boxNumber,
        });
      }

      // ==================================================
      // 5. Comprobar Pallet asignado
      // ==================================================

      if (!boxInfo.PalletSerial) {
        return res.status(409).json({
          message: "La caja no tiene un Pallet asignado",
          box: boxNumber,
        });
      }

      // ==================================================
      // 6. Comprobar pertenencia al Pallet seleccionado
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
      // 7. Comprobar relación Master - Shipment - ASN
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
      // 8. Validar estado del ASN
      //
      // ASNOutDTM = NULL -> Abierto.
      // ASNOutDTM != NULL -> Cerrado.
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
      // 9. Comprobar si la caja ya fue verificada
      //
      // CORRECCIÓN:
      // Utilizamos boxSerial en lugar de boxNumber.
      //
      // Así evitamos que el prefijo "S" genere
      // registros diferentes para la misma caja.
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
      //
      // CORRECCIÓN:
      // LblBox almacena el identificador interno
      // obtenido directamente desde FGS.
      //
      // No almacenamos el código físico con "S".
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
      // 11. Devolver confirmación
      // ==================================================

      return res.status(201).json({
        message: "Caja verificada correctamente",

        status: "Checked",

        check: {
          id: check.id,

          plantId,

          planCode: check.PlanCode,

          // Código físico escaneado.
          box: boxNumber,

          // Identificador interno guardado en TKE.
          boxSerial: check.LblBox,

          pallet: check.PalletChecked,

          master: check.MasterChecked,

          asn: check.AsnChecked,

          checkedBy: check.CheckedBy,

          checkedAt: check.createdAt,
        },
      });
    } catch (error) {
      console.error("Error en DbcController.CheckBox:", error);

      // ==================================================
      // Errores de selección de planta
      // ==================================================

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

  // ======================================================
  // DBC - CONSULTA DE CHECKS POR PALLET
  // Método: GetBoxChecks
  //
  // Objetivo:
  // Consultar únicamente las cajas escaneables de un
  // Pallet y relacionarlas con DBCHistory.
  //
  // Regla:
  // Solo cuentan las cajas con Box_No válido.
  //
  // Checked:
  // Existe registro en DBCHistory.
  //
  // Unchecked:
  // No existe registro en DBCHistory.
  //
  // Consulta de solo lectura.
  // ======================================================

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
      //
      // El filtro Box_No se aplica en el LEFT JOIN
      // para conservar Pallets sin cajas válidas.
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
          ON M.SHIPMENT_ID = S.shipment_id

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

      // ==================================================
      // 4. Comprobar existencia del Pallet
      // ==================================================

      if (records.length === 0) {
        return res.status(404).json({
          message: "Pallet no encontrado en FGS",
          pallet: palletNumber,
        });
      }

      const firstRecord = records[0];

      // ==================================================
      // 5. Validar relaciones ambiguas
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
      // 6. Validar relación completa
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
      // 7. Construir listado de cajas válidas
      //
      // Solo se incluyen cajas con Box_No.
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
      // 8. Consultar historial de Checks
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
      // 9. Indexar Checks por serial interno
      // ==================================================

      const checksMap = new Map<
        string,
        {
          id: number;
          LblBox: string | null;
          PalletChecked: string | null;
          MasterChecked: string | null;
          AsnChecked: string | null;
          CheckedBy: number | null;
          createdAt: Date;
        }
      >();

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
      // 10. Relacionar cajas válidas con Checks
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
      // 11. Calcular progreso
      // ==================================================

      const totalBoxes = boxes.length;

      const totalUnchecked = totalBoxes - totalChecked;

      const progress =
        totalBoxes > 0
          ? Number(((totalChecked / totalBoxes) * 100).toFixed(2))
          : 0;

      // ==================================================
      // 12. Determinar estado ASN
      // ==================================================

      const asnStatus = firstRecord.AsnOutDate == null ? "Abierto" : "Cerrado";

      // ==================================================
      // 13. Devolver resultados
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
      console.error("Error en DbcController.GetBoxChecks:", error);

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

  static GetMasters = async (req: Request, res: Response) => {
    let tenantsFgss: DBConfig | null = null;
    let Plant: Plants | null = null;
    let data = [];
    const { Asn } = req.body;
    if (req?.User.PlantId == null && req.body.PlantId == null) {
      return res.status(400).json({ message: "La planta es requerida" });
    }
    if (req?.User.PlantId == null) {
      Plant = await Plants.findByPk(req.body.PlantId, {
        include: [
          {
            model: Codes,
            as: "Code",
          },
        ],
      });
    } else {
      Plant = await Plants.findByPk(req.User.PlantId, {
        include: [
          {
            model: Codes,
            as: "Code",
          },
        ],
      });
    }
    const server = Plant?.Code?.fgsServer;
    const cry = decrypt(server);
    tenantsFgss = {
      name: cry.split("|")[0],
      host: cry.split("|")[0],
      database: cry.split("|")[1],
      username: "fgssaccess",
      password: "fgsssql",
    };

    const promises = [tenantsFgss].map(async (t) => {
      const conn = await TenantConnection(t);
      console.log(`Connected to tenant: ${t.name}`);
      return withTimeout(
        this.getInfoFgss(conn, Asn),
        10000, // 3 segundos max
      );
    });

    const result = await Promise.allSettled(promises);
    console.log(`Result for ASN ${Asn}:`, result);
    for (let index = 0; index < result.length; index++) {
      if (result[index].status === "fulfilled") {
        data.push(
          ...result[index]["value"].map((x) => x.master_label_serial_number),
        );
      } else {
        console.error(
          `Error processing result at index ${index}:`,
          result[index]["reason"],
        );
      }
    }
    // Add logic to populate tenantsFgss based on PlantId
    return res.json({ tenants: tenantsFgss, data });
  };

  static getInfoFgss = async (sequelize: Sequelize, asn: string) => {
    const query = `
               SELECT distinct master_label_serial_number
  FROM VW_ASNREPL
  where asn_number=:ASN
        `;

    const result = await sequelize.query<{
      master_label_serial_number: string;
    }>(query, {
      replacements: {
        ASN: asn,
      },
      type: QueryTypes.SELECT,
    });

    console.log(`Query result for ASN ${asn}:`, result);

    return result;
  };
}
