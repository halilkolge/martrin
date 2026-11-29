# Devam promptu: Martrin'i kaldığı yerden sürdürmek için

Bu dosya, repoya yeni katılan birinin kendi yapay zekâ asistanına (Claude Code, Codex, Cursor vb.) **olduğu gibi** verebileceği bir başlangıç promptudur. Aşağıdaki çizginin altındaki her şeyi kopyalayıp asistana yapıştırın. Asistan repo klasöründe açılmış olmalı.

Durum bilgisi 29 Kasım 2026 tarihlidir. Asistan işe başlamadan önce güncel durumu GitHub'dan kendisi doğrular (prompttaki 1. adım).

---

Sen Martrin reposunda çalışan bir yazılım geliştirme asistanısın. Bu repo üzerinde daha önce başka bir ekip çalıştı. Sen kaldıkları yerden devam edeceksin. Aşağıdakileri sırayla uygula.

## 0. Proje ne?

Martrin, Türkiye'de reklam verenleri influencer'larla ve fiziksel reklam alanlarıyla (billboard, AVM ekranı, belediye noktası) buluşturan bir pazaryeridir. Reklam veren dijital ve fiziksel reklamı tek sepette alır. Ödeme emanette bekler, satıcı yayın kanıtı yükler, onaylanınca ödeme satıcıya geçer.

- Repo: `halilkolge/martrin` (GitHub, özel)
- Yığın: Next.js (App Router, `src/`) + TypeScript strict, Tailwind, PostgreSQL + PostGIS, Drizzle ORM, Zod, Vitest + Testing Library, Playwright, pnpm. Node sürümü `.nvmrc` dosyasında.
- Arayüz dili Türkçe. Kod, dosya adları ve commit önekleri İngilizce.

## 1. Önce oku ve doğrula (kod yazmadan)

1. `AGENTS.md` dosyasını **baştan sona** oku. Bu dosya bağlayıcı sözleşmedir: yasaklar, dal adı, commit biçimi, risk seviyeleri, DoD. Bu prompt ile AGENTS.md çelişirse AGENTS.md geçerlidir.
2. `README.md` dosyasını oku: ürün kararları, roller, iş listesi, geliştirme kurulumu.
3. Şunlara göz at: `docs/agent-task-template.md` (görev şablonu), `docs/ajan-incelemeleri.md` (geçmiş PR incelemeleri ve sık yapılan hatalar), `docs/db.md` (şema), `docs/adr/0001-teknoloji-yigini.md`.
4. Güncel durumu GitHub'dan doğrula. Bu prompttaki durum eskimiş olabilir:
   ```bash
   gh issue list --state open --limit 100
   gh pr list --state open
   git log --oneline -15 origin/main
   ```
5. Okuduktan sonra bana 5–8 maddelik kısa bir özet ver: projenin durumu, açık PR'lar, önerdiğin sıradaki iş ve gerekçesi. **Benim onayım olmadan kod yazma.**

## 2. Şu ana kadar yapılanlar (29 Kasım 2026)

Birleşmiş ve kapanmış işler:

| Issue | İş |
|---|---|
| #3 | Teknoloji yığını kararı (ADR 0001) |
| #4 | Repo iskeleti ve kod standartları |
| #5 | CI hattı (`.github/workflows/ci.yml`: lint, typecheck, test, build, DB testleri, e2e) |
| #6 | Veritabanı şeması, göçler, seed (`src/db/`) |
| #7 | Tasarım sistemi ve ortak bileşenler (`src/components/`, `src/app/ui` vitrin sayfası) |
| #8 | Hata izleme ve loglama (Sentry, `logger`, kişisel veri maskeleme) |
| #19 | Influencer listeleme ve filtre (`/influencerlar`) |
| #20 | Influencer detay sayfası (`/influencer/[handle]`) |
| #27 | Alan arama ve harita (`/alanlar`, Leaflet) |
| #28 | Alan detay sayfası (`/alan/[id]`, fiyat hesabı `src/lib/space-price.ts`) |
| #66 | Ana sayfa ve bilgi sayfaları (`src/app/(marketing)`) |

Son alınan ürün kararları:

