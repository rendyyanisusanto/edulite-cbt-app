<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useApprovalStore } from '@/stores/approval'
import { useUiStore } from '@/stores/ui'
import {
  Search,
  ArrowLeft,
  User,
  BookOpen,
  CheckCircle2,
  XCircle,
  UserCheck,
} from 'lucide-vue-next'
import BaseButton from '@/components/common/BaseButton.vue'

const approvalStore = useApprovalStore()
const uiStore = useUiStore()

const selectedStudentId = ref(null)
const studentSearch = ref('')
const studentStatusFilter = ref('all')

const examSearch = ref('')
const examApprovalFilter = ref('all')

const loadStudents = async ({ silent = false } = {}) => {
  try {
    await approvalStore.fetchStudents(
      {
        search: studentSearch.value,
        status: studentStatusFilter.value,
      },
      { silent }
    )
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memuat daftar siswa', 'error')
  }
}

const loadStudentDetail = async (studentId, { silent = false } = {}) => {
  try {
    await approvalStore.fetchStudentDetail(
      studentId,
      {
        search: examSearch.value,
        status: examApprovalFilter.value,
      },
      { silent }
    )
  } catch (error) {
    uiStore.addToast(approvalStore.error || 'Gagal memuat detail ujian siswa', 'error')
  }
}

onMounted(() => {
  loadStudents()
})

let studentTimer = null
watch([studentSearch, studentStatusFilter], () => {
  clearTimeout(studentTimer)
  studentTimer = setTimeout(() => {
    loadStudents()
  }, 250)
})

let detailTimer = null
watch([examSearch, examApprovalFilter], () => {
  if (!selectedStudentId.value) return
  clearTimeout(detailTimer)
  detailTimer = setTimeout(() => {
    loadStudentDetail(selectedStudentId.value)
  }, 250)
})

const students = computed(() => approvalStore.students)
const currentStudent = computed(() => approvalStore.currentStudent)
const participations = computed(() => approvalStore.studentParticipations)

const selectStudent = async (studentId) => {
  selectedStudentId.value = studentId
  examSearch.value = ''
  examApprovalFilter.value = 'all'
  await loadStudentDetail(studentId)
}

const backToList = async () => {
  selectedStudentId.value = null
  await loadStudents()
}

