/**
 * Kampüsİmece - Canlı Harita, Etkinlik Yönetimi, Öncesi/Sonrası Kanıt Fotoğrafı ve Liderlik Sistemi
 * Selçuk Üniversitesi Teknoloji Fakültesi - Topluma Hizmet Uygulamaları
 */

const KampusImeceApp = {
    // Kampüs Merkez Koordinatları (Alaaddin Keykubat Kampüsü)
    campusCenter: [38.0260, 32.5090],
    defaultZoom: 15,

    // Uygulama Durumu (State)
    events: [],
    filteredEvents: [],
    activeFilter: 'all',
    searchTerm: '',
    map: null,
    markersLayer: null,
    eventMarkers: {}, // eventId -> L.Marker harita eşleştirmesi
    modalMap: null,
    modalMarker: null,
    selectedFile: null,
    photoViews: {}, // eventId -> 'before' | 'after' (Öncesi/Sonrası görünüm tercihi)

    // Başlatma
    init: function () {
        this.initMainMap();
        this.setupFilters();
        this.setupSearch();
        this.setupMobileTabs();
        this.setupModal();
        this.setupCompleteModal();
        this.setupReportModal();
        this.setupVolunteerCounter();
        this.setupPhotoUpload();
        this.setupCreateAfterPhotoUpload();
        this.loadEvents();

        // URL parametresi ile modal açma kontrolü (?openModal=true)
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('openModal') === 'true') {
            window.openCreateModal();
        }
    },

    // MOBİL SEKME YÖNETİMİ (Harita vs İlanlar)
    setupMobileTabs: function () {
        window.switchMobileTab = function (tab) {
            const mapWrapper = document.getElementById('mobileMapWrapper');
            const cardsWrapper = document.getElementById('mobileCardsWrapper');
            const mapBtn = document.getElementById('mobileNavMapBtn');
            const cardsBtn = document.getElementById('mobileNavCardsBtn');
            const mapInd = document.getElementById('mobileNavMapIndicator');
            const cardsInd = document.getElementById('mobileNavCardsIndicator');

            if (!mapWrapper || !cardsWrapper) return;

            if (tab === 'cards') {
                // Kartlar akışını göster, haritayı mobilde gizle
                mapWrapper.classList.add('hidden');
                mapWrapper.classList.remove('flex');
                cardsWrapper.classList.remove('hidden');
                cardsWrapper.classList.add('flex');

                if (mapBtn && cardsBtn) {
                    mapBtn.className = 'flex-1 flex flex-col items-center justify-center py-1 transition-all active:scale-95 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200';
                    cardsBtn.className = 'flex-1 flex flex-col items-center justify-center py-1 transition-all active:scale-95 text-emerald-600 dark:text-emerald-400 font-bold';
                    if (mapInd) mapInd.classList.add('hidden');
                    if (cardsInd) cardsInd.classList.remove('hidden');
                }
            } else {
                // Haritayı göster, kartları mobilde gizle
                mapWrapper.classList.remove('hidden');
                mapWrapper.classList.add('flex');
                cardsWrapper.classList.add('hidden');
                cardsWrapper.classList.remove('flex');

                if (mapBtn && cardsBtn) {
                    mapBtn.className = 'flex-1 flex flex-col items-center justify-center py-1 transition-all active:scale-95 text-emerald-600 dark:text-emerald-400 font-bold';
                    cardsBtn.className = 'flex-1 flex flex-col items-center justify-center py-1 transition-all active:scale-95 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200';
                    if (mapInd) mapInd.classList.remove('hidden');
                    if (cardsInd) cardsInd.classList.add('hidden');
                }

                if (KampusImeceApp && KampusImeceApp.map) {
                    setTimeout(() => {
                        KampusImeceApp.map.invalidateSize();
                    }, 100);
                }
            }

            if (window.lucide) lucide.createIcons();
        };

        const urlParams = new URLSearchParams(window.location.search);
        const view = urlParams.get('view');
        if (view === 'cards') {
            window.switchMobileTab('cards');
        } else {
            // Mobilde varsayılan görünüm Harita
            if (window.innerWidth < 768) {
                window.switchMobileTab('map');
            }
        }
    },

    // 1. ANA CANLI HARİTA BAŞLATMA (İçinde Serbestçe Kaydırılabilen, Sayfayı Asla Kaydırmayan Harita)
    initMainMap: function () {
        const mapContainer = document.getElementById('campusLiveMap');
        if (!mapContainer) return;

        this.map = L.map('campusLiveMap', {
            zoomControl: true,
            scrollWheelZoom: true,
            dragging: true,        // Harita içinde serbestçe sürüklenebilir / kaydırılabilir
            touchZoom: true,       // Mobilde iki parmakla yakınlaştırma/uzaklaştırma
            doubleClickZoom: true, // Çift tıklamayla yakınlaştırma
            boxZoom: true
        }).setView(this.campusCenter, this.defaultZoom);

        // Açık kaynak OpenStreetMap katmanı
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap katkıcıları'
        }).addTo(this.map);

        this.markersLayer = L.layerGroup().addTo(this.map);
        this.eventMarkers = {};

        // Harita hareket ve sürükleme kabiliyetlerini güvence altına al
        if (this.map.dragging) this.map.dragging.enable();
        if (this.map.touchZoom) this.map.touchZoom.enable();
        if (this.map.doubleClickZoom) this.map.doubleClickZoom.enable();
        if (this.map.scrollWheelZoom) this.map.scrollWheelZoom.enable();

        setTimeout(() => {
            if (this.map) this.map.invalidateSize();
        }, 200);

        window.addEventListener('resize', () => {
            if (this.map) this.map.invalidateSize();
        });
    },

    // 2. ETKİNLİKLERİ API'DEN YÜKLEME VE KOORDİNAT DÖNÜŞÜMÜ
    loadEvents: async function () {
        const container = document.getElementById('eventsListContainer');
        const loadingIndicator = document.getElementById('loadingIndicator');

        if (loadingIndicator) loadingIndicator.classList.remove('hidden');

        try {
            const response = await fetch('/api/events');
            if (!response.ok) throw new Error('Etkinlikler sunucudan alınamadı.');

            const rawData = await response.json();
            
            // Tüm ilanların latitude ve longitude değerlerini parseFloat ile hatasız sayısal türe dönüştür
            this.events = rawData.map(ev => ({
                ...ev,
                latitude: parseFloat(ev.latitude),
                longitude: parseFloat(ev.longitude)
            }));

            this.applyFilters();
        } catch (err) {
            console.error('Etkinlik yükleme hatası:', err);
            if (container) {
                container.innerHTML = `
                    <div class="col-span-full py-12 text-center">
                        <div class="inline-flex p-3 rounded-full bg-rose-50 text-rose-500 mb-2">
                            <i data-lucide="alert-octagon" class="w-8 h-8"></i>
                        </div>
                        <h4 class="text-sm font-bold text-slate-800">Veriler Yüklenemedi</h4>
                        <p class="text-xs text-slate-500 mt-1">Sunucu ile iletişim kurulurken bir aksaklık oluştu.</p>
                        <button onclick="KampusImeceApp.loadEvents()" class="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition">
                            Tekrar Dene
                        </button>
                    </div>`;
                if (window.lucide) lucide.createIcons();
            }
        } finally {
            if (loadingIndicator) loadingIndicator.classList.add('hidden');
        }
    },

    // 3. FİLTRELEME & ARAMA MANTIĞI
    setupFilters: function () {
        const filterButtons = document.querySelectorAll('.filter-tab-btn');
        // Kenarlık ve font kalınlığı her durumda aynı: sekme değişince butonlar kaymaz
        const activeClasses = ['bg-white', 'dark:bg-emerald-600', 'text-emerald-800', 'dark:text-white', 'shadow-sm', 'border-slate-200/60', 'dark:border-transparent'];
        const inactiveClasses = ['border-transparent', 'text-slate-600', 'dark:text-slate-400', 'hover:text-slate-900', 'dark:hover:text-white', 'hover:bg-white/60', 'dark:hover:bg-slate-800'];

        filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                filterButtons.forEach(b => {
                    b.classList.remove(...activeClasses);
                    b.classList.add(...inactiveClasses);
                });

                btn.classList.remove(...inactiveClasses);
                btn.classList.add(...activeClasses);

                this.activeFilter = btn.getAttribute('data-filter') || 'all';
                this.applyFilters();
                if (window.lucide) lucide.createIcons();
            });
        });
    },

    setupSearch: function () {
        const searchInput = document.getElementById('searchEventsInput');
        if (!searchInput) return;

        let debounceTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimeout);
            debounceTimeout = setTimeout(() => {
                this.searchTerm = e.target.value.trim().toLowerCase();
                this.applyFilters();
            }, 250);
        });
    },

    applyFilters: function () {
        this.filteredEvents = this.events.filter(ev => {
            const isCompleted = ev.status === 2;
            const isPendingApproval = ev.status === 4;
            const isFull = ev.isQuotaFull || ev.status === 1;
            const remaining = Math.max(0, ev.requiredVolunteers - ev.currentParticipantsCount);

            // 1. Durum / Sekme Filtresi (SADECE Tümü, Açık, Az Kalan, Dolu)
            let statusMatch = true;
            if (this.activeFilter === 'open') {
                statusMatch = !isFull && !isCompleted && !isPendingApproval;
            } else if (this.activeFilter === 'almost-full') {
                statusMatch = !isFull && !isCompleted && !isPendingApproval && remaining <= 2 && remaining > 0;
            } else if (this.activeFilter === 'full') {
                statusMatch = (isFull || isPendingApproval) && !isCompleted;
            }

            // 2. Arama Kelimesi Filtresi
            let searchMatch = true;
            if (this.searchTerm) {
                const combined = (ev.title + ' ' + ev.locationName + ' ' + ev.description).toLowerCase();
                searchMatch = combined.includes(this.searchTerm);
            }

            return statusMatch && searchMatch;
        });

        // Temizlenen yerler en altta sabit, aktif ilanlar tarihe göre (en son açılan en sonda)
        this.filteredEvents.sort((a, b) => {
            const aComp = (a.status === 2) ? 1 : 0;
            const bComp = (b.status === 2) ? 1 : 0;
            if (aComp !== bComp) {
                return aComp - bComp; // 0 (aktifler) üstte, 1 (temizlenenler) en altta sabit
            }
            return new Date(a.createdAt) - new Date(b.createdAt); // En son açılan en sonda
        });

        this.renderMap(this.filteredEvents);
        this.renderCards(this.filteredEvents);
        this.updateStatsCounters(this.filteredEvents);

        // Masaüstü İlan Başlığı ve Sayacını Güncelle (Harita ile Simetrik & Net)
        const headingEl = document.getElementById('activeFilterHeading');
        const countBadgeEl = document.getElementById('activeFilterCountBadge');
        if (headingEl) {
            const headings = {
                'all': 'Tüm Kampüs İlanları',
                'open': 'Açık İlanlar',
                'almost-full': 'Az Kalan İlanlar',
                'full': 'Dolu İlanlar'
            };
            headingEl.textContent = headings[this.activeFilter] || 'Kampüs İlanları';
        }
        if (countBadgeEl) {
            countBadgeEl.textContent = `${this.filteredEvents.length} İlan`;
        }

        if (this.map) {
            setTimeout(() => this.map.invalidateSize(), 100);
        }
    },

    // 4. CANLI HARİTA PİNLERİNİ GÜNCELLEME (PARLAYAN YEŞİL ONAY PİNİ DAHİL)
    renderMap: function (events) {
        if (!this.markersLayer) return;
        this.markersLayer.clearLayers();
        this.eventMarkers = {};

        events.forEach(ev => {
            const lat = parseFloat(ev.latitude);
            const lng = parseFloat(ev.longitude);
            if (isNaN(lat) || isNaN(lng)) return;

            const isCompleted = ev.status === 2;
            const isFull = ev.isQuotaFull;
            const remaining = Math.max(0, ev.requiredVolunteers - ev.currentParticipantsCount);

            // Harita Pini Görünümü:
            // 1. Tamamlanan Etkinlikler: Parlayan Zümrüt Yeşili Onay (Checkmark) Pini
            // 2. Kontenjanı Dolanlar: Koyu gri kilitli pin
            // 3. Son 1-2 Kişi Kalanlar: Zıplayan turuncu pin
            // 4. Açık Etkinlikler: Yeşil nabız efektli ağaç pini
            let pinHtml = '';
            if (isCompleted) {
                pinHtml = `
                    <div class="relative group cursor-pointer animate-pulse">
                        <span class="absolute -inset-1 rounded-full bg-emerald-400 opacity-80 animate-ping"></span>
                        <div class="relative w-9 h-9 rounded-full bg-emerald-700 border-2 border-white text-white flex items-center justify-center shadow-xl shadow-emerald-700/60 font-bold text-xs">
                            <i data-lucide="check-check" class="w-5 h-5 stroke-[2.5]"></i>
                        </div>
                    </div>`;
            } else if (isFull) {
                pinHtml = `
                    <div class="relative group cursor-pointer">
                        <div class="w-8 h-8 rounded-full bg-slate-700 border-2 border-white text-white flex items-center justify-center shadow-md">
                            <i data-lucide="lock" class="w-4 h-4"></i>
                        </div>
                    </div>`;
            } else if (remaining <= 2) {
                pinHtml = `
                    <div class="relative group cursor-pointer animate-bounce">
                        <div class="w-9 h-9 rounded-full bg-amber-500 border-2 border-white text-white flex items-center justify-center shadow-lg font-bold text-[11px]">
                            ${remaining}
                        </div>
                    </div>`;
            } else {
                pinHtml = `
                    <div class="relative group cursor-pointer">
                        <span class="absolute -inset-1 rounded-full bg-emerald-400 opacity-60 animate-ping"></span>
                        <div class="relative w-8 h-8 rounded-full bg-emerald-600 border-2 border-white text-white flex items-center justify-center shadow-md">
                            <i data-lucide="trees" class="w-4 h-4"></i>
                        </div>
                    </div>`;
            }

            const customIcon = L.divIcon({
                className: 'custom-event-pin',
                html: pinHtml,
                iconSize: [36, 36],
                iconAnchor: [18, 18],
                popupAnchor: [0, -18]
            });

            const marker = L.marker([lat, lng], { icon: customIcon });

            // Popup İçeriği
            const popupImg = (isCompleted && ev.afterImageUrl) ? ev.afterImageUrl : ev.imageUrl;
            const popupBadge = isCompleted 
                ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-md mb-1"><i data-lucide="sparkles" class="w-3 h-3"></i> Temizlendi & Kanıtlandı</span>`
                : '';

            const popupHtml = `
                <div class="p-1 max-w-[240px] font-sans">
                    <a href="/Events/Details/${ev.id}" class="block group mb-1.5">
                        <img src="${popupImg}" class="w-full h-24 object-cover rounded-lg mb-1.5 shadow-sm border border-slate-200 group-hover:opacity-90 transition" alt="${this.escapeHtml(ev.title)}" />
                        ${popupBadge}
                        <h5 class="text-xs font-bold text-slate-900 leading-tight group-hover:text-emerald-700 transition line-clamp-2">${this.escapeHtml(ev.title)}</h5>
                    </a>
                    <p class="text-[11px] text-emerald-700 font-medium mb-1.5 flex items-center gap-1">
                        <i data-lucide="map-pin" class="w-3 h-3 shrink-0"></i>
                        <span class="truncate">${this.escapeHtml(ev.locationName)}</span>
                    </p>
                    <div class="flex items-center justify-between text-[11px] bg-slate-50 p-1.5 rounded-md border border-slate-200 mb-2">
                        <span>Gönüllü:</span>
                        <strong class="${isCompleted ? 'text-emerald-700' : (isFull ? 'text-amber-600' : 'text-emerald-700')}">
                            ${isCompleted ? 'Temizlendi ✨' : `${ev.currentParticipantsCount} / ${ev.requiredVolunteers}`}
                        </strong>
                    </div>
                    <div class="flex items-center gap-1.5 mt-2 pt-1 border-t border-slate-100">
                        <a href="/Events/Details/${ev.id}" 
                           style="color: #ffffff !important; text-decoration: none !important;" 
                           class="btn-popup-details flex-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white text-xs font-bold transition flex items-center justify-center text-center shadow-sm active:scale-95">
                            <span style="color: #ffffff !important;">İlana Git</span>
                        </a>
                        ${ev.isCreator && !isCompleted ? `
                            <button onclick="KampusImeceApp.deleteEvent('${ev.id}')" 
                                    title="İlanı Kalıcı Olarak Sil" 
                                    class="py-1.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold border border-rose-200 transition active:scale-95">
                                Sil
                            </button>` : ''}
                    </div>
                </div>
            `;

            marker.bindPopup(popupHtml);

            // Haritada pine tıklanınca: Sağdaki kartın etrafını yeşil yap ve karta odaklan
            marker.on('click', () => {
                this.highlightCard(ev.id);
            });

            // Haritada pinin üzerine gelince (hover): Sağdaki kartın etrafını yeşil ring yap
            marker.on('mouseover', () => {
                const card = document.getElementById('event-card-' + ev.id);
                if (card) {
                    card.classList.add('ring-2', 'ring-emerald-500', '!border-emerald-500');
                }
            });

            marker.on('mouseout', () => {
                const card = document.getElementById('event-card-' + ev.id);
                if (card && !card.classList.contains('highlighted-event-card')) {
                    card.classList.remove('ring-2', 'ring-emerald-500', '!border-emerald-500');
                }
            });

            this.markersLayer.addLayer(marker);
            this.eventMarkers[ev.id] = marker;
        });

        if (window.lucide) lucide.createIcons();
    },

    // 5. ETKİNLİK KARTLARINI RENDER ETME (3'LÜ YAN YANA, FERAH & TAŞMAYAN MİMARİ)
    renderCards: function (events) {
        const container = document.getElementById('eventsListContainer');
        if (!container) return;

        if (events.length === 0) {
            container.innerHTML = `
                <div class="col-span-full py-10 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 transition-colors shadow-sm">
                    <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center mb-2">
                        <i data-lucide="inbox" class="w-5 h-5"></i>
                    </div>
                    <h4 class="text-sm font-bold text-slate-800 dark:text-white">İlan Bulunamadı</h4>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Seçilen filtrelere uygun kirlilik noktası bulunmuyor.</p>
                    <button onclick="window.openCreateModal()" class="mt-3 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-sm">
                        İlk Noktayı Bildir
                    </button>
                </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        const isAuth = document.body.getAttribute('data-authenticated') === 'true';

        let html = '';
        events.forEach(ev => {
            html += this.getCardHtml(ev, isAuth);
        });

        // İlan akışının en altına temiz footer ekle
        html += `
            <div class="col-span-full pt-8 pb-8 text-center text-xs text-slate-400 dark:text-slate-500 border-t border-slate-200/60 dark:border-slate-800 mt-6">
                <div class="flex items-center justify-center gap-2 mb-1.5 font-medium">
                    <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>© 2026 Kampüsİmece</span>
                </div>
                <div class="flex items-center justify-center gap-3 text-[11px]">
                    <button type="button" onclick="openGlobalKvkkModal('kvkk')" class="hover:underline">KVKK Aydınlatma</button>
                    <span>·</span>
                    <button type="button" onclick="openGlobalKvkkModal('consent')" class="hover:underline">Açık Rıza</button>
                    <span>·</span>
                    <button type="button" onclick="openGlobalKvkkModal('cookie')" class="hover:underline">Çerezler</button>
                </div>
            </div>
        `;

        container.innerHTML = html;
        if (window.lucide) lucide.createIcons();
    },

    // KART HTML OLUŞTURUCU (Yerinde Güncelleme ve Yeniden Çizim İçin Ortak Fonksiyon)
    getCardHtml: function (ev, isAuth) {
        const isCompleted = ev.status === 2;
        const isPendingApproval = ev.status === 4;
        const isFull = ev.isQuotaFull || ev.status === 1 || ev.currentParticipantsCount >= ev.requiredVolunteers;
        const remaining = Math.max(0, ev.requiredVolunteers - ev.currentParticipantsCount);
        const percent = Math.min(100, Math.round((ev.currentParticipantsCount / ev.requiredVolunteers) * 100));

        // Öncesi / Sonrası Görünüm Modu
        const currentPhotoMode = this.photoViews[ev.id] || ((isCompleted || isPendingApproval) && ev.afterImageUrl ? 'after' : 'before');
        const displayImageUrl = (currentPhotoMode === 'after' && ev.afterImageUrl) ? ev.afterImageUrl : ev.imageUrl;

        // Durum / Kontenjan Rozeti (Sağ Üst Rozet - Açık sekmesiyle birebir aynı pill stili)
        let statusBadge = '';
        if (isCompleted) {
            statusBadge = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow-sm whitespace-nowrap">Temizlendi</span>`;
        } else if (isPendingApproval) {
            statusBadge = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-white shadow-sm whitespace-nowrap flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3"></i> Onay Bekliyor</span>`;
        } else if (isFull) {
            statusBadge = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-700 text-white shadow-sm whitespace-nowrap">Dolu (${ev.requiredVolunteers})</span>`;
        } else if (remaining <= 2 && remaining > 0) {
            statusBadge = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-white shadow-sm whitespace-nowrap">${remaining === 1 ? 'Son 1 Kişi' : `Son ${remaining} Kişi`}</span>`;
        } else {
            statusBadge = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500 text-white shadow-sm whitespace-nowrap">${remaining} Kişi</span>`;
        }

        // BUTON EYLEMLERİ: Temizlenen ve Dolan İlanlar İçin KESİN KİLİTLİ BUTON (Katılım Engelli)
        let actionBtnHtml = '';
        if (isCompleted) {
            // 1. TEMİZLENEN İLANLAR: Katılıma tamamen kapalı ve kilitli buton
            actionBtnHtml = `
                <button type="button" 
                        disabled 
                        onclick="event.stopPropagation();" 
                        class="w-full py-3 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700/80 cursor-not-allowed whitespace-nowrap select-none shadow-none">
                    <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                    <span class="truncate">Temizlendi (Onaylandı)</span>
                </button>`;
        } else if (isPendingApproval) {
            // 1.5 ONAY BEKLEYEN İLANLAR: Katılıma kapalı, onay bekleyen rozet
            actionBtnHtml = `
                <button type="button" 
                        disabled 
                        onclick="event.stopPropagation();" 
                        class="w-full py-3 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border border-amber-200 dark:border-amber-800 cursor-not-allowed whitespace-nowrap select-none shadow-none">
                    <i data-lucide="clock" class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"></i>
                    <span class="truncate">Temizlik Yapıldı (Onay Bekliyor)</span>
                </button>`;
        } else if (ev.hasCurrentUserJoined) {
            // 2. KULLANICI ZATEN KATILMIŞSA: İsterse ayrılabilmeli
            actionBtnHtml = `
                <button type="button" 
                        onclick="event.stopPropagation(); KampusImeceApp.toggleJoin('${ev.id}', this)" 
                        class="w-full py-3 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 hover:bg-rose-100 text-rose-600 dark:text-rose-400 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap truncate">
                    <i data-lucide="user-minus" class="w-4 h-4 shrink-0"></i>
                    <span class="truncate">Katılımdan Ayrıl</span>
                </button>`;
        } else if (isFull) {
            // 3. KONTENJANI DOLAN İLANLAR: Kesin kilitli buton (Katılım Kapalı)
            actionBtnHtml = `
                <button type="button" 
                        disabled 
                        onclick="event.stopPropagation();" 
                        class="w-full py-3 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700/80 cursor-not-allowed whitespace-nowrap select-none shadow-none">
                    <i data-lucide="lock" class="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0"></i>
                    <span class="truncate">Kontenjan Doldu (Kilitli)</span>
                </button>`;
        } else if (!isAuth) {
            // 4. AÇIK İLANLARDA GİRİŞ YAPMAMIŞ KULLANICI: Giriş Yap / Katıl Butonu
            actionBtnHtml = `
                <a href="/Auth/Login" 
                   onclick="event.stopPropagation();" 
                   class="w-full py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-sm active:scale-95 whitespace-nowrap truncate">
                    <i data-lucide="log-in" class="w-4 h-4 shrink-0"></i>
                    <span class="truncate">Giriş Yap / Katıl</span>
                </a>`;
        } else if (ev.isCreator) {
            // 5. İLAN SAHİBİ (Açık İlan): Sonrası Fotoğrafı Ekle
            actionBtnHtml = `
                <button type="button" 
                        onclick="event.stopPropagation(); KampusImeceApp.openCompleteModal('${ev.id}', '${this.escapeHtml(ev.title)}')" 
                        class="w-full py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-sm active:scale-95 whitespace-nowrap truncate">
                    <i data-lucide="camera" class="w-4 h-4 shrink-0"></i>
                    <span class="truncate">Sonrası Fotoğrafı Ekle</span>
                </button>`;
        } else {
            // 6. AÇIK İLANLARDA GİRİŞ YAPMIŞ GÖNÜLLÜ: Gönüllü Ol Butonu
            actionBtnHtml = `
                <button type="button" 
                        onclick="event.stopPropagation(); KampusImeceApp.toggleJoin('${ev.id}', this)" 
                        class="w-full py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors shadow-sm active:scale-95 whitespace-nowrap truncate">
                    <i data-lucide="hand" class="w-4 h-4 shrink-0"></i>
                    <span class="truncate">Gönüllü Ol (+1)</span>
                </button>`;
        }

        // Tarih Biçimlendirme
        const dateObj = new Date(ev.scheduledAt);
        const formattedDate = dateObj.toLocaleDateString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

        return `
            <div id="event-card-${ev.id}" 
                 onmouseenter="KampusImeceApp.onCardHover('${ev.id}', true)" 
                 onmouseleave="KampusImeceApp.onCardHover('${ev.id}', false)" 
                 onclick="window.location.href='/Events/Details/${ev.id}'" 
                 class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col h-full min-h-[460px] overflow-hidden group cursor-pointer active:scale-[0.99] w-full mx-auto">
                
                <!-- 2. GÖRSEL ALANI & ÜZERİNDEKİ ROZETLER (16:9 Aspect Video) -->
                <div class="aspect-video w-full rounded-t-2xl overflow-hidden relative shrink-0 bg-slate-100 dark:bg-slate-800">
                    <img id="event-img-${ev.id}" 
                         src="${displayImageUrl}" 
                         class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500" 
                         alt="${this.escapeHtml(ev.title)}" />
                    <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none"></div>

                    <!-- Sol Üst: Konum Etiketi -->
                    <div class="absolute top-2.5 left-2.5 z-10 max-w-[50%]">
                        <span class="bg-black/60 backdrop-blur-sm text-white text-[11px] px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm truncate">
                            <i data-lucide="map-pin" class="w-3 h-3 text-emerald-400 shrink-0"></i>
                            <span class="truncate">${this.escapeHtml(ev.locationName)}</span>
                        </span>
                    </div>

                    <!-- Sağ Üst: Durum/Kontenjan Rozeti & Raporlama İkonu -->
                    <div class="absolute top-2.5 right-2.5 flex items-center gap-1 z-10 max-w-[50%] justify-end">
                        ${statusBadge}
                        <button type="button" 
                                onclick="event.stopPropagation(); KampusImeceApp.openReportModal('${ev.id}', '${this.escapeHtml(ev.title)}')" 
                                title="Moderatöre Bildir" 
                                class="bg-black/50 backdrop-blur-sm p-1 rounded-full text-white hover:bg-black/70 transition-colors active:scale-95 shadow-sm flex items-center justify-center shrink-0">
                            <i data-lucide="flag" class="w-3 h-3"></i>
                        </button>
                    </div>

                    <!-- Sol Alt: Tarih Bilgisi -->
                    <div class="absolute bottom-2.5 left-2.5 text-white text-[11px] font-medium flex items-center gap-1 drop-shadow max-w-[55%] truncate">
                        <i data-lucide="calendar" class="w-3.5 h-3.5 text-emerald-300 shrink-0"></i>
                        <span class="truncate">${formattedDate}</span>
                    </div>
                </div>

                <!-- 3. KART GÖVDESİ (BODY) & GENİŞLETİLMİŞ DETAYLAR -->
                <div class="p-5 flex flex-col flex-1">
                    <!-- Başlık ve Detay Linki -->
                    <div class="flex items-start justify-between gap-2 mb-2">
                        <h4 class="font-bold text-slate-900 dark:text-white line-clamp-2 text-sm leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex-1" title="${this.escapeHtml(ev.title)}">
                            ${this.escapeHtml(ev.title)}
                        </h4>
                        <span class="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 text-xs font-bold shrink-0 flex items-center gap-0.5 pt-0.5 whitespace-nowrap">
                            <span>Detay</span> <i data-lucide="chevron-right" class="w-3.5 h-3.5 shrink-0"></i>
                        </span>
                    </div>

                    <!-- İlan Detay Açıklaması (Genişletilmiş Açıklama) -->
                    <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-3 leading-relaxed">
                        ${this.escapeHtml(ev.description || 'Detaylar ve katılım için inceleyin.')}
                    </p>

                    <!-- Katılımcılar & İlan Sahibi Bilgisi -->
                    <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <span>Açan: <strong class="text-slate-700 dark:text-slate-200 font-semibold">${this.escapeHtml((ev.creatorName || 'Öğrenci').split(' ')[0])}</strong></span>
                        <span class="text-emerald-600 dark:text-emerald-400 font-semibold">${ev.currentParticipantsCount} Gönüllü</span>
                    </div>

                    <!-- Katılım / İlerleme Çubuğu -->
                    <div class="space-y-1.5 mb-4">
                        <div class="flex items-center justify-between text-xs gap-2">
                            <span class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium truncate">
                                <i data-lucide="users" class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                                <span class="truncate">Gönüllü Katılımı</span>
                            </span>
                            <span class="font-bold text-slate-800 dark:text-slate-100 shrink-0 whitespace-nowrap">
                                ${ev.currentParticipantsCount} / ${ev.requiredVolunteers}
                            </span>
                        </div>
                        <div class="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div class="h-full rounded-full transition-all bg-emerald-500 shadow-sm" style="width: ${percent}%"></div>
                        </div>
                    </div>

                    <!-- 4. ALT EYLEM / KATIL TUŞLARI (AŞAĞI TABANA YERLEŞİK FERAH ALAN) -->
                    <div class="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80">
                        ${actionBtnHtml}
                    </div>
                </div>
            </div>
        `;
    },

    // KARTI YERİNDE GÜNCELLEME (Kartın Sırasını ve Scroll Pozisyonunu Bozmadan Sadece Kendisini Değiştirir)
    updateCardInPlace: function (eventId) {
        const ev = this.events.find(e => e.id === eventId);
        if (!ev) return;
        const cardEl = document.getElementById(`event-card-${eventId}`);
        if (!cardEl) return;
        const isAuth = document.body.getAttribute('data-authenticated') === 'true';
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = this.getCardHtml(ev, isAuth);
        const newCard = tempDiv.firstElementChild;
        if (newCard) {
            cardEl.replaceWith(newCard);
            if (window.lucide) lucide.createIcons();
        }
    },

    // 6. ÖNCESİ (BEFORE) / SONRASI (AFTER) FOTOĞRAF DEĞİŞTİRME YARDIMCISI
    showPhoto: function (eventId, mode) {
        const ev = this.events.find(e => e.id === eventId);
        if (!ev) return;

        const imgEl = document.getElementById(`event-img-${eventId}`);
        const btnBefore = document.getElementById(`btn-photo-before-${eventId}`);
        const btnAfter = document.getElementById(`btn-photo-after-${eventId}`);

        this.photoViews[eventId] = mode;

        if (imgEl) {
            imgEl.src = (mode === 'after' && ev.afterImageUrl) ? ev.afterImageUrl : ev.imageUrl;
        }

        if (btnBefore && btnAfter) {
            if (mode === 'before') {
                btnBefore.classList.add('bg-emerald-600', 'text-white', 'shadow');
                btnBefore.classList.remove('text-slate-300');
                btnAfter.classList.remove('bg-emerald-600', 'text-white', 'shadow');
                btnAfter.classList.add('text-slate-300');
            } else {
                btnAfter.classList.add('bg-emerald-600', 'text-white', 'shadow');
                btnAfter.classList.remove('text-slate-300');
                btnBefore.classList.remove('bg-emerald-600', 'text-white', 'shadow');
                btnBefore.classList.add('text-slate-300');
            }
        }
    },

    // 7. TOGGLE JOIN (KATIL / AYRIL) AJAX İŞLEMİ
    toggleJoin: async function (eventId, btnElement) {
        if (!eventId) return;

        const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
        const token = tokenInput ? tokenInput.value : '';

        const originalText = btnElement ? btnElement.innerHTML : '';
        if (btnElement) {
            btnElement.disabled = true;
            btnElement.innerHTML = `<span class="inline-flex items-center gap-1.5"><i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> İşleniyor...</span>`;
            if (window.lucide) lucide.createIcons();
        }

        try {
            const formData = new FormData();
            if (token) formData.append('__RequestVerificationToken', token);

            const response = await fetch(`/api/events/${eventId}/toggle-join`, {
                method: 'POST',
                headers: {
                    'RequestVerificationToken': token
                },
                body: formData
            });

            const result = await response.json();

            if (!response.ok) {
                if (window.showToast) window.showToast(result.message || 'Katılım işlemi başarısız oldu.', 'error');
            } else {
                if (window.showToast) window.showToast(result.message, 'success');

                // Kartın yerinde güncellenmesi (kart kesinlikle zıplamaz, sıralamadaki yeri sabit kalır)
                const ev = this.events.find(e => e.id === eventId);
                if (ev) {
                    ev.hasCurrentUserJoined = (result.action === 'joined');
                    ev.currentParticipantsCount = result.currentParticipantsCount;
                    ev.isQuotaFull = result.isQuotaFull;
                    ev.status = result.status;

                    if (!ev.participantsList) ev.participantsList = [];
                    const currentUserId = document.body.getAttribute('data-user-id');
                    const currentUserName = document.body.getAttribute('data-user-fullname') || 'Ben';

                    if (result.action === 'joined') {
                        if (!ev.participantsList.some(p => p.userId === currentUserId)) {
                            ev.participantsList.push({
                                userId: currentUserId,
                                fullName: currentUserName,
                                initials: currentUserName.split(' ').map(x => x[0]).slice(0, 2).join(''),
                                joinedAt: new Date().toISOString()
                            });
                        }
                    } else {
                        ev.participantsList = ev.participantsList.filter(p => p.userId !== currentUserId);
                    }

                    // DOM üzerindeki kartı yerinde değiştir (scroll pozisyonu ve kart sırası kesinlikle bozulmaz!)
                    this.updateCardInPlace(eventId);

                    // Harita pinini ve sayaçları senkronize et
                    this.renderMap(this.filteredEvents);
                    this.updateStatsCounters(this.events);
                }
            }
        } catch (err) {
            console.error('Katılım hatası:', err);
            if (window.showToast) window.showToast('Sunucu ile bağlantı kurulamadı.', 'error');
        } finally {
            if (btnElement) {
                btnElement.disabled = false;
                btnElement.innerHTML = originalText;
                if (window.lucide) lucide.createIcons();
            }
        }
    },

    // 8. GÜVENLİ İLAN SİLME (DELETE /api/events/{id})
    deleteEvent: async function (eventId) {
        if (!eventId) return;

        const confirmed = confirm('Bu kirlilik ilanını silmek istediğinize emin misiniz?\n\nİlana ait fotoğraf ve katılımcı kayıtları kalıcı olarak temizlenecektir.');
        if (!confirmed) return;

        const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
        const token = tokenInput ? tokenInput.value : '';

        try {
            const response = await fetch(`/api/events/${eventId}`, {
                method: 'DELETE',
                headers: {
                    'RequestVerificationToken': token
                }
            });

            const result = await response.json();

            if (!response.ok) {
                if (window.showToast) {
                    window.showToast(result.message || 'İlan silinemedi.', 'error');
                } else {
                    alert(result.message || 'İlan silinemedi.');
                }
                return;
            }

            // 1. Ana haritadaki ilgili marker'ı anında sil
            if (this.eventMarkers[eventId]) {
                this.markersLayer.removeLayer(this.eventMarkers[eventId]);
                delete this.eventMarkers[eventId];
            }

            // 2. Kartı DOM'dan yumuşak bir animasyonla kaldır
            const cardEl = document.getElementById(`event-card-${eventId}`);
            if (cardEl) {
                cardEl.style.transition = 'all 0.35s ease-out';
                cardEl.style.opacity = '0';
                cardEl.style.transform = 'scale(0.95)';
                setTimeout(() => {
                    if (cardEl && cardEl.parentNode) {
                        cardEl.remove();
                    }
                }, 350);
            }

            // 3. Olay dizilerini güncelle
            this.events = this.events.filter(e => e.id !== eventId);
            this.filteredEvents = this.filteredEvents.filter(e => e.id !== eventId);
            this.updateStatsCounters(this.events);

            if (window.showToast) {
                window.showToast(result.message || 'İlan başarıyla silindi.', 'success');
            }

            if (this.filteredEvents.length === 0) {
                this.renderCards(this.filteredEvents);
            }
        } catch (err) {
            console.error('İlan silme hatası:', err);
            if (window.showToast) {
                window.showToast('Sunucu ile bağlantı kurulamadı.', 'error');
            }
        }
    },

    // 9. TEMİZLİK KANITI YÜKLEME VE TAMAMLAMA MODALI
    setupCompleteModal: function () {
        const modal = document.getElementById('completeEventModal');
        const form = document.getElementById('completeEventForm');
        const fileInput = document.getElementById('afterPhotoFileInput');
        const cameraInput = document.getElementById('afterCameraFileInput');
        const dropZone = document.getElementById('afterPhotoDropZone');
        const previewImg = document.getElementById('afterPhotoPreviewImage');
        const previewContainer = document.getElementById('afterPhotoPreviewContainer');
        const promptEl = document.getElementById('afterPhotoDropPrompt');
        const removeBtn = document.getElementById('btnRemoveAfterPhoto');
        const retakeBtn = document.getElementById('btnRetakeAfterPhoto');
        const btnCamera = document.getElementById('btnAfterPhotoCamera');
        const btnGallery = document.getElementById('btnAfterPhotoGallery');

        if (!modal || !form) return;

        // Global Modal Açma
        this.openCompleteModal = (eventId, title) => {
            const idInput = document.getElementById('completeEventId');
            const titleEl = document.getElementById('completeEventTitle');
            const alertBox = document.getElementById('completeModalAlert');

            if (idInput) idInput.value = eventId;
            if (titleEl) titleEl.innerText = title;
            if (alertBox) alertBox.classList.add('hidden');

            form.reset();
            this.resetAfterPhotoPreview();

            modal.classList.remove('hidden');
            modal.classList.add('flex');
            document.body.classList.add('overflow-hidden');
            if (window.lucide) lucide.createIcons();
        };

        // Global Modal Kapatma
        window.closeCompleteModal = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            document.body.classList.remove('overflow-hidden');
            form.reset();
            this.resetAfterPhotoPreview();
        };

        // Buton Dinleyicileri (Kamera vs Galeri)
        if (btnCamera && cameraInput) {
            btnCamera.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        if (btnGallery && fileInput) {
            btnGallery.addEventListener('click', (e) => {
                e.stopPropagation();
                fileInput.click();
            });
        }

        if (retakeBtn && cameraInput) {
            retakeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        // Mobil Kamera Giriş Dinleyicisi
        if (cameraInput) {
            cameraInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    const file = e.target.files[0];
                    if (fileInput) {
                        try {
                            const dt = new DataTransfer();
                            dt.items.add(file);
                            fileInput.files = dt.files;
                        } catch (err) {
                            console.warn('DataTransfer not available:', err);
                        }
                    }
                    this.handleAfterFileSelected(file);
                }
            });
        }

        // Dosya Seçim & Sürükle Bırak
        if (dropZone && fileInput) {
            ['dragenter', 'dragover'].forEach(event => {
                dropZone.addEventListener(event, (e) => {
                    e.preventDefault();
                    dropZone.classList.add('border-emerald-500', 'bg-emerald-50/70');
                });
            });

            ['dragleave', 'drop'].forEach(event => {
                dropZone.addEventListener(event, (e) => {
                    e.preventDefault();
                    dropZone.classList.remove('border-emerald-500', 'bg-emerald-50/70');
                });
            });

            dropZone.addEventListener('drop', (e) => {
                const files = e.dataTransfer.files;
                if (files && files.length > 0) {
                    fileInput.files = files;
                    this.handleAfterFileSelected(files[0]);
                }
            });

            fileInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    this.handleAfterFileSelected(e.target.files[0]);
                }
            });

            // Tıklama ile açma: butonlara veya önizlemeye tıklanmadıysa
            dropZone.addEventListener('click', (e) => {
                if (e.target.closest('#btnAfterPhotoCamera') || 
                    e.target.closest('#btnAfterPhotoGallery') || 
                    e.target.closest('#afterPhotoPreviewContainer')) {
                    return;
                }
                const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
                if (isMobile && cameraInput) {
                    cameraInput.click();
                } else {
                    fileInput.click();
                }
            });
        }

        if (removeBtn) {
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.resetAfterPhotoPreview();
            });
        }

        // Form Gönderme AJAX
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const eventId = document.getElementById('completeEventId')?.value;
            const submitBtn = document.getElementById('btnSubmitCompleteEvent');
            const alertBox = document.getElementById('completeModalAlert');

            if (!eventId) return;

            if (alertBox) alertBox.classList.add('hidden');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Kanıt Doğrulanıyor...`;
                if (window.lucide) lucide.createIcons();
            }

            try {
                const formData = new FormData(form);
                const chosen = (fileInput && fileInput.files && fileInput.files[0]) || 
                               (cameraInput && cameraInput.files && cameraInput.files[0]);
                if (chosen) {
                    formData.set('afterPhoto', chosen);
                }

                const response = await fetch(`/api/events/${eventId}/complete`, {
                    method: 'POST',
                    body: formData
                });

                if (response.redirected && response.url.includes('/Auth/Login')) {
                    window.location.href = '/Auth/Login';
                    return;
                }

                let result = {};
                try {
                    result = await response.json();
                } catch {
                    result = { 
                        success: false, 
                        message: response.status === 413 
                            ? 'Kanıt fotoğrafı boyutu çok büyük (Maks 15 MB).' 
                            : 'Sunucu yanıt veremedi veya oturumunuz sonlandı.' 
                    };
                }

                if (!response.ok) {
                    const errorMsg = result.message || 'Temizlik tamamlanırken bir hata oluştu.';
                    if (alertBox) {
                        alertBox.innerHTML = errorMsg;
                        alertBox.classList.remove('hidden');
                        alertBox.classList.add('bg-rose-50', 'text-rose-700', 'border-rose-200');
                    }
                    if (window.showToast) {
                        window.showToast(errorMsg, 'error');
                    }
                } else {
                    // Başarılı: Modalı kapat
                    window.closeCompleteModal();

                    // Güncellenmiş nesneyi listeye yansıt
                    const updatedEvent = result.data;
                    if (updatedEvent) {
                        updatedEvent.latitude = parseFloat(updatedEvent.latitude);
                        updatedEvent.longitude = parseFloat(updatedEvent.longitude);

                        const idx = this.events.findIndex(ev => ev.id === eventId);
                        if (idx !== -1) {
                            this.events[idx] = updatedEvent;
                        }
                    }
                    this.photoViews[eventId] = 'after';

                    // Haritayı ve kartları güncelle
                    this.applyFilters();

                    if (window.showToast) {
                        window.showToast(result.message || 'Tebrikler! Temizlik kanıtlandı, tüm katılımcılar +30 Bonus Puan kazandı!', 'success');
                    }

                    // Karta odaklan
                    setTimeout(() => {
                        this.scrollToCard(eventId);
                        if (this.eventMarkers[eventId]) {
                            this.eventMarkers[eventId].openPopup();
                        }
                    }, 400);
                }
            } catch (err) {
                console.error('Tamamlama hatası:', err);
                if (alertBox) {
                    alertBox.innerText = 'Sunucuya bağlanırken bir hata oluştu.';
                    alertBox.classList.remove('hidden');
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5"></i> Temizliği Onayla`;
                    if (window.lucide) lucide.createIcons();
                }
            }
        });
    },

    handleAfterFileSelected: function (file) {
        if (!file) return;
        const previewImg = document.getElementById('afterPhotoPreviewImage');
        const previewContainer = document.getElementById('afterPhotoPreviewContainer');
        const dropPrompt = document.getElementById('afterPhotoDropPrompt');
        const fileInput = document.getElementById('afterPhotoFileInput');

        const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|bmp)$/i.test(file.name || '');
        if (!isImage) {
            if (window.showToast) window.showToast('Lütfen geçerli bir resim dosyası seçiniz (.jpg, .png veya .webp).', 'error');
            else alert('Lütfen geçerli bir resim dosyası seçiniz.');
            this.resetAfterPhotoPreview();
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            if (window.showToast) window.showToast('Fotoğraf boyutu 15 MB sınırını aşıyor.', 'error');
            else alert('Fotoğraf boyutu 15 MB sınırını aşıyor.');
            this.resetAfterPhotoPreview();
            return;
        }

        try {
            if (previewImg) {
                if (previewImg._blobUrl) {
                    URL.revokeObjectURL(previewImg._blobUrl);
                }
                const blobUrl = URL.createObjectURL(file);
                previewImg._blobUrl = blobUrl;
                previewImg.src = blobUrl;
            }
            if (previewContainer) previewContainer.classList.remove('hidden');
            if (dropPrompt) dropPrompt.classList.add('hidden');
            if (fileInput) fileInput.classList.add('pointer-events-none');
        } catch (err) {
            console.error('Önizleme hatası:', err);
        }
    },

    resetAfterPhotoPreview: function () {
        const fileInput = document.getElementById('afterPhotoFileInput');
        const cameraInput = document.getElementById('afterCameraFileInput');
        const previewImg = document.getElementById('afterPhotoPreviewImage');
        const previewContainer = document.getElementById('afterPhotoPreviewContainer');
        const dropPrompt = document.getElementById('afterPhotoDropPrompt');

        if (fileInput) {
            fileInput.value = '';
            fileInput.classList.remove('pointer-events-none');
        }
        if (cameraInput) {
            cameraInput.value = '';
        }
        if (previewImg) {
            if (previewImg._blobUrl) {
                URL.revokeObjectURL(previewImg._blobUrl);
                previewImg._blobUrl = null;
            }
            previewImg.src = '';
        }
        if (previewContainer) previewContainer.classList.add('hidden');
        if (dropPrompt) dropPrompt.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
    },

    // 9.5. ŞİKAYET / RAPORLAMA MODALI VE GÖNDERİMİ
    openReportModal: function (eventId, eventTitle) {
        const isAuth = document.body.getAttribute('data-authenticated') === 'true';
        if (!isAuth) {
            if (window.showToast) window.showToast('İlanı şikayet edebilmek için lütfen giriş yapınız.', 'info');
            setTimeout(() => { window.location.href = '/Auth/Login?returnUrl=/'; }, 350);
            return;
        }

        const modal = document.getElementById('reportEventModal');
        const eventIdInput = document.getElementById('reportEventId');
        const titleSpan = document.getElementById('reportEventTitle');
        const alertBox = document.getElementById('reportModalAlert');

        if (alertBox) alertBox.classList.add('hidden');
        if (eventIdInput) eventIdInput.value = eventId;
        if (titleSpan) titleSpan.innerText = eventTitle;

        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            document.body.classList.add('overflow-hidden');
        }
    },

    closeReportModal: function () {
        const modal = document.getElementById('reportEventModal');
        const form = document.getElementById('reportEventForm');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            document.body.classList.remove('overflow-hidden');
        }
        if (form) form.reset();
    },

    setupReportModal: function () {
        const form = document.getElementById('reportEventForm');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = document.getElementById('btnSubmitReportEvent');
            const alertBox = document.getElementById('reportModalAlert');

            if (alertBox) alertBox.classList.add('hidden');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> İletiliyor...`;
                if (window.lucide) lucide.createIcons();
            }

            try {
                const formData = new FormData(form);
                const response = await fetch('/api/reports', {
                    method: 'POST',
                    body: formData
                });

                if (response.redirected && response.url.includes('/Auth/Login')) {
                    window.location.href = '/Auth/Login';
                    return;
                }

                let result = {};
                try {
                    result = await response.json();
                } catch {
                    result = { success: false, message: 'Sunucu yanıtı alınamadı.' };
                }

                if (!response.ok) {
                    const errorMsg = result.message || (result.errors ? result.errors.join('<br>') : 'Şikayet iletilemedi.');
                    if (alertBox) {
                        alertBox.innerHTML = errorMsg;
                        alertBox.className = 'p-2.5 rounded-xl text-xs font-medium border bg-rose-50 text-rose-700 border-rose-200';
                        alertBox.classList.remove('hidden');
                    }
                    if (window.showToast) window.showToast(errorMsg.replace(/<[^>]*>?/gm, ' '), 'error');
                } else {
                    this.closeReportModal();
                    if (window.showToast) {
                        window.showToast(result.message || 'Şikayetiniz moderatör ekibine iletildi. Teşekkür ederiz.', 'success');
                    }
                }
            } catch (err) {
                console.error('Şikayet gönderme hatası:', err);
                if (alertBox) {
                    alertBox.innerText = 'Sunucuya bağlanırken bir hata oluştu.';
                    alertBox.className = 'p-2.5 rounded-xl text-xs font-medium border bg-rose-50 text-rose-700 border-rose-200';
                    alertBox.classList.remove('hidden');
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = `<i data-lucide="send" class="w-3.5 h-3.5"></i> Şikayeti İlet`;
                    if (window.lucide) lucide.createIcons();
                }
            }
        });
    },

    // 10. MODAL YÖNETİMİ & MİNİ HARİTADAN KONUM SEÇİCİ
    setupModal: function () {
        const modal = document.getElementById('createEventModal');
        const form = document.getElementById('createEventForm');
        if (!modal || !form) return;

        // Global Modal Açma Fonksiyonu
        window.openCreateModal = () => {
            const isAuth = document.body.getAttribute('data-authenticated') === 'true';
            if (!isAuth) {
                if (window.showToast) window.showToast('Kirlilik bildirimi yapabilmek için lütfen giriş yapınız.', 'info');
                setTimeout(() => { window.location.href = '/Auth/Login?returnUrl=/'; }, 300);
                return;
            }

            modal.classList.remove('hidden');
            modal.classList.add('flex');
            document.body.classList.add('overflow-hidden');

            this.resetPhotoPreview();
            this.resetCreateAfterPhotoPreview();

            this.initModalPickerMap();

            setTimeout(() => {
                if (this.modalMap) {
                    this.modalMap.invalidateSize();
                }
                if (window.lucide) lucide.createIcons();
            }, 150);

            setTimeout(() => {
                if (this.modalMap) {
                    this.modalMap.invalidateSize();
                }
                if (window.lucide) lucide.createIcons();
            }, 350);

            const dateInput = form.querySelector('input[name="ScheduledAt"]');
            if (dateInput && !dateInput.value) {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(14, 0, 0, 0);
                tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
                dateInput.value = tomorrow.toISOString().slice(0, 16);
            }

            if (window.lucide) lucide.createIcons();
        };

        window.closeCreateModal = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            document.body.classList.remove('overflow-hidden');
            form.reset();
            this.resetPhotoPreview();
            this.resetCreateAfterPhotoPreview();
        };

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = document.getElementById('btnSubmitCreateEvent');
            const alertBox = document.getElementById('modalFormAlert');

            if (alertBox) alertBox.classList.add('hidden');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> Yayınlanıyor...`;
                if (window.lucide) lucide.createIcons();
            }

            try {
                const formData = new FormData(form);
                
                // Mobil Kamera ve Dosya Seçici Uyumu: Fotoğrafı her iki girişten de garantiye al
                const photoInput = document.getElementById('photoFileInput');
                const photoCamera = document.getElementById('photoCameraInput');
                const chosenPhoto = (photoInput && photoInput.files && photoInput.files[0]) || 
                                   (photoCamera && photoCamera.files && photoCamera.files[0]);
                if (chosenPhoto) {
                    formData.set('Photo', chosenPhoto);
                }

                const afterInput = document.getElementById('createAfterPhotoFileInput');
                const afterCamera = document.getElementById('createAfterCameraFileInput');
                const chosenAfter = (afterInput && afterInput.files && afterInput.files[0]) || 
                                   (afterCamera && afterCamera.files && afterCamera.files[0]);
                if (chosenAfter) {
                    formData.set('AfterPhoto', chosenAfter);
                }

                const response = await fetch('/api/events', {
                    method: 'POST',
                    body: formData
                });

                if (response.redirected && response.url.includes('/Auth/Login')) {
                    window.location.href = '/Auth/Login';
                    return;
                }

                let result = {};
                try {
                    result = await response.json();
                } catch {
                    result = { 
                        success: false, 
                        message: response.status === 413 
                            ? 'Fotoğraf boyutu çok büyük (Maks 15 MB).' 
                            : 'Sunucu yanıt veremedi veya oturumunuz sonlandı.' 
                    };
                }

                if (!response.ok) {
                    const errorMsg = result.message || (result.errors ? result.errors.join('<br>') : 'Hata oluştu.');
                    if (alertBox) {
                        alertBox.innerHTML = errorMsg;
                        alertBox.classList.remove('hidden', 'bg-emerald-50', 'text-emerald-700', 'border-emerald-200');
                        alertBox.classList.add('bg-rose-50', 'text-rose-700', 'border-rose-200');
                        alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                    if (window.showToast) {
                        window.showToast(errorMsg.replace(/<[^>]*>?/gm, ' '), 'error');
                    }
                } else {
                    const newEventData = result.data || result;
                    newEventData.latitude = parseFloat(newEventData.latitude);
                    newEventData.longitude = parseFloat(newEventData.longitude);

                    window.closeCreateModal();

                    this.events.unshift(newEventData);
                    this.applyFilters();

                    if (this.map && !isNaN(newEventData.latitude) && !isNaN(newEventData.longitude)) {
                        this.map.flyTo([newEventData.latitude, newEventData.longitude], 16, {
                            animate: true,
                            duration: 1.2
                        });
                    }

                    setTimeout(() => {
                        this.scrollToCard(newEventData.id);
                        if (this.eventMarkers[newEventData.id]) {
                            this.eventMarkers[newEventData.id].openPopup();
                        }
                    }, 500);

                    if (window.showToast) {
                        window.showToast(result.message || 'Kirlilik noktası bildirildi ve ilk gönüllü oldunuz!', 'success');
                    }
                }
            } catch (err) {
                console.error('İlan oluşturma hatası:', err);
                if (alertBox) {
                    alertBox.innerText = 'Sunucuya bağlanırken bir hata oluştu.';
                    alertBox.classList.remove('hidden');
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5"></i> İlanı Başlat`;
                    if (window.lucide) lucide.createIcons();
                }
            }
        });

        const btnGps = document.getElementById('btnGetGpsLocation');
        if (btnGps) {
            btnGps.addEventListener('click', () => {
                if (!navigator.geolocation) {
                    alert('Tarayıcınız konum servisini desteklemiyor.');
                    return;
                }

                btnGps.innerHTML = `<i data-lucide="loader-2" class="w-3 h-3 text-white animate-spin"></i> <span class="whitespace-nowrap">Alınıyor...</span>`;
                if (window.lucide) lucide.createIcons();

                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        const lat = pos.coords.latitude;
                        const lng = pos.coords.longitude;
                        this.setModalLocation(lat, lng);
                        btnGps.innerHTML = `<i data-lucide="check" class="w-3 h-3 text-white"></i> <span class="whitespace-nowrap">Alındı!</span>`;
                        if (window.lucide) lucide.createIcons();
                        setTimeout(() => {
                            btnGps.innerHTML = `<i data-lucide="navigation" class="w-3 h-3 text-white"></i> <span class="whitespace-nowrap">Konumumu Al</span>`;
                            if (window.lucide) lucide.createIcons();
                        }, 2000);
                    },
                    (err) => {
                        console.warn('GPS Hatası:', err);
                        alert('Konum alınamadı. Lütfen tarayıcı izinlerinizi kontrol edin veya haritaya tıklayarak seçin.');
                        btnGps.innerHTML = `<i data-lucide="navigation" class="w-3 h-3 text-white"></i> <span class="whitespace-nowrap">Konumumu Al</span>`;
                        if (window.lucide) lucide.createIcons();
                    },
                    { enableHighAccuracy: true, timeout: 8000 }
                );
            });
        }
    },

    // 11. MODAL İÇİNDEKİ MİNİ HARİTA (SEÇİM HARİTASI)
    initModalPickerMap: function () {
        const pickerContainer = document.getElementById('modalPickerMap');
        if (!pickerContainer) return;

        const inputLat = document.getElementById('inputLatitude');
        const inputLng = document.getElementById('inputLongitude');
        const initialLat = inputLat ? parseFloat(inputLat.value) : this.campusCenter[0];
        const initialLng = inputLng ? parseFloat(inputLng.value) : this.campusCenter[1];

        if (!this.modalMap) {
            this.modalMap = L.map('modalPickerMap', {
                zoomControl: true
            }).setView([initialLat, initialLng], 16);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '© OpenStreetMap'
            }).addTo(this.modalMap);

            const pinIcon = L.divIcon({
                className: 'modal-pin',
                html: `<div class="w-8 h-8 rounded-full bg-rose-600 border-2 border-white shadow-xl text-white flex items-center justify-center animate-bounce"><i data-lucide="map-pin" class="w-4 h-4"></i></div>`,
                iconSize: [32, 32],
                iconAnchor: [16, 32]
            });

            this.modalMarker = L.marker([initialLat, initialLng], {
                icon: pinIcon,
                draggable: true
            }).addTo(this.modalMap);

            this.modalMarker.on('dragend', (e) => {
                const pos = e.target.getLatLng();
                this.updateCoordinateInputs(pos.lat, pos.lng);
            });

            this.modalMap.on('click', (e) => {
                this.setModalLocation(e.latlng.lat, e.latlng.lng);
            });
        } else {
            this.modalMap.invalidateSize();
            this.setModalLocation(initialLat, initialLng);
        }

        if (window.lucide) lucide.createIcons();
    },

    setModalLocation: function (lat, lng) {
        if (this.modalMarker) {
            this.modalMarker.setLatLng([lat, lng]);
        }
        if (this.modalMap) {
            this.modalMap.panTo([lat, lng]);
        }
        this.updateCoordinateInputs(lat, lng);
    },

    updateCoordinateInputs: function (lat, lng) {
        const inputLat = document.getElementById('inputLatitude');
        const inputLng = document.getElementById('inputLongitude');
        const badgeLat = document.getElementById('displayLatitude');
        const badgeLng = document.getElementById('displayLongitude');

        const latFixed = Number(lat).toFixed(6);
        const lngFixed = Number(lng).toFixed(6);

        if (inputLat) inputLat.value = latFixed;
        if (inputLng) inputLng.value = lngFixed;
        if (badgeLat) badgeLat.innerText = latFixed;
        if (badgeLng) badgeLng.innerText = lngFixed;
    },

    // 12. FOTOĞRAF SÜRÜKLE-BIRAK, MOBİL KAMERA & ÖNİZLEME (ÖNCESİ)
    setupPhotoUpload: function () {
        const dropZone = document.getElementById('photoDropZone');
        const fileInput = document.getElementById('photoFileInput');
        const cameraInput = document.getElementById('photoCameraInput');
        const previewImg = document.getElementById('photoPreviewImage');
        const previewContainer = document.getElementById('photoPreviewContainer');
        const removeBtn = document.getElementById('btnRemovePhoto');
        const retakeBtn = document.getElementById('btnRetakePhoto');
        const btnCamera = document.getElementById('btnPhotoCamera');
        const btnGallery = document.getElementById('btnPhotoGallery');

        if (!dropZone || !fileInput) return;

        // Kamera Butonu: Mobil cihazda anında kamerayı açar
        if (btnCamera && cameraInput) {
            btnCamera.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        // Galeri Butonu: Fotoğraf albümü / dosya seçiciyi açar
        if (btnGallery) {
            btnGallery.addEventListener('click', (e) => {
                e.stopPropagation();
                fileInput.click();
            });
        }

        // Yeniden Çek Butonu
        if (retakeBtn && cameraInput) {
            retakeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        // Kamera Girişi Dinleyicisi
        if (cameraInput) {
            cameraInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    const file = e.target.files[0];
                    if (fileInput) {
                        try {
                            const dt = new DataTransfer();
                            dt.items.add(file);
                            fileInput.files = dt.files;
                        } catch (err) {
                            console.warn('DataTransfer not available:', err);
                        }
                    }
                    this.handleFileSelected(file);
                }
            });
        }

        ['dragenter', 'dragover'].forEach(event => {
            dropZone.addEventListener(event, (e) => {
                e.preventDefault();
                dropZone.classList.add('border-emerald-500', 'bg-emerald-50/70');
            });
        });

        ['dragleave', 'drop'].forEach(event => {
            dropZone.addEventListener(event, (e) => {
                e.preventDefault();
                dropZone.classList.remove('border-emerald-500', 'bg-emerald-50/70');
            });
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files && files.length > 0) {
                fileInput.files = files;
                this.handleFileSelected(files[0]);
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                this.handleFileSelected(e.target.files[0]);
            }
        });

        if (removeBtn) {
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.resetPhotoPreview();
            });
        }

        dropZone.addEventListener('click', (e) => {
            if (e.target.closest('#btnPhotoCamera') || 
                e.target.closest('#btnPhotoGallery') || 
                e.target.closest('#photoPreviewContainer')) {
                return;
            }
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
            if (isMobile && cameraInput) {
                cameraInput.click();
            } else {
                fileInput.click();
            }
        });
    },

    handleFileSelected: function (file) {
        if (!file) return;
        const previewImg = document.getElementById('photoPreviewImage');
        const previewContainer = document.getElementById('photoPreviewContainer');
        const dropPrompt = document.getElementById('photoDropPrompt');
        const fileInput = document.getElementById('photoFileInput');

        const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|bmp)$/i.test(file.name || '');
        if (!isImage) {
            if (window.showToast) window.showToast('Lütfen geçerli bir resim dosyası seçiniz (.jpg, .png veya .webp).', 'error');
            else alert('Lütfen geçerli bir resim dosyası seçiniz.');
            this.resetPhotoPreview();
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            if (window.showToast) window.showToast('Fotoğraf boyutu 15 MB sınırını aşıyor.', 'error');
            else alert('Fotoğraf boyutu 15 MB sınırını aşıyor.');
            this.resetPhotoPreview();
            return;
        }

        try {
            if (previewImg) {
                if (previewImg._blobUrl) {
                    URL.revokeObjectURL(previewImg._blobUrl);
                }
                const blobUrl = URL.createObjectURL(file);
                previewImg._blobUrl = blobUrl;
                previewImg.src = blobUrl;
            }
            if (previewContainer) previewContainer.classList.remove('hidden');
            if (dropPrompt) dropPrompt.classList.add('hidden');
            if (fileInput) fileInput.classList.add('pointer-events-none');
            if (window.lucide) lucide.createIcons();
        } catch (err) {
            console.error('Önizleme hatası:', err);
        }
    },

    resetPhotoPreview: function () {
        const fileInput = document.getElementById('photoFileInput');
        const cameraInput = document.getElementById('photoCameraInput');
        const previewImg = document.getElementById('photoPreviewImage');
        const previewContainer = document.getElementById('photoPreviewContainer');
        const dropPrompt = document.getElementById('photoDropPrompt');

        if (fileInput) {
            fileInput.value = '';
            fileInput.classList.remove('pointer-events-none');
        }
        if (cameraInput) {
            cameraInput.value = '';
        }
        if (previewImg) {
            if (previewImg._blobUrl) {
                URL.revokeObjectURL(previewImg._blobUrl);
                previewImg._blobUrl = null;
            }
            previewImg.src = '';
        }
        if (previewContainer) previewContainer.classList.add('hidden');
        if (dropPrompt) dropPrompt.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
    },

    // 12.B İLAN AÇARKEN İSTEĞE BAĞLI SONRASI FOTOĞRAFI YÜKLEME
    setupCreateAfterPhotoUpload: function () {
        const dropZone = document.getElementById('createAfterPhotoDropZone');
        const fileInput = document.getElementById('createAfterPhotoFileInput');
        const cameraInput = document.getElementById('createAfterCameraFileInput');
        const previewImg = document.getElementById('createAfterPhotoPreviewImage');
        const previewContainer = document.getElementById('createAfterPhotoPreviewContainer');
        const removeBtn = document.getElementById('btnRemoveCreateAfterPhoto');
        const retakeBtn = document.getElementById('btnRetakeCreateAfterPhoto');
        const btnCamera = document.getElementById('btnCreateAfterPhotoCamera');
        const btnGallery = document.getElementById('btnCreateAfterPhotoGallery');

        if (!dropZone || !fileInput) return;

        // Kamera Butonu
        if (btnCamera && cameraInput) {
            btnCamera.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        // Galeri Butonu
        if (btnGallery) {
            btnGallery.addEventListener('click', (e) => {
                e.stopPropagation();
                fileInput.click();
            });
        }

        // Yeniden Çek Butonu
        if (retakeBtn && cameraInput) {
            retakeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                cameraInput.click();
            });
        }

        // Kamera Girişi Dinleyicisi
        if (cameraInput) {
            cameraInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    const file = e.target.files[0];
                    if (fileInput) {
                        try {
                            const dt = new DataTransfer();
                            dt.items.add(file);
                            fileInput.files = dt.files;
                        } catch (err) {
                            console.warn('DataTransfer not available:', err);
                        }
                    }
                    this.handleCreateAfterFileSelected(file);
                }
            });
        }

        ['dragenter', 'dragover'].forEach(event => {
            dropZone.addEventListener(event, (e) => {
                e.preventDefault();
                dropZone.classList.add('border-emerald-500', 'bg-emerald-50/70');
            });
        });

        ['dragleave', 'drop'].forEach(event => {
            dropZone.addEventListener(event, (e) => {
                e.preventDefault();
                dropZone.classList.remove('border-emerald-500', 'bg-emerald-50/70');
            });
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files && files.length > 0) {
                fileInput.files = files;
                this.handleCreateAfterFileSelected(files[0]);
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                this.handleCreateAfterFileSelected(e.target.files[0]);
            }
        });

        if (removeBtn) {
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.resetCreateAfterPhotoPreview();
            });
        }

        dropZone.addEventListener('click', (e) => {
            if (e.target.closest('#btnCreateAfterPhotoCamera') || 
                e.target.closest('#btnCreateAfterPhotoGallery') || 
                e.target.closest('#createAfterPhotoPreviewContainer')) {
                return;
            }
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
            if (isMobile && cameraInput) {
                cameraInput.click();
            } else {
                fileInput.click();
            }
        });
    },

    handleCreateAfterFileSelected: function (file) {
        if (!file) return;
        const previewImg = document.getElementById('createAfterPhotoPreviewImage');
        const previewContainer = document.getElementById('createAfterPhotoPreviewContainer');
        const dropPrompt = document.getElementById('createAfterPhotoDropPrompt');
        const fileInput = document.getElementById('createAfterPhotoFileInput');

        const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|bmp)$/i.test(file.name || '');
        if (!isImage) {
            if (window.showToast) window.showToast('Lütfen geçerli bir resim dosyası seçiniz (.jpg, .png veya .webp).', 'error');
            this.resetCreateAfterPhotoPreview();
            return;
        }

        if (file.size > 15 * 1024 * 1024) {
            if (window.showToast) window.showToast('Fotoğraf boyutu 15 MB sınırını aşıyor.', 'error');
            this.resetCreateAfterPhotoPreview();
            return;
        }

        try {
            if (previewImg) {
                if (previewImg._blobUrl) {
                    URL.revokeObjectURL(previewImg._blobUrl);
                }
                const blobUrl = URL.createObjectURL(file);
                previewImg._blobUrl = blobUrl;
                previewImg.src = blobUrl;
            }
            if (previewContainer) previewContainer.classList.remove('hidden');
            if (dropPrompt) dropPrompt.classList.add('hidden');
            if (fileInput) fileInput.classList.add('pointer-events-none');
            if (window.lucide) lucide.createIcons();
        } catch (err) {
            console.error('Sonrası önizleme hatası:', err);
        }
    },

    resetCreateAfterPhotoPreview: function () {
        const fileInput = document.getElementById('createAfterPhotoFileInput');
        const cameraInput = document.getElementById('createAfterCameraFileInput');
        const previewImg = document.getElementById('createAfterPhotoPreviewImage');
        const previewContainer = document.getElementById('createAfterPhotoPreviewContainer');
        const dropPrompt = document.getElementById('createAfterPhotoDropPrompt');

        if (fileInput) {
            fileInput.value = '';
            fileInput.classList.remove('pointer-events-none');
        }
        if (cameraInput) {
            cameraInput.value = '';
        }
        if (previewImg) {
            if (previewImg._blobUrl) {
                URL.revokeObjectURL(previewImg._blobUrl);
                previewImg._blobUrl = null;
            }
            previewImg.src = '';
        }
        if (previewContainer) previewContainer.classList.add('hidden');
        if (dropPrompt) dropPrompt.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
    },

    // 13. GEREKLİ KİŞİ SAYISI (+ / -) SAYAÇ BİLEŞENİ
    setupVolunteerCounter: function () {
        const input = document.getElementById('inputRequiredVolunteers');
        const btnMinus = document.getElementById('btnVolunteerMinus');
        const btnPlus = document.getElementById('btnVolunteerPlus');
        const display = document.getElementById('displayVolunteerCount');

        if (!input) return;

        const updateVal = (val) => {
            let num = parseInt(val, 10);
            if (isNaN(num)) num = 5;
            if (num < 1) num = 1;
            if (num > 50) num = 50;

            input.value = num;
            if (display) display.innerText = num + ' Kişi';
        };

        if (btnMinus) {
            btnMinus.addEventListener('click', () => {
                updateVal(parseInt(input.value || 5, 10) - 1);
            });
        }

        if (btnPlus) {
            btnPlus.addEventListener('click', () => {
                updateVal(parseInt(input.value || 5, 10) + 1);
            });
        }

        input.addEventListener('input', () => {
            updateVal(input.value);
        });
    },

    // 14. YARDIMCI METOTLAR (HARİTA & KART ETKİLEŞİMİ)
    highlightCard: function (eventId) {
        const card = document.getElementById('event-card-' + eventId);
        if (!card) return;

        // Mobilde eğer kartlar sekmesi gizliyse, otomatik olarak kartlar sekmesine geçir
        const cardsTabBtn = document.getElementById('tabBtnCards');
        if (cardsTabBtn && window.innerWidth < 768) {
            cardsTabBtn.click();
        }

        // Önceki tüm vurgulamaları temizle
        document.querySelectorAll('.highlighted-event-card').forEach(el => {
            el.classList.remove(
                'highlighted-event-card', 
                'ring-4', 
                'ring-emerald-500', 
                'ring-offset-2', 
                'dark:ring-offset-slate-900', 
                '!border-emerald-500', 
                'shadow-2xl', 
                'shadow-emerald-500/30'
            );
        });

        // Kartı sağdaki listede ortala
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Kartın etrafını parlak yeşil çerçeve ve gölge ile sar
        card.classList.add(
            'highlighted-event-card', 
            'ring-4', 
            'ring-emerald-500', 
            'ring-offset-2', 
            'dark:ring-offset-slate-900', 
            '!border-emerald-500', 
            'shadow-2xl', 
            'shadow-emerald-500/30'
        );

        // 3.5 saniye sonra vurguyu kaldır
        clearTimeout(card._highlightTimeout);
        card._highlightTimeout = setTimeout(() => {
            card.classList.remove(
                'highlighted-event-card', 
                'ring-4', 
                'ring-emerald-500', 
                'ring-offset-2', 
                'dark:ring-offset-slate-900', 
                '!border-emerald-500', 
                'shadow-2xl', 
                'shadow-emerald-500/30'
            );
        }, 3500);
    },

    scrollToCard: function (eventId) {
        this.highlightCard(eventId);
    },

    onCardHover: function (eventId, isHovering) {
        const marker = this.eventMarkers ? this.eventMarkers[eventId] : null;
        if (!marker) return;
        const iconEl = marker.getElement();
        if (iconEl) {
            if (isHovering) {
                iconEl.style.transition = 'transform 0.2s ease';
                iconEl.style.transform += ' scale(1.25)';
                iconEl.style.zIndex = '1000';
            } else {
                iconEl.style.transform = iconEl.style.transform.replace(' scale(1.25)', '');
                iconEl.style.zIndex = '';
            }
        }
    },

    updateStatsCounters: function (events) {
        const openCount = events.filter(e => !e.isQuotaFull && e.status === 0).length;
        const totalCount = events.length;

        const openBadge = document.getElementById('statOpenCount');
        if (openBadge) openBadge.innerText = openCount;

        const totalBadge = document.getElementById('statTotalCount');
        if (totalBadge) totalBadge.innerText = totalCount;
    },

    escapeHtml: function (str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
};

// Sayfa yüklendiğinde başlat
document.addEventListener('DOMContentLoaded', () => {
    KampusImeceApp.init();
});
