import z from "zod";
export const UrsRequestScannSendSchema = z.object({
    Process: z.number(),
    Box: z.string(),
});
