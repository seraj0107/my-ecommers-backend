const apiLogger = (req, res, next) => {
    const startTime = Date.now();

    console.log("\n========== API REQUEST ==========");
    console.log("Method:", req.method);
    console.log("URL:", req.originalUrl);
    console.log("IP:", req.ip);
    console.log("Time:", new Date().toLocaleString());

    // Log response after API completes
    res.on("finish", () => {
        console.log("Status:", res.statusCode);
        console.log("Duration:", `${Date.now() - startTime} ms`);
        console.log("=================================\n");
    });

    next();
};

module.exports = apiLogger;