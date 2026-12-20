# Gestion

Application web pour suivre les soldes et les transactions de plusieurs comptes.

## Fonctionnalités

- Ajouter plusieurs comptes avec un solde initial
- Créer automatiquement un compte « Compte courant » au premier lancement
- Ajouter des dépenses, des revenus et des virements entre deux comptes
- Consulter le solde de chaque compte et le solde global
- Supprimer un compte ou une transaction
- Sauvegarder les données localement dans le navigateur

Les montants sont saisis manuellement : l’application ne se connecte pas aux banques.

## Utilisation

Ouvrez `index.html` dans un navigateur. Les données sont stockées localement sur cet appareil.

## Tests

```bash
node --test tests/app.test.js
```
