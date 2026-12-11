# Custom API & Article Workflow Documentation

Dokumen ini melengkapi spesifikasi OpenAPI bawaan Strapi (`full_documentation.json`) untuk endpoint custom, aturan hak akses (policies), dan alur status editorial artikel.

## Autentikasi & Hak Akses (Role)

Seluruh endpoint di bawah membutuhkan header `Authorization: Bearer <JWT>` dan diperiksa melalui policy/controller berdasarkan `role.type` user serta kepemilikan `writer-profile`:

* `writer`: Penulis artikel yang terhubung dengan `writer-profile`.
* `cfp`: Reviewer konten artikel.
* `admin`: Pengelola publikasi, metadata SEO, jadwal terbit, dan manajemen akun `writer`/`cfp`.

---

## 1. Activity Endpoints

### `GET /api/my-activities`

Mengambil ringkasan status dan aktivitas terbaru untuk artikel milik penulis yang sedang login.

* **Akses:** Role `writer` (wajib memiliki `writer-profile` aktif)
* **Query Parameters:**
  * `limit` *(opsional, integer, default `20`, maks `100`)*: Jumlah aktivitas terbaru yang dikembalikan.
  * `includeInsights` *(opsional, boolean, default `false`)*: Jika `true`, menyertakan `articleInsights` per artikel.
* **Response `200 OK`:**

  ```json
  {
    "data": {
      "role": "writer",
      "summary": {},
      "activities": [],
      "totalArticles": 12,
      "articleInsights": []
    }
  }
  ```

* **Error Responses:**
  * `401 Unauthorized`: Token tidak valid / belum login.
  * `403 Forbidden`: Role bukan `writer` atau profil writer tidak ditemukan.

---

### `GET /api/review-activities`

Mengambil ringkasan dan aktivitas review seluruh artikel untuk tim reviewer.

* **Akses:** Role `cfp`
* **Query Parameters:**
  * `limit` *(opsional, integer, default `20`, maks `100`)*: Jumlah aktivitas terbaru yang dikembalikan.
* **Response `200 OK`:**

  ```json
  {
    "data": {
      "role": "cfp",
      "summary": {},
      "activities": [],
      "totalArticles": 45
    }
  }
  ```

* **Error Responses:**
  * `401 Unauthorized`: Token tidak valid / belum login.
  * `403 Forbidden`: Role bukan `cfp`.

---

### `GET /api/publication-activities`

Mengambil ringkasan dan aktivitas publikasi seluruh artikel untuk admin.

* **Akses:** Role `admin`
* **Query Parameters:**
  * `limit` *(opsional, integer, default `20`, maks `100`)*: Jumlah aktivitas terbaru yang dikembalikan.
* **Response `200 OK`:**

  ```json
  {
    "data": {
      "role": "admin",
      "summary": {},
      "activities": [],
      "totalArticles": 45
    }
  }
  ```

* **Error Responses:**
  * `401 Unauthorized`: Token tidak valid / belum login.
  * `403 Forbidden`: Role bukan `admin`.

---

## 2. Article Workflow & Custom Endpoints

### Alur Transisi `review_status`

```text
draft ──(submit)──▶ pending_review ──(start-review)──▶ in_review
  ▲                                                      │   │
  │                                          (send-back) │   │ (approve)
  └────────────────── revision_required ◀────────────────┘   ▼
                                                         approved
                                                          │    │
                                               (schedule) │    │ (publish)
                                                          ▼    ▼
                                                      scheduled ──(publish)──▶ published
```

---

### `GET /api/my-articles`

Mengambil daftar artikel draft milik `writer` yang sedang login, diurutkan berdasarkan `updatedAt:desc`.

* **Akses:** Policy `has-role` (`writer`)
* **Response `200 OK`:**

  ```json
  {
    "data": [
      {
        "documentId": "abc123xyz",
        "title": "Judul Artikel",
        "slug": "judul-artikel",
        "review_status": "draft"
      }
    ]
  }
  ```

* **Error Responses:**
  * `403 Forbidden`: Role bukan `writer` atau user belum memiliki `writer-profile`.

---

### `PATCH /api/articles/:id/publication-properties`

Memperbarui properti publikasi dan SEO artikel. Jika artikel sudah berstatus `published`, perubahan otomatis dipublikasikan ulang.

