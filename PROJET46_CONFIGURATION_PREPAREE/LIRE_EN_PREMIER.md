# Projet 46 — paquet de configuration contrôlée

**État : NO-GO**. Analyse de l'archive `diagnostic_valadeploy_46_20261116-205740.zip`, sans accès au serveur utilisateur. Aucun déploiement, migration, redémarrage, commit, push ou changement de configuration n'a été réalisé par l'assistant.

## Diagnostic confirmé

Les 7 échecs du précontrôle proviennent des éléments suivants :

| Contrôle exact du précontrôle | Décision préparée |
|---|---|
| `98_configuration_git_port` | Modifier **uniquement** `project_services.port` du composant 98 : **80 → 8080** (le dépôt et la branche restent identiques). |
| `98_backend_host` | Ajouter `NA_BACKEND_HOST=reactdjango-back` pour 98. L'alias est déjà présent sur le réseau `net-reactdjango`. |
| `99_secret_runtime_present` | Fournir une clé `DJANGO_SECRET_KEY` forte, créée une seule fois et conservée **chiffrée**. |
| `99_hosts_proxy_et_public` | Ajouter `DJANGO_ALLOWED_HOSTS` avec les hôtes HTTPS du domaine `APP_DOMAIN`, les noms internes et le healthcheck. |
| `99_medias_persistants_configures` | Fournir un stockage S3 compatible réellement opérationnel ; ne pas se contenter de remplir les variables. |
| `99_tests_sqlite_explicites` | `VALADEPLOY_DJANGO_TEST_SQLITE=1` pour isoler les tests, sans changer la base runtime. |
| `99_stockage_et_secret_tests_isoles` | `VALADEPLOY_TEST_ENV_JSON` avec stockage **local** et secrets/accès S3 vidés pendant les tests ; le Test Runner préparé génère une clé Django éphémère. |

Le backend conserve son port **8000**, PostgreSQL conserve son composant **97** et son volume. Le code source publié de Django (`b84c8f5`) et de React (`caf6ade`) n'a pas besoin d'être modifié pour ces sept contrôles.

## Fichiers fournis

- `project46_configure.py` : outil de consultation et, **après une décision distincte**, application interactive et atomique de la configuration des composants **98 et 99 seulement**. Par défaut : **lecture seule**.
- `test_project46_configure.py` : 7 tests unitaires *hors production* pour les constantes et la protection contre des changements imprévus.
- `plan_original_sans_secrets.json` : copie du plan de Codex récupéré depuis l'archive ; il n'est **pas** un corps de requête API.
- `ANALYSE_TECHNIQUE.md` : observations et risques restants.

## 1. Vérifier localement le paquet, sans Docker

Depuis le répertoire extrait du ZIP :

```bash
python3 -m unittest -v test_project46_configure.py
```

Résultat observé ici : **7 tests locaux réussis**. Cela ne remplace pas les 251 tests backend de ValaDeploy exécutés antérieurement chez l'utilisateur.

## 2. Lecture seule de la configuration ValaDeploy *actuelle*

Dans `~/Téléchargements`, après extraction du paquet :

```bash
cd ~/Téléchargements/PROJET46_CONFIGURATION_PREPAREE
# Vérifiez d'abord le contenu du script.
docker exec -i valadeploy-app-1 python - --check < project46_configure.py
```

Le script utilise les modules SQLAlchemy et la connexion DB déjà présents **dans** `valadeploy-app-1`. Il n'écrit aucune donnée en mode `--check`, n'affiche jamais les valeurs déchiffrées et ne déclenche aucun déploiement. Il affiche les noms des paramètres encore manquants, pas leur contenu.

**Ne pas lancer `--apply` maintenant sans autorisation explicite de configuration et sans fournisseur S3 opérationnel.**

## 3. Application de configuration (opération de PRODUCTION, non exécutée)

Cette section est une **procédure préparée, pas une autorisation de l'exécuter**.

Prérequis obligatoires :

1. Décider et disposer d'un **bucket S3 compatible** (et de sa région/endpoint HTTPS), avec des identifiants d'accès limités au bucket/préfixe nécessaire. Vérifier les droits et les URLs signées dans un environnement isolé.
2. Assurer la sauvegarde de la configuration chiffrée ValaDeploy **et de sa clé de chiffrement** conformément aux procédures de l'administrateur.
3. Vérifier que le projet est toujours RUNNING, que les composants 97/98/99 et les anciens commits sont inchangés et qu'aucun run n'est actif. L'outil refuse toute divergence par rapport à l'état observé dans l'archive.
4. Obtenir une autorisation explicite pour la modification de configuration de production.

