import z from "zod";
export const UsrRequestProductFormSchema = z.object({
    CodesId: z.number(),
    PartNumber: z.string(),
    CustomerPartNumber: z.string(),
    Customer: z.string(),
    UrsPriorityId: z.number(),
    Qty: z.number(),
    ProposedDate: z.string(),
    PlantId: z.number(),
    motive: z.string()
});
