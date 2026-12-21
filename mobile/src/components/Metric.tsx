import { Text, View } from 'react-native';

export function Metric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View
      style={{
        flex: 1,
        minWidth: 148,
        backgroundColor: '#151C20',
        borderColor: '#2D3A40',
        borderWidth: 1,
        borderRadius: 12,
        padding: 12,
      }}
    >
      <Text style={{ color: '#A7B2B7', fontSize: 12 }}>{label}</Text>
      <Text style={{ color: accent ?? '#F4F7F8', fontSize: 22, fontWeight: '800', marginTop: 4 }}>
        {value}
      </Text>
    </View>
  );
}
