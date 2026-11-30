import type { LanguageCode } from '../engine/types';

export type GuideQuickAction =
  | 'try-primary-slant'
  | 'try-large-grid'
  | 'try-clock'
  | 'try-split-2'
  | 'try-ruler'
  | 'open-classroom';

type TabKey = 'basics' | 'desktop' | 'primary' | 'classroom';

interface GuideCardItem {
  badge: string;
  title: string;
  desc: string;
  action?: GuideQuickAction;
  actionLabel?: string;
}

interface GuideLocaleContent {
  headerTitle: string;
  headerSub: string;
  printBtn: string;
  footerSupport: string;
  tabs: Record<TabKey, string>;
  cards: Record<TabKey, GuideCardItem[]>;
}

export const GUIDE_CONTENT: Record<LanguageCode, GuideLocaleContent> = {
  ro: {
    headerTitle: 'Ghidul Profesorului — OpenNode Smartboard',
    headerSub: 'IPÎ Liceul Teoretic „ORIZONT” • Manual rapid interactiv',
    printBtn: '🖨️ Ghid A4 (Imprimare)',
    footerSupport: 'Suport IT Orizont: help.orizont.md • Lecțiile se salvează automat la fiecare linie.',
    tabs: {
      basics: '🖐️ Scriere & Gesturi',
      desktop: '🖥️ Peste PowerPoint / Ecran',
      primary: '📓 Caiete & Instrumente',
      classroom: '🎓 Google Classroom & PDF',
    },
    cards: {
      basics: [
        {
          badge: '1 Deget / Stylus',
          title: 'Scriere caligrafică fără întârziere',
          desc: 'Atingeți „Creion” pentru a scrie imediat. Atingeți a doua oară pe „Creion” pentru a schimba culoarea cretei sau grosimea liniei.',
        },
        {
          badge: '🖐️ Ștergere cu palma',
          title: 'Ștergeți ca pe o tablă clasică',
          desc: 'Nu trebuie să căutați butonul Radieră! Puneți palma sau pumnul direct pe tablă pentru a șterge instantaneu greșelile.',
        },
        {
          badge: '2 Degete & Ergonomie',
          title: 'Zoom, mutare și schimbarea părții (⇄)',
          desc: 'Folosiți 2 degete pentru a mări sau muta tabla. Apăsați butonul „⇄” de jos pentru a muta meniul pe partea stângă sau dreaptă.',
        },
      ],
      desktop: [
        {
          badge: 'Pasul 1 • Ecran',
          title: 'Treceți peste Windows / PowerPoint',
          desc: 'Apăsați butonul „Ecran” din stânga-jos. Tabla se transformă într-o bară plutitoare deasupra prezentării PowerPoint, browserului sau videoclipului.',
        },
        {
          badge: 'Pasul 2 • Cursor ↔ Creion',
          title: 'Controlați aplicația sau adnotați pe loc',
          desc: 'În modul „Cursor” dați clic normal în PowerPoint sau Chrome. Apăsați „Creion” pentru a sublinia și explica direct peste ecranul viu.',
        },
        {
          badge: 'Pasul 3 • ✂️ Decupare',
          title: 'Decupați o problemă direct pe tablă',
          desc: 'Apăsați „Decupare”, încadrați cu degetul un exercițiu sau grafic din manualul deschis pe ecran, iar imaginea apare pe o pagină nouă de tablă!',
        },
      ],
      primary: [
        {
          badge: 'Clasele Primare 1–4',
          title: 'Caiet Tip I (65°), Tip II și Pătrățele Mari',
          desc: 'Apăsați „Caiet” jos pentru liniatură oblică 65°, pătrățele mari de clasa I, portativ muzical, „Caiet școlar” alb cu câmp roșu și „Linii clare”.',
          action: 'try-primary-slant',
          actionLabel: 'Activează Caiet Tip I (65°) →',
        },
        {
          badge: 'Șabloane 1-Clic',
          title: 'Căsuța numerelor, Ceas, Axa 0–20',
          desc: 'Șabloanele rămân blocate pe pagină: elevii scriu înăuntru și șterg cu palma fără ca ceasul sau căsuța să dispară!',
          action: 'try-clock',
          actionLabel: 'Pune Ceasul didactic →',
        },
        {
          badge: '2–3 Elevi & Geometrie',
          title: 'Împărțirea tablei și Riglă magnetică',
          desc: 'Din „Instrumente” împărțiți tabla în 2 sau 3 coloane independente pentru elevi, sau folosiți Rigla magnetică, Raportorul, Compasul și Cronometrul.',
          action: 'try-split-2',
          actionLabel: 'Împarte tabla (2 Elevi) →',
        },
      ],
      classroom: [
        {
          badge: '1 Clic • Fără cont',
          title: 'Salvare PDF & Deschidere Classroom',
          desc: 'Apăsați butonul galben „Classroom”: lecția se salvează ca PDF (cu opțiune de fundal alb pentru citire/imprimare) și se deschide classroom.google.com.',
          action: 'open-classroom',
          actionLabel: 'Deschide fereastra Classroom →',
        },
        {
          badge: '🔒 Protecție 45 min',
          title: 'Publicare directă sigură pe tabla comună',
          desc: 'Dacă vă conectați cu @orizont.md, sesiunea stă doar în memoria RAM și se deconectează automat după 45 min sau la închidere.',
        },
        {
          badge: 'Manuale PDF',
          title: 'Scrieți peste cărți PDF fără a le șterge',
          desc: 'Din „Meniu → Deschide PDF” încărcați fișa de lucru. La ștergerea cu palma sau glisarea radierei, pagina PDF rămâne intactă!',
        },
      ],
    },
  },
  ru: {
    headerTitle: 'Руководство учителя — OpenNode Smartboard',
    headerSub: 'IPÎ Теоретический лицей «ORIZONT» • Быстрая интерактивная инструкция',
    printBtn: '🖨️ Памятка A4 (Печать)',
    footerSupport: 'IT-поддержка Orizont: help.orizont.md • Автосохранение работает после каждого штриха.',
    tabs: {
      basics: '🖐️ Письмо и жесты',
      desktop: '🖥️ Поверх PowerPoint / Экрана',
      primary: '📓 Тетради и инструменты',
      classroom: '🎓 Google Classroom и PDF',
    },
    cards: {
      basics: [
        {
          badge: '1 палец / Стилус',
          title: 'Плавное каллиграфическое письмо',
          desc: 'Пишите сразу пальцем или стилусом. Повторное нажатие на «Ручка» открывает выбор цвета мела/чернил и толщины линии.',
        },
        {
          badge: '🖐️ Стирание ладонью',
          title: 'Стирайте ладонью как на обычной доске',
          desc: 'Не нужно искать кнопку ластика! Просто приложите ладонь или кулак к экрану — программа сама переключится в широкий ластик.',
        },
        {
          badge: '2 пальца и кнопка ⇄',
          title: 'Масштаб и смена стороны панели',
          desc: 'Двумя пальцами двигайте и увеличивайте холст. Кнопка «⇄» меняет расположение панелей под левую или правую руку учителя.',
        },
      ],
      desktop: [
        {
          badge: 'Шаг 1 • Экран',
          title: 'Выход поверх презентаций и браузера',
          desc: 'Нажмите «Экран» слева внизу. Доска свернётся в компактную плавающую панель поверх PowerPoint, YouTube, браузера или учебника.',
        },
        {
          badge: 'Шаг 2 • Курсор ↔ Ручка',
          title: 'Управляйте слайдами и рисуйте поверх них',
          desc: 'Режим «Курсор» позволяет обычно листать презентацию. Нажмите «Ручка», чтобы сразу обводить формулы и писать поверх живого экрана.',
        },
        {
          badge: 'Шаг 3 • ✂️ Ножницы',
          title: 'Вырезка задачи с экрана прямо на доску',
          desc: 'Нажмите «Ножницы», обведите пальцем задачу или график из открытого учебника — снимок мгновенно перенесётся на чистый лист доски!',
        },
      ],
      primary: [
        {
          badge: 'Начальная школа 1–4 кл.',
          title: 'Косая линейка (65°), крупная клетка и ноты',
          desc: 'Кнопка «Тетрадь» открывает прописи 1–2 класса (65°), крупную клетку, нотный стан, белый лист с красными полями и переключатель «Яркие линии».',
          action: 'try-primary-slant',
          actionLabel: 'Включить косую линейку 65° →',
        },
        {
          badge: 'Шаблоны в 1 клик',
          title: 'Состав числа, Учебные часы, Луч 0–20',
          desc: 'Шаблон закрепляется на странице: вызывайте учеников к доске по очереди — ладонь и очистка листа стирают только ответы, не трогая шаблон!',
          action: 'try-clock',
          actionLabel: 'Поставить учебные часы →',
        },
        {
          badge: '2–3 ученика и Геометрия',
          title: 'Разделение доски и магнитная линейка',
          desc: 'В «Инструментах» разделите доску на 2 или 3 независимые зоны для учеников или включите линейку (перо само прилипает к краю!), транспортир, циркуль и таймер.',
          action: 'try-split-2',
          actionLabel: 'Разделить на 2 учеников →',
        },
      ],
      classroom: [
        {
          badge: 'В 1 клик • Без входа',
          title: 'Сохранить PDF и открыть Classroom',
          desc: 'Нажмите «Classroom»: конспект сохранится в векторный PDF (с белым фоном для удобного чтения дома) и сразу откроется classroom.google.com.',
          action: 'open-classroom',
          actionLabel: 'Открыть окно Classroom →',
        },
        {
          badge: '🔒 Защита 45 минут',
          title: 'Безопасность аккаунта на общей доске',
          desc: 'При прямой публикации через @orizont.md доступ хранится строго в оперативной памяти (RAM) и автоматически закрывается через 45 минут.',
        },
        {
          badge: 'Импорт PDF-книг',
          title: 'Работа поверх многостраничных PDF',
          desc: 'Через «Меню → Открыть PDF» загрузите рабочую тетрадь. При стирании ладонью или очистке слайда страницы учебника не стираются!',
        },
      ],
    },
  },
  en: {
    headerTitle: 'Teacher Quick Guide — OpenNode Smartboard',
    headerSub: 'IPÎ “ORIZONT” Theoretical Lyceum • Interactive Classroom Manual',
    printBtn: '🖨️ Printable A4 Sheet',
    footerSupport: 'Orizont IT Helpdesk: help.orizont.md • Crash-safe autosave runs after every stroke.',
    tabs: {
      basics: '🖐️ Writing & Gestures',
      desktop: '🖥️ Desktop / PowerPoint',
      primary: '📓 Notebooks & Tools',
      classroom: '🎓 Google Classroom & PDF',
    },
    cards: {
      basics: [
        {
          badge: '1 Finger / Stylus',
          title: 'Zero-latency calligraphic ink',
          desc: 'Write immediately with a stylus or finger. Tap “Pen” a second time to pick chalk/ink colors and stroke thickness.',
        },
        {
          badge: '🖐️ Palm Erase',
          title: 'Wipe naturally with your palm',
          desc: 'No need to tap the Eraser icon—place your palm or fist flat on the panel to wipe mistakes just like a real chalkboard.',
        },
        {
          badge: '2 Fingers & Swap (⇄)',
          title: 'Pinch-zoom & left/right dock swap',
          desc: 'Use two fingers to pan and zoom. Tap “⇄” on the bottom bar to flip toolbars toward whichever side of the board you stand on.',
        },
      ],
      desktop: [
        {
          badge: 'Step 1 • Desktop',
          title: 'Float above PowerPoint & Chrome',
          desc: 'Tap “Desktop” on the bottom-left. OpenNode shrinks into a floating toolbar pill on top of slides, browsers, or videos.',
        },
        {
          badge: 'Step 2 • Cursor ↔ Pen',
          title: 'Click apps or annotate live screen',
          desc: 'Use “Cursor” to click and advance slides normally. Tap “Pen” to draw and highlight directly over any open window.',
        },
        {
          badge: 'Step 3 • ✂️ Snip',
          title: 'Crop any problem onto the board',
          desc: 'Tap “Snip”, drag across an exercise or diagram on screen, and it lands straight onto a new chalkboard page ready to solve!',
        },
      ],
      primary: [
        {
          badge: 'Primary Grades 1–4',
          title: '65° Slanted Cursive, Large Grid & Staff',
          desc: 'Tap “Notebook” for 1st-grade 65° slant lines, large math squares, 4-line English, music staves, red margins, and high-visibility bold lines.',
          action: 'try-primary-slant',
          actionLabel: 'Try 1st-Grade Slant (65°) →',
        },
        {
          badge: '1-Tap Worksheets',
          title: 'Number House, Clock Dial & Number Lines',
          desc: 'Templates lock automatically: students write inside and palm-erase their answers without erasing the template!',
          action: 'try-clock',
          actionLabel: 'Insert Clock Dial →',
        },
        {
          badge: '2–3 Students & Geometry',
          title: 'Split-Board & Magnetic Ruler',
          desc: 'Open “Tools” to split the board into 2 or 3 isolated student zones, or use the magnetic straight-edge Ruler, Protractor, Compass, and Timer.',
          action: 'try-split-2',
          actionLabel: 'Split for 2 Students →',
        },
      ],
      classroom: [
        {
          badge: '1 Tap • Zero Setup',
          title: 'Save PDF & Open Google Classroom',
          desc: 'Tap “Classroom” to export crisp vector PDF notes (with optional print-friendly white background) and launch classroom.google.com.',
          action: 'open-classroom',
          actionLabel: 'Open Classroom Modal →',
        },
        {
          badge: '🔒 45-Min Guard',
          title: 'Shared classroom board privacy',
          desc: 'Direct @orizont.md Google sign-in lives strictly in RAM and auto-expires after 45 minutes or when closing the app.',
        },
        {
          badge: 'PDF Textbooks',
          title: 'Annotate PDF pages safely',
          desc: 'Use “Menu → Import PDF” to load worksheets. Palm-erase and slide-to-clear remove only ink while keeping PDF slides intact!',
        },
      ],
    },
  },
  tr: {
    headerTitle: 'Öğretmen Kullanım Rehberi — OpenNode',
    headerSub: 'IPÎ “ORIZONT” Teorik Lisesi • Hızlı Etkileşimli Kılavuz',
    printBtn: '🖨️ A4 Yazdırılabilir Rehber',
    footerSupport: 'Orizont BT Destek: help.orizont.md • Her çizgiden sonra otomatik kayıt yapılır.',
    tabs: {
      basics: '🖐️ Yazma & Hareketler',
      desktop: '🖥️ Masaüstü / PowerPoint',
      primary: '📓 Defterler & Araçlar',
      classroom: '🎓 Google Classroom & PDF',
    },
    cards: {
      basics: [
        {
          badge: '1 Parmak / Kalem',
          title: 'Gecikmesiz akıcı yazı',
          desc: 'Kalem veya parmakla anında yazın. Renk ve çizgi kalınlığını değiştirmek için “Kalem” düğmesine tekrar докунун.',
        },
        {
          badge: '🖐️ Avuç İçi Silги',
          title: 'Avuç içi veya yumrukla doğal silme',
          desc: 'Silgi düğmesini aramaya gerek yok; elinizin içini tahtaya koyarak gerçek kara tahta gibi anında silebilirsiniz.',
        },
        {
          badge: '2 Parmak & Yön (⇄)',
          title: 'Yakınlaştırma ve panel yönü değiştirme',
          desc: 'İki parmakla kaydırıp yakınlaştırın. Alt menüyü durduğunuz tarafa almak için “⇄” düğmesine dokunun.',
        },
      ],
      desktop: [
        {
          badge: 'Adım 1 • Masaüstü',
          title: 'PowerPoint ve tarayıcı üzerinde çalışın',
          desc: 'Sol alttaki “Masaüstü” düğmesine basın. Program kapanmaz; sunum veya videonun üzerinde yüzen küçük bir çubuğa dönüşür.',
        },
        {
          badge: 'Adım 2 • İmleç ↔ Kalem',
          title: 'Slaytları yönetin veya üzerine çizin',
          desc: '“İmleç” ile normal tıklama yapın, “Kalem” ile canlı ekranın tam üzerine notlar alın.',
        },
        {
          badge: 'Adım 3 • ✂️ Kırp',
          title: 'Soruyu ekrandan kesip tahtaya alın',
          desc: '“Kırp” düğmesiyle kitaptaki bir soruyu seçin; görüntü anında yeni bir tahta sayfasına aktarılır!',
        },
      ],
      primary: [
        {
          badge: 'İlkokul 1–4. Sınıf',
          title: '65° Eğik Yazı, Büyük Kareli ve Porte',
          desc: '“Defter” menüsünden 1. sınıf 65° eğik kılavuz, büyük kareli matematik, müzik portesi, kırmızı kenar çizgisi ve belirgin çizgileri seçin.',
          action: 'try-primary-slant',
          actionLabel: '65° Eğik Defteri Aç →',
        },
        {
          badge: '1 Tık Şablonlar',
          title: 'Sayı Evi, Öğretim Saati, Sayı Doğrusu',
          desc: 'Şablonlar sayfaya kilitlenir: öğrenciler içine yazıp avuçla sildiğinde saat veya tablo silinmez!',
          action: 'try-clock',
          actionLabel: 'Öğretim Saatini Ekle →',
        },
        {
          badge: '2–3 Öğrenci & Geometri',
          title: 'Tahtayı Bölme ve Mıknatıslı Cetvel',
          desc: '“Araçlar” içinden tahtayı 2 veya 3 öğrenciye bölün ya da mıknatıslı Cetvel, İletki, Pergel ve Zamanlayıcıyı açın.',
          action: 'try-split-2',
          actionLabel: '2 Öğrenci Modunu Aç →',
        },
      ],
      classroom: [
        {
          badge: '1 Tık • Kurulumsuz',
          title: 'PDF Kaydet & Classroom Aç',
          desc: '“Classroom” düğmesi ders notunu beyaz arka planlı okunaklı PDF olarak kaydeder ve tarayıcıda classroom.google.com sayfasını açar.',
          action: 'open-classroom',
          actionLabel: 'Classroom Penceresini Aç →',
        },
        {
          badge: '🔒 45 Dk Koruması',
          title: 'Ortak tahtada hesap güvenliği',
          desc: '@orizont.md oturumu diske kaydedilmez; yalnızca RAM üzerinde tutulur ve 45 dakika sonra otomatik kapanır.',
        },
        {
          badge: 'PDF Kitaplar',
          title: 'PDF sayfalarını silmeden üzerine yazın',
          desc: '“Menü → PDF Aç” ile ders kitabını yükleyin. Sayfayı temizlediğinizde yalnızca mürekkep silinir, kitap sayfası korunur!',
        },
      ],
    },
  },
};

