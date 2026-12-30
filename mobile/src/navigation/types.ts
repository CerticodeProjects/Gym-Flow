import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: { onboardingData?: any; generatedPlan?: any } | undefined;
  Onboarding: { googleUser?: any; googleToken?: string; autofill?: boolean } | undefined;
  Welcome: { googleUser?: any; googleToken?: string; generatedWorkout?: any } | undefined;
  ProfileSetup?: { token?: string; user?: any; isGoogleAuth?: boolean; isAppleAuth?: boolean; autofill?: boolean; fromSettings?: boolean } | undefined;
  ForcedPasswordReset: undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  DashboardTab: { profileSetupJustCompleted?: boolean } | undefined;
  CatalogTab: { initialTab?: 'custom' | 'personalized' } | undefined;
  ProgressTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  ProfileSetup?: { token?: string; user?: any; isGoogleAuth?: boolean; isAppleAuth?: boolean; autofill?: boolean; fromSettings?: boolean } | undefined;
  WorkoutDetail: { workoutId?: string; exercise?: any; routineId?: string };
  ScheduleScreen: undefined;
  NutritionScreen: { openManualEntry?: boolean } | undefined;
  BarcodeScannerScreen: { mode?: 'camera' | 'upload'; initialImageUri?: string; autoPickImage?: boolean } | undefined;
  AiFoodScannerScreen: undefined;
  WaterIntakeScreen: undefined;
  WaterHistoryScreen: undefined;
  AiCoachScreen: undefined;
  WorkoutSelectScreen: undefined;
  CustomWorkoutDetailScreen: { routineId: string };
  WorkoutHistoryScreen: undefined;
  AiWorkoutGenerateScreen: undefined;
  StreakScreen: undefined;
  ExerciseDetailScreen: { workout?: any } | undefined;
  AccountDetailsScreen: undefined;
};
