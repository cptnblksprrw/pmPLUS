import { expect, test, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { digest, salesFixture, alternateFixture, syntheticDocument } from '../support/intake-fixtures';
import type { IntakeSource } from '../../src/lib/intake';

const origin = 'http://localhost:3100';
const provider = 'http://127.0.0.1:54329';
const password = 'Synthetic-only-2026!';
const headers = { Origin: origin };
const pdfHeaders = (filename: string) => ({ ...headers, 'Content-Type':'application/pdf', 'X-Filename':filename });

async function login(api: APIRequestContext, name: string) {
  const response = await api.post('/api/login', { headers, data: { email:`${name}@example.test`, password } });
  expect(response.status()).toBe(200);
}
async function directToken(api: APIRequestContext, name: string) {
  const response = await api.post(`${provider}/auth/v1/token`, {data:{email:`${name}@example.test`,password}});
  expect(response.status()).toBe(200);
  return { Authorization: `Bearer ${(await response.json()).access_token}` };
}

test('private intake verifies stored synthetic bytes and recovers a shared pending upload', async ({playwright, request}) => {
  const second = await playwright.request.newContext({baseURL:origin});
  const reviewer = await playwright.request.newContext({baseURL:origin});
  try {
    await login(request,'editor');
    await login(second,'editor2');
    await login(reviewer,'reviewer');
    const editorToken = await directToken(request,'editor');
    const reviewerToken = await directToken(request,'reviewer');
    const upload = async (bytes: Buffer, operation = randomUUID()) =>
      request.post('/api/intake',{ headers:{...pdfHeaders('intake-test.pdf'),'X-Upload-Operation':operation}, data:bytes });
    const operation = randomUUID();
    const first = await upload(salesFixture,operation);
    expect(first.status()).toBe(201);
    const source: IntakeSource = await first.json();
    expect(source.pages).toBe(2);
    expect((await (await upload(salesFixture,operation)).json()).id).toBe(source.id);
    expect((await upload(alternateFixture,operation)).status()).toBe(409);

    const detail = await second.get(`/api/intake/${source.id}`);
    expect(detail.status()).toBe(200);
    expect((await detail.json()).targets).toHaveLength(1);
    expect((await reviewer.get(`/api/intake/${source.id}`)).status()).toBe(403);
    const object = (key: string) => `${provider}/storage/v1/object/authenticated/job-pdfs/${key}`;
    expect((await reviewer.get(object(source.object_key),{headers:reviewerToken})).status()).toBe(404);
    expect((await reviewer.get(object(source.object_key))).status()).toBe(404);

    async function begin(bytes: Buffer) {
      const response = await request.post(`${provider}/rest/v1/rpc/begin_intake`, {
        headers:editorToken, data:{p_operation:randomUUID(),p_filename:'pending.pdf',p_size:bytes.length,p_sha256:digest(bytes)},
      });
      expect(response.status()).toBe(200);
      return await response.json() as string;
    }
    const pending = await begin(alternateFixture);
    expect((await second.post(`/api/intake/${pending}/verify`,{headers})).status()).toBe(409);
    expect((await second.post(`/api/intake/${pending}/resume`,{headers:pdfHeaders('pending.pdf'),data:salesFixture})).status()).toBe(409);
    const resumed = await second.post(`/api/intake/${pending}/resume`,{headers:pdfHeaders('pending.pdf'),data:alternateFixture});
    expect(resumed.status()).toBe(200);
    expect((await resumed.json()).verified_by).not.toBe(source.verified_by);

    const wrong = await begin(salesFixture);
    const wrongKey = `intake/${wrong}.pdf`;
    const wrongBytes = Buffer.from(salesFixture);
    wrongBytes[20] ^= 1;
    expect((await request.post(`${provider}/storage/v1/object/job-pdfs/${wrongKey}`,{
      headers: {...editorToken,'Content-Type':'application/pdf'}, data:wrongBytes,
    })).status()).toBe(200);
    expect((await second.post(`/api/intake/${wrong}/verify`,{headers})).status()).toBe(422);
    expect((await (await second.get(`/api/intake/${wrong}`)).json()).source.verified_at).toBeNull();
    expect((await second.post(`${provider}/synthetic/verify/${wrong}`,{headers:editorToken})).status()).toBe(403);

    expect((await upload(Buffer.from('This is not a PDF'))).status()).toBe(400);
    expect((await upload(syntheticDocument([[]]))).status()).toBe(422);
    expect((await upload(syntheticDocument(Array.from({length:21}, () => ['Over page limit'])))).status()).toBe(422);
    const duplicate = await upload(salesFixture);
    expect(duplicate.status()).toBe(201);
    const duplicateSource = await duplicate.json();
    expect(duplicateSource.id).not.toBe(source.id);
    expect((await (await second.get(`/api/intake/${duplicateSource.id}`)).json()).matches).toEqual(
      expect.arrayContaining([expect.objectContaining({id:source.id})]),
    );
  } finally {
    await second.dispose();
    await reviewer.dispose();
  }
});
