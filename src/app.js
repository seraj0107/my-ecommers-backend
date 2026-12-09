const express = require("express");
const cors = require("cors");
const routes = require("./routes");



const apiLogger = require("./middleware/apiLogger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());
app.use(apiLogger);
app.use("/api", routes);
app.use("/uploads", express.static("uploads"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
