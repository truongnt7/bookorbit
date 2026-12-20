<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { StoreBookCandidate, StoreListing, StoreOrder } from '@bookorbit/types'
import {
  createStoreListing,
  decideStoreOrder,
  fetchManagedStoreListings,
  fetchPendingStoreOrders,
  grantStoreAccess,
  searchStoreBooks,
  updateStoreListing,
} from '../api/store.api'

defineOptions({ name: 'StoreManageView' })

const { t } = useI18n()
const listings = ref<StoreListing[]>([])
const orders = ref<StoreOrder[]>([])
const candidates = ref<StoreBookCandidate[]>([])
const bookQuery = ref('')
const selectedBookId = ref<number | null>(null)
const summary = ref('')
const kind = ref('material')
const audience = ref('both')
const access = ref('free')
const priceVnd = ref(0)
const grantUserId = ref('')
const grantListingId = ref('')
const error = ref('')

async function load() {
  error.value = ''
  try {
    const [page, pending] = await Promise.all([fetchManagedStoreListings({ page: 1 }), fetchPendingStoreOrders()])
    listings.value = page.items
    orders.value = pending
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.loadFailed')
  }
}

async function searchBooks() {
  if (!bookQuery.value.trim()) return
  candidates.value = await searchStoreBooks(bookQuery.value.trim())
}

function chooseBook(bookId: number) {
  selectedBookId.value = bookId
}

async function publish() {
  if (!selectedBookId.value) return
  error.value = ''
  try {
    await createStoreListing({
      bookId: selectedBookId.value,
      summary: summary.value.trim() || undefined,
      kind: kind.value,
      audience: audience.value,
      access: access.value,
      priceVnd: access.value === 'free' ? 0 : Number(priceVnd.value),
      status: 'published',
    })
    selectedBookId.value = null
    summary.value = ''
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.saveFailed')
  }
}

async function unpublish(id: number) {
  await updateStoreListing(id, { status: 'draft' })
  await load()
}

async function markPaid(id: number) {
  await decideStoreOrder(id, 'paid')
  await load()
}

async function cancelOrder(id: number) {
  await decideStoreOrder(id, 'cancelled')
  await load()
}

async function grant() {
  const userId = Number(grantUserId.value)
  const listingId = Number(grantListingId.value)
  if (!userId || !listingId) return
  await grantStoreAccess(userId, listingId)
  grantUserId.value = ''
  grantListingId.value = ''
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
    <RouterLink class="text-sm text-muted-foreground" :to="{ name: 'store' }">{{ t('store.back') }}</RouterLink>
    <h1 class="text-2xl font-semibold text-foreground">{{ t('store.manage') }}</h1>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

    <form class="flex flex-col gap-3 rounded-lg border border-border p-4" @submit.prevent="publish">
      <div class="flex gap-2">
        <input
          v-model="bookQuery"
          class="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
          :placeholder="t('store.searchBooks')"
        />
        <button class="rounded-md border border-border px-3 py-2 text-sm" type="button" @click="searchBooks">{{ t('store.search') }}</button>
      </div>
      <button
        v-for="candidate in candidates"
        :key="candidate.bookId"
        class="rounded-md border border-border px-3 py-2 text-left text-sm"
        type="button"
        @click="chooseBook(candidate.bookId)"
      >
        {{ candidate.title }}
      </button>
      <p v-if="selectedBookId" class="text-sm">{{ t('store.selectedBook', { id: selectedBookId }) }}</p>
      <textarea v-model="summary" class="rounded-md border border-border bg-background px-3 py-2 text-sm" :placeholder="t('store.summary')" />
      <div class="grid gap-2 md:grid-cols-4">
        <select v-model="kind" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
          <option value="material">{{ t('store.kind.material') }}</option>
          <option value="ebook">{{ t('store.kind.ebook') }}</option>
          <option value="audiobook">{{ t('store.kind.audiobook') }}</option>
        </select>
        <select v-model="audience" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
          <option value="public">{{ t('store.audience.public') }}</option>
          <option value="school">{{ t('store.audience.school') }}</option>
          <option value="both">{{ t('store.audience.both') }}</option>
        </select>
        <select v-model="access" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
          <option value="free">{{ t('store.access.free') }}</option>
          <option value="paid">{{ t('store.access.paid') }}</option>
        </select>
        <input v-model="priceVnd" class="rounded-md border border-border bg-background px-3 py-2 text-sm" type="number" min="0" />
      </div>
      <button class="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" type="submit">{{ t('store.publish') }}</button>
    </form>

    <section class="flex flex-col gap-2">
      <h2 class="text-lg font-medium">{{ t('store.pendingOrders') }}</h2>
      <p v-if="orders.length === 0" class="text-sm text-muted-foreground">{{ t('store.noOrders') }}</p>
      <div v-for="order in orders" :key="order.id" class="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
        <span>{{ order.title }} · {{ t('store.price', { price: order.amountVnd }) }} · #{{ order.userId }}</span>
        <span class="flex gap-2">
          <button class="rounded-md bg-primary px-3 py-1 text-primary-foreground" type="button" @click="markPaid(order.id)">
            {{ t('store.markPaid') }}
          </button>
          <button class="rounded-md border border-border px-3 py-1" type="button" @click="cancelOrder(order.id)">{{ t('store.cancelOrder') }}</button>
        </span>
      </div>
    </section>

    <section class="flex flex-col gap-2">
      <h2 class="text-lg font-medium">{{ t('store.listings') }}</h2>
      <div v-for="listing in listings" :key="listing.id" class="flex items-center justify-between rounded-md border border-border p-3 text-sm">
        <span>{{ listing.title }} · {{ listing.status }}</span>
        <button v-if="listing.status === 'published'" class="rounded-md border border-border px-3 py-1" type="button" @click="unpublish(listing.id)">
          {{ t('store.unpublish') }}
        </button>
      </div>
    </section>

    <form class="flex flex-wrap gap-2" @submit.prevent="grant">
      <input v-model="grantUserId" class="rounded-md border border-border bg-background px-3 py-2 text-sm" :placeholder="t('store.userId')" />
      <input v-model="grantListingId" class="rounded-md border border-border bg-background px-3 py-2 text-sm" :placeholder="t('store.listingId')" />
      <button class="rounded-md border border-border px-3 py-2 text-sm" type="submit">{{ t('store.grant') }}</button>
    </form>
  </div>
</template>
