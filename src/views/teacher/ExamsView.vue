<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useAssignmentStore } from '@/stores/assignment'
import { useExamStore } from '@/stores/exam'
import { storeToRefs } from 'pinia'
import { Search, Calendar, BookOpen, Users } from 'lucide-vue-next'
import BaseButton from '@/components/common/BaseButton.vue'
import Skeleton from '@/components/common/Skeleton.vue'

const router = useRouter()
const authStore = useAuthStore()
const assignmentStore = useAssignmentStore()
const examStore = useExamStore()

const { user } = storeToRefs(authStore)
const { allEnrichedAssignments: assignments, loading: assignmentsLoading } = storeToRefs(assignmentStore)
const loading = computed(() => assignmentsLoading.value)

// Local state for filters
const searchQuery = ref('')
const examStateFilter = ref('semua') // 'semua' | 'aktif'
const examFilter = ref('') // specific exam id
const statusFilter = ref('semua')

const statusOptions = [
  { label: 'Semua Status', value: 'semua' },
  { label: 'Belum Mulai', value: 'Belum Mulai' },
  { label: 'Proses', value: 'Proses' },
  { label: 'Siap', value: 'Siap' },
  { label: 'Selesai', value: 'Selesai' }
]

const teacherAssignments = computed(() => {
  return assignments.value.map(a => {
    const examStatus = (a.exam?.status || '').toUpperCase()
    const isFinished = examStatus === 'FINISHED'
    const displayStatus = isFinished ? 'Selesai' :
                          a.status === 'READY' ? 'Siap' : 
                          a.status === 'IN_PROGRESS' ? 'Proses' : 'Belum Mulai'
                          
    return {
      ...a,
      isFinished,
      displayStatus
    }
  })
})

const examOptions = computed(() => {
  const map = new Map()
  for (const a of teacherAssignments.value) {
    if (examStateFilter.value === 'aktif' && a.isFinished) continue
    if (a.exam?.id && !map.has(a.exam.id)) {
      map.set(a.exam.id, {
        value: String(a.exam.id),
        label: a.isFinished ? `${a.exam.title} (Selesai)` : a.exam.title
      })
    }
  }
  return Array.from(map.values())
})

watch(examStateFilter, () => {
  if (examFilter.value && !examOptions.value.some(opt => opt.value === examFilter.value)) {
    examFilter.value = ''
  }
})

const filteredAssignments = computed(() => {
  let result = teacherAssignments.value

  // Exam active/all filter
  if (examStateFilter.value === 'aktif') {
    result = result.filter(a => !a.isFinished)
  }

  // Specific exam filter
  if (examFilter.value) {
    result = result.filter(a => String(a.exam?.id) === examFilter.value)
  }

  // Search filter
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(a => 
      a.exam.title.toLowerCase().includes(q) ||
      a.subject.name.toLowerCase().includes(q) ||
      a.class.name.toLowerCase().includes(q)
    )
  }

  // Status filter
  if (statusFilter.value !== 'semua') {
    result = result.filter(a => a.displayStatus === statusFilter.value)
  }

  return result
})

const getProgressPercentage = (progress, target) => {
  if (!target) return 0
  return Math.round((progress / target) * 100)
}

const getStatusColor = (status) => {
  switch(status) {
    case 'Belum Mulai': return 'bg-slate-100 text-slate-700 border-slate-200'
    case 'Proses': return 'bg-amber-100 text-amber-700 border-amber-200'
    case 'Siap': return 'bg-green-100 text-green-700 border-green-200'
    case 'Selesai': return 'bg-slate-200 text-slate-600 border-slate-300'
    default: return 'bg-slate-100 text-slate-700 border-slate-200'
  }
}

const handleAction = (assignment) => {
  if (assignment.displayStatus === 'Selesai') {
    router.push(`/teacher/assignments/${assignment.id}/results`)
  } else if (assignment.displayStatus === 'Siap') {
    router.push(`/teacher/assignments/${assignment.id}`)
  } else {
    router.push(`/teacher/assignments/${assignment.id}/questions`)
  }
}

const getActionLabel = (status) => {
  switch(status) {
    case 'Belum Mulai': return 'Mulai Buat Soal'
    case 'Proses': return 'Lanjutkan Soal'
    case 'Siap': return 'Lihat Soal'
    case 'Selesai': return 'Lihat Hasil'
    default: return 'Detail'
  }
}

onMounted(async () => {
  await assignmentStore.fetchTeacherAssignments()
})
</script>

