import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import app from '../app.js';
import { closePool, pool } from '../config/database.js';
import { ACTIVITY_PHOTOS_DIR } from '../middleware/uploadPhoto.js';

const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const VALID_JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');

let server;
let baseOrigin;
let baseUrl;
let adminToken;
let adminCookie;
let alyaToken;
let alyaCookie;

const cleanupTracker = {
  memberIds: [],
  scheduleIds: [],
  activityIds: [],
  announcementIds: [],
  requirementIds: [],
  initialPhotoFiles: [],
};

function extractCookieValue(setCookieHeaders, name) {
  for (const header of setCookieHeaders) {
    if (header.startsWith(`${name}=`)) {
      return header.split(';')[0];
    }
  }
  return null;
}

async function apiFetch(routePath, options = {}) {
  const res = await fetch(`${baseUrl}${routePath}`, options);
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.arrayBuffer();
  return { res, body };
}

async function loginAs(identifier, password) {
  const { res, body } = await apiFetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  const cookie = extractCookieValue(res.headers.getSetCookie(), 'refreshToken');
  return { status: res.status, body, cookie };
}

before(async () => {
  cleanupTracker.initialPhotoFiles = (await fs.readdir(ACTIVITY_PHOTOS_DIR)).filter(
    (name) => name !== '.gitkeep'
  );

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  baseOrigin = `http://127.0.0.1:${addr.port}`;
  baseUrl = `${baseOrigin}/api/v1`;

  const adminLogin = await loginAs('admin@pramuka.local', 'AdminDemoPassword123!');
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.data.accessToken;
  adminCookie = adminLogin.cookie;

  const alyaLogin = await loginAs('240101', 'AnggotaDemoPassword123!');
  assert.equal(alyaLogin.status, 200);
  alyaToken = alyaLogin.body.data.accessToken;
  alyaCookie = alyaLogin.cookie;
});

after(async () => {
  await new Promise((resolve) => {
    if (server) server.close(() => resolve());
    else resolve();
  });

  try {
    for (const scheduleId of cleanupTracker.scheduleIds) {
      await pool.execute('DELETE FROM attendance_records WHERE schedule_id = ?', [scheduleId]);
      await pool.execute('DELETE FROM schedules WHERE id = ?', [scheduleId]);
    }
    for (const activityId of cleanupTracker.activityIds) {
      await pool.execute('DELETE FROM activity_participants WHERE activity_id = ?', [activityId]);
      await pool.execute('DELETE FROM activity_photos WHERE activity_id = ?', [activityId]);
      await pool.execute('DELETE FROM activities WHERE id = ?', [activityId]);
    }
    for (const annId of cleanupTracker.announcementIds) {
      await pool.execute('DELETE FROM announcements WHERE id = ?', [annId]);
    }
    for (const reqId of cleanupTracker.requirementIds) {
      await pool.execute('DELETE FROM member_competency_progress WHERE requirement_id = ?', [reqId]);
      await pool.execute('DELETE FROM competency_requirements WHERE id = ?', [reqId]);
    }
    for (const memberId of cleanupTracker.memberIds) {
      await pool.execute('DELETE FROM users WHERE member_id = ?', [memberId]);
      await pool.execute('DELETE FROM members WHERE id = ?', [memberId]);
    }
    await pool.execute(
      `UPDATE member_assessments
       SET score_skill = 92, score_material = 88, sku_percentage = 75
       WHERE member_id = 1`
    );

    const currentFiles = (await fs.readdir(ACTIVITY_PHOTOS_DIR)).filter(
      (name) => name !== '.gitkeep'
    );
    for (const fileName of currentFiles) {
      if (!cleanupTracker.initialPhotoFiles.includes(fileName)) {
        await fs.unlink(path.join(ACTIVITY_PHOTOS_DIR, fileName)).catch(() => {});
      }
    }
  } finally {
    await closePool();
  }
});

