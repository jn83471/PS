import React from 'react'
import { Route } from 'react-router-dom'
import { Urs } from '../views/Apps/Urs/Welcome/Urs'
import { UrsDetail } from '../Page/Apps/Urs/Details/UrsDetail'
import { UrsRequests } from '../views/Apps/Urs/Requests/UrsRequests'
import { UrsNewRequest } from '../views/Apps/Urs/Requests/UrsNewRequest'
import { UrsVerfication } from '../views/Apps/Urs/Requests/UrsVerfication'
import { UrsVerificateFolio } from '../views/Apps/Urs/Requests/UrsVerificateFolio'
import { UrsVerficationsmts } from '../views/Apps/Urs/Requests/UrsVerficationsmts'
import { UrsVerificateFolioSMTS } from '../views/Apps/Urs/Requests/UrsVerificateFolioSMTS'
import { UrsAddProducts } from '../views/Apps/Urs/Requests/UrsAddProducts'
import { UrsScann } from '../views/Apps/Urs/Scann/UrsScann'
import { UrsScannProducts } from '../views/Apps/Urs/Scann/UrsScannProducts'
import { FollowScann } from '../views/Apps/Urs/Scann/FollowScann'
import { FollowScannDetails } from '../views/Apps/Urs/Scann/FollowScannDetails'
import { UrsVerificatePictures } from '../views/Apps/Urs/Requests/UrsVerificatePictures'
import { UrsVerficationEmb } from '../views/Apps/Urs/Requests/UrsVerficationEmb'
import { UrsVerificateFoliosEmb } from '../views/Apps/Urs/Requests/UrsVerificateFoliosEmb'
import { UrsVerificateRes } from '../views/Apps/Urs/Requests/UrsVerificateRes'
import { UrsVerificateFoliosRes } from '../views/Apps/Urs/Requests/UrsVerificateFoliosRes'
 
export const UrsRoutes = () => (
        <>
            <Route index element={<Urs />} />
            <Route path='RequestDetails/:id' element={<UrsDetail />} />
            <Route path='request' element={<UrsRequests />} />
            <Route path='newrequest' element={<UrsNewRequest />} />
            <Route path='verifications' element={<UrsVerfication />} />
            <Route path='verifications/:id' element={<UrsVerificateFolio />} />
            <Route path='verificationssmts' element={<UrsVerficationsmts />} />
            <Route path='verificationssmts/:id' element={<UrsVerificateFolioSMTS />} />
            <Route path='request/:id' element={<UrsAddProducts />} />
            <Route path='scann' element={<UrsScann />} />
            <Route path='scann/:id' element={<UrsScannProducts />} />
            <Route path='FollowScann' element={<FollowScann />} />
            <Route path='FollowScann/:id' element={<FollowScannDetails />} />
            <Route path='Evidence' element={<UrsVerificatePictures />} />
            <Route path='verificationsEmb' element={<UrsVerficationEmb />} />
            <Route path='verificationsEmb/:id' element={<UrsVerificateFoliosEmb />} />
            <Route path='verificationsRes' element={<UrsVerificateRes />} />
            <Route path='verificationsRes/:id' element={<UrsVerificateFoliosRes />} />
        </>
    )
