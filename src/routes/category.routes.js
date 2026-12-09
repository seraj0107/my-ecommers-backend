const express = require("express");
const {
    getCategories,
    getCategory,
    createCategory,
    updateCategory,
    deleteCategory,
} = require("../controllers/category.controller");

const { protect, restrictTo } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { uploadCategory } = require("../middleware/upload");

const {
    createCategorySchema,
    updateCategorySchema,
} = require("../validators/category.validator");

const router = express.Router();

router.get("/", getCategories);
router.get("/:id", getCategory);
router.post(
    "/",
    protect,
    restrictTo("ADMIN", "SUPER_ADMIN"),
    uploadCategory.single("image"),
    validate(createCategorySchema),
    createCategory,
);
router.put(
    "/:id",
    protect,
    restrictTo("ADMIN", "SUPER_ADMIN"),
    uploadCategory.single("image"),
    validate(updateCategorySchema),
    updateCategory,
);
router.delete(
    "/:id",
    protect,
    restrictTo("ADMIN", "SUPER_ADMIN"),
    deleteCategory,
);

module.exports = router;