<template>
  <div class="space-y-6 max-w-7xl mx-auto">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold text-slate-800">Ujian Saya</h1>
      <p class="text-slate-500 mt-1">Kelola penugasan ujian dan soal yang menjadi tanggung jawab Anda.</p>
    </div>

    <!-- Filters -->
    <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row gap-3">
      <div class="relative flex-1">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input 
          v-model="searchQuery"
          type="text" 
          placeholder="Cari ujian / mapel / kelas..." 
          class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-primary-blue outline-none transition-all bg-white"
        >
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:w-[55%] shrink-0">
        <select 
          v-model="examStateFilter" 
          class="border border-slate-300 text-sm rounded-lg py-2 px-3 focus:ring-2 focus:ring-primary-blue focus:border-primary-blue bg-white w-full outline-none"
        >
          <option value="semua">Semua Ujian</option>
          <option value="aktif">Ujian Sedang Aktif</option>
        </select>

        <select 
          v-model="examFilter" 
          class="border border-slate-300 text-sm rounded-lg py-2 px-3 focus:ring-2 focus:ring-primary-blue focus:border-primary-blue bg-white w-full outline-none"
        >
          <option value="">Pilih Ujian (Semua)</option>
          <option v-for="opt in examOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>

        <select 
          v-model="statusFilter" 
          class="border border-slate-300 text-sm rounded-lg py-2 px-3 focus:ring-2 focus:ring-primary-blue focus:border-primary-blue bg-white w-full outline-none"
        >
          <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>
    </div>

    <!-- Content -->
    <div v-if="loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div v-for="i in 6" :key="i" class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
        <Skeleton type="card" />
      </div>
    </div>

    <div v-else-if="filteredAssignments.length === 0" class="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-sm">
      <div class="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
        <BookOpen class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-bold text-slate-800">Tidak ada penugasan</h3>
      <p class="text-slate-500 mt-1 max-w-md mx-auto">
        Anda belum memiliki penugasan ujian yang sesuai dengan filter pencarian saat ini.
      </p>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div 
        v-for="assignment in filteredAssignments" 
        :key="assignment.id"
        class="rounded-xl border shadow-sm transition-all flex flex-col overflow-hidden"
        :class="assignment.isFinished 
          ? 'bg-slate-50/90 border-slate-200 opacity-65 grayscale-[30%]' 
          : 'bg-white border-slate-200 hover:shadow-md'"
      >
        <div class="p-5 border-b" :class="assignment.isFinished ? 'border-slate-200/80' : 'border-slate-100'">
          <div class="flex justify-between items-start gap-2 mb-3">
            <span 
              class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0"
              :class="getStatusColor(assignment.displayStatus)"
            >
              {{ assignment.isFinished ? 'Selesai (Nonaktif)' : assignment.displayStatus }}
            </span>
            <span 
              class="text-xs font-medium px-2 py-1 rounded truncate max-w-[60%]"
              :class="assignment.isFinished ? 'bg-slate-200/70 text-slate-500' : 'bg-slate-50 text-slate-400'"
              :title="assignment.exam.title"
            >
              {{ assignment.exam.title }}
            </span>
          </div>
          
          <h3 
            class="font-bold text-lg leading-tight mb-1"
            :class="assignment.isFinished ? 'text-slate-600' : 'text-slate-900'"
          >
            {{ assignment.subject.name }}
          </h3>
          
          <div class="flex items-center text-sm space-x-4 mt-3" :class="assignment.isFinished ? 'text-slate-400' : 'text-slate-500'">
            <div class="flex items-center">
              <Users class="w-4 h-4 mr-1.5" />
              <span>{{ assignment.class.name }}</span>
            </div>
            <div class="flex items-center">
              <Calendar class="w-4 h-4 mr-1.5" />
              <span>{{ assignment.exam.academicYear }} (Smt {{ assignment.exam.semester }})</span>
            </div>
          </div>
        </div>

        <div class="p-5 flex-1 flex flex-col" :class="assignment.isFinished ? 'bg-slate-100/60' : 'bg-slate-50/50'">
          <div class="mb-5">
            <div class="flex justify-between text-sm mb-1.5">
              <span :class="assignment.isFinished ? 'text-slate-500' : 'text-slate-600 font-medium'">Progress Soal</span>
              <span class="font-bold" :class="assignment.isFinished ? 'text-slate-600' : 'text-slate-900'">
                {{ assignment.totalQuestionCount }} / {{ assignment.targetChoiceQuestions + assignment.targetEssayQuestions }}
              </span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div 
                class="h-2 rounded-full transition-all duration-500" 
                :class="assignment.isFinished 
                  ? 'bg-slate-400' 
                  : (assignment.totalProgress >= 100 && (assignment.targetChoiceQuestions + assignment.targetEssayQuestions) > 0 ? 'bg-green-500' : 'bg-primary-blue')"
                :style="{ width: assignment.totalProgress + '%' }"
              ></div>
            </div>
          </div>
          
          <div class="mt-auto">
            <BaseButton 
              :variant="assignment.isFinished ? 'secondary' : 'primary'" 
              block 
              @click="handleAction(assignment)"
              :class="assignment.isFinished ? '!bg-slate-200/80 !text-slate-600 !border-slate-300 hover:!bg-slate-200' : ''"
            >
              {{ getActionLabel(assignment.displayStatus) }}
            </BaseButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
