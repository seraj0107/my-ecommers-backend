const fs = require("fs");
const path = require("path");

// if file is not exist  then request  will not fail

const deleteImageFile  = (imagePath) =>{
    if(!imagePath) return;
    fs.unlink(path.join(process.cwd(), imagePath), () => {})
};

module.exports = deleteImageFile;