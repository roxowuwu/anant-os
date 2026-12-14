export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const sheetUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;

  if (!botToken || !chatId) {
    return res.status(500).json({ error: 'Telegram env vars not set' });
  }

  try {
    const {
      name,
      igHandle,
      mode,
      syncRate,
      answers,
      songOrPrompt,
      pitch,
      photoBase64
    } = req.body;

    const cleanHandle = String(igHandle || '').replace(/^@+/, '').trim();
    const answersText = Array.isArray(answers) && answers.length
      ? answers.map(a => `• ${a.q}: ${a.a}`).join('\n')
      : 'None';

    const answersHtml = Array.isArray(answers) && answers.length
      ? answers.map(a => `• <b>${escapeHtml(a.q)}</b>: ${escapeHtml(a.a)}`).join('\n')
      : 'None';

    // 1. Append row to Google Sheets (if configured)
    if (sheetUrl) {
      await fetch(sheetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          igHandle: `@${cleanHandle}`,
          mode,
          syncRate,
          answersText,
          songOrPrompt,
          pitch,
          hasPhoto: Boolean(photoBase64)
        })
      }).catch(err => console.error('Sheets logging failed:', err));
    }

    // 2. Send Telegram notification (photo + caption, or text message)
    const caption = [
      `<b>NEW ANANT.OS CV RECEIVED</b>`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `<b>Name:</b> ${escapeHtml(name)}`,
      `<b>IG:</b> <a href="https://instagram.com/${encodeURIComponent(cleanHandle)}">@${escapeHtml(cleanHandle)}</a>`,
      `<b>Mode:</b> <code>${escapeHtml(mode)}</code>`,
      `<b>Sync Rate:</b> <b>${Number(syncRate) || 0}%</b>`,
      ``,
      `<b>Rapid Fire:</b>`,
      answersHtml,
      ``,
      `<b>Song / Vibe Prompt:</b> ${escapeHtml(songOrPrompt || '—')}`,
      `<b>Pitch:</b> "${escapeHtml(pitch)}"`
    ].join('\n');

    let tgRes;
    if (photoBase64) {
      const base64Data = photoBase64.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const formData = new FormData();
      formData.append('chat_id', chatId);
      formData.append('caption', caption);
      formData.append('parse_mode', 'HTML');
      formData.append('photo', new Blob([buffer], { type: 'image/jpeg' }), 'attachment.jpg');

      tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: 'POST',
        body: formData
      });
    } else {
      tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: caption,
          parse_mode: 'HTML',
          disable_web_page_preview: false
        })
      });
    }

    if (!tgRes.ok) {
      return res.status(502).json({ error: await tgRes.text() });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
