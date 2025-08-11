# KV-Storage: LSM-Tree Based Key-Value Store

## 📚 High Load Software Architecture Project

**Course:** High Load Software Architecture  
**Instructor:** Onur Dolu  
**Institution:** Robot Dreams  

---

## 🎯 Proje Özeti / Project Overview

Bu proje, Write-Ahead Log (WAL), Log-Structured Merge Tree (LSM-Tree) ve Sorted String Table (SSTable) kullanarak geliştirilmiş, yüksek performanslı bir key-value depolama sistemidir. Sistem, CRUD işlemlerini destekler, otomatik compaction yapar ve fail-over durumlarında veri bütünlüğünü korur.

This project implements a high-performance key-value storage system using Write-Ahead Log (WAL), Log-Structured Merge Tree (LSM-Tree), and Sorted String Tables (SSTables). The system supports CRUD operations, automatic compaction, and maintains data integrity during fail-over scenarios.

## 🏗️ Mimari / Architecture

### Temel Bileşenler / Core Components

1. **Write-Ahead Log (WAL)**
   - Tüm yazma işlemleri önce WAL'a kaydedilir
   - Sistem çökmelerinde veri kurtarma sağlar
   - Checksum ile veri bütünlüğü kontrolü
   - Otomatik log rotasyonu (10MB)

2. **MemTable (Red-Black Tree)**
   - Maksimum 30 kayıt kapasitesi
   - O(log n) ekleme/arama performansı
   - Dolduğunda otomatik SSTable'a flush

3. **SSTable**
   - Maksimum 30 kayıt kapasitesi
   - Binary format ile verimli depolama
   - Bloom filter ile hızlı varlık kontrolü
   - Index bloklarıyla binary search

4. **Compaction Engine**
   - Level-based compaction stratejisi
   - Arkaplan thread'de otomatik çalışma
   - Tombstone yönetimi (7 gün tutulur)
   - SSTable birleştirme ve optimizasyon

## 🚀 Kurulum / Installation

### Docker ile Hızlı Başlangıç / Quick Start with Docker

```bash
# Projeyi klonlayın
git clone <repository-url>
cd kv-storage

# Geliştirme ortamını başlatın
./dev.sh

# Servisleri durdurun
./stop.sh
```

### Manuel Kurulum / Manual Installation

```bash
# Bağımlılıkları yükleyin
pnpm install

# Backend'i başlatın
pnpm --filter backend dev

# Frontend'i başlatın (yeni terminal)
pnpm --filter frontend dev
```

## 🔧 Özellikler / Features

### CRUD İşlemleri / CRUD Operations

- **PUT**: Key-value çifti ekleme/güncelleme
- **GET**: Key ile değer sorgulama
- **DELETE**: Key silme (tombstone marker)
- **UPDATE**: Var olan key'i güncelleme

### Veri Dayanıklılığı / Data Durability

- **WAL Recovery**: Sistem çökmelerinde otomatik veri kurtarma
- **Checksum Validation**: Veri bütünlüğü kontrolü
- **Atomic Operations**: İşlem atomikliği garantisi

### Performans Optimizasyonları / Performance Optimizations

- **Bloom Filters**: False positive rate %1 ile hızlı varlık kontrolü
- **Binary Search**: SSTable index'lerinde O(log n) arama
- **Level-based Compaction**: Okuma performansı optimizasyonu
- **Background Compaction**: 30 saniyede bir otomatik çalışma

## 📊 Sistem Limitleri / System Limits

| Bileşen | Limit | Açıklama |
|---------|-------|----------|
| MemTable | 30 kayıt | Dolduğunda SSTable'a flush |
| SSTable | 30 kayıt | Maksimum kayıt sayısı |
| WAL Rotation | 10 MB | Log dosya boyutu limiti |
| Compaction Levels | 5 | Maksimum SSTable seviyesi |
| Tombstone TTL | 7 gün | Silinmiş kayıtların saklanma süresi |

## 🌐 API Endpoints

### REST API

