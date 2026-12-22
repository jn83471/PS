import type { Request } from "express";

import {
  DBConfig,
  TenantConnection,
} from "../../../../config/TenantConnection";

import { Plants } from "../../../../Models/Plants";
import { Codes } from "../../../../Models/Index";
import { decrypt } from "../../../../Utils/crypto";

// ======================================================
// DBC - RESOLUCIÓN DE PLANTA Y CONEXIÓN FGS
//
// Función compartida por los controladores DBC.
//
// Reglas:
// 1. Usuario con PlantId:
//    Utiliza obligatoriamente su planta asignada.
//
// 2. Usuario sin PlantId:
//    Debe proporcionar un PlantId válido.
//
// 3. No permite sustituir la planta asignada
//    mediante parámetros del frontend.
//
// IMPORTANTE:
// - No modifica información de FGS.
// - Reutiliza TenantConnection.
// - No crea conexiones adicionales innecesarias.
// ======================================================

export async function resolveDbcConnection(req: Request) {
  const userPlantId = req.User?.PlantId;

  const requestedPlantId = req.body?.PlantId;

  let plantId: number;

  // ======================================================
  // 1. Resolver planta
  // ======================================================

  if (userPlantId != null) {
    // Usuario con planta asignada.
    plantId = Number(userPlantId);
  } else {
    // Usuario sin planta asignada.
    if (requestedPlantId == null || requestedPlantId === "") {
      throw new Error("PLANT_REQUIRED");
    }

    plantId = Number(requestedPlantId);
  }

  // ======================================================
  // 2. Validar identificador
  // ======================================================

  if (!Number.isSafeInteger(plantId) || plantId <= 0) {
    throw new Error("INVALID_PLANT");
  }

  // ======================================================
  // 3. Obtener configuración FGS de la planta
  // ======================================================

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

  // ======================================================
  // 4. Descifrar configuración
  // ======================================================

  const cry = decrypt(plant.Code.fgsServer);

  const [host, database] = cry.split("|");

  if (!host || !database) {
    throw new Error("INVALID_FGS_CONFIG");
  }

  // ======================================================
  // 5. Preparar configuración de conexión
  // ======================================================

  const tenant: DBConfig = {
    name: host,
    host,
    database,
    username: "fgssaccess",
    password: "fgsssql",
  };

  // ======================================================
  // 6. Obtener conexión FGS
  // ======================================================

  const conn = await TenantConnection(tenant);

  return {
    plantId,
    conn,
  };
}
