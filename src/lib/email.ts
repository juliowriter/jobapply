const REXSET_API_KEY = process.env.REXSET_API_KEY || "";
const REXSET_URL = "https://send.rexset.com/send.php";
const FROM_EMAIL = "jobapply@tayon.ai";
const FROM_NAME = "JobApply";

export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  isHtml = true
): Promise<boolean> {
  if (!REXSET_API_KEY) {
    console.error("REXSET_API_KEY not configured");
    return false;
  }

  try {
    const res = await fetch(REXSET_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": REXSET_API_KEY,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        from_name: FROM_NAME,
        to,
        subject,
        body,
        is_html: isHtml,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      console.error("Email send failed:", res.status, data);
      return false;
    }

    return true;
  } catch (err) {
    console.error("Email send error:", err);
    return false;
  }
}

export async function sendVerificationEmail(
  to: string,
  code: string
): Promise<boolean> {
  const subject = "Verify your JobApply account";
  const body = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="font-size: 20px; margin: 0;">JobApply</h1>
    <p style="color: #666; font-size: 12px; margin: 4px 0 0 0;">by Tayon.ai</p>
  </div>
  <p>Your verification code is:</p>
  <div style="text-align: center; margin: 24px 0;">
    <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; background: #f4f4f5; padding: 12px 24px; border-radius: 8px; display: inline-block;">${code}</span>
  </div>
  <p style="color: #666; font-size: 14px;">This code expires in 30 minutes. If you didn't create an account on JobApply, you can ignore this email.</p>
  <p style="color: #666; font-size: 14px; font-weight: bold;">If you don't see this email in your inbox, please check your spam or junk folder.</p>
  <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;">
  <p style="color: #999; font-size: 12px; text-align: center;">Tayon INC - support@tayon.ai</p>
</body>
</html>`;

  return sendEmail(to, subject, body, true);
}
