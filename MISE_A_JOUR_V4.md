# WAKTP Gestion — Version 4

## Publication
Remplacer à la racine du dépôt GitHub Pages : `index.html`, `waktp-plus.js`, `waktp-v4.js`, `sw.js`, `icon-192.png`, `icon-512.png`. Conserver `manifest.webmanifest`.

## Avant publication
1. Depuis l'application V3, exporter une sauvegarde JSON.
2. Télécharger et extraire l'archive V4.
3. Remplacer les fichiers indiqués dans le dépôt `benoitbergot72-dotcom/waktp-gestion`.
4. Attendre la publication GitHub Pages, fermer complètement l'application installée, puis la rouvrir. Le cache passe en `waktp-pwa-v5`.
5. Vérifier clients, dossiers, devis, factures, prospects, agenda et restauration d'une copie de sauvegarde.

## V4 : changements
- Menu déroulant unique, avec Sauvegarde & paramètres en dernière position.
- Suppression possible des clients, dossiers, devis, factures, avoirs, prospects et interventions. Suppression avec confirmations et détachement des liens pour préserver les autres dossiers.
- Les numéros de documents supprimés restent réservés pour éviter de réutiliser un numéro de facture/devis.
- Suggestions d'adresses via la Base Adresse Nationale et bouton Itinéraire sur les champs d'adresse.
- Circuit de prospection multi-étapes : sélection dans la liste, tracé sur la carte via OSRM et ouverture du circuit dans Google Maps.
- Catalogue initial prérempli avec prix de vente indicatifs modifiables.
- Devis et factures imprimables avec lignes détaillées, dates, lieu d'exécution, totaux HT/TVA/TTC, mentions et zone Bon pour accord/signature pour les devis.
- Icônes de l'application recadrées pour agrandir le logo sans changer le format carré.

## Données
- La clé historique `waktp_manager_v1` est conservée.
- La sauvegarde automatique locale et l'import/export JSON sont conservés.
- Les suggestions d'adresses, la carte et les itinéraires nécessitent Internet.
- Les prix du catalogue sont des valeurs de départ à ajuster selon les coûts réels, la difficulté, les volumes, les frais de déchetterie et la zone d'intervention.
- Le PDF généré est un document imprimable, pas une plateforme agréée de facturation électronique.