```bash
# Sağlık kontrolü
GET /api/health

# CRUD İşlemleri
POST /api/put          # Body: { key, value }
GET /api/get/:key
DELETE /api/delete/:key
PUT /api/update        # Body: { key, value }

# Sistem Bilgileri
GET /api/keys          # Tüm key'leri listele
GET /api/entries       # Tüm kayıtları getir
GET /api/metrics       # Performans metrikleri
GET /api/levels        # SSTable seviyeleri
GET /api/compaction/stats

# Yönetim
POST /api/compaction/force  # Manuel compaction tetikle
POST /api/clear            # Tüm veriyi sil
```

### WebSocket

```javascript
ws://localhost:8080/ws

// Mesaj Tipleri:
// - metrics: Gerçek zamanlı metrikler
// - event: Sistem olayları (flush, compaction vb.)
```

## 🎨 Görsel Arayüz / Visual Interface

Frontend, sistem durumunu gerçek zamanlı görselleştiren modern bir React uygulamasıdır:

- **Dashboard**: MemTable doluluk, SSTable sayısı, işlem istatistikleri
- **CRUD Panel**: İnteraktif veri ekleme/sorgulama/silme
- **SSTable Visualization**: D3.js ile seviye görselleştirmesi
- **Metrics Display**: Performans metrikleri ve oranları
- **Event Log**: Sistem olaylarının gerçek zamanlı takibi

## 🧪 Test Senaryoları / Test Scenarios

### 1. Fail-over Testi

```bash
# 1. Veri ekleyin
# 2. Backend'i ani olarak durdurun (kill -9)
# 3. Backend'i yeniden başlatın
# 4. Verilerin korunduğunu doğrulayın
```

### 2. Compaction Testi

```bash
# 1. 100+ kayıt ekleyin
# 2. SSTable seviyelerini gözlemleyin
# 3. Otomatik compaction'ı izleyin
# 4. Manuel compaction tetikleyin
```

### 3. Performans Testi

```bash
# 1. Yüksek hacimli yazma işlemi
# 2. Bloom filter etkinliğini ölçün
# 3. Okuma performansını test edin
```

## 📈 Değerlendirme Kriterleri / Evaluation Criteria

✅ **Key-Value Doğruluğu**

- CRUD işlemleri başarıyla çalışıyor
- Veri tutarlılığı korunuyor
- Atomik işlemler garanti ediliyor

✅ **WAL ile Fail-over Yönetimi**

- Sistem çökmelerinde veri kaybı yok
- Recovery mekanizması çalışıyor
- Checksum ile veri bütünlüğü kontrolü

✅ **Long-term Compaction**

- Arkaplan compaction düzgün çalışıyor
- Tombstone'lar doğru yönetiliyor
- Okuma performansı optimize ediliyor

✅ **SSTable Merge İşlemleri**

- Level-based merge stratejisi
- Duplicate key'ler doğru işleniyor
- Timestamp bazlı versiyonlama

## 🛠️ Teknoloji Stack'i / Technology Stack

### Backend

- **TypeScript/Node.js**: Ana geliştirme dili
- **Express**: REST API server
- **WebSocket (ws)**: Gerçek zamanlı iletişim
- **MurmurHash3**: Bloom filter hash fonksiyonu

### Frontend

- **React 18**: UI framework
- **Vite**: Build tool
- **D3.js**: Veri görselleştirme
- **TailwindCSS**: Styling
- **Socket.io-client**: WebSocket client

### DevOps

- **Docker & Docker Compose**: Konteynerizasyon
- **pnpm**: Paket yönetimi
- **Monorepo**: Workspace yapısı

## 📝 Notlar / Notes

### Optimizasyon Fırsatları

- Block cache implementasyonu
- Compression algoritmaları (Snappy, LZ4)
- Parallel compaction
- Write batching

### Bilinen Limitasyonlar

- Single-node deployment (dağıtık değil)
- Sınırlı concurrency kontrolü
- Basic conflict resolution

## 👨‍💻 Geliştirici / Developer

Bu proje, Robot Dreams - High Load Software Architecture dersi kapsamında, Onur Dolu'nun mentorluğunda geliştirilmiştir.

## 📄 Lisans / License

MIT

---

**Not:** Bu implementasyon, eğitim amaçlı geliştirilmiş olup, production ortamında kullanım için ek güvenlik ve performans optimizasyonları gerektirir.

**Note:** This implementation is developed for educational purposes and requires additional security and performance optimizations for production use.
