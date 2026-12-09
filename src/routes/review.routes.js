const express = require("express");

const {
    createReview,
    getProductReviews,
} = require("../controllers/review.controller");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { createReviewSchema } = require("../validators/review.validator");

// mergeParams: true se :productId parent route se mil jata hai
const router = express.Router({ mergeParams: true });

router.get("/", getProductReviews);
router.post("/", protect, validate(createReviewSchema), createReview);

// TODO: R2 me PUT /api/reviews/:id aur DELETE /api/reviews/:id (alag router)

module.exports = router;