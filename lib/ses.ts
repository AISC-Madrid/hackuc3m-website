// Amazon SES v2 SendEmail (https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html).
export type Correo = {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
};

export const sesEndpoint = (region: string) =>
  `https://email.${region}.amazonaws.com/v2/email/outbound-emails`;

const utf8 = (Data: string) => ({ Data, Charset: "UTF-8" });

export function sesBody(correo: Correo) {
  return {
    FromEmailAddress: correo.from,
    Destination: { ToAddresses: [correo.to] },
    ReplyToAddresses: [correo.replyTo],
    Content: {
      Simple: {
        Subject: utf8(correo.subject),
        Body: { Text: utf8(correo.text), Html: utf8(correo.html) },
      },
    },
  };
}
