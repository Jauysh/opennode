import type { LanguageCode } from '../engine/types';

export interface TranslationSet {
  menu: string;
  desktopMode: string;
  boardMode: string;
  cursorMode: string;
  cropToBoard: string;
  select: string;
  pen: string;
  highlighter: string;
  eraser: string;
  shapes: string;
  text: string;
  magicBox: string;
  undo: string;
  redo: string;
  clearSlide: string;
  slideToClear: string;
  newPage: string;
  deletePage: string;
  backgrounds: string;
  bgChalkGreen: string;
  bgChalkDark: string;
  bgPaperWarm: string;
  bgWhite: string;
  gridNone: string;
  gridSquare: string;
  gridRuled: string;
  gridEnglish: string;
  gridAxes: string;
  importPdf: string;
  exportPdf: string;
  saveLesson: string;
  openLesson: string;
  classroomSend: string;
  classroomQuickDesc: string;
  classroomQuickBtn: string;
  classroomDirectTitle: string;
  classroomSignIn: string;
  classroomSignOut: string;
  classroomPublishBtn: string;
  classroomPublishedOk: string;
  classroomPrintFriendly: string;
  classroomAutoLogoutNote: string;
  splitBoard: string;
  splitOff: string;
  split2: string;
  split3: string;
  studentZone: string;
  ruler: string;
  protractor: string;
  compass: string;
  timer: string;
  spotlight: string;
  curtain: string;
  randomPicker: string;
  swapDockSide: string;
  enterTextPrompt: string;
  cropInstruction: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationSet> = {
  ro: {
    menu: 'Meniu',
    desktopMode: 'Ecran',
    boardMode: 'Tablă',
    cursorMode: 'Cursor',
    cropToBoard: 'Decupare',
    select: 'Selectare',
    pen: 'Creion',
    highlighter: 'Marker',
    eraser: 'Radieră',
    shapes: 'Forme',
    text: 'Text',
    magicBox: 'Instrumente',
    undo: 'Înapoi',
    redo: 'Înainte',
    clearSlide: 'Șterge pagina',
    slideToClear: 'Glisează pentru ștergere totală',
    newPage: 'Pagină nouă',
    deletePage: 'Șterge pagina',
    backgrounds: 'Fundal & Grilă',
    bgChalkGreen: 'Tablă verde',
    bgChalkDark: 'Tablă neagră',
    bgPaperWarm: 'Hârtie caldă',
    bgWhite: 'Tablă albă',
    gridNone: 'Fără linii',
    gridSquare: 'Pătrățele',
    gridRuled: 'Dictando',
    gridEnglish: '4 linii (EN)',
    gridAxes: 'Axe X / Y',
    importPdf: 'Deschide PDF',
    exportPdf: 'Salvează PDF',
    saveLesson: 'Salvează (.onode)',
    openLesson: 'Deschide (.onode)',
    classroomSend: 'Google Classroom',
    classroomQuickDesc: 'Salvează lecția ca PDF și deschide imediat Google Classroom în browser:',
    classroomQuickBtn: 'Salvează PDF & Deschide Classroom',
    classroomDirectTitle: 'Publicare directă în curs (@orizont.md)',
    classroomSignIn: 'Conectare Google (45 min)',
    classroomSignOut: 'Deconectare',
    classroomPublishBtn: 'Publică în cursul selectat',
    classroomPublishedOk: 'Lecția a fost publicată în Google Classroom!',
    classroomPrintFriendly: 'Fundal alb pentru imprimare / citire pe laptop',
    classroomAutoLogoutNote: 'Protecție tablă comună: sesiunea se închide automat după 45 min sau la ieșire.',
    splitBoard: 'Împărțire tablă (Elevi)',
    splitOff: 'Tablă întreagă',
    split2: '2 Elevi',
    split3: '3 Elevi',
    studentZone: 'Elev',
    ruler: 'Riglă',
    protractor: 'Raportor',
    compass: 'Compas',
    timer: 'Cronometru',
    spotlight: 'Reflector',
    curtain: 'Cortină',
    randomPicker: 'Alegere aleatorie',
    swapDockSide: 'Schimbă partea',
    enterTextPrompt: 'Introduceți textul sau formula:',
    cropInstruction: 'Trageți pe ecran pentru a decupa zona dorită pe tablă (ESC = anulare)',
  },
  ru: {
    menu: 'Меню',
    desktopMode: 'Экран',
    boardMode: 'Доска',
    cursorMode: 'Курсор',
    cropToBoard: 'Ножницы',
    select: 'Выбор',
    pen: 'Ручка',
    highlighter: 'Маркер',
    eraser: 'Ластик',
    shapes: 'Фигуры',
    text: 'Текст',
    magicBox: 'Инструменты',
    undo: 'Отмена',
    redo: 'Повтор',
    clearSlide: 'Очистить лист',
    slideToClear: 'Сдвиньте для очистки страницы',
    newPage: 'Новый лист',
    deletePage: 'Удалить лист',
    backgrounds: 'Фон и сетка',
    bgChalkGreen: 'Зелёная доска',
    bgChalkDark: 'Чёрная доска',
    bgPaperWarm: 'Тёплая бумага',
    bgWhite: 'Белая доска',
    gridNone: 'Без сетки',
    gridSquare: 'Клетка',
    gridRuled: 'Линейка',
    gridEnglish: 'Прописи (4 линии)',
    gridAxes: 'Оси X / Y',
    importPdf: 'Открыть PDF',
    exportPdf: 'Экспорт в PDF',
    saveLesson: 'Сохранить (.onode)',
    openLesson: 'Открыть (.onode)',
    classroomSend: 'Google Classroom',
    classroomQuickDesc: 'Сохранить конспект в PDF и сразу открыть Google Classroom в браузере:',
    classroomQuickBtn: 'Сохранить PDF и открыть Classroom',
    classroomDirectTitle: 'Прямая публикация в курс (@orizont.md)',
    classroomSignIn: 'Войти через Google (на 45 мин)',
    classroomSignOut: 'Выйти',
    classroomPublishBtn: 'Опубликовать в выбранный курс',
    classroomPublishedOk: 'Конспект успешно опубликован в Google Classroom!',
    classroomPrintFriendly: 'Белый фон для удобного чтения и печати',
    classroomAutoLogoutNote: 'Защита общей доски: аккаунт хранится только в RAM и выходит через 45 мин.',
    splitBoard: 'Разделить доску (Ученики)',
    splitOff: 'Вся доска',
    split2: '2 ученика',
    split3: '3 ученика',
    studentZone: 'Ученик',
    ruler: 'Линейка',
    protractor: 'Транспортир',
    compass: 'Циркуль',
    timer: 'Таймер',
    spotlight: 'Прожектор',
    curtain: 'Шторка',
    randomPicker: 'Случайный ученик',
    swapDockSide: 'Сменить сторону',
    enterTextPrompt: 'Введите текст или формулу:',
    cropInstruction: 'Выделите область экрана для переноса на доску (ESC — отмена)',
  },
  en: {
    menu: 'Menu',
    desktopMode: 'Desktop',
    boardMode: 'Board',
    cursorMode: 'Cursor',
    cropToBoard: 'Snip',
    select: 'Select',
    pen: 'Pen',
    highlighter: 'Highlighter',
    eraser: 'Eraser',
    shapes: 'Shapes',
    text: 'Text',
    magicBox: 'Tools',
    undo: 'Undo',
    redo: 'Redo',
    clearSlide: 'Clear page',
    slideToClear: 'Slide to clear entire page',
    newPage: 'New page',
    deletePage: 'Delete page',
    backgrounds: 'Background & Grid',
    bgChalkGreen: 'Greenboard',
    bgChalkDark: 'Blackboard',
    bgPaperWarm: 'Warm paper',
    bgWhite: 'Whiteboard',
    gridNone: 'Blank',
    gridSquare: 'Math grid',
    gridRuled: 'Ruled lines',
    gridEnglish: '4-line English',
    gridAxes: 'X / Y Axes',
    importPdf: 'Import PDF',
    exportPdf: 'Export PDF',
    saveLesson: 'Save (.onode)',
    openLesson: 'Open (.onode)',
    classroomSend: 'Google Classroom',
    classroomQuickDesc: 'Export lesson notes as PDF and open Google Classroom in browser:',
    classroomQuickBtn: 'Save PDF & Open Classroom',
    classroomDirectTitle: 'Direct Course Publish (@orizont.md)',
    classroomSignIn: 'Sign in with Google (45 min)',
    classroomSignOut: 'Sign out',
    classroomPublishBtn: 'Publish to selected course',
    classroomPublishedOk: 'Lesson notes published to Google Classroom!',
    classroomPrintFriendly: 'Print-friendly white background',
    classroomAutoLogoutNote: 'Shared board guard: session stays in RAM only and auto-expires in 45 min.',
    splitBoard: 'Split Board (Students)',
    splitOff: 'Full board',
    split2: '2 Students',
    split3: '3 Students',
    studentZone: 'Student',
    ruler: 'Ruler',
    protractor: 'Protractor',
    compass: 'Compass',
    timer: 'Timer',
    spotlight: 'Spotlight',
    curtain: 'Curtain',
    randomPicker: 'Random Student',
    swapDockSide: 'Swap dock side',
    enterTextPrompt: 'Enter text or formula:',
    cropInstruction: 'Drag across the screen to snip onto the board (ESC to cancel)',
  },
  tr: {
    menu: 'Menü',
    desktopMode: 'Masaüstü',
    boardMode: 'Tahta',
    cursorMode: 'İmleç',
    cropToBoard: 'Kırp',
    select: 'Seçim',
    pen: 'Kalem',
    highlighter: 'Fosforlu',
    eraser: 'Silgi',
    shapes: 'Şekiller',
    text: 'Metin',
    magicBox: 'Araçlar',
    undo: 'Geri',
    redo: 'İleri',
    clearSlide: 'Sayfayı temizle',
    slideToClear: 'Sayfayı silmek için kaydırın',
    newPage: 'Yeni sayfa',
    deletePage: 'Sayfayı sil',
    backgrounds: 'Arka Plan & Izgara',
    bgChalkGreen: 'Yeşil tahta',
    bgChalkDark: 'Siyah tahta',
    bgPaperWarm: 'Sıcak kağıt',
    bgWhite: 'Beyaz tahta',
    gridNone: 'Çizgisiz',
    gridSquare: 'Kareli',
    gridRuled: 'Çizgili',
    gridEnglish: '4 Çizgili (EN)',
    gridAxes: 'X / Y Eksenleri',
    importPdf: 'PDF Aç',
    exportPdf: 'PDF Kaydet',
    saveLesson: 'Kaydet (.onode)',
    openLesson: 'Aç (.onode)',
    classroomSend: 'Google Classroom',
    classroomQuickDesc: 'Ders notunu PDF olarak kaydet ve tarayıcıda Google Classroom aç:',
    classroomQuickBtn: 'PDF Kaydet & Classroom Aç',
    classroomDirectTitle: 'Derse Doğrudan Yayınla (@orizont.md)',
    classroomSignIn: 'Google ile Giriş (45 dk)',
    classroomSignOut: 'Çıkış Yap',
    classroomPublishBtn: 'Seçili derse yayınla',
    classroomPublishedOk: 'Ders notu Google Classroom akışına yüklendi!',
    classroomPrintFriendly: 'Yazdırma / okuma dostu beyaz arka plan',
    classroomAutoLogoutNote: 'Ortak tahta koruması: oturum yalnızca RAM üzerinde tutulur ve 45 dk sonra kapanır.',
    splitBoard: 'Tahtayı Böl (Öğrenciler)',
    splitOff: 'Tam tahta',
    split2: '2 Öğrenci',
    split3: '3 Öğrenci',
    studentZone: 'Öğrenci',
    ruler: 'Cetvel',
    protractor: 'İletki',
    compass: 'Pergel',
    timer: 'Zamanlayıcı',
    spotlight: 'Spot Işığı',
    curtain: 'Perde',
    randomPicker: 'Rastgele Öğrenci',
    swapDockSide: 'Yön değiştir',
    enterTextPrompt: 'Metin veya formül girin:',
    cropInstruction: 'Tahtaya aktarmak istediğiniz alanı seçin (İptal: ESC)',
  },
};

export function t(lang: LanguageCode, key: keyof TranslationSet): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.ro[key];
}
