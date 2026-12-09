const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const deleteImageFile = require("../utils/deleteFile");

const imageUrl = (file) => `/uploads/products/${file.filename}`;

// error aaye to upload hui saari files hata do
const removeUploadedFiles = (files = []) => {
    files.forEach((f) => deleteImageFile(imageUrl(f)));
};

exports.createProduct = asyncHandler(async (req, res) => {
    const files = req.files || [];

    if (files.length === 0) {
        throw new AppError(400, "At least one product image is required");
    }

    const { name, description, price, stock, categoryId } = req.body;

    const category = await prisma.category.findUnique({
        where: { id: categoryId },
    });
    if (!category) {
        removeUploadedFiles(files);
        throw new AppError(404, "Category not found");
    }

    try {
        const product = await prisma.product.create({
            data: {
                name,
                description,
                price,
                stock,
                categoryId,
                images: {
                    create: files.map((f) => ({ url: imageUrl(f) })),
                },
            },
            include: { category: true, images: true },
        });

        res.status(201).json({ success: true, product });
    } catch (err) {
        removeUploadedFiles(files);
        throw err;
    }
});

exports.getProducts = asyncHandler(async (req, res) => {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
    const { search, categoryId, minPrice, maxPrice, sort } = req.query;

    const where = {};
    if (search) where.name = { contains: search };
    if (categoryId) where.categoryId = categoryId;

    const min = Number(minPrice);
    const max = Number(maxPrice);
    if (minPrice && !Number.isNaN(min))
        where.price = { ...where.price, gte: min };
    if (maxPrice && !Number.isNaN(max))
        where.price = { ...where.price, lte: max };

    const sortMap = {
        newest: { createdAt: "desc" },
        price_asc: { price: "asc" },
        price_desc: { price: "desc" },
    };
    const orderBy = sortMap[sort] || sortMap.newest;

    const [total, products] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany({
            where,
            orderBy,
            skip: (page - 1) * limit,
            take: limit,
            include: { category: true, images: true },
        }),
    ]);

    res.json({
        success: true,
        products,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    });
});

exports.getProduct = asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
        where: { id: req.params.id },
        include: { category: true, images: true },
    });

    if (!product) throw new AppError(404, "Product not found");

    res.json({ success: true, product });
});

exports.updateProduct = asyncHandler(async (req, res) => {
    const files = req.files || [];

    // 1. product exist karta hai?
    const product = await prisma.product.findUnique({
        where: { id: req.params.id },
    });
    if (!product) {
        removeUploadedFiles(files);
        throw new AppError(404, "Product not found");
    }

    const { name, description, price, stock, categoryId } = req.body;

    // 2. if category chnage then category is exist
    if (categoryId) {
        const category = await prisma.category.findUnique({
            where: { id: categoryId },
        });
        if (!category) {
            removeUploadedFiles(files);
            throw new AppError(404, "Category not found");
        }
    }

    // 3. only change sended files
    const data = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (price !== undefined) data.price = price;
    if (stock !== undefined) data.stock = stock;
    if (categoryId !== undefined) data.categoryId = categoryId;

    // 4. add the olde image together new image
    if (files.length > 0) {
        data.images = { create: files.map((f) => ({ url: imageUrl(f) })) };
    }

    // 5. if user user not send anythink

    if (Object.keys(data).length === 0) {
        throw new AppError(400, "Nothing to update");
    }

    // if update fails then remove the new files
    try {
        const updated = await prisma.product.update({
            where: { id: req.params.id },
            data,
            include: { category: true, images: true },
        });

        res.json({ success: true, product: updated });
    } catch (err) {
        removeUploadedFiles(files);
        throw err;
    }
});

exports.deleteProductImage = asyncHandler(async (req, res) => {
    const { id, imageId } = req.params;
    // image exist or not
    const image = await prisma.productImage.findUnique({
        where: { id: imageId },
    });

    // image will same product and any other product
    if (!image || image.productId !== id) {
        throw new AppError(404, "Image not found");
    }
    // at list one image are required to delete

    const count = await prisma.productImage.count({
        where: { productId: id },
    });
    if (count <= 1) {
        throw new AppError(400, "Product must have at least one image");
    }

    // first db row then file

    await prisma.productImage.delete({ where: { id: imageId } });
    deleteImageFile(image.url);

    res.json({ success: true, message: true });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
    // find the product with image
    const product = await prisma.product.findUnique({
        where: { id: req.params.id },
        include: { images: true },
    });

    if(!product) throw new AppError(404, "Product not found");

    // delete product on db
    await prisma.product.delete({where:{id: product.id}});

    // if delet done then remove the files
    product.images.forEach((img) => deleteImageFile(img.url));
    res.json({success:true, message :"Product delete"})
});
