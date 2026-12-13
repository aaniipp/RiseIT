// Email notifications for form submissions.
//
// For every saved submission:
//   1. the RiseIT team gets an email with all the answers (Reply goes to the applicant)
//   2. the applicant gets a short "we've received it" confirmation
//
// Configure with the EMAIL_* variables in .env (see .env.example). If they are
// missing, emails are skipped and submissions are still saved.

const nodemailer = require('nodemailer');

const FORM_NAMES = {
    'mentee-application': 'mentee application',
    'associate-application': 'associate application',
    'mentor-application': 'mentor request',
    'partnership-inquiry': 'partnership inquiry',
    'risetalk-registration': 'RiseTalk registration',
    'contact-message': 'contact message'
};

const PLACEHOLDER_VALUES = new Set(['', 'your_email@gmail.com', 'your_app_password']);

function readConfig() {
    const env = process.env;
    const user = (env.EMAIL_USER || '').trim();
    const pass = env.EMAIL_PASS || '';
    const host = (env.EMAIL_HOST || '').trim();
    const port = Number(env.EMAIL_PORT) || 587;

    if (!host || PLACEHOLDER_VALUES.has(user) || PLACEHOLDER_VALUES.has(pass)) {
        return null;
    }

    return {
        host,
        port,
        secure: env.EMAIL_SECURE ? env.EMAIL_SECURE === 'true' : port === 465,
        user,
        pass,
        from: (env.EMAIL_FROM || '').trim() || `RiseIT Consulting <${user}>`,
        notifyTo: (env.NOTIFY_EMAIL || '').trim() || user,
        sendConfirmations: env.SEND_CONFIRMATION_EMAILS !== 'false',
        // Only for local testing against a server with a self-signed certificate
        allowSelfSigned: env.EMAIL_ALLOW_SELF_SIGNED === 'true'
    };
}

const config = readConfig();
let transporter = null;

function getTransporter() {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: { user: config.user, pass: config.pass },
            tls: config.allowSelfSigned ? { rejectUnauthorized: false } : undefined,
            // Never let message content pull in local files or URLs
            disableFileAccess: true,
            disableUrlAccess: true
        });
    }
    return transporter;
}

function describeStatus() {
    if (!config) return 'off (set EMAIL_HOST, EMAIL_USER and EMAIL_PASS in .env to turn on)';
    return `on: notifications to ${config.notifyTo}` +
        (config.sendConfirmations ? ', confirmations to applicants' : ', applicant confirmations off');
}

// A single, plain address only. Anything else is ignored rather than "fixed".
function cleanEmail(value) {
    const email = String(value || '').trim();
    if (email.length > 254) return null;
    return /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[^\s@<>()[\]",;:\\]+$/.test(email) ? email : null;
}

function oneLine(value, max = 80) {
    return String(value || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

// firstName -> "First name", linkedinUrl -> "Linkedin url"
function labelFor(key) {
    const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

function personName(data) {
    const full = [data.firstName, data.lastName].filter(Boolean).join(' ');
    return oneLine(full || data.fullName || data.contactPerson || data.organizationName || '');
}

function teamEmail(formType, data, receivedAt) {
    const formName = FORM_NAMES[formType] || formType;
    const name = personName(data);
    const rows = Object.entries(data).filter(([, v]) => String(v).trim() !== '');

    const text = [
        `New ${formName} from the RiseIT website.`,
        '',
        ...rows.map(([k, v]) => `${labelFor(k)}: ${v}`),
        '',
        `Received: ${receivedAt}`
    ].join('\n');

    const html = `
        <p>New ${escapeHtml(formName)} from the RiseIT website.</p>
        <table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
            ${rows.map(([k, v]) => `
            <tr>
                <td style="vertical-align:top;color:#555;white-space:nowrap"><strong>${escapeHtml(labelFor(k))}</strong></td>
                <td style="white-space:pre-wrap">${escapeHtml(v)}</td>
            </tr>`).join('')}
        </table>
        <p style="color:#888;font-size:12px">Received: ${escapeHtml(receivedAt)}</p>`;

    return {
        subject: `New ${formName}${name ? ': ' + name : ''}`,
        text,
        html
    };
}

function confirmationEmail(formType, data) {
    const formName = FORM_NAMES[formType] || 'submission';
    const firstName = oneLine(data.firstName || data.fullName || data.contactPerson || '', 40).split(' ')[0];

    const text = [
        `Hi${firstName ? ' ' + firstName : ''},`,
        '',
        `Thank you — we've received your ${formName}.`,
        ...(formType === 'mentee-application'
            ? ['Next, we\'ll invite you to an interview. Results are announced within 2 weeks of your interview.']
            : formType === 'risetalk-registration'
                ? ['We\'ll email you the session details before the event.']
                : formType === 'partnership-inquiry'
                    ? ['We reply to partnership inquiries within 1 week.']
                    : formType === 'contact-message'
                        ? ['We reply within 1 week.']
                        : []),
        'We\'ll reply to this email address.',
        '',
        'RiseIT Consulting',
        'Instagram: https://www.instagram.com/riseit.consulting/'
    ].join('\n');

    return {
        subject: `We've received your ${formName} — RiseIT Consulting`,
        text
    };
}

// Never throws: a failed email must not undo a saved submission.
async function sendSubmissionEmails(formType, data, receivedAt) {
    if (!config) return { team: 'skipped', applicant: 'skipped' };

    const result = { team: 'skipped', applicant: 'skipped' };
    const applicantEmail = cleanEmail(data.email);
    const mail = getTransporter();

    try {
        const team = teamEmail(formType, data, receivedAt);
        await mail.sendMail({
            from: config.from,
            to: config.notifyTo,
            replyTo: applicantEmail || undefined,
            subject: team.subject,
            text: team.text,
            html: team.html
        });
        result.team = 'sent';
    } catch (error) {
        result.team = 'failed';
        console.error(`✉️  Team notification for ${formType} failed:`, error.message);
    }

    if (config.sendConfirmations && applicantEmail) {
        try {
            const confirmation = confirmationEmail(formType, data);
            await mail.sendMail({
                from: config.from,
                to: applicantEmail,
                replyTo: config.notifyTo,
                subject: confirmation.subject,
                text: confirmation.text
            });
            result.applicant = 'sent';
        } catch (error) {
            result.applicant = 'failed';
            console.error(`✉️  Confirmation email for ${formType} failed:`, error.message);
        }
    }

    console.log(`✉️  ${formType}: team ${result.team}, applicant ${result.applicant}`);
    return result;
}

module.exports = { sendSubmissionEmails, describeStatus };
