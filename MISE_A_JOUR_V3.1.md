# WAKTP Gestion — Version 3.1

## Fichiers à publier
Remplacer à la racine du dépôt GitHub Pages : `index.html`, `sw.js` et `waktp-plus.js`. Conserver `manifest.webmanifest`, `icon-192.png` et `icon-512.png`. Ne pas changer le nom du dépôt ni l’adresse GitHub Pages.

## Avant publication
1. Ouvrir WAKTP sur le téléphone et exporter une sauvegarde JSON depuis l’onglet Sauvegarde.
2. Télécharger le ZIP V3.1 et extraire les fichiers.
3. Dans le dépôt `benoitbergot72-dotcom/waktp-gestion`, remplacer les trois fichiers indiqués ci-dessus à la racine.
4. Attendre la publication GitHub Pages, puis fermer complètement l’application installée et la rouvrir. Le cache passe en `waktp-pwa-v4`.
5. Vérifier clients, dossiers, devis, factures et points de prospection.

## Nouveautés V3.1
- Devis avec lignes détaillées : choix du catalogue, quantité, unité, prix unitaire et total par ligne.
- Ajout de prestations libres et catalogue modifiable (nom, unité, prix). Les prix sont initialisés à 0 € pour éviter d’inventer les tarifs de WAKTP : les renseigner dans l’onglet Devis.
- Factures détaillées avec total HT, TVA et TTC. Le régime actuel de franchise en base est appliqué : TVA à 0 € et mention « TVA non applicable, art. 293 B du CGI ». HT = TTC tant que ce régime s’applique.
- Transformation d’un devis en facture d’étape avec reprise des lignes.
- Suppression des clients sans historique lié ; archivage proposé lorsqu’un client est relié à un dossier, devis ou facture, avec possibilité de restauration.
- Enrichissement des pompes funèbres (dont les agences Poulichot à Morlaix, Plougonven, Guerlesquin, Le Faou, Hanvec et Pont-de-Buis).
- Ajout de brigades de gendarmerie et commissariats avec marqueurs étoile orange, distincts des points des pompes funèbres.
- Actualisation de la carte qui géocode les adresses manquantes une par une, sans supprimer les coordonnées déjà acquises.

## À savoir sur la cartographie
Le répertoire Repère Funéraire recense 206 établissements actifs dans le Finistère. La V3.1 ajoute une première série d’établissements supplémentaires à la liste existante, mais ne prétend pas encore avoir importé les 206 fiches. Les établissements ajoutés et les adresses doivent être vérifiés avant prospection. L’annuaire de référence est : https://reperefuneraire.fr/pompes-funebres/finistere/ . Les coordonnées des unités de gendarmerie peuvent être contrôlées dans l’annuaire officiel Service-Public et sur le site de la Préfecture du Finistère.

## Données et précautions
- Les données sont conservées dans le stockage local du navigateur sous la clé existante `waktp_manager_v1`.
- Faire une sauvegarde JSON avant toute mise à jour. Ne jamais publier une sauvegarde contenant des données clients ou l’IBAN.
- La carte et le géocodage nécessitent Internet. Nominatim est utilisé avec une pause entre les requêtes. Les adresses non géocodées restent visibles dans la liste.
- Les PDF générés par impression ne remplacent pas l’envoi d’une facture électronique via une plateforme agréée.
