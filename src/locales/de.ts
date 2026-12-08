import { link, type Messages } from './en'

export const de: Messages = {
  language: 'Sprache',
  close: 'Schliessen',

  area: 'Gebiet',
  tools: {
    rect: { label: 'Rechteck', hint: 'Auf der Karte ziehen. Für ein Quadrat Shift gedrückt halten.' },
    circle: { label: 'Kreis', hint: 'Von der Mitte nach aussen ziehen.' },
    polygon: { label: 'Polygon', hint: 'Die Ecken anklicken, zum Abschliessen nochmals die erste.' },
    freehand: { label: 'Freihand', hint: 'Den Umriss mit gedrückter Taste zeichnen.' },
  },
  editHints: {
    rect: '✥ ziehen zum Verschieben, ↻ zum Drehen, die Ecken zum Ändern der Grösse.',
    circle: '✥ ziehen zum Verschieben, den Punkt zum Ändern der Grösse.',
    polygon: '✥ ziehen zum Verschieben, die Punkte zum Ändern der Form.',
    freehand: '✥ ziehen zum Verschieben, den Umriss zum Ändern der Form.',
  },
  chooseShape: 'Eine Form wählen und auf der Karte zeichnen.',
  rotateView: 'Ansicht drehen: mit rechter Maustaste oder Ctrl ziehen.',
  width: 'Breite m',
  height: 'Höhe m',
  rotation: 'Drehung °',

  detail: 'Detailgrad',
  heights: 'Höhen',
  colors: 'Farben',
  auto: (value) => `Auto (${value})`,
  heightWarning: (millions, gigabytes) =>
    `Sehr feine Höhen für dieses Gebiet: rund ${millions} Millionen Dreiecke, STL ${gigabytes} GB. Dem Browser kann der Speicher ausgehen und Slicer können scheitern.`,
  colorWarning: 'Sehr feine Farben für dieses Gebiet: Der Download dauert lange und dem Browser kann der Speicher ausgehen.',
  colorLimit: (finest) => `Browser begrenzen die Bildgrösse, deshalb sind es stattdessen ${finest}.`,
  terrainLimit: 'Das Gelände ist alle 50 cm vermessen. Feinere Schritte machen nur Gebäudekanten schärfer.',

  show: 'Anzeigen',
  buildings: 'Gebäude',
  overhangs: 'Echte Dachvorsprünge',
  bridges: 'Brücken',
  openBridges: 'Unten offen',
  cableCars: 'Seilbahnen und Sessellifte',
  vegetation: 'Bäume und Vegetation',
  supports: 'Offene Teile brauchen beim Drucken eventuell Stützstrukturen.',
  objectsLimit: (cell) => `Verfügbar, wenn die Höhen feiner als ${cell} sind. Feinere Höhen oder ein kleineres Gebiet wählen.`,

  color: 'Farbe',
  multicolor: 'Mehrfarbig',
  fullColor: 'Vollfarbe',
  noColor: 'Keine',
  source: 'Quelle',
  aerialPhoto: 'Luftbild',
  topographicMap: 'Topografische Karte',
  colorCount: 'Anzahl Farben',
  contrast: 'Farbkontrast',
  smooth: 'Flecken entfernen',
  brightness: 'Helligkeit',
  saturation: 'Sättigung',
  colorNumber: (n) => `Farbe ${n}`,
  rematch: 'Flächen an meine Farben anpassen',
  baseAndWalls: 'Sockel und Wände',
  resetColors: 'Farben zurücksetzen',

  print: 'Druck',
  longestSide: 'Längste Seite mm',
  heightScale: 'Höhenfaktor ×',
  base: 'Sockel mm',

  cancel: 'Abbrechen',
  selectArea: 'Zuerst ein Gebiet wählen',
  update: '3D-Modell aktualisieren',
  create: '3D-Modell erstellen',
  credit: (credit) => `Quellenangabe: ${credit}`,
  copy: 'Kopieren',
  copied: 'Kopiert',
  consent: ['Ich gebe die Datenquellen selbst an, wenn ich dieses Modell oder Drucke davon veröffentliche, weitergebe oder verkaufe, und ich akzeptiere die ', 'Nutzungsbedingungen', '.'],
  formats: { '3mf': 'mehrfarbig', stl: 'ohne Farbe', glb: 'mit Textur' },
  writing: 'Datei wird geschrieben…',
  links: { terms: 'Nutzung', privacy: 'Datenschutz', credits: 'Quellen' },

  mapPane: 'Karte',
  modelPane: '3D-Modell',
  modelInfo: (size, heights, millions) => `${size} mm · ${heights} m ü. M. · ${millions} Mio. Dreiecke`,
  outdated: 'Einstellungen geändert. Modell aktualisieren, um sie zu sehen.',
  showModel: '3D-Modell anzeigen',
  hideModel: 'Ausblenden',
  resizeSettings: 'Breite der Einstellungen ändern',
  resizePanes: 'Grösse von Karte und 3D-Modell ändern',
  resizeHint: 'Ziehen zum Ändern der Grösse, Doppelklick zum Zurücksetzen',

  map: {
    search: 'Suche',
    searchHint: 'Ort oder Adresse suchen',
    map: 'Karte',
    aerial: 'Luftbild',
    terrain: 'Gelände',
    failed: 'Die Karte konnte nicht geladen werden. Bitte die Verbindung prüfen und neu laden.',
    move: 'Verschieben',
    resize: 'Grösse ändern',
    rotate: 'Drehen',
    moveCorner: 'Ecke verschieben',
    addCorner: 'Ecke hinzufügen',
    controls: {
      'Map.Title': 'Karte',
      'Marker.Title': 'Kartenmarkierung',
      'AttributionControl.ToggleAttribution': 'Quellenangaben ein- oder ausblenden',
      'NavigationControl.ResetBearing': 'Ziehen zum Drehen der Karte, Klick zum Einnorden',
      'NavigationControl.ZoomIn': 'Vergrössern',
      'NavigationControl.ZoomOut': 'Verkleinern',
    },
  },

  progress: {
    starting: 'Start',
    terrain: 'Gelände',
    overview: 'Geländeübersicht',
    buildings: 'Gebäude',
    bridges: 'Brücken',
    vegetation: 'Vegetation',
    photo: 'Luftbild',
    map: 'Kartenbild',
    building: 'Modell wird erstellt',
    writing: 'Datei wird geschrieben',
  },
  errors: {
    checkPrint: 'Bitte Druckgrösse, Höhenfaktor und Sockel prüfen.',
    copyFailed: 'Kopieren fehlgeschlagen. Die Quellenangaben stehen auch unten unter «Quellen».',
    crashed: 'Die Berechnung ist abgestürzt',
    noHeights: 'Hier gibt es keine Höhendaten. Bitte ein Gebiet in der Schweiz wählen.',
    noImagery: 'Für dieses Gebiet sind keine Bilder verfügbar',
    tooSmall: 'Das gewählte Gebiet ist zu klein für diesen Detailgrad der Höhen',
    needsReduced: 'Der mehrfarbige Export braucht reduzierte Farben',
    memory: 'Nicht genug Speicher für diesen Detailgrad. Bitte einen gröberen Detailgrad oder ein kleineres Gebiet wählen.',
  },
  unexpected: (detail) => `Etwas ist schiefgelaufen: ${detail}`,

  legal: {
    label: 'Nutzungsbedingungen, Datenschutz und Quellen',
    terms: 'Nutzungsbedingungen',
    termsText: `
      <p>Swiss 3D Map Export ist ein kostenloses, privates Projekt von Tim Arnold, Schweiz («der Betreiber»). Mit dem Export eines Modells akzeptieren Sie diese Bedingungen.</p>
      <h3>Ihre Verantwortung</h3>
      <p>Sie sind dafür verantwortlich, wie Sie exportierte Dateien und daraus hergestellte Drucke verwenden. Dazu gehört, die Datenquellen anzugeben sowie die Rechte Dritter und das anwendbare Recht zu beachten.</p>
      <p>Wenn Sie ein Modell, Bilder davon oder Drucke davon veröffentlichen, weitergeben oder verkaufen, fügen Sie die Quellenangabe hinzu, die beim Download angezeigt wird. Es gelten die Bedingungen der Datenanbieter:
        ${link('https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste', 'kostenlose Geodaten von swisstopo')},
        ${link('https://www.swisstopo.admin.ch/de/hoehenmodell-swissaltiregio', 'swissALTIRegio')} und
        ${link('https://www.geo.admin.ch/de/allgemeine-nutzungsbedingungen-bgdi', 'geo.admin.ch')}.</p>
      <h3>Keine Gewähr</h3>
      <p>Die App und ihre Exporte werden so bereitgestellt, wie sie sind, ohne jede Gewähr für Genauigkeit, Vollständigkeit, Aktualität, Druckbarkeit oder Verfügbarkeit. Die App kann jederzeit geändert oder eingestellt werden.</p>
      <p>Verwenden Sie die App und ihre Exporte nicht für Navigation, Bau, Vermessung oder sicherheitsrelevante Zwecke.</p>
      <h3>Haftung</h3>
      <p>Die Haftung des Betreibers ist ausgeschlossen, soweit das Gesetz es zulässt. Die Haftung für Absicht und grobe Fahrlässigkeit bleibt vorbehalten.</p>
      <h3>Unabhängigkeit</h3>
      <p>Dieses Projekt steht in keiner Verbindung zu swisstopo oder der Schweizerischen Eidgenossenschaft und wird von ihnen weder unterstützt noch empfohlen.</p>
      <h3>Recht und Gerichtsstand</h3>
      <p>Es gilt Schweizer Recht unter Ausschluss des Kollisionsrechts. Gerichtsstand ist der Wohnsitz des Betreibers in der Schweiz. Zwingendes Konsumentenschutzrecht und zwingende Gerichtsstände bleiben vorbehalten.</p>`,
    privacy: 'Datenschutz',
    privacyText: `
      <p>Verantwortlich: Tim Arnold, Schweiz. Kontakt: <a href="mailto:arnold.tim2005@gmail.com">arnold.tim2005@gmail.com</a></p>
      <p>Die Modelle werden in Ihrem Browser berechnet. Ihre Auswahl, Einstellungen und Exporte werden nicht an den Betreiber gesendet. Die App setzt keine Cookies, legt nichts im Speicher Ihres Browsers ab und verwendet weder Analysedienste noch Werbung.</p>
      <p><strong>swisstopo:</strong> Ihr Browser lädt Karten, Höhen, Gebäude und Suchresultate direkt von Servern des Geoportals des Bundes (geo.admin.ch).
        Diese erhalten Ihre IP-Adresse, technische Browserdaten, das angezeigte oder exportierte Gebiet und Ihre Eingaben im Suchfeld.
        Für diese Bearbeitung ist swisstopo verantwortlich. Ohne sie funktioniert die App nicht.</p>
      <p><strong>Webserver:</strong> Diese Website läuft auf einem eigenen Server des Betreibers in der Schweiz, ohne Hosting-Anbieter. Er bearbeitet Ihre IP-Adresse und technische Browserdaten, um die Website auszuliefern, führt aber keine Zugriffsprotokolle. Nur Fehlermeldungen können diese Daten enthalten.</p>
      <p>Nach dem anwendbaren Datenschutzrecht können Sie Auskunft über Ihre Personendaten sowie deren Berichtigung oder Löschung verlangen und sich bei einer Aufsichtsbehörde beschweren, in der Schweiz beim ${link('https://www.edoeb.admin.ch/de', 'EDÖB')}.</p>`,
    credits: 'Quellen',
    creditsIntro: 'Alle Daten werden von swisstopo geladen und von dieser App bearbeitet: zugeschnitten, neu abgetastet, kombiniert und umgefärbt.',
    data: 'Gelände, Vegetation, Gebäude, Brücken, Seilbahnen und Karten',
    dataCredit: '© swisstopo (swissALTI3D, swissSURFACE3D Raster, swissBUILDINGS3D, swissTLM3D, Landeskarten, Basiskarte)',
    photos: 'Luftbilder',
    photosAbroad: 'Kartenansicht inklusive Nachbarländer:',
    baseMap: 'Basiskarte ausserhalb der Schweiz (nur Kartenansicht)',
    regio: 'Gelände grosser Gebiete, über die Grenze hinaus und in der 3D-Karte (swissALTIRegio)',
    software: 'Software',
    sourceCode: 'Quellcode',
    license: 'unter der MIT-Lizenz.',
    libraries: 'Lizenzen der verwendeten Bibliotheken',
  },
}
