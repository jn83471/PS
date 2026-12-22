import { Route } from "react-router-dom";
import { DbcPage } from "../views/DBC/DbcPage";

// ======================================================
// DBC - RUTAS INTERNAS
//
// Define las pantallas disponibles dentro de DBC.
// ======================================================

export const DbcRoutes = () => (
  <>
    <Route index element={<DbcPage />} />
  </>
);
