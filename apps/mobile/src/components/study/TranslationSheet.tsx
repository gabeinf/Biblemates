import { Pressable, View } from 'react-native'
import { TRANSLATIONS } from '../../constants/books'
import { useDesignScale } from '../../hooks/use-design-scale'
import { setLastTranslation, useTranslation } from '../../lib/reader-prefs'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'
import { Box, Slab, Txt } from '../quests/parts'
import { haptic } from '../ui/haptics'
import { DoneMark } from './icons'
import { BottomSheet } from './parts'

/** The one translation picker: behind the reader's chip and the profile sheet's Translation row. */
export function TranslationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const u = useDesignScale()
  const chosen = useTranslation()
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      height={222}
      label="Translation"
      testID="translation-sheet"
    >
      <Box x={16} y={24}>
        <Txt size={13} weight={700} color={qc.text}>
          Translation
        </Txt>
      </Box>
      <Box x={16} y={54} w={267} style={{ gap: 8 * u }} accessibilityRole="radiogroup">
        {TRANSLATIONS.map((t) => (
          <Pressable
            key={t.id}
            testID={`translation-${t.id}`}
            onPress={() => {
              haptic.tap()
              setLastTranslation(t.id)
              onClose()
            }}
            accessibilityRole="radio"
            accessibilityLabel={`${t.id.toUpperCase()}, ${t.name}`}
            accessibilityState={{ checked: chosen === t.id }}
          >
            <Slab
              w={267}
              h={42}
              radius={14}
              bg={qc.white}
              edge={chosen === t.id ? qc.gold : qc.cardEdge}
              lift={chosen === t.id ? 3 : 2}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10 * u,
                  paddingHorizontal: 14 * u,
                }}
              >
                <Txt size={11} weight={700} color={sc.indigo} style={{ minWidth: 30 * u }}>
                  {t.id.toUpperCase()}
                </Txt>
                <Txt size={10.5} weight={600} color={qc.text} style={{ flex: 1 }}>
                  {t.name}
                </Txt>
                {chosen === t.id && <DoneMark size={18 * u} />}
              </View>
            </Slab>
          </Pressable>
        ))}
      </Box>
    </BottomSheet>
  )
}
