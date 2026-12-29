import { Text, TextInput, View } from 'react-native';

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'phone-pad' | 'decimal-pad';
  multiline?: boolean;
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
}: FieldProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: '#A7B2B7', textAlign: 'right', fontWeight: '700' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#68777E"
        keyboardType={keyboardType}
        multiline={multiline}
        textAlign="right"
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          color: '#F4F7F8',
          backgroundColor: '#0B1014',
          borderColor: '#2D3A40',
          borderWidth: 1,
          borderRadius: 9,
          padding: 11,
          minHeight: multiline ? 88 : 44,
        }}
      />
    </View>
  );
}
