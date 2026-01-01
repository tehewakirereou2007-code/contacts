# Kirael - Demo local

Site de démonstration pour gestion et visite d'appartements (local).

Prérequis
- Node.js (16+ recommandé)

Installation

```powershell
cd "c:/Users/BENEZITO COMPUTER/Contacts"
npm install
npm start
```

Le serveur écoute par défaut sur `http://localhost:3000`.

Notes importantes
- Les images envoyées par les vendeurs sont stockées dans `uploads/`.
- La conversion des photos en visite 3D est fournie comme un viewer demonstratif (Three.js) qui applique une image sur un cube rotatif — pour une vraie conversion 3D, intégrer un service externe spécialisé.
- Les réservations créent une URL WhatsApp pré-remplie pointant vers le numéro configuré par la variable d'environnement `COMPANY_WHATSAPP` (défaut: `+1234567890`).

Fonctionnalités implémentées
- Enregistrement / connexion (client / vendeur)
- Création de maison (côté vendeur) — si le quartier / type n'existe pas, il est créé automatiquement
- Liste des quartiers, types, maisons
- Recherche
- Visualiseur 3D simple (placeholder)
- Commentaires et notes (1-10)
- Réservation qui génère un lien WhatsApp vers l'entreprise
