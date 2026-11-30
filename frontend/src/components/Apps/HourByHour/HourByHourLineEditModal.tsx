import { faBroom, faCancel, faClock, faClockFour, faCoffee, faCookie, faInfoCircle, faSave, faUserGroup } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { Controller, useForm } from "react-hook-form"
import type { HourByHourEventsForm } from "../../../types/HourByHour/HourByHourEventsSchema"
import { InputLabel, MenuItem, OutlinedInput, Select } from "@mui/material"
import { HourByHourDeleteEvents, HourByHourUpdateEvents } from "../../../api/Apps/HourByHour/HourByHourApi"
import { toast } from "react-toastify"
import { useMutation } from "@tanstack/react-query"

export const HourByHourLineEditModal = ({ refetch, setShowModal, machine, selectedEvent }) => {
    console.log(selectedEvent)

    const initialValues: HourByHourEventsForm = {
        Type: selectedEvent.type,
        Start: selectedEvent.start.split(" ")[1],
        End: selectedEvent.end.split(" ")[1],
        Description: selectedEvent.title
    }
    const { mutate } = useMutation({
        mutationFn: HourByHourUpdateEvents,
        onError: (error) => {
            toast.error(error.message)
        },
        onSuccess: (data) => {
            toast.success(data)
            refetch()
            setShowModal(0)
        }
    })

    const DeleteEvents = useMutation({
        mutationFn: HourByHourDeleteEvents,
        onError: (error) => {
            toast.error(error.message)
        },
        onSuccess: (data) => {
            toast.success(data)
            refetch()
            setShowModal(0)
        }
    })

    const handleEditEvent = (formData: HourByHourEventsForm) => {

        const dt = {
            formData,
            idMachine: machine,
            idEvent: selectedEvent.id
        }
        mutate(dt)
        setShowModal(0)
    }
    const handleDeleteEvents=(e)=>{
        e.preventDefault()
        e.stopPropagation()
        DeleteEvents.mutate({ idMachine: machine, idEvent: selectedEvent.id })
    }
    const { register, handleSubmit, formState: { errors }, control, setValue } = useForm<HourByHourEventsForm>({ defaultValues: initialValues })


    return (
        <div className='bg-black/10 fixed w-full h-full top-0 left-0 flex flex-row items-center justify-center'>
            <form onSubmit={handleSubmit(handleEditEvent)} className='bg-white p-4 min-w-[600px] rounded-lg'>
                <div className='flex flex-row items-center gap-4'>
                    <div>
                        <div className='bg-purple-100 rounded-lg text-purple-500 h-15 w-15 flex items-center justify-center'>
                            <FontAwesomeIcon icon={faClock}
                                className='text-5xl ' />
                        </div>

                    </div>
                    <div>
                        <div className='font-bold text-2xl'>
                            Agregar un nuevo evento
                        </div>
                        <div className='text-gray-500 text-sm'>
                            Agregar un nuevo evento en esta linea
                        </div>
                    </div>
                </div>
                <div className='py-5'>
                    <div className='flex flex-col'>
                        <div className='pb-4'>
                            Tiempo
                        </div>
                        <Controller name='Type'
                            control={control}
                            rules={{ required: true }}
                            render={({ field }) => (
                                <>
                                    <InputLabel id="demo-multiple-name-label">Tipo</InputLabel>
                                    <Select
                                        labelId="demo-multiple-name-label"
                                        id="demo-multiple-name"
                                        {...field}
                                        //onChange={handleChangePlant}
                                        input={<OutlinedInput label="Name" />}
                                    >
                                        <MenuItem value={1} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-yellow-300 rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faCookie} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Desayuno
                                                </div>
                                            </div>
                                        </MenuItem>
                                        <MenuItem value={2} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-purple-500 text-white rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faCoffee} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Comida
                                                </div>
                                            </div>
                                        </MenuItem>
                                        <MenuItem value={3} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-blue-500 text-white rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faBroom} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Limpieza
                                                </div>
                                            </div>
                                        </MenuItem>
                                        <MenuItem value={4} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-green-500 text-white rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faUserGroup} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Junta/Reunion
                                                </div>
                                            </div>
                                        </MenuItem>
                                        <MenuItem value={5} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-red-500 text-white rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faClockFour} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Tiempo Muerto
                                                </div>
                                            </div>
                                        </MenuItem>
                                        <MenuItem value={6} >
                                            <div className='flex flex-row items-center gap-2'>
                                                <div>
                                                    <div className='bg-gray-500 text-white rounded-lg w-7 h-7 flex flex-row items-center justify-center'>
                                                        <FontAwesomeIcon icon={faInfoCircle} />
                                                    </div>
                                                </div>
                                                <div>
                                                    Otros
                                                </div>
                                            </div>
                                        </MenuItem>
                                    </Select>
                                </>
                            )}>

                        </Controller>
                    </div>
                </div>
                <div className='grid grid-cols-2 gap-2'>
                    <div>
                        Hora de inicio
                        <div className='pt-2 w-full'>
                            <Controller name='Start'
                                control={control}
                                rules={{ required: true }}
                                render={({ field }) => (
                                    <OutlinedInput type='Time' {...field} sx={{
                                        width: "100%"
                                    }} />)} />
                        </div>
                    </div>
                    <div>
                        Hora de inicio
                        <div className='pt-2'>
                            <Controller name='End'
                                control={control}
                                rules={{ required: true }}
                                render={({ field }) => (
                                    <OutlinedInput {...field} type='Time' sx={{
                                        width: "100%"
                                    }} />)} />
                        </div>
                    </div>
                </div>
                <div className='py-4'>
                    <div>
                        Descripcion
                        <div>
                            <Controller name='Description'
                                control={control}
                                rules={{ required: true }}
                                render={({ field }) => (<OutlinedInput {...field} type='text' sx={{
                                    width: "100%"
                                }} />)} />

                        </div>
                    </div>

                </div>
                <div className='grid grid-cols-3 gap-2'>
                    <button onClick={() => { setShowModal(false) }} className='bg-gray-200 text-black p-2 rounded-lg'>
                        <FontAwesomeIcon icon={faCancel} />
                        Cancelar
                    </button>
                    <button onClick={handleDeleteEvents} className='bg-red-500 text-white p-2 rounded-lg'>
                        <FontAwesomeIcon icon={faCancel} />
                        Eliminar
                    </button>
                    <button type='submit' className='bg-green-700 text-white p-2 rounded-lg'>
                        <FontAwesomeIcon icon={faSave} />
                        Guardar
                    </button>
                </div>
            </form>
        </div>
    )
}