* **Akses:** Policy `has-role` (`admin`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Request Body:**

  ```json
  {
    "data": {
      "slug": "slug-artikel-unik",
      "categories": ["cat_doc_id_1"],
      "primary_category": "cat_doc_id_1",
      "seo_title": "Judul SEO",
      "meta_description": "Deskripsi meta artikel",
      "page_type": "seo_page",
      "post_date": "2026-12-11T07:00:00.000Z",
      "revision_date": "2026-12-11T08:00:00.000Z",
      "latest_check_date": "2026-12-11T08:00:00.000Z",
      "scheduled_at": "2026-12-12T01:00:00.000Z",
      "related_articles": ["related_doc_id_1", "related_doc_id_2"]
    }
  }
  ```

* **Aturan Validasi:**
  * Minimal satu field publikasi harus dikirim.
  * `slug` tidak boleh kosong dan harus unik secara global.
  * `related_articles` maksimal 7 artikel, tidak boleh mereferensikan dirinya sendiri, dan setiap artikel target wajib sudah berstatus `published`.
* **Error Responses:**
  * `400 Bad Request`: Tidak ada field valid yang diubah, `slug` kosong/duplikat, atau `related_articles` tidak valid.
  * `403 Forbidden`: Role bukan `admin`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/schedule`

Menjadwalkan waktu publikasi artikel.

* **Akses:** Policy `has-role` (`admin`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `approved` atau `scheduled` → berubah menjadi `scheduled`.
* **Request Body:**

  ```json
  {
    "scheduled_at": "2026-12-15T02:00:00.000Z"
  }
  ```

  *(Mendukung format `{ "scheduled_at": "..." }` maupun `{ "data": { "scheduled_at": "..." } }`)*
* **Error Responses:**
  * `400 Bad Request`: `scheduled_at` tidak valid, bukan di masa depan, atau status artikel bukan `approved`/`scheduled`.
  * `403 Forbidden`: Role bukan `admin`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/submit`

Mengajukan artikel ke antrean review (`submitted` jika dari `draft`, atau `resubmitted` jika dari `revision_required`).

* **Akses:** Policy `writer-owns-article` (`statuses: ["draft", "revision_required"]`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `draft` atau `revision_required` → berubah menjadi `pending_review`. `title` artikel wajib sudah terisi.
* **Request Body:** Tidak diperlukan.
* **Error Responses:**
  * `400 Bad Request`: `title` masih kosong atau status artikel tidak valid.
  * `403 Forbidden`: Bukan role `writer`, bukan pemilik artikel, atau status artikel di luar `draft`/`revision_required`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/start-review`

Memulai proses review artikel dan mencatat profil reviewer aktif.

* **Akses:** Policy `has-role` (`cfp`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `pending_review` → berubah menjadi `in_review`.
* **Request Body:** Tidak diperlukan.
* **Error Responses:**
  * `400 Bad Request`: Akun `cfp` belum memiliki `writer-profile` atau status artikel bukan `pending_review`.
  * `403 Forbidden`: Role bukan `cfp`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/approve`

Menyetujui artikel setelah proses review selesai.

* **Akses:** Policy `has-role` (`cfp`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `in_review` → berubah menjadi `approved`.
* **Request Body (opsional):**

  ```json
  {
    "notes": "Konten sudah sesuai pedoman editorial."
  }
  ```

* **Error Responses:**
  * `400 Bad Request`: Akun `cfp` belum memiliki `writer-profile` atau status artikel bukan `in_review`.
  * `403 Forbidden`: Role bukan `cfp`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/send-back`

Mengembalikan artikel ke penulis untuk direvisi beserta catatan feedback.

* **Akses:** Policy `has-role` (`cfp`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `in_review` → berubah menjadi `revision_required`.
* **Request Body:**

  ```json
  {
    "feedback": "Mohon lengkapi sumber referensi pada paragraf ketiga."
  }
  ```

* **Error Responses:**
  * `400 Bad Request`: `feedback` kosong, akun `cfp` belum memiliki `writer-profile`, atau status artikel bukan `in_review`.
  * `403 Forbidden`: Role bukan `cfp`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

### `POST /api/articles/:id/publish`

Mempublikasikan artikel secara langsung (mendukung status `approved` maupun publikasi mendadak dari status `scheduled`).

* **Akses:** Policy `has-role` (`admin`)
* **Path Parameters:**
  * `id` *(string, wajib)*: `documentId` artikel.
* **Syarat Status:** `approved` atau `scheduled` → berubah menjadi `published`. Jika `post_date` belum terisi, otomatis diisi waktu publikasi saat ini.
* **Request Body:** Tidak diperlukan.
* **Response `200 OK`:**

  ```json
  {
    "data": {
      "documentId": "abc123xyz",
      "review_status": "published",
      "post_date": "2026-12-11T07:00:00.000Z"
    }
  }
  ```

* **Error Responses:**
  * `400 Bad Request`: Status artikel bukan `approved` atau `scheduled`.
  * `403 Forbidden`: Role bukan `admin`.
  * `404 Not Found`: Artikel tidak ditemukan.

---

## 3. Batasan CRUD Standar `/api/articles`

Endpoint bawaan Strapi pada resource `article` telah disesuaikan dengan kebijakan berikut:

* **`POST /api/articles`:**
  * Hanya dapat diakses oleh role `writer` yang memiliki `writer-profile`.
  * Field yang diterima dibatasi hanya pada field konten: `title`, `slug`, `lead_text`, `source_reference`, `content`, `featured_image`, `article_type`, `categories`, dan `primary_category`.
  * Field `author` otomatis diisi `documentId` milik penulis dan `review_status` dipaksa menjadi `"draft"`.
* **`PUT /api/articles/:id`:**
  * Hanya dapat diakses oleh pemilik artikel (`writer`) ketika `review_status` bernilai `draft` atau `revision_required`.
  * Hanya menerima perubahan pada daftar field konten di atas (mengembalikan `400 Bad Request` jika tidak ada field konten yang dikirim).
* **`DELETE /api/articles/:id`:**
  * Hanya dapat diakses oleh pemilik artikel (`writer`) ketika `review_status` masih bernilai `draft`.

---

## 4. User Management Endpoints (`/manage/users`)

Seluruh endpoint di bawah dilindungi policy `is-admin` (`role.type === "admin"`) dan hanya mengelola akun dengan role `writer` atau `cfp` (akun `admin` dibuat manual).

### `GET /api/manage/users`

Mengambil daftar user dengan role `writer` dan `cfp`, diurutkan berdasarkan `createdAt:desc`.

* **Akses:** Policy `is-admin` (`admin`)
* **Response `200 OK`:**

  ```json
  {
    "data": [
      {
        "id": 10,
        "username": "penulis",
        "email": "penulis@example.com",
        "blocked": false,
        "role": "writer",
        "writer_profile": {
          "documentId": "wp_doc_id_1",
          "full_name": "Nama Penulis"
        }
      }
    ]
  }
  ```

* **Error Responses:**
  * `403 Forbidden`: Bukan role `admin`.

---

### `POST /api/manage/users`

Membuat akun user baru (`confirmed: true`, `blocked: false`, provider `local`), memastikan `writer-profile` tersedia, dan memperbarui `full_name` profil jika dikirim.

* **Akses:** Policy `is-admin` (`admin`)
* **Request Body:**

  ```json
  {
    "email": "penulis.baru@example.com",
    "password": "Password123",
    "role": "writer",
    "full_name": "Nama Lengkap"
  }
  ```

  *(Field `role` opsional, default `"writer"`; nilai yang diizinkan hanya `"writer"` atau `"cfp"`)*
* **Response `200 OK`:** Mengembalikan objek user yang sudah diformat (`id`, `username`, `email`, `blocked`, `role`, `writer_profile`) di dalam properti `data`.
* **Error Responses:**
  * `400 Bad Request`: Email tidak valid, password kurang dari 8 karakter, role tidak diizinkan, email sudah dipakai, atau role belum tersedia di Users & Permissions.
  * `403 Forbidden`: Bukan role `admin`.

---

### `PATCH /api/manage/users/:id`

Mengubah data akun user (`role`, `blocked`, `email`) dan/atau `full_name` pada `writer-profile` milik user tersebut.

* **Akses:** Policy `is-admin` (`admin`)
* **Path Parameters:**
  * `id` *(integer, wajib)*: ID numerik user target.
* **Request Body:**

  ```json
  {
    "role": "cfp",
    "blocked": false,
    "email": "update@example.com",
    "full_name": "Nama Diperbarui"
  }
  ```

  *(Minimal satu field harus dikirim)*
* **Response `200 OK`:** Mengembalikan objek user terbaru di dalam properti `data`.
* **Error Responses:**
  * `400 Bad Request`: Tidak ada perubahan yang dikirim, role tidak diizinkan, email tidak valid, atau email sudah dipakai user lain.
  * `403 Forbidden`: Bukan role `admin`, atau user target bukan `writer`/`cfp`.
  * `404 Not Found`: User dengan `id` tersebut tidak ditemukan.