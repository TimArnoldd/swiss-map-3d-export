import { link, type Messages } from './en'

export const it: Messages = {
  language: 'Lingua',
  close: 'Chiudi',

  area: 'Area',
  tools: {
    rect: { label: 'Rettangolo', hint: 'Trascinare sulla mappa. Tenere premuto Maiusc per un quadrato.' },
    circle: { label: 'Cerchio', hint: 'Trascinare dal centro verso l’esterno.' },
    polygon: { label: 'Poligono', hint: 'Cliccare sui vertici, poi di nuovo sul primo per terminare.' },
    freehand: { label: 'A mano', hint: 'Disegnare il contorno tenendo premuto il pulsante.' },
  },
  editHints: {
    rect: 'Trascinare ✥ per spostare, ↻ per ruotare, gli angoli per ridimensionare.',
    circle: 'Trascinare ✥ per spostare, il punto per ridimensionare.',
    polygon: 'Trascinare ✥ per spostare, i punti per modificare la forma.',
    freehand: 'Trascinare ✥ per spostare, il contorno per modificare la forma.',
  },
  chooseShape: 'Scegliere una forma e disegnarla sulla mappa.',
  rotateView: 'Ruotare la vista: trascinare con il tasto destro o Ctrl.',
  width: 'Larghezza m',
  height: 'Altezza m',
  rotation: 'Rotazione °',

  detail: 'Livello di dettaglio',
  heights: 'Altitudini',
  colors: 'Colori',
  auto: (value) => `Auto (${value})`,
  heightWarning: (millions, gigabytes) =>
    `Altitudini molto fini per quest’area: circa ${millions} milioni di triangoli, STL di ${gigabytes} GB. Il browser può esaurire la memoria e gli slicer possono bloccarsi.`,
  colorWarning: 'Colori molto fini per quest’area: il download è lento e il browser può esaurire la memoria.',
  colorLimit: (finest) => `I browser limitano le dimensioni delle immagini, quindi il dettaglio sarà di ${finest}.`,
  terrainLimit: 'Il terreno è misurato ogni 50 cm. Passi più fini rendono solo più nitidi gli spigoli degli edifici.',

  show: 'Mostra',
  buildings: 'Edifici',
  overhangs: 'Sporgenze reali dei tetti',
  bridges: 'Ponti',
  openBridges: 'Aperti sotto',
  cableCars: 'Funivie e seggiovie',
  vegetation: 'Alberi e vegetazione',
  supports: 'Le parti aperte possono richiedere supporti durante la stampa.',
  objectsLimit: (cell) => `Disponibile con altitudini più fini di ${cell}. Scegliere altitudini più fini o un’area più piccola.`,

  color: 'Colore',
  multicolor: 'Multicolore',
  fullColor: 'Completo',
  noColor: 'Nessuno',
  source: 'Fonte',
  aerialPhoto: 'Foto aerea',
  topographicMap: 'Carta topografica',
  colorCount: 'Numero di colori',
  contrast: 'Contrasto',
  smooth: 'Rimuovi macchie',
  brightness: 'Luminosità',
  saturation: 'Saturazione',
  colorNumber: (n) => `Colore ${n}`,
  rematch: 'Adatta le superfici ai miei colori',
  baseAndWalls: 'Base e pareti',
  resetColors: 'Ripristina colori',

  print: 'Stampa',
  longestSide: 'Lato più lungo mm',
  heightScale: 'Fattore altezza ×',
  base: 'Base mm',

  cancel: 'Annulla',
  selectArea: 'Selezionare prima un’area',
  update: 'Aggiorna modello 3D',
  create: 'Crea modello 3D',
  credit: (credit) => `Fonte da citare: ${credit}`,
  copy: 'Copia',
  copied: 'Copiato',
  consent: ['Citerò personalmente le fonti dei dati quando pubblicherò, condividerò o venderò questo modello o sue stampe, e accetto le ', 'condizioni d’uso', '.'],
  formats: { '3mf': 'multicolore', stl: 'senza colore', glb: 'con texture' },
  writing: 'Scrittura del file…',
  links: { terms: 'Condizioni', privacy: 'Privacy', credits: 'Fonti' },

  mapPane: 'Mappa',
  modelPane: 'Modello 3D',
  modelInfo: (size, heights, millions) => `${size} mm · ${heights} m s.l.m. · ${millions} mio di triangoli`,
  outdated: 'Impostazioni modificate. Aggiornare il modello per vederle.',
  showModel: 'Mostra modello 3D',
  hideModel: 'Nascondi',
  resizeSettings: 'Ridimensiona le impostazioni',
  resizePanes: 'Ridimensiona mappa e modello 3D',
  resizeHint: 'Trascinare per ridimensionare, doppio clic per ripristinare',

  map: {
    search: 'Ricerca',
    searchHint: 'Cerca luogo o indirizzo',
    map: 'Mappa',
    aerial: 'Foto',
    terrain: 'Terreno',
    failed: 'Impossibile caricare la mappa. Controllare la connessione e ricaricare la pagina.',
    move: 'Sposta',
    resize: 'Ridimensiona',
    rotate: 'Ruota',
    moveCorner: 'Sposta vertice',
    addCorner: 'Aggiungi vertice',
    controls: {
      'Map.Title': 'Mappa',
      'Marker.Title': 'Indicatore sulla mappa',
      'AttributionControl.ToggleAttribution': 'Mostra o nascondi le fonti',
      'NavigationControl.ResetBearing': 'Trascinare per ruotare la mappa, cliccare per riportare il nord in alto',
      'NavigationControl.ZoomIn': 'Ingrandisci',
      'NavigationControl.ZoomOut': 'Riduci',
    },
  },

  progress: {
    starting: 'Avvio',
    terrain: 'Terreno',
    overview: 'Panoramica del terreno',
    buildings: 'Edifici',
    bridges: 'Ponti',
    vegetation: 'Vegetazione',
    photo: 'Foto aerea',
    map: 'Immagine della carta',
    building: 'Creazione del modello',
    writing: 'Scrittura del file',
  },
  errors: {
    checkPrint: 'Controllare le dimensioni di stampa, il fattore di altezza e la base.',
    copyFailed: 'Copia non riuscita. Le fonti sono elencate anche in basso sotto «Fonti».',
    crashed: 'Il calcolo si è interrotto in modo anomalo',
    noHeights: 'Nessun dato altimetrico qui. Selezionare un’area in Svizzera.',
    noImagery: 'Nessuna immagine disponibile per quest’area',
    tooSmall: 'L’area selezionata è troppo piccola per questo dettaglio delle altitudini',
    needsReduced: 'L’esportazione multicolore richiede colori ridotti',
    memory: 'Memoria insufficiente per questo livello di dettaglio. Scegliere un dettaglio meno fine o un’area più piccola.',
  },
  unexpected: (detail) => `Si è verificato un errore: ${detail}`,

  legal: {
    label: 'Condizioni d’uso, privacy e fonti',
    terms: 'Condizioni d’uso',
    termsText: `
      <p>Swiss 3D Map Export è un progetto privato e gratuito di Tim Arnold, Svizzera («il gestore»). Esportando un modello, Lei accetta le presenti condizioni.</p>
      <h3>La Sua responsabilità</h3>
      <p>Lei è responsabile dell’uso che fa dei file esportati e delle stampe realizzate a partire da essi. Ciò comprende la citazione delle fonti dei dati e il rispetto dei diritti di terzi e del diritto applicabile.</p>
      <p>Quando pubblica, condivide o vende un modello, sue immagini o sue stampe, aggiunga l’indicazione della fonte mostrata accanto al download. Si applicano le condizioni dei fornitori dei dati:
        ${link('https://www.swisstopo.admin.ch/it/condizioni-utilizzo-geodati-e-geoservizi-gratuiti', 'geodati gratuiti di swisstopo')},
        ${link('https://www.swisstopo.admin.ch/it/modello-altimetrico-swissaltiregio', 'swissALTIRegio')} e
        ${link('https://www.geo.admin.ch/it/condizioni-generali-di-utilizzo-ifdg', 'geo.admin.ch')}.</p>
      <h3>Nessuna garanzia</h3>
      <p>L’app e le sue esportazioni sono fornite così come sono, senza alcuna garanzia di esattezza, completezza, attualità, stampabilità o disponibilità. L’app può essere modificata o disattivata in qualsiasi momento.</p>
      <p>Non utilizzi l’app o le sue esportazioni per la navigazione, la costruzione, i rilievi topografici o per scopi rilevanti per la sicurezza.</p>
      <h3>Responsabilità del gestore</h3>
      <p>La responsabilità del gestore è esclusa nella misura consentita dalla legge. Resta salva la responsabilità per dolo e colpa grave.</p>
      <h3>Indipendenza</h3>
      <p>Questo progetto non è affiliato a swisstopo o alla Confederazione Svizzera, né approvato da queste istituzioni.</p>
      <h3>Diritto applicabile e foro</h3>
      <p>Si applica il diritto svizzero, ad esclusione delle sue norme di conflitto. Il foro è al domicilio del gestore in Svizzera. Restano salvi il diritto imperativo in materia di protezione dei consumatori e i fori imperativi.</p>`,
    privacy: 'Privacy',
    privacyText: `
      <p>Titolare del trattamento: Tim Arnold, Svizzera. Contatto: <a href="mailto:arnold.tim2005@gmail.com">arnold.tim2005@gmail.com</a></p>
      <p>I modelli sono calcolati nel Suo browser. La Sua selezione, le impostazioni e le esportazioni non vengono inviate al gestore. L’app non imposta cookie, non salva nulla nella memoria del Suo browser e non utilizza strumenti di analisi né pubblicità.</p>
      <p><strong>swisstopo:</strong> il Suo browser carica mappe, altitudini, edifici e risultati di ricerca direttamente dai server del geoportale della Confederazione (geo.admin.ch).
        Questi ricevono il Suo indirizzo IP, dati tecnici del browser, l’area che visualizza o esporta e ciò che digita nel campo di ricerca.
        Il titolare di questo trattamento è swisstopo. Senza di esso l’app non può funzionare.</p>
      <p><strong>Server web:</strong> questo sito funziona su un server di proprietà del gestore in Svizzera, senza un fornitore di hosting. Il server tratta il Suo indirizzo IP e dati tecnici del browser per fornire il sito, ma non tiene registri degli accessi. Solo i messaggi di errore possono contenere questi dati.</p>
      <p>In base al diritto applicabile in materia di protezione dei dati può chiedere l’accesso ai Suoi dati personali, la loro rettifica o la loro cancellazione, e presentare un reclamo a un’autorità di vigilanza, in Svizzera l’${link('https://www.edoeb.admin.ch/it', 'IFPDT')}.</p>`,
    credits: 'Fonti',
    creditsIntro: 'Tutti i dati sono caricati da swisstopo ed elaborati da questa app: ritagliati, ricampionati, combinati e ricolorati.',
    data: 'Terreno, vegetazione, edifici, ponti, funivie e carte',
    dataCredit: '© swisstopo (swissALTI3D, swissSURFACE3D Raster, swissBUILDINGS3D, swissTLM3D, carte nazionali, carta di base)',
    photos: 'Foto aeree',
    photosAbroad: 'Vista della mappa, Paesi vicini compresi:',
    baseMap: 'Carta di base fuori dalla Svizzera (solo vista della mappa)',
    regio: 'Terreno di grandi aree, oltre confine e nella mappa 3D (swissALTIRegio)',
    software: 'Software',
    sourceCode: 'Codice sorgente',
    license: 'con licenza MIT.',
    libraries: 'Licenze delle librerie utilizzate',
  },
}
