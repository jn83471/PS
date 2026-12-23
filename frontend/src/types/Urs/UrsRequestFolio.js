import z from "zod";
export const UrsRequestFolioSchema = z.object({
    motive: z.string(),
    Verify: z.number(),
    ProposedDate: z.string().datetime(),
    Hrs: z.string().datetime(),
    UrsPriorityId: z.number(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    files: z.array(z.instanceof(File)).optional()
});
