require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const COMPANY_WHATSAPP = process.env.COMPANY_WHATSAPP || '+22870059471';

// DB Init
// On Render with a Persistent Disk, we mount it at /opt/render/project/src/data
const dbDir = process.env.RENDER ? path.join(__dirname, 'data') : __dirname;
const dbPath = path.join(dbDir, 'db.sqlite');

// Ensure directory exists if we are using a subfolder
const fs = require('fs');
if (dbDir !== __dirname && !fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) console.error("DB Connection Error:", err.message);
    else console.log(`Connected to SQLite database at ${dbPath}`);
});

// Promisify DB methods
function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
}
function dbGet(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}
function dbAll(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

// Image Storage Configuration
let storage;

if (process.env.CLOUDINARY_CLOUD_NAME) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
    storage = new CloudinaryStorage({
        cloudinary: cloudinary,
        params: {
            folder: 'kisael-homes',
            allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
        },
    });
} else {
    // Local Fallback
    console.log("Using Local Disk Storage for images.");
    storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, 'uploads/');
        },
        filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, uniqueSuffix + path.extname(file.originalname));
        }
    });
}

const upload = multer({ storage: storage });

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
    secret: process.env.SESSION_SECRET || 'kirael-secret-key',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 } // 30 days
}));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads')); // Serve local uploads if any

// Init Tables
const initDB = async () => {
    try {
        await dbRun(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT UNIQUE,
            password TEXT,
            role TEXT,
            phone TEXT
        )`);

        await dbRun(`CREATE TABLE IF NOT EXISTS neighborhoods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE
        )`);

        await dbRun(`CREATE TABLE IF NOT EXISTS types (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            neighborhood_id INTEGER,
            UNIQUE(name, neighborhood_id)
        )`);

        await dbRun(`CREATE TABLE IF NOT EXISTS houses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            description TEXT,
            price REAL,
            neighborhood_id INTEGER,
            type_id INTEGER,
            images TEXT,
            vendor_id INTEGER,
            lat REAL,
            lng REAL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            status TEXT DEFAULT 'disponible'
        )`);

        await dbRun(`CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            house_id INTEGER,
            user_id INTEGER,
            rating INTEGER,
            comment TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);

        await dbRun(`CREATE TABLE IF NOT EXISTS reservations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            house_id INTEGER,
            user_id INTEGER,
            phone TEXT,
            message TEXT,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);

        // Check for columns/migrations manually if needed
        // SQLite doesn't support IF NOT EXISTS for columns easily, so we skip complex migrations for this demo
        console.log("Database tables initialized");
    } catch (err) {
        console.error("DB Init Error:", err);
    }
};
initDB();

// Helpers
function normalizeName(name) {
    if (!name) return '';
    const lower = name.trim().toLowerCase();
    if (lower.match(/^tok[ou]?in$/)) return 'tokoin';
    if (lower.match(/^adidogom[eé]$/)) return 'adidogome';

    return lower
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");
}

function getLevenshteinDistance(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }
    return matrix[b.length][a.length];
}

function areSimilar(a, b) {
    if (!a || !b) return false;
    const na = normalizeName(a);
    const nb = normalizeName(b);
    if (na === nb) return true;

    if (na === 'tokoin' && (nb === 'tokin' || nb === 'tokoin')) return true;
    if (nb === 'tokoin' && (na === 'tokin' || na === 'tokoin')) return true;

    const distance = getLevenshteinDistance(na, nb);
    const maxLength = Math.max(na.length, nb.length);
    return distance <= 1 || (distance / maxLength) < 0.2;
}

function requireAuth(req, res, next) {
    if (req.session && req.session.userId) return next();
    res.status(401).json({ error: 'Not authenticated' });
}

// --- ROUTES ---

// Auth
// Email Logic (Simulation for now)
async function sendNewSellerAlert(user) {
    console.log(`[SIMULATION EMAIL] To: kiraelorg@gmail.com | Subject: Alert Nouveau Vendeur | Body: ${user.name} (${user.phone}) vient de s'inscrire.`);
}

