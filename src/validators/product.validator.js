const { z } = require("zod");

const createProductSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Product name must be at least 2 characters"),
  description: z.string().trim().optional(),
  price: z.coerce
    .number({ invalid_type_error: "Price must be a number" })
    .positive("Price must be greater than 0"),
  stock: z.coerce
    .number({ invalid_type_error: "Stock must be a number" })
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative")
    .default(0),
  categoryId: z
    .string({ required_error: "Category ID is required" })
    .min(1, "Category ID is required"),
});

// update me saare fields optional, sirf jo bheje wahi badlenge
const updateProductSchema = createProductSchema.partial();

module.exports = { createProductSchema, updateProductSchema };