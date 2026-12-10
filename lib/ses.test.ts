import assert from "node:assert/strict";
import { test } from "node:test";
import { sesBody, sesEndpoint } from "./ses.ts";

test("el endpoint de SES v2 depende de la región", () => {
  assert.equal(
    sesEndpoint("eu-north-1"),
    "https://email.eu-north-1.amazonaws.com/v2/email/outbound-emails",
  );
});

test("el cuerpo lleva remitente, respuesta y las dos versiones en UTF-8", () => {
  const body = sesBody({
    from: "HackUC3M <hola@hackuc3m.com>",
    to: "ana@example.com",
    replyTo: "aisc.asoc@uc3m.es",
    subject: "Estás en la lista · HackUC3M ’27",
    text: "texto",
    html: "<p>html</p>",
  });
  assert.deepEqual(body, {
    FromEmailAddress: "HackUC3M <hola@hackuc3m.com>",
    Destination: { ToAddresses: ["ana@example.com"] },
    ReplyToAddresses: ["aisc.asoc@uc3m.es"],
    Content: {
      Simple: {
        Subject: { Data: "Estás en la lista · HackUC3M ’27", Charset: "UTF-8" },
        Body: {
          Text: { Data: "texto", Charset: "UTF-8" },
          Html: { Data: "<p>html</p>", Charset: "UTF-8" },
        },
      },
    },
  });
});
