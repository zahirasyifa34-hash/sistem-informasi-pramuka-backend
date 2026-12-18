import {
  getAdminAggregateStats,
  getLatestPublishedAnnouncements,
  getMemberPersonalSummaryData,
  getUpcomingSchedules,
} from '../repositories/dashboardRepository.js';
import { AppError } from '../utils/appError.js';

function mapSchedule(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.schedule_date,
    time: row.time_range,
    location: row.location_name,
    material: row.material_topic,
  };
}

function mapAnnouncement(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.announcement_category,
    dateLabel: row.display_date_label,
    text: row.body_text,
    publishStatus: row.publish_status,
  };
}

function calcRate(hadir, total) {
  if (!total) return 0;
  return Math.round((Number(hadir) / Number(total)) * 100);
}

export async function getDashboardSummary(user, requestedMemberId) {
  const [schedules, announcements] = await Promise.all([
    getUpcomingSchedules(3),
    getLatestPublishedAnnouncements(3),
  ]);

  const upcomingSchedules = schedules.map(mapSchedule);
  const latestAnnouncements = announcements.map(mapAnnouncement);

  if (user.role === 'Admin') {
    const stats = await getAdminAggregateStats();
    const totalAtt = Number(stats.attendanceAggRow.total_records || 0);
    const hadirAtt = Number(stats.attendanceAggRow.hadir_count || 0);

    return {
      role: 'Admin',
      stats: {
        totalActiveMembers: Number(stats.memberCountRow.total_active_members || 0),
        attendanceRate: calcRate(hadirAtt, totalAtt),
        attendanceCounts: {
          hadir: hadirAtt,
          izin: Number(stats.attendanceAggRow.izin_count || 0),
          sakit: Number(stats.attendanceAggRow.sakit_count || 0),
          alpa: Number(stats.attendanceAggRow.alpa_count || 0),
          total: totalAtt,
        },
        totalActivities: Number(stats.activityAggRow.total_activities || 0),
        upcomingActivities: Number(stats.activityAggRow.upcoming_count || 0),
        completedActivities: Number(stats.activityAggRow.completed_count || 0),
        averageAssessment: {
          skill: Number(stats.assessmentAvgRow.avg_skill || 0),
          material: Number(stats.assessmentAvgRow.avg_material || 0),
          sku: Number(stats.assessmentAvgRow.avg_sku || 0),
          skk: Number(stats.assessmentAvgRow.avg_skk || 0),
          garuda: Number(stats.assessmentAvgRow.avg_garuda || 0),
        },
      },
      weeklyAttendance: stats.weeklyAttendanceRows.map((row) => ({
        scheduleId: row.schedule_id,
        title: row.title,
        date: row.schedule_date,
        hadir: Number(row.hadir_count || 0),
        izin: Number(row.izin_count || 0),
        sakit: Number(row.sakit_count || 0),
        alpa: Number(row.alpa_count || 0),
        total: Number(row.total_records || 0),
        rate: calcRate(row.hadir_count, row.total_records),
      })),
      upcomingSchedules,
      latestAnnouncements,
    };
  }

  if (requestedMemberId !== undefined && requestedMemberId !== '') {
    const parsedId = Number(requestedMemberId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      throw new AppError('Parameter memberId tidak valid.', 400, 'BAD_REQUEST');
    }
    if (parsedId !== Number(user.memberId)) {
      throw new AppError(
        'Akses ditolak. Anggota hanya dapat melihat data miliknya sendiri.',
        403,
        'FORBIDDEN'
      );
    }
  }

  if (!user.memberId) {
    throw new AppError('Profil anggota tidak tertaut dengan akun.', 403, 'FORBIDDEN');
  }

  const personal = await getMemberPersonalSummaryData(user.memberId);
  if (!personal.memberRow) {
    throw new AppError('Profil anggota tidak ditemukan.', 404, 'NOT_FOUND');
  }

  const totalAtt = Number(personal.attendanceSummaryRow.total_records || 0);
  const hadirAtt = Number(personal.attendanceSummaryRow.hadir_count || 0);

  return {
    role: 'Anggota',
    status: personal.memberRow.member_status,
    member: {
      id: personal.memberRow.id,
      name: personal.memberRow.full_name,
      nta: personal.memberRow.nta,
      className: personal.memberRow.class_name,
      team: personal.memberRow.sangga_name,
      status: personal.memberRow.member_status,
    },
    attendanceLast: personal.lastAttendanceRow
      ? {
          scheduleId: personal.lastAttendanceRow.schedule_id,
          scheduleTitle: personal.lastAttendanceRow.schedule_title,
          date: personal.lastAttendanceRow.schedule_date,
          status: personal.lastAttendanceRow.attendance_status,
          note: personal.lastAttendanceRow.note_text || '',
        }
      : null,
    attendanceSummary: {
      hadir: hadirAtt,
      izin: Number(personal.attendanceSummaryRow.izin_count || 0),
      sakit: Number(personal.attendanceSummaryRow.sakit_count || 0),
      alpa: Number(personal.attendanceSummaryRow.alpa_count || 0),
      total: totalAtt,
      rate: calcRate(hadirAtt, totalAtt),
    },
    skillScore: personal.assessmentRow ? Number(personal.assessmentRow.score_skill) : 0,
    assessment: personal.assessmentRow
      ? {
          skill: Number(personal.assessmentRow.score_skill),
          material: Number(personal.assessmentRow.score_material),
          sku: Number(personal.assessmentRow.sku_percentage),
          skk: Number(personal.assessmentRow.skk_percentage),
          garuda: Number(personal.assessmentRow.garuda_percentage),
        }
      : { skill: 0, material: 0, sku: 0, skk: 0, garuda: 0 },
    upcomingSchedules,
    latestAnnouncements,
  };
}
