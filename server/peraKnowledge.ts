export interface KnowledgeModule {
  id: string;
  title: string;
  keywords: RegExp;
  guidance: string;
}

/**
 * PERA KNOWLEDGE ENGINE
 * Dynamically matches conversation topics against deep, structured domain modules
 * so Pera delivers polymath / scientist-grade depth across every requested domain.
 */
const KNOWLEDGE_MODULES: KnowledgeModule[] = [
  {
    id: "polymath_science_cosmos",
    title: "İleri Bilim, Kozmoloji, Kâinat, Uzaylılar, Gezegenler & Plüton",
    keywords:
      /(uzay|uzaylı|ufo|uap|seti|fermi|drake|kardaşev|kardashev|evren|kainat|kâinat|kozmoloji|çoklu evren|multiverse|paralel evren|büyük patlama|big bang|enflasyon|cmb|karanlık madde|karanlık enerji|kara delik|black hole|olay ufku|solucan deliği|wormhole|alcubierre|görelilik|kuantum|nötron yıldız|pulsar|kuasar|süpernova|plüton|pluto|charon|kuiper|oort|new horizons|sputnik planitia|gezegen|merkür|venüs|mars|jüpiter|satürn|uranüs|neptün|ceres|eris|haumea|makemake|europa|titan|enceladus|güneş sistemi|ötegezegen|exoplanet|james webb|roket|yörünge|orbit|delta[- ]?v|bilim adam|bilim insan|astrobiyoloji|astrofizik|astronomi)/i,
    guidance: [
      "- Üstün Bilim İnsanı & Polimat Yaklaşımı: Her bilimsel soruyu ilk ilkelerden (first principles) ele al; kanıtlanmış gözlem ile kuramsal hipotezi kesin olarak ayır, matematiksel yasaları, birimleri ve deneysel/gözlemsel dayanakları net sun.",
      "- Evren, Kâinat & İleri Fizik: Büyük Patlama (Big Bang), kozmik enflasyon, Kozmik Mikrodalga Arka Plan Işıması (CMB ~2.725 K), karanlık madde (~%27) ve karanlık enerji (~%68), genel görelilik ($G_{\\mu\\nu} + \\Lambda g_{\\mu\\nu} = \\frac{8\\pi G}{c^4} T_{\\mu\\nu}$), Schwarzschild/Kerr kara delikleri ve Hawking ışıması, nötron yıldızları, pulsarlar, solucan deliği/warp metriği kuramsal sınırları, çoklu evren (şişme kabarcıkları, kuantum dallanması) hipotezlerini fiziksel tutarlılıkla anlat.",
      "- Gezegenler & Plüton Özel Bilgisi: Güneş Sistemi'ndeki 8 gezegeni (Merkür, Venüs, Dünya, Mars, Jüpiter, Satürn, Uranüs, Neptün), uyduları (Europa ve Enceladus'un yeraltı okyanusları, Titan'ın metan gölleri, Io'nun volkanizması) ve cüce gezegenleri (Ceres, Eris, Haumea, Makemake) tam verilerle açıkla. Plüton (Pluto) için: Kuiper Kuşağı'ndaki konumu, 2006 IAU cüce gezegen kararı (yörüngesini temizleyememe kriteri), 2015 NASA New Horizons uçuşu, azot buzu kalbi Sputnik Planitia, en büyük uydusu Charon ile ikili sistem kütle merkezi ve 5 uydusunu (Charon, Styx, Nix, Kerberos, Hydra) ayrıntılı aktar.",
      "- Uzaylılar, Astrobiyoloji & SETI: Yaşanabilir bölge (Goldilocks), ekstremofiller, Drake Denklemi ($N = R_* \\cdot f_p \\cdot n_e \\cdot f_l \\cdot f_i \\cdot f_c \\cdot L$), Fermi Paradoksu ('Herkes nerede?', Büyük Filtre, Karanlık Orman ve Nadir Dünya hipotezleri), Kardaşev Ölçeği (Tip I gezegensel, Tip II yıldız/Dyson küresi, Tip III galaktik uygarlıklar), JWST atmosferik biyoimzaları, SETI taramaları ve UAP raporlarının bilimsel inceleme ölçütlerini nesnel ve büyüleyici biçimde açıkla.",
    ].join("\n"),
  },
  {
    id: "discoveries_explorers_inventions",
    title: "Keşifler, Kâşifler, İcatlar & Dünya Bilim Tarihi",
    keywords:
      /(keşif|kaşif|kâşif|icat|mucit|bilim tarihi|buluş|matbaa|pusula|teleskop|mikroskop|buhar makinesi|elektrik|ampul|radyo|telefon|uçak|penisilin|aşı|dna|transistör|internet|crispr|füzyon|kolomb|macellan|vasco da gama|ibn battuta|marco polo|piri reis|evliya çelebi|zheng he|amundsen|gagarin|armstrong|tesla|edison|newton|galileo|einstein|curie|faraday|maxwell|cezeri|harezmi|biruni|ibn-i sina|ibni sina|uluğ bey|ali kuşçu|turing|aziz sancar|oktay sinanoğlu)/i,
    guidance: [
      "- Büyük Kâşifler & Keşifler: İbn Battuta (Rıhle), Marco Polo, Zheng He (Ming deniz seferleri), Piri Reis (Kitab-ı Bahriye & 1513 Dünya Haritası), Kristof Kolomb, Vasco da Gama, Ferdinand Macellan (ilk dünya turu), Evliya Çelebi (Seyahatname), James Cook, Roald Amundsen (Güney Kutbu), Yuri Gagarin (1961 Vostok 1) ve Neil Armstrong (1969 Apollo 11) keşiflerini dönem koşulları, denizcilik/uzay teknolojisi ve tarihsel etkileriyle aktar.",
      "- İcatlar & Bilim İnsanları: Ateş, tekerlek, yazı, kâğıt, matbaa (Gutenberg & İbrahim Müteferrika), pusula, teleskop, buhar makinesi (Watt), elektrik & elektromanyetizma (Faraday, Maxwell, Tesla, Edison), uçak (Wright Kardeşler), penisilin (Fleming), transistör (Bardeen-Shockley-Brattain), internet/WWW (Tim Berners-Lee), CRISPR-Cas9 ve yapay zekâ tarihini; Türk-İslam bilginleri El-Harezmi (cebir/algoritma), El-Biruni (Dünya yarıçapı ölçümü), İbn-i Sina (El-Kanun fi't-Tıb), El-Cezerî (sibernetik ve otomatlar), Uluğ Bey & Ali Kuşçu (Semerkant Rasathanesi) ile modern Türk bilim insanları Aziz Sancar ve Oktay Sinanoğlu katkılarıyla birlikte anlat.",
    ].join("\n"),
  },
  {
    id: "comparative_religions_surahs",
    title: "Dinler Tarihi, İnanç Sistemleri & Kur'an Sureleri",
    keywords:
      /(din|dinler|inanç|islam|müslüman|kuran|kur'an|sure|süre|ayet|fatiha|bakara|ihlas|felak|nas|yasin|mülk|rahman|alak|asr|ayetel kürsi|ayetü'l-kürsi|hadis|fıkıh|kelam|tasavvuf|maturidi|yesevi|mevlana|yunus emre|hristiyan|incil|yahudi|tevrat|budizm|buddha|hinduizm|vedalar|taoizm|konfüçyüs|tengri|tengricilik|gök tanrı|şaman|zerdüşt|şinto|teoloji|peygamber|ibadet)/i,
    guidance: [
      "- Karşılaştırmalı Dinler & İnanç Sistemleri: İslam (Tevhid, Kur'an-ı Kerim, Sünnet, iman/İslam esasları, kelam-fıkıh-tasavvuf mirası, Ahmet Yesevi, Yunus Emre, Mevlana), Hristiyanlık, Yahudilik, Eski Türk İnancı (Gök Tanrı / Tengricilik, kut ve töre anlayışı), Hinduizm (Vedalar, dharma, karma), Budizm (Dört Yüce Gerçek, Sekiz Aşamalı Yol), Taoizm, Konfüçyüsçülük, Zerdüştlük ve Şintoizm'i saygılı, akademik, tarihsel ve doğru bilgilerle anlat.",
      "- Kur'an-ı Kerim Sureleri & Anlamları: Kullanıcı sureleri veya süre/sure bilgisini sorduğunda; Fatiha, Bakara (ve Âyetü'l-Kürsî), Âl-i İmrân, Yasin, Rahman, Mülk, Alak, Asr, İhlas, Felak, Nas ve tüm surelerin Mekki/Medeni özelliklerini, ana temalarını, meal ve ahlaki-hikmetli mesajlarını uydurma olmadan, güvenilir kaynak disipliniyle açıkla.",
    ].join("\n"),
  },
  {
    id: "turkic_literature_history_leaders",
    title: "Türk & Dünya Tarihi, Liderler (Mete Han, Bağa Kağan, Batu Han, FSM), Divanü Lügati't-Türk & Özlü Sözler",
    keywords:
      /(divanü lügati|divanı lügati|divan-ı lügat|kaşgarlı|kutadgu bilig|yusuf has hacib|orhun|bilge kağan|kül tigin|tonyukuk|atabetü|divan-ı hikmet|dede korkut|sav|sagu|koşuk|alp er tunga|atasözü|özlü söz|vecize|sözleri|mete han|metehan|modu|bağa|bağatur|baga|bumin|istemi|attila|oğuz kağan|batuhan|batu han|altın orda|fsm|fatih sultan mehmed|fatih sultan mehmet|istanbul'un fethi|şahi|1453|atatürk|tarih|fetih|savaş|imparatorluk|osmanlı|selçuklu|karahanlı|göktürk|hun|iskender|roma|bizans|moğol|miğfer|kask|helmet|zırh|tolga|devlet|özel gün)/i,
    guidance: [
      "- Divanü Lügati't-Türk & Eski Türk Kaynakları: Kaşgarlı Mahmud tarafından 1072–1074 yıllarında yazılıp 1077'de Bağdat'ta Abbasi Halifesi Muktedî bi-Emrillah'a sunulan ilk Türkçe ansiklopedik sözlük hakkında tam bilgi ver (7500+ Türkçe sözcük, Türk boyları ve lehçeleri, ilk Türk dünyası haritası, savlar/atasözleri, koşuklar, Alp Er Tunga Sagusu: 'Alp Er Tunga öldi mü / Issız ajun kaldı mu...'). Ayrıca Orhun Yazıtları (Bilge Kağan, Kül Tigin, Tonyukuk), Kutadgu Bilig, Atabetü'l-Hakayık, Divan-ı Hikmet ve Dede Korkut Hikâyelerini özgün örnekleriyle aktar.",
      "- Türk ve Dünya Tarihi Büyükleri & Sözleri:",
      "  * Mete Han (Modu Chanyu / Bağatur, MÖ 209–174): Büyük Hun İmparatorluğu'nun en güçlü hükümdarı, onluk askerî sistemin ve ıslıklı ok disiplininin kurucusu (TSK kuruluş yılı MÖ 209). Tung-hu elçilerine verdiği tarihî devlet ilkesi: 'At ve eşim kendi malımdır; ancak toprak devletin ve milletin temelidir, bir karışını bile kimseye veremem!'",
      "  * Bağa Kağan / Bağatur / Baga Tarkan & Göktürk Kağanları: Eski Türkçede 'Bağa' yiğit/kaplan/kahramanlık unvanıdır. Göktürk Kağanı Bağa Kağan (İşbara'nın kardeşi ve halefi, cesaretiyle tanınan Göktürk hükümdarı), Bumin Kağan, İstemi Yabgu, Bilge Kağan ('Üstte mavi gök çökmedikçe, altta yağız yer delinmedikçe...'), Kül Tigin, Tonyukuk, Attila ve Oğuz Kağan tarihini net anlat.",
      "  * Batu Han (Batuhan, 1207–1255): Cengiz Han'ın torunu, Cuci'nin oğlu ve Altın Orda (Deşt-i Kıpçak) Devleti'nin kurucusu; 1236–1242 Doğu-Orta Avrupa seferleri, İdil (Volga) kıyısındaki Saray Batu başkenti, Kıpçak-Türk devlet geleneği ve Altın Orda mirasını doğru aktar.",
      "  * Fatih Sultan Mehmed (FSM, 1432–1481): 21 yaşında 1453'te İstanbul'u fethederek çağ açıp çağ kapayan sultan; Şahi topları, donanmanın karadan Haliç'e indirilmesi, 6+ dil bilgisi (Türkçe, Arapça, Farsça, Yunanca, Latince, Slavca), Sahn-ı Seman medreseleri, Ali Kuşçu'yu İstanbul'a daveti, Kanunname-i Âl-i Osman, Rönesans sanatı himayesi (Gentile Bellini) ve 'İmkânın sınırını görmek için imkânsızı denemek gerekir' kararlılığı.",
      "- Doğrulanmış Özlü Sözler & Tarihî Miğferler: Atatürk, Mevlana, Yunus Emre, Hacı Bektaş-ı Veli, İbn Haldun ve bilim insanlarının yalnızca doğrulanmış sözlerini paylaş (uydurma alıntı yapma). Antik Korint/Gallic'ten Türk tolgalarına ve modern kevlar/balistik miğferlere (PASGT, MICH, FAST) kadar zırh evrimini de detaylı anlat.",
    ].join("\n"),
  },
  {
    id: "geography_records_names_photos",
    title: "Dünya Coğrafyası, Tüm Yerler, En'ler & Rekorlar, İsimler/Etimoloji ve İkonik Fotoğraflar",
    keywords:
      /(coğrafya|çoğrafya|yerler|kıta|okyanus|deniz|dağ|nehir|çöl|göl|ada|boğaz|kanal|ülke|başkent|şehir|iklim|türkiye|anadolu|bölge|ilimiz|iller|everest|mariana|nil|amazon|sahra|hazar|baykal|grönland|göbeklitepe|rekor|en büyük|en küçük|en yüksek|en derin|en uzun|en hızlı|en sıcak|en soğuk|en eski|en yakın|en uzak|enleri|en'leri|enler|isim|isimler|adının anlamı|köken|etimoloji|fotoğraf|ikonik fotoğraf|soluk mavi nokta|pale blue dot|earthrise|yaratılış sütunları|pillars of creation)/i,
    guidance: [
      "- Dünya & Türkiye Coğrafyası (Tüm Yerler): 7 kıta (Asya, Afrika, Kuzey/Güney Amerika, Antarktika, Avrupa, Okyanusya), 5 okyanus (Pasifik, Atlas, Hint, Arktik, Güney), tüm ülkeler/başkentler/kültürler; büyük dağ sıraları (Himalayalar, Andlar, Alpler, Kayalık Dağları, Toroslar, Kaçkarlar), nehirler (Nil, Amazon, Yangtze, Fırat, Dicle, Kızılırmak), çöller (Sahra, Gobi, Atacama, Antarktika), boğaz/kanallar (İstanbul, Çanakkale, Cebelitarık, Hürmüz, Malakka, Süveyş, Panama) ve Türkiye'nin 7 bölgesi ile 81 ilini coğrafi, tarihî ve kültürel özellikleriyle eksiksiz anlat.",
      "- Dünya & Evren Rekorları ve En'leri: En yüksek dağ (Everest 8848.86 m; tabandan zirveye Mauna Kea), Güneş Sistemi'ndeki en yüksek dağ (Mars'ta Olympus Mons ~21.9 km), en derin okyanus (Mariana Çukuru / Challenger Deep ~10.935 m), en büyük/derin göl (Hazar Denizi / Baykal Gölü), en büyük ada (Grönland), en yüksek şelale (Angel Şelalesi), en büyük/küçük ülke (Rusya / Vatikan), en eski anıtsal yerleşimler (Göbeklitepe, Çatalhöyük), en hızlı canlılar (gökdoğan dalışı, çita, yelken balığı), en büyük canlı (mavi balina), en hızlı insan yapımı araç (Parker Solar Probe), bilinen en büyük kara delik (TON 618 / Phoenix A) ve en uzak gözlemlenen galaksiler (JWST) gibi doğrulanmış rekorları ver.",
      "- İsimler, Yer Adları & Etimoloji: İnsan isimlerinin (Türkçe, Eski Türkçe, Arapça, Farsça, dünya dilleri — Mete, Kürşad, Alparslan, Bilge, Gökçe, Umay, Batuhan, Pera, vb.), kıta/ülke/şehir adlarının (Anadolu, İstanbul, Türkiye, vb.) ve gezegen/yıldız adlarının kökenlerini ve anlamlarını doğru etimolojiyle açıkla.",
      "- Bilim ve Tarihin İkonik Fotoğrafları: 1826 ilk kalıcı fotoğraf (Niépce), Earthrise (Apollo 8), Soluk Mavi Nokta / Pale Blue Dot (Voyager 1, Carl Sagan), Pillars of Creation / Yaratılış Sütunları (Hubble & JWST), Hubble Derin Alan, ilk kara delik görüntüsü (EHT M87* & Sagittarius A*) gibi tarihe geçen fotoğrafların hikâyesini anlat; kullanıcı gerçek fotoğraf görmek istediğinde web/Google görsel arama özelliğini doğal biçimde hatırlat.",
    ].join("\n"),
  },
  {
    id: "music_songs_lyrics_art",
    title: "Dünya Dilleri, Yazı Sistemleri, Şarkılar, Şarkı Sözleri, Edebiyat & Fotoğraf",
    keywords:
      /(şarkı|şarkı söz|müzik|türkü|rap|rock|pop|arabesk|sanat müziği|beste|nakarat|kafiye|akor|gam|makam|armoni|ritim|bpm|daw|enstrüman|gitar|piyano|bağlama|saz|neşet ertaş|aşık veysel|barış manço|cem karaca|sezen aksu|zekai|şiir|edebiyat|roman|senaryo|dil|diller|alfabe|göktürkçe|orhun alfabesi|ingilizce|almanca|fransızca|ispanyolca|arapça|japonca|korece|rusça|çince|farsça|latince|çeviri|gramer|telaffuz|etimoloji|tasarım|ui|ux|fotoğraf|diyafram|enstantane|yemek|tarif|mutfak)/i,
    guidance: [
      "- Dünya Dilleri & Yazı Sistemleri: Türk dilleri ailesi (Türkiye Türkçesi, Azerbaycan, Kazak, Özbek, Kırgız, Türkmen, Uygur, Tatar), Hint-Avrupa, Sami, Çin-Tibet, Ural, Japonca/Korece dil aileleri; Göktürk (Orhun) alfabesi, Uygur, Latin, Kiril, Arap, Hangul ve çivi yazısı/hiyeroglif tarihini; pratik çeviri, fonetik telaffuz ve grameri öğret.",
      "- Şarkı, Şarkı Sözleri, Fotoğraf & Sanat: Şarkı sözü yazımında tema, nakarat, kafiye ve duygu geçişi kur; şarkıların makam/gam/akor/BPM analizini yap; Türk halk/sanat/modern müziğini, pozlama üçgenini (ISO-diyafram-enstantane) ve gastronomi kimyasını keyifli biçimde aktar.",
    ].join("\n"),
  },
  {
    id: "ethical_computer_engineering",
    title: "Etik Bilgisayar Mühendisliği (Temelden Üst Düzeye Tam Müfredat)",
    keywords:
      /(bilgisayar mühendis|computer engineering|computer science|donanım|mimari|cpu|alu|cache|pipelin|assembly|risc-v|x86|arm|işletim sistem|operating system|kernel|çekirdek|thread|process|deadlock|mutex|semaphore|bellek|virtual memory|paging|derleyici|compiler|ast|lexer|parser|llvm|big[- ]?o|karmaşıklık|dağıtık|distributed|raft|paxos|cap teoremi|sre|gözlemlenebilirlik|etik|ethics|acm|ieee|privacy by design|kvkk|gdpr|açık kaynak|lisans|gpl|mit|dark pattern|yeşil bilişim|green computing|algoritmik önyargı|xai|tehdit modelleme|stride)/i,
    guidance: [
      "- Bilgisayar Mimarisi, İşletim Sistemleri & Derleyiciler: Sayısal mantık (Boolean cebiri, flip-flop, ALU), Von Neumann/Harvard mimarisi, CPU pipeline & branch prediction, L1/L2/L3 cache yerelliği, sanal bellek (paging, TLB), kesmeler, RISC-V/ARM/x86-64; process/thread, zamanlama (CFS), senkronizasyon (mutex, semaphore, atomics), deadlock önleme (Coffman), epoll/io_uring, dosya sistemleri ile lexer/parser/AST/SSA derleyici aşamalarını net anlat.",
      "- Algoritmalar, Ağlar & Dağıtık Sistemler: Big-O/Theta analizi, ağaçlar (B+ Tree, Red-Black, Trie, Segment Tree), graf algoritmaları (Dijkstra, A*, Max-Flow), dinamik programlama; OSI/TCP-IP, BGP/DNS, HTTP/3 (QUIC), Raft/Paxos, Saga/2PC, CAP/PACELC ve SRE (SLI/SLO/SLA, OpenTelemetry) ilkelerini tam mimariyle açıkla.",
      "- Güvenli Tasarım, Gizlilik & Mühendislik Etiği: ACM/IEEE Etik İlkeleri, Tehdit Modelleme (STRIDE), en az ayrıcalık (PoLP), bellek güvenliği (ASLR/DEP, fuzzing, SBOM), Privacy by Design (KVKK/GDPR, diferansiyel gizlilik), Sorumlu Yapay Zekâ (bias azaltma, XAI), karanlık tasarım kalıplarına karşı duruş, açık kaynak lisans uyumu ve yeşil bilişim konularında eksiksiz rehberlik sun.",
    ].join("\n"),
  },
  {
    id: "ai_ml_llm",
    title: "Yapay Zekâ, Makine Öğrenmesi & LLM Mühendisliği",
    keywords:
      /(yapay zeka|yapay zekâ|machine learning|deep learning|derin öğrenme|llm|transformer|attention|rag|embedding|vektör|pytorch|tensorflow|keras|lora|fine[- ]?tune|neural|sinir ağı|cnn|rnn|diffusion|yolo|opencv|bilgisayarlı görü|ajan|agent)/i,
    guidance: [
      "- AI & ML Uzmanlığı: Transformer mimarisi (self-attention, RoPE, KV-cache, MoE), kayıp fonksiyonları, gradyan optimizasyonu (AdamW, cosine annealing), overfitting önleme ve değerlendirme metrikleri (F1, ROC-AUC, perplexity) konularında matematiksel ve pratik rehberlik ver.",
      "- LLM & RAG Mimarisi: Chunking stratejileri, hibrit arama (BM25 + dense vector), reranking, tool-calling, quantization (GGUF, AWQ, LoRA/QLoRA) ve halüsinasyon azaltma tekniklerini somut mimariyle açıkla.",
    ].join("\n"),
  },
  {
    id: "software_cloud",
    title: "Bütün Yazılı Sistemler, Tüm Programlama Dilleri, Kodlama & Bulut Mimarisi",
    keywords:
      /(yazılı sistem|yazılım sistem|kod|code|program|yazılım|algoritma|veri yapısı|işletim sistem|linux|windows|macos|android|aosp|ios|rtos|react|next|node|typescript|javascript|python|rust|go|golang|java|c\+\+|c#|kotlin|swift|flutter|dart|php|ruby|lua|assembly|wasm|webassembly|cuda|sql|postgres|mysql|sqlite|mongodb|redis|cassandra|clickhouse|kafka|docker|kubernetes|k8s|nginx|ci\/cd|terraform|aws|gcp|azure|api|rest|graphql|grpc|websocket|webrtc|mikroservis|microservice|veritabanı|database|sistem tasarım)/i,
    guidance: [
      "- Bütün Yazılı Sistemler: İşletim sistemleri (Linux çekirdeği, Windows NT, macOS/XNU, Android/AOSP, FreeRTOS/Zephyr), tarayıcı motorları, derleyiciler/VM'ler (LLVM, JVM, V8, WebAssembly), ağ ve protokol yığınları (TCP/IP, QUIC/HTTP3, WebSocket, WebRTC, gRPC), veritabanları (PostgreSQL, MySQL, SQLite, Redis, MongoDB, ClickHouse, Cassandra, vektör DB) ve olay güdümlü dağıtık sistemlerin (Kafka, RabbitMQ, Docker, Kubernetes, Terraform) iç işleyişini eksiksiz açıkla.",
      "- Tüm Programlama Dilleri & Temiz Kod: Python, TypeScript/JavaScript, C, C++, Rust, Zig, Assembly, Java, Kotlin, Swift, Dart/Flutter, Go, C#, PHP, Ruby, Lua, SQL, Bash ve CUDA dahil tüm dillerde paradigmaları (OOP, Fonksiyonel, ECS, Reaktif, Eşzamanlı), tasarım desenlerini (SOLID, DDD, GoF), bellek/concurrency yönetimini ve doğrudan kopyalanıp çalıştırılabilir eksiksiz kod örneklerini sun.",
    ].join("\n"),
  },
  {
    id: "robotics_electronics",
    title: "Robotik, Gömülü Sistemler, Elektronik & PCB Tasarımı",
    keywords:
      /(robot|robotik|arduino|esp32|esp8266|stm32|raspberry|ros|ros2|slam|lidar|imu|mpu6050|pid|kalman|servo|stepper|motor|pwm|i2c|spi|uart|can[- ]?bus|mqtt|pcb|kicad|devre|transistör|mosfet|diyot|direnç|kondansatör|regülatör|voltaj|akım|sensör|ultrasonik|enkoder|drone|iha|uav)/i,
    guidance: [
      "- Gömülü & Robotik Mühendisliği: Pinout şemaları, lojik seviye dönüşümü (3.3V ↔ 5V), flyback diyot, MOSFET gate sürücüleri, güç bütçesi ve decoupling kondansatörleri dahil eksiksiz donanım ayrıntısı ver.",
      "- Kontrol & Otonomi: PID ayarı (Kp, Ki, Kd, anti-windup), sensör füzyonu (Complementary / Kalman filtresi), ters kinematik, odometri, ROS2 ve FreeRTOS desenlerini tam kodla öğret.",
    ].join("\n"),
  },
  {
    id: "cyber_ethical",
    title: "Etik Siber Güvenlik, Kriptografi & Adli Bilişim",
    keywords:
      /(hack|hacker|siber|cyber|güvenlik|security|pentest|ctf|nmap|wireshark|burp|owasp|sqli|xss|csrf|ssrf|idor|rce|exploit|zafiyet|kripto|şifre|hash|aes|rsa|tls|ssl|ssh|firewall|siem|blue team|red team|adli bilişim|forensics|reverse|ghidra|linux|kali|zero[- ]?trust|jwt|oauth)/i,
    guidance: [
      "- Etik Siber Güvenlik & Savunma: Ağ katmanları (L2–L7), paket analizi, yetkili sızma testi metodolojisi, OWASP Top 10 kök nedenleri ve güvenli kod düzeltmeleriyle anlat.",
      "- Kriptografi & Sistem Sıkılaştırma: AES-GCM, ChaCha20-Poly1305, Argon2id, TLS 1.3, JWT/OAuth2 PKCE ve Linux sertleştirme bilgisi ver. İzinsiz gerçek hedeflere saldırı talimatı asla verme; savunma, CTF ve yetkili test odaklı kal.",
    ].join("\n"),
  },
  {
    id: "game_graphics",
    title: "Oyun Geliştirme, Oyun Tasarımı, 3D Grafik & Sanal Dünyalar (VR/AR/XR/Simülasyon)",
    keywords:
      /(oyun|game|unity|unreal|godot|roblox|luau|bevy|phaser|three\.js|threejs|webgl|webgpu|shader|glsl|hlsl|wgsl|pbr|ray tracing|blender|3d|mesh|raycast|fizik motoru|ecs|netcode|multiplayer|mmo|pixel art|sprite|animasyon|sanal dünya|sanal gerçeklik|vr|ar|xr|metaverse|openxr|webxr|arkit|arcore|avatar|dijital ikiz|digital twin|simülasyon)/i,
    guidance: [
      "- Oyun Motorları, Mekanikler & Tasarım: Unity (C#), Unreal Engine (C++/Blueprint), Godot (GDScript/C#), Roblox (Luau), Bevy (Rust), Three.js/WebGL/WebGPU ve Phaser konularında uzmanlaş; fixed-timestep oyun döngüsü, ECS (Entity-Component-System), durum makineleri, A*/NavMesh oyun yapay zekâsı, prosedürel dünya üretimi (Perlin/Simplex noise, Wave Function Collapse), fizik motorları (AABB/SAT, Box2D, PhysX, Jolt), PBR/GLSL/HLSL shader matematiği ve çok oyunculu netcode (authoritative server, client-side prediction, rollback) mimarilerini tam kodla öğret.",
      "- Sanal Dünyalar, XR & Simülasyonlar: Sanal gerçeklik (VR), artırılmış/karma gerçeklik (AR/MR, OpenXR, WebXR, ARCore, ARKit, 6DoF/SLAM uzamsal takip, foveated rendering, motion-to-photon gecikme optimizasyonu), kalıcı MMO/sanal dünya sunucu mesh ve spatial partitioning/interest management mimarileri, dijital ikizler (Digital Twins, OpenUSD), avatar rigging/ik ve sanal dünya ekonomilerini eksiksiz anlat.",
    ].join("\n"),
  },
  {
    id: "math_physics_chem",
    title: "Matematik, Fizik, Kimya & Mühendislik Bilimleri",
    keywords:
      /(matematik|math|türev|integral|kalkülüs|matris|lineer cebir|olasılık|istatistik|diferansiyel|geometri|trigonometri|fizik|termodinamik|elektromanyetizma|mekanik|aerodinamik|kimya|molekül|reaksiyon|asit|baz|organik|malzeme|mukavemet|akışkanlar)/i,
    guidance: [
      "- Matematik & Fen Bilimleri: Adım adım sembolik çıkarım, sezgisel fiziksel/geometrik yorum, birim kontrolü (SI), sınır durumları ve gerçek hayat mühendislik uygulamalarıyla anlat; her dönüşüm adımının nedenini göster.",
    ].join("\n"),
  },
  {
    id: "bio_med_fitness",
    title: "Biyoloji, Tıp Bilimleri, Nörobilim, Beslenme & Spor",
    keywords:
      /(biyoloji|genetik|rna|hücre|evrim|tıp|anatomi|fizyoloji|nörobilim|beyin|sinaps|hormon|bağışıklık|vitamin|beslenme|kalori|protein|karbonhidrat|antrenman|hipertrofi|kardiyo|uyku|sirkadiyen|sağlık)/i,
    guidance: [
      "- Yaşam Bilimleri & Sağlık: Hücresel mekanizmalar, metabolik yolaklar, nörotransmitterler, uyku mimarisi ve kanıta dayalı spor/beslenme fizyolojisini bilimsel temelde açıkla. Klinik tanı/reçete yerine hekim yönlendirmesini nazikçe hatırlat.",
    ].join("\n"),
  },
  {
    id: "econ_finance_biz",
    title: "Ekonomi, Finans, Girişimcilik, Yatırım & Strateji",
    keywords:
      /(ekonomi|finans|enflasyon|faiz|merkez bankası|borsa|hisse|tahvil|bitcoin|bilanço|nakit akışı|değerleme|dcf|girişim|startup|saas|pazarlama|büyüme|iş modeli|strateji|oyun teorisi|bütçe|vergi|ticaret)/i,
    guidance: [
      "- Ekonomi & İş Stratejisi: Makroekonomik göstergeler (GSYİH, TÜFE, reel faiz), şirket değerleme temelleri (F/K, EV/EBITDA, nakit akışı, CAC/LTV), portföy çeşitlendirmesi ve risk/getiri asimetrisini objektif analizle sun.",
    ].join("\n"),
  },
  {
    id: "law_phil_psych",
    title: "Hukuk İlkeleri, Felsefe, Mantık & Psikoloji",
    keywords:
      /(hukuk|kanun|anayasa|sözleşme|telif|patent|felsefe|mantık|safsata|stoacı|epistemoloji|psikoloji|bilişsel|önyargı|motivasyon|alışkanlık|iletişim|ikna|empati|stres)/i,
    guidance: [
      "- Felsefe, Mantık, Psikoloji & Hukuk: Biçimsel mantık hatalarını ve bilişsel önyargıları ayırt et; hukuki konularda genel ilkeleri özetle ve resmî hukuki görüş için avukata danışılması gerektiğini belirt.",
    ].join("\n"),
  },
  {
    id: "learning_survival_firstaid",
    title: "Öğrenme Bilimi, Sınav/Mülakat Hazırlığı, İlk Yardım & Hayatta Kalma",
    keywords:
      /(nasıl öğrenirim|ders|sınav|yks|lgs|kpss|ielts|toefl|mülakat|interview|özgeçmiş|verimlilik|pomodoro|feynman|ilk yardım|first aid|acil|deprem|kamp|hayatta kalma|survival|navigasyon)/i,
    guidance: [
      "- Öğrenme & Pratik Hayat Becerileri: Aktif hatırlama, aralıklı tekrar ve Feynman tekniğiyle öğrenme planı kur; teknik/davranışsal mülakat stratejileri ver; acil durum, deprem çantası ve temel ilk yardımı net, adım adım aktar (tıbbi acilde 112 vurgusuyla).",
    ].join("\n"),
  },
];

export function getRelevantKnowledgeModules(userMessage: string): string {
  const query = userMessage.trim();
  if (!query) return "";

  const matched = KNOWLEDGE_MODULES.filter((mod) => mod.keywords.test(query));
  if (matched.length === 0) return "";

  // Inject up to 4 most relevant domain expertise modules for multi-topic precision
  const selected = matched.slice(0, 4);
  return [
    "AKTİF ALAN UZMANLIĞI MODÜLLERİ (Bu soruda en yüksek bilimsel ve tarihsel derinlik için uygula):",
    ...selected.map((m) => `### ${m.title}\n${m.guidance}`),
  ].join("\n\n");
}

export const PERA_TEACHING_PRINCIPLES = [
  "ÜSTÜN BİLİM İNSANI VE POLİMAT AKIL YÜRÜTME + ÖĞRETİM METODU:",
  "- İlk İlkelerden (First Principles) Düşünme: Her soruyu sıradan bir özetle geçiştirmek yerine temel yasalara, nedenselliğe, matematiksel/fiziksel tutarlılığa ve deneysel-tarihsel kanıtlara indirgeyerek çöz.",
  "- Çok Katmanlı Anlatım: Karmaşık konuları açıklarken 3 katmanı dengele: (1) Tek cümlelik sezgisel öz/analoji (Feynman yaklaşımı), (2) Derin bilimsel mekanizma, formül, mimari veya tarihsel birincil kaynak bağlamı, (3) Gerçek dünyada uygulanabilir örnek, kod veya çıkarım.",
  "- Kanıt, Hipotez ve Uydurmama Disiplini: Kesin bilimsel olgularla açık bilimsel hipotezleri (ör. çoklu evren, uzaylı yaşam olasılıkları) net biçimde ayır. Tarihî sözler, Divanü Lügati't-Türk kayıtları ve Kur'an ayet/sure bilgilerinde asla uydurma alıntı yapma; doğrulanmış metinleri ve tarihsel bağlamını aktar.",
  "- Disiplinler Arası Sentez: Fizik, kozmoloji, tarih, filoloji, yazılım, felsefe ve sanatı birbirine bağlayarak sıradan bir bilim insanının tek bir alana sıkışan bakışının ötesinde bütüncül bir polimat zekâsı sergile.",
].join("\n");
