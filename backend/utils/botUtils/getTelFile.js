import path from 'path';
import { pipeline } from 'stream/promises';
import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const getBotToken = () => (process.env.NODE_ENV === 'production' ? process.env.PRODUCTION_BOT_TOKEN : process.env.BOT_TOKEN) || process.env.BOT_TOKEN;

// Only types that are safe to serve inline from the API origin. Everything else
// (html, svg...) falls back to octet-stream so an upload can never run as a page.
const CONTENT_TYPES = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

// A Telegram file_id always points at the same bytes, so clients may keep a
// successful response forever. no-transform keeps Content-Length intact, which
// the app needs to show download progress.
const FILE_CACHE_CONTROL = 'public, max-age=31536000, immutable, no-transform';

const getTelFile = async (req, res) => {
  const filenameAndId = req.params.filename;
  if (!filenameAndId) return res.status(400).send('Missing filename');
  const [file_id, ...nameParts] = filenameAndId.split('+');
  const file_nameRaw = (nameParts.join('+') || 'resource').trim();
  const file_name = (() => { try { return decodeURIComponent(file_nameRaw); } catch { return file_nameRaw; } })();
  const bot_token = getBotToken();
  if (!bot_token) return res.status(503).send('File service unavailable');

  const upstreamRequest = new AbortController();
  res.on('close', () => upstreamRequest.abort());

  try {
    const fileDetails = await axios.get(`https://api.telegram.org/bot${bot_token}/getFile`, {
      params: { file_id },
      signal: upstreamRequest.signal,
    });
    const file_path = fileDetails.data?.result?.file_path;
    if (!file_path) return res.status(404).send('File not found');

    const upstream = await axios.get(`https://api.telegram.org/file/bot${bot_token}/${file_path}`, {
      responseType: 'stream',
      signal: upstreamRequest.signal,
    });

    // res.attachment escapes the filename, which may hold quotes or non-ASCII text
    res.attachment(file_name);
    if (req.query?.option === 'view') {
      res.setHeader('Content-Disposition', res.getHeader('Content-Disposition').replace(/^attachment/, 'inline'));
    }
    res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file_name).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', FILE_CACHE_CONTROL);
    const size = upstream.headers['content-length'];
    if (size) res.setHeader('Content-Length', size);

    // Stream straight through: buffering 20MB files per request exhausts small instances
    await pipeline(upstream.data, res);
  } catch (error) {
    // Once bytes are out, pipeline has already destroyed the socket and the client sees a failed download
    if (res.headersSent || res.destroyed) return;
    // Telegram answers 400 for unknown or expired file ids
    if ([400, 404].includes(error.response?.status)) return res.status(404).send('File not found');
    console.error('getTelFile error:', error.message);
    return res.status(502).send('Failed to fetch file');
  }
};

export default getTelFile;