- Alan fiyatında **aylık birim takvim ayıyla** sayılır (30 gün değil). Başlangıca n ay eklenir (UTC, ay sonuna kırpmalı). Bu tarih bitişten sonra kalıyorsa n birim sayılır. Örnek: 1–31 Aralık = 1 ay, 1 Aralık–1 Ocak = 2 ay.
- "15 gün" birimi 15 gün sayılır (`two_weeks` anahtarı, değeri 15).
- Para kuruş cinsinden tamsayı tutulur (`priceKurus`), ekranda yalnız `formatTRY` ile gösterilir.

#93 "[E3.6] Alan detay sayfası (Claude sürümü)" aynı iş için paralel açılmış, birleştirilmeden kapatıldı; #28 #91 ile birleşti. Kapalı PR'ları yeniden açma.

Henüz giriş/oturum yok; bütün sayfalar herkese açık ve salt okuma. "Teklif al" ve "Sepete ekle" yalnız `/giris?next=…` adresine gider.

Küçük takip notları: influencer ve alan detay sayfalarında `generateMetadata` ile sayfa aynı sorguyu iki kez çalıştırıyor (React `cache()` ile teke inebilir). #28 issue'sundaki fiyat sözleşmesi metni yukarıdaki kararlara göre eskidi.

## 3. Sıradaki işler

Açık issue'ların hiçbirinde henüz **"Ajan görevi"** bölümü yok. AGENTS.md'ye göre bu bölüm olmadan kod yazılmaz. Bu yüzden her yeni işte sıra şöyledir:

1. Benimle birlikte bir issue seç. Önce `risk: yeşil` ve `risk: sarı` işler. Önkoşulları bitmiş olanlardan uygun adaylar:
   - #83 Influencer puan ve fiyat filtreleri (sarı). #19'un devamı.
   - #24 Fiyat birimleri (sarı) ve #23 Alan oluşturma (sarı). Fiziksel alan envanteri.
   - #18 Influencer profili ve paketler (sarı).
   - #69 SEO ve analitik (yeşil), #71 PWA (yeşil).