app.post('/api/register', async (req, res) => {
    const { name, email, password, role, phone } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    try {
        const hash = await bcrypt.hash(password, 10);

        const existing = await dbGet("SELECT * FROM users WHERE email = ?", [email]);
        if (existing) return res.status(400).json({ error: "Cet email est déjà utilisé." });

        const result = await dbRun(
            `INSERT INTO users (name,email,password,role,phone) VALUES (?,?,?,?,?)`,
            [name || '', email, hash, role || 'client', phone || '']
        );
        const userId = result.lastID;

        // Alert if Seller
        if (role === 'seller' || role === 'vendeur') {
            await sendNewSellerAlert({ name, phone, email });
        }

        req.session.userId = userId;
        req.session.userName = name || '';
        req.session.role = role || 'client';
        res.json({ id: userId, name, email, role });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await dbGet(`SELECT * FROM users WHERE email = ?`, [email]);
        if (!user) return res.status(400).json({ error: 'Invalid credentials' });

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) return res.status(400).json({ error: 'Invalid credentials' });

        req.session.userId = user.id;
        req.session.userName = user.name;
        req.session.role = user.role;
        res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/logout', (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/profile', async (req, res) => {
    if (!req.session.userId) return res.json({ logged: false });
    try {
        const user = await dbGet(`SELECT id,name,email,role,phone FROM users WHERE id = ?`, [req.session.userId]);
        res.json({ logged: true, user: user });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Add house (vendor)
app.post('/api/houses', requireAuth, upload.array('images', 8), async (req, res) => {
    try {
        const { title, description, price, neighborhood, type, lat, lng } = req.body;
        const images = (req.files || []).map(f => f.path);

        if (!neighborhood || !type) return res.status(400).json({ error: 'Neighborhood and type required' });
        // Find or create Neighborhood
        let nbId;
        const allNbs = await dbAll(`SELECT id, name FROM neighborhoods`);
        const existingNb = allNbs.find(n => areSimilar(n.name, neighborhood));

        if (existingNb) {
            nbId = existingNb.id;
        } else {
            const result = await dbRun(`INSERT INTO neighborhoods (name) VALUES (?)`, [neighborhood.charAt(0).toUpperCase() + neighborhood.slice(1).toLowerCase()]);
            nbId = result.lastID;
        }

        // Find or create Type
        let typeId;
        const existingTypes = await dbAll(`SELECT id, name FROM types WHERE neighborhood_id = ?`, [nbId]);
        const existingType = existingTypes.find(t => areSimilar(t.name, type));

        if (existingType) {
            typeId = existingType.id;
        } else {
            const result = await dbRun(`INSERT INTO types (name,neighborhood_id) VALUES (?, ?)`, [type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(), nbId]);
            typeId = result.lastID;
        }

        // Insert House
        const imagesArray = Array.isArray(images) ? images : [images];
        const houseRes = await dbRun(
            `INSERT INTO houses (title,description,price,neighborhood_id,type_id,images,vendor_id,lat,lng,status) VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [title, description, price || 0, nbId, typeId, JSON.stringify(imagesArray), req.session.userId, lat || null, lng || null, 'disponible']
        );
        res.json({ id: houseRes.lastID });

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// List neighborhoods
app.get('/api/neighborhoods', async (req, res) => {
    try {
        const rows = await dbAll(`SELECT * FROM neighborhoods ORDER BY name`);
        const grouped = [];
        rows.forEach(n => {
            if (!grouped.some(g => areSimilar(g.name, n.name))) {
                grouped.push({ id: n.id, name: n.name });
            }
        });
        res.json(grouped);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// types in neighborhood
app.get('/api/neighborhoods/:id/types', async (req, res) => {
    try {
        const targetNb = await dbGet(`SELECT name FROM neighborhoods WHERE id = ?`, [req.params.id]);
        if (!targetNb) return res.json([]);
        const targetNorm = normalizeName(targetNb.name);

        const allNbs = await dbAll(`SELECT id, name FROM neighborhoods`);
        const matchingNbIds = allNbs.filter(n => normalizeName(n.name) === targetNorm).map(n => n.id);

        if (matchingNbIds.length === 0) return res.json([]);

        // SQLite doesn't support ANY(?), must build query dynamically or use IN
        const placeholders = matchingNbIds.map(() => '?').join(',');
        const types = await dbAll(`SELECT * FROM types WHERE neighborhood_id IN (${placeholders}) ORDER BY name`, matchingNbIds);

        const groupedTypes = [];
        types.forEach(t => {
            if (!groupedTypes.some(g => areSimilar(g.name, t.name))) {
                groupedTypes.push({ id: t.id, name: t.name });
            }
        });
        res.json(groupedTypes);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// houses by type
app.get('/api/types/:id/houses', async (req, res) => {
    try {
        const targetType = await dbGet(`
            SELECT t.name as type_name, n.name as neighborhood_name 
            FROM types t 
            JOIN neighborhoods n ON n.id = t.neighborhood_id 
            WHERE t.id = ?
        `, [req.params.id]);

        if (!targetType) return res.json([]);

        const tNorm = normalizeName(targetType.type_name);
        const nNorm = normalizeName(targetType.neighborhood_name);

        const allNbs = await dbAll(`SELECT id, name FROM neighborhoods`);
        const matchingNbIds = allNbs.filter(n => normalizeName(n.name) === nNorm).map(n => n.id);

        if (matchingNbIds.length === 0) return res.json([]);

        const nbPlaceholders = matchingNbIds.map(() => '?').join(',');
        const allTypes = await dbAll(`SELECT id, name FROM types WHERE neighborhood_id IN (${nbPlaceholders})`, matchingNbIds);

        const matchingTypeIds = allTypes.filter(t => normalizeName(t.name) === tNorm).map(t => t.id);

        if (matchingTypeIds.length === 0) return res.json([]);

        const typePlaceholders = matchingTypeIds.map(() => '?').join(',');
        const houses = await dbAll(`
            SELECT h.*, n.name as neighborhood, t.name as type 
            FROM houses h 
            LEFT JOIN neighborhoods n ON n.id=h.neighborhood_id 
            LEFT JOIN types t ON t.id=h.type_id 
            WHERE h.type_id IN (${typePlaceholders}) 
            ORDER BY h.created_at DESC
        `, matchingTypeIds);

        const rows = houses.map(row => ({ ...row, images: JSON.parse(row.images || '[]') }));
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Search
app.get('/api/search', async (req, res) => {
    const queryText = (req.query.q || '').trim();
    try {
        const r = await dbAll(`
            SELECT h.*, n.name as neighborhood, t.name as type 
            FROM houses h 
            LEFT JOIN neighborhoods n ON n.id=h.neighborhood_id 
            LEFT JOIN types t ON t.id=h.type_id 
            ORDER BY h.created_at DESC
        `);

        const filtered = r.filter(h => {
            const nMatch = areSimilar(h.neighborhood, queryText) || h.neighborhood.toLowerCase().includes(queryText.toLowerCase());
            const tMatch = areSimilar(h.type, queryText) || h.type.toLowerCase().includes(queryText.toLowerCase());
            const titleMatch = h.title.toLowerCase().includes(queryText.toLowerCase());
            return nMatch || tMatch || titleMatch;
        }).map(row => ({ ...row, images: JSON.parse(row.images || '[]') }));

        res.json(filtered);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// house details + comments
app.get('/api/houses/:id', async (req, res) => {
    try {
        const house = await dbGet(`SELECT h.*, n.name as neighborhood, t.name as type FROM houses h LEFT JOIN neighborhoods n ON n.id=h.neighborhood_id LEFT JOIN types t ON t.id=h.type_id WHERE h.id = ?`, [req.params.id]);
        if (!house) return res.status(404).json({ error: 'Not found' });
        house.images = JSON.parse(house.images || '[]');

        const comments = await dbAll(`SELECT c.*, u.name as user_name FROM comments c LEFT JOIN users u ON u.id=c.user_id WHERE c.house_id = ? ORDER BY c.created_at DESC`, [req.params.id]);
        res.json({ house, comments });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// My Houses
app.get('/api/my-houses', requireAuth, async (req, res) => {
    try {
        const r = await dbAll(`SELECT h.*, n.name as neighborhood, t.name as type FROM houses h LEFT JOIN neighborhoods n ON n.id=h.neighborhood_id LEFT JOIN types t ON t.id=h.type_id WHERE h.vendor_id = ? ORDER BY h.created_at DESC`, [req.session.userId]);
        const rows = r.map(row => ({ ...row, images: JSON.parse(row.images || '[]') }));
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/houses/:id', requireAuth, async (req, res) => {
    try {
        const r = await dbRun(`DELETE FROM houses WHERE id = ? AND vendor_id = ?`, [req.params.id, req.session.userId]);
        if (r.changes === 0) return res.status(404).json({ error: 'Not found or authorized' });
        res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/houses/:id/toggle-status', requireAuth, async (req, res) => {
    try {
        const house = await dbGet(`SELECT status FROM houses WHERE id = ? AND vendor_id = ?`, [req.params.id, req.session.userId]);
        if (!house) return res.status(404).json({ error: 'Not found or not your property' });

        const newStatus = house.status === 'disponible' ? 'loué' : 'disponible';
        await dbRun(`UPDATE houses SET status = ? WHERE id = ?`, [newStatus, req.params.id]);
        res.json({ ok: true, status: newStatus });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Reserve
app.post('/api/houses/:id/reserve', async (req, res) => {
    const { name, userId, phone, message } = req.body;
    const uid = userId || (req.session.userId || null);
    try {
        await dbRun(`INSERT INTO reservations (house_id,user_id,phone,message) VALUES (?,?,?,?)`, [req.params.id, uid, phone, message]);
        const text = encodeURIComponent(`Nouvelle réservation%0AMaison ID: ${req.params.id}%0ANom: ${name || ''}%0ATéléphone: ${phone}%0AMessage: ${message || ''}`);
        const wa = `https://api.whatsapp.com/send?phone=${COMPANY_WHATSAPP}&text=${text}`;
        res.json({ ok: true, whatsapp: wa });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// My Reservations (Client)
app.get('/api/my-reservations', requireAuth, async (req, res) => {
    try {
        const r = await dbAll(`SELECT r.*, h.title as house_title, h.price as house_price FROM reservations r LEFT JOIN houses h ON h.id=r.house_id WHERE r.user_id = ? ORDER BY r.created_at DESC`, [req.session.userId]);
        res.json(r);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Seller Reservations
app.get('/api/seller/reservations', requireAuth, async (req, res) => {
    try {
        const sql = `
            SELECT r.*, h.title as house_title, u.name as user_name 
            FROM reservations r 
            JOIN houses h ON h.id = r.house_id 
            LEFT JOIN users u ON u.id = r.user_id 
            WHERE h.vendor_id = ?
            ORDER BY r.created_at DESC
        `;
        const r = await dbAll(sql, [req.session.userId]);
        res.json(r);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Accept/Reject
app.post('/api/reservations/:id/:action', requireAuth, async (req, res) => {
    const { id, action } = req.params;
    if (!['accept', 'reject'].includes(action)) return res.status(400).json({ error: 'Invalid action' });
    const status = action === 'accept' ? 'accepted' : 'rejected';
    try {
        // Verify ownership
        const check = await dbGet(`SELECT h.vendor_id FROM reservations r JOIN houses h ON h.id=r.house_id WHERE r.id=?`, [id]);
        if (!check || check.vendor_id !== req.session.userId) return res.status(403).json({ error: 'Not authorized' });

        await dbRun(`UPDATE reservations SET status = ? WHERE id = ?`, [status, id]);
        res.json({ ok: true, status });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Dashboard Stats
app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
    const role = req.session.role || 'client';
    try {
        let stats = {};
        if (role === 'seller' || role === 'admin') {
            const sold = await dbGet(`SELECT COUNT(*) as c FROM reservations r JOIN houses h ON h.id=r.house_id WHERE h.vendor_id=? AND r.status='accepted'`, [req.session.userId]);
            const listed = await dbGet(`SELECT COUNT(*) as c FROM houses WHERE vendor_id=?`, [req.session.userId]);
            const pending = await dbGet(`SELECT COUNT(*) as c FROM reservations r JOIN houses h ON h.id=r.house_id WHERE h.vendor_id=? AND r.status='pending'`, [req.session.userId]);
            stats = { sold: sold.c, listed: listed.c, pending: pending.c };
        } else {
            const accepted = await dbGet(`SELECT COUNT(*) as c FROM reservations WHERE user_id=? AND status='accepted'`, [req.session.userId]);
            const total = await dbGet(`SELECT COUNT(*) as c FROM reservations WHERE user_id=?`, [req.session.userId]);
            stats = { accepted: accepted.c, total: total.c };
        }
        res.json(stats);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Comments
app.post('/api/houses/:id/comments', requireAuth, async (req, res) => {
    const { rating, comment } = req.body;
    try {
        const r = await dbRun(`INSERT INTO comments (house_id,user_id,rating,comment) VALUES (?,?,?,?)`, [req.params.id, req.session.userId, rating || 0, comment || '']);
        res.json({ id: r.lastID });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
// Email Notification Setup (Requires real Gmail credentials or App Password)
// const nodemailer = require('nodemailer'); 
// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: { user: 'kiraelorg@gmail.com', pass: 'VOTRE_MOT_DE_PASSE_D_APPLICATION' }
// });

async function sendNewSellerAlert(user) {
    console.log(`[SIMULATION EMAIL] To: kiraelorg@gmail.com | Subject: Nouveau Propriétaire Inscrit ! | Body: ${user.name} (${user.phone}) vient de s'inscrire.`);

    // Uncomment to enable real emails after installing nodemailer
    /*
    const mailOptions = {
        from: 'kiraelorg@gmail.com',
        to: 'kiraelorg@gmail.com',
        subject: '🔔 Nouveau Propriétaire Inscrit sur Kisael',
        text: `Un nouveau propriétaire s'est inscrit !\n\nNom: ${user.name}\nTéléphone: ${user.phone}\nEmail: ${user.email}\n\nMerci de vérifier son compte.`
    };
    try {
        await transporter.sendMail(mailOptions);
        console.log('Email sent successfully');
    } catch (error) {
        console.error('Error sending email:', error);
    }
    */
}

app.post('/api/register', async (req, res) => {
    const { name, email, password, phone, role } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        // Simple duplicate check (can improve later)
        const existing = await dbGet("SELECT * FROM users WHERE email = ?", [email]);
        if (existing) return res.status(400).json({ error: "Cet email est déjà utilisé." });

        await dbRun("INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)", [name, email, hashedPassword, phone, role]);
        const user = await dbGet("SELECT * FROM users WHERE email = ?", [email]);

        req.session.userId = user.id;

        // Send Email Alert if it's a Seller
        if (role === 'seller' || role === 'vendeur') {
            await sendNewSellerAlert(user);
        }

        res.json({ id: user.id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
