import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from '../apiApp.ts';

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-auth-test-'));
  process.env.PORTAL_DATA_DIR = tmpDir;
  process.env.ADMIN_API_KEY = 'admin-secret-key-9999';

  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    cleanup: () => {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
      delete process.env.PORTAL_DATA_DIR;
      delete process.env.ADMIN_API_KEY;
    },
  };
}

test('User signup, login, profile persistence, and Admin user inspection', async () => {
  const srv = await startTestServer();
  try {
    // 1. Sign up user with name, email, password
    const signupRes = await fetch(`${srv.baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        password: 'password123',
        opportunityType: 'internships',
        profileData: {
          age: '21',
          state: 'Maharashtra',
          highestQualification: 'Undergraduate (Pursuing)',
          socialCategory: 'General',
        },
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupData = (await signupRes.json()) as {
      token: string;
      user: Record<string, unknown>;
    };
    assert.ok(signupData.token);
    assert.equal(signupData.user.name, 'Aarav Sharma');
    assert.equal(signupData.user.email, 'aarav@example.com');
    assert.equal('passwordHashHex' in signupData.user, false);
    assert.equal('saltHex' in signupData.user, false);

    // 2. Duplicate signup rejected
    const dupRes = await fetch(`${srv.baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Duplicate',
        email: 'AARAV@example.com',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Invalid password rejected
    const badLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'wrong-password',
      }),
    });
    assert.equal(badLogin.status, 401);

    // 4. Valid login returns token and updates loginCount
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = (await loginRes.json()) as {
      token: string;
      user: { loginCount: number };
    };
    assert.equal(loginData.user.loginCount, 2);

    // 5. Update user profile details
    const updateRes = await fetch(`${srv.baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        opportunityType: 'scholarships',
        profileData: {
          age: '21',
          state: 'Maharashtra',
          gender: 'Male',
          highestQualification: 'Undergraduate (Pursuing)',
          academicYear: '3rd Year',
          branchOrStream: 'Computer Science',
          cgpaOrPercentage: '8.7',
          skills: ['Python', 'SQL'],
          experience: 'Fresher / No prior experience',
          socialCategory: 'OBC',
          annualFamilyIncome: '₹1 Lakh – ₹2.5 Lakh',
          disabilityStatus: 'None',
          interests: ['AI/ML'],
          preferredLocation: 'Pune',
          preferredMode: 'Remote',
        },
        savedOpportunities: [
          {
            id: 'pm-vidyalaxmi-1',
            title: 'PM Vidyalaxmi Education Loan',
            category: 'Scholarships',
            organization: 'Ministry of Education',
            state: 'All India',
            officialApplicationUrl: 'https://pmvidyalaxmi.co.in/',
            applicationDeadline: '2026-12-31',
          },
        ],
      }),
    });
    assert.equal(updateRes.status, 200);

    // 6. Admin endpoint requires auth
    const unauthAdminRes = await fetch(`${srv.baseUrl}/api/admin/users`);
    assert.equal(unauthAdminRes.status, 401);

    // 7. Admin gets full details for registered user without hash/salt
    const adminUsersRes = await fetch(`${srv.baseUrl}/api/admin/users`, {
      headers: { 'X-Admin-Key': 'admin-secret-key-9999' },
    });
    assert.equal(adminUsersRes.status, 200);
    const adminData = (await adminUsersRes.json()) as {
      users: Array<{
        name: string;
        email: string;
        opportunityType: string;
        profileData: { branchOrStream: string; socialCategory: string };
        savedOpportunities: Array<{ title: string }>;
        passwordHashHex?: string;
        saltHex?: string;
      }>;
      total: number;
    };
    assert.equal(adminData.total, 1);
    assert.equal(adminData.users[0].name, 'Aarav Sharma');
    assert.equal(adminData.users[0].opportunityType, 'scholarships');
    assert.equal(adminData.users[0].profileData.branchOrStream, 'Computer Science');
    assert.equal(adminData.users[0].profileData.socialCategory, 'OBC');
    assert.equal(adminData.users[0].savedOpportunities.length, 1);
    assert.equal(adminData.users[0].passwordHashHex, undefined);
    assert.equal(adminData.users[0].saltHex, undefined);
  } finally {
    srv.cleanup();
  }
});
