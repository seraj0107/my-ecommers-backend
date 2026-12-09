const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const ROLES = ["CUSTOMER", "ADMIN", "SUPER_ADMIN"];
const ORDER_STATUSES = ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"];

// kaun sa status kahan jaa sakta hai, payment method ke hisaab se
// PAID admin set nahi karta, wo payment se aata hai

const ALLOWED_TRANSITIONS = {
    COD: {
        PENDING: ["SHIPPED", "CANCELLED"],
        SHIPPED: ["DELIVERED"],
        DELIVERED: [],
        CANCELLED: [],
    },
    ONLINE: {
        PENDING: ["CANCELLED"],
        PAID: ["SHIPPED", "CANCELLED"],
        SHIPPED: ["DELIVERED"],
        DELIVERED: [],
        CANCELLED: [],
    },
};

exports.getUsers = asyncHandler(async (req, res) => {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);

    const search =
        typeof req.query.search === "string" ? req.query.search.trim() : "";
    const { role } = req.query;

    const where = {};

    if (req.user.role === "ADMIN") {
        // admin sirf customers dekh sakta hai, query ka role ignore
        where.role = "CUSTOMER";
    } else if (role) {
        // super admin role se filter kar sakta hai
        if (!ROLES.includes(role)) throw new AppError(400, "Invalid role");
        where.role = role;
    }

    if (search) {
        where.OR = [
            { name: { contains: search } },
            { email: { contains: search } },
        ];
    }

    const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * limit,
            take: limit,
            // select: password hash kabhi response me nahi jayega
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isActive: true,
                createdAt: true,
                _count: { select: { orders: true } },
            },
        }),
    ]);

    res.json({
        success: true,
        users,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    });
});

exports.createAdmin = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError(409, "Email already registered");

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        // role body se nahi aata, hamesha code se ADMIN
        data: { name, email, password: hashed, role: "ADMIN" },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true,
        },
    });

    res.status(201).json({
        success: true,
        message: "Admin created successfully",
        user,
    });
});

exports.updateUserRole = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { id } });

    if (!existingUser) {
        throw new AppError(404, "User not found");
    }

    if (existingUser.role === "SUPER_ADMIN") {
        throw new AppError(403, "Super admin role cannot be changed");
    }

    if (existingUser.role === role) {
        throw new AppError(400, "User already has this role");
    }

    const user = await prisma.user.update({
        where: { id },
        data: { role },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true,
        },
    });

    res.status(200).json({ success: true, user });
});

exports.updateUserStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;

    const target = await prisma.user.findUnique({ where: { id } });

    if (!target) {
        throw new AppError(404, "User not found");
    }

    // koi khud ko block/unblock nahi kar sakta
    if (target.id === req.user.id) {
        throw new AppError(400, "You cannot change your own status");
    }

    // super admin ko koi block nahi kar sakta
    if (target.role === "SUPER_ADMIN") {
        throw new AppError(403, "Super admin cannot be blocked");
    }

    // admin sirf customers ko block/unblock kar sakta hai
    if (req.user.role === "ADMIN" && target.role !== "CUSTOMER") {
        throw new AppError(403, "Only super admin can block or unblock admins");
    }

    if (target.isActive === isActive) {
        throw new AppError(
            400,
            isActive ? "User is already active" : "User is already blocked",
        );
    }

    const user = await prisma.user.update({
        where: { id },
        data: { isActive },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
        },
    });

    res.status(200).json({ success: true, user });
});

exports.getAllOrders = asyncHandler(async (req, res) => {
    // pagination
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
    const skip = (page - 1) * limit;

    const { status, userId } = req.query;

    // admin ko sab orders dikhne chahiye, isliye userId ka lock nahi
    const where = {};

    if (status) {
        if (!ORDER_STATUSES.includes(status)) {
            throw new AppError(400, "Invalid status");
        }
        where.status = status;
    }

    if (userId) {
        where.userId = userId;
    }

    const [total, orders] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({
            where,
            include: {
                items: true,
                payments: true,
                // select: password hash kabhi response me nahi jayega
                user: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
    ]);

    res.status(200).json({
        success: true,
        orders,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    });
});

exports.getOrderById = asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
        where: { id: req.params.id },
        include: {
            items: true,
            payments: true,
            user: { select: { id: true, name: true, email: true } },
        },
    });

    // ownership check nahi, admin kisi ka bhi order dekh sakta hai
    if (!order) {
        throw new AppError(404, "Order not found");
    }

    res.status(200).json({ success: true, order });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;

    const existing = await prisma.order.findUnique({
        where: { id: req.params.id },
        include: { items: true },
    });
    if (!existing) throw new AppError(404, "Order not found");

    if (existing.status === status) {
        throw new AppError(400, `Order is already ${status}`);
    }

    // payment method aur abhi ke status se allowed steps
    const allowed =
        ALLOWED_TRANSITIONS[existing.paymentMethod]?.[existing.status] || [];

    if (!allowed.includes(status)) {
        throw new AppError(
            400,
            `Cannot change status from ${existing.status} to ${status}`,
        );
    }

    const order = await prisma.$transaction(async (tx) => {
        // status: existing.status ki shart se do admin ek saath badlein
        // to sirf ek hi chalega
        const result = await tx.order.updateMany({
            where: { id: existing.id, status: existing.status },
            data: { status },
        });

        if (result.count === 0) {
            throw new AppError(409, "Order status was changed by someone else");
        }

        if (status === "CANCELLED") {
            // stock wapas jodo
            for (const item of existing.items) {
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: { increment: item.quantity } },
                });
            }

            // jo payment pending thi wo FAILED
            await tx.payment.updateMany({
                where: { orderId: existing.id, status: "PENDING" },
                data: { status: "FAILED" },
            });

            // jo payment ho chuki thi wo REFUNDED
            // TODO: asli gateway me yahan gateway ka refund API call hoga,
            // abhi sirf DB me mark hota hai
            await tx.payment.updateMany({
                where: { orderId: existing.id, status: "SUCCESS" },
                data: { status: "REFUNDED" },
            });
        }

        // COD me cash delivery par milta hai, to payment ab SUCCESS
        if (status === "DELIVERED" && existing.paymentMethod === "COD") {
            await tx.payment.updateMany({
                where: { orderId: existing.id, status: "PENDING" },
                data: { status: "SUCCESS" },
            });
        }

        return tx.order.findUnique({
            where: { id: existing.id },
            include: {
                items: true,
                payments: true,
                user: { select: { id: true, name: true, email: true } },
            },
        });
    });

    res.json({ success: true, order });
});
