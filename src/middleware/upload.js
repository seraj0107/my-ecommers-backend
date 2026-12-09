const multer = require("multer");
const path = require("path");
const fs = require("fs");
const AppError = require("../utils/AppError");

// folder pe depend nahi karta, isliye function ke bahar
const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (allowed.includes(file.mimetype)) return cb(null, true);
  cb(new AppError(400, "Only JPG, PNG or WEBP images are allowed"));
};

const createUpload = (folderName) => {
  const uploadDir = path.join(process.cwd(), "uploads", folderName);

  // folder na ho to khud ban jaye
  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `${unique}${ext}`);
    },
  });

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB per file
  });
};

const uploadCategory = createUpload("categories");
const uploadProduct = createUpload("products");

module.exports = { uploadCategory, uploadProduct };