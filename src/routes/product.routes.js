const express = require("express");

const {
    createProduct,
    getProducts,
    getProduct,
    updateProduct,
} = require("../controllers/product.controller");
const { protect, restrictTo } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { uploadProduct } = require("../middleware/upload");
const {
    createProductSchema,
    updateProductSchema,
} = require("../validators/product.validator");

const router = express.Router();

// public
router.get("/", getProducts);
router.get("/:id", getProduct);

// admin only
router.post(
    "/",
    protect,
    restrictTo("ADMIN", "SUPER_ADMIN"),
    uploadProduct.array("images", 5),
    validate(createProductSchema),
    createProduct,
);

router.put(
    "/:id",
    protect,
    restrictTo("ADMIN", "SUPER_ADMIN"),
    uploadProduct.array("images", 5),
    validate(updateProductSchema),
    updateProduct,
);

router.delete("/:id", protect, restrictTo("ADMIN", "SUPER_ADMIN"));

module.exports = router;
