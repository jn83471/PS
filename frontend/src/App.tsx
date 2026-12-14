import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './App.css'
import './themes.css'
import Dashboard from './views/Welcome/Dashboard'
import Login from './views/Welcome/Login'
import { Layout } from './views/Templates/Layout'
import { MachinesTable } from './views/machines/MachinesTable'
import { Production } from './views/Reports/Production/Production'
import { GnrProduction } from './views/Reports/Production/GnrProduction'
import { CodeTable } from './views/Code/CodeTable'
import { ClientTable } from './views/Client/ClientTable'
import { PlantTable } from './views/plants/PlantTable'
import { Dash } from './views/Reports/Production/Dash'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { PlanView } from './views/Reports/PlanView/PlanView'
import { LineMonitor } from './views/Apps/LineMonitor/LineMonitor'
import { HourXHour } from './views/Apps/HourXHour/HourXHour'
import { ReinspectionLayout } from './views/Templates/ReinspectionLayout'
import { SocketProvider } from './Providers/SocketProvider'
import { HXHLayout } from './views/Templates/HXHLayout'
import { HXHLine } from './Page/Apps/Urs/HourByHour/HXHLine'
import React from 'react'
import { PlanPage } from './Page/Plan/PlanPage'
import { ThemePage } from './Page/ThemePage/ThemePage'
import { Apps } from './Page/Aplications/Apps'
import { UrsRoutes } from './Routes/UrsRoutes'
import { UrsLayout } from './views/Templates/UrsLayout'
import { ReinspectionRoutes } from './Routes/ReinspectionRoutes'
import { ScreenRoutes } from './Routes/ScreenRoutes'
import { DbcRoutes } from './Routes/DbcRoutes'
import { DbcLayout } from './views/Templates/DbcLayout'

function App() {

  return (
    <React.StrictMode>
      <SocketProvider>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <BrowserRouter>
            <Routes>

              <Route path='urs' element={<UrsLayout />}>
                {UrsRoutes()}
              </Route>
              {/*Reinspection */}
              <Route path='Reinspection' element={<ReinspectionLayout />}>
                {ReinspectionRoutes()}
              </Route>
              {/* Pantallas */}
              {ScreenRoutes()}

              <Route path='Dbc' element={<DbcLayout />}>
                {DbcRoutes()}
              </Route>
              {/*Hour By Hour */}
              <Route path='HourByHour' element={<HourXHour />} />
              <Route path='HourByHour' element={<HXHLayout />}>
                <Route path='Home' element={<HourXHour />} />
                <Route path='Line' element={<HXHLine />} />
              </Route>


              <Route element={<Layout />}>
                <Route path='LineMonitor' element={<LineMonitor />} />

                <Route path='Home' element={<Dashboard />} />
                <Route path='Machine' element={<MachinesTable />} />
                <Route path='Apps' element={<Apps />} />
                <Route path='Code' element={<CodeTable />} />
                <Route path='Plant' element={<PlantTable />} />
                <Route path='Client' element={<ClientTable />} />
                <Route path='Plan' element={<PlanPage />} />
                <Route path='reports' element={<Dash />}></Route>
                <Route path='themes' element={<ThemePage />}></Route>
                <Route path='production' element={<Production />}>
                  <Route index element={<GnrProduction />} />
                </Route>
                <Route path='productionkmh' element={<Production />} />
                <Route path='PlanView' element={<PlanView />} />
              </Route>
              <Route index element={<Login />} />
            </Routes>
          </BrowserRouter>
        </LocalizationProvider>
      </SocketProvider>
    </React.StrictMode>
  )
}
/*
          <Route path='Home' element={<Home/>}/>
          <Route path='Plants' element={<Plants/>}/>
          <Route path='Plane' element={<Home/>}/>
          <Route path='Cars' element={<Cars/>}/>
          <Route path='Suppliers' element={<Suppliers/>}/>
          <Route path='Parking' element={<Home/>}/>
          <Route path='Employment' element={<Home/>}/>
          <Route path='Parking' element={<Home/>}/>
          <Route path='Departures' element={<Home/>}/>
          <Route path='Staff' element={<Home/>}/>
      </Route>*/
export default App
