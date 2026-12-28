export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  try {
    const { userId, channelId, messageId } = JSON.parse(event.body || "{}");
    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

    if (!BOT_TOKEN) {
      return { statusCode: 500, body: JSON.stringify({ error: "Missing TELEGRAM_BOT_TOKEN on Netlify" }) };
    }
    if (!userId || !channelId || !messageId) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing userId, channelId, or messageId" }) };
    }

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/copyMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: userId,
        from_chat_id: channelId,
        message_id: Number(messageId),
        protect_content: true
      })
    });

    const data = await res.json();
    if (!data.ok) {
      return { statusCode: 400, body: JSON.stringify({ error: data.description || "Telegram API error" }) };
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
