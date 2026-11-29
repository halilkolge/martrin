# Rol test hesapları

> **Canlıya çıkmadan silinecek (#73).** Bu hesaplar yalnız yerel geliştirme ve test içindir. Şifre bilerek repoda açık yazılıdır (proje sahibi kararı, 29.11.2026; AGENTS.md §3.4 istisnası). Canlı ya da paylaşılan bir ortamda bu hesaplar olmamalıdır.

`pnpm db:seed` her rol için bir hesap oluşturur (`NODE_ENV=production` iken oluşturmaz). Seed tekrar çalıştırılırsa kopya oluşmaz.

**Ortak şifre:** `Martrin-Test-2026`

| Rol | E-posta | Açabildiği paneller |
|---|---|---|
| Reklam veren (`advertiser`) | `test.reklamveren@martrin.example` | Reklam veren paneli |
| Influencer (`influencer`) | `test.influencer@martrin.example` | Satıcı paneli, Ekibim, Kazanç defteri |
| Alan sahibi (`space_owner`) | `test.alansahibi@martrin.example` | Satıcı paneli, Ekibim, Kazanç defteri |
| Ajans (`agency`) | `test.ajans@martrin.example` | Reklam veren paneli, Ekibim |
| Yönetici (`admin`) | `test.yonetici@martrin.example` | Hepsi (Yönetim dahil) |

Giriş: http://localhost:3000/giris. Yetkiler `src/lib/permissions.ts`'teki tablodan gelir (#11).

## Canlı öncesi kaldırma

1. `src/db/seed-data.ts`'ten `TEST_USER_PASSWORD` ve `testUserRows`'u, `src/db/seed.ts`'ten `seedTestUsers()` çağrısını, `src/db/seed-test-users.ts`'i ve `src/db/__tests__/test-users.db.test.ts`'i sil.
2. Veritabanından: `delete from users where email like 'test.%@martrin.example';` (oturum ve hesap kayıtları cascade ile silinir).
3. Bu dosyayı, README'deki bağlantıyı ve AGENTS.md §3.4'teki istisna notunu kaldır.
