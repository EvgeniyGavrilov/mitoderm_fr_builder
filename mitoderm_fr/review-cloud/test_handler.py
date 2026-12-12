import hashlib
import importlib.util
import io
import json
import os
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import Mock

class ClientError(Exception):
    def __init__(self, code):
        self.response = {'Error': {'Code': code}}

s3 = Mock()
sys.modules['boto3'] = types.SimpleNamespace(client=lambda _: s3)
sys.modules['botocore.exceptions'] = types.SimpleNamespace(ClientError=ClientError)
os.environ['BUCKET'] = 'test-bucket'
os.environ['TOKEN_HASH'] = hashlib.sha256(b'test-secret').hexdigest()
spec = importlib.util.spec_from_file_location('handler', Path(__file__).with_name('handler.py'))
handler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(handler)

def event(method='GET', body=None, token='test-secret'):
    return {'requestContext': {'http': {'method': method}}, 'rawPath': '/translations',
            'headers': {'x-review-token': token}, 'body': json.dumps(body) if body else ''}

class HandlerTests(unittest.TestCase):
    def setUp(self):
        s3.reset_mock(side_effect=True, return_value=True)

    def test_no_storage_access_without_token(self):
        self.assertEqual(handler.handler(event(token='wrong'), None)['statusCode'], 401)
        s3.get_object.assert_not_called()
        s3.put_object.assert_not_called()

    def test_read_returns_content_and_revision(self):
        document = {'format': 1, 'entries': {}}
        s3.get_object.return_value = {'Body': io.BytesIO(json.dumps(document).encode()), 'ETag': '"v1"'}
        response = handler.handler(event(), None)
        self.assertEqual(json.loads(response['body']), {'document': document, 'revision': '"v1"'})

    def test_save_is_conditional_and_conflict_is_reported(self):
        s3.put_object.side_effect = ClientError('PreconditionFailed')
        response = handler.handler(event('PUT', {'document': {'format': 1, 'entries': {}}, 'revision': '"v1"'}), None)
        self.assertEqual(response['statusCode'], 409)
        self.assertEqual(s3.put_object.call_args.kwargs['IfMatch'], '"v1"')

    def test_rejects_malformed_and_empty_translations(self):
        key = json.dumps(['title', 'Title', 'Название', 'כותרת'])
        for document in [{'format': 2, 'entries': {}}, {'format': 1, 'entries': {'bad': {'ru': 'New'}}},
                         {'format': 1, 'entries': {key: {'ru': ''}}}]:
            self.assertEqual(handler.handler(event('PUT', {'document': document, 'revision': None}), None)['statusCode'], 400)
        s3.put_object.assert_not_called()

    def test_initial_save_does_not_overwrite_existing_file(self):
        s3.put_object.return_value = {'ETag': '"new"'}
        result = handler.handler(event('PUT', {'document': {'format': 1, 'entries': {}}, 'revision': None}), None)
        self.assertEqual(result['statusCode'], 200)
        self.assertEqual(s3.put_object.call_args.kwargs['IfNoneMatch'], '*')

    def test_storage_failure_is_not_reported_as_an_empty_file(self):
        s3.get_object.side_effect = ClientError('AccessDenied')
        self.assertEqual(handler.handler(event(), None)['statusCode'], 500)

if __name__ == '__main__':
    unittest.main()
