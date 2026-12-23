import z from "zod";
export const HourByHourEventsSchema = z.object({
    Type: z.number(),
    Start: z.string(),
    End: z.string(),
    Description: z.string()
});
