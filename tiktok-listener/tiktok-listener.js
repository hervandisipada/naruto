import mqtt from 'mqtt';
import * as tiktokConnector from 'tiktok-live-connector';

/**
 * Konfigurasi Utama (ubah sesuai kebutuhan atau gunakan ENV / CLI flag):
 *   node tiktok-listener.js --user herzg1209 --room hervandisipada --cooldown 0 --require-follow true
 */
const DEFAULT_TIKTOK_USERNAME = 'herzg1209'; // Ganti dengan username TikTok yang sedang LIVE (tanpa @)
const DEFAULT_STREAM_KEY = 'hervandisipada'; // Harus sama dengan ?room= / ?key= di web
const DEFAULT_MQTT_BROKER = 'wss://broker.emqx.io:8084/mqtt';
const DEFAULT_COOLDOWN_SEC = 0;              // Cooldown default 0 detik untuk perintah MBG/FREE
const PREFER_UNIQUE_ID = false;              // false: tampilkan Nama TikTok (nickname) di antrean; tracking tetap pakai @username (uniqueId)
const DEFAULT_REQUIRE_FOLLOW = true;         // true: wajib follow host untuk MBG/FREE
const DEFAULT_MIN_LIKES = 0;                 // Permanen 0 (tidak wajib tap-tap/like untuk MBG/FREE)

// HargaC per 1x PIP sesuai announcement-overlay-landscape.html
// (SROBOT = 6x match PIP: SOLO 30C, TIM 60C; konversi ditangani oleh web saat viewer ketik SROBOT)
const MODE_VIP_COIN_PRICES = {
  solo: 5,
  tim: 10
};

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      i++;
    } else {
      args[key] = 'true';
    }
  }
  return args;
}

function parseBoolFlag(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(s)) return true;
  if (['false', '0', 'no', 'off'].includes(s)) return false;
  return fallback;
}

const cli = parseCliArgs(process.argv.slice(2));

const TIKTOK_USERNAME = String(cli.user || process.env.TIKTOK_USERNAME || DEFAULT_TIKTOK_USERNAME)
  .trim()
  .replace(/^@+/, '');
const TOP_GIFT_ALLOWED_HOSTS = new Set(['herzg1209', 'herz1209']);
const HOST_USERNAME_KEY = TIKTOK_USERNAME.toLowerCase();
const IS_TOP_GIFT_ALLOWED_HOST = TOP_GIFT_ALLOWED_HOSTS.has(HOST_USERNAME_KEY);
const STREAM_KEY = String(cli.room || process.env.KOTH_ROOM || DEFAULT_STREAM_KEY).trim() || 'hervandisipada';
const MQTT_BROKER = String(cli.broker || process.env.MQTT_BROKER || DEFAULT_MQTT_BROKER).trim();
const MQTT_STATE_TOPIC = `koth/naruto/${STREAM_KEY}`;
const MQTT_JOIN_TOPIC = `${MQTT_STATE_TOPIC}/tiktok-join`;
const rawCooldownSec = Number(cli.cooldown ?? process.env.JOIN_COOLDOWN_SEC ?? DEFAULT_COOLDOWN_SEC);
const COOLDOWN_SECONDS = Number.isFinite(rawCooldownSec) ? Math.max(0, rawCooldownSec) : DEFAULT_COOLDOWN_SEC;
const COOLDOWN_MS = COOLDOWN_SECONDS * 1000;
const REQUIRE_FOLLOW = parseBoolFlag(cli['require-follow'] ?? process.env.REQUIRE_FOLLOW, DEFAULT_REQUIRE_FOLLOW);
const MIN_LIKES_REQUIRED = 0; // Permanen 0: tidak wajib like/tap-tap
const RECONNECT_DELAY_MS = 12000;

if (!TIKTOK_USERNAME) {
  console.error('[ERROR] Username TikTok belum diisi. Gunakan --user <username> atau edit DEFAULT_TIKTOK_USERNAME.');
  process.exit(1);
}

// Kompatibel dengan tiktok-live-connector v2.x (ESM) dan v1.x (fallback)
const TikTokConnectionClass = tiktokConnector.TikTokLiveConnection || tiktokConnector.WebcastPushConnection;
const WebcastEvent = tiktokConnector.WebcastEvent || {};
const ControlEvent = tiktokConnector.ControlEvent || {};

const CHAT_EVENT = WebcastEvent.CHAT || 'chat';
const FOLLOW_EVENT = WebcastEvent.FOLLOW || 'follow';
const LIKE_EVENT = WebcastEvent.LIKE || 'like';
const GIFT_EVENT = WebcastEvent.GIFT || 'gift';
const MEMBER_EVENT = WebcastEvent.MEMBER || 'member';
const SOCIAL_EVENT = WebcastEvent.SOCIAL || 'social';
const FANS_CLUB_EVENT = WebcastEvent.FANS_CLUB || 'fansClub';
const SUPER_FAN_EVENT = WebcastEvent.SUPER_FAN || 'superFan';
const DISCONNECTED_EVENT = ControlEvent.DISCONNECTED || 'disconnected';
const STREAM_END_EVENT = ControlEvent.STREAM_END || 'streamEnd';
const ERROR_EVENT = ControlEvent.ERROR || 'error';

if (!TikTokConnectionClass) {
  console.error('[ERROR] Class koneksi dari tiktok-live-connector tidak ditemukan. Pastikan package terpasang dengan benar.');
  process.exit(1);
}

let currentGameMode = (String(cli.mode || process.env.KOTH_MODE || 'solo').toLowerCase() === 'tim') ? 'tim' : 'solo';
let latestStateData = null;

const userCooldowns = new Map();
const userLastFreeHadNoChar = new Map();
const userLastFreeChar = new Map();
const userLastFanCmdAt = new Map();
const sessionFollowers = new Map();
const sessionFanClubMembers = new Map();
const userLastUnfollowNotifAt = new Map();
const userLastFanLeaveNotifAt = new Map();
const userLikeCounts = new Map();
const userCoinBalances = new Map();

const FOLLOW_CHAT_SYNC_GRACE_MS = 60000;

function markSessionFollower(trackingId, confirmedInChat = false) {
  if (!trackingId) return;
  const now = Date.now();
  const existing = sessionFollowers.get(trackingId);
  if (existing) {
    if (confirmedInChat) {
      existing.confirmedInChat = true;
      existing.zeroStrikeCount = 0;
      existing.lastZeroAt = 0;
    }
    return;
  }
  sessionFollowers.set(trackingId, {
    followedAt: now,
    confirmedInChat: Boolean(confirmedInChat),
    zeroStrikeCount: 0,
    lastZeroAt: 0
  });
  trimMapSize(sessionFollowers, 10000);
}

