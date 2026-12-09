const { z } = require("zod");

const createAddressSchema = z.object({
    fullName: z
        .string({ required_error: "Full name is required" })
        .trim()
        .min(2, "Full name must be at least 2 characters"),

    phone: z
        .string({ required_error: "Phone is required" })
        .trim()
        .regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit phone number"),

    line1: z
        .string({ required_error: "Address line 1 is required" })
        .trim()
        .min(3, "Address line 1 must be at least 3 characters"),

    line2: z.string().trim().optional(),

    city: z
        .string({ required_error: "City is required" })
        .trim()
        .min(2, "City must be at least 2 characters"),

    state: z
        .string({ required_error: "State is required" })
        .trim()
        .min(2, "State must be at least 2 characters"),

    pincode: z
        .string({ required_error: "Pincode is required" })
        .trim()
        .regex(/^\d{6}$/, "Pincode must be 6 digits"),

    isDefault: z
        .boolean({ invalid_type_error: "isDefault must be true or false" })
        .optional(),
});

// update me saare fields optional
const updateAddressSchema = createAddressSchema.partial();

module.exports = { createAddressSchema, updateAddressSchema };