import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import api from "../../lib/axios";
import { useAuth } from "../../hook/useAuth";

// ======================================================
// DBC - PANTALLA TEMPORAL DE CONSULTA DE CAJAS
//
// Funcionalidades:
// - Consulta de cajas mediante Box_No.
// - Escaneo automático.
// - Compatibilidad con escáner Android.
// - Teclado virtual oculto cuando sea posible.
// - Enfoque continuo.
// - Diseño responsivo.
// - Selección de planta según usuario.
//
// IMPORTANTE:
// Esta pantalla únicamente consulta información.
// No registra Checks en DBCHistory.
// ======================================================

// ======================================================
// CONFIGURACIÓN DEL ESCÁNER
// ======================================================

// Ejemplo de código físico: S6YBC9P0XB
const SCAN_LENGTH = 10;

// Formato provisional basado en las etiquetas probadas.
const SCAN_PATTERN = /^S[A-Z0-9]{9}$/;

// ======================================================
// TIPOS
// ======================================================

type BoxInfo = {
  message: string;
  plantId: number;

  box: {
    serial: string;
    number: string | null;
    quantity: number | null;
    partNumber: string | null;
    manufacturingPlant: string | null;
  };

  pallet: {
    serial: string | null;
    closeDate: string | null;
  };

  master: {
    serial: string | null;
  };

  shipment: {
    id: number | null;
    truckLoadDate: string | null;
  };

  asn: {
    number: string | null;
    status: string;
    startDate: string | null;
    endPackDate: string | null;
    outDate: string | null;
    originatingPlant: string | null;
    destination: string | null;
  };

  hasCompleteRelation: boolean;
};

type Plant = {
  id: number;
  name: string;
  status: boolean;
};

// ======================================================
// CATÁLOGO DE PLANTAS
//
// Endpoint existente:
// GET /api/plant
// ======================================================

