const { z } = require("zod");

const addToCartSchema = z.object({
    productId: z
        .string({ required_error: "Product id is required" })
        .min(1, "Product id is required"),

    quantity: z.coerce
        .number({ invalid_type_error: "Quantity must be a number" })
        .int("Quantity must be an integer")
        .min(1, "Quantity must be at least 1")
        .max(100, "Quantity is too large")
        .default(1),
});

const updateCartItemSchema = z.object({
    quantity: z.coerce
        .number({
            required_error: "Quantity is required",
            invalid_type_error: "Quantity must be a number",
        })
        .int("Quantity must be an integer")
        .min(1, "Quantity must be at least 1")
        .max(100, "Quantity cannot exceed 100"),
});

module.exports = { addToCartSchema, updateCartItemSchema };
