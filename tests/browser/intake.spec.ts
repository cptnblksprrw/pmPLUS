import { expect, test, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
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

test('simulated extraction requires a verified source and supports explicit retry without duplicate candidates', async ({request}) => {
  await login(request,'editor2');
  const editorToken = await directToken(request,'editor2');
  const pending = await request.post(`${provider}/rest/v1/rpc/begin_intake`, {
    headers:editorToken,
    data:{p_operation:randomUUID(),p_filename:'not-yet-stored.pdf',p_size:salesFixture.length,p_sha256:digest(salesFixture)},
  });
  const extract = (id: string, retry = false, operation = randomUUID()) =>
    request.post(`/api/intake/${id}/extract`,{headers,data:{operation,retry}});
  expect((await extract(await pending.json())).status()).toBe(409);

  const upload = await request.post('/api/intake',{
    headers:{...pdfHeaders('simulated-failure.pdf'),'X-Upload-Operation':randomUUID()}, data:alternateFixture,
  });
  expect(upload.status()).toBe(201);
  const source = await upload.json();
  const firstOperation = randomUUID();
  const failed = await (await extract(source.id,false,firstOperation)).json();
  expect(failed).toMatchObject({status:'failed',failure:'unavailable',result:null});
  expect((await (await extract(source.id)).json()).id).toBe(failed.id);
  expect((await (await extract(source.id,true,firstOperation)).json()).id).toBe(failed.id);

  const retryOperation = randomUUID();
  const repeated = await Promise.all([extract(source.id,true,retryOperation),extract(source.id,true,retryOperation)]);
  const states = await Promise.all(repeated.map(response => response.json()));
  expect(states[0].id).not.toBe(failed.id);
  expect(states[0].id).toBe(states[1].id);
  const detail = await (await request.get(`/api/intake/${source.id}`)).json();
  expect(detail.extraction).toMatchObject({
    id:states[0].id,status:'ready',
    result:{sourceId:source.id,job:{po_reference:{value:'0300142'},proposal_reference:{value:'0000175'}}},
  });
  expect(detail.targets).toHaveLength(1);
  expect(detail.targets[0].revision).toBe(1);
});

test('two editors review distinct jackets from one source and publish without duplicate jobs', async ({page, browser}) => {
  test.setTimeout(150_000);
  await login(page.request,'editor');
  await page.goto('/intake');
  await expect(page.getByRole('heading',{name:'PDF intake',exact:true})).toBeVisible();
  await page.getByLabel('Upload a synthetic PDF').setInputFiles({name:'synthetic-juniper.pdf',mimeType:'application/pdf',buffer:salesFixture});
  await page.getByRole('button',{name:'Upload and verify',exact:true}).click();
  await expect(page.getByText('Original verified. The first draft is ready.')).toBeVisible();
  await page.getByRole('button',{name:'Extract simulated candidates'}).click();
  await expect(page.getByRole('heading',{name:'Simulated candidates'})).toBeVisible();
  await page.getByRole('button',{name:'Use PJ / PO reference',exact:true}).click();
  await page.getByRole('button',{name:'Use PN / proposal reference',exact:true}).click();
  await page.getByRole('button',{name:'Use 2 Fictional Way',exact:true}).click();
  await page.getByRole('button',{name:'Use Bedroom carpet',exact:true}).click();
  await page.getByRole('button',{name:'Use Bathroom LVT',exact:true}).click();
  await page.getByLabel('Add material candidates to').selectOption({label:'Bedroom carpet'});
  await page.getByRole('article',{name:'Bedroom carpet',exact:true}).getByRole('button',{name:'Add material row'}).click();
  await page.getByLabel('Add material candidates to').selectOption({label:'Bathroom LVT'});
  await page.getByRole('article',{name:'Bathroom LVT',exact:true}).getByRole('button',{name:'Add material row'}).click();
  await page.getByRole('article',{name:'Carpet installation labour'}).getByRole('button',{name:'Retain in job scope'}).click();
  expect(await page.getByLabel('Required quantity',{exact:true}).count()).toBe(2);
  const uniqueTitle = `Juniper whole house ${Date.now()}`;
  await page.getByLabel('Job name (required)').fill(uniqueTitle);
  const workTypes = page.getByRole('combobox',{name:'Work type',exact:true});
  await expect(workTypes).toHaveCount(2);
  for (const select of await workTypes.all()) await select.selectOption('install');
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await expect(page.getByText('Draft saved for shared review.')).toBeVisible();

  const sharedUrl = page.url();
  const ids = new URL(sharedUrl).searchParams;
  const source = ids.get('source')!;
  const firstTarget = ids.get('target')!;
  const targetPath = (id: string) => `/api/intake/${source}/targets/${id}`;
  const secondContext = await browser.newContext({viewport:{width:800,height:1100}});
  const restrictedContext = await browser.newContext({viewport:{width:390,height:844}});
  try {
    const other = await secondContext.newPage();
    await login(other.request,'editor2');
    await other.goto(sharedUrl);
    await expect(other.getByLabel('Job name (required)')).toHaveValue(uniqueTitle);
    await other.getByLabel('Required quantity',{exact:true}).first().fill('120.5');
    await other.getByRole('button',{name:'Save draft',exact:true}).click();
    await expect(other.getByText('Draft saved for shared review.')).toBeVisible();
    await expect(other.getByText(/Last edited by Synthetic editor2/)).toBeVisible();
    await page.getByLabel('Job name (required)').fill('Unsaved stale title');
    await page.getByRole('button',{name:'Save draft',exact:true}).click();
    await expect(page.getByRole('alert').filter({hasText:'Your unsaved edits'})).toContainText('Your unsaved edits are still here');
    await expect(page.getByLabel('Job name (required)')).toHaveValue('Unsaved stale title');

    const privatePdf = await other.getByRole('link',{name:'Download verified original'}).getAttribute('href');
    expect((await other.request.get(privatePdf!)).status()).toBe(200);
    const reviewer = await restrictedContext.newPage();
    await login(reviewer.request,'reviewer');
    expect((await reviewer.request.get(privatePdf!)).status()).toBe(403);
    const acknowledge = (p: typeof page) => p.getByLabel('I reviewed this draft and confirm that each linked jacket shares the entire PDF with authorized PDF readers.');
    await acknowledge(other).check();
    await other.getByRole('button',{name:'Approve this revision'}).click();
    await expect(other.getByText('This revision has been reviewed.')).toBeVisible();
    const approved = await (await other.request.get(targetPath(firstTarget))).json();
    expect(approved.draft.data.portions[0].materials[0].quantity).toBe('120.5');
    expect(approved.dispositions.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({id:'r1',fields:expect.objectContaining({quantity:expect.objectContaining({decision:'corrected'})})}),
      expect.objectContaining({id:'r3',decision:'scope'}), expect.objectContaining({id:'r4',decision:'excluded'}),
    ]));
    await other.getByRole('button',{name:'Publish jacket',exact:true}).click();
    await expect(other.getByRole('link',{name:'Open published jacket'})).toBeVisible();
    const firstJobPath = (await other.getByRole('link',{name:'Open published jacket'}).getAttribute('href'))!;
    expect((await (await other.request.post(`${targetPath(firstTarget)}/publish`,{headers,data:{revision:approved.revision}})).json()).id)
      .toBe(firstJobPath.split('/').pop());
    await expect(other.getByRole('heading',{name:'Published review'})).toBeVisible();

    await other.getByLabel('I intend to create a separate jacket linked to this entire PDF.').check();
    await other.getByRole('button',{name:'Add another jacket from this PDF'}).click();
    await expect(other.getByLabel('Job name (required)')).toHaveValue('');
    expect(await other.getByLabel('Required quantity',{exact:true}).count()).toBe(0);
    await other.getByRole('button',{name:'Use Bedroom carpet',exact:true}).click();
    await other.getByRole('article',{name:'Bedroom carpet',exact:true}).getByRole('button',{name:'Add material row'}).click();
    await other.getByRole('button',{name:'Use PJ / PO reference',exact:true}).click();
    await other.getByLabel('Job name (required)').fill('Juniper separate supply jacket');
    await other.getByRole('combobox',{name:'Work type',exact:true}).selectOption('supply');
    await other.getByLabel('Required quantity',{exact:true}).fill('19.75');
    await other.getByRole('button',{name:'Save draft',exact:true}).click();
    await expect(other.getByRole('heading',{name:'Possible duplicate work'})).toBeVisible();
    await expect(other.getByText(/Overlapping source material rows r1/)).toBeVisible();
    await acknowledge(other).check();
    const approve = other.getByRole('button',{name:'Approve this revision'});
    await expect(approve).toBeDisabled();
    await other.getByLabel('I checked these duplicates and intend to continue.').check();
    await expect(approve).toBeDisabled();
    await other.getByLabel('Explain the intentional overlap').fill('19.75 sq ft is a separate supply-only allocation from row R1.');
    await approve.click();
    await expect(other.getByText('This revision has been reviewed.')).toBeVisible();
    const secondTarget = new URL(other.url()).searchParams.get('target')!;
    const secondApproved = await (await other.request.get(targetPath(secondTarget))).json();
    const publish = () => other.request.post(`${targetPath(secondTarget)}/publish`,{headers,data:{revision:secondApproved.revision}});
    const replies = await Promise.all([publish(),publish()]);
    expect(replies.map(reply => reply.status())).toEqual([200,200]);
    const secondJob = (await replies[0].json()).id;
    expect(secondJob).toBe((await replies[1].json()).id);
    expect(secondJob).not.toBe(firstJobPath.split('/').pop());

    await other.reload();
    await expect(other.getByRole('link',{name:'Open published jacket'})).toHaveAttribute('href',`/jobs/${secondJob}`);
    for (const width of [1280,800,390]) {
      await other.setViewportSize({width,height:1000});
      expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    const job1 = await (await other.request.get(`/api${firstJobPath}`)).json();
    const job2 = await (await other.request.get(`/api/jobs/${secondJob}`)).json();
    expect(job1.portions).toHaveLength(2);
    expect(job2.portions).toHaveLength(1);
    expect(job2.portions[0].id).not.toBe(job1.portions[0].id);
    expect(job2.portions[0].materials[0].id).not.toBe(job1.portions[0].materials[0].id);
    expect(job2.attachments[0].id).not.toBe(job1.attachments[0].id);
    expect(job1.proposal_reference).toBe('0000175');
    expect(job1.po_reference).toBe('0300142');
    expect(job1.site_address).toBe('2 Fictional Way');
    const readerToken = await directToken(reviewer.request,'reviewer');
    const directPdf = `${provider}/storage/v1/object/authenticated/job-pdfs/intake/${source}.pdf`;
    expect((await reviewer.request.get(directPdf,{headers:readerToken})).status()).toBe(200);
    expect((await reviewer.request.get(directPdf)).status()).toBe(404);
    for (const job of [job1,job2]) {
      const visible = await (await reviewer.request.get(`/api/jobs/${job.id}`)).json();
      expect(visible.attachments[0].intake_review).toBeUndefined();
      const download = await reviewer.request.get(`/api/attachments/${job.attachments[0].id}`);
      expect(download.status()).toBe(200);
      expect(await download.body()).toEqual(salesFixture);
    }
    const manualEdit = await other.request.post('/api/jobs',{headers,data:{
      id:job1.id, version:job1.version, data:{...job1,title:`${job1.title} reviewed again`},
    }});
    expect(manualEdit.status()).toBe(200);
    const reopened = await (await other.request.get(`/api/jobs/${job1.id}`)).json();
    const jacketIds = (job: typeof job1) => job.portions.map((part: {id:string,materials:{id:string}[]}) =>
      [part.id, ...part.materials.map(line => line.id)]);
    expect(jacketIds(reopened)).toEqual(jacketIds(job1));
    expect(reopened.attachments[0].id).toBe(job1.attachments[0].id);
    expect((await reviewer.request.get(targetPath(firstTarget))).status()).toBe(403);
    const noPdf = await directToken(reviewer.request,'noPdf');
    expect((await reviewer.request.get(directPdf,{headers:noPdf})).status()).toBe(404);
  } finally {
    await secondContext.close();
    await restrictedContext.close();
  }
});

