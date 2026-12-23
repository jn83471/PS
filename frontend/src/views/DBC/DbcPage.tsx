import { useState } from "react";
import type { FormEvent } from "react";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ClearRoundedIcon from "@mui/icons-material/ClearRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";

import api from "../../lib/axios";
import { useAuth } from "../../hook/useAuth";

import { DbcPalletCard, type DbcPallet } from "./Components/DbcPalletCard";

// ======================================================
// DBC - VENTANA PRINCIPAL
//
// Funcionalidades:
// - Listado de Pallets de ASN abiertos.
// - Progreso Correctos / Pendientes.
// - Filtros desplegables.
// - Selección de planta.
// - Filtro ASN.
// - Búsqueda por Master o Pallet.
// - Paginación.
// - Actualización de resultados.
//
// Diseño responsivo mediante Tailwind CSS.
//
// IMPORTANTE:
// Esta pantalla no registra Checks.
// ======================================================

// ======================================================
// TIPOS
// ======================================================

type Plant = {
  id: number;
  name: string;
  status: boolean;
};

type OpenShipment = {
  shipmentId: number;
  asn: string;
  status: string;
  startDate: string | null;
  originatingPlant: string | null;
};

type OpenShipmentsResponse = {
  plantId: number;

  pagination: {
    totalRecords: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
  };

  shipments: OpenShipment[];
};

type PalletSummaryResponse = {
  message: string;
  plantId: number;

  pagination: {
    totalRecords: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
  };

  pallets: DbcPallet[];
};

