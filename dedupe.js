const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

function normalizeName(name) {
    if (!name) return '';
    return name
        .trim()
        .toLowerCase()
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
            if (b.charAt(i - 1) === a.charAt(j - 1)) matrix[i][j] = matrix[i - 1][j - 1];
            else matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
        }
    }
    return matrix[b.length][a.length];
}

function areSimilar(a, b) {
    const na = normalizeName(a);
    const nb = normalizeName(b);
    if (na === nb) return true;
    const sa = na.split('').sort().join('');
    const sb = nb.split('').sort().join('');
    if (sa === sb) return true;
    const distance = getLevenshteinDistance(na, nb);
    const maxLength = Math.max(na.length, nb.length);
    return distance <= 1 || (distance / maxLength) < 0.25;
}

async function dedupe() {
    try {
        console.log("Starting deduplication...");
        const nbs = await pool.query(`SELECT id, name FROM neighborhoods`);
        const keptNbs = [];
        for (const nb of nbs.rows) {
            const existing = keptNbs.find(k => areSimilar(k.name, nb.name));
            if (existing) {
                const keepId = existing.id;
                const discardId = nb.id;
                console.log(`Merging [${nb.name}] (${discardId}) into [${existing.name}] (${keepId})`);

                await pool.query(`UPDATE houses SET neighborhood_id = $1 WHERE neighborhood_id = $2`, [keepId, discardId]);
                await pool.query(`UPDATE types SET neighborhood_id = $1 WHERE neighborhood_id = $2`, [keepId, discardId]);
                await pool.query(`DELETE FROM neighborhoods WHERE id = $1`, [discardId]);
            } else {
                keptNbs.push(nb);
            }
        }

        const types = await pool.query(`SELECT id, name, neighborhood_id FROM types`);
        const keptTypes = [];

        for (const t of types.rows) {
            const existing = keptTypes.find(k => k.neighborhood_id === t.neighborhood_id && areSimilar(k.name, t.name));
            if (existing) {
                const keepId = existing.id;
                const discardId = t.id;
                console.log(`Merging type [${t.name}] (${discardId}) into [${existing.name}] (${keepId})`);

                await pool.query(`UPDATE houses SET type_id = $1 WHERE type_id = $2`, [keepId, discardId]);
                await pool.query(`DELETE FROM types WHERE id = $1`, [discardId]);
            } else {
                keptTypes.push(t);
            }
        }

        console.log("Deduplication complete!");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

dedupe();
