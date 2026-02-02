const nodemailer = require('nodemailer');
const {convert} = require('html-to-text');


const sendMail = async ({ recipient, ccRecipient,emailText, emailBody, emailSubject, emailAttachments }) => {
  const transporter = nodemailer.createTransport({
    host:"leadingspark.com",
    port: process.env.EMAIL_PORT,
    //secure: false, // true for 465, false for other ports
    secureConnection: true,
    tls: {
      rejectUnauthorized: false
    },
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });

  const options = {
    from: `Trooute <${process.env.EMAIL_ADDRESS}>`,
    to: recipient,
    cc: ccRecipient,
    subject: emailSubject,
    html: emailBody,
    text: emailText,
    attachments: emailAttachments,
  };

  const info = await transporter.sendMail(options);
  console.info('Message sent to: ', info.messageId);
};

module.exports = { sendMail };
