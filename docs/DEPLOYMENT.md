# MODASKOP — DOCKER & COOLIFY DEPLOYMENT REHBERİ

## 1. Mimari Bileşenler
| Servis | Klasör | Port | Domain (Hedef) |
|---|---|---|---|
| `storefront` (Next.js 15 App Router) | `modaskop/storefront` | `3000` | `https://modaskop.com` |
| `backend` (Medusa.js v2.15.3) | `modaskop/backend` | `9000` | `https://api.modaskop.com` |
| `postgres` (PostgreSQL 16) | Managed / Docker | `5432` | Internal (`modaskop` DB) |
| `redis` (Redis 7) | Managed / Docker | `6379` | Internal |

## 2. Gerekli Environment Değişkenleri (Gizli Değerler Repoya Konulmaz)
### Backend (`api.modaskop.com`)
- `DATABASE_URL=postgres://modaskop:<STRONG_PASSWORD>@postgres:5432/modaskop`
- `REDIS_URL=redis://redis:6379`
- `JWT_SECRET=<RANDOM_64_CHAR_HEX>`
- `COOKIE_SECRET=<RANDOM_64_CHAR_HEX>`
- `STORE_CORS=https://modaskop.com`
- `ADMIN_CORS=https://api.modaskop.com`
- `AUTH_CORS=https://modaskop.com,https://api.modaskop.com`

### Storefront (`modaskop.com`)
- `NEXT_PUBLIC_SITE_URL=https://modaskop.com`
- `NEXT_PUBLIC_MEDUSA_BACKEND_URL=https://api.modaskop.com`
- `PAYTR_MERCHANT_ID=` (PayTR canlı/test tanımlandığında)
- `PAYTR_MERCHANT_KEY=` (yalnızca sunucu tarafı)
- `PAYTR_MERCHANT_SALT=` (yalnızca sunucu tarafı)
- `META_PIXEL_ID=`
- `META_CAPI_ACCESS_TOKEN=` (yalnızca sunucu tarafı)

## 3. Coolify Üzerinde Kurulum Adımları
1. Coolify'da yeni **Project: MODASKOP** oluşturun.
2. **PostgreSQL 16** (DB adı: `modaskop`) ve **Redis 7** servislerini başlatın.
3. GitHub reposu + `modaskop/backend/Dockerfile` ile **Backend** servisini oluşturup `https://api.modaskop.com` domainini bağlayın.
4. GitHub reposu + `modaskop/storefront/Dockerfile` ile **Storefront** servisini oluşturup `https://modaskop.com` domainini bağlayın ve `/app/data` dizinine kalıcı volume mount edin.
5. Cloudflare üzerinde `modaskop.com` ve `api.modaskop.com` DNS kayıtlarını Hetzner sunucu IP'sine yönlendirin, SSL/TLS modunu **Full (strict)** yapın.

## 4. Yerel Docker Compose ile Çalıştırma
```bash
cd modaskop
cp .env.example .env
docker compose up -d --build
```
