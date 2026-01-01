# Guide d'Hébergement - Kisael

Ce document explique comment mettre en ligne votre site Kisael sur **Render.com**.

## 1. Prérequis
- Un compte [GitHub](https://github.com) (pour stocker votre code).
- Un compte [Cloudinary](https://cloudinary.com) (pour les images).
- Un compte [Render](https://render.com) (pour l'hébergement).

## 2. Préparation du Code
1. Créez un dépôt privé sur GitHub.
2. Envoyez les fichiers de votre projet (sauf `node_modules` et `db.sqlite`) sur GitHub.
   - Assurez-vous que le fichier `.gitignore` contient `node_modules` et `db.sqlite`.

## 3. Configuration de Cloudinary
1. Connectez-vous à Cloudinary.
2. Récupérez vos identifiants dans le "Dashboard" :
   - `Cloud Name`
   - `API Key`
   - `API Secret`

## 4. Déploiement sur Render
1. Connectez-vous à [Render Dashboard](https://dashboard.render.com).
2. Cliquez sur **New +** > **Web Service**.
3. Connectez votre dépôt GitHub.
4. Donnez un nom à votre service (ex: `kisael-immobilier`).
5. **Configuration :**
   - **Runtime :** `Node`
   - **Build Command :** `npm install`
   - **Start Command :** `node server.js`
6. Cliquez sur **Advanced** > **Add Environment Variable** pour ajouter :
   - `PORT` : `3000`
   - `SESSION_SECRET` : (une phrase longue et secrète)
   - `COMPANY_WHATSAPP` : `+22870059471`
   - `CLOUDINARY_CLOUD_NAME` : (votre info Cloudinary)
   - `CLOUDINARY_API_KEY` : (votre info Cloudinary)
   - `CLOUDINARY_API_SECRET` : (votre info Cloudinary)

## 5. Persistance de la Base de Données (SQLite)
> [!IMPORTANT]
> Par défaut, les fichiers sur Render sont effacés à chaque redémarrage. Pour garder vos données (utilisateurs, maisons, etc.), vous devez utiliser un **Disk**.

1. Dans votre service sur Render, allez dans l'onglet **Disks**.
2. Cliquez sur **Add Disk**.
3. **Name :** `kisael-db`
4. **Mount Path :** `/opt/render/project/src/data`
5. **Size :** `1GB` (suffisant pour SQLite).
6. **Mise à jour du code (Optionnel mais recommandé) :**
   - Changez le chemin de la base de données dans `server.js` pour pointer vers `/opt/render/project/src/data/db.sqlite` si vous êtes en production.
   - *Note : Je peux modifier `server.js` pour qu'il détecte automatiquement s'il est sur Render.*

## 6. Vérification
Une fois déployé, Render vous donnera une URL (ex: `https://kisael-immobilier.onrender.com`).
Testez l'inscription d'un compte et l'ajout d'une maison avec une image pour vérifier que Cloudinary fonctionne.
