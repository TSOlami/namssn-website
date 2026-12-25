import { Readable } from 'stream';
import express from 'express';
import supertest from 'supertest';
import axios from 'axios';
import getTelFile from '../../utils/botUtils/getTelFile.js';
import getResource from '../../utils/resourcesUtils/getResource.js';
import removeResource from '../../utils/resourcesUtils/removeResource.js';
import { deleteResource } from '../../utils/resourceLogic.js';

jest.mock('axios');
jest.mock('../../utils/resourcesUtils/getResource.js');
jest.mock('../../utils/resourcesUtils/removeResource.js');

const app = express();
app.get('/resources/:filename', getTelFile);

const serveFile = (body) => axios.get
  .mockResolvedValueOnce({ data: { result: { file_path: 'documents/file_1' } } })
  .mockResolvedValueOnce({ data: Readable.from([Buffer.from(body)]), headers: { 'content-length': String(body.length) } });

describe('getTelFile', () => {
  beforeEach(() => { process.env.BOT_TOKEN = 'token'; axios.get.mockReset(); });

  it('streams the file with its size and an immutable cache header', async () => {
    serveFile('%PDF-notes');
    const res = await supertest(app).get('/resources/abc+MAT%20201%20%22notes%22.pdf').expect(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-length']).toBe('10');
    expect(res.headers['cache-control']).toContain('immutable');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="MAT 201 \\"notes\\".pdf"$/);
    expect(axios.get.mock.calls[0][1].params).toEqual({ file_id: 'abc' });
  });

  it('never serves uploads as executable content', async () => {
    serveFile('<script>1</script>');
    const res = await supertest(app).get('/resources/abc+page.html?option=view').expect(200);
    expect(res.headers['content-type']).toBe('application/octet-stream');
  });

  it('does not cache failures', async () => {
    axios.get.mockRejectedValueOnce({ response: { status: 400 }, message: 'bad id' });
    const res = await supertest(app).get('/resources/gone+a.pdf').expect(404);
    expect(res.headers['cache-control']).toBeUndefined();
  });

  it('breaks the response when Telegram drops mid-file, so clients never store half a file', async () => {
    const broken = Readable.from((async function* () { yield Buffer.from('half'); throw new Error('reset'); })());
    axios.get
      .mockResolvedValueOnce({ data: { result: { file_path: 'x' } } })
      .mockResolvedValueOnce({ data: broken, headers: { 'content-length': '100' } });
    await expect(supertest(app).get('/resources/abc+a.pdf')).rejects.toThrow();
  });
});

describe('deleteResource', () => {
  const request = (user) => ({ params: { filename: 'abc+a.pdf' }, body: { _id: 'owner' }, user });
  beforeEach(() => getResource.mockResolvedValue({ _id: 'r1', user: { _id: 'owner' } }));

  it('ignores the id in the body and checks the session user', async () => {
    expect(await deleteResource(request({ _id: 'stranger', role: 'user' }))).toBe('Access Denied');
    expect(removeResource).not.toHaveBeenCalled();
  });

  it.each([[{ _id: 'owner', role: 'user' }], [{ _id: 'other', role: 'admin' }]])('allows %o', async (user) => {
    expect(await deleteResource(request(user))).toBe('Access Approved');
    expect(removeResource).toHaveBeenCalledWith('r1', 'owner');
  });
});
