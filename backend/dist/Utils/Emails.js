"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const transporter = nodemailer_1.default.createTransport({
    host: '172.30.55.74',
    port: 25,
    secure: false,
    tls: { rejectUnauthorized: false },
    logger: false,
    debug: false,
});
async function sendEmail(asunto, app, to, mensaje //, adjuntoPath
) {
    const mailOptions = {
        from: `"${app}" <${app}@sewsus.com.mx>`,
        to: to,
        subject: asunto,
        html: mensaje,
        /*attachments: [
          {
            filename: 'reporte_proyectos.pdf',
            path: adjuntoPath,
          }
        ]*/
    };
    try {
        const info = await transporter.sendMail(mailOptions);
        console.log('📧 Correo enviado:', info.messageId);
    }
    catch (error) {
        console.error('❌ Error enviando correo:', error);
    }
}
//# sourceMappingURL=Emails.js.map