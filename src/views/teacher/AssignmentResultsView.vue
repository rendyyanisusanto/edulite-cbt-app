<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAssignmentStore } from '@/stores/assignment'
import { useResultStore } from '@/stores/result'
import { storeToRefs } from 'pinia'
import { ArrowLeft, Search, Filter, AlertCircle, Eye, Users, CheckCircle2, Clock, Activity, Printer } from 'lucide-vue-next'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import BaseInput from '@/components/common/BaseInput.vue'
import BaseSelect from '@/components/common/BaseSelect.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseModal from '@/components/common/BaseModal.vue'
import Skeleton from '@/components/common/Skeleton.vue'

const route = useRoute()
const router = useRouter()
const assignmentStore = useAssignmentStore()
const resultStore = useResultStore()

const { results, loading } = storeToRefs(resultStore)

const assignmentId = computed(() => Number(route.params.id))
const assignment = ref(null)

const assignmentResults = computed(() => resultStore.getResultsByAssignment(assignmentId.value))
const summary = computed(() => resultStore.getAssignmentSummary(assignmentId.value))

// Filters
const searchQuery = ref('')
const statusFilter = ref('semua')

const statusOptions = [
  { label: 'Semua Status', value: 'semua' },
  { label: 'Selesai', value: 'completed' },
  { label: 'Belum Selesai', value: 'pending' }
]

const filteredResults = computed(() => {
  let list = assignmentResults.value
  
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    list = list.filter(r => r.studentName.toLowerCase().includes(q))
  }
  
  if (statusFilter.value !== 'semua') {
    list = list.filter(r => r.status === statusFilter.value)
  }
  
  return list
})

const expiredCount = computed(() => assignmentResults.value.filter(r => r.attemptStatus === 'TIME_EXPIRED').length)
const regenerating = ref(false)
const showPrintModal = ref(false)
const generalNote = ref('')
const notes = ref({})

const openPrintModal = () => {
  if (filteredResults.value.length === 0) {
    alert('Tidak ada data hasil ujian untuk dicetak')
    return
  }
  showPrintModal.value = true
}

const statusLabel = (r) => {
  if (r.attemptStatus === 'TIME_EXPIRED') return 'Waktu Habis'
  return r.status === 'completed' ? 'Selesai' : 'Belum Selesai'
}
const statusClass = (r) => {
  if (r.attemptStatus === 'TIME_EXPIRED') return 'bg-red-100 text-red-700'
  return r.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
}

const regenerateExpired = async () => {
  regenerating.value = true
  try {
    const res = await resultStore.regenerateExpired(assignmentId.value)
    alert(res?.message || 'Berhasil digenerate ulang')
  } catch (e) {
    console.error(e)
    alert('Gagal generate ulang nilai')
  } finally {
    regenerating.value = false
  }
}

