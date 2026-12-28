import Constants, { ExecutionEnvironment } from 'expo-constants';

/** True inside the Expo Go app, which lacks some native pieces (like the background audio service). */
export const isExpoGo = (): boolean => Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
