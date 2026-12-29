import { Pressable, Text } from 'react-native';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export function ActionButton({ label, onPress, disabled = false }: ActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        alignItems: 'center',
        backgroundColor: disabled ? '#334047' : '#167A5B',
        borderRadius: 9,
        padding: 12,
      }}
    >
      <Text style={{ color: '#F4F7F8', fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}
