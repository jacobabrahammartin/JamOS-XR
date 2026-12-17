const MAX_BODY_BYTES = 12 * 1024;
const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 2000;
const TEMPLATE_ROUTE = 'jamosxr-contact';
const SUBJECT = 'New JAM OS XR Contact Message';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
        },
    });
}

function cleanSingleLine(value, maxLength) {
    return String(value ?? '')
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength);
}

function cleanMessage(value) {
    return String(value ?? '')
        .replace(/\u0000/g, '')
        .replace(/\r\n?/g, '\n')
        .slice(0, MAX_MESSAGE_LENGTH);
}

function validatePayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
        return { ok: false, code: 'invalid-payload', message: 'A contact message is required.' };

    // Quiet honeypot: automated submissions that fill hidden fields are accepted
    // without invoking the provider, so they gain no signal about the filter.
    if (String(payload.website ?? '').trim())
        return { ok: true, honeypot: true };

    const name = cleanSingleLine(payload.name, MAX_NAME_LENGTH);
    const email = cleanSingleLine(payload.email, MAX_EMAIL_LENGTH).toLowerCase();
    const message = cleanMessage(payload.message);

    if (!name)
        return { ok: false, code: 'invalid-name', message: 'Please enter your name.' };
    if (!EMAIL_PATTERN.test(email) || email.length > MAX_EMAIL_LENGTH)
        return { ok: false, code: 'invalid-email', message: 'Please enter a valid email address.' };
    if (!message.trim())
        return { ok: false, code: 'invalid-message', message: 'Please enter a message.' };

    return { ok: true, value: Object.freeze({ name, email, message }) };
}

function getEmailHandlerBase(request) {
    const configuredUrl = String(process.env.URL ?? '').trim();
    if (configuredUrl) {
        try {
            return new URL(configuredUrl).origin;
        }
        catch {
            // Fall through to the request origin supplied by Netlify.
        }
    }
    return new URL(request.url).origin;
}

export default async function contactEmail(request, context) {
    const requestId = String(context?.requestId ?? '');
    const contentType = String(request.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.startsWith('application/json'))
        return json(415, { ok: false, code: 'content-type-required', message: 'JSON content is required.', requestId });

    const declaredLength = Number(request.headers.get('content-length') ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES)
        return json(413, { ok: false, code: 'payload-too-large', message: 'The message is too large.', requestId });

    let raw = '';
    try {
        raw = await request.text();
    }
    catch {
        return json(400, { ok: false, code: 'payload-read-failed', message: 'The message could not be read.', requestId });
    }
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES)
        return json(413, { ok: false, code: 'payload-too-large', message: 'The message is too large.', requestId });

    let payload;
    try {
        payload = JSON.parse(raw);
    }
    catch {
        return json(400, { ok: false, code: 'invalid-json', message: 'The message payload is invalid.', requestId });
    }

    const validation = validatePayload(payload);
    if (!validation.ok)
        return json(422, { ...validation, requestId });
    if (validation.honeypot)
        return json(200, { ok: true, code: 'contact-email-accepted', message: 'Message sent.', requestId });

    const sender = cleanSingleLine(process.env.JAMOSXR_CONTACT_FROM, 254);
    const recipient = cleanSingleLine(process.env.JAMOSXR_CONTACT_RECIPIENT, 254);
    const emailSecret = String(process.env.NETLIFY_EMAILS_SECRET ?? '').trim();
    if (!sender || !recipient || !emailSecret) {
        console.error('[JAM OS XR Contact] Delivery configuration incomplete', { requestId });
        return json(503, {
            ok: false,
            code: 'delivery-not-configured',
            message: 'Secure delivery is temporarily unavailable. Your draft is still here.',
            requestId,
        });
    }

    const { name, email, message } = validation.value;
    const emailHandlerUrl = `${getEmailHandlerBase(request)}/.netlify/functions/emails/${TEMPLATE_ROUTE}`;
    let providerResponse;
    try {
        providerResponse = await fetch(emailHandlerUrl, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'netlify-emails-secret': emailSecret,
            },
            body: JSON.stringify({
                from: sender,
                to: recipient,
                subject: SUBJECT,
                parameters: {
                    name,
                    email,
                    message,
                    requestId,
                },
            }),
        });
    }
    catch (error) {
        console.error('[JAM OS XR Contact] Email handler request failed', { requestId, error: String(error) });
        return json(502, {
            ok: false,
            code: 'email-provider-unreachable',
            message: 'Secure delivery is temporarily unavailable. Your draft is still here.',
            requestId,
        });
    }

    if (!providerResponse.ok) {
        const providerStatus = Number(providerResponse.status) || 502;
        console.error('[JAM OS XR Contact] Email handler rejected message', { requestId, providerStatus });
        return json(502, {
            ok: false,
            code: 'email-provider-rejected',
            message: 'The mail provider could not accept the message. Your draft is still here.',
            requestId,
        });
    }

    return json(200, {
        ok: true,
        code: 'contact-email-delivered',
        message: 'Message sent.',
        requestId,
    });
}

export const config = {
    path: '/api/contact-email',
    method: 'POST',
    rateLimit: {
        action: 'rate_limit',
        aggregateBy: ['ip'],
        windowLimit: 5,
        windowSize: 60,
    },
};
