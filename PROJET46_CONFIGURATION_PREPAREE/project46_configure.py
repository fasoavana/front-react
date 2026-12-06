#!/usr/bin/env python3
"""Configuration ciblée du projet ValaDeploy 46 (98/99 uniquement).

MODE PAR DÉFAUT : --check, lecture seule, aucun déploiement.
--apply est une opération de production distincte, interactive et soumise à
approbation explicite de l'opérateur. Ne réalise ni migrations ni redémarrage.
Ne stocke jamais les secrets dans un fichier, un argument ou les journaux.

Exécution prévue *à l'intérieur du conteneur app de ValaDeploy*, avec ses
modules et sa connexion habituelle. Les APIs externes ne sont pas utilisées.
"""
from __future__ import annotations

import argparse
import getpass
import json
import re
import secrets
import sys
from urllib.parse import urlsplit

PROJECT_ID = 46
PROJECT_SLUG = "reactdjango"
EXPECTED = {
    98: {
        "repo": "https://github.com/fasoavana/front-react.git",
        "old_commit": "cd82d2406762083cb59e0a486301e7ea311ec67b",
        "old_port": 80,
        "new_port": 8080,
    },
    99: {
        "repo": "https://github.com/fasoavana/back_django.git",
        "old_commit": "011a3dbb8d9c706170d4b449732db199d293c289",
        "old_port": 8000,
        "new_port": 8000,
    },
}


class StopConfiguration(Exception):
    """Arrêt sûr, sans changement de production."""


def nonsecret_environment(domain: str) -> dict[int, dict[str, str]]:
    """Configuration exacte, sauf les valeurs qui doivent rester secrètes."""
    if not isinstance(domain, str) or not re.fullmatch(
        r"[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?", domain
    ) or len(domain) > 253 or ".." in domain:
        raise StopConfiguration("APP_DOMAIN invalide : impossible de préparer les hôtes")
    front = f"reactdjango-front.{domain}"
    back = f"reactdjango-back.{domain}"
    return {
        98: {"NA_BACKEND_HOST": "reactdjango-back"},
        99: {
            "DJANGO_DEBUG": "0",
            "DJANGO_ALLOWED_HOSTS": ",".join((
                "localhost", "127.0.0.1", "reactdjango-back", front, back
            )),
            "CSRF_TRUSTED_ORIGINS": f"https://{front},https://{back}",
            "FRONTEND_ORIGIN": f"https://{front}",
            "VALADEPLOY_MODE": "1",
            "MEDIA_STORAGE": "s3",
            "NA_SEED_CATALOG": "0",
            "CELERY_TASK_ALWAYS_EAGER": "1",
            "VALADEPLOY_DJANGO_TEST_SQLITE": "1",
            "VALADEPLOY_TEST_ENV_JSON": json.dumps({
                "VALADEPLOY_MODE": "0",
                "MEDIA_STORAGE": "local",
                "AWS_ACCESS_KEY_ID": "",
                "AWS_SECRET_ACCESS_KEY": "",
                "DJANGO_SECRET_KEY": "",
                "CACHE_URL": "",
                "SENTRY_DSN": "",
                "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
            }, separators=(",", ":")),
        },
    }


def validate_s3(bucket: str, key: str, password: str, endpoint: str, region: str) -> None:
    if not (3 <= len(bucket) <= 63) or not re.fullmatch(r"[a-z0-9][a-z0-9.-]*[a-z0-9]", bucket):
        raise StopConfiguration("Nom de bucket S3 invalide")
    if not key.strip() or not password.strip():
        raise StopConfiguration("Identifiants S3 incomplets")
    if any(c.isspace() for c in key):
        raise StopConfiguration("Identifiant S3 invalide")
    if endpoint:
        parsed = urlsplit(endpoint)
        if (parsed.scheme != "https" or not parsed.netloc or parsed.username
                or parsed.password or parsed.path not in ("", "/")
                or parsed.query or parsed.fragment):
            raise StopConfiguration("Endpoint S3 : URL HTTPS sans identifiants ni chemin requise")
    elif not region:
        raise StopConfiguration("Pour AWS S3 sans endpoint personnalisé, la région est requise")
    if region and not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,62}", region):
        raise StopConfiguration("Région S3 invalide")


