"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetTimeZone = exports.formatDateUTCFromDate = exports.formatDateUTC = exports.formatDateUTCDate = exports.formDateHours = exports.ConvertToUTC = void 0;
const dayjs_1 = __importDefault(require("dayjs"));
const utc_1 = __importDefault(require("dayjs/plugin/utc"));
const timezone_1 = __importDefault(require("dayjs/plugin/timezone"));
dayjs_1.default.extend(utc_1.default);
dayjs_1.default.extend(timezone_1.default);
const ConvertToUTC = (date, timeZone) => {
    const fechaUtc = dayjs_1.default
        .tz(date, timeZone)
        .utc()
        .toDate();
    return fechaUtc;
};
exports.ConvertToUTC = ConvertToUTC;
const formDateHours = (date, TimeZone, format12hours = true) => {
    const info = date.toLocaleDateString('es-MX', {
        timeZone: TimeZone,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: "2-digit",
        minute: "2-digit",
        hour12: format12hours,
    });
    if (format12hours) {
        const format = info.trim().substring(info.length - 11).replace(",", "").replace(".", "").toLocaleUpperCase();
        return format;
    }
    const format = info.trim().substring(info.length - 5).replace(",", "").replace(".", "").toLocaleUpperCase();
    return format;
};
exports.formDateHours = formDateHours;
const formatDateUTCDate = (date) => {
    console.log("date:-----------", date);
    const [year, month, day] = date.substring(0, 10).split('-').map(Number);
    return new Date(year, month - 1, day);
};
exports.formatDateUTCDate = formatDateUTCDate;
const formatDateUTC = (date) => {
    console.log("date:-----------", date);
    const [year, month, day] = date.substring(0, 10).split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-MX', {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
};
exports.formatDateUTC = formatDateUTC;
const formatDateUTCFromDate = (date) => {
    return date.toLocaleDateString('zh-Hans-CN', {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
};
exports.formatDateUTCFromDate = formatDateUTCFromDate;
const GetTimeZone = (timeZone) => {
    let TimeZoneString = '';
    switch (timeZone) {
        case 1:
            TimeZoneString = "America/Mazatlan";
            break;
        default:
            TimeZoneString = 'America/Ciudad_Juarez';
            break;
    }
    return TimeZoneString;
};
exports.GetTimeZone = GetTimeZone;
//# sourceMappingURL=GetTimeZone.js.map