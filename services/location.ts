import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { Coords } from '../types/inspection';

// 위치를 못 받은 이유. 화면에서 '권한을 허용하면 함께 저장돼요' 같은 안내를 고르는 데 쓴다.
export type LocationIssue = 'denied' | 'unavailable' | 'timeout';
export type LocationResult = { coords: Coords | null; issue?: LocationIssue };

// 사진 촬영 직후 현재 위치(위도·경도)를 한 번 받는다. 갤러리 사진에는 쓰지 않는다 (찍은 곳과 지금 위치가 다를 수 있음).
// 권한 거부·실내·시간 초과 등 어떤 이유로든 못 받으면 coords는 null — 위치 없이도 점검은 그대로 진행한다.
export async function locate(timeoutMs = 10000): Promise<LocationResult> {
  return Platform.OS === 'web' ? locateWeb(timeoutMs) : locateNative(timeoutMs);
}

export async function getCurrentCoords(timeoutMs = 10000): Promise<Coords | null> {
  return (await locate(timeoutMs)).coords;
}

// 웹: 브라우저 위치 API를 직접 부른다. expo-location의 웹 구현은 navigator.permissions가 없는 브라우저
// (iOS 일부 버전, 카카오톡 같은 앱 내 브라우저)에서 권한 창을 띄우지 않고 바로 실패해서 쓰지 않는다.
// getCurrentPosition을 부르면 브라우저가 알아서 권한 창을 띄운다 (HTTPS에서만).
function locateWeb(timeoutMs: number): Promise<LocationResult> {
  const geo = (globalThis as { navigator?: { geolocation?: Geolocation } }).navigator?.geolocation;
  if (!geo) return Promise.resolve({ coords: null, issue: 'unavailable' });
  return new Promise(resolve => {
    let done = false;
    const finish = (r: LocationResult) => { if (!done) { done = true; resolve(r); } };
    const timer = setTimeout(() => finish({ coords: null, issue: 'timeout' }), timeoutMs + 1000);  // 브라우저가 응답을 안 줄 때 대비
    try {
      geo.getCurrentPosition(
        p => { clearTimeout(timer); const coords = toCoords(p.coords.latitude, p.coords.longitude); finish(coords ? { coords } : { coords: null, issue: 'unavailable' }); },
        e => { clearTimeout(timer); finish({ coords: null, issue: e?.code === 1 ? 'denied' : e?.code === 3 ? 'timeout' : 'unavailable' }); },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 },
      );
    } catch { clearTimeout(timer); finish({ coords: null, issue: 'unavailable' }); }
  });
}

async function locateNative(timeoutMs: number): Promise<LocationResult> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return { coords: null, issue: 'denied' };
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>(resolve => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (!position) return { coords: null, issue: 'timeout' };
    const coords = toCoords(position.coords.latitude, position.coords.longitude);
    return coords ? { coords } : { coords: null, issue: 'unavailable' };
  } catch {
    return { coords: null, issue: 'unavailable' };
  }
}

// 서버 Location 검증(위도 ±90, 경도 ±180)과 같은 범위만 통과시킨다. 소수 6자리(약 10cm)면 충분하다.
export function toCoords(lat: unknown, lng: unknown): Coords | null {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

// 최대 waitMs만 기다린다. 점검 시작을 위치 때문에 오래 붙잡지 않기 위함.
export function settleWithin<T>(promise: Promise<T | null> | null, waitMs: number): Promise<T | null> {
  if (!promise) return Promise.resolve(null);
  return Promise.race([promise.catch(() => null), new Promise<null>(resolve => setTimeout(() => resolve(null), waitMs))]);
}
