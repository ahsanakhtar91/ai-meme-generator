import { StatusBar } from 'expo-status-bar';
import { Drawer } from 'expo-router/drawer';
import ColorPalette from '../colors';
import ConversationDrawer from '../components/ConversationDrawer';
import { ConversationsProvider } from '../store/conversations';

export default function RootLayout() {
  return (
    <ConversationsProvider>
      <StatusBar style="light" />
      <Drawer
        drawerContent={(props) => <ConversationDrawer {...props} />}
        screenOptions={{
          // The chat screen draws its own header with history and new-chat buttons.
          headerShown: false,
          drawerType: 'front',
          drawerStyle: {
            width: 300,
            backgroundColor: ColorPalette.surface,
          },
          overlayColor: 'rgba(0, 0, 0, 0.55)',
          sceneStyle: { backgroundColor: ColorPalette.background },
        }}
      >
        <Drawer.Screen name="index" options={{ title: 'Meme Generator' }} />
      </Drawer>
    </ConversationsProvider>
  );
}
