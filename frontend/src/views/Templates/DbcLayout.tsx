import { Outlet } from "react-router-dom";

// ======================================================
// DBC - LAYOUT PRINCIPAL
//
// Contenedor compartido de Double Check.
//
// Actualmente muestra únicamente la ruta hija.
// Posteriormente podrá incorporar navegación
// y elementos compartidos de DBC.
// ======================================================

export const DbcLayout = () => {
  return <Outlet />;
};
