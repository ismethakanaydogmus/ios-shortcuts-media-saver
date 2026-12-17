# Filigransız Video ve Fotoğraf İndirici (iOS) — Kişisel Proje

> 📌 **Bu depo bir portfolyo/vitrin projesidir.** Projeyi kendi kişisel kullanımım için geliştirdim. Kodu yalnızca **incelemeniz** için herkese açık tutuyorum. Kullanım, kopyalama ya da dağıtım izni **verilmemektedir**. Ayrıntılar için [LICENSE](LICENSE) dosyasına bakabilirsiniz. Kurulum desteği verilmez ve kurulum rehberi paylaşılmaz.

## Proje hakkında

iPhone'da, herkese açık X (Twitter), TikTok ve Instagram gönderilerindeki medyayı hiçbir sunucu ya da üçüncü taraf hizmet kullanmadan, yalnızca **Scriptable** (JavaScript) ve **iOS Kestirmeler** ile işleyen bir araç.

Bu projeyle şu konularda pratik yapmak istedim:

- iOS otomasyonu (Kestirmeler ↔ Scriptable arasında veri alışverişi)
- Uygulama açılmadan, arka planda çalışan bir kullanıcı akışı tasarlamak
- Farklı platformların herkese açık web verisini ayrıştırmak
- Kısıtlı bir çalışma ortamında (Scriptable API) dosya, görsel ve durum yönetimi

## Mimari

```
Denetim Merkezi
   │
   ▼
Kestirme (arayüz: link girişi, menü, kalite listesi, bildirim, Fotoğraflar'a kaydetme)
   │  ▲
   │  │  Script.setShortcutOutput (metin / iCloud dosya yolu)
   ▼  │
Scriptable betiği (mantık: platform tespiti, veri ayrıştırma, indirme, önizleme)
   │
   └── iCloud Drive (çağrılar arasında geçici durum ve dosyalar)
```

- **Durumsuz çağrılar, kalıcı durum:** Kestirme betiği üç kez çağırır: listeleme, önizleme ve indirme. Çağrılar arasındaki durum iCloud'daki bir JSON dosyasında tutulur.
- **Önizleme panosu:** Küçük resimler `DrawContext` ile tek bir görselde birleştirilir. Videolarda oynat simgesi ve süre de gösterilir.
- **Platforma özel ayrıştırıcılar:** Her platform için ayrı bir modül var. Hepsi ortak bir "grup → seçenek" veri yapısı döndürür.
- **Arka plan / etkileşimli mod:** Betik, bir parametreyle çağrıldığında hiçbir arayüz göstermez. Doğrudan açıldığında kendi tablo arayüzünü kullanır.

## Kullanılan teknolojiler

- JavaScript (Scriptable runtime)
- iOS Kestirmeler (Shortcuts)
- iCloud Drive (FileManager)

---

## ⚠️ Yasal Uyarı / Disclaimer

**Türkçe**

- Bu proje yalnızca **kişisel kullanım ve portfolyo/inceleme** amacıyla yayımlanmıştır. Proje, X Corp., ByteDance/TikTok ya da Meta/Instagram ile **hiçbir şekilde bağlantılı değildir** ve bu şirketlerden hiçbiri tarafından onaylanmamış veya desteklenmemektedir. Bütün marka adları kendi sahiplerine aittir.
- Kodun başkaları tarafından kullanılmasına, çalıştırılmasına ya da dağıtılmasına **izin verilmemektedir** ([LICENSE](LICENSE)).
- Araç, giriş gerektiren içeriklere, gizli hesaplara ya da telif koruma önlemlerine erişmez ve bunları aşmaz. Bu kısıtlamaları aşmak amacıyla kullanılamaz.
- İçeriklerin telif hakları ve diğer hakları **içerik sahiplerine** aittir.
- Yazılım **"OLDUĞU GİBİ"** sunulmaktadır ve hiçbir garanti verilmemektedir. Yazar, üçüncü kişilerin bu kodu kendi sorumluluklarıyla kullanmasından doğabilecek hiçbir zarardan, hak ihlalinden veya hesap yaptırımından **sorumlu tutulamaz**.
- Bir hak sahibi olarak bu depoyla ilgili bir talebiniz varsa lütfen GitHub üzerinden bir *issue* açın. Talebiniz değerlendirilecektir.

**English**

This is a **personal project published for portfolio/viewing purposes only**. It is **not affiliated with, endorsed by, or sponsored by** X Corp., ByteDance/TikTok, or Meta/Instagram. All trademarks belong to their respective owners. **No permission is granted** to use, run, copy, or distribute this code (see [LICENSE](LICENSE)). The tool does not access login-only content or private accounts, and does not bypass copyright protection measures. All rights to any media belong to their original creators. Provided "AS IS", without warranty; the author is not liable for any use of this code by third parties. Rights holders with concerns may open an issue on this repository.
