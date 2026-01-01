const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

const neighborhoods = [
    'Baguida', 'Tokoin', 'Agoè', 'Nyékonakpoé', 'Hédzranawoé', 'Adidogomé'
];

const types = [
    'Appartement F3', 'Villa Duplex', 'Studio Meublé', 'Maison de ville', 'Appartement F2'
];

const imageCollections = [
    [
        'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'
    ],
    [
        'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600573472592-401b489a3cdc?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=80'
    ],
    [
        'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600210492493-0946911123ea?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687644-c7171b42498b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80'
    ],
    [
        'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600566753151-384129cf4e3e?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600563438938-a9a27216b4f5?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'
    ],
    [
        'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80'
    ]
];

async function seed() {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            console.log('Starting seed...');

            // Init Tables
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                email TEXT UNIQUE,
                password TEXT,
                role TEXT,
                phone TEXT
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS neighborhoods (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS types (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                neighborhood_id INTEGER,
                UNIQUE(name, neighborhood_id)
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS houses (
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

            db.run(`CREATE TABLE IF NOT EXISTS comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                house_id INTEGER,
                user_id INTEGER,
                rating INTEGER,
                comment TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS reservations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                house_id INTEGER,
                user_id INTEGER,
                phone TEXT,
                message TEXT,
                status TEXT DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`);

            // Create vendor user
            db.run(`INSERT OR IGNORE INTO users (name, email, password, role, phone) 
                    VALUES ('Vendeur Demo', 'vendeur@kirael.com', '$2b$10$abcdefghijklmnopqrstuv', 'seller', '+22890000000')`,
                function (err) {
                    if (err) console.error('User insert error:', err);
                    const vendorId = this.lastID || 1;

                    // Insert neighborhoods
                    neighborhoods.forEach(name => {
                        db.run('INSERT OR IGNORE INTO neighborhoods (name) VALUES (?)', [name]);
                    });

                    // Wait a bit for neighborhoods to be inserted
                    setTimeout(() => {
                        db.all('SELECT id, name FROM neighborhoods', (err, nbs) => {
                            if (err) {
                                console.error('Error fetching neighborhoods:', err);
                                return reject(err);
                            }

                            // Insert types for each neighborhood
                            nbs.forEach(nb => {
                                types.forEach(typeName => {
                                    db.run('INSERT OR IGNORE INTO types (name, neighborhood_id) VALUES (?, ?)',
                                        [typeName, nb.id]);
                                });
                            });

                            // Wait for types to be inserted
                            setTimeout(() => {
                                db.all(`SELECT t.id as type_id, t.name as type_name, t.neighborhood_id, n.name as neighborhood_name 
                                        FROM types t 
                                        JOIN neighborhoods n ON n.id = t.neighborhood_id`,
                                    (err, allTypes) => {
                                        if (err) {
                                            console.error('Error fetching types:', err);
                                            return reject(err);
                                        }

                                        // Insert houses
                                        let inserted = 0;
                                        for (let i = 0; i < 20; i++) {
                                            const type = allTypes[Math.floor(Math.random() * allTypes.length)];
                                            const price = 150000 + Math.floor(Math.random() * 800000);
                                            const title = `${type.type_name} de luxe à ${type.neighborhood_name}`;
                                            const images = imageCollections[i % imageCollections.length];
                                            const status = Math.random() > 0.8 ? 'loué' : 'disponible';

                                            db.run(`INSERT INTO houses (title, description, price, neighborhood_id, type_id, images, vendor_id, lat, lng, status)
                                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                                                [
                                                    title,
                                                    'Une opportunité exceptionnelle dans un quartier prisé. Finitions haut de gamme, système de sécurité moderne et espace de vie spacieux. Cuisine équipée, grande terrasse avec vue panoramique.',
                                                    price,
                                                    type.neighborhood_id,
                                                    type.type_id,
                                                    JSON.stringify(images),
                                                    vendorId,
                                                    6.1375 + (Math.random() - 0.5) * 0.1,
                                                    1.2125 + (Math.random() - 0.5) * 0.1,
                                                    status
                                                ],
                                                function (err) {
                                                    if (err) console.error('House insert error:', err);
                                                    inserted++;
                                                    if (inserted === 20) {
                                                        console.log(`✅ Seed completed! ${inserted} maisons ajoutées.`);
                                                        db.close();
                                                        resolve();
                                                    }
                                                }
                                            );
                                        }
                                    }
                                );
                            }, 500);
                        });
                    }, 500);
                }
            );
        });
    });
}

seed().catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
});
