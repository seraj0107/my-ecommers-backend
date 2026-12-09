const express = require("express");

const {
    createOrder,
    getMyOrders,
    getMyOrder,
    cancelOrder,
    payOrder,
} = require("../controllers/order.controller");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
    createOrderSchema,
    payOrderSchema,
} = require("../validators/order.validator");

const router = express.Router();

// order ke saare routes pe login zaroori
router.use(protect);

router.post("/", validate(createOrderSchema), createOrder);
router.get("/", getMyOrders);
router.get("/:id", getMyOrder);
router.patch("/:id/cancel", cancelOrder);
router.post("/:id/pay", validate(payOrderSchema), payOrder);

module.exports = router;
