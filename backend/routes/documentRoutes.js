const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path'); // ✅ Added for safe path handling

const {
    getDocuments,
    uploadDocument,
    updateStatus
} = require('../controllers/documentController');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads')); // ✅ Fixed path
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + "-" + file.originalname);
    }
});

const upload = multer({ storage });

router.get('/', getDocuments);
router.post('/upload', upload.single('file'), uploadDocument);
router.put('/status/:id', updateStatus);

module.exports = router;
