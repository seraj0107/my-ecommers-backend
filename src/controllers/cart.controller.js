const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");


const getOwnItem = async (itemId, userId) => {
    const item = await prisma.cartItem.findUnique({
        where: { id: itemId },
        include: { cart: true, product: true },
    });

    if (!item || item.cart.userId !== userId) {
        throw new AppError(404, "Cart item not found");
    }

    return item;
};

exports.getCart = asyncHandler(async (req, res) => {

    const cart = await prisma.cart.upsert({
        where: { userId: req.user.id },
        update: {},
        create: { userId: req.user.id },
        include: {
            items: {
                include: {
                    product: { include: { images: true } },
                },
            },
        },
    });

 
    const total = cart.items.reduce(
        (sum, item) => sum + Number(item.product.price) * item.quantity,
        0,
    );
    const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

    res.json({
        success: true,
        cart: {
            id: cart.id,
            items: cart.items,
            itemCount,
            total: Number(total.toFixed(2)),
        },
    });
});

exports.addItem = asyncHandler(async (req, res) => {
    const { productId, quantity } = req.body;

    const product = await prisma.product.findUnique({
        where: { id: productId },
    });
    if (!product) throw new AppError(404, "Product not found");


    const cart = await prisma.cart.upsert({
        where: { userId: req.user.id },
        update: {},
        create: { userId: req.user.id },
    });

    
    const existing = await prisma.cartItem.findUnique({
        where: { cartId_productId: { cartId: cart.id, productId } },
    });

   
    const newQty = (existing?.quantity || 0) + quantity;
    if (newQty > product.stock) {
        throw new AppError(
            400,
            product.stock === 0
                ? "Product is out of stock"
                : `Only ${product.stock} items in stock`,
        );
    }

  
    const item = await prisma.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId } },
        update: { quantity: { increment: quantity } },
        create: { cartId: cart.id, productId, quantity },
        include: { product: { include: { images: true } } },
    });

    res.status(201).json({ success: true, item });
});

exports.updateItem = asyncHandler(async (req, res) => {
    const { quantity } = req.body;


    const existing = await getOwnItem(req.params.itemId, req.user.id);

    if (quantity > existing.product.stock) {
        throw new AppError(
            400,
            existing.product.stock === 0
                ? "Product is out of stock"
                : `Only ${existing.product.stock} items in stock`,
        );
    }


    const item = await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity },
        include: { product: { include: { images: true } } },
    });

    res.json({ success: true, item });
});

exports.removeItem = asyncHandler(async (req, res) => {
    const existing = await getOwnItem(req.params.itemId, req.user.id);

    await prisma.cartItem.delete({ where: { id: existing.id } });

    res.json({ success: true, message: "Item removed" });
});

exports.clearCart = asyncHandler(async (req, res) => {
  
    await prisma.cartItem.deleteMany({
        where: { cart: { userId: req.user.id } },
    });

    res.json({ success: true, message: "Cart cleared" });
});