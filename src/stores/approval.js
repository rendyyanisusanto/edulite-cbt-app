import { defineStore } from 'pinia'
import api from '@/services/api'

export const useApprovalStore = defineStore('approval', {
  state: () => ({
    schedules: [],
    currentSchedule: null,
    scheduleParticipants: [],
    students: [],
    currentStudent: null,
    studentParticipations: [],
    loadingSchedules: false,
    loadingScheduleDetail: false,
    loadingStudents: false,
    loadingStudentDetail: false,
    updating: false,
    error: null,
  }),

  actions: {
    async fetchSchedules(params = {}, { silent = false } = {}) {
      if (!silent) this.loadingSchedules = true
      this.error = null
      try {
        const response = await api.get('/admin/approvals/schedules', { params })
        this.schedules = response.data.data.schedules || []
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memuat daftar jadwal approval'
        throw error
      } finally {
        if (!silent) this.loadingSchedules = false
      }
    },

    async fetchScheduleDetail(scheduleId, params = {}, { silent = false } = {}) {
      if (!silent) this.loadingScheduleDetail = true
      this.error = null
      try {
        const response = await api.get(`/admin/approvals/schedules/${scheduleId}`, { params })
        this.currentSchedule = response.data.data.schedule
        this.scheduleParticipants = response.data.data.participants || []
        return response.data.data
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memuat detail peserta approval'
        throw error
      } finally {
        if (!silent) this.loadingScheduleDetail = false
      }
    },

    async fetchStudents(params = {}, { silent = false } = {}) {
      if (!silent) this.loadingStudents = true
      this.error = null
      try {
        const response = await api.get('/admin/approvals/students', { params })
        this.students = response.data.data.students || []
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memuat daftar siswa'
        throw error
      } finally {
        if (!silent) this.loadingStudents = false
      }
    },

    async fetchStudentDetail(studentId, params = {}, { silent = false } = {}) {
      if (!silent) this.loadingStudentDetail = true
      this.error = null
      try {
        const response = await api.get(`/admin/approvals/students/${studentId}`, { params })
        this.currentStudent = response.data.data.student
        this.studentParticipations = response.data.data.participations || []
        return response.data.data
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memuat detail ujian siswa'
        throw error
      } finally {
        if (!silent) this.loadingStudentDetail = false
      }
    },

    async updateParticipantApproval(participantId, isApproved) {
      this.updating = true
      this.error = null
      try {
        const response = await api.put(`/admin/approvals/participants/${participantId}`, {
          isApproved: Boolean(isApproved),
        })
        return response.data.data.participant
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memperbarui status approval'
        throw error
      } finally {
        this.updating = false
      }
    },

    async bulkUpdateScheduleApproval(scheduleId, participantIds, isApproved) {
      this.updating = true
      this.error = null
      try {
        const response = await api.put(`/admin/approvals/schedules/${scheduleId}/bulk`, {
          participantIds,
          isApproved: Boolean(isApproved),
        })
        return response.data.data
      } catch (error) {
        this.error = error.response?.data?.message || 'Gagal memperbarui approval massal'
        throw error
      } finally {
        this.updating = false
      }
    },
  },
})
