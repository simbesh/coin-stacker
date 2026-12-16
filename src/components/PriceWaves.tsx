// Interpolate between two contours to draw a ribbon with a fine, dotted edge.
const strands = Array.from({ length: 77 }, (_, index) => index / 76)

export default function PriceWaves() {
    return (
        <div aria-hidden="true" className="price-waves">
            <svg fill="none" preserveAspectRatio="none" viewBox="0 0 1440 640">
                <title>Price waves</title>
                <defs>
                    <linearGradient id="ribbon">
                        <stop stopColor="var(--wave)" />
                        <stop offset=".15" stopColor="var(--brand)" />
                        <stop offset=".34" stopColor="var(--tone)" stopOpacity=".14" />
                        <stop offset=".66" stopColor="var(--tone)" stopOpacity=".14" />
                        <stop offset=".86" stopColor="var(--brand)" />
                        <stop offset="1" stopColor="var(--wave)" />
                    </linearGradient>
                </defs>
                <g stroke="url(#ribbon)">
                    {strands.map((t) => (
                        <path
                            d={`M-10 ${150 + 300 * t} C190 ${170 + 400 * t} 260 ${610 - 370 * t} 570 ${342 + 60 * t}
                            S890 ${400 + 150 * t} 1090 ${320 - 20 * t} S1310 ${90 + 340 * t} 1450 ${180 + 300 * t}`}
                            key={t}
                            opacity={0.1 + 0.45 * (1 - t) ** 3}
                            strokeDasharray={t < 0.32 ? undefined : '0.3 5'}
                            strokeLinecap="round"
                            strokeWidth={t < 0.32 ? 0.85 : 1.5}
                        />
                    ))}
                    {strands.map((t) => (
                        <path
                            d={`M-10 ${350 + 200 * t} Q180 ${100 + 330 * t} 470 ${490 - 200 * t}
                                T950 400 Q1220 ${160 + 430 * t} 1450 ${370 - 220 * t}`}
                            key={t}
                            opacity={0.09 + 0.26 * t ** 4}
                            strokeDasharray="0.2 5"
                            strokeLinecap="round"
                            strokeWidth={1.6}
                        />
                    ))}
                </g>
            </svg>
        </div>
    )
}
