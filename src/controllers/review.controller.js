const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

exports.createReview = asyncHandler(async (req, res) => {
    const { productId } = req.params;
    const userId = req.user.id;
    const { rating, comment } = req.body;

    // 1. product exist karta hai?
    const product = await prisma.product.findUnique({
        where: { id: productId },
    });
    if (!product) throw new AppError(404, "Product not found");

    // 2. verified purchase: is product ka koi order DELIVERED ho chuka ho
    const purchased = await prisma.orderItem.findFirst({
        where: { productId, order: { userId, status: "DELIVERED" } },
    });
    if (!purchased) {
        throw new AppError(
            403,
            "You can review only products you have received",
        );
    }

    // 3. ek user ek product par ek hi review
    const existing = await prisma.review.findUnique({
        where: { userId_productId: { userId, productId } },
    });
    if (existing) {
        throw new AppError(409, "You have already reviewed this product");
    }

    // userId hamesha token se, body se kabhi nahi
    const review = await prisma.review.create({
        data: { userId, productId, rating, comment },
        include: { user: { select: { id: true, name: true } } },
    });

    res.status(201).json({ success: true, review });
});

exports.getProductReviews = asyncHandler(async (req, res) => {
    const { productId } = req.params;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);

    const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { id: true },
    });
    if (!product) throw new AppError(404, "Product not found");

    const where = { productId };

    const [total, reviews, stats] = await Promise.all([
        prisma.review.count({ where }),
        prisma.review.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * limit,
            take: limit,
            // email nahi, sirf id aur name
            include: { user: { select: { id: true, name: true } } },
        }),
        prisma.review.aggregate({ where, _avg: { rating: true } }),
    ]);

    const average = stats._avg.rating;

    res.json({
        success: true,
        reviews,
        summary: {
            averageRating: average ? Number(average.toFixed(1)) : 0,
            totalReviews: total,
        },
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    });
});

exports.updateReview = asyncHandler(async (req, res) => {
    const { rating, comment } = req.body;

    const existing = await prisma.review.findUnique({
        where: { id: req.params.id },
    });

    // review na mile ya kisi aur ka ho, dono me ek hi 404
    // admin bhi doosre ka review edit nahi kar sakta, sirf hata sakta hai
    if (!existing || existing.userId !== req.user.id) {
        throw new AppError(404, "Review not found");
    }

    // sirf wahi fields jo bheje gaye
    const data = {};
    if (rating !== undefined) data.rating = rating;
    if (comment !== undefined) data.comment = comment;

    if (Object.keys(data).length === 0) {
        throw new AppError(400, "Nothing to update");
    }

    const review = await prisma.review.update({
        where: { id: existing.id },
        data,
        include: { user: { select: { id: true, name: true } } },
    });

    res.json({ success: true, review });
});

exports.deleteReview = asyncHandler(async (req, res) => {
    const existing = await prisma.review.findUnique({
        where: { id: req.params.id },
    });
    if (!existing) throw new AppError(404, "Review not found");

    // maalik apna review hata sakta hai, admin aur super admin kisi ka bhi (moderation)
    const isStaff = ["ADMIN", "SUPER_ADMIN"].includes(req.user.role);

    // customer ko doosre ka review dikhna hi nahi chahiye, isliye 404
    if (!isStaff && existing.userId !== req.user.id) {
        throw new AppError(404, "Review not found");
    }

    await prisma.review.delete({ where: { id: existing.id } });

    res.json({ success: true, message: "Review deleted" });
});