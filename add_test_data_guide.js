// Script pour ajouter des maisons de test via l'API
const http = require('http');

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

const neighborhoods = ['Baguida', 'Tokoin', 'Agoè', 'Nyékonakpoé', 'Hédzranawoé', 'Adidogomé'];
const types = ['Appartement F3', 'Villa Duplex', 'Studio Meublé', 'Maison de ville', 'Appartement F2'];

console.log('⚠️  IMPORTANT: Ce script nécessite que vous soyez connecté comme vendeur.');
console.log('📝 Instructions:');
console.log('1. Ouvrez http://localhost:3000 dans votre navigateur');
console.log('2. Créez un compte vendeur ou connectez-vous');
console.log('3. Ensuite, utilisez le formulaire "Publier un nouveau bien" dans l\'admin');
console.log('');
console.log('💡 Exemple de données à utiliser:');
console.log('');

for (let i = 0; i < 5; i++) {
    const nb = neighborhoods[i % neighborhoods.length];
    const type = types[i % types.length];
    const price = 150000 + Math.floor(Math.random() * 800000);
    const images = imageCollections[i % imageCollections.length];

    console.log(`\n--- Maison ${i + 1} ---`);
    console.log(`Titre: ${type} de luxe à ${nb}`);
    console.log(`Description: Opportunité exceptionnelle! Finitions haut de gamme, sécurité moderne, espace spacieux.`);
    console.log(`Prix: ${price} FCFA`);
    console.log(`Quartier: ${nb}`);
    console.log(`Type: ${type}`);
    console.log(`Images (copier ces URLs):`);
    images.forEach((url, idx) => console.log(`  ${idx + 1}. ${url}`));
}

console.log('\n\n🎯 Alternative plus rapide:');
console.log('Vous pouvez aussi simplement visiter le site et explorer les fonctionnalités!');
console.log('Le site est déjà fonctionnel sur http://localhost:3000');