def collect_secrets() -> dict[str, str]:
    if not sys.stdin.isatty():
        raise StopConfiguration("Un terminal interactif est requis ; aucun secret en argument/variable CLI")
    print("Clé Django : génération cryptographique, jamais affichée et persistée chiffrée.")
    bucket = input("Nom du bucket S3 approuvé : ").strip()
    region = input("Région S3 (vide si non applicable) : ").strip()
    endpoint = input("Endpoint HTTPS S3 (vide pour AWS S3 standard) : ").strip()
    access_key = getpass.getpass("Identifiant d'accès S3 (saisie masquée) : ").strip()
    secret_key = getpass.getpass("Clé secrète S3 (saisie masquée) : ")
    validate_s3(bucket, access_key, secret_key, endpoint, region)
    values = {
        "DJANGO_SECRET_KEY": secrets.token_urlsafe(64),
        "AWS_STORAGE_BUCKET_NAME": bucket,
        "AWS_ACCESS_KEY_ID": access_key,
        "AWS_SECRET_ACCESS_KEY": secret_key,
    }
    if endpoint:
        values["AWS_S3_ENDPOINT_URL"] = endpoint
    if region:
        values["AWS_S3_REGION_NAME"] = region
    return values


def runtime_modules():
    # Imports tardifs : unittest local ne nécessite ni ValaDeploy ni PostgreSQL.
    from sqlalchemy import select, text
    from sqlalchemy.orm import Session
    from app.core.config import settings
    from app.core.security import decrypt_data
    try:
        from app.core.security import encrypt_data
    except ImportError:
        encrypt_data = None  # Mode --check toujours disponible, --apply interdit.
    from app.db.database import engine
    from app.models.project import Project, ProjectComponent
    return select, text, Session, settings, encrypt_data, decrypt_data, engine, Project, ProjectComponent


def _status(value) -> str:
    return str(getattr(value, "name", value)).upper().split(".")[-1]


def read_state(session, select, text, Project, ProjectComponent, *, lock: bool):
    p_query = select(Project).where(Project.id == PROJECT_ID)
    c_query = select(ProjectComponent).where(ProjectComponent.project_id == PROJECT_ID)
    if lock:
        p_query = p_query.with_for_update(nowait=True)
        c_query = c_query.with_for_update(nowait=True)
    project = session.execute(p_query).scalar_one_or_none()
    components = {c.id: c for c in session.execute(c_query).scalars()}
    active = session.execute(text(
        "SELECT count(*) FROM deployment_runs WHERE finished_at IS NULL"
    )).scalar_one()
    return project, components, active


def assert_safe_to_apply(project, components, active) -> None:
    if project is None or project.slug != PROJECT_SLUG or _status(project.status) != "RUNNING":
        raise StopConfiguration("Projet 46 absent, slug divergent ou projet non RUNNING")
    if active != 0:
        raise StopConfiguration("Pipeline actif : configuration interdite")
    if set(components) != {97, 98, 99}:
        raise StopConfiguration("Ensemble des composants différent de {97,98,99}")
    db = components[97]
    if _status(db.kind) != "DATABASE":
        raise StopConfiguration("Composant 97 inattendu : refus de modifier la configuration")
    if db.volume_name != "reactdjango-data_db":
        raise StopConfiguration("Volume PostgreSQL inattendu : arrêt protecteur")
    for ident in (98, 99):
        c = components[ident]
        expected = EXPECTED[ident]
        if (c.repo_url != expected["repo"] or c.branch != "master"
                or c.build_mode != "auto" or c.port != expected["old_port"]
                or c.commit_hash != expected["old_commit"]
                or not isinstance(c.env_vars, (dict, type(None)))
                or bool(c.env_vars)):
            raise StopConfiguration(
                f"Composant {ident} modifié depuis le diagnostic : arrêt (aucun écrasement)"
            )


