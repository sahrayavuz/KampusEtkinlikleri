# Kampüs Etkinlikleri API (Sprint 10)

Express ve Mongoose ile yazılmış REST API. Veriler MongoDB'de tutulur. Sprint 10'da kayıt, giriş (JWT), korumalı yazma rotaları ve etkinlik sahipliği eklendi.

## Çalıştırma

```bash
cd backend
npm install
npm run seed
npm run dev
```

Sunucu http://localhost:3000 adresinde çalışır. `npm run seed` veritabanını örnek 6 etkinlik ve bir seed kullanıcısıyla doldurur (her çalıştırmada etkinlikleri ve kullanıcıları önce siler, sonra ekler). Seed etkinliklerinin sahibi seed kullanıcısıdır. Seed'deki 2 etkinlik geçmiş, 4 etkinlik gelecek bir tarihlidir (tarihler bugüne göre hesaplanır).

## Ortam değişkenleri

`.env.example` dosyasını `.env` olarak kopyalayın ve değerleri kendi bilgilerinizle doldurun.

| Değişken | Anlamı |
|---|---|
| PORT | Sunucunun dinleyeceği port (varsayılan 3000) |
| MONGODB_URI | MongoDB bağlantı adresi (gerçek adres sadece `.env` dosyasında durur, repoya girmez) |
| JWT_SECRET | Token'ları imzalayan gizli anahtar. Uzun ve rastgele olmalı, repoya girmez. Tanımlı değilse sunucu açılmaz |
| JWT_EXPIRES_IN | Token'ın geçerlilik süresi (örn. `1h`) |

Rastgele bir `JWT_SECRET` üretmek için:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## REST sözleşmesi