function pruneExpiredCooldowns(now) {
  for (const [userKey, ts] of userCooldowns.entries()) {
    if (now - ts >= COOLDOWN_MS) {
      userCooldowns.delete(userKey);
      userLastFreeHadNoChar.delete(userKey);
      userLastFreeChar.delete(userKey);
    }
  }
}

function getTierLabelSimple(type) {
  if (type === 'SROBOT' || type === 'SB' || type === 'SROBOT++' || type === 'FAST' || type === 'VVIP') return 'SROBOT';
  if (type === 'VIP' || type === 'PIP') return 'PIP';
  return 'FREE';
}

function isPlayerInFreeQueueOrSavedFromState(trackingId, displayName) {
  const modeState = latestStateData?.[currentGameMode];
  if (!modeState || typeof modeState !== 'object') return false;
  const cleanId = String(trackingId || '').trim().replace(/^@+/, '').toLowerCase();
  const cleanNameLower = String(displayName || '').trim().toLowerCase();

  const matchesFreePlayer = (p) => {
    if (!p || getTierLabelSimple(p.type) !== 'FREE') return false;
    const pTiktokId = p.tiktokId ? String(p.tiktokId).trim().replace(/^@+/, '').toLowerCase() : '';
    if (cleanId && pTiktokId) return pTiktokId === cleanId;
    const pNameLower = p.name ? String(p.name).trim().toLowerCase() : '';
    if (pNameLower && pNameLower === cleanNameLower) return true;
    if (cleanId && pNameLower && pNameLower.replace(/^@+/, '') === cleanId) return true;
    return false;
  };

  if (Array.isArray(modeState.queue) && modeState.queue.some(matchesFreePlayer)) return true;
  if (Array.isArray(modeState.saved) && modeState.saved.some(matchesFreePlayer)) return true;
  if (Array.isArray(modeState.tempStorage) && modeState.tempStorage.some(matchesFreePlayer)) return true;
  return false;
}

function countGraphemes(text) {
  if (!text) return 0;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });
    let count = 0;
    for (const _ of segmenter.segment(text)) count++;
    return count;
  }
  return Array.from(text).length;
}

function sliceByGraphemes(text, maxLength) {
  if (!text || maxLength <= 0) return '';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });
    let out = '';
    let count = 0;
    for (const { segment } of segmenter.segment(text)) {
      if (count >= maxLength) break;
      out += segment;
      count++;
    }
    return out;
  }
  return Array.from(text).slice(0, maxLength).join('');
}

