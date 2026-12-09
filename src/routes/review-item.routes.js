const express = require("express");

const {
    updateReview,
    deleteReview,
} = require("../controllers/review.controller");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { updateReviewSchema } = require("../validators/review.validator");

const router = express.Router();

// dono routes pe login zaroori
router.use(protect);

router.put("/:id", validate(updateReviewSchema), updateReview);
router.delete("/:id", deleteReview);

module.exports = router;