| Method | Endpoint | Amaç | Token | Başarılı | Hata |
|---|---|---|---|---|---|
| GET | /health | Sunucu ayakta mı | Hayır | 200 | - |
| POST | /auth/register | Yeni kullanıcı (`name`, `email`, `password`) | Hayır | 201 | 400, 409 |
| POST | /auth/login | Giriş, `{ token, user }` döner | Hayır | 200 | 400, 401 |
| GET | /auth/me | Token sahibini döndürür | Evet | 200 | 401 |
| GET | /events | Listeyi getir (`?search=` ve `?category=` ile süzülür) | Hayır | 200 | - |
| GET | /events/upcoming | Bugün ve sonrası, tarihe göre sıralı | Hayır | 200 | - |
| GET | /events/:id | Tek etkinlik | Hayır | 200 | 404 |
| POST | /events | Yeni etkinlik (owner token'dan gelir) | Evet | 201 | 400, 401 |
| PATCH | /events/:id | Sadece gönderilen alanları güncelle (yalnız sahibi) | Evet | 200 | 400, 401, 403, 404 |
| DELETE | /events/:id | Sil (yalnız sahibi) | Evet | 204 | 401, 403, 404 |

Token, isteğin `Authorization: Bearer <token>` başlığıyla gönderilir. Okuma (GET) istekleri token istemez.

Örnekler:

- `POST /auth/register` gövde: `{ "name": "Ayşe", "email": "ayse@ornek.com", "password": "gizli123" }`
- `POST /auth/login` gövde: `{ "email": "ayse@ornek.com", "password": "gizli123" }`
- `GET /events?search=git` başlığında "git" geçenler (büyük/küçük harf fark etmez)
- `GET /events?category=Atölye` sadece atölyeler
- `GET /events?search=git&category=Atölye` ikisi birlikte
- `PATCH /events/<_id>` gövde: `{ "capacity": 55 }`

## Kimlik doğrulama ve yetki

- Parola düz metin olarak saklanmaz; `bcryptjs` ile hash'lenir ve `passwordHash` alanında durur. Hiçbir yanıtta `passwordHash` yoktur (User şemasındaki `toJSON` ayarı siler).
- Giriş başarılıysa `jsonwebtoken` ile imzalı bir JWT üretilir. İçinde sadece kullanıcının `_id`'si (`sub`) ve son geçerlilik zamanı vardır, `JWT_SECRET` ile imzalanır.
- Kullanıcı yok ve parola yanlış durumlarında aynı mesaj döner (`Invalid email or password`, 401). Böylece hangi e-postaların kayıtlı olduğu sızmaz.
- `src/middleware/auth.js` token'ı `verify` ile doğrular. Token yok, `Bearer ` ile başlamıyor, bozuk, başka secret'la imzalı ya da süresi dolmuşsa 401 döner.
- Etkinliğin `owner` alanı token'dan gelir, gövdedeki `owner` yok sayılır. PATCH'te `owner` değiştirilemez (400).
- PATCH ve DELETE'te önce etkinlik bulunur: yoksa 404, sahibi değilse 403, sahibiyse işlem yapılır.
- 401: "seni tanımıyorum" (token yok/bozuk/süresi dolmuş). 403: "seni tanıyorum ama bu senin değil".

## Tarih biçimi

API'de tarih her yerde `GG-AA-YYYY` biçimindedir (örn. `"15-10-2026"`). Veritabanında gerçek `Date` olarak saklanır, böylece sıralama ve `$gte` karşılaştırması doğru çalışır. Dönüşümü `src/utils/date.js` yapar. Yanlış biçim (`2026-12-20`) ya da olmayan gün (`31-02-2026`) 400 döner.

## PATCH kuralları

- Gövde boşsa: 400 `Body is empty`
- `_id`, `createdAt`, `updatedAt`, `__v` değiştirilemez: 400
- Geçersiz kategori ya da tarih gibi schema hataları: 400 (`runValidators`)
- Güncellenmiş kayıt döner (`returnDocument: "after"`)

`id` MongoDB'nin verdiği `_id` değeridir. Geçersiz ya da olmayan id her yerde 404 döner.

## Status kodları

- 200 tamam
- 201 oluşturuldu
- 204 içerik yok (silme)
- 400 eksik ya da yanlış veri
- 401 kimlik doğrulanamadı (token yok, bozuk, süresi dolmuş, yanlış parola)
- 403 yetkin yok (başkasının etkinliği)
- 404 bulunamadı
- 409 çakışma (e-posta zaten kayıtlı)
- 500 beklenmeyen sunucu hatası

## Hata biçimi

Bütün hatalar aynı biçimde döner:

```json
{ "error": { "message": "Event not found" } }
```

## Klasör yapısı

- `src/app.js`: Express uygulaması, middleware ve route'ları bağlar, hata yakalayıcı en sonda
- `src/server.js`: .env'i okur, önce veritabanına bağlanır, sonra portu dinler
- `src/config/database.js`: MongoDB bağlantısı
- `src/middleware/auth.js`: JWT doğrulayan middleware (`requireAuth`)
- `src/models/user-model.js`: User şeması (`passwordHash`, `toJSON` ile hash gizleme)
- `src/controllers/auth-controller.js`: register, login, me
- `src/routes/auth-routes.js`: `/auth` rotaları
- `src/utils/date.js`: `GG-AA-YYYY` ile `Date` arasında dönüşüm, bugünün başı
- `src/models/event-model.js`: Event schema ve modeli
- `src/routes/event-routes.js`: hangi adres hangi fonksiyona gider (sabit adres `/:id`'den önce)
- `src/controllers/event-controller.js`: liste/arama, yaklaşan, tek, ekle, güncelle, sil
- `src/data/seed-events.js`: örnek 6 etkinlik (2 geçmiş, 4 gelecek; owner seed.js ekler)
- `src/seed.js`: etkinlikleri ve kullanıcıları temizler, seed kullanıcısı ve etkinlikleri yükler
- `requests/kampus-api.json`: Postman collection (18 istek)
- `requests/run-results.json`: Collection Runner sonucu
