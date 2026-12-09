// @ts-expect-error -- Bun supplies this module at test runtime; the project does not install Bun's global type package.
import { expect, spyOn, test } from 'bun:test'
import { POST } from './route'

function submitFeedback(ip: string, body = JSON.stringify({ title: '', email: '', message: 'Test feedback' })) {
    return POST(
        new Request('http://localhost/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
            body,
        }),
    )
}

test('limits contact requests per IP before reading the body or calling Telegram', async () => {
    const startedAt = Date.now()
    const now = spyOn(Date, 'now').mockReturnValue(startedAt)
    const sendMessage = spyOn(globalThis, 'fetch').mockImplementation(async () => new Response())

    try {
        const ip = '2001:db8::1'
        const allowed = await Promise.all(Array.from({ length: 3 }, () => submitFeedback(ip)))
        expect(allowed.map(({ status }) => status)).toEqual([200, 200, 200])

        now.mockReturnValue(startedAt + 10_500)
        const limited = await submitFeedback(ip, 'invalid JSON')
        expect(limited.status).toBe(429)
        expect(limited.headers.get('Retry-After')).toBe('50')
        expect(limited.headers.get('Cache-Control')).toBe('no-store')
        expect(await limited.json()).toEqual({ success: false })
        expect(sendMessage).toHaveBeenCalledTimes(3)

        expect((await submitFeedback('2001:db8::2')).status).toBe(200)

        now.mockReturnValue(startedAt + 60_000)
        expect((await submitFeedback(ip)).status).toBe(200)
        expect(sendMessage).toHaveBeenCalledTimes(5)
    } finally {
        sendMessage.mockRestore()
        now.mockRestore()
    }
})
