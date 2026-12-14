const nodemailer = require('nodemailer');

function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      !process.env.SMTP_USER.startsWith('your_')
  );
}

async function sendEmail({ to, subject, text, html }) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Email:DryRun] To: ${to} | Subject: ${subject}`);
    }
    return { delivered: false, dryRun: true };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || 'PawStock <noreply@pawstock.lk>',
    to,
    subject,
    text,
    html,
  });

  return { delivered: true, messageId: info.messageId };
}

module.exports = { sendEmail, isEmailConfigured };
