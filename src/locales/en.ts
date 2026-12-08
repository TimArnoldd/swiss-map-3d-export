export const link = (url: string, text: string) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`

export const en = {
  language: 'Language',
  close: 'Close',

  area: 'Area',
  tools: {
    rect: { label: 'Rectangle', hint: 'Drag on the map. Hold Shift for a square.' },
    circle: { label: 'Circle', hint: 'Drag from the center outwards.' },
    polygon: { label: 'Polygon', hint: 'Click the corners, then the first one again to finish.' },
    freehand: { label: 'Freehand', hint: 'Draw the outline with the button held down.' },
  },
  editHints: {
    rect: 'Drag ✥ to move, ↻ to rotate, the corners to resize.',
    circle: 'Drag ✥ to move, the dot to resize.',
    polygon: 'Drag ✥ to move, the dots to reshape.',
    freehand: 'Drag ✥ to move, the outline to reshape.',
  },
  chooseShape: 'Choose a shape, then draw it on the map.',
  rotateView: 'Rotate the view: right-click or Ctrl + drag.',
  width: 'Width m',
  height: 'Height m',
  rotation: 'Rotation °',

  detail: 'Detail',
  heights: 'Heights',
  colors: 'Colors',
  auto: (value: string) => `Auto (${value})`,
  heightWarning: (millions: string, gigabytes: string) =>
    `Very fine heights for this area: about ${millions} million triangles, STL ${gigabytes} GB. The browser may run out of memory and slicers may fail.`,
  colorWarning: 'Very fine colors for this area: slow download, and the browser may run out of memory.',
  colorLimit: (finest: string) => `Browsers limit the image size, so you get ${finest} instead.`,
  terrainLimit: 'Terrain is measured every 50 cm. Finer steps only sharpen building edges.',

  show: 'Show',
  buildings: 'Buildings',
  overhangs: 'Real roof overhangs',
  bridges: 'Bridges',
  openBridges: 'Open underneath',
  cableCars: 'Cable cars and chairlifts',
  vegetation: 'Trees and vegetation',
  supports: 'Open parts may need supports when printing.',
  objectsLimit: (cell: string) => `Available with height detail finer than ${cell}. Choose finer heights or a smaller area.`,

  color: 'Color',
  multicolor: 'Multicolor',
  fullColor: 'Full color',
  noColor: 'None',
  source: 'Source',
  aerialPhoto: 'Aerial photo',
  topographicMap: 'Topographic map',
  colorCount: 'Number of colors',
  contrast: 'Color contrast',
  smooth: 'Remove specks',
  brightness: 'Brightness',
  saturation: 'Saturation',
  colorNumber: (n: number) => `Color ${n}`,
  rematch: 'Match areas to my edited colors',
  baseAndWalls: 'Base and walls',
  resetColors: 'Reset colors',

  print: 'Print',
  longestSide: 'Longest side mm',
  heightScale: 'Height scale ×',
  base: 'Base mm',

  cancel: 'Cancel',
  selectArea: 'Select an area first',
  update: 'Update 3D model',
  create: 'Create 3D model',
  credit: (credit: string) => `Credit: ${credit}`,
  copy: 'Copy',
  copied: 'Copied',
  /** Text before, in and after the link to the terms. */
  consent: ['I will credit the data sources myself when I publish, share or sell this model or prints of it, and I accept the ', 'terms of use', '.'],
  formats: { '3mf': 'multicolor print', stl: 'no color', glb: 'textured model' },
  writing: 'Writing file…',
  links: { terms: 'Terms', privacy: 'Privacy', credits: 'Credits' },

  mapPane: 'Map',
  modelPane: '3D model',
  modelInfo: (size: string, heights: string, millions: string) => `${size} mm · ${heights} m a.s.l. · ${millions} M triangles`,
  outdated: 'Settings changed. Update the model to see them.',
  showModel: 'Show 3D model',
  hideModel: 'Hide',
  resizeSettings: 'Resize settings',
  resizePanes: 'Resize map and 3D model',
  resizeHint: 'Drag to resize, double-click to reset',

  map: {
    search: 'Search',
    searchHint: 'Search place or address',
    map: 'Map',
    aerial: 'Aerial',
    terrain: 'Terrain',
    failed: 'The map could not be loaded. Check your connection and reload.',
    move: 'Move',
    resize: 'Resize',
    rotate: 'Rotate',
    moveCorner: 'Move corner',
    addCorner: 'Add corner',
    controls: {
      'Map.Title': 'Map',
      'Marker.Title': 'Map marker',
      'AttributionControl.ToggleAttribution': 'Toggle attribution',
      'NavigationControl.ResetBearing': 'Drag to rotate map, click to reset north',
      'NavigationControl.ZoomIn': 'Zoom in',
      'NavigationControl.ZoomOut': 'Zoom out',
    },
  },

  progress: {
    starting: 'Starting',
    terrain: 'Terrain',
    overview: 'Terrain overview',
    buildings: 'Buildings',
    bridges: 'Bridges',
    vegetation: 'Vegetation',
    photo: 'Aerial photo',
    map: 'Map image',
    building: 'Building model',
    writing: 'Writing file',
  },
  errors: {
    checkPrint: 'Please check print size, height scale and base.',
    copyFailed: 'Copying failed. The credits are also listed at the bottom under "Credits".',
    crashed: 'The calculation crashed',
    noHeights: 'No height data here. Please select an area inside Switzerland.',
    noImagery: 'No imagery available for this area',
    tooSmall: 'The selected area is too small for this height detail',
    needsReduced: 'Multicolor export needs reduced colors',
    memory: 'Not enough memory for this detail. Choose coarser detail or a smaller area.',
  },
  unexpected: (detail: string) => `Something went wrong: ${detail}`,

  legal: {
    label: 'Terms, privacy and credits',
    terms: 'Terms of use',
    termsText: `
      <p>Swiss 3D Map Export is a free, private project run by Tim Arnold, Switzerland ("the operator"). By exporting a model you accept these terms.</p>
      <h3>Your responsibility</h3>
      <p>You are responsible for how you use exported files and prints made from them. This includes crediting the data sources and respecting the rights of third parties and the applicable law.</p>
      <p>When you publish, share or sell a model, pictures of it or prints of it, add the credit shown next to the download. The data providers' own terms apply:
        ${link('https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices', 'swisstopo free geodata')},
        ${link('https://www.swisstopo.admin.ch/en/height-model-swissaltiregio', 'swissALTIRegio')} and
        ${link('https://www.geo.admin.ch/en/general-terms-of-use-fsdi', 'geo.admin.ch')}.</p>
      <h3>No guarantee</h3>
      <p>The app and its exports are provided as is, without any guarantee of accuracy, completeness, timeliness, printability or availability. The app may change or be shut down at any time.</p>
      <p>Do not use the app or its exports for navigation, construction, surveying or anything safety-related.</p>
      <h3>Liability</h3>
      <p>The operator's liability is excluded as far as the law allows. Liability for intent and gross negligence remains unaffected.</p>
      <h3>Independence</h3>
      <p>This project is not affiliated with or endorsed by swisstopo or the Swiss Confederation.</p>
      <h3>Law and jurisdiction</h3>
      <p>Swiss law applies, excluding its conflict of law rules. The place of jurisdiction is the operator's place of residence in Switzerland. Mandatory consumer protection law and mandatory places of jurisdiction remain unaffected.</p>`,
    privacy: 'Privacy',
    privacyText: `
      <p>Responsible: Tim Arnold, Switzerland. Contact: <a href="mailto:arnold.tim2005@gmail.com">arnold.tim2005@gmail.com</a></p>
      <p>Models are calculated in your browser. Your selection, settings and exports are not sent to the operator. The app sets no cookies, stores nothing in your browser's storage, and uses no analytics or advertising.</p>
      <p><strong>swisstopo:</strong> your browser loads maps, heights, buildings and search results directly from servers of the Swiss federal geoportal (geo.admin.ch).
        They receive your IP address, technical browser data, the area you view or export, and what you type into the search field.
        swisstopo is responsible for this processing. Without it the app can't work.</p>
      <p><strong>Web server:</strong> this site runs on the operator's own server in Switzerland, without a hosting provider. It processes your IP address and technical browser data to deliver the site, but keeps no access logs. Only error messages may contain them.</p>
      <p>Under the applicable data protection law you can ask for access to, correction of or deletion of your personal data, and complain to a supervisory authority, in Switzerland the ${link('https://www.edoeb.admin.ch/en', 'FDPIC')}.</p>`,
    credits: 'Credits',
    creditsIntro: 'All data is loaded from swisstopo and processed by this app: cropped, resampled, combined and recolored.',
    data: 'Terrain, vegetation, buildings, bridges, cable cars and maps',
    dataCredit: '© swisstopo (swissALTI3D, swissSURFACE3D Raster, swissBUILDINGS3D, swissTLM3D, national maps, base map)',
    photos: 'Aerial photos',
    photosAbroad: 'Map view including neighboring countries:',
    baseMap: 'Base map outside Switzerland (map view only)',
    regio: 'Terrain of large areas, across the border and in the 3D map (swissALTIRegio)',
    software: 'Software',
    sourceCode: 'Source code',
    license: 'under the MIT license.',
    libraries: 'Licenses of the libraries used',
  },
}

export type Messages = typeof en
export type ProgressLabel = keyof Messages['progress']
/** Used as the message of errors that have a translation. */
export type ErrorCode = keyof Messages['errors']
