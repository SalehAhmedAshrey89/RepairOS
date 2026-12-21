import type { PropsWithChildren } from 'react';
import { View, type ViewProps } from 'react-native';

export function Panel({ children, style, ...props }: PropsWithChildren<ViewProps>) {
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: '#1B252A',
          borderColor: '#2D3A40',
          borderWidth: 1,
          borderRadius: 14,
          padding: 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