def status_report(project, components, active, decrypt_data, nonsecret: dict[int, dict[str, str]]):
    result = {"project": PROJECT_ID, "phase": "lecture_seule", "active_runs": int(active)}
    if (project is None or set(components) != {97, 98, 99}
            or project.slug != PROJECT_SLUG
            or _status(project.status) != "RUNNING"
            or components[97].volume_name != "reactdjango-data_db"):
        result["ready_configuration"] = False
        result["reason"] = "structure_projet_ou_volume_inattendu"
        return result
    result["components"] = {}
    all_ok = active == 0
    for ident in (98,99):
        c = components[ident]
        try:
            current = {k: decrypt_data(str(v)) for k,v in (c.env_vars or {}).items()}
        except Exception:
            current = {}
        missing = sorted(k for k,v in nonsecret[ident].items() if current.get(k) != v)
        if ident == 99:
            missing += [k for k in (
                "DJANGO_SECRET_KEY", "AWS_STORAGE_BUCKET_NAME",
                "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"
            ) if not current.get(k)]
        port_ok = c.port == EXPECTED[ident]["new_port"]
        metadata_ok = (c.repo_url == EXPECTED[ident]["repo"]
                       and c.branch == "master" and c.build_mode == "auto")
        result["components"][str(ident)] = {
            "port_correct": bool(port_ok),
            "depot_branche_build_corrects": bool(metadata_ok),
            "parametres_non_satisfaits": sorted(set(missing)),
            "secrets_affiches": False,
        }
        all_ok &= port_ok and metadata_ok and not missing
    result["ready_configuration"] = bool(all_ok)
    result["note"] = "Ne valide ni accès S3, ni sauvegarde, ni migration, ni pipeline"
    return result


def do_check(modules):
    select, text, Session, settings, encrypt_data, decrypt_data, engine, Project, ProjectComponent = modules
    desired = nonsecret_environment(settings.APP_DOMAIN)
    with Session(engine) as session:
        project, components, active = read_state(session, select, text, Project, ProjectComponent, lock=False)
        report = status_report(project, components, active, decrypt_data, desired)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report.get("ready_configuration") else 2


def do_apply(modules):
    select, text, Session, settings, encrypt_data, decrypt_data, engine, Project, ProjectComponent = modules
    if encrypt_data is None:
        raise StopConfiguration("API de chiffrement absente : ne pas appliquer")
    desired = nonsecret_environment(settings.APP_DOMAIN)
    # Première relecture AVANT de demander des secrets.
    with Session(engine) as session:
        project, components, active = read_state(session, select, text, Project, ProjectComponent, lock=False)
        assert_safe_to_apply(project, components, active)
    print("OPÉRATION DE PRODUCTION : modifie port/env_vars chiffrés de 98 et 99.")
    print("Ne modifie PAS 97, ne redémarre rien, ne lance aucune migration.")
    print("Ne pas poursuivre sans autorisation de configuration et sauvegarde planifiée.")
    if input("Tapez exactement 'AUTORISER PROJET 46' : ") != "AUTORISER PROJET 46":
        raise StopConfiguration("Confirmation refusée")
    secrets_values = collect_secrets()
    desired[99].update(secrets_values)
    # Bloquer l'application si la fonction de chiffrement ne fait pas un aller-retour valide.
    encrypted = {}
    for ident in (98,99):
        encrypted[ident] = {}
        for key, value in desired[ident].items():
            token = encrypt_data(value)
            if not isinstance(token, str) or decrypt_data(token) != value:
                raise StopConfiguration("Chiffrement des variables indisponible ou invalide")
            encrypted[ident][key] = token
    # Transaction unique. Les verrous et la relecture empêchent une écriture sur un état divergent.
    with Session(engine) as session:
        with session.begin():
            project, components, active = read_state(session, select, text, Project, ProjectComponent, lock=True)
            assert_safe_to_apply(project, components, active)
            components[98].port = EXPECTED[98]["new_port"]
            components[98].env_vars = dict(encrypted[98])
            components[99].env_vars = dict(encrypted[99])
    # Effacement logique des références en fin de processus; les secrets ne sont pas journalisés.
    del encrypted, desired, secrets_values
    print("Configuration enregistrée pour 98/99 UNIQUEMENT ; aucune migration ni relance.")
    print("Relancer --check et le précontrôle ValaDeploy, puis vérifier S3 et la sauvegarde.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check", action="store_true", help="Lecture seule (par défaut)")
    action.add_argument("--apply", action="store_true", help="Mutation de production, approbation explicite")
    args = parser.parse_args()
    try:
        modules = runtime_modules()
        return do_apply(modules) if args.apply else do_check(modules)
    except StopConfiguration as exc:
        print(f"NO-GO : {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        # Ne jamais imprimer les exceptions SQL/Fernet contenant potentiellement des secrets.
        print(f"NO-GO : échec contrôlé ({type(exc).__name__}); aucune confirmation de succès", file=sys.stderr)
        return 3


if __name__ == "__main__":
    raise SystemExit(main())
