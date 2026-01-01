const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

const neighborhoods = [
    'Baguida', 'Agoè', 'Agoé', 'Nyékonakpoé', 'Tokoin', 'Tokion', 'Hédzranawoé', 'Adidogomé', 'Adidogome'
];

const types = [
    'Appartement F3', 'Villa Duplex', 'Studio Meublé', 'Maison de ville'
];

async function seed() {
    try {
        console.log('Starting seed...');

        // Ensure at least one vendor exists
        const vendorRes = await pool.query("INSERT INTO users (name, email, password, role) VALUES ('Admin Vendor', 'vendor@kirael.com', 'password', 'seller') ON CONFLICT (email) DO NOTHING RETURNING id");
        let vendorId = vendorRes.rows.length > 0 ? vendorRes.rows[0].id : 1;
        if (!vendorId) {
            const v = await pool.query("SELECT id FROM users WHERE email='vendor@kirael.com'");
            vendorId = v.rows[0].id;
        }

        for (const name of neighborhoods) {
            await pool.query('INSERT INTO neighborhoods (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
        }

        const nbs = await pool.query('SELECT id, name FROM neighborhoods');

        for (const nb of nbs.rows) {
            for (const typeName of types) {
                await pool.query('INSERT INTO types (name, neighborhood_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [typeName, nb.id]);
            }
        }

        const allTypes = await pool.query(`
            SELECT t.id as type_id, t.name as type_name, t.neighborhood_id, n.name as neighborhood_name 
            FROM types t 
            JOIN neighborhoods n ON n.id = t.neighborhood_id
        `);

        // Add some sample houses with varied images for 3D testing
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
            ]
        ];

        for (let i = 0; i < 20; i++) {
            const type = allTypes.rows[Math.floor(Math.random() * allTypes.rows.length)];
            const price = 150000 + Math.floor(Math.random() * 800000);
            const title = `${type.type_name} de luxe à ${type.neighborhood_name}`;
            const images = imageCollections[i % imageCollections.length];

            await pool.query(`
                INSERT INTO houses (title, description, price, neighborhood_id, type_id, images, vendor_id, lat, lng, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            `, [
                title,
                'Une opportunité exceptionnelle dans un quartier prisé. Finitions haut de gamme, système de sécurité moderne et espace de vie spacieux.',
                price,
                type.neighborhood_id,
                type.type_id,
                JSON.stringify(images),
                vendorId,
                6.1375 + (Math.random() - 0.5) * 0.1,
                1.2125 + (Math.random() - 0.5) * 0.1,
                Math.random() > 0.8 ? 'loué' : 'disponible'
            ]);
        }

        console.log('Seed completed successfully.');
    } catch (err) {
        console.error('Seed error:', err);
    } finally {
        await pool.end();
    }
}

seed();
