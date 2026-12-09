const { z } = require("zod");

const createOrderSchema = z.object({
    // addressId na ho to default address lagega
    addressId: z
        .string({ invalid_type_error: "Address id must be a string" })
        .min(1, "Address id is required")
        .optional(),

    // UPI, card jaise online options checkout me nahi, pay karte waqt chune jate hain
    paymentMethod: z.enum(["COD", "ONLINE"], {
        errorMap: () => ({ message: "Payment method must be COD or ONLINE" }),
    }),
});

const payOrderSchema = z.object({
    method: z.enum(["UPI", "CARD", "NETBANKING", "WALLET"], {
        errorMap: () => ({
            message: "Method must be UPI, CARD, NETBANKING or WALLET",
        }),
    }),

    // TODO: sirf testing ke liye. Real gateway aane par ye field hat jayegi
    simulate: z
        .enum(["success", "fail"], {
            errorMap: () => ({ message: "Simulate must be success or fail" }),
        })
        .optional(),
});

module.exports = { createOrderSchema, payOrderSchema };