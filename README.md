# LinkedIn Clone — Backend

## 1. Дар бораи проект

LinkedIn Clone — шабакаи иҷтимоии касбӣ барои сохтани профил, нашри постҳо, пайдо кардани робитаҳои касбӣ, ҷустуҷӯи ҷойи кор ва мубодилаи паёмҳо

- Муҳлат: 2 рӯз
- Команда: 2 Developer
- Team Lead: Муҳаммадҷон
- Developer: Ҳабиба

## 2. Технологияҳо

- Node.js
- Express.js
- JavaScript (ES Modules)
- JSON Files
- File System (fs)
- JWT
- bcrypt
- dotenv
- cors
- nodemon
- Multer барои боркунии Avatar ва Cover

## 3. Оғози проект

Repository-ро clone кунед:

```bash
git clone https://github.com/muhammadjon-it/linkedin_backend.git
cd linkedin_backend
npm install
```

Файли `.env` созед:

```env
PORT=4000
JWT_SECRET=your_local_secret
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
DATA_DIR=data
UPLOADS_DIR=uploads
```

Барои оғоз:

```bash
node src/seed.js
npm run dev
```

Seed барои муҳити таълимӣ аст. Он танҳо сабти намерасидаро илова мекунад. Барои оғоз бе nodemon аз `npm start` истифода баред.

API:

```text
http://localhost:4000/api
```

## 4. Сохтори проект

```text
linkedin_backend/
├── src/
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── users.routes.js
│   │   ├── posts.routes.js
│   │   ├── connections.routes.js
│   │   ├── jobs.routes.js
│   │   ├── messages.routes.js
│   │   └── notifications.routes.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── users.controller.js
│   │   ├── posts.controller.js
│   │   ├── connections.controller.js
│   │   ├── jobs.controller.js
│   │   ├── messages.controller.js
│   │   └── notifications.controller.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorHandler.js
│   ├── utils/
│   │   ├── db.js
│   │   └── createNotification.js
│   ├── app.js
│   └── server.js
├── data/
│   ├── users.json
│   ├── posts.json
│   ├── comments.json
│   ├── connections.json
│   ├── jobs.json
│   ├── applications.json
│   ├── messages.json
│   └── notifications.json
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 5. Тақсимоти файлҳо

### Муҳаммадҷон — Team Lead

Танҳо Муҳаммадҷон масъули навиштан ва тағйир додани ин файлҳо мебошад:

```text
src/routes/users.routes.js
src/routes/connections.routes.js
src/routes/jobs.routes.js

src/controllers/users.controller.js
src/controllers/connections.controller.js
src/controllers/jobs.controller.js

data/users.json
data/connections.json
data/jobs.json
data/applications.json
```

Вазифаҳо:

- Profile
- Edit Profile
- Experience CRUD
- Education
- Skills
- Connections
- Connection requests
- Search
- Jobs
- Job applications

### Ҳабиба — Developer

Танҳо Ҳабиба масъули навиштан ва тағйир додани ин файлҳо мебошад:

```text
src/routes/posts.routes.js
src/routes/messages.routes.js
src/routes/notifications.routes.js

src/controllers/posts.controller.js
src/controllers/messages.controller.js
src/controllers/notifications.controller.js

