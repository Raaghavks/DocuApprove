const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs'); // ✅ Added

const authRoutes = require('./routes/authRoutes');
const documentRoutes = require('./routes/documentRoutes');

const app = express();

// ✅ Ensure uploads folder exists
const uploadPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath);
}

// Middleware
app.use(cors());
app.use(express.json());

// ✅ FIXED uploads path (removed ../)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve frontend folder
app.use(express.static(path.join(__dirname, 'frontend')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);

// Default route (load frontend)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// Start server
app.listen(5000, () => {
    console.log("Server running on http://localhost:5000");
});
