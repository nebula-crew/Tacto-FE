import { Text } from 'react-native';
import { router } from 'expo-router';
import { Button, Header, Screen, s } from '../components/ui';
import { InspectionReport } from '../components/inspection-report';
import { useInspection } from '../services/inspection-context';

export default function ResultScreen() {
  const { result, demo, photo } = useInspection();
  if (!result) return <Screen><Header /><Text style={s.title}>표시할 결과가 없어요</Text><Text style={s.text}>앱을 다시 열면 이전 결과는 보관되지 않아요.</Text><Button title="홈으로" onPress={() => router.replace('/home')} /></Screen>;
  return <Screen><InspectionReport key={result.id} result={result} demo={demo} photoUri={photo?.uri} /></Screen>;
}
