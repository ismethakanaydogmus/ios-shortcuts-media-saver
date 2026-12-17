// =====================================================================
//  Indirici — Scriptable script'i
//
//  Akış:
//   1) Link kutusu açılır (boş). İstersen "Panodan Yapıştır"a basarsın.
//   2) Link kontrol edilir; geçersizse uyarı verir.
//   3) Gönderideki kaliteler listelenir, seçip "İndir"e basarsın.
//   4) Kaydetme:
//      - Fotoğraflar (tüm platformlar, X hariç): Scriptable indirip
//        doğrudan Fotoğraflar'a kaydeder.
//      - X ve Instagram videoları: "IndiriciKaydet" kestirmesine gider.
//      - TikTok videosu: Scriptable çerezli oturumla indirir (TikTok
//        çerez istiyor); önizlemede açılır, Paylaş → "Videoyu Kaydet".
//
//  Desteklenenler:  X / Twitter  (video, GIF, fotoğraf)
//                   TikTok       (filigransız video, fotoğraf gönderileri)
//                   Instagram    (gönderi, Reels, kaydırmalı gönderi)
// =====================================================================

const SURUM = "5.0";

// Kestirmeden bir girdiyle çağrıldıysa ARKA PLAN modu (ekran yok,
// pop-up'ları kestirme gösterir). Girdisiz açıldıysa eski ekranlı mod.
const ARKA_PLAN =
  args.shortcutParameter !== undefined &&
  args.shortcutParameter !== null &&
  String(args.shortcutParameter).trim() !== "";
const ONIZLE_KOMUTU = "ÖNİZLE";
const GECERSIZ_LINK =
  "Lütfen geçerli bir platform linki girin: X (Twitter), TikTok veya Instagram.";
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const KAYDET_KESTIRMESI = "IndiriciKaydet"; // kestirmenin adı birebir bu olmalı

// =====================================================================
// ANA AKIŞ
// =====================================================================
async function anaAkis() {
  // Paylaş menüsünden gelindiyse linki kutuya önceden yaz (pano OKUNMAZ)
  let onYazi = paylasimdanGelenLink();

  while (true) {
    const link = await linkIste(onYazi);
    if (link === null) return; // Vazgeç
    onYazi = link;

    const platform = platformBul(link);
    if (!platform) {
      await bilgi(
        "Geçersiz link",
        "Lütfen geçerli bir platform linki girin:\n\n• X (Twitter)\n• TikTok\n• Instagram"
      );
      continue;
    }

    let gruplar;
    try {
      gruplar = await kaliteleriGetir(platform);
    } catch (e) {
      await bilgi("Hata", e.message);
      continue;
    }

    const secilenler = await kaliteSec(gruplar, platform.ad);
    if (!secilenler) continue; // listeyi kapattı → link ekranına dön

    if (gruplar.oturum) {
      // TikTok: çerezli oturumla Scriptable'ın kendisi indirir
      try {
        await scriptableIleKaydet(secilenler, gruplar.oturum);
      } catch (e) {
        await bilgi("İndirme hatası", e.message);
        continue;
      }
    } else {
      // Fotoğrafları (tur: "foto") Scriptable kendisi indirip kaydeder;
      // videolar "IndiriciKaydet" kestirmesine gider.
      const fotolar = secilenler.filter(s => s.tur === "foto");
      const digerleri = secilenler.filter(s => s.tur !== "foto");
      try {
        if (fotolar.length)
          await scriptableIleKaydet(fotolar, { headers: { "User-Agent": IPHONE_UA }, id: String(Date.now()) });
      } catch (e) {
        await bilgi("İndirme hatası", e.message);
        continue;
      }
      if (digerleri.length) kaydet(digerleri.map(s => s.url));
    }
    return;
  }
}

// =====================================================================
// 1) LİNK GİRİŞİ
// =====================================================================
function paylasimdanGelenLink() {
  const p = args.shortcutParameter
         || (args.urls && args.urls[0])
         || (args.plainTexts && args.plainTexts[0]);
  return p ? String(p) : "";
}

