import '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from './RootNavigator';
import type { TabParamList } from './TabNavigator';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList, TabParamList {}
  }
}

export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;
