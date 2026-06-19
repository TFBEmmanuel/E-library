const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Create data directories if they don't exist
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify([]));

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => cb(null, Date.now() + '_' + file.originalname)
});
const upload = multer({ storage });

// Serve frontend and static uploaded files
app.use(express.static('public'));
app.use('/uploads', express.static(UPLOADS_DIR));

// --- API ROUTES ---

// 1. Get all files
app.get('/api/files', (req, res) => {
  const db = JSON.parse(fs.readFileSync(DB_FILE));
  res.json(db.sort((a, b) => b.uploadedAt - a.uploadedAt));
});

// 2. Upload a file
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).send('No file uploaded.');

  const fileData = {
    id: Date.now().toString(),
    name: req.file.originalname,
    size: req.file.size,
    url: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
    uploadedAt: Date.now()
  };

  const db = JSON.parse(fs.readFileSync(DB_FILE));
  db.push(fileData);
  fs.writeFileSync(DB_FILE, JSON.stringify(db));

  res.json(fileData);
});

// 3. Delete a file
app.delete('/api/files/:id', (req, res) => {
  let db = JSON.parse(fs.readFileSync(DB_FILE));
  const fileIndex = db.findIndex(f => f.id === req.params.id);
  
  if (fileIndex !== -1) {
    const file = db[fileIndex];
    // Delete actual file from disk
    const filePath = path.join(UPLOADS_DIR, file.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    
    // Remove from database
    db.splice(fileIndex, 1);
    fs.writeFileSync(DB_FILE, JSON.stringify(db));
  }
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));