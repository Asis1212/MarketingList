import { z } from 'zod'

export const addProductSchema = z.object({
  name: z.string().min(1, 'שם המוצר נדרש').max(200),
  categoryId: z.number().int().positive().nullable(),
  quantity: z.number().int().min(1, 'כמות מינימלית היא 1').max(999),
})

export const updateProductSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  quantity: z.number().int().min(1).max(999).optional(),
})

export const setStatusSchema = z.object({
  id: z.number().int().positive(),
  value: z.boolean(),
})

export const deleteProductSchema = z.object({
  id: z.number().int().positive(),
})

export const completePurchaseSchema = z.object({
  totalAmount: z.number().min(0).nullable().optional(),
  store: z.string().max(100).nullable().optional(),
  prices: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        unitPrice: z.number().min(0),
      })
    )
    .optional(),
})

export const getPurchaseHistorySchema = z.object({
  page: z.number().int().min(1).default(1),
})

export const getPurchaseByIdSchema = z.object({
  id: z.number().int().positive(),
})

export const copyPurchaseToListSchema = z.object({
  id: z.number().int().positive(),
})

export const updatePurchaseSchema = z.object({
  id: z.number().int().positive(),
  store: z.string().max(100).nullable().optional(),
  totalAmount: z.number().min(0).nullable().optional(),
  itemPrices: z
    .array(
      z.object({
        purchaseItemId: z.number().int().positive(),
        unitPrice: z.number().min(0).nullable(),
      })
    )
    .optional(),
})

export const deletePurchaseSchema = z.object({
  id: z.number().int().positive(),
})

export const getProductSuggestionsSchema = z.object({
  query: z.string().max(200),
})

export const getSpendingSummarySchema = z.object({
  months: z.number().int().min(1).max(24).default(6),
})

export type AddProductInput = z.infer<typeof addProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
export type CompletePurchaseInput = z.infer<typeof completePurchaseSchema>
