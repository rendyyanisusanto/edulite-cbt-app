<script setup>
import { ref } from 'vue'
import { ClipboardList, Users } from 'lucide-vue-next'
import ApprovalByExamTab from '@/components/admin/ApprovalByExamTab.vue'
import ApprovalByStudentTab from '@/components/admin/ApprovalByStudentTab.vue'

const activeTab = ref('exam') // 'exam' | 'student'
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Approval Ujian</h1>
        <p class="text-sm text-slate-500 mt-1">
          Kelola persetujuan peserta ujian CBT berdasarkan jadwal ujian atau per siswa.
        </p>
      </div>
    </div>

    <!-- Tabs -->
    <div class="border-b border-slate-200">
      <nav class="-mb-px flex space-x-6" aria-label="Tabs">
        <button
          @click="activeTab = 'exam'"
          class="py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors"
          :class="
            activeTab === 'exam'
              ? 'border-primary-blue text-primary-blue'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          "
        >
          <ClipboardList class="w-4 h-4" />
          Berdasarkan Ujian
        </button>
        <button
          @click="activeTab = 'student'"
          class="py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors"
          :class="
            activeTab === 'student'
              ? 'border-primary-blue text-primary-blue'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          "
        >
          <Users class="w-4 h-4" />
          Berdasarkan Siswa
        </button>
      </nav>
    </div>

    <!-- Tab Content (re-mounts on tab switch so data is always fresh from shared source) -->
    <ApprovalByExamTab v-if="activeTab === 'exam'" />
    <ApprovalByStudentTab v-else />
  </div>
</template>
