export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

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
      attachmentUrl
    } = req.body;

    const cleanHandle = String(igHandle || '').replace(/^@+/, '').trim();
    const answersText = Array.isArray(answers) && answers.length
      ? answers.map(a => `• <b>${escapeHtml(a.q)}</b>: ${escapeHtml(a.a)}`).join('\n')
      : 'None';

    const message = [
      `<b>NEW ANANT.OS CV RECEIVED</b>`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `<b>Name:</b> ${escapeHtml(name)}`,
      `<b>IG:</b> <a href="https://instagram.com/${encodeURIComponent(cleanHandle)}">@${escapeHtml(cleanHandle)}</a>`,
      `<b>Mode:</b> <code>${escapeHtml(mode)}</code>`,
      `<b>Sync Rate:</b> <b>${Number(syncRate) || 0}%</b>`,
      ``,
      `<b>Rapid Fire:</b>`,
      answersText,
      ``,
      `<b>Song / Vibe Prompt:</b> ${escapeHtml(songOrPrompt || '—')}`,
      `<b>Pitch:</b> "${escapeHtml(pitch)}"`,
      attachmentUrl ? `<b>Attachment:</b> <a href="${escapeHtml(attachmentUrl)}">View Photo</a>` : ''
    ].filter(Boolean).join('\n');

    if (attachmentUrl) {
      const photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          photo: attachmentUrl,
          caption: message.slice(0, 1024),
          parse_mode: 'HTML'
        })
      });

      if (photoRes.ok) {
        return res.status(200).json({ ok: true });
      }
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: false
      })
    });

    if (!tgRes.ok) {
      const errText = await tgRes.text();
      return res.status(502).json({ error: errText });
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
