<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { StoreListing } from '@bookorbit/types'
import { claimStoreListing, fetchStoreListing, orderStoreListing, storeCoverUrl } from '../api/store.api'

defineOptions({ name: 'StoreListingView' })

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const listing = ref<StoreListing | null>(null)
const error = ref('')
const busy = ref(false)

const listingId = computed(() => Number(route.params.id))

async function load() {
  error.value = ''
  try {
    listing.value = await fetchStoreListing(listingId.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.loadFailed')
  }
}

async function claim() {
  busy.value = true
  error.value = ''
  try {
    listing.value = await claimStoreListing(listingId.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.claimFailed')
  } finally {
    busy.value = false
  }
}

async function order() {
  busy.value = true
  error.value = ''
  try {
    await orderStoreListing(listingId.value)
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.orderFailed')
  } finally {
    busy.value = false
  }
}

function openBook() {
  if (!listing.value) return
  void router.push({ name: 'book-detail', params: { bookId: listing.value.bookId } })
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-6">
    <RouterLink class="text-sm text-muted-foreground" :to="{ name: 'store' }">{{ t('store.back') }}</RouterLink>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <div v-if="listing" class="grid gap-6 md:grid-cols-[12rem_1fr]">
      <img class="aspect-[2/3] w-full rounded-lg bg-muted object-cover" :src="storeCoverUrl(listing.id)" :alt="listing.title" />
      <div class="flex flex-col gap-3">
        <h1 class="text-2xl font-semibold text-foreground">{{ listing.title }}</h1>
        <p class="text-sm text-muted-foreground">{{ listing.summary || t('store.noSummary') }}</p>
        <p class="text-sm text-foreground">
          {{ listing.access === 'free' ? t('store.access.free') : t('store.price', { price: listing.priceVnd }) }}
        </p>
        <p class="text-sm text-muted-foreground">{{ t(`store.audience.${listing.audience}`) }} · {{ t(`store.kind.${listing.kind}`) }}</p>
        <button v-if="listing.entitled" class="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" type="button" @click="openBook">
          {{ t('store.open') }}
        </button>
        <button
          v-else-if="listing.access === 'free'"
          class="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
          type="button"
          :disabled="busy"
          @click="claim"
        >
          {{ t('store.claim') }}
        </button>
        <p v-else-if="listing.pendingOrderId" class="text-sm text-muted-foreground">{{ t('store.pendingOrder') }}</p>
        <button v-else class="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" type="button" :disabled="busy" @click="order">
          {{ t('store.order') }}
        </button>
      </div>
    </div>
  </div>
</template>