const toggleApproval = async (item) => {
  if (approvalStore.updating) return
  const targetApproved = !item.is_approved
  try {
    await approvalStore.updateParticipantApproval(item.participantId, targetApproved)
    uiStore.addToast(
      targetApproved ? 'Approval berhasil disimpan' : 'Approval berhasil dibatalkan',
      'success'
    )
    await loadStudentDetail(selectedStudentId.value, { silent: true })
    await loadStudents({ silent: true })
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
    <!-- LIST SISWA -->
    <div v-if="!selectedStudentId" class="space-y-4">
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div class="relative flex-1">
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="studentSearch"
            type="text"
            placeholder="Cari nama siswa, NIS/NISN, atau kelas..."
            class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
          />
        </div>
        <select
          v-model="studentStatusFilter"
          class="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue"
        >
          <option value="all">Semua Status Approval</option>
          <option value="approved">Semua Ujian Disetujui</option>
          <option value="partial">Sebagian Disetujui</option>
          <option value="unapproved">Belum Ada yang Disetujui</option>
        </select>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div v-if="approvalStore.loadingStudents" class="p-6 space-y-3">
          <div v-for="i in 5" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-lg"></div>
        </div>

        <div v-else-if="students.length === 0" class="p-12 text-center text-slate-500">
          Tidak ada data siswa peserta ujian yang ditemukan.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th class="px-5 py-3.5">No</th>
                <th class="px-5 py-3.5">Nama Siswa</th>
                <th class="px-5 py-3.5">NIS / NISN</th>
                <th class="px-5 py-3.5">Kelas</th>
                <th class="px-5 py-3.5 text-center">Total Ujian</th>
                <th class="px-5 py-3.5 text-center">Disetujui</th>
                <th class="px-5 py-3.5 text-center">Belum Disetujui</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr
                v-for="(s, idx) in students"
                :key="s.studentId"
                class="hover:bg-slate-50/70 transition-colors"
              >
                <td class="px-5 py-4 text-slate-500 font-medium">{{ idx + 1 }}</td>
                <td class="px-5 py-4 font-semibold text-slate-900">{{ s.studentName }}</td>
                <td class="px-5 py-4 text-slate-600 font-mono text-xs">
                  {{ s.nis || '-' }}<span v-if="s.nisn"> / {{ s.nisn }}</span>
                </td>
                <td class="px-5 py-4 text-slate-700">{{ s.className }}</td>
                <td class="px-5 py-4 text-center font-semibold text-slate-800">{{ s.totalSchedules }}</td>
                <td class="px-5 py-4 text-center">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                    {{ s.approvedCount }}
                  </span>
                </td>
                <td class="px-5 py-4 text-center">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                    {{ s.unapprovedCount }}
                  </span>
                </td>
                <td class="px-5 py-4 text-right">
                  <BaseButton variant="outline" @click="selectStudent(s.studentId)">
                    Lihat Ujian
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- DETAIL UJIAN PER SISWA -->
    <div v-else class="space-y-6">
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div class="flex items-start gap-4">
          <button
            @click="backToList"
            class="mt-1 p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-colors shrink-0"
            title="Kembali ke daftar siswa"
          >
            <ArrowLeft class="w-5 h-5" />
          </button>
          <div>
            <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
              <User class="w-5 h-5 text-primary-blue" />
              {{ currentStudent?.studentName }}
            </h2>
            <p class="text-sm text-slate-500 mt-1">
              NIS/NISN: {{ currentStudent?.nis || '-' }}<span v-if="currentStudent?.nisn"> / {{ currentStudent?.nisn }}</span>
              &bull; Kelas {{ currentStudent?.className }}
            </p>
          </div>
        </div>

        <!-- Ringkasan -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div class="bg-slate-50 rounded-lg p-4 border border-slate-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 uppercase">Total Ujian</p>
              <p class="text-2xl font-bold text-slate-900 mt-1">{{ currentStudent?.totalSchedules || 0 }}</p>
            </div>
            <BookOpen class="w-8 h-8 text-slate-400" />
          </div>
          <div class="bg-green-50 rounded-lg p-4 border border-green-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-green-700 uppercase">Sudah Disetujui</p>
              <p class="text-2xl font-bold text-green-700 mt-1">{{ currentStudent?.approvedCount || 0 }}</p>
            </div>
            <CheckCircle2 class="w-8 h-8 text-green-500" />
          </div>
          <div class="bg-amber-50 rounded-lg p-4 border border-amber-200/70 flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-amber-700 uppercase">Belum Disetujui</p>
              <p class="text-2xl font-bold text-amber-700 mt-1">{{ currentStudent?.unapprovedCount || 0 }}</p>
            </div>
            <XCircle class="w-8 h-8 text-amber-500" />
          </div>
        </div>
      </div>

      <!-- Tabel Ujian Siswa -->
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div class="relative flex-1 max-w-md">
            <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              v-model="examSearch"
              type="text"
              placeholder="Cari mata pelajaran, ujian, atau guru..."
              class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-blue"
            />
          </div>
          <select
            v-model="examApprovalFilter"
            class="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue"
          >
            <option value="all">Semua Status</option>
            <option value="approved">Sudah Disetujui</option>
            <option value="unapproved">Belum Disetujui</option>
          </select>
        </div>

        <div v-if="approvalStore.loadingStudentDetail" class="p-6 space-y-3">
          <div v-for="i in 4" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-lg"></div>
        </div>

        <div v-else-if="participations.length === 0" class="p-12 text-center text-slate-500">
          Tidak ada jadwal ujian yang ditemukan untuk siswa ini.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th class="px-5 py-3.5">No</th>
                <th class="px-5 py-3.5">Nama Ujian / Event</th>
                <th class="px-5 py-3.5">Mata Pelajaran</th>
                <th class="px-5 py-3.5">Guru Pengampu</th>
                <th class="px-5 py-3.5">Jadwal Ujian</th>
                <th class="px-5 py-3.5">Status Approval</th>
                <th class="px-5 py-3.5">Waktu Approval</th>
                <th class="px-5 py-3.5">Admin Approval</th>
                <th class="px-5 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr
                v-for="(item, idx) in participations"
                :key="item.participantId"
                class="hover:bg-slate-50/70 transition-colors"
              >
                <td class="px-5 py-3.5 text-slate-500 font-medium">{{ idx + 1 }}</td>
                <td class="px-5 py-3.5 font-medium text-slate-900">{{ item.examTitle }}</td>
                <td class="px-5 py-3.5 font-semibold text-slate-800">{{ item.subjectName }}</td>
                <td class="px-5 py-3.5 text-slate-600">{{ item.teacherName }}</td>
                <td class="px-5 py-3.5 text-slate-600">
                  <div>{{ formatDate(item.start_at) }}</div>
                  <div class="text-xs text-slate-500">
                    {{ formatTime(item.start_at) }} - {{ formatTime(item.end_at) }}
                  </div>
                </td>
                <td class="px-5 py-3.5">
                  <span
                    v-if="item.is_approved"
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
                  {{ item.is_approved ? formatDateTime(item.approved_at) : '-' }}
                </td>
                <td class="px-5 py-3.5 text-slate-600">
                  <span v-if="item.is_approved && item.approvedByName" class="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                    <UserCheck class="w-3.5 h-3.5 text-slate-400" /> {{ item.approvedByName }}
                  </span>
                  <span v-else class="text-slate-400">-</span>
                </td>
                <td class="px-5 py-3.5 text-center">
                  <label class="inline-flex items-center justify-center cursor-pointer">
                    <input
                      type="checkbox"
                      :checked="Boolean(item.is_approved)"
                      :disabled="approvalStore.updating"
                      @click.prevent="toggleApproval(item)"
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
