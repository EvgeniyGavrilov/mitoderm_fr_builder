def template():
    return {
        'AWSTemplateFormatVersion': '2010-09-09',
        'Description': 'Private persistent Mitoderm development workspace',
        'Parameters': {
            'VpcId': {'Type': 'AWS::EC2::VPC::Id'},
            'SubnetId': {'Type': 'AWS::EC2::Subnet::Id'},
            'AvailabilityZone': {'Type': 'String'},
            'CloudFrontPrefixList': {'Type': 'String'},
            'OriginSecret': {'Type': 'String', 'NoEcho': True},
            'InstanceType': {'Type': 'String', 'Default': 't4g.small'},
            'Ami': {'Type': 'AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>',
                    'Default': '/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64'},
        },
        'Resources': {
            'Backups': {'Type': 'AWS::S3::Bucket', 'DeletionPolicy': 'Retain', 'UpdateReplacePolicy': 'Retain', 'Properties': {
                'VersioningConfiguration': {'Status': 'Enabled'},
                'BucketEncryption': {'ServerSideEncryptionConfiguration': [{'ServerSideEncryptionByDefault': {'SSEAlgorithm': 'AES256'}}]},
                'PublicAccessBlockConfiguration': {'BlockPublicAcls': True, 'BlockPublicPolicy': True, 'IgnorePublicAcls': True, 'RestrictPublicBuckets': True},
                'LifecycleConfiguration': {'Rules': [
                    {'Id': 'OldSnapshots', 'Status': 'Enabled', 'Prefix': 'snapshots/', 'ExpirationInDays': 7,
                     'NoncurrentVersionExpiration': {'NoncurrentDays': 7}},
                    {'Id': 'OldExports', 'Status': 'Enabled', 'Prefix': 'exports/', 'NoncurrentVersionExpiration': {'NoncurrentDays': 7}},
                    {'Id': 'OldProvisionArchives', 'Status': 'Enabled', 'Prefix': 'provision/', 'NoncurrentVersionExpiration': {'NoncurrentDays': 7}},
                    {'Id': 'IncompleteUploads', 'Status': 'Enabled', 'Prefix': '', 'AbortIncompleteMultipartUpload': {'DaysAfterInitiation': 7}},
                ]},
            }},
            'WorkspaceDisk': {'Type': 'AWS::EC2::Volume', 'DeletionPolicy': 'Retain', 'UpdateReplacePolicy': 'Retain', 'Properties': {
                'AvailabilityZone': {'Ref': 'AvailabilityZone'}, 'Encrypted': True, 'Size': 10, 'VolumeType': 'gp3',
                'Tags': [{'Key': 'Name', 'Value': 'mitoderm-workspace-data'}],
            }},
            'Role': {'Type': 'AWS::IAM::Role', 'Properties': {
                'AssumeRolePolicyDocument': {'Version': '2012-10-17', 'Statement': [{'Effect': 'Allow', 'Principal': {'Service': 'ec2.amazonaws.com'}, 'Action': 'sts:AssumeRole'}]},
                'ManagedPolicyArns': [{'Fn::Sub': 'arn:${AWS::Partition}:iam::aws:policy/AmazonSSMManagedInstanceCore'}],
                'Policies': [{'PolicyName': 'WorkspaceBackups', 'PolicyDocument': {'Version': '2012-10-17', 'Statement': [
                    {'Effect': 'Allow', 'Action': 's3:ListBucket', 'Resource': {'Fn::GetAtt': ['Backups', 'Arn']}},
                    {'Effect': 'Allow', 'Action': ['s3:GetObject', 's3:PutObject', 's3:GetObjectTagging', 's3:PutObjectTagging'], 'Resource': {'Fn::Sub': '${Backups.Arn}/*'}},
                ]}}],
            }},
            'Profile': {'Type': 'AWS::IAM::InstanceProfile', 'Properties': {'Roles': [{'Ref': 'Role'}]}},
            'Firewall': {'Type': 'AWS::EC2::SecurityGroup', 'Properties': {
                'GroupDescription': 'CloudFront to private development gateway only; management through SSM', 'VpcId': {'Ref': 'VpcId'},
                'SecurityGroupIngress': [{'IpProtocol': 'tcp', 'FromPort': 80, 'ToPort': 80, 'SourcePrefixListId': {'Ref': 'CloudFrontPrefixList'}}],
            }},
            'Machine': {'Type': 'AWS::EC2::Instance', 'Properties': {
                'ImageId': {'Ref': 'Ami'}, 'InstanceType': {'Ref': 'InstanceType'}, 'SubnetId': {'Ref': 'SubnetId'},
                'CreditSpecification': {'CPUCredits': 'standard'},
                'SecurityGroupIds': [{'Ref': 'Firewall'}], 'IamInstanceProfile': {'Ref': 'Profile'},
                'MetadataOptions': {'HttpTokens': 'required', 'HttpPutResponseHopLimit': 1},
                'BlockDeviceMappings': [{'DeviceName': '/dev/xvda', 'Ebs': {'VolumeSize': 20, 'VolumeType': 'gp3', 'Encrypted': True, 'DeleteOnTermination': True}}],
                'Tags': [{'Key': 'Name', 'Value': 'mitoderm-workspace'}],
                'UserData': {'Fn::Base64': '#!/bin/bash\nset -euxo pipefail\ndnf install -y docker git util-linux\nsystemctl enable --now docker amazon-ssm-agent\n'},
            }},
            'DiskAttachment': {'Type': 'AWS::EC2::VolumeAttachment', 'Properties': {'Device': '/dev/sdf', 'InstanceId': {'Ref': 'Machine'}, 'VolumeId': {'Ref': 'WorkspaceDisk'}}},
            'PublicIP': {'Type': 'AWS::EC2::EIP', 'Properties': {'Domain': 'vpc', 'InstanceId': {'Ref': 'Machine'}}},
            'Site': {'Type': 'AWS::CloudFront::Distribution', 'Properties': {'DistributionConfig': {
                'Enabled': True, 'Comment': 'Private Mitoderm full development workspace', 'PriceClass': 'PriceClass_100',
                'Origins': [{'Id': 'workspace', 'DomainName': {'Fn::Join': ['', ['ec2-', {'Fn::Join': ['-', {'Fn::Split': ['.', {'Ref': 'PublicIP'}]}]}, {'Fn::Sub': '.${AWS::Region}.compute.amazonaws.com'}]]},
                    'CustomOriginConfig': {'HTTPPort': 80, 'HTTPSPort': 443, 'OriginProtocolPolicy': 'http-only', 'OriginReadTimeout': 60},
                    'OriginCustomHeaders': [{'HeaderName': 'X-Workspace-Origin', 'HeaderValue': {'Ref': 'OriginSecret'}}],
                }],
                'DefaultCacheBehavior': {'TargetOriginId': 'workspace', 'ViewerProtocolPolicy': 'redirect-to-https', 'Compress': True,
                    'AllowedMethods': ['GET', 'HEAD', 'OPTIONS', 'PUT', 'PATCH', 'POST', 'DELETE'],
                    'CachePolicyId': '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
                    'OriginRequestPolicyId': '216adef6-5c7f-47e4-b989-5492eafa07d3'},
                'ViewerCertificate': {'CloudFrontDefaultCertificate': True},
            }}},
        },
        'Outputs': {
            'Instance': {'Value': {'Ref': 'Machine'}}, 'Volume': {'Value': {'Ref': 'WorkspaceDisk'}},
            'Bucket': {'Value': {'Ref': 'Backups'}}, 'Distribution': {'Value': {'Ref': 'Site'}},
            'SiteUrl': {'Value': {'Fn::Sub': 'https://${Site.DomainName}'}},
        },
    }
