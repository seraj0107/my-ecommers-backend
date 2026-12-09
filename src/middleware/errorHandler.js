const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal server error";

    // Prisma errors
    if (err.code === "P2002") {
        statusCode = 409;
        message = "Already exists (duplicate value)";
    }
    if (err.code === "P2025") {
        statusCode = 404;
        message = "Record not found";
    }
    if(err.code === "P2003"){
        statusCode=409,
        message = "Cannot delete: related record exist"
    }

    if (statusCode === 500) {
        console.error(err);
    }

    res.status(statusCode).json({ success: false, message });
};

module.exports = errorHandler;
