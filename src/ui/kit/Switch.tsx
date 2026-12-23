import { Switch as SubfloorSwitch, type SwitchProps } from '@subfloor/react'

/** A setting that is on or off, saved at once unless it is in a form: Subfloor's Switch (ADR 0007), coloured in `globals.scss`. */
export function Switch(props: SwitchProps) {
  return <SubfloorSwitch {...props} />
}
