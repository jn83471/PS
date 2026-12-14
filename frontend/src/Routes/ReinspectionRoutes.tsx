import { Route } from "react-router-dom";
import { ReinspectionHome } from "../views/Apps/Reinspection/ReinspectionHome";
import { ReinspectionDefects } from "../views/Apps/Reinspection/ReinspectionDefects";
import { EmptyView } from "../views/Templates/EmptyView";

export const ReinspectionRoutes = () => (
    <>
        <Route index element={<ReinspectionHome />} />
        <Route path='Defects' element={<ReinspectionDefects />} />
        <Route path='ReleaseDefect' element={<EmptyView />} />
        <Route path='RecordCount' element={<EmptyView />} />
        <Route path='RepInsp' element={<EmptyView />} />
        <Route path='RepDefect' element={<EmptyView />} />
    </>
)