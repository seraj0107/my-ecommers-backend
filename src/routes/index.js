const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const categoryRoutes = require("./category.routes");
const productRoutes = require("./product.routes");
const adminRoutes = require("./admin.routes");
const cartRoutes = require("./cart.routes");
const addressRoutes = require("./address.routes");
const orderRoutes = require("./order.routes");
const reviewRoutes = require("./review.routes");
const reviewItemRoutes = require("./review-item.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/categories", categoryRoutes);
router.use("/products", productRoutes);
router.use("/products/:productId/reviews", reviewRoutes);
router.use("/admin", adminRoutes);
router.use("/cart", cartRoutes);
router.use("/addresses", addressRoutes);
router.use("/orders", orderRoutes);
router.use("/reviews", reviewItemRoutes);


module.exports = router;
