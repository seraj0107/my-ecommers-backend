const crypto = require("crypto");
const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const ORDER_STATUSES = ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"];

// order laao aur check karo ki wo isi user ka hai
// na mile ya kisi aur ka ho, dono me ek hi 404
const getOwnOrder = async (id, userId) => {
    const order = await prisma.order.findUnique({
        where: { id },
        include: { items: true, payments: true },
    });

    if (!order || order.userId !== userId) {
        throw new AppError(404, "Order not found");
    }

    return order;
};

exports.createOrder = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { addressId, paymentMethod } = req.body;

    // 1. cart (items aur product ke saath)
    const cart = await prisma.cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true } } },
    });
    if (!cart || cart.items.length === 0) {
        throw new AppError(400, "Cart is empty");
    }

    // 2. delivery address: body wala (ownership check ke saath) ya default
    let address;
    if (addressId) {
        address = await prisma.address.findUnique({ where: { id: addressId } });
        if (!address || address.userId !== userId) {
            throw new AppError(404, "Address not found");
        }
    } else {
        address = await prisma.address.findFirst({
            where: { userId, isDefault: true },
        });
        if (!address) {
            throw new AppError(400, "Please add a delivery address first");
        }
    }

    // 3. stock pehle check, taaki saaf message mile
    for (const item of cart.items) {
        const { name, stock } = item.product;
        if (item.quantity > stock) {
            throw new AppError(
                400,
                stock === 0
                    ? `${name} is out of stock`
                    : `Only ${stock} of ${name} in stock`,
            );
        }
    }

    // 4. total server pe, price DB se (client se kabhi nahi)
    // TODO: Decimal ko Number me badalne se rounding ka chhota risk hai,
    // baad me paise (integer) me kaam karenge
    const rawTotal = cart.items.reduce(
        (sum, item) => sum + Number(item.product.price) * item.quantity,
        0,
    );
    const total = Number(rawTotal.toFixed(2));

    // address ki copy, baad me user address badle to order ka address na badle
    const shippingAddress = {
        fullName: address.fullName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2 || null,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
    };

    // 5. ye sab ek saath ya kuch nahi
    const order = await prisma.$transaction(async (tx) => {
        for (const item of cart.items) {
            // stock tabhi ghatega jab abhi bhi kaafi ho (race condition se bachav)
            const result = await tx.product.updateMany({
                where: {
                    id: item.productId,
                    stock: { gte: item.quantity },
                },
                data: { stock: { decrement: item.quantity } },
            });

            // throw karne se poora transaction rollback ho jata hai
            if (result.count === 0) {
                throw new AppError(
                    409,
                    `${item.product.name} just went out of stock`,
                );
            }
        }

        const created = await tx.order.create({
            data: {
                userId,
                total,
                shippingAddress,
                paymentMethod,
                items: {
                    create: cart.items.map((item) => ({
                        productId: item.productId,
                        name: item.product.name,
                        quantity: item.quantity,
                        price: item.product.price,
                    })),
                },
                // order ke saath hi payment row, dono ek transaction me
                payments: {
                    create: {
                        amount: total,
                        // COD me method abhi se pata hai, online me customer pay karte waqt chunega
                        method: paymentMethod === "COD" ? "COD" : null,
                        status: "PENDING",
                    },
                },
            },
            include: { items: true, payments: true },
        });

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

        return created;
    });

    res.status(201).json({ success: true, order });
});

exports.getMyOrders = asyncHandler(async (req, res) => {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
    const { status } = req.query;

    // hamesha sirf logged-in user ke orders
    const where = { userId: req.user.id };

    if (status) {
        if (!ORDER_STATUSES.includes(status)) {
            throw new AppError(400, "Invalid status");
        }
        where.status = status;
    }

    const [total, orders] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * limit,
            take: limit,
            include: { items: true, payments: true },
        }),
    ]);

    res.json({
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

exports.getMyOrder = asyncHandler(async (req, res) => {
    const order = await getOwnOrder(req.params.id, req.user.id);

    res.json({ success: true, order });
});

exports.cancelOrder = asyncHandler(async (req, res) => {
    const existing = await getOwnOrder(req.params.id, req.user.id);

    // customer sirf pending order cancel kar sakta hai
    if (existing.status !== "PENDING") {
        throw new AppError(400, "Only pending orders can be cancelled");
    }

    const order = await prisma.$transaction(async (tx) => {
        // status: "PENDING" ki shart se do cancel request ek saath aayein
        // to sirf ek hi chalegi, stock do baar wapas nahi judega
        const result = await tx.order.updateMany({
            where: { id: existing.id, status: "PENDING" },
            data: { status: "CANCELLED" },
        });

        if (result.count === 0) {
            throw new AppError(409, "Order is already processed");
        }

        // stock wapas jodo
        for (const item of existing.items) {
            await tx.product.update({
                where: { id: item.productId },
                data: { stock: { increment: item.quantity } },
            });
        }

        // cancel hone par pending payment ko FAILED kar do
        await tx.payment.updateMany({
            where: { orderId: existing.id, status: "PENDING" },
            data: { status: "FAILED" },
        });

        return tx.order.findUnique({
            where: { id: existing.id },
            include: { items: true, payments: true },
        });
    });

    res.json({ success: true, order });
});

// TODO: real gateway (Razorpay, Stripe...) aane par ye endpoint hata dena.
// Tab sirf gateway ka webhook payment ko SUCCESS karega, customer khud nahi
exports.payOrder = asyncHandler(async (req, res) => {
    // dummy payment sirf development me, warna koi bhi order PAID kar dega
    if (process.env.ENABLE_DUMMY_PAYMENT !== "true") {
        throw new AppError(403, "Dummy payment is disabled");
    }

    const { method, simulate } = req.body;
    const existing = await getOwnOrder(req.params.id, req.user.id);

    if (existing.paymentMethod !== "ONLINE") {
        throw new AppError(400, "This order is cash on delivery");
    }

    if (existing.status !== "PENDING") {
        throw new AppError(400, "Order is not awaiting payment");
    }

    const pending = existing.payments.find((p) => p.status === "PENDING");
    if (!pending) {
        throw new AppError(400, "No pending payment found");
    }

    const success = simulate !== "fail";

    const order = await prisma.$transaction(async (tx) => {
        // status: "PENDING" ki shart se do pay request ek saath aayein
        // to sirf ek hi chalegi
        const paymentResult = await tx.payment.updateMany({
            where: { id: pending.id, status: "PENDING" },
            data: success
                ? {
                      status: "SUCCESS",
                      method,
                      transactionId: `DUMMY-${crypto.randomUUID()}`,
                  }
                : { status: "FAILED", method },
        });

        if (paymentResult.count === 0) {
            throw new AppError(409, "Payment already processed");
        }

        if (success) {
            const orderResult = await tx.order.updateMany({
                where: { id: existing.id, status: "PENDING" },
                data: { status: "PAID" },
            });

            if (orderResult.count === 0) {
                throw new AppError(409, "Order is already processed");
            }
        } else {
            // fail hone par naya pending payment, customer dobara try kar sake
            await tx.payment.create({
                data: {
                    orderId: existing.id,
                    amount: pending.amount,
                    status: "PENDING",
                },
            });
        }

        return tx.order.findUnique({
            where: { id: existing.id },
            include: { items: true, payments: true },
        });
    });

    // transaction commit ho chuka hai (FAILED row aur naya PENDING row save hain)
    if (!success) {
        throw new AppError(402, "Payment failed. Please try again");
    }

    res.json({ success: true, message: "Payment successful", order });
});
