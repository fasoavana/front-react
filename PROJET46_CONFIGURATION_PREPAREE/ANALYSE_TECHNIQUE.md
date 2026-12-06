# Analyse des 49 fichiers de diagnostic — ValaDeploy, projet 46

Établie à partir de l'archive fournie par l'utilisateur le 16/11/2026. Analyse *hors ligne* ; aucun accès aux conteneurs ou bases distantes.

## Ce que les fichiers montrent

- `infra/releases/project46.configuration-plan.json` : composant frontend 98 encore en `port=80`, backend 99 en `port=8000`, environnement métier non encore renseigné ; nouvelle cible frontend `8080`.
- `deploy/nginx-start.sh` : génération de la configuration Nginx dans `/tmp` avec `NA_BACKEND_HOST`.
- `deploy/nginx.valadeploy.conf.template` : `listen 8080`, `resolver 127.0.0.11`, cible `http://__NA_BACKEND_HOST__:8000` ; Nginx parle au backend via DNS Docker stable.
- `network_service.py` / `container_service.py` : alias réseau stable géré par ValaDeploy ; ne pas utiliser le nom fragile du conteneur suffixé `-1`.
- `valaproject/settings.py` : `DJANGO_SECRET_KEY` obligatoire hors DEBUG, `VALADEPLOY_MODE=1` oblige `MEDIA_STORAGE=s3`, DB à partir de `DATABASE_URL` ou `DB_URL`, WhiteNoise pour les fichiers statiques, backend email console par défaut.
- `test_runner.py` : `VALADEPLOY_DJANGO_TEST_SQLITE` supprime les variables PostgreSQL **du conteneur TEST**, et `VALADEPLOY_TEST_ENV_JSON` surcharge l'environnement TEST ; clé Django temporaire générée lorsqu'elle est absente. Cela ne modifie pas la DB de production.
- Trois migrations `shop` : 12 + 3 + 1 tables métier. `0003` ajoute aussi des champs et un choix. Les migrations `auth`, `admin`, `sessions` doivent être prises en compte dans le plan complet.
- `preflight_new_arrivals_46.py` : les sept contrôles à configurer sont nommés dans `LIRE_EN_PREMIER.md`.

## Risques additionnels à garder visibles

1. **S3 non testé :** avoir quatre variables renseignées suffit au précontrôle actuel, mais pas à prouver que les opérations d'écriture/lecture/signature aboutissent. Il faut un essai de fichier de test hors flux client, puis sa suppression contrôlée dans le bucket approuvé.
2. **Migrations automatiques :** le backend final démarre avec `deploy/start.sh`, qui exécute `migrate`; cela peut écrire sur PostgreSQL avant que le conteneur soit HEALTHY. Ne pas essayer un démarrage de la nouvelle image reliée à la DB de production sans autorisation.
3. **SMTP :** `EMAIL_BACKEND` vaut `django.core.mail.backends.console.EmailBackend` par défaut, ce qui ne garantit aucun courriel envoyé aux clients.
4. **Clé de chiffrement ValaDeploy :** protéger la clé Fernet et l'état de la DB de configuration ; les variables de production doivent demeurer récupérables après sinistre.
5. **Préflight :** la vérification des 17 critères est nécessaire mais **non suffisante** pour déclarer un GO. Le préflight n'effectue pas de restauration de sauvegarde ni de test S3 réel.
6. **Ancien schéma :** la base actuelle décrite par Codex ne contient aucune table métier `shop` ; vérifier cette observation à nouveau juste avant la maintenance.
7. **Versions applicatives :** les HEAD Django `b84c8f5` et React `caf6ade` sont publiés, mais les anciens commits demeurent déployés. Ne pas confondre commit Git et commit actuellement exécuté.

## Nature du correctif livré ici

Pas de modification de Django, React, du Security Gate ou du préflight existant. Le correctif fourni est **une opération de configuration séparée**, avec contrôles de conflit et écriture chiffrée limitée à 98/99 uniquement **si elle est approuvée et exécutée ultérieurement**. En dehors de cette opération, le paquet ne fait que lire et tester des constantes. Le statut NO-GO est conservé.
