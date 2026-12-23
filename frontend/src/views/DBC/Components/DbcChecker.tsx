import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import QrCodeScannerRoundedIcon from "@mui/icons-material/QrCodeScannerRounded";

import api from "../../../lib/axios";
import type { DbcPallet } from "./DbcPalletCard";

// ======================================================
// DBC - CHECADOR
//
// Android:
// - Pantalla completa.
// - Teclado virtual oculto cuando sea posible.
// - Escaneo automático al recibir 10 caracteres.
// - Enfoque continuo.
// - Listado de cajas en segunda pantalla.
//
// PC:
// - Modal.
// - Enfoque automático.
// - Escaneo automático.
// - Tabla de cajas visible.
//
// IMPORTANTE:
// El registro se realiza mediante CheckBox.
// No se modifica directamente DBCHistory.
// ======================================================

// ======================================================
// CONFIGURACIÓN DEL ESCÁNER
//
// Formato probado:
// S6YBC9P0XB
//
// Longitud: 10 caracteres.
// Comienza con S.
// Los siguientes 9 caracteres son alfanuméricos.
// ======================================================

const SCAN_LENGTH = 10;

const SCAN_PATTERN = /^S[A-Z0-9]{9}$/;

// ======================================================
// TIPOS
// ======================================================

type DbcBox = {
  serial: string;
  number: string;
  quantity: number | null;
  partNumber: string | null;
  status: "Checked" | "Unchecked";
  checkedAt: string | null;
  checkedBy: number | null;
  checkedByName?: string | null;
  checkId: number | null;
};

type BoxChecksResponse = {
  message: string;
  plantId: number;

  pallet: {
    serial: string;
  };

  master: {
    serial: string;
  };

  asn: {
    number: string;
    status: string;
  };

  summary: {
    totalBoxes: number;
    totalChecked: number;
    totalUnchecked: number;
    progress: number;
  };

  boxes: DbcBox[];
};

type CheckBoxResponse = {
  message: string;
  status: string;

  check: {
    id: number;
    plantId: number;
    planCode: string;
    box: string;
    boxSerial: string;
    pallet: string;
    master: string;
    asn: string;
    checkedBy: number;
    checkedAt: string;
  };
};

type DbcCheckerProps = {
  pallet: DbcPallet;
  plantId: number;
  hasAssignedPlant: boolean;
  onClose: () => void;
};

type ScanFeedback = {
  type: "success" | "error";
  message: string;
};

// ======================================================
// FORMATO DE FECHA
// ======================================================

const formatDate = (value: string | null) => {
  if (!value) {
    return "−";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Fecha no válida";
  }

  const months = [
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
  ];

  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();

  const hours = date.getHours();
  const formattedHours = hours % 12 || 12;

  const minutes = String(date.getMinutes()).padStart(2, "0");

  const period = hours >= 12 ? "pm" : "am";

  return `${day}/${month}/${year}, ${formattedHours}:${minutes} ${period}`;
};

