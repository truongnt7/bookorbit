<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { StoreListing } from '@bookorbit/types'
import { usePermissions } from '@/features/auth/composables/usePermissions'
import { fetchStoreListings, storeCoverUrl } from '../api/store.api'

defineOptions({ name: 'StoreView' })

const { t } = useI18n()
const { hasPermission, isSuperuser } = usePermissions()
const canManage = computed(() => isSuperuser.value || hasPermission('manage_store'))
const listings = ref<StoreListing[]>([])
const total = ref(0)
const page = ref(1)
const query = ref('')
const kind = ref('')
const audience = ref('')
const access = ref('')
const loading = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await fetchStoreListings({
      q: query.value.trim() || undefined,
      kind: kind.value || undefined,
      audience: audience.value || undefined,
      access: access.value || undefined,
      page: page.value,
    })
    listings.value = result.items
    total.value = result.total
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('store.loadFailed')
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  page.value = 1
  void load()
}

function previousPage() {
  if (page.value <= 1) return
  page.value -= 1
  void load()
}

function nextPage() {
  if (page.value * 24 >= total.value) return
  page.value += 1
  void load()
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
    <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="text-2xl font-semibold text-foreground">{{ t('store.title') }}</h1>
        <p class="text-sm text-muted-foreground">{{ t('store.subtitle') }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <RouterLink class="rounded-md border border-border px-3 py-2 text-sm" :to="{ name: 'store-mine' }">{{ t('store.mine') }}</RouterLink>
        <RouterLink v-if="canManage" class="rounded-md border border-border px-3 py-2 text-sm" :to="{ name: 'store-manage' }">{{
          t('store.manage')
        }}</RouterLink>
      </div>
    </div>

    <form class="grid gap-3 md:grid-cols-4" @submit.prevent="applyFilters">
      <input v-model="query" class="rounded-md border border-border bg-background px-3 py-2 text-sm" :placeholder="t('store.search')" />
      <select v-model="kind" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
        <option value="">{{ t('store.allKinds') }}</option>
        <option value="material">{{ t('store.kind.material') }}</option>
        <option value="ebook">{{ t('store.kind.ebook') }}</option>
        <option value="audiobook">{{ t('store.kind.audiobook') }}</option>
      </select>
      <select v-model="audience" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
        <option value="">{{ t('store.allAudiences') }}</option>
        <option value="public">{{ t('store.audience.public') }}</option>
        <option value="school">{{ t('store.audience.school') }}</option>
      </select>
      <select v-model="access" class="rounded-md border border-border bg-background px-3 py-2 text-sm">
        <option value="">{{ t('store.allAccess') }}</option>
        <option value="free">{{ t('store.access.free') }}</option>
        <option value="paid">{{ t('store.access.paid') }}</option>
      </select>
      <button class="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground md:col-span-4 md:w-fit" type="submit">
        {{ t('store.apply') }}
      </button>
    </form>

    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <p v-else-if="loading" class="text-sm text-muted-foreground">{{ t('store.loading') }}</p>
    <p v-else-if="listings.length === 0" class="text-sm text-muted-foreground">{{ t('store.empty') }}</p>

    <div v-else class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <RouterLink
        v-for="listing in listings"
        :key="listing.id"
        class="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
        :to="{ name: 'store-listing', params: { id: listing.id } }"
      >
        <img class="aspect-[2/3] w-full rounded-md bg-muted object-cover" :src="storeCoverUrl(listing.id)" :alt="listing.title" />
        <span class="line-clamp-2 text-sm font-medium text-foreground">{{ listing.title }}</span>
        <span class="text-xs text-muted-foreground">
          {{ listing.access === 'free' ? t('store.access.free') : t('store.price', { price: listing.priceVnd }) }}
        </span>
      </RouterLink>
    </div>

    <div class="flex gap-2">
      <button class="rounded-md border border-border px-3 py-2 text-sm" type="button" @click="previousPage">{{ t('store.previous') }}</button>
      <button class="rounded-md border border-border px-3 py-2 text-sm" type="button" @click="nextPage">{{ t('store.next') }}</button>
    </div>
  </div>
</template>