test('failed extraction can publish a manual jacket with a verified PDF, and rejected PDFs cannot', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await login(page.request,'editor');
  const upload = (bytes: Buffer) => page.request.post('/api/intake',{
    headers:{...pdfHeaders('rejected-test.pdf'),'X-Upload-Operation':randomUUID()},data:bytes,
  });
  expect((await upload(readFileSync('tests/fixtures/synthetic-encrypted-intake.pdf'))).status()).toBe(422);
  expect((await upload(Buffer.alloc(20 * 1024 * 1024 + 1))).status()).toBe(413);
  expect((await upload(Buffer.from('%PDF-1.4\nmalformed fixture\n%%EOF\n'))).status()).toBe(422);

  await page.goto('/intake');
  await page.getByLabel('Upload a synthetic PDF').setInputFiles({
    name:'fallback.pdf',mimeType:'application/pdf',buffer:alternateFixture,
  });
  await page.getByRole('button',{name:'Upload and verify',exact:true}).click();
  await page.getByRole('button',{name:'Extract simulated candidates'}).click();
  await expect(page.getByText(/simulated extractor is temporarily unavailable/)).toBeVisible();
  await page.getByLabel('Job name (required)').fill('Synthetic manual fallback');
  await page.getByLabel('Portion name (required)').fill('Manual carpet');
  await page.getByRole('combobox',{name:'Work type',exact:true}).selectOption('install');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await expect(page.getByText('Draft saved for shared review.')).toBeVisible();
  await page.getByLabel('I reviewed this draft and confirm that each linked jacket shares the entire PDF with authorized PDF readers.').check();
  await page.getByRole('button',{name:'Approve this revision'}).click();
  await expect(page.getByText('This revision has been reviewed.')).toBeVisible();
  await page.getByRole('button',{name:'Publish jacket',exact:true}).click();
  const jobLink = page.getByRole('link',{name:'Open published jacket'});
  await expect(jobLink).toBeVisible();
  await jobLink.click();
  await expect(page.getByRole('heading',{name:'Synthetic manual fallback',exact:true})).toBeVisible();
  const link = await page.getByRole('link',{name:'Download PDF',exact:true}).getAttribute('href');
  const pdf = await page.request.get(link!);
  expect(pdf.status()).toBe(200);
  expect(await pdf.body()).toEqual(alternateFixture);
  const id = page.url().split('/').pop();
  const before = await (await page.request.get(`/api/jobs/${id}`)).json();
  expect(before.portions[0].name).toBe('Manual carpet');
  const saved = await page.request.post('/api/jobs',{headers,data:{
    id, version:before.version, data:{...before,title:'Synthetic manual fallback edited'},
  }});
  expect(saved.status()).toBe(200);
  const after = await (await page.request.get(`/api/jobs/${id}`)).json();
  expect(after.portions[0].id).toBe(before.portions[0].id);
  expect(after.attachments[0].id).toBe(before.attachments[0].id);
});