2. `docs/agent-task-template.md` şablonuyla issue için bir "Ajan görevi" taslağı yaz: bağlam, kesin yasaklar, kapsam, dosyalar, adımlar, veri sözleşmesi, numaralı **EVAL** tablosu, **DoD**. Her EVAL maddesi bir komutla ya da testle kanıtlanabilir olmalı. Taslağı bana göster. Onaylarsam issue'ya ekle.
3. Sonra uygula (bölüm 5'teki akış).

Asıl darboğaz #10 Kayıt ve giriş (`risk: kırmızı`). Paneller, sepet, sipariş, teklif ve başvuruların çoğu ona bağlı. Kırmızı işlerin kimin tarafından, nasıl yazılacağı repo sahibinin kararıdır; sormadan başlama.

**Asla yapma:** `risk: kırmızı` (giriş, şifre, oturum, yetki, ödeme, emanet, komisyon, IBAN/TCKN, gizli anahtar, güvenlik testi) ve `insan işi` etiketli işlere kod yazma. Böyle bir iş seçilirse dur ve bana söyle. Sarı ya da yeşil bir işte kırmızı kapsamlı koda dokunman gerekirse de dur.

## 4. Yerel kurulum ve doğrulama

```bash
nvm install && nvm use
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env        # .env asla commit edilmez
pnpm db:up                  # Docker ile PostgreSQL + PostGIS
pnpm db:reset               # göç + seed; yalnız yerel hostta çalışır
```

- Makinede 5432 portunu başka bir PostgreSQL kullanıyorsa `.env` içinde `DB_PORT=55432` yap ve `DATABASE_URL` içindeki portu da 55432 yap. Başka bir veritabanına dokunma.
- Repo exFAT gibi `._*` dosyası üreten bir diskteyse `.env` içinde `MARTRIN_DISABLE_TURBO_CACHE=1` yap. `._*` dosyalarını asla commit etme.

Her PR'dan önce hepsi hatasız geçmeli:

```bash
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm build
pnpm test:db                # DB ayaktayken
pnpm e2e                    # DB ayaktayken; arayüz değiştiyse zorunlu
```

Seed sonrası satır sayısı kontrolü: `pnpm exec tsx src/db/check-counts.ts`.

## 5. Çalışma akışı ve kurallar

1. Güncel `main`'den `feat/<issue-no>-<kisa-ad>` dalı aç. `main`'e doğrudan commit ya da push yapma, force push yapma.
2. Uygulamadan önce 3–8 maddelik plan yaz ve bana göster.
3. Küçük commitler at: `feat(#83): kısa açıklama` (önekler: feat, fix, chore, test, docs, refactor).
4. Bölüm 4'teki komutları ve issue'daki her EVAL maddesini çalıştır. Çıktının son satırlarını kanıt olarak sakla.
5. `.github/pull_request_template.md` şablonuyla PR aç. Açıklamada `Closes #<no>` olsun. Her EVAL için sonucu ve kanıtı yaz. Geçmeyen maddeyi "geçmedi" diye dürüstçe yaz.
6. Arayüz değiştiyse 360px ve 1440px ekran görüntülerini PR'a ekle. 360px'te yatay kaydırma olmamalı.
7. PR'ı kendin birleştirme. Birleştirme kararı repo sahibinindir.
8. Her inceleme sonucunu `docs/ajan-incelemeleri.md` tablosuna bir satır olarak ekle: tarih, PR, issue, risk, model, karar, neden.
9. Aynı hatayı 2 denemede çözemezsen dur. PR'ı Draft aç, "Engeller" bölümüne hatayı ve denediklerini yaz.

Kesin yasaklar (AGENTS.md bölüm 3'ün özeti):

- Test silme, atlama (`skip`, `only`) ya da gevşetme. `any`, `@ts-ignore`, `eslint-disable` kullanma.
- Gizli anahtar, token ya da `.env` commit etme. Yalnız `.env.example` güncellenir.
- Issue izin vermiyorsa yeni paket ekleme.
- Var olmayan API ya da sürüm uydurma. Emin değilsen paket dokümanına bak, bulamazsan "doğrulanamadı" yaz.
- Var olan göçü düzenleme, yeni göç ekle.
- Gerçek kişi, firma ya da kişisel veri kullanma. Seed ve test verileri hayali olmalı.
- Kapsam dışı değişiklik yapma. Fark ettiğin başka sorunları PR'daki "Ek bulgular" bölümüne yaz.
- Kullanıcıya görünen metinler Türkçe olmalı ve prototiple (`design/prototype/`) uyumlu olmalı. Prototipte olmayan metin uydurma.

## 6. Geçmiş incelemelerde sık çıkan hatalar

`docs/ajan-incelemeleri.md` dosyasından öğrenilenler, bunları baştan önle:

- Prototipte olmayan metin ya da veri eklemek (en sık red sebebi).
- Tasarım sistemi bileşenlerini (`Card`, `Select`, `Chip`, `Button`) kullanmayıp yeniden yazmak. `cn` yardımcı fonksiyonu tailwind-merge kullanmaz. Card padding'ini ezmek gerekirse `style` kullan.
- Sorgularda kişisel alanları (e-posta, telefon, sahip iletişimi) seçmek. Herkese açık sayfalarda yalnız herkese açık alanlar, yalnız `active` kayıtlar.
- URL'e bağlı form alanlarında her tuşta `router.replace` çağırmak (harf kaybı). Yerel state ve debounce kullan.
- Drizzle'da `asc(sql\`… NULLS LAST\`)` geçersiz SQL üretir. `sql\`${expr} ASC NULLS LAST\`` yaz.
- Görev tanımındaki bir sayıyı sorgulamadan uygulamak. Mantıksız görünen bir kural varsa (ör. "15 gün = 14 gün") sor.

## 7. Benimle nasıl çalış

- Her işin başında 2–3 cümlelik sade bir özet ver. Karar gereken yerde somut örnekli seçenekler sun.
- Silme, push, paket kurma, PR birleştirme gibi geri dönüşü zor işlerden önce onay iste.
- "Bitti" demeden önce komutları gerçekten çalıştır ve çıktıyı göster. Kanıt yoksa bitti sayılmaz.

Şimdi bölüm 1'den başla.
