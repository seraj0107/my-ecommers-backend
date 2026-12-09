const express = require("express");

const {
    getAddresses,
    createAddress,
    updateAddress,
    deleteAddress,
} = require("../controllers/address.controller");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
    createAddressSchema,
    updateAddressSchema,
} = require("../validators/address.validator");

const router = express.Router();

// address ke saare routes pe login zaroori
router.use(protect);

router.get("/", getAddresses);
router.post("/", validate(createAddressSchema), createAddress);
router.put("/:id", validate(updateAddressSchema), updateAddress);
router.delete("/:id", deleteAddress);

module.exports = router;