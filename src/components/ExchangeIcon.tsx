'use client'

import Image from 'next/image'
import { type HTMLAttributes, useState } from 'react'
import { EXCHANGE_LOGO_BACKGROUNDS, getExchangeLogo } from '@/exchange-config'
import { cn, formatExchangeName } from '@/lib/utils'

interface ExchangeIconProps extends HTMLAttributes<HTMLDivElement> {
    exchange: string
    hideLabelMobile?: boolean
    imageClassName?: string
    isLoading?: boolean
    labelClassName?: string
    withLabel?: boolean
}

const ExchangeIcon = ({
    exchange,
    withLabel,
    className,
    labelClassName,
    imageClassName,
    isLoading,
    hideLabelMobile = false,
    ...props
}: ExchangeIconProps) => {
    const [failedSrc, setFailedSrc] = useState<string>()
    const src = getExchangeLogo(exchange)
    const logoBackground = EXCHANGE_LOGO_BACKGROUNDS[exchange.toLowerCase()]
    const invertColour = {
        'invert-0': ['swyftx'].includes(exchange),
    }
    return (
        <div className={cn('flex min-w-fit items-center gap-2', className)} {...props}>
            {!isLoading && failedSrc === src && (
                <span
                    aria-hidden="true"
                    className="grid size-5 place-items-center rounded-full bg-muted font-medium text-xs uppercase"
                >
                    {exchange[0]}
                </span>
            )}
            {!isLoading && failedSrc !== src && (
                <Image
                    alt={withLabel ? '' : formatExchangeName(exchange)}
                    className={cn(
                        'my-0.5 size-5 items-center rounded-sm',
                        logoBackground && 'p-[2px]',
                        invertColour,
                        imageClassName,
                    )}
                    height={20}
                    onError={() => setFailedSrc(src)}
                    src={src}
                    style={logoBackground ? { backgroundColor: logoBackground } : undefined}
                    unoptimized
                    width={20}
                />
            )}
            <span className={cn('w-fit', labelClassName, hideLabelMobile && 'hidden sm:block')}>
                {withLabel && formatExchangeName(exchange)}
            </span>
        </div>
    )
}

export default ExchangeIcon
