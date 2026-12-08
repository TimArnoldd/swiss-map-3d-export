import { link, type Messages } from './en'

export const fr: Messages = {
  language: 'Langue',
  close: 'Fermer',

  area: 'Zone',
  tools: {
    rect: { label: 'Rectangle', hint: 'Glisser sur la carte. Maintenir Maj pour un carré.' },
    circle: { label: 'Cercle', hint: 'Glisser du centre vers l’extérieur.' },
    polygon: { label: 'Polygone', hint: 'Cliquer sur les sommets, puis de nouveau sur le premier pour terminer.' },
    freehand: { label: 'Main levée', hint: 'Dessiner le contour en maintenant le bouton enfoncé.' },
  },
  editHints: {
    rect: 'Glisser ✥ pour déplacer, ↻ pour pivoter, les coins pour redimensionner.',
    circle: 'Glisser ✥ pour déplacer, le point pour redimensionner.',
    polygon: 'Glisser ✥ pour déplacer, les points pour modifier la forme.',
    freehand: 'Glisser ✥ pour déplacer, le contour pour modifier la forme.',
  },
  chooseShape: 'Choisir une forme, puis la dessiner sur la carte.',
  rotateView: 'Pivoter la vue : glisser avec le bouton droit ou Ctrl.',
  width: 'Largeur m',
  height: 'Hauteur m',
  rotation: 'Rotation °',

  detail: 'Niveau de détail',
  heights: 'Altitudes',
  colors: 'Couleurs',
  auto: (value) => `Auto (${value})`,
  heightWarning: (millions, gigabytes) =>
    `Altitudes très fines pour cette zone : environ ${millions} millions de triangles, STL de ${gigabytes} Go. Le navigateur peut manquer de mémoire et les slicers peuvent échouer.`,
  colorWarning: 'Couleurs très fines pour cette zone : le téléchargement est lent et le navigateur peut manquer de mémoire.',
  colorLimit: (finest) => `Les navigateurs limitent la taille des images, la finesse sera donc de ${finest}.`,
  terrainLimit: 'Le terrain est mesuré tous les 50 cm. Un pas plus fin rend seulement les arêtes des bâtiments plus nettes.',

  show: 'Afficher',
  buildings: 'Bâtiments',
  overhangs: 'Vrais avant-toits',
  bridges: 'Ponts',
  openBridges: 'Ouverts en dessous',
  cableCars: 'Téléphériques et télésièges',
  vegetation: 'Arbres et végétation',
  supports: 'Les parties ouvertes peuvent nécessiter des supports à l’impression.',
  objectsLimit: (cell) => `Disponible si les altitudes sont plus fines que ${cell}. Choisir des altitudes plus fines ou une zone plus petite.`,

  color: 'Couleur',
  multicolor: 'Multicolore',
  fullColor: 'Complète',
  noColor: 'Aucune',
  source: 'Source',
  aerialPhoto: 'Photo aérienne',
  topographicMap: 'Carte topographique',
  colorCount: 'Nombre de couleurs',
  contrast: 'Contraste',
  smooth: 'Supprimer les taches',
  brightness: 'Luminosité',
  saturation: 'Saturation',
  colorNumber: (n) => `Couleur ${n}`,
  rematch: 'Adapter les surfaces à mes couleurs',
  baseAndWalls: 'Socle et parois',
  resetColors: 'Réinitialiser les couleurs',

  print: 'Impression',
  longestSide: 'Grand côté mm',
  heightScale: 'Facteur hauteur ×',
  base: 'Socle mm',

  cancel: 'Annuler',
  selectArea: 'Choisir d’abord une zone',
  update: 'Actualiser le modèle 3D',
  create: 'Créer le modèle 3D',
  credit: (credit) => `Source à citer : ${credit}`,
  copy: 'Copier',
  copied: 'Copié',
  consent: ['Je citerai moi-même les sources des données lorsque je publierai, partagerai ou vendrai ce modèle ou des impressions de celui-ci, et j’accepte les ', 'conditions d’utilisation', '.'],
  formats: { '3mf': 'multicolore', stl: 'sans couleur', glb: 'avec texture' },
  writing: 'Écriture du fichier…',
  links: { terms: 'Conditions', privacy: 'Confidentialité', credits: 'Sources' },

  mapPane: 'Carte',
  modelPane: 'Modèle 3D',
  modelInfo: (size, heights, millions) => `${size} mm · ${heights} m s.m. · ${millions} mio de triangles`,
  outdated: 'Réglages modifiés. Actualiser le modèle pour les voir.',
  showModel: 'Afficher le modèle 3D',
  hideModel: 'Masquer',
  resizeSettings: 'Redimensionner les réglages',
  resizePanes: 'Redimensionner la carte et le modèle 3D',
  resizeHint: 'Glisser pour redimensionner, double-cliquer pour réinitialiser',

  map: {
    search: 'Recherche',
    searchHint: 'Chercher un lieu ou une adresse',
    map: 'Carte',
    aerial: 'Photo',
    terrain: 'Terrain',
    failed: 'La carte n’a pas pu être chargée. Vérifier la connexion et recharger la page.',
    move: 'Déplacer',
    resize: 'Redimensionner',
    rotate: 'Pivoter',
    moveCorner: 'Déplacer le sommet',
    addCorner: 'Ajouter un sommet',
    controls: {
      'Map.Title': 'Carte',
      'Marker.Title': 'Repère sur la carte',
      'AttributionControl.ToggleAttribution': 'Afficher ou masquer les sources',
      'NavigationControl.ResetBearing': 'Glisser pour pivoter la carte, cliquer pour remettre le nord en haut',
      'NavigationControl.ZoomIn': 'Zoom avant',
      'NavigationControl.ZoomOut': 'Zoom arrière',
    },
  },

  progress: {
    starting: 'Démarrage',
    terrain: 'Terrain',
    overview: 'Aperçu du terrain',
    buildings: 'Bâtiments',
    bridges: 'Ponts',
    vegetation: 'Végétation',
    photo: 'Photo aérienne',
    map: 'Image de la carte',
    building: 'Création du modèle',
    writing: 'Écriture du fichier',
  },
  errors: {
    checkPrint: 'Veuillez vérifier la taille d’impression, le facteur de hauteur et le socle.',
    copyFailed: 'La copie a échoué. Les sources figurent aussi en bas sous « Sources ».',
    crashed: 'Le calcul a planté',
    noHeights: 'Pas de données d’altitude ici. Veuillez choisir une zone en Suisse.',
    noImagery: 'Aucune image disponible pour cette zone',
    tooSmall: 'La zone choisie est trop petite pour ce niveau de détail des altitudes',
    needsReduced: 'L’export multicolore nécessite des couleurs réduites',
    memory: 'Mémoire insuffisante pour ce niveau de détail. Choisir un niveau plus grossier ou une zone plus petite.',
  },
  unexpected: (detail) => `Une erreur s’est produite : ${detail}`,

  legal: {
    label: 'Conditions d’utilisation, confidentialité et sources',
    terms: 'Conditions d’utilisation',
    termsText: `
      <p>Swiss 3D Map Export est un projet privé et gratuit de Tim Arnold, Suisse (« l’exploitant »). En exportant un modèle, vous acceptez les présentes conditions.</p>
      <h3>Votre responsabilité</h3>
      <p>Vous êtes responsable de l’utilisation que vous faites des fichiers exportés et des impressions réalisées à partir de ceux-ci. Cela comprend la mention des sources des données ainsi que le respect des droits de tiers et du droit applicable.</p>
      <p>Lorsque vous publiez, partagez ou vendez un modèle, des images ou des impressions de celui-ci, ajoutez la mention de la source affichée à côté du téléchargement. Les conditions des fournisseurs de données s’appliquent :
        ${link('https://www.swisstopo.admin.ch/fr/conditions-utilisation-geodonnees-et-geoservices-gratuit', 'géodonnées gratuites de swisstopo')},
        ${link('https://www.swisstopo.admin.ch/fr/modele-altimetrique-swissaltiregio', 'swissALTIRegio')} et
        ${link('https://www.geo.admin.ch/fr/conditions-generales-utilisation-ifdg', 'geo.admin.ch')}.</p>
      <h3>Absence de garantie</h3>
      <p>L’application et ses exports sont fournis en l’état, sans aucune garantie d’exactitude, d’exhaustivité, d’actualité, d’imprimabilité ou de disponibilité. L’application peut être modifiée ou arrêtée à tout moment.</p>
      <p>N’utilisez ni l’application ni ses exports pour la navigation, la construction, la mensuration ou à des fins liées à la sécurité.</p>
      <h3>Responsabilité de l’exploitant</h3>
      <p>La responsabilité de l’exploitant est exclue dans la mesure permise par la loi. La responsabilité en cas de dol ou de faute grave demeure réservée.</p>
      <h3>Indépendance</h3>
      <p>Ce projet n’est ni affilié à swisstopo ou à la Confédération suisse, ni approuvé par ces institutions.</p>
      <h3>Droit applicable et for</h3>
      <p>Le droit suisse est applicable, à l’exclusion de ses règles de conflit de lois. Le for est au domicile de l’exploitant en Suisse. Le droit impératif de la protection des consommateurs et les fors impératifs demeurent réservés.</p>`,
    privacy: 'Confidentialité',
    privacyText: `
      <p>Responsable : Tim Arnold, Suisse. Contact : <a href="mailto:arnold.tim2005@gmail.com">arnold.tim2005@gmail.com</a></p>
      <p>Les modèles sont calculés dans votre navigateur. Votre sélection, vos réglages et vos exports ne sont pas transmis à l’exploitant. L’application ne place aucun cookie, n’enregistre rien dans le stockage de votre navigateur et n’utilise ni outil d’analyse ni publicité.</p>
      <p><strong>swisstopo :</strong> votre navigateur charge les cartes, les altitudes, les bâtiments et les résultats de recherche directement depuis les serveurs du géoportail de la Confédération (geo.admin.ch).
        Ceux-ci reçoivent votre adresse IP, des données techniques du navigateur, la zone que vous consultez ou exportez et ce que vous saisissez dans le champ de recherche.
        swisstopo est responsable de ce traitement. Sans lui, l’application ne peut pas fonctionner.</p>
      <p><strong>Serveur web :</strong> ce site fonctionne sur un serveur appartenant à l’exploitant, en Suisse, sans hébergeur. Le serveur traite votre adresse IP et des données techniques du navigateur pour fournir le site, mais ne tient pas de journaux d’accès. Seuls des messages d’erreur peuvent contenir ces données.</p>
      <p>Selon le droit applicable en matière de protection des données, vous pouvez demander l’accès à vos données personnelles, leur rectification ou leur effacement, et introduire une réclamation auprès d’une autorité de surveillance, en Suisse le ${link('https://www.edoeb.admin.ch/fr', 'PFPDT')}.</p>`,
    credits: 'Sources',
    creditsIntro: 'Toutes les données sont chargées depuis swisstopo et traitées par cette application : découpées, rééchantillonnées, combinées et recolorées.',
    data: 'Terrain, végétation, bâtiments, ponts, téléphériques et cartes',
    dataCredit: '© swisstopo (swissALTI3D, swissSURFACE3D Raster, swissBUILDINGS3D, swissTLM3D, cartes nationales, carte de base)',
    photos: 'Photos aériennes',
    photosAbroad: 'Vue de la carte, pays voisins compris :',
    baseMap: 'Carte de base hors de Suisse (vue de la carte uniquement)',
    regio: 'Terrain des grandes zones, au-delà de la frontière et dans la carte 3D (swissALTIRegio)',
    software: 'Logiciel',
    sourceCode: 'Code source',
    license: 'sous licence MIT.',
    libraries: 'Licences des bibliothèques utilisées',
  },
}
