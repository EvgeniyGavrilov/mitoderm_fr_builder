#!/usr/bin/env bash
set -euo pipefail
bucket="$1"
volume="$2"
region="$3"
cloud-init status --wait
if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
fi
if ! swapon --show=NAME --noheadings | grep -qx '/swapfile'; then swapon /swapfile; fi
if ! grep -q '^/swapfile ' /etc/fstab; then echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi
volume_id="${volume//-/}"
device="/dev/disk/by-id/nvme-Amazon_Elastic_Block_Store_${volume_id}"
for attempt in $(seq 1 60); do
  if [ -b "$device" ]; then break; fi
  sleep 2
done
test -b "$device"
if ! blkid "$device" >/dev/null; then mkfs.ext4 "$device"; fi
mkdir -p /srv/mitoderm
if ! mountpoint -q /srv/mitoderm; then mount "$device" /srv/mitoderm; fi
uuid="$(blkid -s UUID -o value "$device")"
if ! grep -q "$uuid" /etc/fstab; then echo "UUID=$uuid /srv/mitoderm ext4 defaults,nofail 0 2" >> /etc/fstab; fi
mkdir -p /srv/mitoderm/runtime /srv/mitoderm/data
if [ ! -d /srv/mitoderm/workspace ]; then
  mkdir /srv/mitoderm/workspace
  aws s3 cp "s3://${bucket}/provision/source.tar.gz" /srv/mitoderm/runtime/source.tar.gz --region "$region" --only-show-errors
  tar -xzf /srv/mitoderm/runtime/source.tar.gz -C /srv/mitoderm/workspace --no-same-owner
fi
aws s3 cp "s3://${bucket}/provision/runtime.env" /srv/mitoderm/runtime/runtime.env --region "$region" --only-show-errors
chmod 600 /srv/mitoderm/runtime/runtime.env
chown -R 1000:1000 /srv/mitoderm/workspace /srv/mitoderm/data
docker build -t mitoderm-workspace:local - < /srv/mitoderm/workspace/cloud/workspace/Dockerfile
cat > /etc/systemd/system/mitoderm-workspace.service <<'UNIT'
[Unit]
Description=Mitoderm complete development workspace
Requires=docker.service
After=docker.service network-online.target
RequiresMountsFor=/srv/mitoderm
[Service]
Restart=always
RestartSec=10
TimeoutStopSec=40
ExecStartPre=-/usr/bin/docker rm -f mitoderm-workspace
ExecStart=/usr/bin/docker run --rm --name mitoderm-workspace --init --shm-size=1g --memory=1500m --memory-swap=5500m -p 80:8088 --env-file /srv/mitoderm/runtime/runtime.env -v /srv/mitoderm/workspace:/workspace -v /srv/mitoderm/data:/data mitoderm-workspace:local
ExecStop=/usr/bin/docker stop -t 25 mitoderm-workspace
[Install]
WantedBy=multi-user.target
UNIT
install -m 755 /srv/mitoderm/workspace/cloud/workspace/snapshot.sh /usr/local/bin/mitoderm-snapshot
printf 'WORKSPACE_BUCKET=%s\nAWS_DEFAULT_REGION=%s\n' "$bucket" "$region" > /srv/mitoderm/runtime/backup.env
cat > /etc/systemd/system/mitoderm-backup.service <<'UNIT'
[Unit]
Description=Mitoderm workspace source backup
[Service]
Type=oneshot
EnvironmentFile=/srv/mitoderm/runtime/backup.env
ExecStart=/usr/local/bin/mitoderm-snapshot
UNIT
cat > /etc/systemd/system/mitoderm-backup.timer <<'UNIT'
[Unit]
Description=Daily Mitoderm source backup
[Timer]
OnCalendar=daily
Persistent=true
RandomizedDelaySec=600
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now mitoderm-workspace.service mitoderm-backup.timer
echo 'Installed complete workspace; application dependencies are being installed.'