async function linkIste(onYazi) {
  while (true) {
    const a = new Alert();
    a.title = "İndirici";
    a.message = "X (Twitter), TikTok veya Instagram linkini yapıştır.";
    a.addTextField("https://...", onYazi || "");
    a.addAction("Devam");               // 0
    a.addAction("📋 Panodan Yapıştır"); // 1
    a.addCancelAction("Vazgeç");        // -1

    const secim = await a.presentAlert();
    if (secim === -1) return null;

    if (secim === 1) {
      const pano = Pasteboard.pasteString();
      if (!pano) {
        await bilgi("Pano boş", "Panoda kopyalanmış bir link yok.");
        onYazi = a.textFieldValue(0);
      } else {
        onYazi = String(pano).trim();
      }
      continue; // kutuyu panodaki linkle tekrar göster
    }

    const yazi = a.textFieldValue(0).trim();
    if (!yazi) {
      await bilgi("Link boş", "Lütfen bir link yapıştır.");
      onYazi = "";
      continue;
    }
    const m = yazi.match(/https?:\/\/\S+/i);
    return m ? m[0] : yazi;
  }
}

// =====================================================================
// 2) PLATFORMU TANI
// =====================================================================
function platformBul(link) {
  const tw = link.match(/(?:twitter|x)\.com\/(?:[^\/?#]+\/)?status(?:es)?\/(\d+)/i)
          || link.match(/(?:twitter|x)\.com\/i\/web\/status\/(\d+)/i);
  if (tw) return { ad: "X", id: tw[1], link };

  if (/^https?:\/\/([a-z0-9-]+\.)*tiktok\.com\//i.test(link))
    return { ad: "TikTok", link };

  if (/^https?:\/\/(www\.|m\.)?instagram\.com\/(?:[^\/]+\/)?(p|reel|reels|tv|share)\//i.test(link))
    return { ad: "Instagram", link };

  return null;
}

async function kaliteleriGetir(p) {
  if (p.ad === "X") return await twitter(p.id);
  if (p.ad === "TikTok") return await tiktok(p.link);
  if (p.ad === "Instagram") return await instagram(p.link);
}

// =====================================================================
// X / TWITTER
// X'in resmi gömme (embed) servisi; giriş gerekmez.
// Dönüş: [{ baslik, secenekler: [{ etiket, detay, url }] }]
// =====================================================================
async function twitter(id) {
  const req = new Request(
    `https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=a`
  );
  req.headers = { "User-Agent": "Mozilla/5.0" };

  let veri;
  try {
    veri = await req.loadJSON();
  } catch (e) {
    throw new Error("Gönderi alınamadı. Silinmiş, gizli hesap ya da hassas içerik olabilir.");
  }
  if (!veri || !veri.__typename || veri.__typename === "TweetTombstone")
    throw new Error("Bu gönderiye erişilemiyor (silinmiş, gizli ya da yaş kısıtlı).");

  let medyalar = veri.mediaDetails || [];
  if (medyalar.length === 0 && veri.quoted_tweet)
    medyalar = veri.quoted_tweet.mediaDetails || [];

  const gruplar = [];
  medyalar.forEach((m, i) => {
    const no = medyalar.length > 1 ? `${i + 1}. ` : "";

    if (m.type === "photo") {
      const w = m.original_info?.width, h = m.original_info?.height;
      gruplar.push({
        baslik: `🖼️ ${no}Fotoğraf`,
        onizleme: m.media_url_https + "?name=medium", // büyütünce net görünsün
        secenekler: [
          { etiket: "Orijinal", detay: w && h ? `${w}x${h}` : "", url: m.media_url_https + "?name=orig" },
          { etiket: "Büyük", detay: "en fazla 2048 px", url: m.media_url_https + "?name=large" },
        ],
      });
      return;
    }

    const tur = m.type === "animated_gif" ? "GIF" : "Video";
    const mp4ler = (m.video_info?.variants || [])
      .filter(v => v.content_type === "video/mp4")
      .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    if (mp4ler.length === 0) return;

    gruplar.push({
      baslik: `🎬 ${no}${tur}`,
      onizleme: m.media_url_https, // videonun kapak resmi
      sure: m.video_info?.duration_millis ? m.video_info.duration_millis / 1000 : 0,
      secenekler: mp4ler.map(v => {
        const coz = (v.url.match(/\/(\d+x\d+)\//) || [])[1];
        const kbps = v.bitrate ? Math.round(v.bitrate / 1000) : 0;
        return {
          etiket: coz ? yukseklikAdi(coz) : tur,
          detay: [coz, kbps ? `${kbps} kbps` : ""].filter(Boolean).join(" · "),
          url: v.url,
        };
      }),
    });
  });

  if (gruplar.length === 0)
    throw new Error("Bu gönderide indirilebilir video ya da fotoğraf yok.");
  return gruplar;
}

// "1920x1080" -> "1080p", "720x1280" -> "720p"
function yukseklikAdi(coz) {
  const [w, h] = coz.split("x").map(Number);
  const kisa = Math.min(w, h);
  if (kisa >= 2160) return "4K";
  return kisa + "p";
}

// =====================================================================
// TIKTOK
// Gönderi sayfasını iPhone tarayıcısı gibi açar, sayfanın içindeki
// JSON'dan filigransız video adresini (playAddr) ve varsa diğer
// kaliteleri (bitrateInfo) alır. Fotoğraf gönderilerinde fotoğrafları.
// Video adresi, sayfayla aynı oturumun çerezini ister; bu yüzden
// indirme bilgileri "oturum" olarak saklanır.
// =====================================================================
async function tiktok(link) {
  const req = new Request(link); // vm.tiktok.com kısa linkleri otomatik yönlenir
  req.headers = { "User-Agent": IPHONE_UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8" };

  let html;
  try {
    html = await req.loadString();
  } catch (e) {
    throw new Error("TikTok sayfası açılamadı. İnternet bağlantını kontrol et.");
  }

  const gonderi = tiktokGonderiBul(html);
  if (!gonderi)
    throw new Error("TikTok gönderisi okunamadı. Link doğru mu? Gönderi silinmiş ya da hesap gizli olabilir.");

  const cerez = (req.response.cookies || [])
    .map(c => `${c.name}=${c.value}`)
    .join("; ");
  const oturum = {
    headers: { "User-Agent": IPHONE_UA, "Referer": "https://www.tiktok.com/", "Cookie": cerez },
    id: gonderi.id || String(Date.now()),
  };

  const gruplar = [];

  // --- Fotoğraf (kaydırmalı) gönderi ---
  const resimler = gonderi.imagePost?.images || [];
  if (resimler.length) {
    resimler.forEach((r, i) => {
      const url = (r.imageURL?.urlList || [])[0];
      if (!url) return;
      const no = resimler.length > 1 ? `${i + 1}. ` : "";
      gruplar.push({
        baslik: `🖼️ ${no}Fotoğraf`,
        onizleme: url,
        secenekler: [{
          etiket: "Orijinal",
          detay: r.imageWidth && r.imageHeight ? `${r.imageWidth}x${r.imageHeight}` : "",
          url, tur: "foto",
        }],
      });
    });
  }

  // --- Video ---
  const v = gonderi.video || {};
  if (!resimler.length && (v.playAddr || (v.bitrateInfo || []).length)) {
    const secenekler = [];
    const gorulen = new Set();
    const ekle = (url, w, h, bitrate, codec) => {
      if (!url || gorulen.has(url)) return;
      gorulen.add(url);
      const coz = w && h ? `${w}x${h}` : "";
      secenekler.push({
        etiket: coz ? yukseklikAdi(coz) : "Video",
        detay: [coz, bitrate ? `${Math.round(bitrate / 1000)} kbps` : "", codec || ""]
          .filter(Boolean).join(" · "),
        url, tur: "video",
        _h: Math.min(w || 0, h || 0) || 0, _b: bitrate || 0,
      });
    };

    for (const b of v.bitrateInfo || []) {
      const p = b.PlayAddr || {};
      ekle((p.UrlList || [])[0], p.Width, p.Height, b.Bitrate,
           /265|hevc|bytevc1/i.test(b.CodecType || "") ? "H.265" : "");
    }
    ekle(v.playAddr, v.width, v.height, v.bitrate);

    secenekler.sort((a, b) => b._h - a._h || b._b - a._b);
    gruplar.push({
      baslik: "🎬 Video (filigransız)",
      onizleme: v.cover || v.originCover || v.dynamicCover || "",
      sure: v.duration || 0,
      secenekler,
    });
  }

  if (gruplar.length === 0)
    throw new Error("Bu TikTok gönderisinde indirilebilir video ya da fotoğraf bulunamadı.");

  gruplar.oturum = oturum;
  return gruplar;
}

// =====================================================================
// INSTAGRAM
// Instagram'ın herkese açık gömme (embed) sayfasını okur; giriş gerekmez.
// Gizli hesapların gönderileri açılmaz. Telif korumalı müzik içeren
// Reels'lerde Instagram videoyu gömme sayfasında vermez; o zaman
// sadece kapak resmi indirilebilir.
// =====================================================================
async function instagram(link) {
  let kod = instagramKodu(link);

  // instagram.com/share/... gibi linkler: yönlendirmeyi takip et
  if (!kod) {
    try {
      const r = new Request(link);
      r.headers = { "User-Agent": IPHONE_UA };
      await r.loadString();
      kod = instagramKodu(r.response.url || "");
    } catch (e) {}
  }
  if (!kod) throw new Error("Instagram linkinden gönderi kodu çıkarılamadı.");

  const req = new Request(`https://www.instagram.com/p/${kod}/embed/captioned/`);
  req.headers = { "User-Agent": IPHONE_UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8" };
  let html;
  try {
    html = await req.loadString();
  } catch (e) {
    throw new Error("Instagram sayfası açılamadı. İnternet bağlantını kontrol et.");
  }

  const m = html.match(/"contextJSON":("(?:[^"\\]|\\.)*")/);
  let medya = null;
  if (m) {
    try { medya = JSON.parse(JSON.parse(m[1])).gql_data?.shortcode_media; } catch (e) {}
  }
  if (!medya)
    throw new Error("Instagram gönderisi okunamadı. Hesap gizli, gönderi silinmiş ya da yaş kısıtlı olabilir.");

  const parcalar = (medya.edge_sidecar_to_children?.edges || []).map(e => e.node);
  const liste = parcalar.length ? parcalar : [medya];
  const gruplar = [];
  let telifli = 0;

  liste.forEach((n, i) => {
    const no = liste.length > 1 ? `${i + 1}. ` : "";
    const boyut = n.dimensions || medya.dimensions || {};
    // Kare kırpılmış sürümleri (stp=c0.135...) at, büyükten küçüğe sırala
    const kaynaklar = (n.display_resources || [])
      .filter(r => r.src && !/[?&]stp=c\d/.test(r.src))
      .sort((a, b) => b.config_width * b.config_height - a.config_width * a.config_height);
    // önizleme için ~640 px genişliğindeki sürüm yeterli (hızlı yüklenir)
    const kucuk = kaynaklar.find(r => r.config_width <= 750) || kaynaklar[0];
    const onizleme = kucuk ? kucuk.src : n.display_url;

    if (n.is_video) {
      if (n.video_url) {
        gruplar.push({
          baslik: `🎬 ${no}Video`,
          onizleme,
          sure: n.video_duration || medya.video_duration || 0,
          secenekler: [{
            etiket: "En yüksek (Instagram'ın verdiği)",
            detay: boyut.width ? `orijinal ${boyut.width}x${boyut.height}` : "",
            url: n.video_url,
          }],
        });
        return;
      }
      // Video adresi yok → telif korumalı müzik. Kapak resmi sunulur.
      telifli++;
      gruplar.push({
        baslik: `🖼️ ${no}Kapak resmi (video verilmiyor)`,
        onizleme,
        secenekler: [{
          etiket: "Kapak resmi",
          detay: kaynaklar[0] ? `${kaynaklar[0].config_width}x${kaynaklar[0].config_height}` : "",
          url: (kaynaklar[0] || {}).src || n.display_url,
          tur: "foto",
        }],
      });
      return;
    }

    // Fotoğraf: Instagram'ın verdiği tüm boyutlar (aynı boyutlar bir kez)
    const gorulen = new Set();
    const secenekler = [];
    for (const r of kaynaklar) {
      const b = `${r.config_width}x${r.config_height}`;
      if (gorulen.has(b)) continue;
      gorulen.add(b);
      secenekler.push({
        etiket: secenekler.length === 0 ? "En büyük" : `${r.config_width} px`,
        detay: b,
        url: r.src,
        tur: "foto",
      });
      if (secenekler.length >= 3) break; // en büyük 3 boyut yeterli
    }
    if (!secenekler.length && n.display_url)
      secenekler.push({ etiket: "Orijinal", detay: "", url: n.display_url, tur: "foto" });
    gruplar.push({ baslik: `🖼️ ${no}Fotoğraf`, onizleme, secenekler });
  });

  if (!ARKA_PLAN && telifli && telifli === liste.length && liste.length === 1) {
    await bilgi(
      "Video verilmiyor",
      "Bu Reels telif korumalı müzik içeriyor. Instagram bu tür videoları giriş yapmadan vermiyor.\n\nİstersen kapak resmini indirebilirsin."
    );
  }

  if (gruplar.length === 0)
    throw new Error("Bu Instagram gönderisinde indirilebilir video ya da fotoğraf bulunamadı.");
  return gruplar;
}

function instagramKodu(link) {
  const m = link.match(/instagram\.com\/(?:[^\/?#]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  return m ? m[1] : null;
}

// Sayfadaki gömülü JSON'lardan gönderi bilgisini (itemStruct) bulur
function tiktokGonderiBul(html) {
  const kimlikler = ["api-data", "__UNIVERSAL_DATA_FOR_REHYDRATION__", "SIGI_STATE"];
  for (const kimlik of kimlikler) {
    const re = new RegExp(`<script[^>]*id="${kimlik}"[^>]*>([\\s\\S]*?)</script>`);
    const m = html.match(re);
    if (!m) continue;
    let veri;
    try { veri = JSON.parse(m[1]); } catch (e) { continue; }
    const bulunan = itemStructAra(veri, 0);
    if (bulunan) return bulunan;
  }
  return null;
}

function itemStructAra(o, derinlik) {
  if (!o || typeof o !== "object" || derinlik > 8) return null;
  if (o.itemStruct && typeof o.itemStruct === "object") return o.itemStruct;
  // SIGI_STATE biçimi: ItemModule: { "<id>": {...} }
  if (o.ItemModule && typeof o.ItemModule === "object") {
    const ilk = Object.values(o.ItemModule)[0];
    if (ilk) return ilk;
  }
  for (const k of Object.keys(o)) {
    const r = itemStructAra(o[k], derinlik + 1);
    if (r) return r;
  }
  return null;
}

// =====================================================================
// Scriptable ile indir ve kaydet (TikTok)
//  - Fotoğraflar: doğrudan Fotoğraflar'a
//  - Video: önizleme açılır → Paylaş → "Videoyu Kaydet"
// =====================================================================
async function scriptableIleKaydet(secilenler, oturum) {
  const fm = FileManager.local();
  const videolar = [];
  let fotoSayisi = 0;

  for (let i = 0; i < secilenler.length; i++) {
    const s = secilenler[i];
    const req = new Request(s.url);
    req.headers = oturum.headers;
    req.timeoutInterval = 120;

    let veri;
    try {
      veri = await req.load();
    } catch (e) {
      throw new Error("Dosya indirilemedi. İnternet bağlantını kontrol edip tekrar dene.");
    }
    const kod = req.response.statusCode;
    if (kod < 200 || kod >= 300)
      throw new Error(`TikTok dosyayı vermedi (kod ${kod}). Biraz sonra tekrar dene.`);

    if (s.tur === "foto") {
      const resim = Image.fromData(veri);
      if (!resim) throw new Error("Fotoğraf okunamadı.");
      Photos.save(resim);
      fotoSayisi++;
    } else {
      const yol = fm.joinPath(
        fm.temporaryDirectory(),
        `tiktok_${oturum.id}${secilenler.length > 1 ? "_" + (i + 1) : ""}.mp4`
      );
      fm.write(yol, veri);
      videolar.push(yol);
    }
  }

  if (fotoSayisi)
    await bilgi("Kaydedildi ✅", `${fotoSayisi} fotoğraf Fotoğraflar'a kaydedildi.`);

  for (const yol of videolar) {
    await bilgi(
      "Video indirildi ✅",
      "Şimdi açılacak ekranda sağ alttaki Paylaş (⬆️) düğmesine bas → \"Videoyu Kaydet\"."
    );
    await QuickLook.present(yol, true);
    try { fm.remove(yol); } catch (e) {}
  }
}

// =====================================================================
// 3) KALİTE SEÇİM EKRANI
// Her medya için bir kalite seçilir (varsayılan: en yüksek).
// Seçili satıra tekrar dokunursan o medya indirilmez.
// =====================================================================
async function kaliteSec(gruplar, platformAdi) {
  const secim = gruplar.map(() => 0); // her grupta seçili satır (-1 = yok)
  let indirBasildi = false;
  const basliklar = gruplar.oturum ? gruplar.oturum.headers : { "User-Agent": IPHONE_UA };

  // Küçük resimleri (önizlemeleri) aynı anda yükle
  await Promise.all(gruplar.map(async g => {
    g._resim = g.onizleme ? await resimYukle(g.onizleme, basliklar) : null;
  }));

  const tablo = new UITable();
  tablo.showSeparators = true;

  const ciz = () => {
    tablo.removeAllRows();

    const bas = new UITableRow();
    bas.isHeader = true;
    bas.height = 70;
    const bc = bas.addText(`${platformAdi} · Kalite seç`, "Seç, sonra en alttaki İndir'e bas");
    bc.titleFont = Font.boldSystemFont(20);
    bc.subtitleColor = Color.gray();
    tablo.addRow(bas);

    gruplar.forEach((g, gi) => {
      // Önizleme satırı: küçük resim + başlık. Dokununca büyük önizleme.
      const video = g.baslik.startsWith("🎬");
      const gb = new UITableRow();
      gb.height = g._resim ? 120 : 50;
      gb.cellSpacing = 12;
      if (g._resim) {
        const ic = gb.addImage(g._resim);
        ic.widthWeight = 30;
      }
      const ipucu = video
        ? [g.sure ? `⏱ ${sureYaz(g.sure)}` : "", "▶️ İzlemek için dokun"].filter(Boolean).join("   ")
        : (g._resim ? "🔍 Büyütmek için dokun" : "");
      const tc = gb.addText(g.baslik, ipucu);
      tc.widthWeight = 70;
      tc.titleFont = Font.semiboldSystemFont(17);
      tc.subtitleFont = Font.systemFont(14);
      tc.subtitleColor = Color.gray();
      gb.dismissOnSelect = false;
      gb.onSelect = () => { onizlemeAc(g, video, basliklar); };
      tablo.addRow(gb);

      g.secenekler.forEach((s, si) => {
        const r = new UITableRow();
        r.height = 56;
        const isaret = secim[gi] === si ? "🔘" : "⚪️";
        const c = r.addText(`${isaret}  ${s.etiket}`, s.detay || " ");
        c.titleFont = Font.systemFont(17);
        c.subtitleColor = Color.gray();
        r.dismissOnSelect = false;
        r.onSelect = () => {
          secim[gi] = secim[gi] === si ? -1 : si;
          ciz();
        };
        tablo.addRow(r);
      });
    });

    const adet = secim.filter(x => x >= 0).length;
    const btn = new UITableRow();
    btn.height = 64;
    btn.backgroundColor = adet ? new Color("#0A84FF") : new Color("#3A3A3C");
    const t = btn.addText(adet ? `⬇️  İndir${adet > 1 ? ` (${adet})` : ""}` : "Bir kalite seç");
    t.centerAligned();
    t.titleColor = Color.white();
    t.titleFont = Font.boldSystemFont(19);
    btn.dismissOnSelect = adet > 0;
    btn.onSelect = () => { if (adet > 0) indirBasildi = true; };
    tablo.addRow(btn);

    tablo.reload();
  };

  ciz();
  await tablo.present(false);

  if (!indirBasildi) return null;
  return gruplar
    .map((g, gi) => (secim[gi] >= 0 ? g.secenekler[secim[gi]] : null))
    .filter(Boolean);
}

// ---------------------------------------------------------------------
// Önizleme yardımcıları
// ---------------------------------------------------------------------
async function resimYukle(url, basliklar) {
  try {
    const r = new Request(url);
    r.headers = basliklar;
    r.timeoutInterval = 15;
    return await r.loadImage();
  } catch (e) {
    return null; // önizleme yüklenemezse sadece yazı gösterilir
  }
}

// Fotoğraf: büyük hâlini gösterir.
// Video: en küçük kalitesini indirip oynatır (hızlı olsun diye).
async function onizlemeAc(g, video, basliklar) {
  try {
    if (!video) {
      if (g._resim) await QuickLook.present(g._resim, true);
      return;
    }
    if (!g._videoYol) {
      const enKucuk = g.secenekler[g.secenekler.length - 1];
      const r = new Request(enKucuk.url);
      r.headers = basliklar;
      r.timeoutInterval = 60;
      const veri = await r.load();
      const kod = r.response.statusCode;
      if (kod < 200 || kod >= 300) throw new Error(`kod ${kod}`);
      const fm = FileManager.local();
      g._videoYol = fm.joinPath(fm.temporaryDirectory(), `onizleme_${Date.now()}.mp4`);
      fm.write(g._videoYol, veri);
    }
    await QuickLook.present(g._videoYol, true);
  } catch (e) {
    await bilgi("Önizleme açılamadı", "Yine de indirebilirsin. (" + e.message + ")");
  }
}

function sureYaz(sn) {
  sn = Math.round(sn);
  return `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`;
}

// =====================================================================
// 4) KAYDET → "IndiriciKaydet" kestirmesi
// (Scriptable videoyu Fotoğraflar'a kendisi kaydedemediği için)
// =====================================================================
function kaydet(urller) {
  const adres =
    "shortcuts://run-shortcut" +
    `?name=${encodeURIComponent(KAYDET_KESTIRMESI)}` +
    "&input=text" +
    `&text=${encodeURIComponent(urller.join("\n"))}`;
  Safari.open(adres);
}

// =====================================================================
// Yardımcı
// =====================================================================
async function bilgi(baslik, mesaj) {
  const a = new Alert();
  a.title = baslik;
  a.message = mesaj;
  a.addAction("Tamam");
  await a.presentAlert();
}

// =====================================================================
// ARKA PLAN MODU (yeni "Hızlı İndirici" kestirmesi için)
//
// Kestirme script'i 3 şekilde çağırır:
//   1) Link ile      → kaliteleri bulur, liste yazısı döndürür
//                      (her satır bir seçenek).
//   2) "ÖNİZLE" ile  → tüm medyaların küçük resimlerinden tek bir
//                      önizleme panosu resmi yapıp dosya olarak döndürür.
//   3) Bir seçenek   → o dosyayı indirir, dosya olarak döndürür;
//      yazısıyla       kestirme Fotoğraflar'a kaydeder.
// Adımlar arası bilgi iCloud'daki "Indirici-gecici" klasöründe tutulur.
// Hata olursa kestirme hata mesajını pop-up olarak gösterir.
// =====================================================================
async function arkaPlan(girdi) {
  if (girdi === ONIZLE_KOMUTU) return await arkaOnizleme();

  const link = (girdi.match(/https?:\/\/\S+/i) || [])[0];
  if (link) return await arkaListele(link);

  const durum = await durumOku(false);
  if (durum && durum.ogeler && durum.ogeler[girdi]) return await arkaIndir(durum, girdi);

  throw new Error(GECERSIZ_LINK);
}

async function arkaListele(link) {
  const platform = platformBul(link);
  if (!platform) throw new Error(GECERSIZ_LINK);

  const gruplar = await kaliteleriGetir(platform);
  const basliklar = gruplar.oturum ? gruplar.oturum.headers : { "User-Agent": IPHONE_UA };

  const ogeler = {};
  const etiketler = [];
  for (const g of gruplar) {
    const foto = g.baslik.startsWith("🖼️");
    for (const s of g.secenekler) {
      const temel = `${g.baslik} · ${s.etiket}${s.detay ? ` (${s.detay})` : ""}`;
      let e = temel, k = 2;
      while (ogeler[e]) e = `${temel} #${k++}`;
      ogeler[e] = { url: s.url, tur: foto || s.tur === "foto" ? "foto" : "video" };
      etiketler.push(e);
    }
  }

  const fm = bulut();
  geciciTemizle(fm, true);
  await durumYaz({
    platform: platform.ad,
    basliklar,
    ogeler,
    onizlemeler: gruplar.map(g => ({
      baslik: g.baslik, url: g.onizleme || "", sure: g.sure || 0, video: g.baslik.startsWith("🎬"),
    })),
  });
  return etiketler.join("\n");
}

async function arkaIndir(durum, etiket) {
  const oge = durum.ogeler[etiket];
  const fm = bulut();
  geciciTemizle(fm, false); // bir önceki (zaten kaydedilmiş) dosyayı sil

  const req = new Request(oge.url);
  req.headers = durum.basliklar;
  req.timeoutInterval = 180;
  let veri;
  try {
    veri = await req.load();
  } catch (e) {
    throw new Error("Dosya indirilemedi. İnternet bağlantını kontrol edip tekrar dene.");
  }
  const kod = req.response.statusCode;
  if (kod < 200 || kod >= 300)
    throw new Error(`${durum.platform} dosyayı vermedi (kod ${kod}). Biraz sonra tekrar dene.`);

  let yol;
  if (oge.tur === "foto") {
    const resim = Image.fromData(veri);
    if (!resim) throw new Error("İnen dosya bir fotoğraf değil. Biraz sonra tekrar dene.");
    yol = fm.joinPath(geciciKlasor(fm), `${durum.platform}_${Date.now()}.jpg`);
    fm.write(yol, Data.fromJPEG(resim));
  } else {
    // Video yerine hata sayfası geldiyse (html/json) kaydetme
    const tip = String(req.response.mimeType || "");
    if (!veri || /text\/|json/i.test(tip))
      throw new Error("İnen dosya bir video değil. Biraz sonra tekrar dene.");
    yol = fm.joinPath(geciciKlasor(fm), `${durum.platform}_${Date.now()}.mp4`);
    fm.write(yol, veri);
  }
  return yol;
}

async function arkaOnizleme() {
  const durum = await durumOku(true);
  const kartlar = await Promise.all(durum.onizlemeler.map(async o => ({
    ...o,
    resim: o.url ? await resimYukle(o.url, durum.basliklar) : null,
  })));
  const pano = onizlemePanosu(kartlar);
  const fm = bulut();
  const yol = fm.joinPath(geciciKlasor(fm), `onizleme_${Date.now()}.jpg`);
  fm.write(yol, Data.fromJPEG(pano));
  return yol;
}

// Tüm medyaları numaralarıyla tek bir resimde gösterir
function onizlemePanosu(kartlar) {
  const sutun = kartlar.length === 1 ? 1 : 2;
  const W = 1080, bosluk = 24, yaziH = 96;
  const hucreW = (W - bosluk * (sutun + 1)) / sutun;
  const resimH = sutun === 1 ? 1300 : 640;
  const satir = Math.ceil(kartlar.length / sutun);
  const H = bosluk + satir * (resimH + yaziH + bosluk);

  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = true;
  ctx.respectScreenScale = false;
  ctx.setFillColor(new Color("#000000"));
  ctx.fillRect(new Rect(0, 0, W, H));

  kartlar.forEach((k, i) => {
    const x = bosluk + (i % sutun) * (hucreW + bosluk);
    const y = bosluk + Math.floor(i / sutun) * (resimH + yaziH + bosluk);
    ctx.setFillColor(new Color("#1C1C1E"));
    ctx.fillRect(new Rect(x, y, hucreW, resimH));

    if (k.resim) {
      const s = k.resim.size;
      const o = Math.min(hucreW / s.width, resimH / s.height);
      const w = s.width * o, h = s.height * o;
      ctx.drawImageInRect(k.resim, new Rect(x + (hucreW - w) / 2, y + (resimH - h) / 2, w, h));
    }
    if (k.video) {
      ctx.setTextAlignedCenter();
      ctx.setFont(Font.boldSystemFont(110));
      ctx.setTextColor(new Color("#FFFFFF", 0.85));
      ctx.drawTextInRect("▶︎", new Rect(x, y + resimH / 2 - 70, hucreW, 140));
    }
    ctx.setTextAlignedLeft();
    ctx.setFont(Font.semiboldSystemFont(36));
    ctx.setTextColor(Color.white());
    const yazi = k.baslik + (k.sure ? `   ⏱ ${sureYaz(k.sure)}` : "");
    ctx.drawTextInRect(yazi, new Rect(x + 8, y + resimH + 20, hucreW - 16, yaziH - 20));
  });
  return ctx.getImage();
}

// ---- iCloud geçici klasör ve durum dosyası ----
function bulut() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    throw new Error("Scriptable için iCloud Drive açık olmalı (Ayarlar → adın → iCloud → iCloud Drive).");
  }
}

function geciciKlasor(fm) {
  const d = fm.joinPath(fm.documentsDirectory(), "Indirici-gecici");
  if (!fm.fileExists(d)) fm.createDirectory(d, true);
  return d;
}

// hepsi=true: durum dosyası dahil her şeyi sil; false: sadece indirilenleri
function geciciTemizle(fm, hepsi) {
  const d = geciciKlasor(fm);
  for (const ad of fm.listContents(d)) {
    if (!hepsi && (ad === "durum.json" || ad.startsWith("onizleme_"))) continue;
    try { fm.remove(fm.joinPath(d, ad)); } catch (e) {}
  }
}

async function durumYaz(durum) {
  const fm = bulut();
  fm.writeString(fm.joinPath(geciciKlasor(fm), "durum.json"), JSON.stringify(durum));
}

async function durumOku(zorunlu) {
  const fm = bulut();
  const yol = fm.joinPath(geciciKlasor(fm), "durum.json");
  if (!fm.fileExists(yol)) {
    if (zorunlu) throw new Error("Önce bir link gir.");
    return null;
  }
  try { await fm.downloadFileFromiCloud(yol); } catch (e) {}
  try {
    return JSON.parse(fm.readString(yol));
  } catch (e) {
    if (zorunlu) throw new Error("Önce bir link gir.");
    return null;
  }
}

// =====================================================================
// BAŞLAT
// =====================================================================
if (ARKA_PLAN) {
  const sonuc = await arkaPlan(String(args.shortcutParameter).trim());
  Script.setShortcutOutput(sonuc);
} else {
  await anaAkis();
}
Script.complete();
