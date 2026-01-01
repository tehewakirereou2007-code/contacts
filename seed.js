const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

// Source paths of generated images
const sources = [
    'C:/Users/BENEZITO COMPUTER/.gemini/antigravity/brain/68a49391-64bb-4838-8743-045f9847928d/modern_villa_exterior_1766621018976.png',
    'C:/Users/BENEZITO COMPUTER/.gemini/antigravity/brain/68a49391-64bb-4838-8743-045f9847928d/modern_luxury_living_room_1766621040993.png',
    'C:/Users/BENEZITO COMPUTER/.gemini/antigravity/brain/68a49391-64bb-4838-8743-045f9847928d/swimming_pool_deck_1766621058180.png',
    'C:/Users/BENEZITO COMPUTER/.gemini/antigravity/brain/68a49391-64bb-4838-8743-045f9847928d/modern_living_room_360_panorama_1766621062000.png' // Placeholder for new image
];

const destDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(destDir)) fs.mkdirSync(destDir);

const newNames = ['villa.png', 'living.png', 'pool.png', 'panorama.png'];
const webPaths = newNames.map(n => '/uploads/' + n);

// Copy images
console.log('Copying images...');
// We will look for the file that actually exists matching the pattern
const actualSources = [...sources];
// Update the last source dynamically if needed, but for now we assume the tool returns a predictable name or we find it.
// Actually, since I can't predict the timestamp in the filename, I will need to be careful.
// simplified for this environment: I will trust the tool output from the previous step which I will manually insert into this script content in the NEXT turn if I was interactive, 
// but here I am writing the script BEFORE I get the filename. 
// strategy: I will list the directory first? No, I must wait for the image generation to finish to know the filename. 

// Better Strategy: I will write a script that finds the latest file in the artifacts dir for the panorama.
const artifactsDir = 'C:/Users/BENEZITO COMPUTER/.gemini/antigravity/brain/68a49391-64bb-4838-8743-045f9847928d';

function findLatestFile(dir, prefix) {
    try {
        const files = fs.readdirSync(dir).filter(f => f.startsWith(prefix));
        if (files.length === 0) return null;
        // sort by time
        files.sort((a, b) => {
            return fs.statSync(path.join(dir, b)).mtime.getTime() - fs.statSync(path.join(dir, a)).mtime.getTime();
        });
        return path.join(dir, files[0]);
    } catch (e) { return null; }
}

const panoPath = findLatestFile(artifactsDir, 'modern_living_room_360_panorama');
if (panoPath) actualSources[3] = panoPath;

console.log('Sources:', actualSources);

actualSources.forEach((src, i) => {
    try {
        if (src && fs.existsSync(src)) {
            fs.copyFileSync(src, path.join(destDir, newNames[i]));
            console.log(`Copied ${src} to ${newNames[i]}`);
        } else {
            console.log(`Skipping index ${i}, source not found: ${src}`);
        }
    } catch (e) {
        console.error(`Error copying ${src}:`, e.message);
    }
});

// Database
const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

db.serialize(async () => {
    console.log('Seeding database...');

    // 1. Create Seller User
    const hash = await bcrypt.hash('123456', 10);
    db.run(`INSERT OR IGNORE INTO users (name, email, password, role, phone) VALUES 
    ('John Doe Immobilier', 'john@kirael.com', ?, 'seller', '+2250102030405')`, [hash], function (err) {
        // Get User ID
        db.get("SELECT id FROM users WHERE email='john@kirael.com'", (err, user) => {
            if (!user) return;
            const uid = user.id;

            // 2. Neighborhoods
            const nbrs = ['Cocody', 'Marcory', 'Riviera'];
            nbrs.forEach(n => db.run(`INSERT OR IGNORE INTO neighborhoods (name) VALUES (?)`, [n]));

            // 3. Types and Houses
            db.get("SELECT id FROM neighborhoods WHERE name='Cocody'", (err, nb) => {
                if (nb) {
                    db.run(`INSERT OR IGNORE INTO types (name, neighborhood_id) VALUES (?, ?)`, ['Villa Duplex', nb.id], function () {
                        db.get("SELECT id FROM types WHERE name='Villa Duplex' AND neighborhood_id=?", [nb.id], (err, tp) => {
                            if (tp) {
                                // House 1: The Villa (Standard photos)
                                const houseImgs = JSON.stringify([webPaths[0], webPaths[2]]);
                                db.run(`INSERT INTO houses (title, description, price, neighborhood_id, type_id, images, vendor_id) VALUES 
                        (?, ?, ?, ?, ?, ?, ?)`,
                                    ['Villa de Rêve avec Piscine', 'Magnifique villa moderne.', 250000000, nb.id, tp.id, houseImgs, uid]);

                                // House 3: The 360 Experience
                                const panoImgs = JSON.stringify([webPaths[3], webPaths[1]]); // Panorama first
                                db.run(`INSERT INTO houses (title, description, price, neighborhood_id, type_id, images, vendor_id) VALUES 
                        (?, ?, ?, ?, ?, ?, ?)`,
                                    ['Appartement Visite 3D', 'Testez la visite virtuelle avec cette annonce ! Cliquez pour voir le panorama.',
                                        120000000, nb.id, tp.id, panoImgs, uid], (err) => {
                                            if (!err) console.log('3D House created');
                                        });
                            }
                        });
                    });
                }
            });
        });
    });
});
