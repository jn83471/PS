import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Route } from "react-router-dom";
import axios from "axios";

import api from "../lib/axios";

// ======================================================
// DBC - PANTALLA TEMPORAL DE PRUEBAS
//
// Objetivo:
// Consultar información de cajas reales desde FGS.
//
// Endpoint:
// POST /api/apps/dbc/box-info
//
// Funcionalidades:
// - Captura manual de cajas.
// - Lectura mediante escáner Android.
// - Consulta automática al presionar Enter.
// - Visualización de Caja, Pallet, Master y ASN.
// - Identificación del estado del ASN.
//
// IMPORTANTE:
// Esta pantalla no registra Checks.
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

function DbcTestPage() {
  const [boxCode, setBoxCode] = useState("");
  const [boxInfo, setBoxInfo] = useState<BoxInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const requestInProgress = useRef(false);

  // ======================================================
  // CONSULTAR INFORMACIÓN DE CAJA
  // ======================================================

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const code = boxCode.trim();

    if (!code || requestInProgress.current) {
      return;
    }

    requestInProgress.current = true;

    setLoading(true);
    setError("");
    setBoxInfo(null);

    try {
      const { data } = await api.post<BoxInfo>("apps/dbc/box-info", {
        Box: code,
      });

      setBoxInfo(data);
    } catch (err: unknown) {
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

      // Limpiar para el siguiente escaneo.
      setBoxCode("");

      // Recuperar el enfoque del lector.
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  // ======================================================
  // FORMATO DE FECHAS
  // ======================================================

  const formatDate = (value: string | null) => {
    if (!value) return "Sin registro";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Fecha no válida";
    }

    return date.toLocaleString("es-MX");
  };

  // ======================================================
  // INTERFAZ
  // ======================================================

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f5f5f5",
        padding: "16px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "700px",
          margin: "0 auto",
        }}
      >
        <h1
          style={{
            fontSize: "24px",
            fontWeight: "bold",
            marginBottom: "8px",
          }}
        >
          Double Check (DBC)
        </h1>

        <p
          style={{
            color: "#555",
            marginBottom: "20px",
          }}
        >
          Prueba de consulta de cajas en FGS
        </p>

        {/* FORMULARIO DE ESCANEO */}

        <form
          onSubmit={handleSearch}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            marginBottom: "20px",
          }}
        >
          <label
            htmlFor="boxCode"
            style={{
              fontWeight: "bold",
            }}
          >
            Etiqueta de caja
          </label>

          <input
            ref={inputRef}
            id="boxCode"
            type="text"
            value={boxCode}
            onChange={(event) => setBoxCode(event.target.value)}
            placeholder="Escanea o escribe una caja"
            autoComplete="off"
            autoFocus
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              fontSize: "18px",
              border: "1px solid #aaa",
              borderRadius: "6px",
              boxSizing: "border-box",
            }}
          />

          <button
            type="submit"
            disabled={loading || !boxCode.trim()}
            style={{
              padding: "14px",
              fontSize: "16px",
              fontWeight: "bold",
              backgroundColor: loading ? "#aaa" : "#2563eb",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Consultando..." : "Consultar caja"}
          </button>
        </form>

        {/* ERRORES */}

        {error && (
          <div
            role="alert"
            style={{
              backgroundColor: "#fee2e2",
              color: "#991b1b",
              padding: "15px",
              borderRadius: "6px",
              marginBottom: "20px",
            }}
          >
            {error}
          </div>
        )}

        {/* RESULTADOS */}

        {boxInfo && (
          <div
            style={{
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "8px",
              border: "1px solid #ddd",
            }}
          >
            <h2
              style={{
                fontSize: "20px",
                fontWeight: "bold",
                marginBottom: "15px",
              }}
            >
              Resultado de la consulta
            </h2>

            <InfoRow label="Caja" value={boxInfo.box.serial} />

            <InfoRow label="Número de caja" value={boxInfo.box.number} />

            <InfoRow label="Pallet" value={boxInfo.pallet.serial} />

            <InfoRow label="Etiqueta Master" value={boxInfo.master.serial} />

            <InfoRow label="ASN" value={boxInfo.asn.number} />

            <InfoRow label="Shipment ID" value={boxInfo.shipment.id} />

            <InfoRow label="Número de parte" value={boxInfo.box.partNumber} />

            <InfoRow label="Cantidad de piezas" value={boxInfo.box.quantity} />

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

            {/* ESTADO DEL ASN */}

            <div
              style={{
                marginTop: "20px",
                padding: "15px",
                borderRadius: "6px",
                textAlign: "center",
                backgroundColor:
                  boxInfo.asn.status === "Abierto"
                    ? "#dcfce7"
                    : boxInfo.asn.status === "Cerrado"
                    ? "#fee2e2"
                    : "#fef3c7",
                color:
                  boxInfo.asn.status === "Abierto"
                    ? "#166534"
                    : boxInfo.asn.status === "Cerrado"
                    ? "#991b1b"
                    : "#92400e",
              }}
            >
              <strong>ASN: {boxInfo.asn.status}</strong>
            </div>

            {/* RELACIÓN COMPLETA */}

            <div
              style={{
                marginTop: "10px",
                padding: "12px",
                borderRadius: "6px",
                textAlign: "center",
                backgroundColor: boxInfo.hasCompleteRelation
                  ? "#dcfce7"
                  : "#fef3c7",
                color: boxInfo.hasCompleteRelation ? "#166534" : "#92400e",
              }}
            >
              {boxInfo.hasCompleteRelation
                ? "Relación Caja → Pallet → Master → ASN completa"
                : "La relación de la caja está incompleta"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ======================================================
// COMPONENTE AUXILIAR
// Muestra una fila de información.
// ======================================================

type InfoRowProps = {
  label: string;
  value: string | number | null;
};

function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: "12px",
        padding: "10px 0",
        borderBottom: "1px solid #eee",
        flexWrap: "wrap",
      }}
    >
      <span
        style={{
          color: "#555",
          fontWeight: "bold",
        }}
      >
        {label}
      </span>

      <span
        style={{
          textAlign: "right",
          overflowWrap: "anywhere",
        }}
      >
        {value ?? "Sin registro"}
      </span>
    </div>
  );
}

// ======================================================
// RUTAS DBC
// ======================================================

export const DbcRoutes = () => (
  <>
    <Route index element={<DbcTestPage />} />
  </>
);