export function openTeacherGuideModal(
  container: HTMLElement,
  initialLang: LanguageCode,
  onLangChange: (lang: LanguageCode) => void,
  onTriggerAction: (action: GuideQuickAction) => void,
): void {
  const existing = container.querySelector('.guide-modal-backdrop');
  if (existing) {
    existing.remove();
    return;
  }

  let lang: LanguageCode = initialLang;
  let activeTab: TabKey = 'basics';

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop guide-modal-backdrop';
  const close = () => backdrop.remove();
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target === backdrop) close();
  });

  function render(): void {
    const content = GUIDE_CONTENT[lang] ?? GUIDE_CONTENT.ro;
    const cards = content.cards[activeTab];

    backdrop.innerHTML = `
      <div class="guide-modal-card">
        <div class="guide-hero-header">
          <div style="display:flex;align-items:center;gap:14px;">
            <img src="/orizont-seal.png" alt="Orizont 1993" style="width:52px;height:52px;border-radius:50%;background:#fff;padding:3px;box-shadow:0 0 0 2px #ffd600;" />
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#ffd600;">
                ${content.headerSub}
              </div>
              <h2 style="margin:2px 0 0;font-size:20px;font-weight:800;font-family:Georgia,serif;">
                ${content.headerTitle}
              </h2>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            ${(['ro', 'ru', 'en', 'tr'] as LanguageCode[])
              .map(
                (code) => `
              <button data-glang="${code}" style="height:36px;padding:0 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.28);background:${lang === code ? '#ffd600' : 'rgba(255,255,255,0.1)'};color:${lang === code ? '#001d3d' : '#fff'};font-weight:800;font-size:12px;cursor:pointer;">
                ${code.toUpperCase()}
              </button>
            `,
              )
              .join('')}
            <button class="close-icon-btn" data-close style="margin-left:6px;">✕</button>
          </div>
        </div>

        <div class="guide-tabs-bar">
          ${(['basics', 'desktop', 'primary', 'classroom'] as TabKey[])
            .map(
              (tk) => `
            <button class="guide-tab-btn ${activeTab === tk ? 'active' : ''}" data-gtab="${tk}">
              ${content.tabs[tk]}
            </button>
          `,
            )
            .join('')}
        </div>

        <div class="guide-body">
          ${cards
            .map(
              (c) => `
            <div class="guide-step-card">
              <div>
                <div class="guide-step-badge">${c.badge}</div>
                <h4 class="guide-step-title">${c.title}</h4>
                <p class="guide-step-desc">${c.desc}</p>
              </div>
              ${
                c.action && c.actionLabel
                  ? `<button class="guide-try-btn" data-gaction="${c.action}">${c.actionLabel}</button>`
                  : ''
              }
            </div>
          `,
            )
            .join('')}
        </div>

        <div class="guide-footer">
          <span>🏛️ ${content.footerSupport}</span>
          <a href="/guide.html?lang=${lang}" target="_blank" rel="noopener" style="padding:7px 14px;border-radius:9px;background:#002b5b;color:#ffd600;text-decoration:none;font-weight:800;font-size:12px;">
            ${content.printBtn}
          </a>
        </div>
      </div>
    `;

    backdrop.querySelector('[data-close]')?.addEventListener('click', close);
    backdrop.querySelectorAll<HTMLButtonElement>('[data-glang]').forEach((b) => {
      b.addEventListener('click', () => {
        lang = b.dataset.glang as LanguageCode;
        onLangChange(lang);
        render();
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-gtab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.gtab as TabKey;
        render();
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-gaction]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.gaction as GuideQuickAction;
        close();
        onTriggerAction(act);
      });
    });
  }

  render();
  container.appendChild(backdrop);
}
