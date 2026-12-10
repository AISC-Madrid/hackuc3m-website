import { AwsClient } from "aws4fetch";
import { bindings } from "./cloudflare";
import { confirmationEmail } from "./confirmation-email";
import { readContent } from "./content";
import { sesBody, sesEndpoint } from "./ses";

type Env = Awaited<ReturnType<typeof bindings>>;

// Without AWS keys (local, Worker Previews) nothing is sent and signups stay pending.
export const emailConfigured = (env: Env) =>
  Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY);

const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export async function sendConfirmation(id: number, email: string) {
  const env = await bindings();
  if (!emailConfigured(env)) return false;
  // SES has no idempotency key: claim the row first so concurrent sends skip it.
  const claimed = await env.DB.prepare(
    `UPDATE waitlist SET confirmation_sent_at = ${now} WHERE id = ? AND confirmation_sent_at IS NULL RETURNING id`,
  )
    .bind(id)
    .first();
  if (!claimed) return false;
  let sent = false;
  try {
    const aws = new AwsClient({
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      region: env.AWS_REGION,
      service: "ses",
      retries: 0,
    });
    const message = confirmationEmail(await readContent());
    const response = await aws.fetch(sesEndpoint(env.AWS_REGION), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        sesBody({
          from: env.EMAIL_FROM,
          to: email,
          replyTo: env.ADMIN_EMAIL,
          ...message,
        }),
      ),
      signal: AbortSignal.timeout(8000),
    });
    sent = response.ok;
    if (!sent)
      console.error("ses_send_failed", {
        id,
        status: response.status,
        type: response.headers.get("x-amzn-errortype"),
      });
    return sent;
  } finally {
    // Release the claim so the editor can retry it.
    if (!sent)
      await env.DB.prepare(
        "UPDATE waitlist SET confirmation_sent_at = NULL WHERE id = ?",
      )
        .bind(id)
        .run();
  }
}
