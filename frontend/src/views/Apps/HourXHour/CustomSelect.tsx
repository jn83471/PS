import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select from "@mui/material/Select";
import { HourByHourselectStyles } from "./HourByHourStyles";
import MenuItem from "@mui/material/MenuItem";

interface CustomSelectProps<T extends string | number> {
    label: string;
    value: T;
    onChange: (value: T) => void;
    disabled?: boolean;
    options: {
        label: string;
        value: T;
    }[];
}

export const CustomSelect = <T extends string | number,>({
    label,
    value,
    onChange,
    disabled,
    options
}: CustomSelectProps<T>) => (
    <FormControl className="flex-1" fullWidth>
        <InputLabel>{label}</InputLabel>
        <Select<T>
        disabled={disabled}
            label={label}
            value={value}
            sx={HourByHourselectStyles}
            onChange={(e) => onChange(e.target.value)}
        >
            {options.map(option => (
                <MenuItem
                    key={option.value}
                    value={option.value}
                >
                    {option.label}
                </MenuItem>
            ))}
        </Select>
    </FormControl>
);