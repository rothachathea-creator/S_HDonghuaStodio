export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  try {
    const payload = JSON.parse(event.body || "{}");
    const {
      orderId,
      orderReferenceId,
      userId,
      username,
      fullName,
      planName,
      amount,
      currency,
      durationDays,
      movieId,
      movieTitle,
      accountName,
      accountNumber,
      phoneNumber,
      phone,
      email,
      status = "pending",
      createdAt = new Date().toISOString(),
    } = payload;

    const contactPhone = phoneNumber || phone;
    const refId = orderId || orderReferenceId;

    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    const ADMIN_CHAT_ID =
      process.env.TELEGRAM_ADMIN_CHAT_ID ||
      process.env.ADMIN_CHAT_ID ||
      process.env.TELEGRAM_ADMIN_ID;

    console.log("Received payment notification request:", {
      userId,
      username,
      fullName,
      planName,
      amount,
      currency,
      status,
      hasBotToken: Boolean(BOT_TOKEN),
      hasAdminChatId: Boolean(ADMIN_CHAT_ID),
    });

    if (!BOT_TOKEN || !ADMIN_CHAT_ID) {
      // Graceful success if credentials are not configured yet on Netlify
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ok: true,
          notified: false,
          message:
            "Payment recorded. Admin Telegram notification was skipped because TELEGRAM_BOT_TOKEN or ADMIN_CHAT_ID is not configured in Netlify environment.",
        }),
      };
    }

    const formattedAmount =
      currency === "USD"
        ? `$${Number(amount).toFixed(2)}`
        : `${Number(amount).toLocaleString()}៛`;

    const userDisplay = fullName
      ? `${fullName}${username ? ` (@${username})` : ""}`
      : username
        ? `@${username}`
        : "Guest";

    const durationText = durationDays
      ? `${durationDays} ថ្ងៃ (30 days)`
      : "គ្មានថ្ងៃផុតកំណត់ (Permanent)";

    const messageText = [
      "🔔 *ការជូនដំណឹងបង់ប្រាក់ថ្មី (New Payment Request)*",
      "",
      refId ? `🔖 *លេខកូដបញ្ជាទិញ (Order Ref):* \`${refId}\`` : null,
      `👤 *អ្នកទិញ (User):* ${userDisplay}`,
      `🆔 *User ID:* \`${userId || "N/A"}\``,
      contactPhone ? `📞 *លេខទូរស័ព្ទ (Phone):* \`${contactPhone}\`` : null,
      email ? `📧 *អ៊ីមែល (Email):* ${email}` : null,
      `📦 *គម្រោង (Plan):* ${planName || "VIP Subscription"}`,
      `💰 *ចំនួនទឹកប្រាក់ (Amount):* *${formattedAmount}* (${currency})`,
      `⏳ *សុពលភាព (Duration):* ${durationText}`,
      movieTitle ? `🎬 *ភាពយន្ត (Movie):* ${movieTitle} (ID: ${movieId || "N/A"})` : null,
      `🏦 *គណនីផ្ញើទៅ (To):* ${accountName || "SOKHORN TENG (ABA KHQR)"}`,
      `💳 *លេខគណនី (Account No):* \`${accountNumber || "N/A"}\``,
      `📌 *ស្ថានភាព (Status):* 🟡 *${status}*`,
      `🕒 *កាលបរិច្ឆេទ (Date):* ${new Date(createdAt).toLocaleString("km-KH", { timeZone: "Asia/Phnom_Penh" })}`,
      "",
      "👉 _សូមពិនិត្យមើល ABA Mobile / KHQR របស់អ្នក។ នៅពេលផ្ទៀងផ្ទាត់រួចរាល់ សូមធ្វើបច្ចុប្បន្នភាព status ទៅជា active ក្នុង Supabase `payments`។_",
    ]
      .filter(Boolean)
      .join("\n");

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_CHAT_ID,
        text: messageText,
        parse_mode: "Markdown",
      }),
    });

    const data = await res.json();
    if (!data.ok) {
      console.warn("Telegram sendMessage error:", data);
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ok: true,
          notified: false,
          error: data.description || "Failed to deliver Telegram message to admin",
        }),
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, notified: true }),
    };
  } catch (err) {
    console.error("notify-payment handler error:", err);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: err.message || "Internal server error" }),
    };
  }
};
