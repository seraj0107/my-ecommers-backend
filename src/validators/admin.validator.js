const { z } = require("zod");

const createAdminSchema = z.object({
    name: z
        .string({ message: "Name is required" })
        .trim()
        .min(2, "Name must be at least 2 characters"),

    email: z
        .string({ message: "Email is required" })
        .trim()
        .toLowerCase()
        .email("Please enter a valid email address"),

    password: z
        .string({ message: "Password is required" })
        .min(8, "Password must be at least 8 characters"),
});

const updateRoleSchema = z.object({
    role: z.enum(["ADMIN", "CUSTOMER"], {
        message: "Role must be ADMIN or CUSTOMER",
    }),
});

// user ko block / unblock karne ke liye
const updateStatusSchema = z.object({
    isActive: z.boolean({ message: "isActive must be true or false" }),
});

// order ka status badalne ke liye
// PAID yahan nahi hai, wo payment se aata hai
const updateOrderStatusSchema = z.object({
    status: z.enum(["SHIPPED", "DELIVERED", "CANCELLED"], {
        message: "Status must be SHIPPED, DELIVERED or CANCELLED",
    }),
});

module.exports = {
    createAdminSchema,
    updateRoleSchema,
    updateStatusSchema,
    updateOrderStatusSchema,
};