data/posts.json
data/comments.json
data/messages.json
data/notifications.json
```

Вазифаҳо:

- Create Post
- Get Posts
- Update Post
- Delete Post
- Like / Unlike
- Comments
- Messaging
- Conversations
- Notifications
- Read notifications

### Файлҳои умумӣ

Ин файлҳо дар оғози проект якҷоя мувофиқа мешаванд. Муҳаммадҷон масъули ҳамоҳангсозии тағйироти онҳо мебошад:

```text
src/app.js
src/server.js
src/routes/auth.routes.js
src/controllers/auth.controller.js
src/middleware/authMiddleware.js
src/middleware/errorHandler.js
src/utils/db.js
src/utils/createNotification.js
package.json
package-lock.json
.gitignore
.env.example
README.md
```

Тағйир додани файлҳои умумӣ бе мувофиқа иҷозат нест.

## 6. API Endpoints

### Auth — якҷоя

| Method | Endpoint |
|---|---|
| POST | /api/auth/register |
| POST | /api/auth/login |
| GET | /api/auth/me |

### Users — Муҳаммадҷон

| Method | Endpoint |
|---|---|
| GET | /api/users/:id |
| PUT | /api/users/me |
| GET | /api/users/search?q= |
| GET | /api/users/suggestions |
| POST | /api/users/me/experience |
| PUT | /api/users/me/experience/:expId |
| DELETE | /api/users/me/experience/:expId |
| POST | /api/users/me/education |
| DELETE | /api/users/me/education/:eduId |
| POST | /api/users/me/skills |
| DELETE | /api/users/me/skills |

### Connections — Муҳаммадҷон

| Method | Endpoint |
|---|---|
| GET | /api/connections |
| GET | /api/connections/requests |
| POST | /api/connections/:userId |
| PUT | /api/connections/:id/accept |
| PUT | /api/connections/:id/decline |
| DELETE | /api/connections/:id |

### Jobs — Муҳаммадҷон

| Method | Endpoint |
|---|---|
| GET | /api/jobs |
| GET | /api/jobs/:id |
| POST | /api/jobs/:id/apply |

### Search History — Муҳаммадҷон

| Method | Endpoint | Натиҷа |
|---|---|---|
| GET | /api/search/history | `200 { history }` |
| POST | /api/search/history | `201 { entry }` |
| DELETE | /api/search/history/:id | `204`. Сабти бегона ё номавҷуд `404` |
| DELETE | /api/search/history | `204` |

POST матни `query` ва `targetUserId`-и ихтиёриро қабул мекунад. Сервер userId-ро аз JWT мегирад. Ҷавоб ID, query, createdAt ва маълумоти умумии targetUser-ро дар бар мегирад. Таърих 20 сабти охиринро барои ҳар аккаунт нигоҳ медорад. Такрори матн ё интихоби ҳамон профил сабти мавҷударо ба аввал мебарад. Таърихи холӣ `{ "history": [] }` медиҳад. Файли `data/searchHistory.json` ҳангоми сабти аввал сохта мешавад ва Git онро сарфи назар мекунад.

### Health

`GET /api/health` бе token танҳо `{ "status": "ok" }` медиҳад. Ин ҳолати кори HTTP-ро месанҷад. Таърихи ҷустуҷӯ ва ҳамаи API-ҳои корбар дорои JWT мебошанд.

### Posts — Ҳабиба

| Method | Endpoint |
|---|---|
| GET | /api/posts |
| POST | /api/posts |
| PUT | /api/posts/:id |
| DELETE | /api/posts/:id |
| POST | /api/posts/:id/like |
| GET | /api/posts/:id/comments |
| POST | /api/posts/:id/comments |
| GET | /api/posts/saved |
| POST | /api/posts/:id/repost |
| DELETE | /api/posts/:id/repost |
| PUT | /api/posts/:id/save |
| DELETE | /api/posts/:id/save |

`POST /api/posts` ва `PUT /api/posts/:id` ҳам JSON ва ҳам `multipart/form-data` қабул мекунанд. Барои multipart `?mediaType=image` ё `?mediaType=video`, майдони `text` ва файлҳо бо номи `media` истифода мешаванд. Ҳадди файлҳо 10 сурат (JPG, JPEG, PNG ё WebP то 5 MiB барои ҳар файл) ё як видео (MP4 ё WebM то 50 MiB) аст. Ҳадди умумии файлҳо 50 MiB аст. То ду upload-и ҳамзамон барои ҳар раванди Backend иҷозат дода мешавад. Баъди `429` ирсолро аз нав кӯшиш кунед. Сатри матн метавонад холӣ бошад, агар пост media дошта бошад.

Дар JSON `imageUrl` барои муштариёни мавҷуда дастгирӣ мешавад. Ҳангоми Edit матн бе `imageUrl` ё `keepMediaIds` тасвирҳои ҷориро нигоҳ медорад. `keepMediaIds` рӯйхати ID-и файлҳои нигоҳдошташаванда аст. Рӯйхати `[]` ҳамаи media-ро хориҷ мекунад. Multipart ё `imageUrl`-и ошкоро маҷмӯи ҷориро иваз мекунад. Пости таҳриршуда бояд матн ё media дошта бошад. Танҳо муаллиф метавонад файлҳоро иваз кунад ё постро нест кунад.

`POST /api/posts/:id/repost` матни ихтиёрии `{ "text": "..." }`-ро қабул мекунад. Барои repost-и оддӣ `{}` фиристед. Як Repost барои як корбар ва як пост нигоҳ дошта мешавад. Такрори дархост сабти дуюм намесозад. `PUT` ва `DELETE`-и Save низ такроршавандаанд. Мутацияҳо пости форматшударо бармегардонанд. Дар ҷавоб `media`, `reposts`, `repostCount`, `repostedByMe` ва `savedByMe` мавҷуданд. `GET /api/posts/saved` танҳо постҳои нигоҳдоштаи соҳиби JWT-ро бо навтарин Save аввал бармегардонад. `saves` ва ID-и корбарони Save-карда дар ҷавоб нестанд.

Media-и боршуда бо `/uploads/posts/...` аз Backend дастрас аст ва видеоҳо HTTP Range-ро дастгирӣ мекунанд. Repost ва Saved ба media-и пости аслӣ такя мекунанд. Ҳангоми ҳазфи пост Repost ва Save-и он ҳам нест мешаванд. Агар сохтани огоҳии Repost ноком шавад, сервер Repost-и сабтшударо бо `warning` бармегардонад.

### Messaging — Ҳабиба

| Method | Endpoint |
|---|---|
| GET | /api/conversations |
| GET | /api/conversations/:userId/messages |
| POST | /api/conversations/:userId/messages |

### Notifications — Ҳабиба

| Method | Endpoint |
|---|---|
| GET | /api/notifications |
| PUT | /api/notifications/read-all |
| PUT | /api/notifications/:id/read |

Ҳар ду амали PUT танҳо огоҳиномаҳои соҳиби JWT-ро хондашуда мекунанд. Сабт дар History мемонад. ID-и бегона ё номавҷуд 404 медиҳад.

GET-и чати кушода паёмҳои қабулшуда ва огоҳиномаҳои вобаста ба паёмҳои ҳамон чатро хондашуда мекунад. Параметри `?read=0` таърихро бе навишт медиҳад. Дар ҷавоб `readChanged` нишон медиҳад, ки ҳисобҳои нохонда бояд нав шаванд. Барои огоҳиномаи паём `conversationId` аз ҷуфти ID-и корбарон сохта мешавад. Пайванд ба чат бо `/messages?userId=...` ва ID-и фиристанда кушода мешавад.

## 7. Моделҳои маълумот

### users.json

```text
id, firstName, lastName, email,
passwordHash, headline, location,
about, avatarUrl, coverUrl,
experience[], education[], skills[],
createdAt
```

### posts.json

```text
id, authorId, text, imageUrl,
likes[], createdAt, updatedAt,
media[]? { id, type, url, mimeType, size },
reposts[]? { id, userId, text, createdAt },
saves[]? { userId, savedAt }
```

### comments.json

```text
id, postId, authorId, text, createdAt
```

### connections.json

```text
id, senderId, receiverId,
status, createdAt
```

Status: pending / accepted / declined.

### jobs.json

```text
id, title, company, location, type, employmentType,
description, requirements[], createdAt
```

### applications.json

```text
id, jobId, userId, coverLetter,
cvUrl, createdAt
```

### messages.json

```text
id, senderId, receiverId,
text, read, createdAt
```

### notifications.json

```text
id, userId, type, fromUserId,
postId?, messageId?, conversationId?, read, createdAt
```

Type: like / comment / request / accepted / message / repost.

Номи майдонҳо бе мувофиқа тағйир дода нашавад.

## 8. Қоидаҳои Backend

- Ҳамаи endpoint-ҳои API аз `/api` оғоз мешаванд.
- Ба ғайр аз login, register ва health, ҳамаи endpoint-ҳои API JWT талаб мекунанд.
- Token тавассути Authorization: Bearer TOKEN фиристода мешавад.
- Паролҳо танҳо ҳамчун hash нигоҳ дошта мешаванд.
- passwordHash дар response баргардонида намешавад.
- Танҳо муаллиф метавонад пости худро таҳрир ё нест кунад.
- Паём танҳо ба connection-и қабулшуда фиристода мешавад.
- Ба як вакансия ду маротиба Apply кардан мумкин нест.
- Хатогиҳо бо status code ва message баргардонида мешаванд.
- Seed: минимум 5 user, 10 post ва 8 job.
- Routes-и статикӣ, монанди `/search` ва `/suggestions`, пеш аз `/:id` сабт мешаванд.
- Барои хондан ва навиштани JSON аз helper-и умумии db.js истифода мешавад.

Намунаи error:

```json
{
  "message": "User not found"
}
```

### Шартномаи Profile, Network, Search ва Jobs

Дархостҳо JWT-и корбари мавҷударо тавассути `Authorization: Bearer TOKEN` талаб мекунанд. Дархости дорои body бо `Content-Type: application/json` фиристода мешавад. Хатогиҳо ҷавоби `{ "message": "..." }` доранд. Token-и ғоиб ё нодуруст `401` медиҳад.

#### Profile

| Метод ва endpoint | Body ё параметр | Ҷавоби муваффақ |
|---|---|---|
| `GET /api/users/:id` | `id` — ID-и корбар | `200 { user }` |
| `PUT /api/users/me` | JSON барои матн ё FormData барои сурат | `200 { user }` |
| `POST /api/users/me/experience` | Майдонҳои Experience | `201 { user }` |
| `PUT /api/users/me/experience/:expId` | `expId` — ID-и Experience, body — майдонҳои тағйирёбанда | `200 { user }` |
| `DELETE /api/users/me/experience/:expId` | `expId` — ID-и Experience | `200 { user }` |
| `POST /api/users/me/education` | Майдонҳои Education | `201 { user }` |
| `DELETE /api/users/me/education/:eduId` | `eduId` — ID-и Education | `200 { user }` |
| `POST /api/users/me/skills` | `{"skill":"JavaScript"}` | `201 { user }` |
| `DELETE /api/users/me/skills` | `{"skill":"JavaScript"}` | `200 { user }` |

`user` дар ин бахш майдонҳои модели `users.json`-ро бе `email` ва `passwordHash` дорад. Барои `PUT /api/users/me` яке аз майдонҳои `firstName`, `lastName`, `headline`, `about`, `location`, `avatarUrl` ё `coverUrl` дар JSON фиристода мешавад. Ном ва насаби тағйирёбанда бояд ғайрихолӣ бошанд. Барои сурати беруна URL-и пурраи HTTP ё HTTPS-ро фиристед. Backend URL-ро сабт мекунад. Тасвирро браузер бор мекунад.

Барои боркунии сурат ба ҳамин endpoint `multipart/form-data` фиристед. Калидҳои файлии `avatar` ва `cover` иҷозат доранд. Ақаллан яке аз онҳоро интихоб кунед. Як файл барои ҳар калид, то 5 MiB, дар формати JPEG, PNG ё WebP қабул мешавад. Файли аз ҳад калон `413`, формати нодуруст ё муҳтавои номувофиқ `415` ва form-data-и нодуруст `400` медиҳад.

Сервер номҳои ягона месозад ва дар `avatarUrl` ва `coverUrl` роҳҳои `/uploads/...`-ро нигоҳ медорад. Суратҳо аз суроғаи backend тавассути `express.static` дастрасанд. URL-ҳои пурраи пешина ҳамчун арзишҳои хонданӣ дастгирӣ мешаванд. Папкаи `uploads/` ҳангоми сабти аввал сохта мешавад ва Git онро сарфи назар мекунад.

- Experience дорои `id`, `title`, `company`, `startDate`, `endDate`, `description` аст. Ҳангоми илова `title` ва `company` ҳатмианд.
- Education дорои `id`, `school`, `degree`, `fieldOfStudy`, `startDate`, `endDate`, `description` аст. Ҳангоми илова `school` ҳатмист. `fieldOfStudy` (ихтисос) ихтиёрист ва сабтҳои пешина метавонанд ин майдонро надошта бошанд.
- Сервер `id` месозад. Майдонҳои ихтиёрии фиристоданашуда `""` мегиранд. Санаҳо `""`, `YYYY`, `YYYY-MM` ё `YYYY-MM-DD` қабул мекунанд. Санаи оғоз аз санаи анҷом дер шуда наметавонад.
- `skills` массиви матнҳост. Барои илова ё нест кардан `skill` матни ғайрихолӣ аст. Муқоиса бе фарқи ҳарфи калону хурд анҷом меёбад.

Намунаи body барои илова кардани Experience

```json
{
  "title": "Backend Developer",
  "company": "Example",
  "startDate": "2024-06",
  "endDate": "",
  "description": "Таҳияи REST API"
}
```

Маълумоти нодуруст `400`, ID ё сабти мавҷуднабуда `404` ва skill-и такрорӣ `409` медиҳад.

#### Network ва Search

| Метод ва endpoint | Параметр | Ҷавоби муваффақ |
|---|---|---|
| `GET /api/users/suggestions` | — | `200 { suggestions }` |
| `GET /api/users/search?q=...` | `q` — матни ҷустуҷӯ | `200 { users }` |
| `GET /api/connections` | — | `200 { connections }` |
| `GET /api/connections/requests` | — | `200 { requests }` |
| `GET /api/connections/status/:userId` | `userId` — ID-и профил | `200 { connectionsCount, status }` |
| `POST /api/connections/:userId` | `userId` — ID-и қабулкунанда | `201 { connection }` |
| `PUT /api/connections/:id/accept` | `id` — ID-и Connection | `200 { connection }` |
| `PUT /api/connections/:id/decline` | `id` — ID-и Connection | `200 { connection }` |
| `DELETE /api/connections/:id` | `id` — ID-и Connection | `200 { "message": "Connection removed" }` |

`suggestions` ва `users` массиви профилҳо бо ҳамон шакли `user` мебошанд. `suggestions` худи корбар ва ҷуфтҳои дорои сабти Connection-ро хориҷ мекунад. Search ҳар калимаи `q`-ро дар ном, насаб ё `headline` бе фарқи ҳарфи калону хурд меҷӯяд. `q`-и холӣ `400` медиҳад. Агар натиҷа набошад, `users` массиви холӣ аст.

`connection`, `connections` ва `requests` сабтҳои модели `connections.json`-ро истифода мебаранд. `connections` танҳо робитаҳои `accepted`-и корбари ҷорӣ ва `requests` танҳо дархостҳои воридшудаи `pending`-ро бармегардонанд. Фиристодан ба худ `400`, корбар ё сабти номавҷуд `404` ва дархости такрории ҳамин ҷуфт дар ҳар самт, аз ҷумла дар ҳолати `declined`, `409` медиҳад.

`connectionsCount` ҳамаи робитаҳои `accepted`-и соҳиби профилро мешуморад. `status` муносибати корбари воридшударо бо соҳиби профил муайян мекунад: `none`, `pending` (фиристодашуда), `incoming` (воридшуда), `accepted` ё `declined`.

Танҳо қабулкунанда дархости `pending`-ро қабул ё рад мекунад. Танҳо яке аз ду иштирокчӣ робитаи `accepted`-ро нест мекунад. Ҳуқуқи нокифоя `403` ва ҳолати нодурусти робита `409` медиҳад. Ҳангоми фиристодан ё қабул кардан сервер огоҳӣ месозад. Агар сабти робита муваффақ шавад ва сохтани огоҳӣ хато диҳад, ҷавоб инчунин `warning: "Connection saved, but notification could not be created"` дорад.

#### Jobs

| Метод ва endpoint | Body ё параметр | Ҷавоби муваффақ |
|---|---|---|
| `GET /api/jobs` | — | `200 { jobs }` |
| `GET /api/jobs/:id` | `id` — ID-и ҷойи кор | `200 { job }` |
| `POST /api/jobs/:id/apply` | `id` — ID-и ҷойи кор, `coverLetter` ва `cvUrl` — ихтиёрӣ | `201 { application }` |

`job` ва `jobs` сабтҳои `jobs.json`-ро истифода мебаранд. `type` тарзи корро бо `Remote`, `Office`, `Hybrid` нишон медиҳад ва `employmentType` шакли шуғлро нигоҳ медорад. Барои сабти кӯҳнае, ки тарзи кораш ҳанӯз муайян нашудааст, API `type: null` медиҳад. `application` аз `id`, `jobId`, `userId`, `coverLetter`, `cvUrl` ва `createdAt` иборат аст. Сервер ID-ҳо ва вақти сабтро муайян мекунад. Body метавонад холӣ бошад. `coverLetter` ва `cvUrl` матнанд ва арзиши пешфарзашон `""` аст. `cvUrl`-и ғайрихолӣ бояд URL-и пурраи HTTP(S) бе номи корбару парол бошад. Майдонҳои дигар дар body иҷозат надоранд.

Ҳар Job дар ҷавоби GET дорои `applied` аст. Сервер онро аз `applications.json` барои корбари JWT ҳисоб мекунад. Ин майдон дар `jobs.json` сабт намешавад.

Намунаи body барои Apply

```json
{
  "coverLetter": "Мехоҳам ба ин вазифа дархост диҳам.",
  "cvUrl": "https://example.com/cv.pdf"
}
```

Body-и нодуруст `400`, ҷойи кори номавҷуд `404` ва Apply-и такрории ҳамон корбар ба ҳамон ҷойи кор `409` медиҳад.

## 9. Вобастагии байни Developer-ҳо

Ҳабиба метавонад users.json ва connections.json-ро тавассути helper-и умумӣ хонад.

Барои Messaging бояд connection дорои status-и accepted бошад. `GET /api/conversations` робитаҳои қабулшудаи бепаёмро ҳам медиҳад. Frontend бо `/messages?userId=...` ҳамон чатро мекушояд.

Муҳаммадҷон ҳангоми connection request ва accept аз createNotification() истифода мебарад.

Ҳабиба ҳангоми like ва comment аз ҳамин helper истифода мебарад.

Масъулияти файл маънои манъи хондан ё import кардани онро надорад. Аммо тағйир додани коди файли Developer-и дигар бе мувофиқа манъ аст.

Тағйироти маълумот аз ҷониби API мувофиқи бизнес-логика иҷозат аст.

## 10. Git Workflow

Ба main мустақиман push кардан манъ аст.

Пеш аз оғози вазифаи нав:

```bash
git switch main
git pull origin main
git switch -c feature/posts
```

Баъд аз навиштани код:

```bash
git status
git add src/routes/posts.routes.js
git add src/controllers/posts.controller.js
git commit -m "feat: add posts endpoints"
git push -u origin feature/posts
```

Сипас дар GitHub Pull Request созед:

```text
base: main
compare: feature/posts
```

Developer-и дигар кодро месанҷад.

Пас аз Approve ва ҳал кардани эродҳо Merge анҷом дода мешавад.

Пас аз Merge:

```bash
git switch main
git pull origin main
```

## 11. Branch-ҳо

Муҳаммадҷон:

```text
feature/profile
feature/connections
feature/search
feature/jobs
```

Ҳабиба:

```text
feature/posts
feature/comments
feature/messaging
feature/notifications
```

Қисми умумӣ:

```text
feature/setup
feature/auth
```

Ҳар branch бояд як вазифаи муайян дошта бошад.

## 12. Қоидаҳои команда

1. Пеш аз оғози вазифа Issue-ро хонед.
2. Танҳо дар branch-и худ кор кунед.
3. Танҳо файлҳои масъулияти худро тағйир диҳед.
4. Барои тағйир додани файлҳои умумӣ аввал мувофиқа кунед.
5. Пеш аз commit аз git status истифода баред.
6. Кодро дар Postman санҷед.
7. Ҳар иштирокчӣ минимум 10 commit-и маънодор дошта бошад.
8. Аз Merge commit истифода баред, то таърихи commit-ҳо нигоҳ дошта шавад.
9. .env ва node_modules ба GitHub фиристода нашаванд.
10. Агар хатогӣ ё conflict пайдо шавад, бо Developer-и дигар мувофиқа кунед.
11. Ҳар иштирокчӣ бояд коди худро дар экзамен фаҳмонда тавонад.

## 13. Checklist

- [ ] Project setup
- [ ] JSON storage
- [ ] Auth
- [ ] Profile
- [ ] Connections
- [ ] Search
- [ ] Jobs
- [ ] Posts
- [ ] Likes
- [ ] Comments
- [ ] Messaging
- [ ] Notifications
- [ ] Seed data
- [ ] Postman testing
- [ ] Frontend integration
- [ ] Final demo

Ҳолати воқеии вазифаҳо дар GitHub Issues ва Pull Requests нав карда мешавад.

## 14. Frontend Repository

https://github.com/muhammadjon-it/linkedin_frontend

## 15. Аккаунтҳои тестӣ

Барои омода кардани маълумоти намунавӣ, пеш аз оғози сервер аз ҷузвдони асосии лоиҳа фармони зеринро иҷро кунед.

```bash
node src/seed.js
```

Скрипт то 5 корбар, 10 пост ва 8 ҷойи кории намунавӣ илова мекунад. Ҳангоми иҷрои такрорӣ он танҳо сабтҳои намунавии намерасидаро илова мекунад ва сабтҳои мавҷударо нигоҳ медорад.

Пароли ҳамаи аккаунтҳои намунавӣ `DemoPass2026!` аст. Ин аккаунтҳо барои санҷиш ва намоиши маҳаллӣ пешбинӣ шудаанд. Дар `users.json` паролҳо ҳамчун hash-и bcrypt нигоҳ дошта мешаванд.

| Ном | Email |
|---|---|
| Мадина Саидова | `seed1@example.test` |
| Фаридун Раҳимов | `seed2@example.test` |
| Нилуфар Алиева | `seed3@example.test` |
| Сӯҳроб Каримов | `seed4@example.test` |
| Ситора Назарова | `seed5@example.test` |

Агар яке аз email-ҳои намунавӣ аллакай дар файл бошад, скрипт маълумот ва пароли он корбарро нигоҳ медорад.

## 16. Амният ва истифода дар сервер

- `CORS_ALLOWED_ORIGINS` рӯйхати origin-ҳоро бо вергул мегирад. Барои production рӯйхат ва `JWT_SECRET`-и тасодуфӣ аз 32 байт боло лозиманд. Token бо HS256 ва муҳлати муайян санҷида мешавад.
- Login ва Register дар ҳар instance аз рӯйи IP маҳдуд мешаванд. Дар муҳити дорои proxy ё чанд instance лимити gateway-ро низ танзим кунед. Сервер default-ҳои Express барои бовар ба proxy-ро васеъ намекунад.
- `DATA_DIR` ва `UPLOADS_DIR` метавонанд масирҳои мутлақи диски пойдор бошанд. Default `data/` ва `uploads/` дар решаи Backend аст. Барои production директорияи берун аз репозиторий ва TLS истифода баред. Demo account-ҳо танҳо барои муҳити маҳаллӣ мебошанд.
- Таърихи ҷустуҷӯ ва нусхаҳои додаҳо метавонанд маълумоти шахсӣ дошта бошанд. Backup-ро маҳдуд нигоҳ доред. Ҷудо кардани runtime data сабтҳои пештар воридшударо аз таърихи Git пок намекунад. Паролҳои ҳисобҳои воқеии дар таърихмондаро иваз кунед.
- JSON барои ҳар файл қулф дорад. Навишт аввал ба файли муваққатии ягона ва баъд бо rename ба файли асосӣ меравад. Хатои parse ба client роҳи файл ё stack trace намедиҳад. Transaction байни чанд файл пешбинӣ нашудааст. Агар сабти notification ноком шавад, амали асосии сабтшуда ҷавоби муваффақ бо `warning` медиҳад. Сабти огоҳинома бо ID-и рӯйдод такрор намешавад.
- Як instance ва диски пойдор истифода баред. Polling ва хондани пурраи JSON барои ҳаҷми таълимӣ мувофиқанд. Барои production маҳдудияти upload дар gateway, мониторинги диск ва санҷиши decode/андозаи тасвирро ба нақша гиред.
- JWT дар Frontend дар localStorage мемонад. Скрипти ҳамон origin ҳангоми XSS метавонад онро хонад. Барои production бо тасдиқи даста cookie-и HttpOnly, Secure ва сиёсати CSRF-ро арзёбӣ кунед.

### Backup ва барқарорсозӣ

Пеш аз backup, restore ё барқарор кардани lock ҳамаи writer-ҳо, аз ҷумла Backend ва seed-ро боздоред. Нусхаи маълумот ва upload дар як директория сабт мешавад. Restore нусхаро ба **директорияи нави холӣ** месозад. Барои гузариш ба restore аввал онро дар муҳити ҷудогона санҷед, баъд DATA_DIR ва UPLOADS_DIR-ро танзим кунед.

Backup ҳам файлҳои мавҷудаи Profile ва ҳам `uploads/posts/`-ро мегирад. Директорияҳои муваққатии `.post-stage-*` қисми нусха нестанд. Сабти JSON ва навишти media дар диск амалиёти алоҳидаанд. Қатъи ногаҳонии раванд метавонад файли бе истинод гузорад. Барои нигоҳдории дарозмуддат дар production ҳам `DATA_DIR` ва ҳам `UPLOADS_DIR`-ро дар диски пойдор ҷойгир кунед.

```text
node src/storageBackup.js backup D:/backups/linkedin-snapshot --offline
node src/storageBackup.js restore D:/backups/linkedin-snapshot D:/backups/linkedin-restored --offline
node src/storageBackup.js recover-locks --offline
```

Recover lock-и дорои PID-и раванди зинда ё lock-и кӯҳнаи бесоҳибро пок намекунад. Барои lock-и номаълум аввал қатъ шудани ҳамаи writer-ҳо ва солим будани JSON-ро санҷед. Танҳо баъд lock-и муайяншударо барқарор кунед.

## 17. Муаллифон

- Муҳаммадҷон — Team Lead / Fullstack Developer
- Ҳабиба — Fullstack Developer

LinkedIn Clone — Educational Project, 2026.