const exportPDF = () => {
  if (filteredResults.value.length === 0) {
    alert('Tidak ada data hasil ujian untuk dicetak')
    return
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const contentWidth = pageWidth - margin * 2

  const subjectName = assignment.value?.subject?.name || '-'
  const className = assignment.value?.class?.name || '-'
  const examTitle = assignment.value?.exam?.title || '-'
  const printDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  // Header
  doc.setFontSize(14)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(15, 23, 42)
  doc.text('LAPORAN HASIL UJIAN', margin, 16)

  doc.setFontSize(10.5)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(51, 65, 85)
  doc.text(`${subjectName} — ${className}`, margin, 22)

  doc.setDrawColor(37, 99, 235)
  doc.setLineWidth(0.6)
  doc.line(margin, 25, pageWidth - margin, 25)

  // Metadata & Summary Box
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.3)
  doc.roundedRect(margin, 29, contentWidth, 18, 2, 2, 'FD')

  doc.setFontSize(9)
  doc.setTextColor(51, 65, 85)
  doc.setFont(undefined, 'bold')
  doc.text('Ujian:', margin + 4, 35)
  doc.setFont(undefined, 'normal')
  doc.text(examTitle, margin + 15, 35)

  doc.setFont(undefined, 'bold')
  doc.text('Ringkasan:', margin + 4, 42)
  doc.setFont(undefined, 'normal')
  doc.text(
    `Peserta: ${summary.value.participants}   |   Selesai: ${summary.value.completed}   |   Belum Selesai: ${summary.value.pending}   |   Rata-rata: ${summary.value.average}`,
    margin + 23,
    42
  )

  const tableData = filteredResults.value.map((r, index) => [
    index + 1,
    r.studentName,
    `${r.objective?.correct || 0} / ${r.objective?.wrong || 0}`,
    r.essay?.total > 0 ? `${r.essay?.graded || 0} / ${r.essay?.total}` : '-',
    r.gradingStatus === 'WAITING_ESSAY_GRADING' ? 'Menunggu' : (r.score ?? 0),
    statusLabel(r),
    notes.value[r.studentId] || ''
  ])

  autoTable(doc, {
    startY: 52,
    head: [['No', 'Nama Siswa', 'PG (B/S)', 'Essay', 'Nilai', 'Status', 'Catatan']],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      valign: 'middle',
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 48 },
      2: { halign: 'center', cellWidth: 20 },
      3: { halign: 'center', cellWidth: 18 },
      4: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 26 },
      6: { cellWidth: 44 }
    },
    margin: { top: 14, left: margin, right: margin, bottom: 18 }
  })

  // General Note
  const trimmedGeneralNote = generalNote.value.trim()
  if (trimmedGeneralNote) {
    let noteY = doc.lastAutoTable.finalY + 8
    const noteLines = doc.splitTextToSize(trimmedGeneralNote, contentWidth - 8)
    const boxHeight = noteLines.length * 4.5 + 10

    if (noteY + boxHeight > pageHeight - 18) {
      doc.addPage()
      noteY = 18
    }

    doc.setFillColor(248, 250, 252)
    doc.setDrawColor(203, 213, 225)
    doc.setLineWidth(0.3)
    doc.roundedRect(margin, noteY, contentWidth, boxHeight, 2, 2, 'FD')

    doc.setFontSize(9.5)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text('Catatan Umum:', margin + 4, noteY + 6)

    doc.setFontSize(9)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(51, 65, 85)
    doc.text(noteLines, margin + 4, noteY + 11.5)
  }

  // Page Footer
  const totalPages = doc.internal.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(`Dicetak pada ${printDate}`, margin, pageHeight - 8)
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' })
  }

  const safeName = `Hasil_Ujian_${subjectName}_${className}`.replace(/[^a-zA-Z0-9_-]/g, '_')
  doc.save(`${safeName}.pdf`)
  showPrintModal.value = false
}

onMounted(async () => {
  try {
    assignment.value = await assignmentStore.fetchTeacherAssignmentById(assignmentId.value)
    await resultStore.fetchResultsByAssignment(assignmentId.value)
  } catch (e) {
    console.error(e)
  }
})
</script>

