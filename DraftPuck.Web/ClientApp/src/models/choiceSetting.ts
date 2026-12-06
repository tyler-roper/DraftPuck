/** One option of a setting shown in a VChoiceList: a short word for its switch, and what choosing it means. */
export interface ChoiceOption<V extends string | number> {
  value: V
  /** One short word for the switch: "Off", "Mine", "All". */
  label: string
  /** What this choice means, shown under the setting's title. */
  summary: string
  /** The "off" choice: shown in a quiet grey when chosen, and the setting's row fades back. */
  off?: boolean
}

/** A setting shown in a VChoiceList: an icon, a title and its options. */
export interface ChoiceSetting<V extends string | number, K extends string = string> {
  key: K
  /** A uicons name (solid rounded). */
  icon: string
  title: string
  options: ChoiceOption<V>[]
}
