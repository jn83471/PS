import z from "zod";
export const HourByHourSchema = z.object({
    Machine: z.number(),
    Shift: z.number(),
    Plan: z.number()
});
