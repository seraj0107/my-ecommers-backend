const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const signToken = (user) =>
    jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    });

const safeUser = {
    id: true,
    name: true,
    email: true,
    role: true,
    createdAt: true,
};

exports.register = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError(409, "Email already registered");

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        data: { name, email, password: hashed },
        select: safeUser,
    });

    res.status(201).json({
        success: true,
        user,
        token: signToken(user),
    });
});

exports.login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });

    // email galat ya password galat, dono ke liye same message
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new AppError(401, "Invalid email or password");
    }
    if (!user.isActive) {
        throw new AppError(403, "Your account is blocked.");
    }

    res.json({
        success: true,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
        },
        token: signToken(user),
    });
});

exports.getMe = asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user });
});
