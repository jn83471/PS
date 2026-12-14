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