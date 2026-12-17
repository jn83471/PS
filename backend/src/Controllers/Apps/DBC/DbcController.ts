import type { Request, Response } from "express";

import { DBConfig, TenantConnection } from "../../../config/TenantConnection";
import { Plants } from "../../../Models/Plants";
import { Codes } from "../../../Models/Index";
import { decrypt } from "../../../Utils/crypto";
import { withTimeout } from "../../../Utils/Gnr";
import { QueryTypes, Sequelize } from "sequelize";

export class DbcController {
    static Index: any = async (req: Request, res: Response) => {
        return res.json({ message: "DBC Index" });
    }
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

static GetBoxInfo: any = async (
    req: Request,
    res: Response
) => {
    try {

        // 1. Obtener la planta del usuario autenticado.
        const plantId = req.User?.PlantId;

        // 2. Obtener el identificador de la caja.
        const { Box } = req.body;

        if (plantId == null) {
            return res.status(400).json({
                message: "El usuario debe tener una planta asignada"
            });
        }

        // Validar identificador de caja.
        if (
            typeof Box !== "string" ||
            !Box.trim() ||
            Box.trim().length > 15
        ) {
            return res.status(400).json({
                message: "Se requiere una etiqueta de caja válida"
            });
        }

        const boxNumber = Box.trim();

        // 3. Obtener configuración FGS de la planta.
        const Plant = await Plants.findByPk(plantId, {
            include: [
                {
                    model: Codes,
                    as: "Code"
                }
            ]
        });

        if (!Plant?.Code?.fgsServer) {
            return res.status(404).json({
                message: "No se encontró configuración FGS para la planta"
            });
        }

        // 4. Descifrar configuración de conexión.
        const cry = decrypt(Plant.Code.fgsServer);

        const [host, database] = cry.split("|");

        const tenant: DBConfig = {
            name: host,
            host,
            database,
            username: "fgssaccess",
            password: "fgsssql"
        };

        // 5. Establecer conexión con FGS.
        const conn = await TenantConnection(tenant);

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

            WHERE B.box_sno = :Box;
        `;

        // 7. Ejecutar consulta parametrizada.
        const records = await withTimeout(
            conn.query(query, {
                replacements: {
                    Box: boxNumber
                },
                type: QueryTypes.SELECT
            }),
            10000
        );

        // 8. Comprobar si la caja existe.
        if (records.length === 0) {
            return res.status(404).json({
                message: "Caja no encontrada en FGS",
                box: boxNumber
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
                totalRecords: records.length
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

        if (
            boxInfo.ShipmentId != null &&
            boxInfo.AsnNumber
        ) {
            asnStatus =
                boxInfo.AsnOutDate == null
                    ? "Abierto"
                    : "Cerrado";
        }

        // 12. Comprobar si tenemos la relación completa.
        const hasCompleteRelation = Boolean(
            boxInfo.PalletSerial &&
            boxInfo.MasterSerial &&
            boxInfo.ShipmentId != null &&
            boxInfo.AsnNumber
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
                manufacturingPlant: boxInfo.ManufacturingPlant
            },

            pallet: {
                serial: boxInfo.PalletSerial,
                closeDate: boxInfo.PalletCloseDate
            },

            master: {
                serial: boxInfo.MasterSerial
            },

            shipment: {
                id: boxInfo.ShipmentId,
                truckLoadDate: boxInfo.TruckLoadDate
            },

            asn: {
                number: boxInfo.AsnNumber,
                status: asnStatus,
                startDate: boxInfo.AsnStartDate,
                endPackDate: boxInfo.AsnEndPackDate,
                outDate: boxInfo.AsnOutDate,
                originatingPlant: boxInfo.OriginatingPlant,
                destination: boxInfo.Destination
            },

            hasCompleteRelation
        });

    } catch (error) {

        console.error(
            "Error en DbcController.GetBoxInfo:",
            error
        );

        return res.status(500).json({
            message: "No fue posible consultar la información de la caja"
        });
    }
};
    static GetMasters: any = async (req: Request, res: Response) => {
        let tenantsFgss: DBConfig | null = null;
        let Plant: Plants | null = null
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
                        as: "Code"
                    }
                ]
            });
        }
        else {
            Plant = await Plants.findByPk(req.User.PlantId, {
                include: [
                    {
                        model: Codes,
                        as: "Code"
                    }
                ]
            });
        }
        const server = Plant?.Code?.fgsServer;
        const cry = decrypt(server);
        tenantsFgss = {
            name: cry.split('|')[0],
            host: cry.split('|')[0],
            database: cry.split('|')[1],
            username: "fgssaccess",
            password: "fgsssql"
        }

        const promises = [tenantsFgss].map(async (t) => {
            const conn = await TenantConnection(t);
            console.log(`Connected to tenant: ${t.name}`);
            return withTimeout(
                this.getInfoFgss(conn, Asn),
                10000 // 3 segundos max
            );
        });

        const result = await Promise.allSettled(promises);
        console.log(`Result for ASN ${Asn}:`, result);
        for (let index = 0; index < result.length; index++) {
            if(result[index].status === "fulfilled"){
                data.push(...result[index]["value"].map(x=>x.master_label_serial_number));
            }
            else{
                console.error(`Error processing result at index ${index}:`, result[index]["reason"]);
            }
        }
        // Add logic to populate tenantsFgss based on PlantId
        return res.json({ tenants: tenantsFgss, data });
    }

    static getInfoFgss = async (sequelize: Sequelize, asn: string) => {
        const query = `
               SELECT distinct master_label_serial_number
  FROM VW_ASNREPL
  where asn_number=:ASN
        `;

        const result = await sequelize.query<{ master_label_serial_number: string }>(query, {
            replacements: {
                ASN: asn
            },
            type: QueryTypes.SELECT,
        });

        console.log(`Query result for ASN ${asn}:`, result);

        
        return result
    }
}