<template>
  <div class="h-full flex flex-col max-w-7xl mx-auto">
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <nav class="flex items-center text-sm font-medium text-slate-500 mb-2">
          <button @click="router.push('/teacher/results')" class="hover:text-slate-800 flex items-center transition-colors">
            <ArrowLeft class="w-4 h-4 mr-1" />
            Daftar Hasil Ujian
          </button>
        </nav>
        <h1 class="text-2xl font-bold text-slate-900 leading-tight">Hasil Ujian: {{ assignment?.subject?.name }}</h1>
        <p class="text-slate-600 mt-1">{{ assignment?.class?.name }} &mdash; {{ assignment?.exam?.title }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <BaseButton
          variant="outline"
          :disabled="loading || filteredResults.length === 0"
          @click="openPrintModal"
        >
          <Printer class="w-4 h-4 mr-1.5" />
          Cetak PDF
        </BaseButton>
        <BaseButton
          v-if="expiredCount > 0"
          variant="outline"
          :disabled="regenerating"
          @click="regenerateExpired"
        >
          {{ regenerating ? 'Memproses...' : `Generate Ulang Nilai (${expiredCount} Waktu Habis)` }}
        </BaseButton>
        <BaseButton 
          v-if="summary.essayPending > 0"
          @click="router.push(`/teacher/assignments/${assignmentId}/grade-essays`)"
          variant="primary"
          class="shadow-sm border-blue-600 bg-blue-600 hover:bg-blue-700"
        >
          Nilai Essay ({{ summary.essayPending }})
        </BaseButton>
      </div>
    </div>

    <!-- Summary Stats -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex items-center space-x-4">
        <div class="bg-slate-100 text-slate-600 p-3 rounded-lg flex-shrink-0">
          <Users class="w-6 h-6" />
        </div>
        <div>
          <p class="text-sm font-medium text-slate-500">Peserta</p>
          <p class="text-2xl font-bold text-slate-800 mt-0.5">{{ summary.participants }}</p>
        </div>
      </div>
      <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex items-center space-x-4">
        <div class="bg-green-100 text-green-600 p-3 rounded-lg flex-shrink-0">
          <CheckCircle2 class="w-6 h-6" />
        </div>
        <div>
          <p class="text-sm font-medium text-slate-500">Sudah Selesai</p>
          <p class="text-2xl font-bold text-slate-800 mt-0.5">{{ summary.completed }}</p>
        </div>
      </div>
      <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex items-center space-x-4">
        <div class="bg-amber-100 text-amber-600 p-3 rounded-lg flex-shrink-0">
          <Clock class="w-6 h-6" />
        </div>
        <div>
          <p class="text-sm font-medium text-slate-500">Belum Selesai</p>
          <p class="text-2xl font-bold text-slate-800 mt-0.5">{{ summary.pending }}</p>
        </div>
      </div>
      <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex items-center space-x-4">
        <div class="bg-blue-100 text-blue-600 p-3 rounded-lg flex-shrink-0">
          <Activity class="w-6 h-6" />
        </div>
        <div>
          <p class="text-sm font-medium text-slate-500">Rata-rata</p>
          <p class="text-2xl font-bold text-slate-800 mt-0.5">{{ summary.average }}</p>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col sm:flex-row gap-4">
      <div class="flex-1">
        <BaseInput 
          name="search" 
          v-model="searchQuery" 
          placeholder="Cari nama siswa..." 
          :icon="Search"
          class="!mb-0"
        />
      </div>
      <div class="w-full sm:w-48 shrink-0">
        <BaseSelect 
          name="status" 
          v-model="statusFilter" 
          :options="statusOptions"
        />
      </div>
    </div>

    <!-- Results Area -->
    <div v-if="loading" class="bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-4">
      <Skeleton type="text" :lines="5" />
    </div>

    <div v-else-if="filteredResults.length === 0" class="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-sm">
      <div class="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
        <AlertCircle class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-bold text-slate-800">Tidak ada hasil</h3>
      <p class="text-slate-500 mt-1 max-w-md mx-auto">
        Tidak ada data siswa yang cocok dengan pencarian atau filter Anda.
      </p>
    </div>

    <div v-else>
      <!-- Desktop Table -->
      <div class="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table class="w-full text-sm text-left text-slate-600">
          <thead class="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
            <tr>
              <th scope="col" class="px-6 py-3 font-semibold">No</th>
              <th scope="col" class="px-6 py-3 font-semibold">Nama Siswa</th>
              <th scope="col" class="px-6 py-3 font-semibold text-center">PG (B/S)</th>
              <th scope="col" class="px-6 py-3 font-semibold text-center">Essay (Nilai/Total)</th>
              <th scope="col" class="px-6 py-3 font-semibold text-center">Nilai</th>
              <th scope="col" class="px-6 py-3 font-semibold text-center">Status</th>
              <th scope="col" class="px-6 py-3 font-semibold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr 
              v-for="(result, index) in filteredResults" 
              :key="result.studentId"
              class="hover:bg-slate-50/50 transition-colors"
            >
              <td class="px-6 py-4">{{ index + 1 }}</td>
              <td class="px-6 py-4 font-semibold text-slate-900">{{ result.studentName }}</td>
              <td class="px-6 py-4 text-center">{{ result.objective?.correct || 0 }} / {{ result.objective?.wrong || 0 }}</td>
              <td class="px-6 py-4 text-center">
                <span v-if="result.essay?.total > 0" :class="result.essay?.pending > 0 ? 'text-amber-600 font-bold' : 'text-green-600'">
                  {{ result.essay?.graded }} / {{ result.essay?.total }}
                </span>
                <span v-else class="text-slate-400">-</span>
              </td>
              <td class="px-6 py-4 text-center font-bold text-slate-900 text-base">
                <span v-if="result.gradingStatus === 'WAITING_ESSAY_GRADING'" class="text-amber-500 text-sm">Menunggu</span>
                <span v-else>{{ result.score }}</span>
              </td>
              <td class="px-6 py-4 text-center">
                <span 
                  class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                  :class="statusClass(result)"
                >
                  {{ statusLabel(result) }}
                </span>
              </td>
              <td class="px-6 py-4 text-center">
                <button 
                  v-if="result.status === 'completed'"
                  @click="router.push(`/teacher/assignments/${assignmentId}/results/${result.studentId}`)"
                  class="text-primary-blue hover:text-blue-700 font-medium hover:underline inline-flex items-center"
                >
                  <Eye class="w-4 h-4 mr-1" /> Lihat
                </button>
                <span v-else class="text-slate-400">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Cards -->
      <div class="md:hidden space-y-4">
        <div 
          v-for="result in filteredResults" 
          :key="result.studentId"
          class="bg-white rounded-xl border border-slate-200 shadow-sm p-4"
        >
          <div class="flex justify-between items-start mb-3">
            <h3 class="font-bold text-slate-900 text-lg">{{ result.studentName }}</h3>
            <span 
              class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
              :class="statusClass(result)"
            >
              {{ statusLabel(result) }}
            </span>
          </div>
          
          <div class="flex items-center justify-between mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">
            <div>
              <p class="text-xs text-slate-500 mb-0.5">Nilai</p>
              <p class="text-2xl font-bold text-slate-900">{{ result.score }}</p>
            </div>
            <div class="text-right text-xs text-slate-500 space-y-1">
              <p>PG B/S: <span class="font-bold text-slate-700">{{ result.objective?.correct || 0 }}/{{ result.objective?.wrong || 0 }}</span></p>
              <p>Essay: <span class="font-bold text-slate-700">{{ result.essay?.graded || 0 }}/{{ result.essay?.total || 0 }}</span></p>
            </div>
          </div>
          
          <BaseButton 
            v-if="result.status === 'completed'"
            block 
            variant="outline"
            @click="router.push(`/teacher/assignments/${assignmentId}/results/${result.studentId}`)"
            class="text-primary-blue border-primary-blue hover:bg-blue-50 justify-center"
          >
            Lihat Detail
          </BaseButton>
        </div>
      </div>
    </div>

    <!-- Modal Cetak PDF -->
    <BaseModal
      :is-open="showPrintModal"
      title="Cetak Laporan Hasil Ujian (PDF)"
      max-width="max-w-2xl"
      @close="showPrintModal = false"
    >
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">
            Catatan Umum (Opsional)
          </label>
          <textarea
            v-model="generalNote"
            rows="3"
            placeholder="Tambahkan catatan umum untuk laporan PDF ini (tidak disimpan ke database)..."
            class="w-full px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          ></textarea>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="block text-sm font-medium text-slate-700">
              Catatan Per Siswa (Opsional)
            </label>
            <span class="text-xs text-slate-400">Hanya untuk cetak, tidak disimpan</span>
          </div>
          <div class="border border-slate-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            <table class="w-full text-xs text-left text-slate-600">
              <thead class="bg-slate-50 text-slate-500 uppercase border-b border-slate-200 sticky top-0">
                <tr>
                  <th class="px-3 py-2 font-semibold w-10 text-center">No</th>
                  <th class="px-3 py-2 font-semibold">Nama Siswa</th>
                  <th class="px-3 py-2 font-semibold w-16 text-center">Nilai</th>
                  <th class="px-3 py-2 font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="(r, idx) in filteredResults" :key="r.studentId" class="hover:bg-slate-50">
                  <td class="px-3 py-2 text-center text-slate-400">{{ idx + 1 }}</td>
                  <td class="px-3 py-2 font-medium text-slate-800">{{ r.studentName }}</td>
                  <td class="px-3 py-2 text-center font-semibold text-slate-800">
                    {{ r.gradingStatus === 'WAITING_ESSAY_GRADING' ? 'Menunggu' : (r.score ?? 0) }}
                  </td>
                  <td class="px-3 py-1.5">
                    <input
                      v-model="notes[r.studentId]"
                      type="text"
                      placeholder="Catatan..."
                      class="w-full px-2 py-1 text-xs text-slate-700 bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-500"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <template #footer>
        <BaseButton variant="outline" @click="showPrintModal = false">
          Batal
        </BaseButton>
        <BaseButton variant="primary" @click="exportPDF">
          <Printer class="w-4 h-4 mr-1.5" />
          Download PDF
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
