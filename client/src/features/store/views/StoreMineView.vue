<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { StoreListing } from '@bookorbit/types'
import { fetchMyStoreListings, storeCoverUrl } from '../api/store.api'

defineOptions({ name: 'StoreMineView' })

const { t } = useI18n()
const listings = ref<StoreListing[]>([])
const error = ref('')

async function load() {
  try {
    listings.value = await fetchMyStoreListings()
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.loadFailed')
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 md:p-6">
    <RouterLink class="text-sm text-muted-foreground" :to="{ name: 'store' }">{{ t('store.back') }}</RouterLink>
    <h1 class="text-2xl font-semibold text-foreground">{{ t('store.mine') }}</h1>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <p v-else-if="listings.length === 0" class="text-sm text-muted-foreground">{{ t('store.mineEmpty') }}</p>
    <div v-else class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <RouterLink
        v-for="listing in listings"
        :key="listing.id"
        class="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
        :to="{ name: 'book-detail', params: { bookId: listing.bookId } }"
      >
        <img class="aspect-[2/3] w-full rounded-md bg-muted object-cover" :src="storeCoverUrl(listing.id)" :alt="listing.title" />
        <span class="line-clamp-2 text-sm font-medium">{{ listing.title }}</span>
      </RouterLink>
    </div>
  </div>
</template>
