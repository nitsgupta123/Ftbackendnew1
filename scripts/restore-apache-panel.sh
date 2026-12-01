#!/usr/bin/env bash
set -euo pipefail
BACKUP=$(ls -1dt /root/backups/ftadmin-* | head -1)
echo "Using backup: $BACKUP"
cp -a "$BACKUP/fayyaz.travel-le-ssl.conf" /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf
if [ -f "$BACKUP/ftadmin.conf" ]; then
  cp -a "$BACKUP/ftadmin.conf" /etc/apache2/sites-enabled/ftadmin.conf
fi
# Belt-and-suspenders: force panel proxies back to 4000
sed -i 's#127.0.0.1:4010/panel#127.0.0.1:4000/panel#g' /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf
sed -i '/ProxyPass[[:space:]]\+\/_next\//d;/ProxyPassReverse[[:space:]]\+\/_next\//d' /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf || true
apache2ctl configtest
systemctl reload apache2
echo "=== checks ==="
curl -sI http://127.0.0.1:4000/panel/ | head -8
curl -sI https://fayyaz.travel/panel/ | head -12
curl -s http://127.0.0.1:4000/health; echo
grep -n 'panel\|4010\|4000' /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf | head -30
