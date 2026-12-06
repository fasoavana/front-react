"""Tests hors production de la proposition de configuration. Aucun accès DB/Docker."""
import importlib.util
import pathlib
import unittest
from types import SimpleNamespace

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('p46', HERE/'project46_configure.py')
p46 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p46)


class PlanTests(unittest.TestCase):
    def test_front_and_back_contract(self):
        env = p46.nonsecret_environment('valadeploy.internal')
        self.assertEqual(env[98], {'NA_BACKEND_HOST':'reactdjango-back'})
        self.assertIn('reactdjango-front.valadeploy.internal',env[99]['DJANGO_ALLOWED_HOSTS'])
        self.assertEqual(env[99]['VALADEPLOY_DJANGO_TEST_SQLITE'],'1')
        self.assertEqual(env[99]['MEDIA_STORAGE'],'s3')
        self.assertEqual(env[99]['VALADEPLOY_MODE'],'1')
        self.assertEqual(env[99]['DJANGO_DEBUG'],'0')
        self.assertEqual(env[99]['FRONTEND_ORIGIN'],'https://reactdjango-front.valadeploy.internal')

    def test_test_env_does_not_reference_production(self):
        import json
        env = p46.nonsecret_environment('valadeploy.internal')[99]
        test = json.loads(env['VALADEPLOY_TEST_ENV_JSON'])
        self.assertEqual(test['MEDIA_STORAGE'],'local')
        self.assertEqual(test['VALADEPLOY_MODE'],'0')
        self.assertEqual(test['AWS_SECRET_ACCESS_KEY'],'')
        self.assertEqual(test['DJANGO_SECRET_KEY'],'')

    def test_reject_malicious_app_domain(self):
        for domain in ('example.invalid\nX=1','domain/evil','', 'a'*254, 'a..b'):
            with self.assertRaises(p46.StopConfiguration):
                p46.nonsecret_environment(domain)

    def test_s3_validation(self):
        p46.validate_s3('new-arrivals-assets','access','secret','https://s3.example.org','us-east-1')
        with self.assertRaises(p46.StopConfiguration):
            p46.validate_s3('x','access','secret','https://example.org','us-east-1')
        with self.assertRaises(p46.StopConfiguration):
            p46.validate_s3('bucket','access','secret','http://insecure.local','us-east-1')
        with self.assertRaises(p46.StopConfiguration):
            p46.validate_s3('bucket','access','secret','', '')

    def fake_project(self):
        proj=SimpleNamespace(slug='reactdjango', status='RUNNING')
        comps={97:SimpleNamespace(kind='DATABASE',volume_name='reactdjango-data_db')}
        for ident,e in p46.EXPECTED.items():
            comps[ident]=SimpleNamespace(repo_url=e['repo'],branch='master',
                build_mode='auto',port=e['old_port'],commit_hash=e['old_commit'],env_vars={})
        return proj,comps

    def test_protect_unrelated_component(self):
        proj,cs=self.fake_project()
        p46.assert_safe_to_apply(proj,cs,0)
        cs[97].volume_name='unknown'
        with self.assertRaises(p46.StopConfiguration):
            p46.assert_safe_to_apply(proj,cs,0)

    def test_conflict_detection(self):
        proj,cs=self.fake_project()
        with self.assertRaises(p46.StopConfiguration):
            p46.assert_safe_to_apply(proj,cs,1)
        cs[98].port=8080
        with self.assertRaises(p46.StopConfiguration):
            p46.assert_safe_to_apply(proj,cs,0)
        cs[98].port=80
        cs[99].env_vars={'EXISTING':'ciphertext'}
        with self.assertRaises(p46.StopConfiguration):
            p46.assert_safe_to_apply(proj,cs,0)

    def test_output_contains_only_missing_key_names(self):
        proj,cs=self.fake_project()
        report=p46.status_report(proj,cs,0,lambda x:x,
            p46.nonsecret_environment('valadeploy.internal'))
        self.assertFalse(report['ready_configuration'])
        self.assertIn('NA_BACKEND_HOST',report['components']['98']['parametres_non_satisfaits'])
        self.assertFalse(report['components']['98']['port_correct'])
        self.assertIn('DJANGO_SECRET_KEY',report['components']['99']['parametres_non_satisfaits'])

if __name__=='__main__':
    unittest.main()
