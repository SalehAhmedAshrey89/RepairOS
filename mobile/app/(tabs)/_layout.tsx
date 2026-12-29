import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#151C20',
          borderTopColor: '#2D3A40',
          height: 72,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: '#43D9A3',
        tabBarInactiveTintColor: '#A7B2B7',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'نظرة عامة' }} />
      <Tabs.Screen name="tickets" options={{ title: 'التذاكر' }} />
      <Tabs.Screen name="risk" options={{ title: 'المخاطر' }} />
      <Tabs.Screen name="cases" options={{ title: 'Case Lab' }} />
      <Tabs.Screen name="board" options={{ title: 'ذكاء البورد' }} />
      <Tabs.Screen name="more" options={{ title: 'المزيد' }} />
    </Tabs>
  );
}
