const start = new Date('2026-10-06 07:00');
const end = new Date('2026-10-07 06:00');
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from '@fullcalendar/react/interaction'; // for selectable
import Typography from '@mui/material/Typography';
import '@fullcalendar/react/skeleton.css'; // ALWAYS NEED SKELETON
import '@fullcalendar/react/themes/forma/theme.css'; // YOUR THEME
import '@fullcalendar/react/themes/forma/palettes/purple.css'; // YOUR THEME'S PALETTE
import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { useAuthWithApps } from '../../../../hook/useAuth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBroom, faCalendar, faCancel, faClock, faClockFour, faCoffee, faCookie, faInfo, faInfoCircle, faSave, faUserGroup } from '@fortawesome/free-solid-svg-icons';
import { GetMachines } from '../../../../api/MachineApis';
import { useMutation, useQuery } from '@tanstack/react-query';
import Select from '@mui/material/Select';
import OutlinedInput from '@mui/material/OutlinedInput';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import TextField from '@mui/material/TextField';
import type { HourByHourEventsForm } from '../../../../types/HourByHour/HourByHourEventsSchema';
import { Controller, useForm } from 'react-hook-form';
import { HourByHourGetTime, HourByHourSendEvents, HourByHourUpdateEvents } from '../../../../api/Apps/HourByHour/HourByHourApi';
import { toast } from 'react-toastify';
import { HourByHourLineModal } from '../../../../components/Apps/HourByHour/HourByHourLineModal';
import { HourByHourLineEditModal } from '../../../../components/Apps/HourByHour/HourByHourLineEditModal';
import Highcharts from 'highcharts';
import { HighchartsReact } from 'highcharts-react-official';


