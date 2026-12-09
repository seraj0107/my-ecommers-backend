const fs = require("fs");
const path = require("path");
const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// file na mile to bhi request fail nahi hogi
const deleteImageFile = (imagePath) => {
  if (!imagePath) return;
  const fullPath = path.join(process.cwd(), imagePath);
  fs.unlink(fullPath, () => {});
};

exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { products: true } } },
  });

  res.json({ success: true, categories });
});

exports.getCategory = asyncHandler(async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { products: true } } },
  });

  if (!category) throw new AppError(404, "Category not found");

  res.json({ success: true, category });
});

exports.createCategory = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, "Category image is required");

  const image = `/uploads/categories/${req.file.filename}`;

  try {
    const category = await prisma.category.create({
      data: { name: req.body.name, image },
    });

    res.status(201).json({ success: true, category });
  } catch (err) {
    // create fail hua (jaise duplicate name) to uploaded file hata do
    deleteImageFile(image);
    throw err;
  }
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const newImage = req.file
    ? `/uploads/categories/${req.file.filename}`
    : undefined;

  const existing = await prisma.category.findUnique({
    where: { id: req.params.id },
  });

  if (!existing) {
    deleteImageFile(newImage);
    throw new AppError(404, "Category not found");
  }

  const data = {};
  if (req.body.name) data.name = req.body.name;
  if (newImage) data.image = newImage;

  if (Object.keys(data).length === 0) {
    throw new AppError(400, "Nothing to update");
  }

  let category;
  try {
    category = await prisma.category.update({
      where: { id: req.params.id },
      data,
    });
  } catch (err) {
    // update fail hua to nayi file hata do, purani safe rahe
    deleteImageFile(newImage);
    throw err;
  }

  // update safal hone ke BAAD hi purani image hatao
  if (newImage) deleteImageFile(existing.image);

  res.json({ success: true, category });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { id: req.params.id },
  });

  if (!category) throw new AppError(404, "Category not found");

  // products hue to P2003 aayega aur image bachi rahegi
  await prisma.category.delete({ where: { id: req.params.id } });

  deleteImageFile(category.image);

  res.json({ success: true, message: "Category deleted" });
});