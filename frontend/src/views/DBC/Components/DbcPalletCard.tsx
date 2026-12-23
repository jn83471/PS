// ======================================================
// DBC - TARJETA DE PALLET
//
// Componente reutilizable.
//
// Muestra:
// - Pallet.
// - Etiqueta Master.
// - ASN.
// - Total de cajas.
// - Correctos.
// - Pendientes.
// - Porcentaje de avance.
//
// Diseño Mobile First con Tailwind CSS.
// ======================================================

export type DbcPallet = {
  shipmentId: number;
  asn: string;
  asnStatus: string;
  startDate: string | null;
  originatingPlant: string | null;
  master: string;
  pallet: string;
  totalBoxes: number;
  totalChecked: number;
  totalUnchecked: number;
  progress: number;
};

type DbcPalletCardProps = {
  pallet: DbcPallet;
  onSelect: (pallet: DbcPallet) => void;
  selected?: boolean;
};

export const DbcPalletCard = ({
  pallet,
  onSelect,
  selected = false,
}: DbcPalletCardProps) => {
  // ======================================================
  // NORMALIZAR PROGRESO
  // ======================================================

  const progress = Math.max(0, Math.min(100, Number(pallet.progress) || 0));

  // ======================================================
  // COLOR SEGÚN AVANCE
  // ======================================================

  const progressColor =
    progress >= 100
      ? "bg-green-600"
      : progress > 0
      ? "bg-blue-600"
      : "bg-gray-300";

  const progressTextColor =
    progress >= 100
      ? "text-green-700"
      : progress > 0
      ? "text-blue-700"
      : "text-gray-600";

  const progressBackground =
    progress >= 100
      ? "bg-green-100"
      : progress > 0
      ? "bg-blue-100"
      : "bg-gray-100";

  // ======================================================
  // FORMATO DE FECHA
  // ======================================================

  const formatDate = (value: string | null) => {
    if (!value) {
      return "Sin registro";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Fecha no válida";
    }

    // Día
    const day = date.getDate();

    // Mes abreviado en español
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

    const month = months[date.getMonth()];

    // Año
    const year = date.getFullYear();

    // Hora en formato de 12 horas
    const hours = date.getHours();
    const formattedHours = hours % 12 || 12;

    // Minutos con dos dígitos
    const minutes = String(date.getMinutes()).padStart(2, "0");

    // AM / PM
    const period = hours >= 12 ? "pm" : "am";

    return `${day}/${month}/${year}, ${formattedHours}:${minutes} ${period}`;
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(pallet)}
      aria-pressed={selected}
      className={`
        w-full
        rounded-xl
        border
        bg-white
        p-2.5
        text-left
        shadow-sm
        transition-colors
        hover:border-blue-400
        hover:bg-blue-50
        focus:outline-none
        focus:ring-2
        focus:ring-blue-500
        active:bg-blue-100
        sm:p-4
        ${selected ? "border-blue-500 ring-2 ring-blue-200" : "border-gray-200"}
      `}
    >
      {/* ============================================== */}
      {/* ENCABEZADO */}
      {/* ============================================== */}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-gray-500 sm:text-xs">
            Pallet
          </p>

          <h3 className="break-all text-[15px] font-bold text-gray-900 sm:text-lg">
            {pallet.pallet}
          </h3>

          <p className="mt-0.5 break-all text-[11px] text-gray-600 sm:mt-1 sm:text-sm">
            <span className="font-semibold">Master:</span> {pallet.master}
          </p>
        </div>

        {/* PORCENTAJE */}

        <span
          className={`
            shrink-0
            rounded-full
            px-2
            py-1
            text-[11px]
            font-bold
            sm:text-xs
            ${progressTextColor}
            ${progressBackground}
          `}
        >
          {progress}%
        </span>
      </div>

      {/* ============================================== */}
      {/* INFORMACIÓN ADICIONAL PARA PC */}
      {/* ============================================== */}

      <div className="mt-3 hidden border-t border-gray-100 pt-3 sm:block">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-gray-500">ASN</span>

            <p className="font-semibold text-gray-800">{pallet.asn}</p>
          </div>

          <div>
            <span className="text-gray-500">Estado</span>

            <p className="font-semibold text-green-700">{pallet.asnStatus}</p>
          </div>

          <div>
            <span className="text-gray-500">Total de cajas</span>

            <p className="font-semibold text-gray-800">{pallet.totalBoxes}</p>
          </div>

          <div>
            <span className="text-gray-500">Inicio del ASN</span>

            <p className="font-semibold text-gray-800">
              {formatDate(pallet.startDate)}
            </p>
          </div>
        </div>
      </div>

      {/* ============================================== */}
      {/* BARRA DE PROGRESO */}
      {/* ============================================== */}

      <div className="mt-2.5 sm:mt-3">
        <div
          role="progressbar"
          aria-label={`Progreso del Pallet ${pallet.pallet}`}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 sm:h-2"
        >
          <div
            className={`h-full rounded-full ${progressColor}`}
            style={{
              width: `${progress}%`,
            }}
          />
        </div>
      </div>

      {/* ============================================== */}
      {/* CORRECTOS / PENDIENTES */}
      {/* ============================================== */}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-sm">
        <span className="font-semibold text-green-700">
          Correctos: {pallet.totalChecked}
        </span>

        <span className="font-semibold text-gray-600">
          Pendientes: {pallet.totalUnchecked}
        </span>
      </div>
    </button>
  );
};
