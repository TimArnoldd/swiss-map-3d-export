<script setup lang="ts">
import { useTemplateRef } from 'vue'

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

defineExpose({ open: () => dialog.value!.showModal() })
</script>

<template>
  <dialog ref="dialog" aria-labelledby="about" @click.self="dialog!.close()">
    <div class="content">
      <form method="dialog"><button>Close</button></form>

      <h2 id="about">About</h2>
      <p>[Placeholder: what Swiss 3D Map Export is and who it is for.]</p>
      <h3>Why I built this</h3>
      <p>[Placeholder: the story behind the project.]</p>
      <h3>About me</h3>
      <p>[Placeholder: a few words about yourself.]</p>
      <h3>Feedback</h3>
      <p>[Placeholder: how to get in touch or report a problem.]</p>
    </div>
  </dialog>
</template>

<style scoped src="./dialog.css"></style>
