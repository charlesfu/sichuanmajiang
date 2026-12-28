const NICKNAME_KEY = 'scmj_nickname';
const SOUND_MUTE_KEY = 'scmj_muted';
const TAB_TOKEN_KEY = 'scmj_tab_player_token';
const ACTIVE_ROOM_KEY = 'scmj_active_room';
const ROOM_PWD_PREFIX = 'scmj_room_pwd_';

const DEFAULT_SICHUAN_NAMES = [
  '宽窄雀神',
  '锦里幺妹',
  '茶馆老辈子',
  '春熙路杠王',
  '望江楼清一色',
  '九眼桥自摸王',
  '峨眉金顶胡',
  '自贡红中侠',
];

function randomId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `tk_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export function getPlayerToken(): string {
  let token = sessionStorage.getItem(TAB_TOKEN_KEY);
  if (!token) {
    token = randomId();
    sessionStorage.setItem(TAB_TOKEN_KEY, token);
  }
  return token;
}

export function getSavedNickname(): string {
  const saved = localStorage.getItem(NICKNAME_KEY);
  if (saved && saved.trim()) return saved.trim();
  const pick = DEFAULT_SICHUAN_NAMES[Math.floor(Math.random() * DEFAULT_SICHUAN_NAMES.length)];
  const suffix = Math.floor(10 + Math.random() * 89);
  const generated = `${pick}${suffix}`;
  localStorage.setItem(NICKNAME_KEY, generated);
  return generated;
}

export function saveNickname(name: string): void {
  const trimmed = name.trim();
  if (trimmed) {
    localStorage.setItem(NICKNAME_KEY, trimmed.slice(0, 14));
  }
}

export function getActiveRoomSession(): string | null {
  return sessionStorage.getItem(ACTIVE_ROOM_KEY);
}

export function setActiveRoomSession(roomId: string | null): void {
  if (roomId) {
    sessionStorage.setItem(ACTIVE_ROOM_KEY, roomId);
  } else {
    sessionStorage.removeItem(ACTIVE_ROOM_KEY);
  }
}

export function saveRoomPasswordPlain(roomId: string, password: string): void {
  if (password.trim()) {
    sessionStorage.setItem(`${ROOM_PWD_PREFIX}${roomId}`, password.trim());
  } else {
    sessionStorage.removeItem(`${ROOM_PWD_PREFIX}${roomId}`);
  }
}

export function getSavedRoomPasswordPlain(roomId: string): string {
  return sessionStorage.getItem(`${ROOM_PWD_PREFIX}${roomId}`) || '';
}

export function isSoundMuted(): boolean {
  return localStorage.getItem(SOUND_MUTE_KEY) === '1';
}

export function setSoundMuted(muted: boolean): void {
  localStorage.setItem(SOUND_MUTE_KEY, muted ? '1' : '0');
}
