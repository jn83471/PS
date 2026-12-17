import z from "zod";

export const UsrRequestProductFormSchema = z.object({
    CodesId: z.number(),
    PartNumber: z.string(),
    CustomerPartNumber: z.string(),
    Customer:z.string(),
    UrsPriorityId:z.number(),
    Qty:z.number(),
    ProposedDate: z.string(),
    PlantId: z.number(),
    motive: z.string()
})

export type UsrRequestProduct = z.infer<typeof UsrRequestProductFormSchema>

export type CreateUsrRequestProduct = Pick<
    UsrRequestProduct,
    'CodesId' | 'PartNumber' | 'CustomerPartNumber' | 'Customer' | 'UrsPriorityId' | 'motive'
> & {
    Qty: number | string
    PlantId?: number
}

export type UpdateUrsRequestProduct = Pick<UsrRequestProduct, 'ProposedDate'>

export type UpdateUrsMotive = Pick<UsrRequestProduct, 'UrsPriorityId'|'motive'> & {
    CodesId?: number
}