Commande **à exécuter uniquement après autorisation** :

```bash
cd ~/Téléchargements/PROJET46_CONFIGURATION_PREPAREE
# Le code est passé comme argument (sans aucun secret) ; les secrets sont saisis
# ensuite dans le terminal avec écho désactivé. Pas de fichier secret créé.
docker exec -it valadeploy-app-1 python -c "$(cat project46_configure.py)" --apply
```

L'outil demandera : nom de bucket S3, région, endpoint HTTPS (si fournisseur compatible), identifiant et clé secrète. Il **génère lui-même** un `DJANGO_SECRET_KEY` cryptographiquement aléatoire sans l'afficher et le chiffre au moyen du module de ValaDeploy. Une transaction SQL unique change uniquement le port 98 et les variables chiffrées 98/99. Il **ne touche pas au composant 97** et **n'exécute ni migration ni redémarrage**. Si la fonction de chiffrement est absente, si les variables ont déjà changé, si le volume PostgreSQL diffère ou si un pipeline est actif, il refuse toute écriture.

Comme cet outil n'a pas été exécuté dans ton instance, **son intégration avec le chiffrement et le schéma SQL réels doit être validée d'abord en préproduction**. Aucun PASS de production ne lui est attribué ici.

## 4. Vérification après modification de configuration autorisée

```bash
cd ~/Téléchargements/PROJET46_CONFIGURATION_PREPAREE
docker exec -i valadeploy-app-1 python - --check < project46_configure.py
cd ~/STAGE/ValaDeploy
docker exec -i valadeploy-app-1 python - < scripts/preflight_new_arrivals_46.py
```

Il faut **17/17** pour le précontrôle technique, mais cela **ne prouve pas** le fonctionnement S3, l'envoi des emails, la restaurabilité de la base ou l'absence de risques liés aux migrations.

## 5. Sauvegarde, migrations et déploiement : arrêt obligatoire

La base actuelle comporte seulement `django_content_type` et `django_migrations`, sans table `shop` d'après le contrôle précédent de Codex. Les migrations Django vont créer 16 tables métier `shop` **et aussi** les tables Django auth/admin/sessions manquantes. `deploy/start.sh` lance `migrate --noinput` au démarrage : **un simple démarrage du nouveau backend peut écrire en base**.

Avant tout déploiement, il faut :

- Sauvegarder PostgreSQL avec le plan déjà rédigé dans `docs/operations/PROJECT46_CONFIGURATION_MIGRATIONS.md`.
- Vérifier une **restauration isolée complète** ; `pg_restore --list` seul ne suffit pas.
- Examiner `manage.py migrate --plan` sur l'image candidate avec la base actuelle en lecture seule.
- Obtenir une **autorisation distincte** des migrations et de la fenêtre de maintenance.
- Installer / tester le correctif Test Runner et scanner dans l'app ValaDeploy selon `docs/operations/NEW_ARRIVALS_46_RELEASE.md`.
- Mettre à jour les seuls composants 98 et 99 par la route de mise à jour ciblée ; ne jamais effectuer de retry global incluant PostgreSQL.

**L'inversion des migrations et le rollback des conteneurs ne constituent pas une restauration sûre des données métier.**

## Limites importantes

- Les contenus de code collectés ont été **expurgés** de certaines valeurs ; l'assistant ne dispose pas de la base live et ne peut pas certifier `--apply` en production.
- La disponibilité S3, les identifiants, le certificat du domaine, l'état réel du pipeline et l'autorisation de migration restent à confirmer chez l'utilisateur.
- L'application Django utilise par défaut un backend email **console**, qui ne distribue pas réellement les emails de réinitialisation. Une configuration SMTP réelle ou une acceptation explicite du mode démonstration est nécessaire avant l'ouverture aux clients.
- Aucune suppression de vulnérabilité, baisse de seuil Security Gate ou modification du code de production n'est proposée.

**Verdict actuel : NO-GO** jusqu'à validation complète des prérequis réels.
