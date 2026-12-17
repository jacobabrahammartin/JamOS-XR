/**
 * PASS69.481 native Contact delivery client.
 *
 * The immersive client owns only visitor-authored payload data and a same-origin
 * request lifecycle. Recipient identity, sender identity, provider credentials,
 * and Netlify Emails authentication remain server-side.
 */
const DEFAULT_ENDPOINT = '/api/contact-email';
const DEFAULT_TIMEOUT_MS = 12000;
const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 2000;

function normalizePayload(payload = {}) {
    return Object.freeze({
        name: String(payload?.name ?? '').trim().slice(0, MAX_NAME_LENGTH),
        email: String(payload?.email ?? '').trim().slice(0, MAX_EMAIL_LENGTH),
        message: String(payload?.message ?? '').slice(0, MAX_MESSAGE_LENGTH),
        website: '',
    });
}

function normalizeServerResult(body, response) {
    const status = Number(response?.status) || 0;
    if (response?.ok === true && body?.ok === true) {
        return Object.freeze({
            ok: true,
            status: 'delivered',
            code: String(body?.code ?? 'contact-email-delivered'),
            message: String(body?.message ?? 'Message sent.'),
            requestId: String(body?.requestId ?? ''),
        });
    }
    const fallbackCode = status === 429
        ? 'rate-limited'
        : status >= 500
            ? 'delivery-unavailable'
            : 'delivery-rejected';
    const fallbackMessage = status === 429
        ? 'Too many messages were sent recently. Please try again shortly.'
        : status >= 500
            ? 'Secure delivery is temporarily unavailable. Your draft is still here.'
            : 'Message could not be delivered. Please review the fields and try again.';
    return Object.freeze({
        ok: false,
        status: status === 429 ? 'rate-limited' : status >= 500 ? 'failed' : 'rejected',
        code: String(body?.code ?? fallbackCode),
        message: String(body?.message ?? fallbackMessage),
        requestId: String(body?.requestId ?? ''),
    });
}

export class XRContactEmailDeliveryClient {
    constructor(options = {}) {
        this.endpoint = String(options.endpoint ?? DEFAULT_ENDPOINT) || DEFAULT_ENDPOINT;
        this.timeoutMs = Math.max(2000, Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS);
        this.fetchImpl = typeof options.fetchImpl === 'function'
            ? options.fetchImpl
            : typeof globalThis.fetch === 'function'
                ? globalThis.fetch.bind(globalThis)
                : null;
        this.activeController = null;
        this.mode = 'netlify-same-origin-function';
    }

    isConfigured() {
        return typeof this.fetchImpl === 'function' && this.endpoint.startsWith('/');
    }

    cancel(reason = 'delivery-cancelled') {
        const controller = this.activeController;
        this.activeController = null;
        if (!controller || controller.signal.aborted)
            return false;
        controller.abort(reason);
        return true;
    }

    async send(payload = {}) {
        if (!this.isConfigured()) {
            return Object.freeze({
                ok: false,
                status: 'failed',
                code: 'delivery-client-unavailable',
                message: 'Secure delivery is unavailable in this browser session.',
            });
        }

        this.cancel('superseded-contact-email-request');
        const controller = new AbortController();
        this.activeController = controller;
        const timeoutId = globalThis.setTimeout(() => {
            if (!controller.signal.aborted)
                controller.abort('contact-email-timeout');
        }, this.timeoutMs);

        try {
            const response = await this.fetchImpl(this.endpoint, {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                redirect: 'error',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify(normalizePayload(payload)),
                signal: controller.signal,
            });
            let body = null;
            try {
                body = await response.json();
            }
            catch {
                body = null;
            }
            return normalizeServerResult(body, response);
        }
        catch (error) {
            const aborted = controller.signal.aborted || error?.name === 'AbortError';
            return Object.freeze({
                ok: false,
                status: aborted ? 'cancelled' : 'failed',
                code: aborted ? 'delivery-cancelled' : 'delivery-network-error',
                message: aborted
                    ? 'Delivery was cancelled. Your draft is still here.'
                    : 'Secure delivery could not reach the server. Your draft is still here.',
            });
        }
        finally {
            globalThis.clearTimeout(timeoutId);
            if (this.activeController === controller)
                this.activeController = null;
        }
    }

    getDiagnostics() {
        return Object.freeze({
            owner: 'XRContactEmailDeliveryClient',
            configured: this.isConfigured(),
            mode: this.mode,
            endpoint: this.endpoint,
            timeoutMs: this.timeoutMs,
            requestActive: !!this.activeController,
            browserHandoff: false,
            clientRecipientAuthority: false,
            clientSenderAuthority: false,
            clientProviderSecretAuthority: false,
        });
    }
}
