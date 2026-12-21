import type { EventContent } from "./event";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };
    return entities[character];
  });

const serif = "'Ibarra Real Nova',Georgia,'Times New Roman',serif";
const etiqueta = "font-family:'Brygada 1918',Georgia,serif;font-size:11px;line-height:16px;letter-spacing:1.8px;text-transform:uppercase;color:#705f64;";

// Las imágenes (public/email/, generadas con scripts/email-recursos.py) se sirven desde la web.
export function confirmationEmail(
  content: Pick<EventContent, "date" | "venue">,
  imagenes = "https://hackuc3m.com/email",
) {
  const date = escapeHtml(content.date);
  const venue = escapeHtml(content.venue);
  return {
    subject: "Estás en la lista · HackUC3M ’27",
    text: `Tu preinscripción a HackUC3M ’27 está guardada. Nos alegra que quieras formar parte.\n\n${content.date}\n${content.venue} · UC3M\n\nLa preinscripción no confirma una plaza. La participación se confirmará durante el proceso de inscripción.\n\nNos vemos en Leganés,\nAISC Madrid\n\nSíguenos para no perderte nada:\nInstagram: https://www.instagram.com/hackuc3m/\nLinkedIn: https://www.linkedin.com/company/hackuc3m\n\nPara darte de baja o gestionar tus datos, escribe a aisc.asoc@uc3m.es.`,
    html: `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Tu preinscripción a HackUC3M</title>
  <style>
    @media only screen and (max-width: 480px) {
      .g { padding-left: 24px !important; padding-right: 24px !important; }
      .t { font-size: 42px !important; line-height: 46px !important; }
      .apila { display: block !important; width: 100% !important; padding: 0 0 18px !important; border-left: 0 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f3f0df;color:#2c1425;font-family:${serif};-webkit-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">Tu preinscripción a HackUC3M ’27 está guardada. ${date}, ${venue}.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f0df;">
    <tr><td align="center" style="padding:0;">
      <!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
        <tr><td bgcolor="#652f56" style="background-color:#652f56;padding:0;">
          <a href="https://hackuc3m.com" style="display:block;text-decoration:none;">
            <img src="${imagenes}/cabecera.png" width="600" height="150" alt="HackUC3M ’27" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#f3f0df;font-family:${serif};font-size:28px;">
          </a>
        </td></tr>
        <tr><td class="g" align="center" style="padding:52px 48px 52px;text-align:center;">
          <p style="margin:0 0 16px;${etiqueta}">Preinscripción guardada</p>
          <h1 class="t" style="margin:0;font-family:${serif};font-size:54px;line-height:58px;letter-spacing:-1px;font-weight:400;color:#2c1425;">Estás en la lista.</h1>
          <p style="margin:20px auto 0;max-width:420px;font-size:19px;line-height:29px;color:#58444e;">Tu preinscripción a HackUC3M ’27 está guardada. Nos alegra que quieras formar parte.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:40px 0 0;"><tr>
            <td class="apila" width="50%" valign="top" style="vertical-align:top;padding:0 16px;text-align:center;"><p style="margin:0 0 4px;${etiqueta}">Cuándo</p><p style="margin:0;font-size:19px;line-height:26px;color:#2c1425;">${date}</p></td>
            <td class="apila" width="50%" valign="top" style="vertical-align:top;padding:0 16px;border-left:1px solid #decbcc;text-align:center;"><p style="margin:0 0 4px;${etiqueta}">Dónde</p><p style="margin:0;font-size:19px;line-height:26px;color:#2c1425;">${venue}</p></td>
          </tr></table>
        </td></tr>
        <tr><td class="g" align="center" style="padding:36px 48px 0;text-align:center;border-top:1px solid #2c1425;">
          <p style="margin:0 auto;max-width:400px;font-style:italic;font-size:15px;line-height:23px;color:#705f64;">La preinscripción no confirma una plaza. La participación se confirmará durante el proceso de inscripción.</p>
          <p style="margin:30px 0 0;font-style:italic;font-size:20px;line-height:28px;color:#58444e;">Nos vemos en Leganés,</p>
          <p style="margin:6px 0 0;${etiqueta}color:#2c1425;">AISC Madrid</p>
        </td></tr>
        <tr><td class="g" align="center" style="padding:44px 48px 0;text-align:center;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td align="center" style="padding:28px 0 30px;border-top:1px solid #decbcc;border-bottom:1px solid #decbcc;text-align:center;">
              <p style="margin:0 0 16px;font-size:17px;line-height:26px;color:#58444e;">Síguenos para no perderte nada.</p>
              <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="padding:0 14px;"><a href="https://www.instagram.com/hackuc3m/" style="text-decoration:none;color:#7e3a6b;font-family:${serif};font-size:16px;line-height:22px;"><img src="${imagenes}/instagram.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:middle;border:0;width:22px;height:22px;">&nbsp;&nbsp;<span style="vertical-align:middle;">Instagram</span></a></td>
                <td style="padding:0 14px;border-left:1px solid #decbcc;"><a href="https://www.linkedin.com/company/hackuc3m" style="text-decoration:none;color:#7e3a6b;font-family:${serif};font-size:16px;line-height:22px;"><img src="${imagenes}/linkedin.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:middle;border:0;width:22px;height:22px;">&nbsp;&nbsp;<span style="vertical-align:middle;">LinkedIn</span></a></td>
              </tr></table>
            </td>
          </tr></table>
        </td></tr>
        <tr><td class="g" align="center" style="padding:28px 48px 44px;text-align:center;">
          <p style="margin:0;font-size:13px;line-height:21px;color:#705f64;">Recibes este email porque te has preinscrito a HackUC3M. Para darte de baja o gestionar tus datos, escribe a <a href="mailto:aisc.asoc@uc3m.es" style="color:#7e3a6b;text-decoration:underline;">aisc.asoc@uc3m.es</a>.</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`,
  };
}

// Correo de la inscripción. Mínimo a propósito: su diseño está por hacer (DESIGN.md › Emails).
export function inscripcionEmail(url: string, nueva: boolean) {
  const titulo = nueva ? "Hemos recibido tu solicitud." : "Ya tienes una solicitud con este correo.";
  const cuerpo = nueva
    ? "Desde aquí puedes verla y corregirla hasta que la revisemos."
    : "No hemos cambiado nada. Desde aquí puedes verla y, si aún no la hemos revisado, corregirla.";
  const pie = `El enlace es personal, sirve una sola vez y caduca en ${nueva ? "7 días" : "15 minutos"}. Recibir la solicitud no confirma una plaza. Si no has sido tú, escribe a aisc.asoc@uc3m.es.`;
  return {
    subject: nueva ? "Hemos recibido tu solicitud · HackUC3M ’27" : "Tu solicitud · HackUC3M ’27",
    text: `${titulo}\n\n${cuerpo}\n\n${url}\n\n${pie}\n\nAISC Madrid`,
    html: `<!doctype html>
<html lang="es"><body style="margin:0;padding:40px 24px;background-color:#f3f0df;color:#2c1425;font-family:${serif};font-size:18px;line-height:28px;">
  <h1 style="margin:0 0 16px;font-size:34px;line-height:40px;font-weight:400;">${titulo}</h1>
  <p style="margin:0 0 24px;">${cuerpo}</p>
  <p style="margin:0 0 24px;"><a href="${url}" style="display:inline-block;padding:14px 24px;background-color:#7e3a6b;color:#f3f0df;text-decoration:none;">Ver mi solicitud</a></p>
  <p style="margin:0;font-size:15px;line-height:23px;color:#705f64;">${pie}</p>
</body></html>`,
  };
}
