const crypto = require('crypto');
const mqtt = require('mqtt');

const DEFAULT_ROOM = 'hervandisipada';
const DEFAULT_BROKER = 'wss://broker.emqx.io:8084/mqtt';

function sliceByGraphemes(text, maxLength) {
  if (!text || maxLength <= 0) return '';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });
    let out = '';
    let count = 0;
    for (const { segment } of segmenter.segment(text)) {
      if (count >= maxLength) break;
      out += segment;
      count++;
    }
    return out;
  }
  return Array.from(text).slice(0, maxLength).join('');
}

function sanitizeText(value, maxLength) {
  const cleaned = String(value ?? '')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200C\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sliceByGraphemes(cleaned, maxLength);
}

function parseAmount(rawValue) {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) ? Math.max(0, Math.round(rawValue)) : 0;
  }
  const str = String(rawValue ?? '').trim();
  if (!str) return 0;

  // Handle decimal suffix like "5000.00" or "5000,00"
  let cleaned = str.replace(/^(?:rp|idr)\s*/i, '').trim();
  if (/^\d+(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/.test(cleaned)) {
    cleaned = cleaned.replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, '');
  } else if (/^\d+[.,]\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/[.,]\d{1,2}$/, '');
  } else {
    cleaned = cleaned.replace(/[^\d]/g, '');
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyWebhookToken(req, body, rawBody, expectedToken) {
  if (!expectedToken) return true;

  const headers = req.headers || {};
  const directCandidates = [
    headers['x-webhook-token'],
    headers['x-webhook-secret'],
    headers['x-sociabuzz-token'],
    headers['x-sociabuzz-webhook-token'],
    headers['sb-webhook-token'],
    headers['x-sb-token'],
    headers['webhook-token'],
    headers['x-callback-token'],
    headers['token'],
    req.query?.token,
    body?.token,
    body?.webhook_token,
    ...Object.values(headers).filter(v => typeof v === 'string')
  ];

  const authHeader = String(headers.authorization || '').trim();
  if (authHeader) {
    directCandidates.push(authHeader);
    if (/^bearer\s+/i.test(authHeader)) {
      directCandidates.push(authHeader.replace(/^bearer\s+/i, '').trim());
    }
  }

  for (const candidate of directCandidates) {
    if (candidate && safeEqual(String(candidate).trim(), expectedToken)) {
      return true;
    }
  }

  const signatureHeaders = [
    headers['x-sociabuzz-signature'],
    headers['x-webhook-signature'],
    headers['x-signature'],
    headers['sb-signature']
  ].filter(Boolean);

  if (signatureHeaders.length > 0 && rawBody) {
    const expectedHmac = crypto
      .createHmac('sha256', expectedToken)
      .update(rawBody)
      .digest('hex');
    for (const sig of signatureHeaders) {
      const normalizedSig = String(sig).replace(/^sha256=/i, '').trim().toLowerCase();
      if (safeEqual(normalizedSig, expectedHmac)) {
        return true;
      }
    }
  }

  return false;
}

function extractSociaBuzzDonation(body, query) {
  const root = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const data = root.data && typeof root.data === 'object' && !Array.isArray(root.data) ? root.data : root;

  const name = sanitizeText(
    data.supporter ??
      data.supporter_name ??
      data.donator_name ??
      data.name ??
      data.sender ??
      data.from ??
      data.buyer_name ??
      root.supporter ??
      root.name ??
      'Donatur',
    40
  ) || 'Donatur';

  const amount = parseAmount(
    data.amount_raw ??
      data.amount ??
      data.nominal ??
      data.amount_settled ??
      data.total ??
      data.price ??
      root.amount_raw ??
      root.amount ??
      0
  );

  const message = sanitizeText(
    data.message ??
      data.note ??
      data.comment ??
      data.support_message ??
      root.message ??
      '',
    160
  );

  const email = sanitizeText(
    data.email_supporter ??
      data.donator_email ??
      data.supporter_email ??
      data.email ??
      root.email_supporter ??
      '',
    80
  ).toLowerCase();

  const currency = sanitizeText(data.currency ?? root.currency ?? 'IDR', 10).toUpperCase() || 'IDR';
  const txId = sanitizeText(
    data.id ??
      data.transaction_id ??
      data.inv_id ??
      data.order_id ??
      root.id ??
      '',
    48
  );

  const eventName = String(data.event ?? root.event ?? '').toLowerCase();
  const contentLink = String(data.content?.link ?? root.content?.link ?? '').toLowerCase();
  const isTest = Boolean(
    data.is_test ||
      root.is_test ||
      data.test ||
      root.test ||
      query?.test === '1' ||
      eventName.includes('test') ||
      email === 'jessica@example.com' ||
      message.toLowerCase() === 'ini hanya test notifikasi' ||
      contentLink.includes('sociabuzz.com/example/')
  );

  const donorKey = email
    ? `email:${email}`
    : `name:${name.toLowerCase()}`;

  const now = Date.now();
  return {
    action: 'sociabuzz_donate',
    name,
    amount,
    currency,
    message,
    donorKey,
    isTest,
    ts: now,
    msgId: txId ? `sb-${txId}` : `sb-${now}-${Math.random().toString(36).slice(2, 8)}`
  };
}

function publishToMqtt(brokerUrl, topic, payload) {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(brokerUrl, {
      clientId: `sb_wh_${Math.random().toString(16).slice(2, 10)}`,
      clean: true,
      connectTimeout: 5000,
      reconnectPeriod: 0
    });

    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        try {
          client.end(true);
        } catch { }
        reject(err);
        return;
      }
      // Graceful close so broker receives DISCONNECT cleanly after PUBACK
      try {
        client.end(false, {}, () => resolve());
        setTimeout(() => resolve(), 250);
      } catch {
        resolve();
      }
    };

    const timer = setTimeout(() => {
      finish(new Error('MQTT publish timeout (7s)'));
    }, 7000);

    client.on('error', (err) => finish(err));
    client.on('connect', () => {
      // qos: 1 ensures the broker sends PUBACK before the serverless function returns
      client.publish(topic, JSON.stringify(payload), { qos: 1, retain: false }, (err) => {
        finish(err);
      });
    });
  });
}

function normalizeRequestBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return { body: req.body, rawBody: JSON.stringify(req.body) };
  }
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : String(req.body || '');
  if (!rawBody.trim()) return { body: {}, rawBody: '' };
  try {
    return { body: JSON.parse(rawBody), rawBody };
  } catch {
    return { body: null, rawBody };
  }
}

async function handler(req, res) {
  const room = sanitizeText(req.query?.room || process.env.KOTH_ROOM || DEFAULT_ROOM, 40) || DEFAULT_ROOM;
  const brokerUrl = sanitizeText(process.env.MQTT_BROKER || DEFAULT_BROKER, 160) || DEFAULT_BROKER;
  const topic = `koth/naruto/${room}/tiktok-join`;
  const expectedToken = String(process.env.SOCIABUZZ_WEBHOOK_TOKEN || '').trim();

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      service: 'naruto-koth-sociabuzz-webhook',
      room,
      topic,
      tokenConfigured: Boolean(expectedToken)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed. Use POST.' });
  }

  const { body, rawBody } = normalizeRequestBody(req);
  if (!body || typeof body !== 'object') {
    console.warn('[SociaBuzz 400] Invalid JSON body', { contentType: req.headers?.['content-type'] });
    return res.status(400).json({ ok: false, error: 'Invalid JSON body.' });
  }

  if (!verifyWebhookToken(req, body, rawBody, expectedToken)) {
    console.warn('[SociaBuzz 401] Token mismatch', {
      headerKeys: Object.keys(req.headers || {}),
      bodyKeys: Object.keys(body || {})
    });
    return res.status(401).json({
      ok: false,
      error: 'Webhook token tidak cocok.',
      receivedHeaderKeys: Object.keys(req.headers || {})
    });
  }

  const donationPayload = extractSociaBuzzDonation(body, req.query || {});
  console.log('[SociaBuzz] Incoming donation:', {
    name: donationPayload.name,
    amount: donationPayload.amount,
    currency: donationPayload.currency,
    isTest: donationPayload.isTest,
    msgId: donationPayload.msgId,
    room
  });

  try {
    await publishToMqtt(brokerUrl, topic, donationPayload);
    console.log('[SociaBuzz 200] Forwarded to MQTT:', { topic, msgId: donationPayload.msgId });
    return res.status(200).json({
      ok: true,
      topic,
      forwarded: donationPayload,
      received: body
    });
  } catch (err) {
    console.error('[SociaBuzz 502] MQTT error:', err?.message || err);
    return res.status(502).json({
      ok: false,
      error: `Gagal kirim ke MQTT: ${err?.message || err}`,
      topic
    });
  }
}

module.exports = handler;
module.exports.parseAmount = parseAmount;
module.exports.extractSociaBuzzDonation = extractSociaBuzzDonation;
module.exports.verifyWebhookToken = verifyWebhookToken;
