import React, { useState, useEffect, useCallback } from 'react';
import {
  ActionChoice,
  ChatMessagePayload,
  ClientRoomState,
  GameEffectPayload,
  RuleConfig,
  SICHUAN_QUICK_CHATS,
  TileCode,
  TileSuit,
} from '@scmj/shared';
import { HomeLobby } from './pages/HomeLobby';
import { RoomView } from './pages/RoomView';
import { socketService } from './utils/socketClient';
import { soundEngine } from './utils/soundEngine';
import {
  getActiveRoomSession,
  getPlayerToken,
  getSavedNickname,
  getSavedRoomPasswordPlain,
  saveNickname,
  saveRoomPasswordPlain,
  setActiveRoomSession,
} from './utils/identity';
import {
  TableSkinId,
  UIStyleId,
  getSavedAvatarIndex,
  getSavedTableSkin,
  getSavedUIStyle,
  saveAvatarIndex,
  saveTableSkin,
  saveUIStyle,
} from './utils/themeSkins';

export const App: React.FC = () => {
  const [nickname, setNickname] = useState<string>(() => getSavedNickname());
  const [avatarIdx, setAvatarIdx] = useState<number>(() => getSavedAvatarIndex());
  const [uiStyle, setUiStyle] = useState<UIStyleId>(() => getSavedUIStyle());
  const [skin, setSkin] = useState<TableSkinId>(() => getSavedTableSkin());
  const [playerToken] = useState<string>(() => getPlayerToken());
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeEffects, setActiveEffects] = useState<GameEffectPayload[]>([]);
  const [seatChats, setSeatChats] = useState<Record<number, ChatMessagePayload>>({});

  const urlRoomId = new URLSearchParams(window.location.search).get('room') || '';

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', skin);
  }, [skin]);

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-style', uiStyle);
  }, [uiStyle]);

  const handleChangeUIStyle = (nextStyle: UIStyleId) => {
    setUiStyle(nextStyle);
    saveUIStyle(nextStyle);
  };

  const handleChangeSkin = (nextSkin: TableSkinId) => {
    setSkin(nextSkin);
    saveTableSkin(nextSkin);
  };

  const handleCycleAvatar = () => {
    const next = (avatarIdx + 1) % 5;
    setAvatarIdx(next);
    saveAvatarIndex(next);
  };

  const handleNicknameChange = (next: string) => {
    setNickname(next);
    saveNickname(next);
  };

  useEffect(() => {
    const sock = socketService.socket;

    const onRoomState = (state: ClientRoomState) => {
      setRoomState(state);
      setActiveRoomSession(state.roomId);
      setErrorMsg(null);
    };

    const onGameEffect = (effect: GameEffectPayload) => {
      soundEngine.playGameEffect(effect);
      setActiveEffects((prev) => [...prev, effect]);
      setTimeout(() => {
        setActiveEffects((prev) => prev.filter((e) => e !== effect));
      }, 1750);
    };

    const onChatMessage = (msg: ChatMessagePayload) => {
      setSeatChats((prev) => ({ ...prev, [msg.seatIndex]: msg }));
      if (msg.presetId) {
        const preset = SICHUAN_QUICK_CHATS.find((p) => p.id === msg.presetId);
        if (preset) soundEngine.speakSichuan(preset.voiceText);
      } else if (msg.text) {
        soundEngine.playSelect();
      }
      setTimeout(() => {
        setSeatChats((prev) => {
          if (prev[msg.seatIndex]?.id === msg.id) {
            const copy = { ...prev };
            delete copy[msg.seatIndex];
            return copy;
          }
          return prev;
        });
      }, 4200);
    };

    const onConnect = () => {
      const savedRoomId = getActiveRoomSession();
      if (savedRoomId) {
        const savedPwd = getSavedRoomPasswordPlain(savedRoomId);
        socketService
          .emitWithAck('room:join', {
            roomId: savedRoomId,
            password: savedPwd,
            nickname: getSavedNickname(),
            playerToken,
          })
          .then((res) => {
            if (!res.ok) {
              setActiveRoomSession(null);
            }
          });
      }
    };

    sock.on('room:state', onRoomState);
    sock.on('game:effect', onGameEffect);
    sock.on('chat:message', onChatMessage);
    sock.on('connect', onConnect);

    if (sock.connected) {
      onConnect();
    }

    return () => {
      sock.off('room:state', onRoomState);
      sock.off('game:effect', onGameEffect);
      sock.off('chat:message', onChatMessage);
      sock.off('connect', onConnect);
    };
  }, [playerToken]);

  const handleCreateRoom = useCallback(
    async (rules: RuleConfig, password: string) => {
      setBusy(true);
      setErrorMsg(null);
      const finalName = nickname.trim() || '川麻雀友';
      saveNickname(finalName);

      const res = await socketService.emitWithAck('room:create', {
        nickname: finalName,
        playerToken,
        password: password.trim(),
        rules,
      });
      setBusy(false);

      if (!res.ok || !res.roomId) {
        setErrorMsg(res.error || '创建房间失败');
        return;
      }

      saveRoomPasswordPlain(res.roomId, password);
      setActiveRoomSession(res.roomId);
      window.history.replaceState({}, '', `/?room=${res.roomId}`);
    },
    [nickname, playerToken]
  );

  const handleJoinRoom = useCallback(
    async (roomId: string, password: string) => {
      setBusy(true);
      setErrorMsg(null);
      const finalName = nickname.trim() || '川麻雀友';
      saveNickname(finalName);

      const res = await socketService.emitWithAck('room:join', {
        roomId: roomId.trim(),
        password: password.trim(),
        nickname: finalName,
        playerToken,
      });
      setBusy(false);

      if (!res.ok || !res.roomId) {
        setErrorMsg(res.error || '加入房间失败');
        return;
      }

      saveRoomPasswordPlain(res.roomId, password);
      setActiveRoomSession(res.roomId);
      window.history.replaceState({}, '', `/?room=${res.roomId}`);
    },
    [nickname, playerToken]
  );

  const handleLeaveRoom = async () => {
    await socketService.emitWithAck('room:leave', {});
    setActiveRoomSession(null);
    setRoomState(null);
    window.history.replaceState({}, '', '/');
  };

  if (!roomState) {
    return (
      <HomeLobby
        nickname={nickname}
        onNicknameChange={handleNicknameChange}
        avatarIdx={avatarIdx}
        onCycleAvatar={handleCycleAvatar}
        uiStyle={uiStyle}
        onChangeUIStyle={handleChangeUIStyle}
        skin={skin}
        onChangeSkin={handleChangeSkin}
        initialJoinRoomId={urlRoomId}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        busy={busy}
        errorMsg={errorMsg}
      />
    );
  }

  return (
    <RoomView
      room={roomState}
      myAvatarIdx={avatarIdx}
      uiStyle={uiStyle}
      onChangeUIStyle={handleChangeUIStyle}
      skin={skin}
      onChangeSkin={handleChangeSkin}
      plainPassword={getSavedRoomPasswordPlain(roomState.roomId)}
      activeEffects={activeEffects}
      seatChats={seatChats}
      onLeaveRoom={handleLeaveRoom}
      onUpdateRules={async (rules) => {
        const res = await socketService.emitWithAck('room:update_rules', { rules });
        if (!res.ok && res.error) alert(res.error);
      }}
      onAddBot={async (seatIndex) => {
        await socketService.emitWithAck('room:add_bot', { seatIndex });
      }}
      onRemoveBot={async (seatIndex) => {
        await socketService.emitWithAck('room:remove_bot', { seatIndex });
      }}
      onStartGame={async (autoFillBots) => {
        const res = await socketService.emitWithAck('room:start', { autoFillBots });
        if (!res.ok && res.error) alert(res.error);
      }}
      onReadyNextRound={async () => {
        await socketService.emitWithAck('room:ready', { ready: true });
      }}
      onHostEndMatch={async () => {
        await socketService.emitWithAck('room:end_match', {});
      }}
      onHostRestartMatch={async () => {
        await socketService.emitWithAck('room:restart_match', {});
      }}
      onSwapThree={async (tiles) => {
        const res = await socketService.emitWithAck('game:swap_three', { tiles });
        if (!res.ok && res.error) alert(res.error);
      }}
      onDingQue={async (suit: TileSuit) => {
        const res = await socketService.emitWithAck('game:ding_que', { suit });
        if (!res.ok && res.error) alert(res.error);
      }}
      onDiscard={async (tile) => {
        await socketService.emitWithAck('game:discard', { tile });
      }}
      onAction={async (action: ActionChoice, gangTile?: TileCode) => {
        await socketService.emitWithAck('game:action', { action, gangTile });
      }}
      onToggleTrustee={async (trustee) => {
        await socketService.emitWithAck('game:toggle_trustee', { trustee });
      }}
      onSendChat={(payload) => {
        socketService.socket.emit('chat:send', payload);
      }}
    />
  );
};
