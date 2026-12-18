import {
  getActivityReportRows,
  getAssessmentReportRows,
  getAttendanceReportRows,
  getMemberReportRows,
} from '../repositories/reportRepository.js';

function calcRate(hadir, total) {
  if (!total) return 0;
  return Math.round((Number(hadir) / Number(total)) * 100);
}

function roundAvg(sum, count) {
  if (!count) return 0;
  return Math.round((sum / count) * 10) / 10;
}

export async function generateReport(type, { from = '', to = '', sangga = '' } = {}) {
  const filters = {
    from: from || null,
    to: to || null,
    sangga: sangga || null,
  };

  if (type === 'anggota') {
    const rawRows = await getMemberReportRows({ sangga });
    let aktif = 0;
    let arsip = 0;
    const bySangga = {};

    const rows = rawRows.map((r) => {
      if (r.member_status === 'Aktif') aktif += 1;
      else arsip += 1;
      bySangga[r.sangga_name] = (bySangga[r.sangga_name] || 0) + 1;
      return {
        id: r.id,
        name: r.full_name,
        nta: r.nta,
        className: r.class_name,
        gender: r.gender,
        phone: r.phone_number ?? '',
        team: r.sangga_name,
        status: r.member_status,
      };
    });

    return {
      type,
      filters,
      summary: { total: rows.length, aktif, arsip, bySangga },
      rows,
    };
  }

  if (type === 'absensi') {
    const rawRows = await getAttendanceReportRows({ from, to, sangga });
    let hadirTotal = 0;
    let izinTotal = 0;
    let sakitTotal = 0;
    let alpaTotal = 0;

    const rows = rawRows.map((r) => {
      const hadir = Number(r.hadir || 0);
      const izin = Number(r.izin || 0);
      const sakit = Number(r.sakit || 0);
      const alpa = Number(r.alpa || 0);
      const total = Number(r.total || 0);

      hadirTotal += hadir;
      izinTotal += izin;
      sakitTotal += sakit;
      alpaTotal += alpa;

      return {
        memberId: r.member_id,
        name: r.full_name,
        nta: r.nta,
        className: r.class_name,
        team: r.sangga_name,
        hadir,
        izin,
        sakit,
        alpa,
        total,
        attendanceRate: calcRate(hadir, total),
      };
    });

    const totalRecords = hadirTotal + izinTotal + sakitTotal + alpaTotal;
    return {
      type,
      filters,
      summary: {
        totalMembers: rows.length,
        totalRecords,
        hadir: hadirTotal,
        izin: izinTotal,
        sakit: sakitTotal,
        alpa: alpaTotal,
        attendanceRate: calcRate(hadirTotal, totalRecords),
      },
      rows,
    };
  }

  if (type === 'kegiatan') {
    const rawRows = await getActivityReportRows({ from, to });
    let upcoming = 0;
    let completed = 0;
    let totalParticipants = 0;

    const rows = rawRows.map((r) => {
      if (r.activity_status === 'Akan datang') upcoming += 1;
      else if (r.activity_status === 'Selesai') completed += 1;
      const participants = Number(r.participant_count || 0);
      totalParticipants += participants;
      return {
        id: r.id,
        title: r.title,
        activityDate: r.activity_date,
        place: r.place_name,
        status: r.activity_status,
        participants,
        photoCount: Number(r.photo_count || 0),
      };
    });

    return {
      type,
      filters,
      summary: {
        totalActivities: rows.length,
        upcoming,
        completed,
        totalParticipants,
      },
      rows,
    };
  }

  const rawRows = await getAssessmentReportRows({ sangga });
  let sumSkill = 0;
  let sumMaterial = 0;
  let sumSku = 0;
  let sumSkk = 0;
  let sumGaruda = 0;

  const rows = rawRows.map((r) => {
    const skill = Number(r.score_skill || 0);
    const material = Number(r.score_material || 0);
    const sku = Number(r.sku_percentage || 0);
    const skk = Number(r.skk_percentage || 0);
    const garuda = Number(r.garuda_percentage || 0);

    sumSkill += skill;
    sumMaterial += material;
    sumSku += sku;
    sumSkk += skk;
    sumGaruda += garuda;

    return {
      memberId: r.member_id,
      name: r.full_name,
      nta: r.nta,
      className: r.class_name,
      team: r.sangga_name,
      skill,
      material,
      sku,
      skk,
      garuda,
    };
  });

  const n = rows.length;
  return {
    type,
    filters,
    summary: {
      totalMembers: n,
      avgSkill: roundAvg(sumSkill, n),
      avgMaterial: roundAvg(sumMaterial, n),
      avgSku: roundAvg(sumSku, n),
      avgSkk: roundAvg(sumSkk, n),
      avgGaruda: roundAvg(sumGaruda, n),
    },
    rows,
  };
}