export const HXHLine = () => {
    const auth = useAuthWithApps()

    const { data, isError, isLoading, error } = useQuery({
        queryKey: ['Machine'],
        queryFn: GetMachines,
        retry: false
    })
    const [machine, setMachine] = useState<number>(0)
    const [selectedEvent, setSelectedEvent] = useState(null)

    const Event = useQuery({
        queryKey: ['HourByHourEvents', machine],
        queryFn: () => HourByHourGetTime(machine),
        enabled: machine != 0,
        retry: false,
    })

    const events = useMemo((x) => {
        let dt = []
        if (Event.isLoading) {
            return []
        }
        dt = Event?.data?.map(x => {
            return {

                id: x.id,
                title: x.Description,
                type: x.Type,
                daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
                startTime: x.Start.split('T')[1].substring(0, 5),
                endTime: x.End.split('T')[1].substring(0, 5)
            }
        })
        return dt ?? []
    }, [Event])



    const [showModal, setShowModal] = useState<number>(0)

    const typeColors = {
        1: ['bg-yellow-500', faCookie, 'Desayuno'], // Desayuno
        2: ['bg-purple-500', faCoffee, 'Comida'], // Comida
        3: ['bg-blue-500', faBroom, 'Limpieza'],   // Limpieza
        4: ['bg-green-500', faUserGroup, 'Junta/Reunion'],  // Junta/Reunion
        5: ['bg-red-500', faClockFour, 'Tiempo Muerto'],    // Tiempo Muerto
        6: ['bg-gray-500', faInfoCircle, 'Otros']    // Otros
    };
    const initialValues: HourByHourEventsForm = {
        Type: 0,
        Start: '',
        End: '',
        Description: ''
    }
    const { register, handleSubmit, formState: { errors }, control, setValue } = useForm<HourByHourEventsForm>({ defaultValues: initialValues })


    const dt = useMemo(() => {
        const hours = Array.from({ length: 24 }, (_, i) => ({
            hour: i,
            used: new Set<number>(),
        }));

        events?.forEach((event) => {
            if (event.start && event.end) {

                const start = new Date(event.start);
                const end = new Date(event.end);

                const current = new Date(start);

                while (current < end) {
                    hours[current.getHours()].used.add(
                        current.getMinutes()
                    );

                    current.setMinutes(
                        current.getMinutes() + 1
                    );
                }
            }

            // Evento recurrente
            else if (event.startTime && event.endTime) {

                const [startHour, startMinute] =
                    event.startTime.split(":").map(Number);

                const [endHour, endMinute] =
                    event.endTime.split(":").map(Number);

                const current = new Date();
                current.setHours(startHour, startMinute, 0, 0);

                const end = new Date();
                end.setHours(endHour, endMinute, 0, 0);

                while (current < end) {
                    hours[current.getHours()].used.add(
                        current.getMinutes()
                    );

                    current.setMinutes(
                        current.getMinutes() + 1
                    );
                }
            }
        });

        return hours.map((hour) => ({
            hour: hour.hour,
            available: 60 - hour.used.size,
            occupied: hour.used.size,
        }));
    }, [events, Event.data])
    const { mutate } = useMutation({
        mutationFn: HourByHourUpdateEvents,
        onError: (error) => {
            toast.error(error.message)
        },
        onSuccess: (data) => {
            toast.success(data)
            Event.refetch()
            setShowModal(0)
        }
    })

    const handleDateClick = (info) => {
        setValue("Start", new Date(info.dateStr).toLocaleDateString('es-MX', {
            timeZone: "UTC",
            day: '2-digit',
            month: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            hour12: false,
            minute: '2-digit'
        }).split(" ")[1])
        const endDate = new Date(info.dateStr);
        endDate.setMinutes(endDate.getMinutes() + 30);
        setValue("End", endDate.toLocaleTimeString("es-MX", {
            timeZone: "UTC",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
        }))
        setShowModal(1)
    };
    const handleOpenModalEdit = (info) => {
        setSelectedEvent(events?.map(x => {
            if (x.id == info.event._def.publicId) {
                return {
                    "id": x.id,
                    "type": x.type,
                    "title": x.title,
                    "start": dayjs(info.event.start)
                        .tz("UTC")
                        .format("YYYY-MM-DD HH:mm:ss"),
                    "end": dayjs(info.event.end)
                        .tz("UTC")
                        .format("YYYY-MM-DD HH:mm:ss")
                }
            }
            return x
        }

        ).find(x => x.id == info.event._def.publicId))
        setShowModal(2)
    }
    const handleClickEvent = (info) => {

        const d = events?.map(x => {
            if (x.id == info.event._def.publicId) {
                return {
                    "id": x.id,
                    "type": x.type,
                    "title": x.title,
                    "start": dayjs(info.event.start)
                        .tz("UTC")
                        .format("YYYY-MM-DD HH:mm:ss"),
                    "end": dayjs(info.event.end)
                        .tz("UTC")
                        .format("YYYY-MM-DD HH:mm:ss")
                }
            }
            return x
        }

        ).find(x => x.id == info.event._def.publicId)
        const dt = {
            formData: {
                Type: d.type,
                Start: d.start,
                End: d.end,
                Description: d.title
            },
            idMachine: machine,
            idEvent: d.id
        }
        mutate(dt)
        //setEvents(d)
    }


    const options: Highcharts.Options = useMemo<Highcharts.Options>(() => {
        return {
            overflow: 'visible',
            chart: {
                type: 'pie',
                backgroundColor: "transparent",
                height: 200,
                style: {
                    overflow: 'visible'
                }
            },

            title: {
                text: 'Avance de escaneo',
                style: {
                    color: "white"
                }
            },

            tooltip: {
                valueSuffix: ''
            },

            series: [{
                name: 'Allocation',
                borderRadius: 0, // Rounded slice corners
                borderWidth: 0,
                innerSize: '80%', // Turning the pie into a donut
                // We can show multiple data labels per point
                dataLabels: [{
                    format: '{point.name}'
                }, {
                    format: '{point.percentage:.0f}%',
                    distance: '-15%', // Placing the label inside
                    backgroundColor: 'contrast',
                    style: {
                        textOutline: 'none'
                    }
                }],
                data: [
                    ['TP', 72],
                    ['TM', 28],

                ]
            }]
        }}, [dt]);


    return (
        < div
            className='p-2 border rounded-lg'

        >
            <div className='flex flex-row'>
                <div className='p-2 flex-1'>
                    <div className="font-bold text-2xl">
                        Configuración de Tiempos
                    </div>

                    <Typography color="text.secondary">
                        Desayunos, comidas, limpiezas y tiempos muertos
                    </Typography>
                </div>
                <div className='w-[200px]'>
                    <Select
                        labelId="demo-multiple-name-label"
                        id="demo-multiple-name"
                        value={machine}
                        style={{
                            width: "100%"
                        }}
                        onChange={(e) => {
                            setMachine(e.target.value)
                        }
                            //handleChangePlant
                        }
                    >
                        {(data ?? [])?.map((machine) => (
                            <MenuItem
                                key={machine.id}
                                value={machine.id}
                            //style={getStyles(name, personName, theme)}
                            >
                                {machine.machineCode}
                            </MenuItem>
                        ))}
                    </Select>
                </div>
            </div>


            <div className='flex flex-row'>
                <FullCalendar
                    plugins={[timeGridPlugin, interactionPlugin]}
                    timeZone="UTC"
                    initialView="timeGridDay"
                    className='mycalendar flex-1'
                    headerToolbar={false}
                    dayHeaders={false}
                    allDaySlot={false}
                    duration={'00:15:00'}
                    slotDuration={'00:10:00'}
                    snapDuration="00:10:00"
                    slotMinTime="07:00:00"
                    slotMaxTime="31:00:00"
                    height={"calc(100vh-150px)"}
                    dateClick={handleDateClick}
                    eventClick={handleOpenModalEdit}
                    editable={true}

                    eventDrop={handleClickEvent}
                    eventDurationEditable={true}
                    eventResizableFromStart={true}
                    events={events}
                    slotEventOverlap={false}
                    eventMaxStack={5}
                    eventContent={(arg) => (
                        <div className={`${typeColors[arg.event.extendedProps.type][0] || 'bg-gray-500'} text-white p-2 absolute h-full w-full top-0 left-0`}>
                            <div className='flex flex-row items-center gap-2 text-2xl'>
                                <FontAwesomeIcon icon={typeColors[arg.event.extendedProps.type][1]} className='' />
                                <div>
                                    {typeColors[arg.event.extendedProps.type][2]}
                                </div>
                            </div>
                            <div className='flex flex-row items-center gap-1 py-2'>
                                <FontAwesomeIcon icon={faClock} className='text-xl' />
                                <strong>{arg.timeText}</strong>
                                {arg.event.title}
                            </div>
                        </div>



                    )}
                />
                <div className='w-[450px] flex flex-col gap-4 max-h-[calc(100vh-150px)] overflow-y-auto'>
                    <div className='font-bold text-xl'>
                        Resumen del turno
                    </div>
                    <HighchartsReact highcharts={Highcharts} options={options} />
                    <div className='grid grid-cols-2 gap-2'>
                        <div className='bg-gray-100 rounded-lg flex flex-row items-center'>
                            <div className='m-2 p-2 bg-red-200/50 rounded-full'>
                                <FontAwesomeIcon icon={faClock} className='text-2xl text-red-500' />
                            </div>
                            <div>
                                <div className='text-sm'>
                                    Tiempo de descanso
                                </div>
                                <div className='font-bold'>
                                    {dt.reduce((acum, item) => acum += item.occupied, 0)} min
                                </div>
                            </div>
                        </div>
                        <div className='bg-gray-100 rounded-lg flex flex-row items-center'>
                            <div className='m-2 p-2 bg-gray-200 rounded-full'>
                                <FontAwesomeIcon icon={faCalendar} className='text-2xl text-gray-700' />
                            </div>
                            <div>
                                <div className='text-sm'>
                                    Eventos
                                </div>
                                <div className='font-bold'>
                                    {events?.length}
                                </div>
                            </div>
                        </div>
                    </div>
                    {Array.from({ length: 24 }).map((_, index) => (
                        <div key={`Hours${index}`} className='border border-gray-200 px-2 py-4 rounded-lg flex flex-row items-center gap-2'>
                            <div className='flex flex-row items-center gap-2'>
                                <div>
                                    <FontAwesomeIcon icon={faClock}
                                        className='text-orange-500' />
                                </div>
                                <div>

                                    <div>
                                        {(index + 7 >= 24) ? index - 17 : index + 7}:00 - {(index + 7 >= 23) ? index - 16 : index + 8}:00
                                    </div>
                                </div>
                            </div>
                            {/*<div className='text-right text-sm text-gray-500 py-2'>
                                <span className='text-lg text-black font-bold'>
                                    {dt.find(x => x.hour == ((index + 7 >= 24) ? index - 17 : index + 7)).available}/60
                                </span>
                                <span>
                                    min
                                </span>

                            </div>*/}
                            <div className='flex-1'>
                                <div className='w-full  bg-gray-200 rounded-xl relative overflow-hidden'>
                                    <div style={{
                                        width: `${(dt.find(x => x.hour == ((index + 7 >= 24) ? index - 17 : index + 7)).available / 60) * 100}%`
                                    }} className='min-h-[.4rem] bg-green-500 '>

                                    </div>
                                </div>
                            </div>
                            <div className={`${dt.find(x => x.hour == ((index + 7 >= 24) ? index - 17 : index + 7)).available <= 30 ? " text-orange-500" : " text-black"}`}>
                                {dt.find(x => x.hour == ((index + 7 >= 24) ? index - 17 : index + 7)).available} min
                            </div>
                            <div>
                                {dt.find(x => x.hour == ((index + 7 >= 24) ? index - 17 : index + 7)).available}/60
                            </div>

                        </div>
                    ))}
                </div>
            </div>
            {showModal == 1 && <HourByHourLineModal handleSubmit={handleSubmit} machine={machine} setShowModal={setShowModal} refetch={Event.refetch} control={control} />}
            {showModal == 2 && <HourByHourLineEditModal selectedEvent={selectedEvent} handleSubmit={handleSubmit} machine={machine} setShowModal={setShowModal} refetch={Event.refetch} control={control} />}
        </div >
    );
}
