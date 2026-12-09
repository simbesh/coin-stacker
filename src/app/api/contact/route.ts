import { isIP } from 'node:net'
import { NextResponse } from 'next/server'

const CONTACT_WINDOW_MS = 60_000
const CONTACT_REQUESTS_PER_IP = 3
const MAX_TRACKED_IPS = 10_000
const contactRequestsByIp = new Map<string, number>()
let contactWindowEndsAt = 0

interface ContactResponse {
    success: boolean
}

function checkContactRateLimit(forwarded: string | null): number {
    const now = Date.now()
    if (now >= contactWindowEndsAt) {
        contactRequestsByIp.clear()
        contactWindowEndsAt = now + CONTACT_WINDOW_MS
    }

    const address = forwarded?.trim().toLowerCase()
    const clientIp = address && isIP(address) ? address : 'unknown'
    const count = contactRequestsByIp.get(clientIp)
    if (
        (count ?? 0) >= CONTACT_REQUESTS_PER_IP ||
        (count === undefined && contactRequestsByIp.size >= MAX_TRACKED_IPS)
    ) {
        return Math.ceil((contactWindowEndsAt - now) / 1000)
    }

    contactRequestsByIp.set(clientIp, (count ?? 0) + 1)
    return 0
}

export async function POST(request: Request): Promise<NextResponse<ContactResponse>> {
    const forwarded = request.headers.get('x-forwarded-for')
    const retryAfter = checkContactRateLimit(forwarded)
    if (retryAfter > 0) {
        return NextResponse.json(
            { success: false },
            { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } },
        )
    }

    const userAgent = request.headers.get('user-agent')

    const { title, email, message } = await request.json()
    const options = '&parse_mode=HTML&disable_web_page_preview=true'
    const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_API}/sendMessage?chat_id=${process.env.TELEGRAM_CHAT_ID}${options}&text=`
    let text = `
<b>Title</b>: ${title}
<b>Email</b>: ${email}
<b>Message</b>: ${message}`

    if (forwarded?.includes('.')) {
        try {
            const url = `https://api.ipdata.co/${forwarded}?api-key=${process.env.IPDATA_CO_API_KEY}`
            const response = await fetch(url)
            const { ip, city, region, country_name, emoji_flag } = await response.json()
            text += `
${city} - ${region}
${emoji_flag} ${country_name}
<a href="https://tools.keycdn.com/geo?host=${ip}">Geolocation info - ${forwarded}</a>
UA: ${userAgent}`
        } catch (_e) {
            text += `
<b>IP</b>: ${forwarded}`
        }
    }
    const body = encodeURIComponent(text)
    await fetch(url + body)
    return NextResponse.json({ success: true })
}