describe('Phase 6 End-to-End Backend Suite', () => {
  test('Health, CORS allowlist, 404, and malformed JSON envelope', async () => {
    const health = await apiFetch('/health', {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(health.res.status, 200);
    assert.equal(health.res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(health.res.headers.get('access-control-allow-credentials'), 'true');
    assert.equal(health.body.success, true);
    assert.equal(health.body.data.database, 'ok');

    const badOrigin = await apiFetch('/health', {
      headers: { Origin: 'http://untrusted.example.com' },
    });
    assert.equal(badOrigin.res.status, 403);
    assert.equal(badOrigin.res.headers.get('access-control-allow-origin'), null);
    assert.equal(badOrigin.body.error.code, 'CORS_NOT_ALLOWED');

    const notFound = await apiFetch('/non-existent-endpoint');
    assert.equal(notFound.res.status, 404);
    assert.equal(notFound.body.success, false);
    assert.equal(notFound.body.data, null);
    assert.equal(notFound.body.error.code, 'NOT_FOUND');

    const badJson = await apiFetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"identifier":',
    });
    assert.equal(badJson.res.status, 400);
    assert.equal(badJson.body.error.code, 'BAD_REQUEST');
    assert.equal(badJson.body.stack, undefined);
  });

  test('Auth, refresh rotation, logout revocation, settings, and role dashboard', async () => {
    const me = await apiFetch('/auth/me', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(me.res.status, 200);
    assert.equal(me.body.data.user.role, 'Anggota');
    assert.equal(me.body.data.user.password_hash, undefined);

    const identity = await apiFetch('/settings/identity', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(identity.res.status, 200);
    assert.equal(identity.body.data.ambalanName, 'WANA KENCANA');

    const adminDash = await apiFetch('/dashboard/summary', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDash.res.status, 200);
    assert.equal(adminDash.body.data.role, 'Admin');
    assert.ok(adminDash.body.data.stats.totalActiveMembers >= 6);

    const alyaDash = await apiFetch('/dashboard/summary', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(alyaDash.res.status, 200);
    assert.equal(alyaDash.body.data.role, 'Anggota');
    assert.equal(alyaDash.body.data.member.id, 1);

    // IDOR rejection on dashboard
    const idorDash = await apiFetch('/dashboard/summary?memberId=2', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(idorDash.res.status, 403);

    // Refresh rotation + replay prevention
    const rotated = await apiFetch('/auth/refresh', {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(rotated.res.status, 200);
    const nextAdminCookie = extractCookieValue(rotated.res.headers.getSetCookie(), 'refreshToken');
    assert.ok(nextAdminCookie && nextAdminCookie !== adminCookie);

    const replay = await apiFetch('/auth/refresh', {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(replay.res.status, 401);

    // Logout revokes active session
    const loggedOut = await apiFetch('/auth/logout', {
      method: 'POST',
      headers: { Cookie: nextAdminCookie },
    });
    assert.equal(loggedOut.res.status, 200);
    const refreshAfterLogout = await apiFetch('/auth/refresh', {
      method: 'POST',
      headers: { Cookie: nextAdminCookie },
    });
    assert.equal(refreshAfterLogout.res.status, 401);

    // Also test alyaCookie works on refresh
    const alyaRefresh = await apiFetch('/auth/refresh', {
      method: 'POST',
      headers: { Cookie: alyaCookie },
    });
    assert.equal(alyaRefresh.res.status, 200);
  });

  test('IDOR & RBAC enforcement across all modules for Anggota', async () => {
    const forbiddenChecks = [
      { method: 'GET', path: '/members' },
      { method: 'GET', path: '/members/2' },
      { method: 'POST', path: '/members', body: {} },
      { method: 'PUT', path: '/members/1', body: {} },
      { method: 'DELETE', path: '/members/1' },
      { method: 'POST', path: '/schedules', body: {} },
      { method: 'PUT', path: '/schedules/1', body: {} },
      { method: 'DELETE', path: '/schedules/1' },
      { method: 'GET', path: '/attendance' },
      { method: 'GET', path: '/attendance/me?memberId=2' },
      { method: 'PUT', path: '/attendance/schedules/1', body: {} },
      { method: 'POST', path: '/activities', body: {} },
      { method: 'PUT', path: '/activities/1', body: {} },
      { method: 'DELETE', path: '/activities/1' },
      { method: 'POST', path: '/announcements', body: {} },
      { method: 'PUT', path: '/announcements/1', body: {} },
      { method: 'DELETE', path: '/announcements/1' },
      { method: 'POST', path: '/competencies/master', body: {} },
      { method: 'PUT', path: '/competencies/master/demo-sku-bantara', body: {} },
      { method: 'DELETE', path: '/competencies/master/demo-sku-bantara' },
      { method: 'GET', path: '/competencies/progress?memberId=2' },
      { method: 'PUT', path: '/competencies/progress', body: {} },
      { method: 'GET', path: '/assessments?memberId=2' },
      { method: 'PUT', path: '/assessments/1', body: {} },
      { method: 'GET', path: '/reports/anggota' },
    ];

    for (const check of forbiddenChecks) {
      const { res } = await apiFetch(check.path, {
        method: check.method,
        headers: {
          Authorization: `Bearer ${alyaToken}`,
          ...(check.body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(check.body ? { body: JSON.stringify(check.body) } : {}),
      });
      assert.equal(res.status, 403, `Expected 403 for Anggota ${check.method} ${check.path}`);
    }

    // Own member detail allowed
    const selfMember = await apiFetch('/members/1', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(selfMember.res.status, 200);
    assert.equal(selfMember.body.data.member.id, 1);
  });

  test('Members atomic create/sync/archive, schedules, and attendance workflow', async () => {
    // Search with LIKE special chars safely escaped
    const wildcardSearch = await apiFetch('/members?search=%25', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(wildcardSearch.res.status, 200);
    assert.equal(wildcardSearch.body.meta.total, 0);

    // Create member + atomic login check
    const createdMember = await apiFetch('/members', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'E2E Test Member',
        nta: '249901',
        password: 'E2eMemberPass123',
        className: 'X TJKT 1',
        gender: 'Laki-laki',
        phone: '0812-9999-0001',
        team: 'Elang',
      }),
    });
    assert.equal(createdMember.res.status, 201);
    const memberId = createdMember.body.data.member.id;
    cleanupTracker.memberIds.push(memberId);

    const memberLogin = await loginAs('249901', 'E2eMemberPass123');
    assert.equal(memberLogin.status, 200);

    // Archive member -> blocks login & refresh
    const archived = await apiFetch(`/members/${memberId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(archived.res.status, 200);

    const postArchiveLogin = await loginAs('249901', 'E2eMemberPass123');
    assert.equal(postArchiveLogin.status, 401);

    // Schedule + batch attendance
    const sched = await apiFetch('/schedules', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'E2E Latihan Kompas',
        date: '2026-12-20',
        time: '15.30–17.00',
        location: 'Lapangan Utama',
        material: 'Navigasi darat',
      }),
    });
    assert.equal(sched.res.status, 201);
    const scheduleId = sched.body.data.schedule.id;
    cleanupTracker.scheduleIds.push(scheduleId);

    const attBatch = await apiFetch(`/attendance/schedules/${scheduleId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        records: [
          { memberId: 1, status: 'Hadir', note: '' },
          { memberId: 2, status: 'Sakit', note: 'Demam' },
        ],
      }),
    });
    assert.equal(attBatch.res.status, 200);
    assert.equal(attBatch.body.data.summary.hadir, 1);
    assert.equal(attBatch.body.data.summary.sakit, 1);
  });

  test('Activities, photo upload/stream/cleanup, and announcements workflow', async () => {
    const act = await apiFetch('/activities', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'E2E Bakti Sosial',
        activityDate: '2026-12-22',
        place: 'Bogor Barat',
        status: 'Akan datang',
        participantIds: [1, 2],
      }),
    });
    assert.equal(act.res.status, 201);
    const activityId = act.body.data.activity.id;
    cleanupTracker.activityIds.push(activityId);

    const uploadForm = new FormData();
    uploadForm.append('photos', new Blob([VALID_PNG], { type: 'image/png' }), 'e2e.png');
    uploadForm.append('photos', new Blob([VALID_JPEG], { type: 'image/jpeg' }), 'e2e.jpg');
    const uploaded = await apiFetch(`/activities/${activityId}/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: uploadForm,
    });
    assert.equal(uploaded.res.status, 201);
    assert.equal(uploaded.body.data.photos.length, 2);

    const photoUrl = uploaded.body.data.photos[0].url;
    const streamRes = await fetch(`${baseOrigin}${photoUrl}`, {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await streamRes.arrayBuffer()), VALID_PNG);

    // Delete photos
    for (const p of uploaded.body.data.photos) {
      const del = await apiFetch(`/activities/${activityId}/photos/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(del.res.status, 200);
    }

    // Announcements visibility
    const ann = await apiFetch('/announcements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'E2E Pengumuman Internal',
        category: 'Informasi',
        dateLabel: '11 Des 2026',
        text: 'Draft arsip',
        publishStatus: 'Arsip',
      }),
    });
    assert.equal(ann.res.status, 201);
    cleanupTracker.announcementIds.push(ann.body.data.announcement.id);

    const alyaAnns = await apiFetch('/announcements', {
      headers: { Authorization: `Bearer ${alyaToken}` },
    });
    assert.equal(alyaAnns.res.status, 200);
    assert.ok(alyaAnns.body.data.announcements.every((item) => item.publishStatus === 'Terbit'));
  });

  test('Competencies master/progress transaction, assessments, and reports', async () => {
    const master = await apiFetch('/competencies/master', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        type: 'sku',
        tier: 'Bantara',
        category: 'Keterampilan',
        number: '99',
        text: 'E2E master requirement',
      }),
    });
    assert.equal(master.res.status, 201);
    const reqId = master.body.data.item.id;
    cleanupTracker.requirementIds.push(reqId);

    // Reject tier update on non-sku
    const nonSkuTierUpdate = await apiFetch('/competencies/master/demo-skk-1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        tier: 'Bantara',
        category: 'Contoh Data',
        number: '1',
        text: 'Updated',
      }),
    });
    assert.equal(nonSkuTierUpdate.res.status, 422);

    const prog = await apiFetch('/competencies/progress', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        memberId: 1,
        requirementId: reqId,
        status: 'Tercapai',
        note: 'Lulus E2E',
      }),
    });
    assert.equal(prog.res.status, 200);
    assert.equal(prog.body.data.recalculated.percentage, 33);

    const assessUpdate = await apiFetch('/assessments/1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ skill: 94, material: 91 }),
    });
    assert.equal(assessUpdate.res.status, 200);
    assert.equal(assessUpdate.body.data.assessment.sku, 33);

    // Invalid date range on report -> 422
    const invalidDateReport = await apiFetch('/reports/absensi?from=2026-12-31&to=2026-01-01', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(invalidDateReport.res.status, 422);

    for (const type of ['anggota', 'absensi', 'kegiatan', 'penilaian']) {
      const rep = await apiFetch(`/reports/${type}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(rep.res.status, 200);
      assert.equal(rep.body.data.type, type);
      assert.ok(Array.isArray(rep.body.data.rows));
    }
  });
});
