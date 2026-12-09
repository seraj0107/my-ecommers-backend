const express = require("express");

const {
    getCart,
    addItem,
    updateItem,
    removeItem,
    clearCart,
} = require("../controllers/cart.controller");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
    addToCartSchema,
    updateCartItemSchema,
} = require("../validators/cart.validator");

const router = express.Router();

router.use(protect);

router.get("/", getCart);
router.post("/items", validate(addToCartSchema), addItem);
router.put("/items/:itemId", validate(updateCartItemSchema), updateItem);
router.delete("/items/:itemId", removeItem);
router.delete("/", clearCart);

module.exports = router;
