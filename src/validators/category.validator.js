const { z } = require("zod");

const createCategorySchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Category name must be at least 2 characters"),
});

// update me bhi sirf name badalta hai, isliye wahi schema reuse
const updateCategorySchema = createCategorySchema;

module.exports = { createCategorySchema, updateCategorySchema };