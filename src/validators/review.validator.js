const { z } = require("zod");

const createReviewSchema = z.object({
    rating: z.coerce
        .number({ message: "Rating must be a number" })
        .int("Rating must be a whole number")
        .min(1, "Rating must be at least 1")
        .max(5, "Rating cannot be more than 5"),

    comment: z
        .string({ message: "Comment must be text" })
        .trim()
        .max(1000, "Comment cannot exceed 1000 characters")
        .optional(),
});


const updateReviewSchema = createReviewSchema.partial();

module.exports = { createReviewSchema, updateReviewSchema };
