# MODASKOP — DİNAMİK KAMPANYA KURALLARI (CAMPAIGN_RULES)

1. **Minimum Kampanya Başlatma Birim Fiyatı:** `1.000 TL` (`100.000` kuruş). Sepet toplamı değil tekil ürün normal birim fiyatı baz alınır (`999,99 TL` kampanyayı açmaz).
2. **Kampanya Açıcı Ürün:** Sepette kampanyayı açmaya uygun ürünlerden en yüksek normal birim fiyatlı ürünün **yalnızca 1 adedi** normal fiyatıyla hesaplanır.
3. **Eşit Fiyat Kuralı:** Eşit en yüksek fiyata sahip uygun ürünler arasında müşteriye en yüksek toplam kazancı sağlayan ürün (tam fiyatta kaldığında en düşük indirim kaybı olan), eşitlik sürerse sabit `variantId` alfabetik sırası ile deterministik seçilir.
4. **Sınırsız Adet:** Geri kalan tüm kampanyaya dahil ve indirim alabilen ürünler (aynı ürünün 2., 3., 5., 20. adedi dahil) kendi tanımlanan indirim oranlarıyla fiyatlanır.
5. **Minimum Satış Fiyatı Koruması:** `final_price = MAX(regular_price * (1 - discount/100), minimum_selling_price)`. Minimum satış fiyatı eksik veya normal fiyattan yüksekse indirim uygulanmaz.
6. **Sıradan Bağımsızlık:** Ürün ekleme veya çıkarma sırası sonucu değiştirmez; her sepet değişikliğinde tüm satırlar deterministik olarak yeniden hesaplanır.