function cleanText(text, maxLength) {
  const cleaned = String(text || '')
    .replace(/[\u0000-\u001F\u007F-\u009F\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sliceByGraphemes(cleaned, maxLength);
}

const MAX_DISPLAY_NICKNAME_GRAPHEMES = 30;
const MAX_DISPLAY_NICKNAME_UNITS = 45;
const INVALID_TIKTOK_NAMES = new Set(['-', 'menunggu...', 'tba', 'kosong', 'user', 'unknown']);

function evaluateTikTokNickname(rawNickname) {
  const cleaned = cleanText(rawNickname, 200);
  if (!cleaned) return { ok: false, value: '', fallback: '' };
  if (INVALID_TIKTOK_NAMES.has(cleaned.toLowerCase())) {
    return { ok: false, value: '', fallback: '' };
  }
  const hasVisibleToken = /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(cleaned);
  if (!hasVisibleToken) return { ok: false, value: '', fallback: '' };
  const graphemeLen = countGraphemes(cleaned);
  if (graphemeLen > MAX_DISPLAY_NICKNAME_GRAPHEMES || cleaned.length > MAX_DISPLAY_NICKNAME_UNITS) {
    return { ok: false, value: '', fallback: sliceByGraphemes(cleaned, MAX_DISPLAY_NICKNAME_GRAPHEMES) };
  }
  return { ok: true, value: cleaned, fallback: cleaned };
}

let hasLoggedMissingUsernameWarn = false;

function extractUserIdentity(data) {
  const userObj = data?.user || data || {};
  const uniqueId = cleanText(
    userObj?.uniqueId ?? userObj?.displayId ?? userObj?.username ?? data?.uniqueId ?? data?.displayId ?? data?.username ?? '',
    60
  ).replace(/^@+/, '');
  const rawNickname = userObj?.nickname ?? data?.nickname ?? '';
  const nicknameEval = evaluateTikTokNickname(rawNickname);
  const nickname = nicknameEval.ok ? nicknameEval.value : '';
  const userId = cleanText(userObj?.userId ?? userObj?.id ?? data?.userId ?? '', 60);

  if (!uniqueId && !hasLoggedMissingUsernameWarn && (rawNickname || userId)) {
    hasLoggedMissingUsernameWarn = true;
    console.warn('[WARN] Field username (uniqueId/displayId) kosong pada event; fallback ke userId/nickname. Keys user:', Object.keys(userObj));
  }

  const displayName = PREFER_UNIQUE_ID
    ? (uniqueId || nickname || nicknameEval.fallback || (userId ? `user_${userId}` : ''))
    : (nickname || uniqueId || nicknameEval.fallback || (userId ? `user_${userId}` : ''));
  // Tracking konsisten memakai username (@uniqueId / displayId) seperti NIK, fallback uid:<userId> / nickname
  const trackingId = (uniqueId || (userId ? `uid:${userId}` : '') || nickname || nicknameEval.fallback).toLowerCase();
  const followInfo = (userObj?.followInfo && typeof userObj.followInfo === 'object')
    ? userObj.followInfo
    : ((data?.followInfo && typeof data.followInfo === 'object') ? data.followInfo : null);
  const rawFollowStatus = followInfo?.followStatus;
  const parsedFollowStatus = (
    rawFollowStatus !== undefined &&
    rawFollowStatus !== null &&
    rawFollowStatus !== '' &&
    typeof rawFollowStatus !== 'boolean'
  ) ? Number(rawFollowStatus) : NaN;
  const hasPopulatedFollowInfo = Boolean(
    followInfo && (
      parsedFollowStatus >= 1 ||
      Number(followInfo.followerCount) > 0 ||
      Number(followInfo.followingCount) > 0 ||
      (followInfo.pushStatus !== undefined && followInfo.pushStatus !== null && Number.isFinite(Number(followInfo.pushStatus)))
    )
  );
  const followStatus = Number.isFinite(parsedFollowStatus) && (parsedFollowStatus >= 1 || (parsedFollowStatus === 0 && hasPopulatedFollowInfo))
    ? parsedFollowStatus
    : NaN;
  return { uniqueId, nickname, userId, displayName, trackingId, followStatus, hasPopulatedFollowInfo };
}

function extractFanClubStatus(data, userObj) {
  const fc = userObj?.fansClub ?? userObj?.fansClubInfo ?? data?.fansClub ?? data?.fansClubInfo;
  const fcData = fc?.data ?? fc;
  const fcPrefer = fc?.preferData ?? {};
  const levelRaw = fcData?.level ?? fcData?.fansLevel ?? fc?.level ?? fc?.fansLevel ?? fcPrefer?.level ?? 0;
  const level = Number.isFinite(Number(levelRaw)) ? Number(levelRaw) : 0;
  const statusRaw = fcData?.fansClubStatus ?? fcData?.status ?? fc?.fansClubStatus ?? fc?.status;
  const status = statusRaw !== undefined && statusRaw !== null ? Number(statusRaw) : null;
  const clubName = cleanText(fcData?.fansName ?? fcData?.fansClubName ?? fcData?.clubName ?? fc?.clubName ?? '', 40);

  const badges = userObj?.badgeList ?? userObj?.badges ?? data?.badgeList ?? data?.badges;
  let badgeHasFanClub = false;
  let badgeFanLevel = 0;
  if (Array.isArray(badges)) {
    for (const b of badges) {
      if (!b || typeof b !== 'object') continue;
      const sceneType = Number(b.badgeSceneType ?? b.sceneType);
      const textPattern = String(b.text?.defaultPattern ?? b.text?.key ?? b.combine?.str ?? '').toLowerCase();
      const iconUri = String(b.icon?.uri ?? b.combine?.icon?.uri ?? b.image?.uri ?? '').toLowerCase();
      const isModOrGifter = textPattern.includes('moderator') || iconUri.includes('moderator');
      if (isModOrGifter) continue;
      const isFanBadge =
        sceneType === 8 ||
        sceneType === 10 ||
        iconUri.includes('fans') ||
        iconUri.includes('fan_club') ||
        iconUri.includes('heart_me') ||
        textPattern.includes('fans') ||
        textPattern.includes('fan_club');
      if (isFanBadge) {
        badgeHasFanClub = true;
        const bLvl = Number(b.privilegeLogExtra?.level ?? b.level ?? 0);
        if (Number.isFinite(bLvl) && bLvl > badgeFanLevel) badgeFanLevel = bLvl;
      }
    }
  }

  if (status === 0 && !badgeHasFanClub) {
    return { known: true, isMember: false, level: 0, clubName };
  }
  if (level > 0 || status === 1 || badgeHasFanClub || Boolean(clubName && status !== 0)) {
    return { known: true, isMember: true, level: Math.max(level, badgeFanLevel, 1), clubName };
  }
  if (fc !== undefined || Array.isArray(badges)) {
    return { known: true, isMember: false, level: 0, clubName: '' };
  }
  return { known: false, isMember: false, level: 0, clubName: '' };
}

function isUserFanClubMember(trackingId, fcInfo) {
  if (fcInfo && fcInfo.known) return fcInfo.isMember;
  return sessionFanClubMembers.get(trackingId) === true;
}

function trimMapSize(map, maxSize = 10000) {
  while (map.size > maxSize) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

function emitFanClubLeaveIfWasMember(trackingId, displayName, uniqueId) {
  const wasFan = sessionFanClubMembers.get(trackingId) === true;
  sessionFanClubMembers.set(trackingId, false);
  if (!wasFan || !displayName) return;

  const now = Date.now();
  const lastAt = userLastFanLeaveNotifAt.get(trackingId) || 0;
  if (now - lastAt < 60000) return;

  userLastFanLeaveNotifAt.set(trackingId, now);
  trimMapSize(userLastFanLeaveNotifAt, 5000);
  console.log(`[FAN KELUAR] ${displayName} (@${uniqueId || trackingId}) keluar / berhenti dari Fan Club`);
  publishJoinPayload({
    action: 'fan_club_leave',
    displayName,
    trackingId,
    char: '',
    tier: '',
    matches: 0
  });
}

function processUserStatusChanges(identity, data, { trustMissingFanBadge = false, checkUnfollow = false } = {}) {
  const { uniqueId, displayName, trackingId, followStatus, hasPopulatedFollowInfo } = identity;
  if (!trackingId) return { fcInfo: { known: false, isMember: false, level: 0 } };

  // 1. Follow / Unfollow host tracking
  if (Number.isFinite(followStatus)) {
    if (followStatus >= 1) {
      markSessionFollower(trackingId, checkUnfollow);
    } else if (followStatus === 0 && checkUnfollow && hasPopulatedFollowInfo) {
      const followerInfo = sessionFollowers.get(trackingId);
      if (followerInfo) {
        const now = Date.now();
        const inPostFollowGrace = !followerInfo.confirmedInChat && (now - followerInfo.followedAt) < FOLLOW_CHAT_SYNC_GRACE_MS;
        if (!inPostFollowGrace) {
          let confirmedUnfollow = Boolean(followerInfo.confirmedInChat);
          if (!confirmedUnfollow) {
            if (!followerInfo.lastZeroAt || (now - followerInfo.lastZeroAt) >= 3000) {
              followerInfo.zeroStrikeCount = (followerInfo.zeroStrikeCount || 0) + 1;
              followerInfo.lastZeroAt = now;
            }
            confirmedUnfollow = followerInfo.zeroStrikeCount >= 2;
          }

          if (confirmedUnfollow) {
            sessionFollowers.delete(trackingId);
            if (displayName) {
              const lastAt = userLastUnfollowNotifAt.get(trackingId) || 0;
              if (now - lastAt >= 60000) {
                userLastUnfollowNotifAt.set(trackingId, now);
                trimMapSize(userLastUnfollowNotifAt, 5000);
                console.log(`[UNFOLLOW] ${displayName} (@${uniqueId || trackingId}) berhenti mengikuti host`);
                publishJoinPayload({
                  action: 'user_unfollow',
                  displayName,
                  trackingId,
                  char: '',
                  tier: '',
                  matches: 0
                });
              }
            }
          }
        }
      }
    }
  }

  // 2. Fan Club join / leave tracking
  const userObj = data?.user || data || {};
  const fcInfo = extractFanClubStatus(data, userObj);
  if (fcInfo.known) {
    if (fcInfo.isMember) {
      sessionFanClubMembers.set(trackingId, true);
      trimMapSize(sessionFanClubMembers, 10000);
    } else if (trustMissingFanBadge || userObj?.fansClub !== undefined || data?.fansClub !== undefined) {
      emitFanClubLeaveIfWasMember(trackingId, displayName, uniqueId);
    }
  }

  return { fcInfo };
}

function handleFollowEvent(data) {
  const identity = extractUserIdentity(data);
  const { displayName, uniqueId, trackingId } = identity;
  if (!trackingId) return;
  const isNew = !sessionFollowers.has(trackingId);
  markSessionFollower(trackingId, false);
  if (isNew && displayName) {
    console.log(`[FOLLOW] ${displayName} (@${uniqueId || trackingId}) baru saja follow host`);
  }
  processUserStatusChanges(identity, data, { trustMissingFanBadge: false, checkUnfollow: false });
}

function handleSocialEvent(data) {
  const identity = extractUserIdentity(data);
  if (!identity.trackingId) return;
  const actionType = String(data?.displayType ?? data?.action ?? '').toLowerCase();
  const isFollowSocial = Number(data?.action) === 1 || (
    actionType.includes('follow') &&
    !actionType.includes('unfollow') &&
    !actionType.includes('share') &&
    !actionType.includes('guidance')
  );
  if (isFollowSocial) {
    markSessionFollower(identity.trackingId, false);
  }
  processUserStatusChanges(identity, data, { trustMissingFanBadge: false, checkUnfollow: false });
}

function handleMemberEvent(data) {
  const identity = extractUserIdentity(data);
  if (!identity.trackingId) return;
  processUserStatusChanges(identity, data, { trustMissingFanBadge: true, checkUnfollow: false });
}

function handleFansClubEvent(data) {
  const identity = extractUserIdentity(data);
  const { displayName, uniqueId, trackingId } = identity;
  if (!trackingId) return;
  const { fcInfo } = processUserStatusChanges(identity, data, { trustMissingFanBadge: true, checkUnfollow: false });
  const rawType = String(data?.type ?? data?.action ?? data?.displayType ?? '').toLowerCase();
  if (rawType.includes('leave') || rawType.includes('quit') || rawType.includes('exit')) {
    emitFanClubLeaveIfWasMember(trackingId, displayName, uniqueId);
    return;
  }
  if (!fcInfo.known || fcInfo.isMember) {
    sessionFanClubMembers.set(trackingId, true);
    trimMapSize(sessionFanClubMembers, 10000);
    if (displayName) {
      console.log(`[FAN] ${displayName} (@${uniqueId || trackingId}) tergabung / aktif di Fan Club`);
    }
  }
}

function handleLikeEvent(data) {
  const identity = extractUserIdentity(data);
  const { displayName, uniqueId, trackingId } = identity;
  if (!trackingId) return;
  processUserStatusChanges(identity, data, { trustMissingFanBadge: false });

  const rawDelta = Number(data?.likeCount ?? data?.count ?? 1);
  const delta = Number.isFinite(rawDelta) && rawDelta > 0 ? rawDelta : 1;
  const prevTotal = userLikeCounts.get(trackingId) || 0;
  const nextTotal = prevTotal + delta;
  userLikeCounts.set(trackingId, nextTotal);

  if (userLikeCounts.size > 10000) {
    const oldest = userLikeCounts.keys().next().value;
    userLikeCounts.delete(oldest);
  }

  if (MIN_LIKES_REQUIRED > 0 && prevTotal < MIN_LIKES_REQUIRED && nextTotal >= MIN_LIKES_REQUIRED && displayName) {
    console.log(`[LIKE OK] ${displayName} (@${uniqueId || trackingId}) mencapai ${nextTotal} like`);
  }
}

function isUserFollowingHost(trackingId, followStatus) {
  if (Number.isFinite(followStatus) && followStatus >= 1) return true;
  return sessionFollowers.has(trackingId);
}

function publishJoinPayload({ action, displayName, uniqueId, trackingId, char, tier, matches, extra, onPublished, onFailed }) {
  if (!mqttClient.connected) {
    console.warn(`[SKIP] MQTT belum terhubung, aksi ${action} untuk ${displayName} tidak terkirim.`);
    if (onFailed) onFailed();
    return;
  }

  const now = Date.now();
  const payload = {
    action,
    name: displayName,
    username: uniqueId || '',
    tiktokId: trackingId,
    host: HOST_USERNAME_KEY,
    char: char || '',
    tier,
    matches,
    ...(extra && typeof extra === 'object' ? extra : {}),
    ts: now,
    msgId: `${now}-${Math.random().toString(36).slice(2, 8)}`
  };

  mqttClient.publish(MQTT_JOIN_TOPIC, JSON.stringify(payload), { qos: 0, retain: false }, (err) => {
    if (err) {
      console.error(`[MQTT] Gagal kirim ${action} (${displayName}):`, err.message);
      if (onFailed) onFailed();
      return;
    }
    if (onPublished) onPublished(now);
  });
}

function handleGiftEvent(data) {
  const identity = extractUserIdentity(data);
  const { displayName, uniqueId, trackingId } = identity;
  if (!trackingId || !displayName) return;
  processUserStatusChanges(identity, data, { trustMissingFanBadge: false });

  const giftType = data?.giftDetails?.giftType ?? data?.gift?.type ?? data?.extendedGiftInfo?.type ?? data?.giftType;
  const repeatEnd = Boolean(data?.repeatEnd);
  if (giftType === 1 && !repeatEnd) {
    return;
  }

  const diamondCount = Number(
    data?.giftDetails?.diamondCount ??
    data?.giftDetails?.diamond_count ??
    data?.gift?.diamondCount ??
    data?.gift?.diamond_count ??
    data?.extendedGiftInfo?.diamond_count ??
    data?.diamondCount ??
    0
  );
  const repeatCount = Math.max(1, Number(data?.repeatCount ?? 1) || 1);
  const giftName = cleanText(
    data?.giftDetails?.giftName ??
    data?.gift?.name ??
    data?.extendedGiftInfo?.name ??
    data?.giftName ??
    'Gift',
    40
  ) || 'Gift';
  const totalCoins = Math.max(0, diamondCount) * repeatCount;
  if (giftName.toLowerCase().includes('heart me')) {
    sessionFanClubMembers.set(trackingId, true);
    trimMapSize(sessionFanClubMembers, 10000);
    console.log(`[HEART ME] ${displayName} (@${uniqueId || trackingId}) kirim ${repeatCount}x ${giftName} (Fan Club aktif)`);
  }
  if (totalCoins <= 0) return;

  const prevCoins = userCoinBalances.get(trackingId) || 0;
  const nextCoins = prevCoins + totalCoins;
  const vipPrice = MODE_VIP_COIN_PRICES[currentGameMode] || MODE_VIP_COIN_PRICES.solo;

  if (nextCoins < vipPrice) {
    userCoinBalances.set(trackingId, nextCoins);
    publishJoinPayload({
      action: 'gift_track',
      displayName,
      uniqueId,
      trackingId,
      char: '',
      tier: '',
      matches: 0,
      extra: {
        coins: totalCoins,
        giftName,
        repeatCount
      },
      onPublished: () => {
        console.log(
          IS_TOP_GIFT_ALLOWED_HOST
            ? `[GIFT TABUNG] ${displayName} (@${uniqueId || trackingId}) kirim ${repeatCount}x ${giftName} (+${totalCoins}C) -> Saldo: ${nextCoins}/${vipPrice}C (${currentGameMode.toUpperCase()})`
            : `[GIFT TABUNG] ${displayName} (@${uniqueId || trackingId}) kirim ${repeatCount}x ${giftName} (+${totalCoins}C) -> Saldo: ${nextCoins}/${vipPrice}C (Top Gift OFF untuk @${TIKTOK_USERNAME})`
        );
      }
    });
    return;
  }

  const vipMatches = Math.floor(nextCoins / vipPrice);
  const usedCoins = vipMatches * vipPrice;
  const remainingCoins = nextCoins - usedCoins;
  userCoinBalances.set(trackingId, remainingCoins);

  publishJoinPayload({
    action: 'gift_vip',
    displayName,
    uniqueId,
    trackingId,
    char: '',
    tier: 'vip',
    matches: vipMatches,
    extra: { coins: totalCoins, giftName, repeatCount },
    onPublished: () => {
      console.log(
        `[GIFT -> PIP] ${displayName} (@${uniqueId || trackingId}) kirim ${repeatCount}x ${giftName} (+${totalCoins}C) -> +${vipMatches} match PIP (sisa saldo: ${remainingCoins}C)`
      );
    },
    onFailed: () => {
      userCoinBalances.set(trackingId, (userCoinBalances.get(trackingId) || 0) + usedCoins);
    }
  });
}

const userLastMissingMbgAt = new Map();
const MISSING_MBG_NOTIF_COOLDOWN_MS = 8000;

const KNOWN_CHARACTER_LOOSE_SET = new Set([
  'asuma', 'asura', 'ashura', 'boruto', 'boruto alat ninja', 'boruto karma', 'boruto karma evolusi',
  'boruto ujian chuunin', 'boruto ujian chunin', 'boro', 'chiyo', 'chouji', 'choji', 'chouji boruto',
  'choji boruto', 'chouji kecil', 'choji kecil', 'danzo', 'darui', 'darui boruto', 'darui shippuden',
  'darui perang', 'darui raikage', 'raikage darui', 'darui semua', 'deidara', 'delta', 'gaara',
  'gaara boruto', 'gaara brt', 'gaara dewasa', 'gaara adult', 'gaara era boruto', 'kazekage gaara boruto',
  'gaara pomed', 'gara pomed', 'gara boruto', 'gaara kecil', 'gaara pertemuan lima kage',
  'gaara perang ninja', 'guy', 'guy perang ninja', 'guy perang', 'guy pds', 'guy 8 gate', 'guy 8 gates',
  'guy eight gates', 'guy gerbang 8', 'guy gerbang delapan', 'guy night guy', 'might guy pds',
  'might guy perang', 'might guy perang ninja', 'might guy 8 gate', 'gai pds', 'gai perang',
  'gai perang ninja', 'gai 8 gate', 'guy pdn', 'guy malam', 'guymalam', 'hagoromo', 'han', 'hanabi',
  'hanabi shippuden', 'hanzou', 'hanzo', 'hanzou salamander', 'hanzo salamander',
  'hanzou of the salamander', 'hashirama', 'hashirama edo tensei', 'hashirama edo', 'hashirama et',
  'hashirama edotensei', 'senju hashirama edo', 'hashirama senju edo', 'hokage 1 edo',
  'hokage pertama edo', 'hasindo', 'hasido', 'hashido', 'hashi edo', 'hasi edo', 'hidan', 'haku',
  'hinata', 'hinata boruto', 'hinata kecil', 'hiruzen', 'ino', 'ino boruto', 'ino kecil', 'indra',
  'iruka', 'isshiki', 'ishiki', 'itachi', 'jigen', 'jiraiya', 'jiroubou', 'jirobo', 'juugo', 'jugo',
  'kaguya', 'kabuto', 'kabuto jubah ular', 'kabuto petapa', 'kakashi', 'kakashi boruto',
  'kakashi dua sharingan', 'kakashi 2 sharingan', 'kakashi double sharingan', 'kakashi dual sharingan',
  'kakashi dms', 'kakashi susanoo', 'kakashi susano', 'kakashi double ms', 'kakashi dual ms',
  'kakashi kilat', 'kks kilat', 'kilat', 'kks dms', 'kakashi klt', 'kks klt', 'klt', 'kakashi kecil',
  'kakashi perang ninja', 'kankurou', 'kankuro', 'kankurou boruto', 'kankurou kecil', 'karin',
  'kawaki', 'kwk', 'kawaki biasa', 'kwk b', 'kawaki b', 'kwki', 'kwaki', 'kawaki normal', 'kwk biasa',
  'kwki biasa', 'kawaki bsa', 'kawakii', 'kawki', 'kawaki karma evolusi', 'kawaki karma', 'kwk karma',
  'kwki karma', 'kawaki ke', 'kiba', 'kiba boruto', 'kiba kecil', 'kiba pts', 'kiba kid',
  'kiba shippuden', 'kiba akamaru', 'kiba inuzuka', 'kiba semua', 'killer bee', 'killer bee samehada',
  'kimimaro', 'kinshiki', 'kisame', 'konan', 'konohamaru', 'konohamaru sarutobi', 'konohamaru boruto',
  'konohamaru kecil', 'konohamaru shippuden', 'konohamaru sensei', 'konohamru', 'kono hamaru',
  'kurenai', 'kushina', 'lee', 'lee boruto', 'lee kecil', 'lee shippuden', 'lee mabuk', 'lee drunken',
  'rock lee', 'rock lee boruto', 'rock lee shippuden', 'madara', 'madara uchiha', 'uchiha madara',
  'mdr', 'madra', 'madara biasa', 'madara normal', 'mdr biasa', 'madara nopas', 'madara no kipas',
  'mdr nopas', 'madra nopas', 'nopas', 'madara tanpa kipas', 'mdr no kipas', 'madra no kipas',
  'no kipas', 'tanpa kipas', 'mdr tanpa kipas', 'madra tanpa kipas', 'madara gak kipas',
  'madara gk kipas', 'madara ga kipas', 'madara tnp kipas', 'madara reinkarnasi', 'madara rein',
  'mdr rein', 'madra reinkarnasi', 'madra rein', 'mdr reinkarnasi', 'madara reinkanasi',
  'madra reinkanasi', 'madara reinkarnation', 'reinkarnasi', 'madara edo', 'madara edo tensei',
  'mdr edo', 'madra edo', 'mdr edo tensei', 'madra edo tensei', 'madara et', 'mdr et', 'madra et',
  'madara edotensei', 'madra edotensei', 'mdr edotensei', 'edo madara', 'madara edo biasa',
  'madara edo nopas', 'madara uchiha nopas', 'madara uchiha no kipas', 'madara uchiha reinkarnasi',
  'madara uchiha edo', 'madara uchiha edo tensei', 'madara petapa enam jalan',
  'madara edo tensei lepas', 'madara kipas', 'madara edo lepas', 'mdr kipas', 'madra kipas',
  'mdr edo lepas', 'madra edo lepas', 'mei', 'minato', 'minato edo tensei', 'minato edo',
  'minato et', 'minato edotensei', 'minato kcm', 'minato kurama', 'minato kyubi', 'minato jinchuriki',
  'minato chakra kurama', 'hokage 4 edo', 'namikaze minato edo', 'mindo', 'mnt edo', 'mnto edo',
  'mntdo', 'mifune', 'mitsuki', 'mitsuki sage', 'mitsuki sage mode', 'mitsuki boruto',
  'mitsuki ular', 'mtski', 'mizukage kedua', 'momoshiki', 'nagato', 'nanashi', 'naruto',
  'naruto bola berekor', 'naruto boruto', 'naruto kecil', 'naruto link kurama', 'naruto mode barion',
  'naruto baryon', 'naruto petapa', 'naruto petapa enam jalan', 'naruto rentetan rasengan raksasa',
  'naruto the last', 'neji', 'neji kecil', 'obito', 'obito jinchuriki ekor sepuluh', 'obito kecil',
  'obito pelarian', 'oonoki', 'onoki', 'orochimaru', 'pain', 'pria bertopeng', 'raikage a',
  'raikage ketiga', 'rasa', 'rin', 'roushi', 'roshi', 'sakon ukon', 'sakon', 'ukon', 'sai',
  'sai boruto', 'sai shippuden', 'sai yamanaka', 'sai semua', 'sakura', 'sakura boruto',
  'sakura kecil', 'sarada', 'sarada chidori', 'sasori', 'sasuke', 'sasuke bayangan pendukung',
  'sasuke boruto', 'sasuke kecil', 'sasuke kecil pakaian akhir', 'sasuke mangekyou abadi',
  'sasuke pertemuan lima kage', 'sasuke rinne sharingan', 'sasuke taka', 'sasuke the last',
  'sasuke kirin', 'kirin', 'saske kirin', 'ssk kirin', 'sasuke hebi kirin', 'shikamaru',
  'shikamaru boruto', 'shikamaru kecil', 'shino', 'shino boruto', 'shino kecil', 'shisui',
  'shisui uchiha', 'uchiha shisui', 'sisui', 'shisui susanoo', 'shisui kotoamatsukami', 'susi',
  'sisu', 'susiu', 'suigetsu', 'tayuya', 'temari', 'temari boruto', 'temari kecil', 'tenten',
  'tenten boruto', 'tenten kecil', 'tobirama', 'tsuchikage kedua', 'tsunade', 'tobi',
  'tobi perang ninja', 'utakata', 'yagura', 'yamato', 'yugito', 'zabuza'
]);

function normalizeCharLookupLoose(text) {
  return String(text || '')
    .trim()
    .toLocaleLowerCase()
    .replace(/[()\[\]{}\-_.:,;'"`!?/\\|+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTrailingScuTokens(text) {
  return String(text || '')
    .trim()
    .replace(/(?:\s+[scu]\d+)+\s*$/i, '')
    .trim();
}

function isKnownCharacterLoose(rawPart) {
  const cleaned = normalizeCharLookupLoose(stripTrailingScuTokens(rawPart));
  if (!cleaned) return false;
  if (KNOWN_CHARACTER_LOOSE_SET.has(cleaned)) return true;
  const customChars = Array.isArray(latestStateData?.customCharacters) ? latestStateData.customCharacters : [];
  return customChars.some(c => normalizeCharLookupLoose(c) === cleaned);
}

function isCharacterOnlyComment(comment) {
  const trimmed = cleanText(comment, 120);
  if (!trimmed) return false;
  if (isKnownCharacterLoose(trimmed)) return true;

  const token = '__SAKON_UKON__';
  const masked = trimmed.replace(/\bsakon\s*\/\s*ukon\b/gi, token);
  if (/[,/+&|]/.test(masked)) {
    const parts = masked.split(/\s*[,/+&|]+\s*/).map(p => p.replaceAll(token, 'Sakon/Ukon').trim()).filter(Boolean);
    if (parts.length >= 2 && parts.length <= 3 && parts.every(isKnownCharacterLoose)) {
      return true;
    }
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length <= 3 && words.every(isKnownCharacterLoose)) {
    return true;
  }

  return false;
}

function parseChatCommand(comment) {
  const sbMatch = comment.match(/^sb(?:$|[\s:]+([\s\S]*))$/i);
  if (sbMatch) {
    return { action: 'upgrade_srobot', char: cleanText(sbMatch[1] || '', 120) };
  }

  const vipMatch = comment.match(/^(?:pip|vip)[\s:]+([\s\S]+)$/i);
  if (vipMatch) {
    return { action: 'set_char', char: cleanText(vipMatch[1] || '', 120) };
  }

  const fanMatch = comment.match(/^fan$/i);
  if (fanMatch) {
    return { action: 'fan_claim', char: '' };
  }

  const freeMatch = comment.match(/^(?:free|mbg)(?:$|[\s:]+([\s\S]*))$/i);
  if (freeMatch) {
    return { action: 'free_join', char: cleanText(freeMatch[1] || '', 120) };
  }

  if (isCharacterOnlyComment(comment)) {
    return { action: 'missing_mbg_prefix', char: comment };
  }

  return null;
}

// 1. Hubungkan ke MQTT Broker
console.log(`[MQTT] Menghubungkan ke ${MQTT_BROKER}...`);
console.log(`[MQTT] Topic kirim join: ${MQTT_JOIN_TOPIC}`);
console.log(`[MQTT] Topic pantau mode: ${MQTT_STATE_TOPIC}`);

const mqttClient = mqtt.connect(MQTT_BROKER, {
  clientId: `tt_listener_${Math.random().toString(16).slice(2, 8)}`,
  clean: true,
  reconnectPeriod: 3000,
  keepalive: 30
});

mqttClient.on('connect', () => {
  console.log('[MQTT] Terhubung!');
  mqttClient.subscribe(MQTT_STATE_TOPIC, { qos: 0 });
});

mqttClient.on('message', (topic, payload) => {
  if (topic !== MQTT_STATE_TOPIC) return;
  try {
    const stateData = JSON.parse(payload.toString());
    if (stateData && typeof stateData === 'object') {
      latestStateData = stateData;
    }
    if (stateData && (stateData.mode === 'solo' || stateData.mode === 'tim')) {
      if (stateData.mode !== currentGameMode) {
        currentGameMode = stateData.mode;
        const vipPrice = MODE_VIP_COIN_PRICES[currentGameMode];
        console.log(`[MODE] Berubah ke ${currentGameMode.toUpperCase()} (PIP=${vipPrice}C, SROBOT=6 PIP / ${vipPrice * 6}C)`);
      }
    }
  } catch { }
});

mqttClient.on('reconnect', () => {
  console.log('[MQTT] Menghubungkan ulang...');
});

mqttClient.on('error', (err) => {
  console.error('[MQTT] Error:', err?.message || err);
});

// 2. Hubungkan ke TikTok Live Chat
let tiktokConnection = null;
let reconnectTimer = null;
let isShuttingDown = false;
let pendingRateLimitMs = 0;

function extractRetryAfterMs(err) {
  const raw = err?.retryAfter ?? err?.exception?.retryAfter ?? err?.cause?.retryAfter;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function isRateLimitError(err) {
  const msg = String(err?.message || err?.exception?.message || err?.info || '').toLowerCase();
  const name = String(err?.name || err?.exception?.name || '').toLowerCase();
  return name.includes('ratelimit') || msg.includes('rate limit') || msg.includes('rate_limit') || extractRetryAfterMs(err) > 0;
}

function scheduleTikTokReconnect(reason, delayMs = RECONNECT_DELAY_MS) {
  if (isShuttingDown || reconnectTimer) return;
  const safeDelayMs = Math.max(RECONNECT_DELAY_MS, Number(delayMs) || RECONNECT_DELAY_MS);
  const sec = Math.ceil(safeDelayMs / 1000);
  console.log(`[TikTok] ${reason}. Mencoba sambung ulang dalam ${sec} detik...`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectTikTok();
  }, safeDelayMs);
}

function handleChatMessage(data) {
  const identity = extractUserIdentity(data);
  const { uniqueId, displayName, trackingId, followStatus } = identity;
  const comment = cleanText(data?.comment ?? data?.content ?? '', 200);
  if (!comment || !displayName || !trackingId) return;

  const { fcInfo } = processUserStatusChanges(identity, data, { trustMissingFanBadge: true, checkUnfollow: true });

  const cmd = parseChatCommand(comment);
  if (!cmd) return;

  if (cmd.action === 'missing_mbg_prefix') {
    const now = Date.now();
    const lastAt = userLastMissingMbgAt.get(trackingId) || 0;
    if (now - lastAt < MISSING_MBG_NOTIF_COOLDOWN_MS) return;
    userLastMissingMbgAt.set(trackingId, now);
    trimMapSize(userLastMissingMbgAt, 1000);
    publishJoinPayload({
      action: 'missing_mbg_prefix',
      displayName,
      uniqueId,
      trackingId,
      char: cmd.char,
      tier: 'free',
      matches: 0,
      onPublished: () => {
        console.log(`[TANPA MBG] ${displayName} (@${uniqueId || trackingId}) ketik char tanpa "mbg": ${cmd.char}`);
      }
    });
    return;
  }

  if (cmd.action === 'fan_claim') {
    const now = Date.now();
    const lastFanAt = userLastFanCmdAt.get(trackingId) || 0;
    if (now - lastFanAt < 2000) return;
    userLastFanCmdAt.set(trackingId, now);
    trimMapSize(userLastFanCmdAt, 1000);

    const isFan = isUserFanClubMember(trackingId, fcInfo);
    publishJoinPayload({
      action: 'fan_claim',
      displayName,
      uniqueId,
      trackingId,
      char: '',
      tier: 'vip',
      matches: 1,
      extra: {
        isFanClub: isFan,
        fanLevel: fcInfo.level || 0
      },
      onPublished: () => {
        console.log(
          `[FAN CLAIM] ${displayName} (@${uniqueId || trackingId}) | FanClub=${isFan ? `YA (Lv.${fcInfo.level || 1})` : 'TIDAK'}`
        );
      }
    });
    return;
  }

  if (cmd.action === 'set_char') {
    if (!cmd.char) return;
    publishJoinPayload({
      action: 'set_char',
      displayName,
      uniqueId,
      trackingId,
      char: cmd.char,
      tier: 'vip',
      matches: 0,
      onPublished: () => {
        console.log(`[PIP CHAR] ${displayName} (@${uniqueId || trackingId}) -> Char: ${cmd.char}`);
      }
    });
    return;
  }

  if (cmd.action === 'upgrade_srobot') {
    publishJoinPayload({
      action: 'upgrade_srobot',
      displayName,
      uniqueId,
      trackingId,
      char: cmd.char,
      tier: 'srobot',
      matches: 0,
      onPublished: () => {
        console.log(`[SB REQ] ${displayName} (@${uniqueId || trackingId}) minta pindah SROBOT${cmd.char ? ` | Char: ${cmd.char}` : ''}`);
      }
    });
    return;
  }

  // === TIER FREE (free) ===
  const isInFreeQueueOrSaved = isPlayerInFreeQueueOrSavedFromState(trackingId, displayName);
  const bypassFreeEntryChecks = Boolean(cmd.char) && isInFreeQueueOrSaved;
  if (!bypassFreeEntryChecks) {
    const missingReqs = [];
    if (REQUIRE_FOLLOW && !isUserFollowingHost(trackingId, followStatus)) {
      missingReqs.push('belum follow host');
    }
    const currentLikes = userLikeCounts.get(trackingId) || 0;
    if (MIN_LIKES_REQUIRED > 0 && currentLikes < MIN_LIKES_REQUIRED) {
      missingReqs.push(`belum tap-tap/like (${currentLikes}/${MIN_LIKES_REQUIRED})`);
    }
    if (missingReqs.length > 0) {
      console.log(`[TOLAK FREE] ${displayName} (@${uniqueId || trackingId}) | ${missingReqs.join(' & ')}`);
      return;
    }
  }

  const now = Date.now();
  const lastSentAt = userCooldowns.get(trackingId) || 0;
  const elapsedMs = now - lastSentAt;
  const remainingMs = COOLDOWN_MS - elapsedMs;
  const normalizedChar = (cmd.char || '').toLowerCase();
  const lastChar = userLastFreeChar.get(trackingId);
  const isFollowUpCharFillOrChange = Boolean(normalizedChar) && elapsedMs >= 2000 && (
    userLastFreeHadNoChar.get(trackingId) === true ||
    (lastChar !== undefined ? lastChar !== normalizedChar : isInFreeQueueOrSaved)
  );
  if (COOLDOWN_MS > 0 && remainingMs > 0 && !isFollowUpCharFillOrChange) {
    const secLeft = Math.ceil(remainingMs / 1000);
    console.log(`[COOLDOWN] ${displayName} (@${uniqueId || trackingId}) diabaikan (sisa ${secLeft}d)`);
    return;
  }

  publishJoinPayload({
    action: 'free_join',
    displayName,
    uniqueId,
    trackingId,
    char: cmd.char,
    tier: 'free',
    matches: 1,
    onPublished: (sentAt) => {
      userCooldowns.set(trackingId, sentAt);
      userLastFreeHadNoChar.set(trackingId, !cmd.char);
      userLastFreeChar.set(trackingId, normalizedChar);
      if (userCooldowns.size > 500) {
        pruneExpiredCooldowns(sentAt);
      }
      console.log(`[FREE JOIN] ${displayName} (@${uniqueId || trackingId}) | Char: ${cmd.char || '(TBA)'}`);
    }
  });
}

async function connectTikTok() {
  if (isShuttingDown) return;

  if (tiktokConnection) {
    try {
      tiktokConnection.removeAllListeners();
      if (typeof tiktokConnection.disconnect === 'function') {
        tiktokConnection.disconnect();
      }
    } catch { }
  }

  console.log(`[TikTok] Menghubungkan ke live @${TIKTOK_USERNAME}...`);
  const connectionOptions = {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    fetchRoomInfoOnConnect: false
  };
  const signApiKey = String(cli['sign-key'] || cli.apikey || process.env.SIGN_API_KEY || '').trim();
  if (signApiKey) {
    connectionOptions.signApiKey = signApiKey;
    if (tiktokConnector.SignConfig && typeof tiktokConnector.SignConfig === 'object') {
      tiktokConnector.SignConfig.apiKey = signApiKey;
    }
  }
  pendingRateLimitMs = 0;
  tiktokConnection = new TikTokConnectionClass(TIKTOK_USERNAME, connectionOptions);

  tiktokConnection.on(CHAT_EVENT, handleChatMessage);
  tiktokConnection.on(FOLLOW_EVENT, handleFollowEvent);
  tiktokConnection.on(LIKE_EVENT, handleLikeEvent);
  tiktokConnection.on(GIFT_EVENT, handleGiftEvent);
  tiktokConnection.on(MEMBER_EVENT, handleMemberEvent);
  tiktokConnection.on(SOCIAL_EVENT, handleSocialEvent);
  tiktokConnection.on(FANS_CLUB_EVENT, handleFansClubEvent);
  tiktokConnection.on(SUPER_FAN_EVENT, handleFansClubEvent);

  tiktokConnection.on(DISCONNECTED_EVENT, () => {
    scheduleTikTokReconnect('Koneksi terputus');
  });

  tiktokConnection.on(STREAM_END_EVENT, () => {
    scheduleTikTokReconnect('Live stream berakhir / belum dimulai');
  });

  tiktokConnection.on(ERROR_EVENT, (err) => {
    const retryMs = extractRetryAfterMs(err);
    if (retryMs > pendingRateLimitMs) {
      pendingRateLimitMs = retryMs;
    }
    console.error('[TikTok] Error:', err?.message || err);
  });

  try {
    const state = await tiktokConnection.connect();
    const vipPrice = MODE_VIP_COIN_PRICES[currentGameMode] || MODE_VIP_COIN_PRICES.solo;
    console.log(`[TikTok] Terhubung ke @${TIKTOK_USERNAME} (Room ID: ${state?.roomId || '-'})`);
    console.log(
      `[INFO] Mode: ${currentGameMode.toUpperCase()} (Gift ${vipPrice}C = 1 PIP, 6 PIP = 1 SROBOT/${vipPrice * 6}C) | Cmd: mbg/free, fan, pip (alias: vip), sb | Follow=${REQUIRE_FOLLOW ? 'YA' : 'TIDAK'}, MinLike=${MIN_LIKES_REQUIRED}, Cooldown=${COOLDOWN_SECONDS}s | TopGift=${IS_TOP_GIFT_ALLOWED_HOST ? 'AKTIF' : 'OFF (bukan herzg1209/herz1209)'}`
    );
  } catch (err) {
    const retryMs = extractRetryAfterMs(err) || pendingRateLimitMs;
    if (isRateLimitError(err) || retryMs > 0) {
      const waitMs = retryMs > 0 ? retryMs + 2000 : 120000;
      console.warn('[TIP] Terkena Rate Limit Sign Server (EulerStream) karena terlalu sering reconnect / kuota IP habis.');
      console.warn('[TIP] Solusi 1: Daftar API key GRATIS di https://www.eulerstream.com/pricing lalu jalankan pakai --sign-key API_KEY_ANDA');
      console.warn('[TIP] Solusi 2: Matikan & nyalakan data seluler / mode pesawat 5 detik untuk ganti IP HP, lalu jalankan ulang.');
      scheduleTikTokReconnect('Terkena rate limit Sign Server', waitMs);
      return;
    }
    scheduleTikTokReconnect(`Gagal terhubung (${err?.message || 'stream mungkin belum live'})`);
  }
}

const cleanupInterval = setInterval(() => {
  pruneExpiredCooldowns(Date.now());
}, 120000);
cleanupInterval.unref?.();

function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log('\n[SYSTEM] Menghentikan TikTok listener...');
  if (reconnectTimer) clearTimeout(reconnectTimer);
  clearInterval(cleanupInterval);
  try {
    if (tiktokConnection && typeof tiktokConnection.disconnect === 'function') {
      tiktokConnection.disconnect();
    }
  } catch { }
  try {
    mqttClient.end(true);
  } catch { }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

connectTikTok();
