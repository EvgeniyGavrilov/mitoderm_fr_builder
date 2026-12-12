"""Lambda: one versioned JSON file in S3, no database or general-purpose editor API."""
import base64
import hashlib
import hmac
import json
import os
import boto3
from botocore.exceptions import ClientError

s3 = boto3.client('s3')
KEY = 'private/translations.json'
LIMIT = 2 * 1024 * 1024

def validate(value):
    if not isinstance(value, dict) or value.get('format') != 1 or not isinstance(value.get('entries'), dict):
        raise ValueError('Invalid document')
    if len(value['entries']) > 20000:
        raise ValueError('Too many entries')
    for key, patch in value['entries'].items():
        parts = json.loads(key)
        if not isinstance(parts, list) or len(parts) != 4 or not all(isinstance(x, str) for x in parts):
            raise ValueError('Invalid key')
        if not isinstance(patch, dict) or not patch:
            raise ValueError('Invalid translation')
        for lang, text in patch.items():
            if lang not in ('en', 'ru', 'he') or not isinstance(text, str) or not text.strip() or len(text) > 50000:
                raise ValueError('Invalid translation')
    return {'format': 1, 'entries': value['entries']}

def response(status, data):
    return {'statusCode': status, 'headers': {'Content-Type': 'application/json', 'Cache-Control': 'no-store'},
            'body': json.dumps(data, ensure_ascii=False)}

def handler(event, context):
    headers = {key.lower(): value for key, value in event.get('headers', {}).items()}
    digest = hashlib.sha256(headers.get('x-review-token', '').encode()).hexdigest()
    if not hmac.compare_digest(digest, os.environ['TOKEN_HASH']):
        return response(401, {'error': 'Unauthorized'})
    if event.get('rawPath') != '/translations':
        return response(404, {'error': 'Not found'})
    method = event['requestContext']['http']['method']
    try:
        if method == 'GET':
            try:
                result = s3.get_object(Bucket=os.environ['BUCKET'], Key=KEY)
                document = validate(json.loads(result['Body'].read()))
                return response(200, {'document': document, 'revision': result['ETag']})
            except ClientError as error:
                if error.response['Error']['Code'] != 'NoSuchKey':
                    raise
                return response(200, {'document': {'format': 1, 'entries': {}}, 'revision': None})
        if method != 'PUT':
            return response(405, {'error': 'Method not allowed'})
        raw = event.get('body') or ''
        if len(raw) > LIMIT * 2:
            return response(413, {'error': 'Too large'})
        raw = base64.b64decode(raw, validate=True) if event.get('isBase64Encoded') else raw.encode()
        if len(raw) > LIMIT:
            return response(413, {'error': 'Too large'})
        payload = json.loads(raw)
        document = validate(payload['document'])
        revision = payload['revision']
        if revision is not None and (not isinstance(revision, str) or len(revision) > 100):
            raise ValueError('Invalid revision')
        condition = {'IfMatch': revision} if revision is not None else {'IfNoneMatch': '*'}
        result = s3.put_object(Bucket=os.environ['BUCKET'], Key=KEY,
            Body=json.dumps(document, ensure_ascii=False).encode(), ContentType='application/json', **condition)
        return response(200, {'revision': result['ETag']})
    except (ValueError, TypeError, KeyError):
        return response(400, {'error': 'Invalid translation document'})
    except ClientError as error:
        if error.response['Error']['Code'] in ('PreconditionFailed', 'ConditionalRequestConflict'):
            return response(409, {'error': 'Concurrent update'})
        return response(500, {'error': 'Storage unavailable'})
