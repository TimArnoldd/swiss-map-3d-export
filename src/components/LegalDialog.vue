<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { BASE_MAP_CREDIT, PHOTO_CREDIT } from '../lib/credits'
import { t } from '../lib/i18n'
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
  <dialog ref="dialog" :aria-label="t.legal.label" @click.self="dialog!.close()">
    <div class="content">
      <form method="dialog"><button>{{ t.close }}</button></form>

      <h2 id="terms">{{ t.legal.terms }}</h2>
      <div class="text" v-html="t.legal.termsText" />

      <h2 id="privacy">{{ t.legal.privacy }}</h2>
      <div class="text" v-html="t.legal.privacyText" />

      <h2 id="credits">{{ t.legal.credits }}</h2>
      <p>{{ t.legal.creditsIntro }}</p>
      <dl>
        <dt>{{ t.legal.data }}</dt>
        <dd>{{ t.legal.dataCredit }}</dd>
        <dt>{{ t.legal.photos }}</dt>
        <dd>SWISSIMAGE © swisstopo. {{ t.legal.photosAbroad }} © {{ PHOTO_CREDIT }}</dd>
        <dt>{{ t.legal.baseMap }}</dt>
        <dd v-html="BASE_MAP_CREDIT" />
        <dt>{{ t.legal.regio }}</dt>
        <dd>{{ REGIO_CREDIT }}</dd>
        <dt>{{ t.legal.software }}</dt>
        <dd>
          <a :href="REPO" target="_blank" rel="noopener">{{ t.legal.sourceCode }}</a> {{ t.legal.license }}
          <a href="./licenses.txt" target="_blank">{{ t.legal.libraries }}</a>
        </dd>
      </dl>
    </div>
  </dialog>
</template>

<style scoped src="./dialog.css"></style>
