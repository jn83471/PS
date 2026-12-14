import { Route } from "react-router-dom";
import { ScreensPlantView } from "../Page/Apps/Screens/ScreensPlantView";
import { ScreensLines } from "../Page/Apps/Screens/ScreensLines";
import { ScreensLineInfo } from "../Page/Apps/Screens/ScreensLineInfo";

export const ScreenRoutes = () => (
    <>
        <Route path='Screens' element={<ScreensPlantView />} />
        <Route path='Screens/:plantId' element={<ScreensLines />} />
        <Route path='Screens/Code/:code' element={<ScreensLineInfo />} />
        <Route path='Screens/Line/:line' element={<ScreensLineInfo />} />
    </>
)
