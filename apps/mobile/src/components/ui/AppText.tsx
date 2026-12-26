import { Text, type TextProps } from 'react-native'
import { type, useTheme, type Theme, type TypeVariant } from '../../theme'

type Props = TextProps & {
  variant?: TypeVariant
  /** A theme role, not a hex. */
  color?: Exclude<keyof Theme, 'scene'>
}

/** The largest text the layouts are built for: buttons, tiles and rows hold it whole. Scripture grows as far as the phone asks. */
export const TEXT_CAP = 1.3

/** Plain text for the screens that bring their own styles. */
export const CappedText = (props: TextProps) => <Text maxFontSizeMultiplier={TEXT_CAP} {...props} />

/** The one text component: `variant` picks a type-scale entry, `color` a theme role. */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const theme = useTheme()
  return (
    <Text
      maxFontSizeMultiplier={variant === 'scripture' ? undefined : TEXT_CAP}
      {...rest}
      style={[type[variant], { color: theme[color] as string }, variant === 'label' && { textTransform: 'uppercase' }, style]}
    />
  )
}