// ======================================================
// CONSULTAR CATÁLOGO DE PLANTAS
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
  // ESTADOS
  // ======================================================

  const [selectedPlantId, setSelectedPlantId] = useState("");

  const [selectedAsn, setSelectedAsn] = useState("");

  const [searchInput, setSearchInput] = useState("");

  const [appliedSearch, setAppliedSearch] = useState("");

  const [page, setPage] = useState(1);

  const pageSize = 20;

  // ======================================================
  // CONTROL DE VISIBILIDAD DE FILTROS
  //
  // Móvil:
  // Ocultos inicialmente.
  //
  // PC:
  // Visibles inicialmente.
  //
  // El usuario puede abrirlos o cerrarlos
  // mediante el botón del encabezado.
  // ======================================================

  const [filtersOpen, setFiltersOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") {
      return true;
    }

    return window.matchMedia("(min-width: 768px)").matches;
  });

  // ======================================================
  // PALLET SELECCIONADO
  // ======================================================

  const [selectedPallet, setSelectedPallet] = useState<DbcPallet | null>(null);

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
    (plant) => plant.status !== false && plant.id !== 6,
  );

  // ======================================================
  // PLANTA EFECTIVA
  // ======================================================

  const effectivePlantId = hasAssignedPlant
    ? user!.PlantId
    : selectedPlantId !== ""
    ? Number(selectedPlantId)
    : null;

  // ======================================================
  // BODY SEGÚN USUARIO
  // ======================================================

  const getPlantBody = () => {
    if (hasAssignedPlant) {
      return {};
    }

    return {
      PlantId: effectivePlantId,
    };
  };

  // ======================================================
  // CONSULTAR ASN ABIERTOS
  // ======================================================

  const {
    data: shipmentsResponse,
    isLoading: isLoadingShipments,
    isError: isShipmentsError,
  } = useQuery({
    queryKey: ["DBCOpenShipments", effectivePlantId],

    queryFn: async () => {
      const { data } = await api.post<OpenShipmentsResponse>(
        "/apps/dbc/open-shipments",
        {
          ...getPlantBody(),
          Search: "",
          Page: 1,
          PageSize: 100,
        },
      );

      return data;
    },

    enabled: !!user && effectivePlantId != null,

    retry: false,

    staleTime: 30 * 1000,
  });

  const shipments = shipmentsResponse?.shipments ?? [];

  // ======================================================
  // CONSULTAR RESUMEN DE PALLETS
  // ======================================================

  const effectiveSearch = selectedAsn || appliedSearch;

  const {
    data: summaryResponse,
    isLoading: isLoadingSummary,
    isFetching: isFetchingSummary,
    isError: isSummaryError,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: [
      "DBCPalletSummary",
      effectivePlantId,
      effectiveSearch,
      page,
      pageSize,
    ],

    queryFn: async () => {
      const { data } = await api.post<PalletSummaryResponse>(
        "/apps/dbc/pallet-summary",
        {
          ...getPlantBody(),
          Search: effectiveSearch,
          Page: page,
          PageSize: pageSize,
        },
      );

      return data;
    },

    enabled: !!user && effectivePlantId != null,

    retry: false,

    staleTime: 15 * 1000,
  });

  const pallets = summaryResponse?.pallets ?? [];

  const pagination = summaryResponse?.pagination;

  // ======================================================
  // MOSTRAR / OCULTAR FILTROS
  // ======================================================

  const handleToggleFilters = () => {
    setFiltersOpen((current) => !current);
  };

  // ======================================================
  // CAMBIAR PLANTA
  // ======================================================

  const handlePlantChange = (plantId: string) => {
    setSelectedPlantId(plantId);

    setSelectedAsn("");
    setSearchInput("");
    setAppliedSearch("");

    setPage(1);
    setSelectedPallet(null);
  };

  // ======================================================
  // CAMBIAR ASN
  // ======================================================

  const handleAsnChange = (asn: string) => {
    setSelectedAsn(asn);

    setSearchInput("");
    setAppliedSearch("");

    setPage(1);
    setSelectedPallet(null);
  };

  // ======================================================
  // BUSCAR MASTER O PALLET
  // ======================================================

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSelectedAsn("");

    setAppliedSearch(searchInput.trim());

    setPage(1);
    setSelectedPallet(null);
  };

  // ======================================================
  // LIMPIAR FILTROS
  // ======================================================

  const handleClearFilters = () => {
    setSelectedAsn("");
    setSearchInput("");
    setAppliedSearch("");

    setPage(1);
    setSelectedPallet(null);
  };

  // ======================================================
  // SELECCIONAR PALLET
  // ======================================================

  const handleSelectPallet = (pallet: DbcPallet) => {
    setSelectedPallet(pallet);
  };

  // ======================================================
  // PAGINACIÓN
  // ======================================================

  const handlePreviousPage = () => {
    setSelectedPallet(null);

    setPage((current) => Math.max(1, current - 1));
  };

  const handleNextPage = () => {
    setSelectedPallet(null);

    setPage((current) =>
      Math.min(pagination?.totalPages ?? current, current + 1),
    );
  };

  // ======================================================
  // CARGA INICIAL
  // ======================================================

  if (isLoadingUser || (user && isLoadingPlants)) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-xs text-gray-600 sm:text-sm">
          Cargando Double Check...
        </p>
      </div>
    );
  }

  // ======================================================
  // ERROR DE AUTENTICACIÓN
  // ======================================================

  if (isUserError || !user) {
    return (
      <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        No fue posible obtener la información del usuario.
      </div>
    );
  }

  if (isPlantsError) {
    return (
      <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        No fue posible cargar el catálogo de plantas.
      </div>
    );
  }

  // ======================================================
  // INTERFAZ PRINCIPAL
  // ======================================================

  return (
    <main className="min-h-screen bg-gray-100 p-2 text-gray-900 sm:p-5">
      <div className="mx-auto max-w-7xl">
        {/* ============================================== */}
        {/* ENCABEZADO */}
        {/* ============================================== */}

        <header className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold sm:text-2xl">Double Check</h1>

            <p className="mt-0.5 text-[11px] text-gray-500 sm:mt-1 sm:text-sm">
              Seguimiento y verificación de cajas por Pallet
            </p>
          </div>

          {/* BOTÓN FILTROS */}

          <button
            type="button"
            onClick={handleToggleFilters}
            aria-label={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
            aria-expanded={filtersOpen}
            aria-controls="dbc-filters"
            title={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
            className={`
              flex
              h-9
              w-9
              shrink-0
              items-center
              justify-center
              rounded-lg
              border
              shadow-sm
              transition-colors
              focus:outline-none
              focus:ring-2
              focus:ring-blue-500
              sm:h-10
              sm:w-10
              ${
                filtersOpen
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }
            `}
          >
            <FilterAltOutlinedIcon fontSize="small" />
          </button>
        </header>

        {/* ============================================== */}
        {/* FILTROS OCULTABLES */}
        {/* ============================================== */}

        <section
          id="dbc-filters"
          hidden={!filtersOpen}
          className={`
            mb-3
            rounded-xl
            border
            border-gray-200
            bg-white
            p-2.5
            shadow-sm
            sm:mb-4
            sm:p-4
            ${filtersOpen ? "block" : "hidden"}
          `}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {/* PLANTA */}

            {!hasAssignedPlant ? (
              <div>
                <label
                  htmlFor="dbc-plant"
                  className="mb-1 block text-[11px] font-semibold text-gray-700 sm:text-xs"
                >
                  Planta
                </label>

                <select
                  id="dbc-plant"
                  value={selectedPlantId}
                  onChange={(event) => handlePlantChange(event.target.value)}
                  className="min-h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs sm:min-h-10 sm:px-3 sm:text-sm"
                >
                  <option value="">Selecciona una planta</option>

                  {plants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-gray-700 sm:text-xs">
                  Planta
                </label>

                <div className="flex min-h-9 items-center rounded-lg bg-gray-100 px-2.5 text-xs font-semibold text-gray-700 sm:min-h-10 sm:px-3 sm:text-sm">
                  {user.Plants?.name ?? `PlantId ${user.PlantId}`}
                </div>
              </div>
            )}

            {/* ASN */}

            <div>
              <label
                htmlFor="dbc-asn"
                className="mb-1 block text-[11px] font-semibold text-gray-700 sm:text-xs"
              >
                ASN
              </label>

              <select
                id="dbc-asn"
                value={selectedAsn}
                onChange={(event) => handleAsnChange(event.target.value)}
                disabled={effectivePlantId == null || isLoadingShipments}
                className="min-h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs disabled:bg-gray-100 sm:min-h-10 sm:px-3 sm:text-sm"
              >
                <option value="">Todos los ASN</option>

                {shipments.map((shipment) => (
                  <option key={shipment.shipmentId} value={shipment.asn}>
                    {shipment.asn}
                  </option>
                ))}
              </select>
            </div>

            {/* BUSCADOR */}

            <form onSubmit={handleSearch} className="sm:col-span-2">
              <label
                htmlFor="dbc-search"
                className="mb-1 block text-[11px] font-semibold text-gray-700 sm:text-xs"
              >
                Buscar Master o Pallet
              </label>

              <div className="flex gap-2">
                <input
                  id="dbc-search"
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Master o Pallet..."
                  disabled={effectivePlantId == null}
                  className="min-h-9 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 text-xs disabled:bg-gray-100 sm:min-h-10 sm:px-3 sm:text-sm"
                />

                {/* BOTÓN BUSCAR */}

                <button
                  type="submit"
                  disabled={effectivePlantId == null}
                  aria-label="Buscar"
                  title="Buscar"
                  className="
                    flex
                    min-h-9
                    min-w-9
                    items-center
                    justify-center
                    gap-1.5
                    rounded-lg
                    bg-blue-600
                    px-2.5
                    text-white
                    hover:bg-blue-700
                    disabled:bg-gray-400
                    sm:min-h-10
                    sm:px-4
                  "
                >
                  <SearchRoundedIcon fontSize="small" />

                  <span className="hidden text-sm font-semibold sm:inline">
                    Buscar
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* ========================================== */}
          {/* LIMPIAR FILTROS */}
          {/* ========================================== */}

          <div className="mt-2.5 flex justify-end sm:mt-3">
            <button
              type="button"
              onClick={handleClearFilters}
              aria-label="Limpiar filtros"
              title="Limpiar filtros"
              className="
                flex
                min-h-9
                min-w-9
                items-center
                justify-center
                gap-1.5
                rounded-lg
                border
                border-gray-300
                px-2.5
                text-gray-700
                hover:bg-gray-50
                sm:min-h-10
                sm:px-3
              "
            >
              <ClearRoundedIcon fontSize="small" />

              <span className="hidden text-xs font-semibold sm:inline">
                Limpiar filtros
              </span>
            </button>
          </div>
        </section>

        {/* ============================================== */}
        {/* SIN PLANTA SELECCIONADA */}
        {/* ============================================== */}

        {effectivePlantId == null ? (
          <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-center text-xs text-yellow-800 sm:p-5 sm:text-sm">
            Selecciona una planta para consultar los Pallets.
          </div>
        ) : (
          <>
            {/* ========================================== */}
            {/* ENCABEZADO DEL LISTADO */}
            {/* ========================================== */}

            <div className="mb-2.5 flex items-center justify-between gap-2 sm:mb-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold sm:text-lg">
                  Pallets disponibles
                </h2>

                <p className="text-[11px] text-gray-500 sm:text-xs">
                  ASN abiertos
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {/* TOTAL DE PALLETS */}

                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-sm sm:px-3 sm:text-xs">
                  {pagination?.totalRecords ?? 0} Pallets
                </span>

                {/* ====================================== */}
                {/* ACTUALIZAR FUERA DE LOS FILTROS */}
                {/* ====================================== */}

                <button
                  type="button"
                  onClick={() => void refetchSummary()}
                  disabled={effectivePlantId == null || isFetchingSummary}
                  aria-label="Actualizar"
                  title="Actualizar"
                  className="
                    flex
                    h-9
                    min-w-9
                    items-center
                    justify-center
                    gap-1.5
                    rounded-lg
                    bg-gray-800
                    px-2
                    text-white
                    hover:bg-gray-900
                    disabled:bg-gray-400
                    sm:h-10
                    sm:px-3
                  "
                >
                  <RefreshRoundedIcon
                    fontSize="small"
                    className={isFetchingSummary ? "animate-spin" : ""}
                  />

                  <span className="hidden text-xs font-semibold sm:inline">
                    {isFetchingSummary ? "Actualizando..." : "Actualizar"}
                  </span>
                </button>
              </div>
            </div>

            {/* ========================================== */}
            {/* ERRORES */}
            {/* ========================================== */}

            {isSummaryError && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 sm:p-3 sm:text-sm"
              >
                {axios.isAxiosError(summaryError)
                  ? summaryError.response?.data?.message ??
                    "No fue posible consultar los Pallets."
                  : "No fue posible consultar los Pallets."}
              </div>
            )}

            {isShipmentsError && (
              <div className="mb-3 rounded-lg border border-yellow-200 bg-yellow-50 p-2.5 text-[11px] text-yellow-800 sm:p-3 sm:text-xs">
                No fue posible cargar el selector de ASN. Puedes utilizar el
                buscador para localizar uno.
              </div>
            )}

            {/* ========================================== */}
            {/* CARGANDO */}
            {/* ========================================== */}

            {isLoadingSummary ? (
              <div className="rounded-xl bg-white p-6 text-center text-xs text-gray-500 sm:p-8 sm:text-sm">
                Consultando Pallets...
              </div>
            ) : pallets.length === 0 && !isSummaryError ? (
              <div className="rounded-xl border border-gray-200 bg-white p-6 text-center sm:p-8">
                <h3 className="text-sm font-semibold text-gray-700 sm:text-base">
                  No se encontraron Pallets
                </h3>

                <p className="mt-2 text-xs text-gray-500 sm:text-sm">
                  Intenta seleccionar otro ASN o modificar la búsqueda.
                </p>
              </div>
            ) : (
              /* ======================================== */
              /* TARJETAS */
              /* ======================================== */

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
                {pallets.map((pallet) => (
                  <DbcPalletCard
                    key={`${pallet.shipmentId}-${pallet.master}-${pallet.pallet}`}
                    pallet={pallet}
                    selected={selectedPallet?.pallet === pallet.pallet}
                    onSelect={handleSelectPallet}
                  />
                ))}
              </div>
            )}

            {/* ========================================== */}
            {/* PALLET SELECCIONADO */}
            {/* ========================================== */}

            {selectedPallet && (
              <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900 sm:mt-4 sm:p-3 sm:text-sm">
                <p className="font-semibold">
                  Pallet seleccionado: {selectedPallet.pallet}
                </p>
              </div>
            )}

            {/* ========================================== */}
            {/* PAGINACIÓN */}
            {/* ========================================== */}

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-2 sm:mt-5 sm:gap-3">
                <button
                  type="button"
                  onClick={handlePreviousPage}
                  disabled={page <= 1 || isFetchingSummary}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40 sm:px-4 sm:text-sm"
                >
                  Anterior
                </button>

                <span className="text-[11px] font-semibold text-gray-600 sm:text-sm">
                  {page} / {pagination.totalPages}
                </span>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={page >= pagination.totalPages || isFetchingSummary}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40 sm:px-4 sm:text-sm"
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
};