async function GetPlants(): Promise<Plant[]> {
  const { data } = await api.get<Plant[]>("/plant");

  return data;
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export const DbcPage = () => {
  // ======================================================
  // USUARIO AUTENTICADO
  // ======================================================

  const {
    data: user,
    isLoading: isLoadingUser,
    isError: isUserError,
  } = useAuth();

  const hasAssignedPlant = user?.PlantId != null;

  // ======================================================
  // CATÁLOGO DE PLANTAS
  // ======================================================

  const {
    data: plantsResponse,
    isLoading: isLoadingPlants,
    isError: isPlantsError,
  } = useQuery({
    queryKey: ["DBCPlants"],
    queryFn: GetPlants,
    enabled: !!user,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const plants = (plantsResponse ?? []).filter(
    (plant) => plant.status !== false,
  );

  // ======================================================
  // ESTADOS
  // ======================================================

  const [selectedPlantId, setSelectedPlantId] = useState("");

  const [boxCode, setBoxCode] = useState("");

  const [boxInfo, setBoxInfo] = useState<BoxInfo | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [lastScanned, setLastScanned] = useState("");

  // ======================================================
  // REFERENCIAS
  // ======================================================

  const inputRef = useRef<HTMLInputElement>(null);

  const requestInProgress = useRef(false);

  // Evita mostrar resultados de otra planta.
  const selectionVersion = useRef(0);

  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ======================================================
  // PLANTA EFECTIVA
  // ======================================================

  const effectivePlantId = hasAssignedPlant
    ? user!.PlantId
    : selectedPlantId !== ""
    ? Number(selectedPlantId)
    : null;

  // ======================================================
  // ENFOQUE DEL ESCÁNER
  // ======================================================

  const focusScanner = () => {
    if (focusTimer.current) {
      clearTimeout(focusTimer.current);
    }

    focusTimer.current = setTimeout(() => {
      if (inputRef.current && !inputRef.current.disabled) {
        inputRef.current.focus({
          preventScroll: true,
        });
      }
    }, 100);
  };

  // ======================================================
  // ENFOQUE INICIAL
  // ======================================================

  useEffect(() => {
    if (isLoadingUser || isLoadingPlants || effectivePlantId == null) {
      return;
    }

    focusScanner();

    return () => {
      if (focusTimer.current) {
        clearTimeout(focusTimer.current);
      }
    };
  }, [isLoadingUser, isLoadingPlants, effectivePlantId]);

  // ======================================================
  // CAMBIO DE PLANTA
  // ======================================================

  const handlePlantChange = (plantId: string) => {
    selectionVersion.current += 1;

    setSelectedPlantId(plantId);

    setBoxCode("");
    setBoxInfo(null);
    setError("");
    setLastScanned("");

    if (plantId !== "") {
      focusScanner();
    }
  };

  // ======================================================
  // CONSULTAR CAJA
  //
  // Se ejecuta:
  // 1. Al recibir 10 caracteres válidos.
  // 2. Al recibir Enter.
  // 3. Al presionar el botón.
  //
  // No registra Checks.
  // ======================================================

  const searchBox = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();

    if (!code || requestInProgress.current) {
      return;
    }

    if (!user) {
      setError("No fue posible identificar al usuario.");
      return;
    }

    if (effectivePlantId == null) {
      setError("Debes seleccionar una planta.");
      return;
    }

    if (!SCAN_PATTERN.test(code)) {
      setError(
        "Formato de caja no válido. Se esperan 10 caracteres, comenzando con S.",
      );

      focusScanner();
      return;
    }

    const currentSelectionVersion = selectionVersion.current;

    requestInProgress.current = true;

    setLoading(true);
    setError("");
    setBoxInfo(null);
    setLastScanned(code);

    try {
      const requestBody = hasAssignedPlant
        ? {
            Box: code,
          }
        : {
            Box: code,
            PlantId: effectivePlantId,
          };

      const { data } = await api.post<BoxInfo>(
        "/apps/dbc/box-info",
        requestBody,
      );

      // Ignorar resultados si cambió la planta.
      if (currentSelectionVersion !== selectionVersion.current) {
        return;
      }

      setBoxInfo(data);
    } catch (err: unknown) {
      if (currentSelectionVersion !== selectionVersion.current) {
        return;
      }

      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || "No fue posible consultar la caja.",
        );
      } else {
        setError("Ocurrió un error inesperado.");
      }
    } finally {
      requestInProgress.current = false;

      setLoading(false);

      setBoxCode("");

      focusScanner();
    }
  };

  // ======================================================
  // DETECTAR ESCANEO AUTOMÁTICO
  // ======================================================

  const handleBoxChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (requestInProgress.current) {
      return;
    }

    const value = event.target.value.toUpperCase();

    setBoxCode(value);

    if (value.length === SCAN_LENGTH && SCAN_PATTERN.test(value)) {
      void searchBox(value);
    }
  };

  // ======================================================
  // CONSULTA MANUAL O MEDIANTE ENTER
  // ======================================================

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    void searchBox(boxCode);
  };

  // ======================================================
  // FORMATO DE FECHAS
  // ======================================================

  const formatDate = (value: string | null) => {
    if (!value) {
      return "Sin registro";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Fecha no válida";
    }

    return date.toLocaleString("es-MX");
  };

  // ======================================================
  // CARGA INICIAL
  // ======================================================

  if (isLoadingUser || (user && isLoadingPlants)) {
    return <div className="dbc-loading">Cargando información...</div>;
  }

  // ======================================================
  // ERRORES DE AUTENTICACIÓN
  // ======================================================

  if (isUserError || !user) {
    return (
      <div className="dbc-error">
        No fue posible obtener la información del usuario.
      </div>
    );
  }

  if (isPlantsError) {
    return (
      <div className="dbc-error">
        No fue posible cargar el catálogo de plantas.
      </div>
    );
  }

  // ======================================================
  // INTERFAZ
  // ======================================================

  return (
    <div className="dbc-page">
      <div className="dbc-container">
        {/* ENCABEZADO */}

        <header className="dbc-header">
          <h1>Double Check (DBC)</h1>

          <p>Consulta de cajas en FGS</p>
        </header>

        {/* SELECCIÓN DE PLANTA */}

        {!hasAssignedPlant && (
          <div className="dbc-plant-section">
            <label htmlFor="dbcPlant">Planta</label>

            <select
              id="dbcPlant"
              value={selectedPlantId}
              onChange={(event) => handlePlantChange(event.target.value)}
              disabled={loading}
            >
              <option value="">Selecciona una planta</option>

              {plants.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* PLANTA ASIGNADA */}

        {hasAssignedPlant && (
          <div className="dbc-assigned-plant">
            <strong>Planta:</strong>{" "}
            {user.Plants?.name ?? `PlantId ${user.PlantId}`}
          </div>
        )}

        {/* FORMULARIO DE ESCANEO */}

        <form onSubmit={handleSearch} className="dbc-scan-form">
          <label htmlFor="boxCode">Etiqueta de caja</label>

          <input
            ref={inputRef}
            id="boxCode"
            type="text"
            inputMode="none"
            value={boxCode}
            onChange={handleBoxChange}
            placeholder="Escanea una caja"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={SCAN_LENGTH}
            disabled={loading || effectivePlantId == null}
            aria-label="Escanear etiqueta de caja"
          />

          <button
            type="submit"
            disabled={loading || !boxCode.trim() || effectivePlantId == null}
          >
            {loading ? "Consultando..." : "Consultar caja"}
          </button>
        </form>

        {/* ESTADO DE ESCANEO */}

        <div className="dbc-scanner-status">
          {loading
            ? "Procesando lectura..."
            : effectivePlantId == null
            ? "Selecciona una planta"
            : "Escáner listo"}
        </div>

        {/* ÚLTIMA CAJA ESCANEADA */}

        {lastScanned && (
          <div className="dbc-last-scan">
            Última lectura: <strong>{lastScanned}</strong>
          </div>
        )}

        {/* ERRORES */}

        {error && (
          <div role="alert" className="dbc-error">
            {error}
          </div>
        )}

        {/* RESULTADOS */}

        {boxInfo && (
          <div className="dbc-result">
            <h2>Resultado de la consulta</h2>

            <InfoRow label="Caja" value={boxInfo.box.serial} />

            <InfoRow label="Código impreso" value={boxInfo.box.number} />

            <InfoRow label="Pallet" value={boxInfo.pallet.serial} />

            <InfoRow label="Etiqueta Master" value={boxInfo.master.serial} />

            <InfoRow label="ASN" value={boxInfo.asn.number} />

            <InfoRow label="Shipment ID" value={boxInfo.shipment.id} />

            <InfoRow label="Número de parte" value={boxInfo.box.partNumber} />

            <InfoRow label="Piezas por caja" value={boxInfo.box.quantity} />

            <InfoRow
              label="Planta de fabricación"
              value={boxInfo.box.manufacturingPlant}
            />

            <InfoRow
              label="Inicio del ASN"
              value={formatDate(boxInfo.asn.startDate)}
            />

            <InfoRow
              label="Salida del ASN"
              value={formatDate(boxInfo.asn.outDate)}
            />

            {/* ESTADO ASN */}

            <div
              className={`dbc-asn-status ${
                boxInfo.asn.status === "Abierto"
                  ? "dbc-status-open"
                  : boxInfo.asn.status === "Cerrado"
                  ? "dbc-status-closed"
                  : "dbc-status-unknown"
              }`}
            >
              ASN: {boxInfo.asn.status}
            </div>

            {/* RELACIÓN */}

            <div
              className={`dbc-relation ${
                boxInfo.hasCompleteRelation
                  ? "dbc-relation-ok"
                  : "dbc-relation-warning"
              }`}
            >
              {boxInfo.hasCompleteRelation
                ? "Relación Caja → Pallet → Master → ASN completa"
                : "La relación de la caja está incompleta"}
            </div>
          </div>
        )}
      </div>

      {/* ============================================== */}
      {/* ESTILOS RESPONSIVOS */}
      {/* ============================================== */}

      <style>
        {`
          .dbc-page {
            min-height: 100%;
            background: #f5f5f5;
            padding: 16px;
            font-family: Arial, sans-serif;
            color: #111827;
          }

          .dbc-container {
            max-width: 700px;
            margin: 0 auto;
          }

          .dbc-header {
            margin-bottom: 16px;
          }

          .dbc-header h1 {
            font-size: 24px;
            font-weight: bold;
            margin: 0 0 5px;
          }

          .dbc-header p {
            font-size: 14px;
            color: #555;
            margin: 0;
          }

          .dbc-plant-section {
            margin-bottom: 14px;
          }

          .dbc-plant-section label,
          .dbc-scan-form label {
            display: block;
            font-size: 14px;
            font-weight: bold;
            margin-bottom: 6px;
          }

          .dbc-plant-section select {
            width: 100%;
            padding: 12px;
            font-size: 16px;
            border: 1px solid #aaa;
            border-radius: 6px;
            background: white;
          }

          .dbc-assigned-plant {
            padding: 10px;
            margin-bottom: 14px;
            background: #e0f2fe;
            color: #075985;
            border-radius: 6px;
            font-size: 14px;
          }

          .dbc-scan-form {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 10px;
          }

          .dbc-scan-form input {
            width: 100%;
            box-sizing: border-box;
            padding: 12px;
            font-size: 18px;
            border: 1px solid #aaa;
            border-radius: 6px;
            background: white;
            color: #111827;
          }

          .dbc-scan-form input:focus {
            outline: 2px solid #2563eb;
            border-color: #2563eb;
          }

          .dbc-scan-form button {
            padding: 12px;
            font-size: 16px;
            font-weight: bold;
            background: #2563eb;
            color: white;
            border: none;
            border-radius: 6px;
            cursor: pointer;
          }

          .dbc-scan-form button:disabled {
            background: #aaa;
            cursor: not-allowed;
          }

          .dbc-scanner-status {
            padding: 9px;
            text-align: center;
            background: #e5e7eb;
            border-radius: 6px;
            font-size: 13px;
            margin-bottom: 10px;
          }

          .dbc-last-scan {
            font-size: 13px;
            margin-bottom: 12px;
            overflow-wrap: anywhere;
          }

          .dbc-result {
            background: white;
            padding: 16px;
            border: 1px solid #ddd;
            border-radius: 8px;
          }

          .dbc-result h2 {
            font-size: 19px;
            font-weight: bold;
            margin-bottom: 12px;
          }

          .dbc-info-row {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            padding: 9px 0;
            border-bottom: 1px solid #eee;
            font-size: 14px;
          }

          .dbc-info-label {
            color: #555;
            font-weight: bold;
          }

          .dbc-info-value {
            text-align: right;
            overflow-wrap: anywhere;
          }

          .dbc-asn-status,
          .dbc-relation {
            margin-top: 12px;
            padding: 12px;
            text-align: center;
            border-radius: 6px;
            font-weight: bold;
            font-size: 14px;
          }

          .dbc-status-open,
          .dbc-relation-ok {
            background: #dcfce7;
            color: #166534;
          }

          .dbc-status-closed {
            background: #fee2e2;
            color: #991b1b;
          }

          .dbc-status-unknown,
          .dbc-relation-warning {
            background: #fef3c7;
            color: #92400e;
          }

          .dbc-error {
            background: #fee2e2;
            color: #991b1b;
            padding: 12px;
            border-radius: 6px;
            margin-bottom: 12px;
            font-size: 14px;
          }

          .dbc-loading {
            padding: 20px;
            text-align: center;
          }

          /* ========================================== */
          /* ANDROID / PANTALLAS PEQUEÑAS */
          /* ========================================== */

          @media (max-width: 600px) {
            .dbc-page {
              padding: 8px;
            }

            .dbc-header {
              margin-bottom: 10px;
            }

            .dbc-header h1 {
              font-size: 19px;
            }

            .dbc-header p {
              font-size: 12px;
            }

            .dbc-plant-section {
              margin-bottom: 10px;
            }

            .dbc-plant-section label,
            .dbc-scan-form label {
              font-size: 12px;
              margin-bottom: 4px;
            }

            .dbc-plant-section select {
              padding: 9px;
              font-size: 14px;
            }

            .dbc-assigned-plant {
              padding: 8px;
              font-size: 12px;
              margin-bottom: 10px;
            }

            .dbc-scan-form {
              gap: 6px;
              margin-bottom: 8px;
            }

            .dbc-scan-form input {
              padding: 9px;
              font-size: 16px;
              min-height: 42px;
            }

            .dbc-scan-form button {
              padding: 9px;
              font-size: 14px;
              min-height: 42px;
            }

            .dbc-scanner-status {
              padding: 7px;
              font-size: 12px;
              margin-bottom: 8px;
            }

            .dbc-last-scan {
              font-size: 12px;
              margin-bottom: 8px;
            }

            .dbc-result {
              padding: 10px;
            }

            .dbc-result h2 {
              font-size: 16px;
              margin-bottom: 8px;
            }

            .dbc-info-row {
              padding: 6px 0;
              font-size: 12px;
            }

            .dbc-asn-status,
            .dbc-relation {
              padding: 9px;
              margin-top: 8px;
              font-size: 12px;
            }

            .dbc-error {
              padding: 9px;
              font-size: 12px;
            }
          }
        `}
      </style>
    </div>
  );
};

// ======================================================
// COMPONENTE AUXILIAR
// ======================================================

type InfoRowProps = {
  label: string;
  value: string | number | null;
};

function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="dbc-info-row">
      <span className="dbc-info-label">{label}</span>

      <span className="dbc-info-value">{value ?? "Sin registro"}</span>
    </div>
  );
}
