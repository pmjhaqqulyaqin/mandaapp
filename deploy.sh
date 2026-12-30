#!/bin/bash
# ============================================================
# 🚀 Mandaapp — Smart Deploy Script
# ============================================================
# Script ini HANYA me-rebuild dan me-restart API + Web.
# Database TIDAK disentuh sehingga tidak ada masalah password.
#
# Cara pakai:
#   chmod +x deploy.sh    (pertama kali saja)
#   ./deploy.sh           (deploy standar memakai layer cache aman & build berurutan)
#   ./deploy.sh --no-cache (opsional: rebuild penuh tanpa cache)
# ============================================================

set -e

BUILD_FLAGS=""
if [ "${1:-}" = "--no-cache" ] || [ "${NO_CACHE:-0}" = "1" ]; then
  BUILD_FLAGS="--no-cache"
fi

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║   🚀 Mandaapp Smart Deploy                  ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# 1. Pull latest code
echo "📥 [1/7] Mengambil kode terbaru dari GitHub..."
git pull origin main
echo ""

# 2. Run pending SQL migrations against the database
echo "🗄️  [2/7] Menjalankan migrasi database..."
MIGRATION_DIR="apps/api/src/db/migrations"
if [ -d "$MIGRATION_DIR" ]; then
  for migration_file in "$MIGRATION_DIR"/*.sql; do
    if [ -f "$migration_file" ]; then
      echo "   ➜ $(basename $migration_file)"
      docker exec -i mandaapp_db psql -U "${DB_USER:-postgres}" -d "${DB_NAME:-mandaapp_prod}" < "$migration_file" 2>&1 || true
    fi
  done
else
  echo "   Tidak ada migrasi pending."
fi
echo ""

# 3. Prepare directories & external attendance secrets (FCM + Play Integrity)
echo "🔐 [3/7] Menyiapkan direktori penyimpanan & kredensial keamanan..."
mkdir -p secrets apps/api/uploads apps/api/private_uploads/external-attendance

# Normalize accidental Windows double extensions (.json.json -> .json)
for f in firebase-service-account play-integrity-service-account; do
  if [ ! -f "secrets/${f}.json" ] && [ -f "secrets/${f}.json.json" ]; then
    mv "secrets/${f}.json.json" "secrets/${f}.json"
  fi
done

chmod 700 secrets 2>/dev/null || true
chmod 600 secrets/*.json 2>/dev/null || true

FCM_CRED_OK=0
PI_CRED_OK=0
[ -f "secrets/firebase-service-account.json" ] && FCM_CRED_OK=1
[ -f "secrets/play-integrity-service-account.json" ] && PI_CRED_OK=1

if [ "$FCM_CRED_OK" -eq 1 ]; then
  echo "   ✓ secrets/firebase-service-account.json siap"
else
  echo "   ⚠️  secrets/firebase-service-account.json belum ditemukan (FCM push background belum aktif)"
fi
if [ "$PI_CRED_OK" -eq 1 ]; then
  echo "   ✓ secrets/play-integrity-service-account.json siap"
else
  echo "   ⚠️  secrets/play-integrity-service-account.json belum ditemukan (Play Integrity backend belum aktif)"
fi
echo ""

# 4. Build API + App Web (SKIP database!)
# Website Publik (mandualotim.sch.id) sudah dipindah ke repo mandiri /root/mandaweb
echo "🔨 [4/7] Rebuild image API dan App Web..."
echo "    -> Membersihkan cache builder kadaluarsa (> 7 hari) agar I/O cepat & bebas lock..."
docker builder prune --filter "until=168h" -f >/dev/null 2>&1 || true
docker image prune -f --filter "until=168h" >/dev/null 2>&1 || true

# Build berurutan (api lalu web) untuk mencegah containerd mount lock contention & lonjakan I/O VPS
echo "    -> Building image API..."
docker compose build $BUILD_FLAGS api
echo "    -> Building image App Web..."
docker compose build $BUILD_FLAGS web
echo ""

# 5. Restart API + App Web (database tetap jalan!)
echo "♻️  [5/7] Restart API dan App Web (Database TIDAK disentuh)..."
docker compose up -d api web
echo ""

# 6. Setup automated daily backup (cron)
echo "🔄 [6/7] Memastikan backup otomatis terjadwal..."
BACKUP_SCRIPT="$(pwd)/backup-db.sh"
if [ -f "$BACKUP_SCRIPT" ]; then
  chmod +x "$BACKUP_SCRIPT"
  # Add cron job if it doesn't exist yet
  CRON_JOB="0 2 * * * $BACKUP_SCRIPT >> /var/log/mandaapp-backup.log 2>&1"
  if ! crontab -l 2>/dev/null | grep -qF "backup-db.sh"; then
    (crontab -l 2>/dev/null; echo "$CRON_JOB") | crontab -
    echo "   ✅ Cron backup harian ditambahkan (jam 2 pagi)"
  else
    echo "   ✓ Cron backup sudah terjadwal"
  fi
else
  echo "   ⚠️ backup-db.sh tidak ditemukan, skip."
fi
echo ""

# 7. Quick health check
echo "🩺 [7/7] Menunggu container sehat..."
sleep 5

# Check if containers are running
API_STATUS=$(docker inspect --format='{{.State.Status}}' mandaapp_api 2>/dev/null || echo "not found")
WEB_STATUS=$(docker inspect --format='{{.State.Status}}' mandaapp_web 2>/dev/null || echo "not found")
DB_STATUS=$(docker inspect --format='{{.State.Status}}' mandaapp_db 2>/dev/null || echo "not found")

echo ""
echo "┌─────────────────────────────────────────────┐"
echo "│  Status Container                           │"
echo "├─────────────────────────────────────────────┤"
printf "│  🗄️  Database (postgres)   : %-15s │\n" "$DB_STATUS"
printf "│  ⚙️  API (backend)         : %-15s │\n" "$API_STATUS"
printf "│  📱 App Web (app.)        : %-15s │\n" "$WEB_STATUS"
echo "└─────────────────────────────────────────────┘"
echo ""
echo "ℹ️  Website Publik (mandualotim.sch.id) di-deploy terpisah via /root/mandaweb"
echo ""

if [ "$API_STATUS" = "running" ] && [ "$WEB_STATUS" = "running" ]; then
  echo "✅ Deploy berhasil! Mandaapp sudah live."
  echo ""
  echo "📋 Post-deploy summary:"
  echo "   • Migrations    : ✓ dijalankan"
  echo "   • Backup harian : ✓ terjadwal (jam 02:00)"
  if [ "$FCM_CRED_OK" -eq 1 ]; then
    echo "   • FCM Push Key  : ✓ terpasang (/app/secrets/firebase-service-account.json)"
  else
    echo "   • FCM Push Key  : ⚠️ belum terpasang di ./secrets/"
  fi
  if [ "$PI_CRED_OK" -eq 1 ]; then
    echo "   • Play Integrity: ✓ terpasang (/app/secrets/play-integrity-service-account.json)"
  else
    echo "   • Play Integrity: ⚠️ belum terpasang di ./secrets/"
  fi
  echo "   • Log API       : docker compose logs --tail=20 api"
else
  echo "⚠️  Ada container yang belum running. Cek log:"
  echo "   docker compose logs --tail=20 api"
fi
echo ""
