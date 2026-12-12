"""CloudFormation template generator; no SDK or additional dependencies needed locally."""
from pathlib import Path

def template():
    return {
      'AWSTemplateFormatVersion': '2010-09-09',
      'Description': 'Mitoderm translation review: static site, private source archive and versioned JSON; no database',
      'Parameters': {'TokenHash': {'Type': 'String', 'NoEcho': True}},
      'Resources': {
        'Files': {'Type': 'AWS::S3::Bucket', 'DeletionPolicy': 'Retain', 'UpdateReplacePolicy': 'Retain', 'Properties': {
          'VersioningConfiguration': {'Status': 'Enabled'},
          'BucketEncryption': {'ServerSideEncryptionConfiguration': [{'ServerSideEncryptionByDefault': {'SSEAlgorithm': 'AES256'}}]},
          'PublicAccessBlockConfiguration': {'BlockPublicAcls': True, 'BlockPublicPolicy': True, 'IgnorePublicAcls': True, 'RestrictPublicBuckets': True}}},
        'OriginAccess': {'Type': 'AWS::CloudFront::OriginAccessControl', 'Properties': {'OriginAccessControlConfig': {
          'Name': {'Fn::Sub': '${AWS::StackName}-s3'}, 'OriginAccessControlOriginType': 's3', 'SigningBehavior': 'always', 'SigningProtocol': 'sigv4'}}},
        'Routes': {'Type': 'AWS::CloudFront::Function', 'Properties': {
          'Name': {'Fn::Sub': '${AWS::StackName}-routes'}, 'AutoPublish': True,
          'FunctionConfig': {'Comment': 'SPA routes only; assets retain real 404 responses', 'Runtime': 'cloudfront-js-2.0'},
          'FunctionCode': "function handler(event) { var r = event.request; if (r.uri === '/' || !r.uri.split('/').pop().includes('.')) r.uri = '/index.html'; return r; }"}},
        'Site': {'Type': 'AWS::CloudFront::Distribution', 'Properties': {'DistributionConfig': {
          'Enabled': True, 'Comment': 'Mitoderm translation review', 'DefaultRootObject': 'index.html', 'PriceClass': 'PriceClass_100',
          'Origins': [{'Id': 'files', 'DomainName': {'Fn::GetAtt': ['Files', 'RegionalDomainName']}, 'OriginPath': '/site',
            'OriginAccessControlId': {'Ref': 'OriginAccess'}, 'S3OriginConfig': {'OriginAccessIdentity': ''}}],
          'DefaultCacheBehavior': {'TargetOriginId': 'files', 'ViewerProtocolPolicy': 'redirect-to-https', 'Compress': True,
            'AllowedMethods': ['GET', 'HEAD', 'OPTIONS'],
            'CachePolicyId': '658327ea-f89d-4fab-a63d-7e88639e58f6',
            'FunctionAssociations': [{'EventType': 'viewer-request', 'FunctionARN': {'Fn::GetAtt': ['Routes', 'FunctionARN']}}]},
          'ViewerCertificate': {'CloudFrontDefaultCertificate': True}}}},
        'FilesPolicy': {'Type': 'AWS::S3::BucketPolicy', 'Properties': {'Bucket': {'Ref': 'Files'}, 'PolicyDocument': {
          'Version': '2012-10-17', 'Statement': [{'Effect': 'Allow', 'Principal': {'Service': 'cloudfront.amazonaws.com'},
            'Action': 's3:GetObject', 'Resource': {'Fn::Sub': '${Files.Arn}/site/*'},
            'Condition': {'StringEquals': {'AWS:SourceArn': {'Fn::Sub': 'arn:${AWS::Partition}:cloudfront::${AWS::AccountId}:distribution/${Site}'}}}}]}}},
        'ApiRole': {'Type': 'AWS::IAM::Role', 'Properties': {
          'AssumeRolePolicyDocument': {'Version': '2012-10-17', 'Statement': [{'Effect': 'Allow', 'Principal': {'Service': 'lambda.amazonaws.com'}, 'Action': 'sts:AssumeRole'}]},
          'ManagedPolicyArns': [{'Fn::Sub': 'arn:${AWS::Partition}:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole'}],
          'Policies': [{'PolicyName': 'TranslationsOnly', 'PolicyDocument': {'Version': '2012-10-17', 'Statement': [{
            'Effect': 'Allow', 'Action': ['s3:GetObject', 's3:PutObject'], 'Resource': {'Fn::Sub': '${Files.Arn}/private/translations.json'}}]}}]}},
        'Api': {'Type': 'AWS::Lambda::Function', 'Properties': {
          'Runtime': 'python3.12', 'Handler': 'index.handler', 'Timeout': 15, 'MemorySize': 128,
          'Role': {'Fn::GetAtt': ['ApiRole', 'Arn']},
          'Environment': {'Variables': {'BUCKET': {'Ref': 'Files'}, 'TOKEN_HASH': {'Ref': 'TokenHash'}}},
          'Code': {'ZipFile': Path(__file__).with_name('handler.py').read_text()}}},
        'ApiLogs': {'Type': 'AWS::Logs::LogGroup', 'Properties': {'LogGroupName': {'Fn::Sub': '/aws/lambda/${Api}'}, 'RetentionInDays': 14}},
        'ApiUrl': {'Type': 'AWS::Lambda::Url', 'Properties': {
          'TargetFunctionArn': {'Ref': 'Api'}, 'AuthType': 'NONE',
          'Cors': {'AllowOrigins': [{'Fn::Sub': 'https://${Site.DomainName}'}],
                   'AllowMethods': ['GET', 'PUT'], 'AllowHeaders': ['content-type', 'x-review-token'], 'MaxAge': 300}}},
        'UrlPermission': {'Type': 'AWS::Lambda::Permission', 'Properties': {'FunctionName': {'Ref': 'Api'}, 'Action': 'lambda:InvokeFunctionUrl', 'Principal': '*', 'FunctionUrlAuthType': 'NONE'}},
        'InvokePermission': {'Type': 'AWS::Lambda::Permission', 'Properties': {'FunctionName': {'Ref': 'Api'}, 'Action': 'lambda:InvokeFunction', 'Principal': '*', 'InvokedViaFunctionUrl': True}},
      },
      'Outputs': {
        'Bucket': {'Value': {'Ref': 'Files'}}, 'Distribution': {'Value': {'Ref': 'Site'}},
        'SiteUrl': {'Value': {'Fn::Sub': 'https://${Site.DomainName}'}},
        'ApiUrl': {'Value': {'Fn::GetAtt': ['ApiUrl', 'FunctionUrl']}},
      },
    }
