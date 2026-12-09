const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MAX_ADDRESSES = 10;

// address laao aur check karo ki wo isi user ka hai
// na mile ya kisi aur ka ho, dono me ek hi 404
const getOwnAddress = async (id, userId) => {
    const address = await prisma.address.findUnique({ where: { id } });

    if (!address || address.userId !== userId) {
        throw new AppError(404, "Address not found");
    }

    return address;
};

exports.getAddresses = asyncHandler(async (req, res) => {
    const addresses = await prisma.address.findMany({
        where: { userId: req.user.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });

    res.json({ success: true, addresses });
});

exports.createAddress = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { isDefault, ...fields } = req.body;

    const count = await prisma.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
        throw new AppError(
            400,
            `You can save up to ${MAX_ADDRESSES} addresses`,
        );
    }

    // pehla address apne aap default
    const makeDefault = count === 0 || isDefault === true;

    let address;
    if (makeDefault) {
        // purana default hatao + naya banao, dono ek saath ya kuch nahi
        const result = await prisma.$transaction([
            prisma.address.updateMany({
                where: { userId },
                data: { isDefault: false },
            }),
            prisma.address.create({
                data: { ...fields, userId, isDefault: true },
            }),
        ]);
        address = result[1];
    } else {
        address = await prisma.address.create({
            data: { ...fields, userId, isDefault: false },
        });
    }

    res.status(201).json({ success: true, address });
});

exports.updateAddress = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const existing = await getOwnAddress(req.params.id, userId);
    const { isDefault, ...fields } = req.body;

    if (Object.keys(fields).length === 0 && isDefault === undefined) {
        throw new AppError(400, "Nothing to update");
    }

    // default ko seedha false nahi kar sakte, warna koi default nahi bachega
    if (isDefault === false && existing.isDefault) {
        throw new AppError(
            400,
            "Set another address as default instead",
        );
    }

    let address;
    if (isDefault === true && !existing.isDefault) {
        const result = await prisma.$transaction([
            prisma.address.updateMany({
                where: { userId, id: { not: existing.id } },
                data: { isDefault: false },
            }),
            prisma.address.update({
                where: { id: existing.id },
                data: { ...fields, isDefault: true },
            }),
        ]);
        address = result[1];
    } else {
        address = await prisma.address.update({
            where: { id: existing.id },
            data: fields,
        });
    }

    res.json({ success: true, address });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const existing = await getOwnAddress(req.params.id, userId);

    await prisma.address.delete({ where: { id: existing.id } });

    // default delete hua to sabse naya bacha hua address default bana do
    if (existing.isDefault) {
        const next = await prisma.address.findFirst({
            where: { userId },
            orderBy: { createdAt: "desc" },
        });
        if (next) {
            await prisma.address.update({
                where: { id: next.id },
                data: { isDefault: true },
            });
        }
    }

    res.json({ success: true, message: "Address deleted" });
});