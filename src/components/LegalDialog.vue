<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { BASE_MAP_CREDIT, PHOTO_CREDIT } from '../lib/credits'
import { REGIO_CREDIT } from '../lib/regio'

type Section = 'terms' | 'privacy' | 'credits'

const REPO = 'https://github.com/TimArnoldd/swiss-map-3d-export'
const dialog = useTemplateRef<HTMLDialogElement>('dialog')

function open(section: Section) {
  dialog.value!.showModal()
  dialog.value!.querySelector(`#${section}`)!.scrollIntoView()
}
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" aria-label="Terms, privacy and credits" @click.self="dialog!.close()">
    <div class="content">
      <form method="dialog"><button>Close</button></form>

      <h2 id="terms">Terms of use</h2>
      <p>Swiss 3D Map Export is a free, private project run by Tim Arnold, Switzerland ("the operator"). By exporting a model you accept these terms.</p>
      <h3>Your responsibility</h3>
      <p>You are responsible for how you use exported files and prints made from them. This includes crediting the data sources and respecting the rights of third parties and the applicable law.</p>
      <p>
        When you publish, share or sell a model, pictures of it or prints of it, add the credit shown next to the download. The data providers' own terms apply:
        <a href="https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices" target="_blank" rel="noopener">swisstopo free geodata</a>,
        <a href="https://www.swisstopo.admin.ch/en/height-model-swissaltiregio" target="_blank" rel="noopener">swissALTIRegio</a> and
        <a href="https://www.geo.admin.ch/en/general-terms-of-use-fsdi" target="_blank" rel="noopener">geo.admin.ch</a>.
      </p>
      <h3>No guarantee</h3>
      <p>The app and its exports are provided as is, without any guarantee of accuracy, completeness, timeliness, printability or availability. The app may change or be shut down at any time.</p>
      <p>Do not use the app or its exports for navigation, construction, surveying or anything safety-related.</p>
      <h3>Liability</h3>
      <p>The operator's liability is excluded as far as the law allows. Liability for intent and gross negligence remains unaffected.</p>
      <h3>Independence</h3>
      <p>This project is not affiliated with or endorsed by swisstopo or the Swiss Confederation.</p>
      <h3>Law and jurisdiction</h3>
      <p>Swiss law applies, excluding its conflict of law rules. The place of jurisdiction is the operator's place of residence in Switzerland. Mandatory consumer protection law and mandatory places of jurisdiction remain unaffected.</p>

      <h2 id="privacy">Privacy</h2>
      <p>Responsible: Tim Arnold, Switzerland. Contact: <a href="mailto:arnold.tim2005@gmail.com">arnold.tim2005@gmail.com</a></p>
      <p>Models are calculated in your browser. Your selection, settings and exports are not sent to the operator. The app sets no cookies, stores nothing in your browser's storage, and uses no analytics or advertising.</p>
      <p>
        <strong>swisstopo:</strong> your browser loads maps, heights, buildings and search results directly from servers of the Swiss federal geoportal (geo.admin.ch).
        They receive your IP address, technical browser data, the area you view or export, and what you type into the search field.
        swisstopo is responsible for this processing. Without it the app can't work.
      </p>
      <p><strong>Web server:</strong> this site runs on the operator's own server in Switzerland, without a hosting provider. It processes your IP address and technical browser data to deliver the site, but keeps no access logs. Only error messages may contain them.</p>
      <p>Under the applicable data protection law you can ask for access to, correction of or deletion of your personal data, and complain to a supervisory authority, in Switzerland the <a href="https://www.edoeb.admin.ch/en" target="_blank" rel="noopener">FDPIC</a>.</p>

      <h2 id="credits">Credits</h2>
      <p>All data is loaded from swisstopo and processed by this app: cropped, resampled, combined and recolored.</p>
      <dl>
        <dt>Terrain, vegetation, buildings, bridges, cable cars and maps</dt>
        <dd>© swisstopo (swissALTI3D, swissSURFACE3D Raster, swissBUILDINGS3D, swissTLM3D, national maps, base map)</dd>
        <dt>Aerial photos</dt>
        <dd>SWISSIMAGE © swisstopo. Map view including neighboring countries: © {{ PHOTO_CREDIT }}</dd>
        <dt>Base map outside Switzerland (map view only)</dt>
        <dd v-html="BASE_MAP_CREDIT" />
        <dt>Terrain of large areas, across the border and in the 3D map (swissALTIRegio)</dt>
        <dd>{{ REGIO_CREDIT }}</dd>
        <dt>Software</dt>
        <dd>
          <a :href="REPO" target="_blank" rel="noopener">Source code</a> under the MIT license.
          <a href="./licenses.txt" target="_blank">Licenses of the libraries used</a>
        </dd>
      </dl>
    </div>
  </dialog>
</template>

<style scoped>
dialog { width: min(680px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); padding: 0; border: 0; border-radius: 10px; color: inherit; overflow-y: auto; overscroll-behavior: contain; }
dialog::backdrop { background: #0007; }
.content { display: grid; gap: 9px; padding: 0 22px 22px; overflow-wrap: anywhere; }
form { position: sticky; top: 0; padding: 12px 0; background: #fff; text-align: right; }
h2 { margin-top: 18px; font-size: 18px; scroll-margin-top: 60px; }
h3 { margin: 6px 0 0; font-size: 14px; }
dl { display: grid; gap: 3px; margin: 0; }
dt { font-weight: 600; }
dd { margin: 0 0 8px; }
:deep(a) { color: inherit; }
</style>
