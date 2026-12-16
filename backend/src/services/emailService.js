import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (env.smtpUser && env.smtpPass) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost || 'smtp.gmail.com',
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return transporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer) {
    if (env.nodeEnv !== 'test') {
      console.log(`[Email Fallback] To: ${to} | Subject: ${subject}`);
    }
    return { delivered: false, fallback: true };
  }
  const info = await mailer.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    html,
    text,
  });
  return { delivered: true, messageId: info.messageId };
};
