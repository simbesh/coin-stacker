import { useId } from 'react'
import { Switch } from './ui/switch'

interface LabeledSwitchProps {
    checked: boolean
    label: string
    onCheckedChange: (checked: boolean) => void
}

export function LabeledSwitch({ label, checked, onCheckedChange }: LabeledSwitchProps) {
    const id = useId()
    return (
        <label className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={id}>
            {label}
            <Switch checked={checked} id={id} onCheckedChange={onCheckedChange} size="sm" />
        </label>
    )
}
