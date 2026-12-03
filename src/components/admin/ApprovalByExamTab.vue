<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useApprovalStore } from '@/stores/approval'
import { useUiStore } from '@/stores/ui'
import {
  Search,
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  UserCheck,
  CheckSquare,
  Square,
} from 'lucide-vue-next'
import BaseButton from '@/components/common/BaseButton.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'

const approvalStore = useApprovalStore()
const uiStore = useUiStore()

const selectedScheduleId = ref(null)
const scheduleSearch = ref('')
const scheduleStatusFilter = ref('')

const participantSearch = ref('')
const approvalFilter = ref('all') // 'all' | 'approved' | 'unapproved'

const loadSchedules = async () => {
  try {
    await approvalStore.fetchSchedules()
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memuat daftar jadwal ujian', 'error')
  }
}

const loadScheduleDetail = async (scheduleId, { silent = false } = {}) => {
  try {
    await approvalStore.fetchScheduleDetail(
      scheduleId,
      {
        search: participantSearch.value,
        status: approvalFilter.value,
      },
      { silent }
    )
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memuat detail peserta', 'error')
  }
}

onMounted(() => {
  loadSchedules()
})

let searchTimer = null
watch([participantSearch, approvalFilter], () => {
  if (!selectedScheduleId.value) return
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    loadScheduleDetail(selectedScheduleId.value)
  }, 250)
})

const filteredSchedules = computed(() => {
  const q = scheduleSearch.value.trim().toLowerCase()
  return approvalStore.schedules.filter((s) => {
    const matchSearch =
      !q ||
      s.examTitle?.toLowerCase().includes(q) ||
      s.subjectName?.toLowerCase().includes(q) ||
      s.className?.toLowerCase().includes(q) ||
      s.teacherName?.toLowerCase().includes(q) ||
      s.name?.toLowerCase().includes(q)
    const matchStatus = scheduleStatusFilter.value ? s.status === scheduleStatusFilter.value : true
    return matchSearch && matchStatus
  })
})

const currentSchedule = computed(() => approvalStore.currentSchedule)
const participants = computed(() => approvalStore.scheduleParticipants)

const selectSchedule = async (scheduleId) => {
  selectedScheduleId.value = scheduleId
  participantSearch.value = ''
  approvalFilter.value = 'all'
  await loadScheduleDetail(scheduleId)
}

const backToList = async () => {
  selectedScheduleId.value = null
  await loadSchedules()
}

const toggleSingleApproval = async (participant) => {
  if (approvalStore.updating) return
  const targetApproved = !participant.is_approved
  try {
    await approvalStore.updateParticipantApproval(participant.participantId, targetApproved)
    uiStore.addToast(
      targetApproved ? 'Peserta berhasil disetujui' : 'Approval peserta berhasil dibatalkan',
      'success'
    )
    await loadScheduleDetail(selectedScheduleId.value, { silent: true })
    await approvalStore.fetchSchedules({}, { silent: true })
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memperbarui status approval', 'error')
  }
}

const handleBulkApproval = async (targetApproved) => {
  if (approvalStore.updating) return
  const targetList = participants.value.filter((p) =>
    targetApproved ? !p.is_approved : Boolean(p.is_approved)
  )
  if (targetList.length === 0) {
    uiStore.addToast(
      targetApproved
        ? 'Semua peserta pada daftar saat ini sudah disetujui.'
        : 'Tidak ada peserta berstatus disetujui pada daftar saat ini.',
      'info'
    )
    return
  }

  const ids = targetList.map((p) => p.participantId)
  try {
    await approvalStore.bulkUpdateScheduleApproval(selectedScheduleId.value, ids, targetApproved)
    uiStore.addToast(
      targetApproved
        ? `${ids.length} peserta berhasil disetujui`
        : `Approval ${ids.length} peserta berhasil dibatalkan`,
      'success'
    )
    await loadScheduleDetail(selectedScheduleId.value, { silent: true })
    await approvalStore.fetchSchedules({}, { silent: true })
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memperbarui status approval', 'error')
  }
}

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const formatTime = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr)
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
    .replace('.', ':')
}

const formatDateTime = (dateStr) => {
  if (!dateStr) return '-'
  return `${formatDate(dateStr)}, ${formatTime(dateStr)}`
}
</script>