// ======================================================
// MENSAJES DEL BACKEND
// ======================================================

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (typeof message === "string") {
      return message;
    }
  }

  return "Ocurrió un error al procesar la solicitud.";
};

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export const DbcChecker = ({
  pallet,
  plantId,
  hasAssignedPlant,
  onClose,
}: DbcCheckerProps) => {
  const queryClient = useQueryClient();

  // ======================================================
  // REFERENCIAS DEL ESCÁNER
  // ======================================================

  const inputRef = useRef<HTMLInputElement>(null);

  const listRef = useRef<HTMLDivElement>(null);

  // Evita solicitudes simultáneas y duplicadas.
  const requestInProgress = useRef(false);

  // Temporizador para recuperar el enfoque.
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Evita intentar enfocar después de desmontar.
  const mountedRef = useRef(true);

  // ======================================================
  // ESTADOS
  // ======================================================

  const [boxInput, setBoxInput] = useState("");

  const [showMobileList, setShowMobileList] = useState(false);

  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);

  const [lastScanned, setLastScanned] = useState("");

  // ======================================================
  // PLANTA SEGÚN USUARIO
  // ======================================================

  const plantBody = hasAssignedPlant ? {} : { PlantId: plantId };

  // ======================================================
  // CONSULTAR CHECKS DEL PALLET
  // ======================================================

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [
      "DBCBoxChecks",
      plantId,
      pallet.shipmentId,
      pallet.master,
      pallet.pallet,
    ],

    queryFn: async () => {
      const response = await api.post<BoxChecksResponse>(
        "/apps/dbc/box-checks",
        {
          ...plantBody,
          Pallet: pallet.pallet,
        },
      );

      return response.data;
    },

    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  // ======================================================
  // DETERMINAR SI EL ESCÁNER ESTÁ DISPONIBLE
  // ======================================================

  const scannerReady = !isLoading && !isError && data?.asn.status === "Abierto";

  // ======================================================
  // ENFOQUE DEL ESCÁNER
  //
  // Recupera el enfoque sin desplazar la pantalla.
  //
  // Se utiliza:
  // - Al abrir el Checador.
  // - Después de cada Check.
  // - Después de un error.
  // - Al regresar desde el listado móvil.
  // ======================================================

  const focusScanner = () => {
    if (focusTimer.current) {
      clearTimeout(focusTimer.current);
    }

    focusTimer.current = setTimeout(() => {
      if (
        mountedRef.current &&
        inputRef.current &&
        !inputRef.current.disabled
      ) {
        inputRef.current.focus({
          preventScroll: true,
        });
      }
    }, 100);
  };

  // ======================================================
  // ENFOQUE INICIAL
  //
  // Esperamos a que GetBoxChecks termine.
  //
  // Esto es importante porque el input permanece
  // deshabilitado mientras se carga el Pallet.
  // ======================================================

  useEffect(() => {
    if (!scannerReady || showMobileList) {
      return;
    }

    const timer = setTimeout(() => {
      if (
        mountedRef.current &&
        inputRef.current &&
        !inputRef.current.disabled
      ) {
        inputRef.current.focus({
          preventScroll: true,
        });
      }
    }, 100);

    return () => {
      clearTimeout(timer);
    };
  }, [scannerReady, showMobileList]);

  // ======================================================
  // LIMPIEZA DE TEMPORIZADORES
  // ======================================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (focusTimer.current) {
        clearTimeout(focusTimer.current);
      }
    };
  }, []);

  // ======================================================
  // BLOQUEAR SCROLL DEL DOCUMENTO
  // ======================================================

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // ======================================================
  // MUTACIÓN CHECKBOX
  //
  // Envía el código Box_No y el Pallet seleccionado.
  //
  // El backend valida:
  // - Existencia.
  // - Pertenencia al Pallet.
  // - ASN abierto.
  // - Check previo.
  // ======================================================

  const checkMutation = useMutation({
    mutationFn: async (box: string) => {
      const response = await api.post<CheckBoxResponse>("/apps/dbc/check-box", {
        ...plantBody,
        Box: box,
        Pallet: pallet.pallet,
      });

      return response.data;
    },
  });

  // ======================================================
  // PROCESAR ESCANEO
  //
  // Comportamiento:
  //
  // 1. Normalizar código.
  // 2. Validar formato.
  // 3. Bloquear solicitudes simultáneas.
  // 4. Ejecutar CheckBox.
  // 5. Mostrar resultado.
  // 6. Limpiar textbox.
  // 7. Recuperar enfoque.
  //
  // No requiere presionar Enter si se reciben
  // los 10 caracteres válidos.
  // ======================================================

  const processScan = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();

    // Evitar solicitudes duplicadas.
    if (requestInProgress.current) {
      return;
    }

    // No procesar si el Pallet no está disponible.
    if (!scannerReady) {
      return;
    }

    // ==================================================
    // VALIDAR CÓDIGO VACÍO
    // ==================================================

    if (!code) {
      setFeedback({
        type: "error",
        message: "Escanea o introduce una caja.",
      });

      focusScanner();
      return;
    }

    // ==================================================
    // VALIDAR FORMATO
    // ==================================================

    if (!SCAN_PATTERN.test(code)) {
      setFeedback({
        type: "error",
        message:
          "Formato de caja no válido. Se esperan 10 caracteres, comenzando con S.",
      });

      setLastScanned(code);
      setBoxInput("");

      focusScanner();
      return;
    }

    // ==================================================
    // BLOQUEAR NUEVAS SOLICITUDES
    //
    // El ref cambia inmediatamente, sin esperar
    // un nuevo render de React.
    // ==================================================

    requestInProgress.current = true;

    setFeedback(null);
    setLastScanned(code);

    try {
      // ==================================================
      // EJECUTAR CHECKBOX
      // ==================================================

      const response = await checkMutation.mutateAsync(code);

      if (!mountedRef.current) {
        return;
      }

      // ==================================================
      // CHECK CORRECTO
      // ==================================================

      setFeedback({
        type: "success",
        message: response.message,
      });

      // ==================================================
      // ACTUALIZAR INFORMACIÓN REAL
      //
      // No incrementamos contadores manualmente.
      //
      // React Query recuperará los nuevos valores
      // desde GetBoxChecks y GetPalletSummary.
      // ==================================================

      void queryClient.invalidateQueries({
        queryKey: ["DBCBoxChecks", plantId],
      });

      void queryClient.invalidateQueries({
        queryKey: ["DBCPalletSummary"],
      });
    } catch (error: unknown) {
      if (!mountedRef.current) {
        return;
      }

      // ==================================================
      // MOSTRAR ERROR DEL BACKEND
      //
      // Ejemplos:
      // - Caja no encontrada.
      // - Caja de otro Pallet.
      // - Caja ya verificada.
      // - ASN cerrado.
      // ==================================================

      setFeedback({
        type: "error",
        message: getErrorMessage(error),
      });
    } finally {
      // ==================================================
      // LIBERAR ESCÁNER
      //
      // Se ejecuta tanto en éxito como en error.
      // ==================================================

      requestInProgress.current = false;

      if (mountedRef.current) {
        // Limpiar código anterior.
        setBoxInput("");

        // Preparar siguiente lectura.
        focusScanner();
      }
    }
  };

  // ======================================================
  // DETECTAR ESCANEO AUTOMÁTICO
  //
  // Recuperamos el comportamiento probado
  // anteriormente en Android.
  //
  // Al llegar a 10 caracteres:
  //
  // - Si el formato es válido, ejecuta CheckBox.
  // - Si es inválido, muestra el mensaje.
  //
  // No necesita Enter.
  // ======================================================

  const handleBoxChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (requestInProgress.current) {
      return;
    }

    const value = event.target.value.toUpperCase();

    setBoxInput(value);

    if (value.length === SCAN_LENGTH) {
      void processScan(value);
    }
  };

  // ======================================================
  // ESCANEO MANUAL O MEDIANTE ENTER
  //
  // Permite:
  // - Presionar Enter.
  // - Presionar el botón Check.
  //
  // Si el escáner ya ejecutó automáticamente
  // la solicitud, el bloqueo evita duplicados.
  // ======================================================

  const handleCheck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (requestInProgress.current) {
      return;
    }

    void processScan(boxInput);
  };

  // ======================================================
  // ABRIR LISTADO MÓVIL
  // ======================================================

  const handleOpenList = () => {
    setShowMobileList(true);

    requestAnimationFrame(() => {
      listRef.current?.scrollTo({
        top: 0,
      });
    });
  };

  // ======================================================
  // REGRESAR AL CHECADOR
  // ======================================================

  const handleCloseList = () => {
    setShowMobileList(false);

    focusScanner();
  };

  // ======================================================
  // INFORMACIÓN DEL PALLET
  // ======================================================

  const summary = data?.summary ?? {
    totalBoxes: pallet.totalBoxes,
    totalChecked: pallet.totalChecked,
    totalUnchecked: pallet.totalUnchecked,
    progress: pallet.progress,
  };

  const boxes = data?.boxes ?? [];

  // ======================================================
  // TABLA REUTILIZABLE
  //
  // Android:
  // Caja | Estatus | Fecha
  //
  // PC:
  // Caja | Estatus | CheckedBy | Fecha
  // ======================================================

  const renderTable = () => (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-[11px] sm:text-xs">
        <thead className="sticky top-0 z-10 bg-gray-100">
          <tr className="border-b border-gray-200">
            <th className="px-2 py-3 font-semibold text-gray-700">Caja</th>

            <th className="px-2 py-3 text-center font-semibold text-gray-700">
              Estatus
            </th>

            <th className="hidden px-2 py-3 font-semibold text-gray-700 md:table-cell">
              CheckedBy
            </th>

            <th className="px-2 py-3 font-semibold text-gray-700">Fecha</th>
          </tr>
        </thead>

        <tbody>
          {boxes.map((box) => {
            const checked = box.status === "Checked";

            return (
              <tr
                key={box.serial}
                className="border-b border-gray-100 hover:bg-gray-50"
              >
                <td className="break-all px-2 py-3 font-medium text-gray-800">
                  {box.number}
                </td>

                <td className="px-2 py-3 text-center">
                  {checked ? (
                    <CheckCircleRoundedIcon
                      fontSize="small"
                      className="text-green-600"
                      aria-label="Correcta"
                    />
                  ) : (
                    <span
                      className="font-bold text-gray-800"
                      aria-label="Pendiente"
                    >
                      −
                    </span>
                  )}
                </td>

                <td className="hidden px-2 py-3 text-gray-700 md:table-cell">
                  {checked ? box.checkedBy || "−" : "−"}
                </td>

                <td className="px-2 py-3 text-gray-600">
                  {checked ? formatDate(box.checkedAt) : "−"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {boxes.length === 0 && !isLoading && !isError && (
        <p className="p-5 text-center text-xs text-gray-500">
          No se encontraron cajas para este Pallet.
        </p>
      )}
    </div>
  );

  // ======================================================
  // INDICADORES DE PROGRESO
  // ======================================================

  const renderSummary = () => (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-center">
        <p className="text-2xl font-bold text-green-700">
          {summary.totalChecked}
        </p>

        <p className="text-xs font-semibold text-green-700">Correctas</p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
        <p className="text-2xl font-bold text-gray-700">
          {summary.totalUnchecked}
        </p>

        <p className="text-xs font-semibold text-gray-600">Pendientes</p>
      </div>
    </div>
  );

  // ======================================================
  // CAMPO DE ESCANEO
  //
  // COMPORTAMIENTO RECUPERADO:
  //
  // - inputMode="none"
  // - autoComplete="off"
  // - autoCorrect="off"
  // - autoCapitalize="characters"
  // - spellCheck={false}
  // - maxLength={10}
  // - Enfoque automático.
  // - Ejecución automática.
  // - Limpieza después de cada lectura.
  // ======================================================

  const renderScanner = () => (
    <div className="rounded-xl border border-gray-200 bg-white p-3">
      <form onSubmit={handleCheck}>
        <label
          htmlFor="dbc-box-scanner"
          className="mb-2 block text-xs font-semibold text-gray-700"
        >
          Escanear caja
        </label>

        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <QrCodeScannerRoundedIcon
              fontSize="small"
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                -translate-y-1/2
                text-gray-400
              "
            />

            <input
              ref={inputRef}
              id="dbc-box-scanner"
              type="text"
              // Ocultar teclado virtual en Android.
              inputMode="none"
              // Código controlado.
              value={boxInput}
              // Detectar automáticamente 10 caracteres.
              onChange={handleBoxChange}
              // Configuración para escáner físico.
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              // Longitud de la etiqueta.
              maxLength={SCAN_LENGTH}
              placeholder="Escanea una caja..."
              disabled={!scannerReady || checkMutation.isPending}
              aria-label="Escanear etiqueta de caja"
              className="
                min-h-11
                w-full
                rounded-lg
                border
                border-gray-300
                bg-white
                py-2
                pl-10
                pr-3
                text-sm
                text-gray-900
                outline-none
                focus:border-blue-500
                focus:ring-2
                focus:ring-blue-100
                disabled:bg-gray-100
              "
            />
          </div>

          <button
            type="submit"
            disabled={!scannerReady || checkMutation.isPending}
            className="
              min-h-11
              rounded-lg
              bg-blue-600
              px-4
              text-xs
              font-bold
              text-white
              hover:bg-blue-700
              disabled:bg-gray-400
            "
          >
            {checkMutation.isPending ? "Verificando..." : "Check"}
          </button>
        </div>
      </form>

      {/* ============================================== */}
      {/* ESTADO DEL ESCÁNER */}
      {/* ============================================== */}

      <div className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-center text-[11px] font-semibold text-gray-600">
        {checkMutation.isPending
          ? "Procesando lectura..."
          : isLoading
          ? "Cargando información del Pallet..."
          : !scannerReady
          ? "Escáner no disponible"
          : "Escáner listo"}
      </div>

      {/* ============================================== */}
      {/* ÚLTIMA CAJA ESCANEADA */}
      {/* ============================================== */}

      {lastScanned && (
        <div className="mt-2 text-[11px] text-gray-600">
          Última lectura:{" "}
          <span className="font-bold text-gray-800">{lastScanned}</span>
        </div>
      )}

      {/* ============================================== */}
      {/* RESULTADO DEL CHECK */}
      {/* ============================================== */}

      {feedback && (
        <div
          role="alert"
          aria-live="polite"
          className={`mt-3 rounded-lg border p-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* ============================================== */}
      {/* ASN CERRADO */}
      {/* ============================================== */}

      {data?.asn.status === "Cerrado" && (
        <div className="mt-3 rounded-lg bg-yellow-50 p-3 text-xs text-yellow-800">
          Este ASN está cerrado. No es posible registrar nuevos Checks.
        </div>
      )}
    </div>
  );

  // ======================================================
  // ERRORES Y ACTUALIZACIÓN
  // ======================================================

  const renderStatus = () => (
    <>
      {isLoading && (
        <div className="rounded-lg bg-white p-4 text-center text-xs text-gray-500">
          Consultando cajas del Pallet...
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          {getErrorMessage(error)}
        </div>
      )}
    </>
  );

  // ======================================================
  // INTERFAZ PRINCIPAL
  // ======================================================

  return (
    <div
      className="
        fixed
        inset-0
        z-50
        flex
        items-center
        justify-center
        bg-black/50
        md:p-5
      "
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Checador de Pallet"
        className="
          flex
          h-full
          min-h-0
          w-full
          flex-col
          overflow-hidden
          bg-gray-100
          md:h-[min(90dvh,850px)]
          md:max-w-5xl
          md:rounded-2xl
          md:shadow-2xl
        "
      >
        {/* ============================================== */}
        {/* VISTA MÓVIL: LISTADO COMPLETO */}
        {/* ============================================== */}

        {showMobileList ? (
          <div className="flex min-h-0 flex-1 flex-col md:hidden">
            <header className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white p-3">
              <button
                type="button"
                onClick={handleCloseList}
                aria-label="Regresar al Checador"
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-gray-100"
              >
                <ArrowBackRoundedIcon />
              </button>

              <div className="text-center">
                <h2 className="text-base font-bold">Listado de cajas</h2>

                <p className="text-[11px] text-gray-500">
                  Pallet {pallet.pallet}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                aria-label="Actualizar listado"
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-gray-100"
              >
                <RefreshRoundedIcon
                  fontSize="small"
                  className={isFetching ? "animate-spin" : ""}
                />
              </button>
            </header>

            <div
              ref={listRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white"
            >
              {renderStatus()}
              {renderTable()}
            </div>

            <div className="shrink-0 border-t border-gray-200 bg-white p-3">
              <button
                type="button"
                onClick={handleCloseList}
                className="w-full rounded-lg bg-gray-800 py-3 text-xs font-semibold text-white"
              >
                Regresar al Checador
              </button>
            </div>
          </div>
        ) : null}

        {/* ============================================== */}
        {/* CHECADOR MÓVIL / MODAL PC */}
        {/* ============================================== */}

        <div
          className={`min-h-0 flex-1 flex-col ${
            showMobileList ? "hidden md:flex" : "flex"
          }`}
        >
          {/* ============================================ */}
          {/* ENCABEZADO */}
          {/* ============================================ */}

          <header className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white px-3 py-3 sm:px-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Checador</h2>

              <p className="text-[11px] text-gray-500">
                Verificación de cajas por Pallet
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Checador"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
            >
              <CloseRoundedIcon />
            </button>
          </header>

          {/* ============================================ */}
          {/* CONTENIDO */}
          {/* ============================================ */}

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:overflow-hidden md:p-5">
            {/* ========================================== */}
            {/* DETALLES DEL PALLET */}
            {/* ========================================== */}

            <section className="shrink-0 rounded-xl border border-gray-200 bg-white p-3">
              <h3 className="mb-3 text-xs font-bold text-gray-800">
                Información del Pallet
              </h3>

              <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
                <div>
                  <p className="text-gray-500">Pallet</p>

                  <p className="break-all font-bold">{pallet.pallet}</p>
                </div>

                <div>
                  <p className="text-gray-500">Master</p>

                  <p className="break-all font-bold">{pallet.master}</p>
                </div>

                <div>
                  <p className="text-gray-500">ASN</p>

                  <p className="break-all font-bold">{pallet.asn}</p>
                </div>

                <div>
                  <p className="text-gray-500">Total de cajas</p>

                  <p className="font-bold">{summary.totalBoxes}</p>
                </div>

                {/* DETALLES ADICIONALES PC */}

                <div className="hidden md:block">
                  <p className="text-gray-500">Estado ASN</p>

                  <p className="font-semibold">
                    {data?.asn.status ?? pallet.asnStatus}
                  </p>
                </div>

                <div className="hidden md:block">
                  <p className="text-gray-500">Inicio del ASN</p>

                  <p className="font-semibold">
                    {formatDate(pallet.startDate)}
                  </p>
                </div>

                <div className="hidden md:block">
                  <p className="text-gray-500">Planta de origen</p>

                  <p className="font-semibold">
                    {pallet.originatingPlant ?? "−"}
                  </p>
                </div>

                <div className="hidden md:block">
                  <p className="text-gray-500">Progreso</p>

                  <p className="font-semibold text-blue-700">
                    {summary.progress}%
                  </p>
                </div>
              </div>
            </section>

            {/* ========================================== */}
            {/* CAMPO DE ESCANEO */}
            {/* ========================================== */}

            <section className="shrink-0">{renderScanner()}</section>

            {/* ========================================== */}
            {/* ERRORES */}
            {/* ========================================== */}

            {renderStatus()}

            {/* ========================================== */}
            {/* RESUMEN MÓVIL */}
            {/* ========================================== */}

            <section className="shrink-0 md:hidden">{renderSummary()}</section>

            {/* ========================================== */}
            {/* VER LISTADO MÓVIL */}
            {/* ========================================== */}

            <button
              type="button"
              onClick={handleOpenList}
              className="
                flex
                min-h-11
                shrink-0
                items-center
                justify-center
                gap-2
                rounded-lg
                bg-gray-800
                px-4
                text-xs
                font-semibold
                text-white
                md:hidden
              "
            >
              <ListAltRoundedIcon fontSize="small" />
              Ver listado
            </button>

            {/* ========================================== */}
            {/* RESUMEN Y TABLA PC */}
            {/* ========================================== */}

            <section className="hidden min-h-0 flex-1 flex-col gap-3 md:flex">
              {renderSummary()}

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3">
                  <h3 className="text-sm font-bold">Listado de cajas</h3>

                  <button
                    type="button"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                    aria-label="Actualizar cajas"
                    className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                  >
                    <RefreshRoundedIcon
                      fontSize="small"
                      className={isFetching ? "animate-spin" : ""}
                    />
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {renderTable()}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
