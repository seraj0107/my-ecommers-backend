const express = require("express");
const {
    getUsers,
    createAdmin,
    updateUserRole,
    updateUserStatus,
    getAllOrders,
    getOrderById,
    updateOrderStatus,
} = require("../controllers/admin.controller");
const { protect, restrictTo } = require("../middleware/auth");
const validate = require("../middleware/validate");

const {
    createAdminSchema,
    updateRoleSchema,
    updateStatusSchema,

    updateOrderStatusSchema,
} = require("../validators/admin.validator");

const router = express.Router();

router.use(protect, restrictTo("ADMIN", "SUPER_ADMIN"));
router.get("/users", getUsers);

// only super admin can create the new admin
router.post(
    "/users",
    restrictTo("SUPER_ADMIN"),
    validate(createAdminSchema),
    createAdmin,
);
router.patch(
    "/users/:id/role",
    restrictTo("SUPER_ADMIN"),
    validate(updateRoleSchema),
    updateUserRole,
);

router.patch(
    "/users/:id/status",
    validate(updateStatusSchema),
    updateUserStatus,
);

router.get("/orders", getAllOrders);
router.get("/orders/:id", getOrderById);
router.patch(
    "/orders/:id/status",
    validate(updateOrderStatusSchema),
    updateOrderStatus,
);

module.exports = router;