<template>
  <div>
    <!-- LIST JADWAL UJIAN -->
    <div v-if="!selectedScheduleId" class="space-y-4">
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div class="relative flex-1">
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="scheduleSearch"
            type="text"
            placeholder="Cari ujian, mata pelajaran, kelas, atau guru..."
            class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
          />
        </div>
        <select
          v-model="scheduleStatusFilter"
          class="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue"
        >
          <option value="">Semua Status Jadwal</option>
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="OPEN">OPEN</option>
          <option value="CLOSED">CLOSED</option>
        </select>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div v-if="approvalStore.loadingSchedules" class="p-6 space-y-3">
          <div v-for="i in 5" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-lg"></div>
        </div>

        <div v-else-if="filteredSchedules.length === 0" class="p-12 text-center text-slate-500">
          Tidak ada jadwal ujian yang ditemukan.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th class="px-5 py-3.5">No</th>
                <th class="px-5 py-3.5">Ujian / Mapel</th>
                <th class="px-5 py-3.5">Kelas & Guru</th>
                <th class="px-5 py-3.5">Jadwal</th>
                <th class="px-5 py-3.5 text-center">Peserta</th>
                <th class="px-5 py-3.5 text-center">Disetujui</th>
                <th class="px-5 py-3.5 text-center">Belum Disetujui</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr
                v-for="(item, index) in filteredSchedules"
                :key="item.id"
                class="hover:bg-slate-50/70 transition-colors"
              >
                <td class="px-5 py-4 text-slate-500 font-medium">{{ index + 1 }}</td>
                <td class="px-5 py-4">
                  <div class="font-semibold text-slate-900">{{ item.subjectName }}</div>
                  <div class="text-xs text-slate-500 mt-0.5">{{ item.examTitle }}</div>
                </td>
                <td class="px-5 py-4">
                  <div class="font-medium text-slate-800">{{ item.className }}</div>
                  <div class="text-xs text-slate-500 mt-0.5">{{ item.teacherName }}</div>
                </td>
                <td class="px-5 py-4 text-slate-600">
                  <div class="font-medium">{{ formatDate(item.start_at) }}</div>
                  <div class="text-xs text-slate-500">
                    {{ formatTime(item.start_at) }} - {{ formatTime(item.end_at) }}
                  </div>
                </td>
                <td class="px-5 py-4 text-center font-semibold text-slate-800">
                  {{ item.participantCount }}
                </td>
                <td class="px-5 py-4 text-center">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                    {{ item.approvedCount }}
                  </span>
                </td>
                <td class="px-5 py-4 text-center">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                    {{ item.unapprovedCount }}
                  </span>
                </td>
                <td class="px-5 py-4 text-right">
                  <BaseButton variant="outline" @click="selectSchedule(item.id)">
                    Kelola Approval
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- DETAIL PESERTA PER JADWAL -->
    <div v-else class="space-y-6">
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div class="flex items-start gap-4">
            <button
              @click="backToList"
              class="mt-1 p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-colors shrink-0"
              title="Kembali ke daftar jadwal"
            >
              <ArrowLeft class="w-5 h-5" />
            </button>
            <div>
              <div class="flex items-center gap-3 flex-wrap">
                <h2 class="text-xl font-bold text-slate-900">{{ currentSchedule?.subjectName }}</h2>
                <StatusBadge v-if="currentSchedule?.status" :status="currentSchedule.status" />
              </div>
              <p class="text-sm text-slate-500 mt-1">
                {{ currentSchedule?.examTitle }} &bull; Kelas {{ currentSchedule?.className }} &bull; Guru: {{ currentSchedule?.teacherName }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-4 text-sm text-slate-600">
            <div class="flex items-center gap-1.5">
              <Calendar class="w-4 h-4 text-slate-400" />
              <span>{{ formatDate(currentSchedule?.start_at) }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Clock class="w-4 h-4 text-slate-400" />
              <span>{{ formatTime(currentSchedule?.start_at) }} - {{ formatTime(currentSchedule?.end_at) }}</span>
            </div>
          </div>
        </div>

        <!-- Ringkasan -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div class="bg-slate-50 rounded-lg p-4 border border-slate-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 uppercase">Total Peserta</p>
              <p class="text-2xl font-bold text-slate-900 mt-1">{{ currentSchedule?.participantCount || 0 }}</p>
            </div>
            <Users class="w-8 h-8 text-slate-400" />
          </div>
          <div class="bg-green-50 rounded-lg p-4 border border-green-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-green-700 uppercase">Sudah Disetujui</p>
              <p class="text-2xl font-bold text-green-700 mt-1">{{ currentSchedule?.approvedCount || 0 }}</p>
            </div>
            <CheckCircle2 class="w-8 h-8 text-green-500" />
          </div>
          <div class="bg-amber-50 rounded-lg p-4 border border-amber-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-amber-700 uppercase">Belum Disetujui</p>
              <p class="text-2xl font-bold text-amber-700 mt-1">{{ currentSchedule?.unapprovedCount || 0 }}</p>
            </div>
            <XCircle class="w-8 h-8 text-amber-500" />
          </div>
        </div>
      </div>

      <!-- Filter & Bulk Actions -->
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="relative flex-1 max-w-md">
              <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="participantSearch"
                type="text"
                placeholder="Cari nama siswa atau NIS/NISN..."
                class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-blue"
              />
            </div>
            <select
              v-model="approvalFilter"
              class="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue"
            >
              <option value="all">Semua Status</option>
              <option value="approved">Sudah Disetujui</option>
              <option value="unapproved">Belum Disetujui</option>
            </select>
          </div>

          <div class="flex items-center gap-2">
            <BaseButton variant="success" :disabled="approvalStore.updating || participants.length === 0" @click="handleBulkApproval(true)">
              <CheckSquare class="w-4 h-4 mr-1.5" /> Centang Semua
            </BaseButton>
            <BaseButton variant="secondary" :disabled="approvalStore.updating || participants.length === 0" @click="handleBulkApproval(false)">
              <Square class="w-4 h-4 mr-1.5" /> Batalkan Semua
            </BaseButton>
          </div>
        </div>

        <div v-if="approvalStore.loadingScheduleDetail" class="p-6 space-y-3">
          <div v-for="i in 5" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-lg"></div>
        </div>

        <div v-else-if="participants.length === 0" class="p-12 text-center text-slate-500">
          Tidak ada peserta yang sesuai dengan filter.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th class="px-5 py-3.5">No</th>
                <th class="px-5 py-3.5">Nama Siswa</th>
                <th class="px-5 py-3.5">NIS / NISN</th>
                <th class="px-5 py-3.5">Kelas</th>
                <th class="px-5 py-3.5">Status Approval</th>
                <th class="px-5 py-3.5">Waktu Approval</th>
                <th class="px-5 py-3.5">Admin Approval</th>
                <th class="px-5 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr
                v-for="(p, idx) in participants"
                :key="p.participantId"
                class="hover:bg-slate-50/70 transition-colors"
              >
                <td class="px-5 py-3.5 text-slate-500 font-medium">{{ idx + 1 }}</td>
                <td class="px-5 py-3.5 font-semibold text-slate-900">{{ p.studentName }}</td>
                <td class="px-5 py-3.5 text-slate-600 font-mono text-xs">
                  {{ p.nis || '-' }}<span v-if="p.nisn"> / {{ p.nisn }}</span>
                </td>
                <td class="px-5 py-3.5 text-slate-600">{{ p.className }}</td>
                <td class="px-5 py-3.5">
                  <span
                    v-if="p.is_approved"
                    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700"
                  >
                    <CheckCircle2 class="w-3.5 h-3.5" /> Disetujui
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700"
                  >
                    <XCircle class="w-3.5 h-3.5" /> Belum Disetujui
                  </span>
                </td>
                <td class="px-5 py-3.5 text-slate-600 text-xs">
                  {{ p.is_approved ? formatDateTime(p.approved_at) : '-' }}
                </td>
                <td class="px-5 py-3.5 text-slate-600">
                  <span v-if="p.is_approved && p.approvedByName" class="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                    <UserCheck class="w-3.5 h-3.5 text-slate-400" /> {{ p.approvedByName }}
                  </span>
                  <span v-else class="text-slate-400">-</span>
                </td>
                <td class="px-5 py-3.5 text-center">
                  <label class="inline-flex items-center justify-center cursor-pointer">
                    <input
                      type="checkbox"
                      :checked="Boolean(p.is_approved)"
                      :disabled="approvalStore.updating"
                      @click.prevent="toggleSingleApproval(p)"
                      class="w-4 h-4 text-primary-blue border-slate-300 rounded focus:ring-primary-blue cursor-pointer disabled:opacity-50"
                    />
                  </label>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
