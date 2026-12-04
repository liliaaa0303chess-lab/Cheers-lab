import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BookmarkPlus,
  BookOpen,
  ChevronDown,
  Cloud,
  CloudOff,
  Gift,
  Grid,
  Info,
  Palette,
  RefreshCw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  User as UserIcon,
  Volume2,
  X,
} from 'lucide-react';
import { getPlayerLevel } from '../engine/eol';
import type { User } from '../firebase';
import type {
  AppSettings,
  BattleCardStyle,
  BoardTexture,
  PieceTexture,
  Profile,
  SavedTheme,
} from '../types/chess';
import {
  fetchBothLeaderboardsFromFirestore,
  type LeaderboardCard,
} from '../utils/firestoreSync';
import {
  getPublicAppUrl,
  getStoredPublicAppUrlOverride,
  setStoredPublicAppUrlOverride,
} from '../utils/appUrl';
import {
  BATTLE_CARD_STYLES,
  BIG_GOLD_REWARDS,
  type BigGoldCategory,
  getNextThousandTitleInfo,
  getUnlockedBigGoldRewards,
  getUnlockedEmblemSymbols,
  getUnlockedGoldEffects,
  getUnlockedGoldTitlesForProfile,
  getUnlockedTitlesForProfile,
  getUnlockedUltraBoards,
  getUnlockedUltraPieces,
  getUnlockedUltraTitlesForProfile,
  GOLD_100_OPTIONS,
  GOLD_1000_TITLES,
  GOLD_100K_BOX_THRESHOLD,
  GOLD_EFFECT_MILESTONES,
  type GoldEffectCategory,
  isGoldEffectActive,
  PRESTIGE_BOARD_THEMES,
  resolveEquippedTitle,
  resolveEquippedUltraTitle,
  ULTRA_MYSTERY_TITLES,
} from '../utils/goldRewards';
import { validateFamilyFriendlyText } from '../utils/moderation';
import { safeUuid } from '../utils/safeId';
import { playChessSound, playGoldRewardPreview } from '../utils/sound';
import { getUnlockedRankSymbols } from '../utils/streaks';
import { confirmPwaAlreadyInstalled, usePWAInstall } from '../hooks/usePWAInstall';
import { BattleCard, getBattleCardFromProfile } from './BattleCard';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { GoldShardIcon } from './GoldShardIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  profile: Profile;
  settings: AppSettings;
  firebaseUser?: User | null;
  cloudConnecting?: boolean;
  cloudAuthError?: string | null;
  onConnectCloud: () => void;
  onConnectEmailCloud?: (email: string, password: string, mode: 'login' | 'signup') => Promise<boolean>;
  onResendVerificationEmail?: () => Promise<void>;
  onReloadCloudUser?: () => Promise<void>;
  onSendPasswordReset?: (email: string) => Promise<void>;
  onDisconnectCloud: () => void;
  onSyncAllNow: () => Promise<void>;
  onUpdateProfile: (next: Profile) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveTheme: (theme: SavedTheme) => void;
  onResetAllData: () => void;
  onOpenTutorial: () => void;
  onTestBattleIntro?: () => void;
  showHomeWidget?: boolean;
  onToggleHomeWidget?: (visible: boolean) => void;
  openGoldNonce?: number;
  pendingUltraBoxes?: number;
  pendingSmallUltraBoxes?: number;
  ultraBoxesOpened?: number;
  onOpenUltraBox?: () => void;
  onOpenSmallUltraBox?: () => void;
  onNotify: (msg: string) => void;
}

const AVATAR_SYMBOLS = ['♔', '♕', '♖', '♗', '♘', '★', '⚡', '✦'];

const BOARD_TEXTURE_LABELS: Record<BoardTexture, string> = {
  plain: 'Classique',
  wood: 'Bois',
  stone: 'Pierre',
  marble: 'Marbre',
  metal: 'Métal',
  night: 'Nuit',
  gold_night: 'Nuit d’Or',
};

const PIECE_TEXTURE_LABELS: Record<PieceTexture, string> = {
  plain: 'Classique',
  wood: 'Bois',
  stone: 'Pierre',
  metal: 'Métal',
  marble: 'Marbre',
};

type SettingsSectionId =
  | 'cloud'
  | 'install'
  | 'theme'
  | 'profile'
  | 'battlecard'
  | 'gold'
  | 'sound'
  | 'leaderboard'
  | 'goldLeaderboard'
  | 'tutorial'
  | 'safety'
  | 'reset';

type SettingsCategory = 'all' | 'app' | 'progress' | 'community';

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  settings,
  firebaseUser,
  cloudConnecting = false,
  cloudAuthError = null,
  onConnectCloud,
  onConnectEmailCloud,
  onResendVerificationEmail,
  onReloadCloudUser,
  onSendPasswordReset,
  onDisconnectCloud,
  onSyncAllNow,
  onUpdateProfile,
  onUpdateSettings,
  onSaveTheme,
  onResetAllData,
  onOpenTutorial,
  onTestBattleIntro,
  showHomeWidget = true,
  onToggleHomeWidget,
  openGoldNonce = 0,
  pendingUltraBoxes = 0,
  pendingSmallUltraBoxes = 0,
  ultraBoxesOpened = 0,
  onOpenUltraBox,
  onOpenSmallUltraBox,
  onNotify,
}) => {
  const [nickname, setNickname] = useState(profile.nickname);
  const [customTitleInput, setCustomTitleInput] = useState(profile.customGoldTitle || '');
  const [themeName, setThemeName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudEmailMode, setCloudEmailMode] = useState<'login' | 'signup'>('login');
  const [leaderboard, setLeaderboard] = useState<LeaderboardCard[]>([]);
  const [goldLeaderboard, setGoldLeaderboard] = useState<LeaderboardCard[]>([]);
  const [infoModal, setInfoModal] = useState<'firebase' | 'install' | null>(null);
  const [settingsCategory, setSettingsCategory] = useState<SettingsCategory>('all');
  const [openSections, setOpenSections] = useState<Partial<Record<SettingsSectionId, boolean>>>({});
  const [shareUrlInput, setShareUrlInput] = useState<string>(() => getPublicAppUrl());
  const [editingShareUrl, setEditingShareUrl] = useState(false);
  const [goldSubOpen, setGoldSubOpen] = useState<{ small?: boolean; big?: boolean; titles?: boolean }>({});
  const [smallFilter, setSmallFilter] = useState<'all' | GoldEffectCategory>('all');
  const [bigFilter, setBigFilter] = useState<'all' | BigGoldCategory>('all');
  const { isInstalled: pwaInstalled, isInstallable: pwaInstallable } = usePWAInstall();

  const isCloudVerified = Boolean(firebaseUser && firebaseUser.emailVerified);

  const goldCoins = Math.max(0, Math.trunc(profile.goldCoins || 0));
  const unlockedEffects = getUnlockedGoldEffects(goldCoins);
  const unlockedBigRewards = getUnlockedBigGoldRewards(goldCoins);
  const unlockedEmblems = getUnlockedEmblemSymbols(goldCoins);
  const unlockedGoldTitles = getUnlockedGoldTitlesForProfile(profile);
  const unlockedUltraTitleStrings = getUnlockedUltraTitlesForProfile(profile);
  const unlockedTitles = getUnlockedTitlesForProfile(profile);
  const nextTitleInfo = getNextThousandTitleInfo(goldCoins);
  const nextSmallMilestone = GOLD_EFFECT_MILESTONES.find((m) => goldCoins < m.coinsRequired);
  const nextBigMilestone = BIG_GOLD_REWARDS.find((r) => goldCoins < r.coinsRequired);
  const unlockedStreakRanks = getUnlockedRankSymbols(
    Math.max(1, profile.bestLoginStreak || profile.loginStreak || 1)
  );
  const canUseGoldNight = goldCoins >= 100 && profile.gold100Choice === 'board_piece';

  const loadLeaderboard = useCallback(() => {
    fetchBothLeaderboardsFromFirestore()
      .then(({ eol, gold }) => {
        setLeaderboard(eol);
        setGoldLeaderboard(gold);
      })
      .catch(() => {});
  }, []);

  const toggleSection = (id: SettingsSectionId) => {
    setOpenSections((prev) => {
      const nextOpen = !prev[id];
      if ((id === 'leaderboard' || id === 'goldLeaderboard') && nextOpen) {
        loadLeaderboard();
      }
      return { ...prev, [id]: nextOpen };
    });
  };

  useEffect(() => {
    setNickname(profile.nickname);
  }, [profile.nickname]);

  useEffect(() => {
    setCustomTitleInput(profile.customGoldTitle || '');
  }, [profile.customGoldTitle]);

  useEffect(() => {
    loadLeaderboard();
  }, [firebaseUser, loadLeaderboard]);

  const unlockedUltraPieces = getUnlockedUltraPieces(profile);
  const unlockedUltraBoards = getUnlockedUltraBoards(profile);
  const ownedUltraIdSet = new Set(profile.ultraRewardIds || []);
  const unlockedUltraTitles = ULTRA_MYSTERY_TITLES.filter((item) =>
    ownedUltraIdSet.has(item.rewardId)
  );
  const gold100kProgressPct = Math.min(
    100,
    Math.round((goldCoins / GOLD_100K_BOX_THRESHOLD) * 100)
  );

  useEffect(() => {
    if (openGoldNonce > 0) {
      setSettingsCategory((prev) =>
        prev === 'app' || prev === 'community' ? 'progress' : prev
      );
      setOpenSections((prev) => ({ ...prev, gold: true }));
    }
  }, [openGoldNonce]);

  const { level, title, nextThreshold } = getPlayerLevel(profile.eol, profile.gamesPlayed);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      onNotify('Choisissez un pseudo.');
      return;
    }
    const mod = validateFamilyFriendlyText(trimmed, { blockLinks: true, label: 'Le pseudo' });
    if (!mod.ok) {
      onNotify(mod.reason || 'Pseudo refusé (charte tout public).');
      return;
    }
    onUpdateProfile({
      ...profile,
      nickname: trimmed.slice(0, 32),
    });
    onNotify('Profil enregistré.');
  };

  const handleSaveThemePreset = () => {
    const name = themeName.trim() || `Thème ${settings.boardTexture}/${settings.pieceTexture}`;
    onSaveTheme({
      id: `thm_${safeUuid().slice(0, 8)}`,
      name,
      boardTexture: settings.boardTexture,
      pieceTexture: settings.pieceTexture,
      boardLight: settings.boardLight,
      boardDark: settings.boardDark,
      pieceLight: settings.pieceLight,
      pieceDark: settings.pieceDark,
    });
    setThemeName('');
    onNotify('Thème enregistré dans votre bibliothèque.');
  };

  const boardPreviewPalettes: Record<BoardTexture, [string, string]> = {
    plain: [settings.boardLight || '#dce5ef', settings.boardDark || '#788ba2'],
    wood: ['#ead1a7', '#8e5e36'],
    stone: ['#dcdcdc', '#747a84'],
    marble: ['#f3f1ec', '#637085'],
    metal: ['#d3dfe8', '#546574'],
    night: ['#bcc6d8', '#253048'],
    gold_night: ['#d8c49a', '#1d2232'],
  };
  const [sq1, sq2] = boardPreviewPalettes[settings.boardTexture] || boardPreviewPalettes.plain;

  const showCat = (cat: Exclude<SettingsCategory, 'all'>) =>
    settingsCategory === 'all' || settingsCategory === cat;

  return (
    <div className="space-y-4">
      <div className="pb-1 space-y-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            Profil & Paramètres
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Filtrez par catégorie puis touchez une rubrique pour la déplier.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Tout afficher'],
              ['progress', 'Profil & Éclats'],
              ['app', 'Compte & Style'],
              ['community', 'Classements & Aide'],
            ] as const
          ).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSettingsCategory(cat)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors min-h-[36px] ${
                settingsCategory === cat
                  ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] text-slate-600 dark:text-slate-400 hover:border-slate-400'
              }`}
            >
              {label}
              {cat === 'progress' && pendingUltraBoxes > 0
                ? ` · ${pendingUltraBoxes} coffre${pendingUltraBoxes > 1 ? 's' : ''}`
                : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Accordéons (dépliants) de paramètres */}
      <div className="space-y-3">
        {showCat('app') && (
          <>
            {settingsCategory === 'all' && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-1">
                1. Compte, appareil & apparence
              </div>
            )}
        {/* Dépliant Cloud Firebase (optionnel) */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('cloud')}
            aria-expanded={Boolean(openSections.cloud)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center shrink-0">
                {firebaseUser ? (
                  <Cloud className={`w-4 h-4 ${isCloudVerified ? 'text-emerald-400' : 'text-amber-400'}`} />
                ) : (
                  <CloudOff className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Cloud Firebase (optionnel)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {firebaseUser
                    ? isCloudVerified
                      ? `Synchronisé (${firebaseUser.displayName || firebaseUser.email || 'Cloud'})`
                      : `E-mail à vérifier (${firebaseUser.email || 'compte'})`
                    : 'Local uniquement — sauvegarder ÉOL et variantes dans le Cloud'}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.cloud ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.cloud && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-block text-xs font-semibold ${
                    isCloudVerified
                      ? 'text-emerald-400'
                      : firebaseUser
                        ? 'text-amber-400'
                        : 'text-slate-400'
                  }`}
                >
                  {isCloudVerified
                    ? 'Synchronisé'
                    : firebaseUser
                      ? 'E-mail non vérifié — synchro en pause'
                      : 'Local uniquement'}
                </span>
                <button
                  type="button"
                  onClick={() => setInfoModal('firebase')}
                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline min-h-[32px]"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>À quoi sert Firebase ?</span>
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                Restez 100 % sans compte obligatoire, ou reliez Google / un e-mail pour sauvegarder votre ÉOL, vos éclats d’or et vos variantes entre téléphone et ordinateur.
              </p>
              <p className="text-xs text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/25 rounded-xl px-3 py-2 leading-relaxed">
                {isCloudVerified
                  ? 'Vos variantes publiques sont enregistrées dans le Cloud : tout le monde peut en profiter durablement dans « Découvrir ».'
                  : 'Tout le monde pourra profiter durablement de vos variantes publiques dans « Découvrir » si vous synchronisez avec Firebase.'}
              </p>
              {firebaseUser ? (
                <div className="space-y-2.5 pt-1">
                  {!isCloudVerified && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200 space-y-2">
                      <p>
                        Votre compte ({firebaseUser.email || 'Cloud'}) est connecté, mais votre adresse e-mail n’est pas encore vérifiée. Cliquez sur le lien reçu par e-mail (pensez aux spams) puis appuyez sur « Actualiser ».
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {onReloadCloudUser && (
                          <button
                            type="button"
                            disabled={cloudConnecting}
                            onClick={() => void onReloadCloudUser()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${cloudConnecting ? 'animate-spin' : ''}`} />
                            <span>J’ai validé — Actualiser</span>
                          </button>
                        )}
                        {onResendVerificationEmail && (
                          <button
                            type="button"
                            onClick={() => void onResendVerificationEmail()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/50 text-amber-200 hover:bg-amber-500/10 text-xs font-medium"
                          >
                            Renvoyer l’e-mail
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={syncing || !isCloudVerified}
                      onClick={async () => {
                        setSyncing(true);
                        await onSyncAllNow();
                        loadLeaderboard();
                        setSyncing(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs min-h-[40px]"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>Synchroniser maintenant</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDisconnectCloud}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs min-h-[40px]"
                    >
                      Déconnecter ({firebaseUser.displayName || firebaseUser.email || 'Cloud'})
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={cloudConnecting}
                    onClick={onConnectCloud}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-sm min-h-[44px]"
                  >
                    <Cloud className={`w-4 h-4 ${cloudConnecting ? 'animate-pulse' : ''}`} />
                    <span>
                      {cloudConnecting ? 'Connexion en cours…' : 'Synchroniser avec Google (Firebase)'}
                    </span>
                  </button>

                  {onConnectEmailCloud && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const ok = await onConnectEmailCloud(cloudEmail, cloudPassword, cloudEmailMode);
                        if (ok) setCloudPassword('');
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Connexion par e-mail (compatible tous navigateurs)
                        </span>
                        <div className="flex gap-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setCloudEmailMode('login')}
                            className={`px-2 py-1 rounded-md border ${
                              cloudEmailMode === 'login'
                                ? 'border-sky-500 bg-sky-500/15 text-sky-400 font-semibold'
                                : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            Se connecter
                          </button>
                          <button
                            type="button"
                            onClick={() => setCloudEmailMode('signup')}
                            className={`px-2 py-1 rounded-md border ${
                              cloudEmailMode === 'signup'
                                ? 'border-sky-500 bg-sky-500/15 text-sky-400 font-semibold'
                                : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            Créer un compte
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="email"
                          value={cloudEmail}
                          onChange={(e) => setCloudEmail(e.target.value)}
                          placeholder="votre@email.com"
                          autoComplete="email"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-3 py-2 text-xs"
                        />
                        <input
                          type="password"
                          value={cloudPassword}
                          onChange={(e) => setCloudPassword(e.target.value)}
                          placeholder="Mot de passe (6+ car.)"
                          autoComplete={cloudEmailMode === 'signup' ? 'new-password' : 'current-password'}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="submit"
                          disabled={cloudConnecting}
                          className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:border-sky-400 border border-slate-700 text-white text-xs font-semibold min-h-[36px]"
                        >
                          {cloudEmailMode === 'signup' ? 'Créer & synchroniser' : 'Connexion E-mail'}
                        </button>
                        {cloudEmailMode === 'login' && onSendPasswordReset && (
                          <button
                            type="button"
                            onClick={() => void onSendPasswordReset(cloudEmail)}
                            className="text-[11px] text-sky-400 hover:underline"
                          >
                            Mot de passe oublié ?
                          </button>
                        )}
                      </div>
                    </form>
                  )}

                  {cloudAuthError && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 leading-relaxed space-y-1.5">
                      <p>{cloudAuthError}</p>
                      {typeof window !== 'undefined' && window.self !== window.top && (
                        <a
                          href={window.location.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block font-semibold text-sky-300 underline"
                        >
                          Ouvrir Chess Lab dans un onglet dédié pour autoriser Google
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dépliant Installer sur Android, iPhone & PC */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('install')}
            aria-expanded={Boolean(openSections.install)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Installer sur Android, iPhone & PC
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Application installable (0 €), plein écran et partage de lien
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.install ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.install && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Chess Lab fonctionne comme une application installable (0 €) : plein écran, icône sur l’écran d’accueil et mode hors ligne contre l’IA.
                </p>
                <button
                  type="button"
                  onClick={() => setInfoModal('install')}
                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline shrink-0 min-h-[32px]"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Infos</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <PWAInstallButton />
                {pwaInstalled && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 text-xs font-semibold min-h-[44px]">
                    Application installée ✓
                  </span>
                )}
                {!pwaInstalled && !pwaInstallable && (
                  <button
                    type="button"
                    onClick={() => confirmPwaAlreadyInstalled()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold min-h-[44px]"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>J’ai déjà installé l’app</span>
                  </button>
                )}
                {pendingSmallUltraBoxes > 0 && onOpenSmallUltraBox && (
                  <button
                    type="button"
                    onClick={onOpenSmallUltraBox}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 text-xs font-bold min-h-[44px]"
                  >
                    <Gift className="w-3.5 h-3.5 text-amber-300" />
                    <span>Ouvrir le Petit Coffre Ultra ({pendingSmallUltraBoxes})</span>
                  </button>
                )}
                {typeof window !== 'undefined' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const url = getPublicAppUrl();
                      try {
                        await navigator.clipboard.writeText(url);
                        onNotify(`Lien de partage copié : ${url}`);
                      } catch {
                        onNotify(url);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold min-h-[44px]"
                  >
                    Copier le lien
                  </button>
                )}
              </div>
              <div className="pt-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate font-mono-num">
                    Lien partagé : {shareUrlInput}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingShareUrl((v) => !v)}
                    className="text-sky-400 hover:underline font-medium shrink-0"
                  >
                    {editingShareUrl ? 'Fermer' : 'Modifier'}
                  </button>
                </div>
                {editingShareUrl && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={shareUrlInput}
                      onChange={(e) => setShareUrlInput(e.target.value)}
                      placeholder="https://chess-lab.onrender.com"
                      className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-2.5 py-1.5 text-xs font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const saved = setStoredPublicAppUrlOverride(shareUrlInput);
                        const nextUrl = saved || getPublicAppUrl();
                        setShareUrlInput(nextUrl);
                        setEditingShareUrl(false);
                        onNotify(`Lien de partage mis à jour : ${nextUrl}`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs shrink-0"
                    >
                      OK
                    </button>
                    {getStoredPublicAppUrlOverride() && (
                      <button
                        type="button"
                        onClick={() => {
                          setStoredPublicAppUrlOverride('');
                          setShareUrlInput(getPublicAppUrl());
                          setEditingShareUrl(false);
                          onNotify('Lien par défaut rétabli.');
                        }}
                        className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs shrink-0"
                      >
                        Défaut
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
        {/* Dépliant Thème */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('theme')}
            aria-expanded={Boolean(openSections.theme)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Thème
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                  <span>
                    {settings.theme === 'dark' ? 'Sombre' : 'Clair'} · Plateau{' '}
                    {BOARD_TEXTURE_LABELS[settings.boardTexture]} · Pièces{' '}
                    {PIECE_TEXTURE_LABELS[settings.pieceTexture]}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-500/40"
                      style={{ backgroundColor: sq1 }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-500/40"
                      style={{ backgroundColor: sq2 }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-500/40"
                      style={{ backgroundColor: settings.accent }}
                    />
                  </span>
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.theme ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.theme && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
              {/* Apparence générale */}
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Interface de l’application
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Mode d’affichage</span>
                    <select
                      value={settings.theme}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          theme: e.target.value as 'dark' | 'light',
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                    >
                      <option value="dark">Sombre (moderne)</option>
                      <option value="light">Clair</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Couleur d’accent</span>
                    <input
                      type="color"
                      value={settings.accent}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, accent: e.target.value })
                      }
                      className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Échiquier, Pièces & Adversaire */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Échiquier, Pièces & Couleurs
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Texture par défaut de l’échiquier
                    </span>
                    <select
                      value={settings.boardTexture}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          boardTexture: e.target.value as BoardTexture,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                    >
                      <option value="plain">Classique</option>
                      <option value="wood">Bois</option>
                      <option value="stone">Pierre</option>
                      <option value="marble">Marbre</option>
                      <option value="metal">Métal</option>
                      <option value="night">Nuit</option>
                      {(canUseGoldNight || settings.boardTexture === 'gold_night') && (
                        <option value="gold_night">Nuit d’Or (100 Éclats d’or)</option>
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Texture personnelle de vos pièces
                    </span>
                    <select
                      value={settings.pieceTexture}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          pieceTexture: e.target.value as PieceTexture,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                    >
                      <option value="plain">Classique</option>
                      <option value="wood">Bois</option>
                      <option value="stone">Pierre</option>
                      <option value="metal">Métal</option>
                      <option value="marble">Marbre</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Cases claires</span>
                    <input
                      type="color"
                      value={settings.boardLight}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, boardLight: e.target.value })
                      }
                      className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Cases foncées</span>
                    <input
                      type="color"
                      value={settings.boardDark}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, boardDark: e.target.value })
                      }
                      className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showOpponentTheme}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, showOpponentTheme: e.target.checked })
                    }
                    className="accent-sky-500"
                  />
                  <span>
                    Afficher le thème d’échiquier de l’adversaire en ligne (sinon votre thème personnel est conservé)
                  </span>
                </label>

                {onToggleHomeWidget && (
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showHomeWidget}
                      onChange={(e) => onToggleHomeWidget(e.target.checked)}
                      className="accent-sky-500"
                    />
                    <span>
                      Afficher le widget « Raccourcis du jour » sur l’écran d’accueil
                    </span>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 items-center">
                  <div className="grid grid-cols-4 w-36 aspect-square rounded-lg overflow-hidden border-2 border-slate-600">
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                      const isDark = (Math.floor(i / 4) + (i % 4)) % 2 === 1;
                      return (
                        <div
                          key={i}
                          style={{ backgroundColor: isDark ? sq2 : sq1 }}
                          className="flex items-center justify-center text-lg"
                        >
                          {i === 0 ? (
                            <ChessPieceArtwork
                              pieceId="builtin:K"
                              side="white"
                              texture={settings.pieceTexture}
                              lightColor={settings.pieceLight}
                              darkColor={settings.pieceDark}
                              mode="board"
                              className="w-7 h-7"
                            />
                          ) : i === 7 ? (
                            <ChessPieceArtwork
                              pieceId="builtin:K"
                              side="black"
                              texture={settings.pieceTexture}
                              lightColor={settings.pieceLight}
                              darkColor={settings.pieceDark}
                              mode="board"
                              className="w-7 h-7"
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={themeName}
                      onChange={(e) => setThemeName(e.target.value)}
                      placeholder="Nom du thème à sauvegarder"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleSaveThemePreset}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-400 text-xs font-semibold min-h-[40px]"
                    >
                      <BookmarkPlus className="w-4 h-4" />
                      <span>Sauver ce thème en bibliothèque</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
          </>
        )}

        {showCat('progress') && (
          <>
            {settingsCategory === 'all' && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                2. Profil, carte de combat & récompenses
              </div>
            )}
        {/* Dépliant Profil & Statistiques ÉOL */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('profile')}
            aria-expanded={Boolean(openSections.profile)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Profil joueur & Statistiques ÉOL
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                  <span>{profile.nickname || 'Joueur'}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-sky-400 font-semibold">
                    <Award className="w-3.5 h-3.5" />
                    {profile.eol} ÉOL
                  </span>
                  <span>· Niv. {level}</span>
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.profile ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.profile && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="sm:col-span-2 block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Pseudo (sans inscription ni e-mail)
                    </span>
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="Votre pseudo"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Couleur d’avatar</span>
                    <input
                      type="color"
                      value={profile.avatarColor || '#7ebcff'}
                      onChange={(e) =>
                        onUpdateProfile({ ...profile, avatarColor: e.target.value })
                      }
                      className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Emblème du profil</span>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(
                      new Set([
                        ...AVATAR_SYMBOLS,
                        ...unlockedEmblems,
                        ...(profile.botRebellionUnlocked ? ['🦄', '🤖'] : []),
                        ...(profile.botRebellion16Unlocked ? ['🐉', '☄'] : []),
                        ...(profile.botRespectUnlocked ? ['👑', '♾️', '◆'] : []),
                      ])
                    ).map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => onUpdateProfile({ ...profile, avatarSymbol: sym })}
                        aria-label={`Choisir l’emblème ${sym}`}
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center p-1 transition-transform active:scale-95 ${
                          profile.avatarSymbol === sym
                            ? 'border-sky-500 bg-sky-500/20 ring-2 ring-sky-400/40'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] hover:border-slate-400'
                        }`}
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center p-1"
                          style={{ backgroundColor: profile.avatarColor || '#7ebcff' }}
                        >
                          <ChessPieceArtwork
                            symbol={sym}
                            mode="emblem"
                            bgColor={profile.avatarColor || '#7ebcff'}
                            className="w-6 h-6"
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm min-h-[44px]"
                >
                  Enregistrer le profil
                </button>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-500">Niveau</div>
                  <div className="text-base font-bold font-mono-num">
                    {level} ({title})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Prochain palier</div>
                  <div className="text-base font-bold font-mono-num">{nextThreshold} ÉOL</div>
                </div>
                <div>
                  <div className="text-slate-500">Victoires / Nulles / Défaites</div>
                  <div className="text-base font-bold font-mono-num">
                    {profile.wins} / {profile.draws} / {profile.losses}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Parties jouées</div>
                  <div className="text-base font-bold font-mono-num">{profile.gamesPlayed}</div>
                </div>
                <div>
                  <div className="text-slate-500">Variantes découvertes</div>
                  <div className="text-base font-bold font-mono-num">
                    {profile.discoveredVariants?.length || 0}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Dépliant Carte de combat */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('battlecard')}
            aria-expanded={Boolean(openSections.battlecard)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0">
                <Swords className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Carte de combat
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Affiche VS avant chaque combat · Titre, pièce et style
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.battlecard ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.battlecard && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Aperçu de votre carte de combat
                </span>
                <BattleCard card={getBattleCardFromProfile(profile, true)} showOnlineDot size="normal" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Style de carte</span>
                  <select
                    value={profile.battleCardStyle || 'classic'}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        battleCardStyle: e.target.value as BattleCardStyle,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                  >
                    {BATTLE_CARD_STYLES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Titre doré (max 1)
                  </span>
                  <select
                    value={resolveEquippedTitle(profile) || '__none__'}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        equippedTitle: e.target.value,
                      })
                    }
                    disabled={unlockedGoldTitles.length === 0}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm disabled:opacity-55"
                  >
                    {unlockedGoldTitles.length === 0 ? (
                      <option value="__none__">Aucun titre doré débloqué</option>
                    ) : (
                      <>
                        <option value="__none__">Aucun</option>
                        {unlockedGoldTitles.map((t) => (
                          <option key={t} value={t}>
                            ✦ {t}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Titre nacré Ultra (max 1)
                  </span>
                  <select
                    value={resolveEquippedUltraTitle(profile) || '__none__'}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        equippedUltraTitle: e.target.value,
                      })
                    }
                    disabled={unlockedUltraTitleStrings.length === 0}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm disabled:opacity-55"
                  >
                    {unlockedUltraTitleStrings.length === 0 ? (
                      <option value="__none__">Aucun titre nacré débloqué</option>
                    ) : (
                      <>
                        <option value="__none__">Aucun</option>
                        {unlockedUltraTitleStrings.map((t) => (
                          <option key={t} value={t}>
                            ✧ {t}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </label>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Règle de la carte de combat : 1 titre maximum, sauf si vous combinez 1 titre doré + 1 titre nacré de coffre Ultra.
              </p>

              <div className="space-y-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  Pièce de transformation affichée à droite de la carte
                </span>
                <div className="flex flex-wrap gap-2">
                  {unlockedStreakRanks.map((r) => {
                    const active = (profile.equippedStreakPiece || unlockedStreakRanks[unlockedStreakRanks.length - 1]?.symbol) === r.symbol;
                    return (
                      <button
                        key={r.minDays}
                        type="button"
                        onClick={() =>
                          onUpdateProfile({ ...profile, equippedStreakPiece: r.symbol })
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] text-slate-300'
                        }`}
                      >
                        <span className="w-5 h-5 shrink-0 inline-flex items-center justify-center">
                          <ChessPieceArtwork symbol={r.symbol} side="gold" mode="board" className="w-5 h-5" />
                        </span>
                        <span>{r.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.showBattleIntro !== false}
                    onChange={(e) =>
                      onUpdateProfile({ ...profile, showBattleIntro: e.target.checked })
                    }
                    className="accent-sky-500"
                  />
                  <span>Afficher l’affiche VS avant chaque combat</span>
                </label>

                {onTestBattleIntro && (
                  <button
                    type="button"
                    onClick={onTestBattleIntro}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs min-h-[38px]"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Tester l’affiche VS</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Dépliant Éclats d’or */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('gold')}
            aria-expanded={Boolean(openSections.gold)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-400/5 border border-amber-400/35 flex items-center justify-center shrink-0">
                <GoldShardIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Éclats d’or
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono-num">
                  {goldCoins.toLocaleString('fr-FR')} éclat{goldCoins > 1 ? 's' : ''} · {unlockedEffects.length} récompense{unlockedEffects.length > 1 ? 's' : ''}
                  {pendingUltraBoxes > 0
                    ? ` · ${pendingUltraBoxes} Boîte${pendingUltraBoxes > 1 ? 's' : ''} Ultra`
                    : nextSmallMilestone
                      ? ` · prochain palier à ${nextSmallMilestone.coinsRequired} éclats`
                      : ''}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.gold ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.gold && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/15 via-amber-400/5 to-yellow-500/10 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-amber-200/80">Votre réserve d’éclats</div>
                  <div className="text-xl font-black font-mono-num text-amber-300 flex items-center gap-2 mt-0.5">
                    <GoldShardIcon className="w-5 h-5 shrink-0" />
                    <span>
                      {goldCoins} Éclat{goldCoins > 1 ? 's' : ''} d’or
                    </span>
                  </div>
                </div>
                <span className="text-xs text-slate-300 text-right max-w-[240px]">
                  {nextSmallMilestone
                    ? `Encore ${nextSmallMilestone.coinsRequired - goldCoins} éclat${nextSmallMilestone.coinsRequired - goldCoins > 1 ? 's' : ''} avant « ${nextSmallMilestone.label} ».`
                    : 'Vos éclats d’or débloquent des effets, pièces et thèmes au fil des parties.'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-2.5">
                  <div className="text-[11px] text-slate-400">Paliers ×10</div>
                  <div className="text-sm font-bold font-mono-num text-emerald-400">
                    {unlockedEffects.length} débloqué{unlockedEffects.length > 1 ? 's' : ''}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                    {nextSmallMilestone ? `prochain à ${nextSmallMilestone.coinsRequired} éclats` : 'palier max atteint'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-2.5">
                  <div className="text-[11px] text-slate-400">Paliers ×100</div>
                  <div className="text-sm font-bold font-mono-num text-sky-400">
                    {unlockedBigRewards.length} débloqué{unlockedBigRewards.length > 1 ? 's' : ''}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                    {nextBigMilestone ? `prochain à ${nextBigMilestone.coinsRequired} éclats` : 'palier max atteint'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-2.5">
                  <div className="text-[11px] text-slate-400">Titres ×1 000</div>
                  <div className="text-sm font-bold font-mono-num text-amber-300">
                    {unlockedTitles.length} obtenu{unlockedTitles.length > 1 ? 's' : ''}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                    prochain à {nextTitleInfo.threshold.toLocaleString('fr-FR')} éclats
                  </div>
                </div>
              </div>

              {/* Boîte Mystère Ultra */}
              <div className="quest-bg-nacree rounded-2xl border p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-50">
                      <Gift className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-300 shrink-0" />
                      <span>Boîte Mystère Ultra</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      Débloquée uniquement via une quête Prodigieuse (0,5 %) ou au palier des 100 000 éclats d’or. Contient au hasard entre 100 et 186 éclats, une pièce spéciale, un titre exclusif ou un plateau spécial.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Coffres ouverts
                    </div>
                    <div className="text-base font-extrabold font-mono-num text-fuchsia-700 dark:text-fuchsia-200">
                      {ultraBoxesOpened}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
                    <span>Palier 100 000 éclats d’or</span>
                    <span className="font-mono-num font-semibold">
                      {goldCoins >= GOLD_100K_BOX_THRESHOLD
                        ? 'Atteint ✓'
                        : `${goldCoins.toLocaleString('fr-FR')} / 100 000 (${gold100kProgressPct}%)`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/70 dark:bg-slate-950/60 border border-fuchsia-400/30 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 via-fuchsia-400 to-sky-400 transition-all"
                      style={{ width: `${Math.max(goldCoins > 0 ? 2 : 0, gold100kProgressPct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {pendingUltraBoxes > 0 && onOpenUltraBox && (
                    <button
                      type="button"
                      onClick={onOpenUltraBox}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-sm min-h-[42px]"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        Ouvrir la Boîte Mystère Ultra ({pendingUltraBoxes} prête
                        {pendingUltraBoxes > 1 ? 's' : ''})
                      </span>
                    </button>
                  )}
                  {pendingSmallUltraBoxes > 0 && onOpenSmallUltraBox && (
                    <button
                      type="button"
                      onClick={onOpenSmallUltraBox}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 font-extrabold text-xs shadow-sm min-h-[42px]"
                    >
                      <Gift className="w-4 h-4 shrink-0 text-amber-300" />
                      <span>
                        Ouvrir le Petit Coffre d’installation ({pendingSmallUltraBoxes})
                      </span>
                    </button>
                  )}
                </div>

                {(unlockedUltraPieces.length > 0 ||
                  unlockedUltraBoards.length > 0 ||
                  unlockedUltraTitles.length > 0) && (
                  <div className="pt-2 border-t border-slate-900/10 dark:border-white/15 space-y-2.5">
                    {unlockedUltraPieces.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Pièces spéciales débloquées ({unlockedUltraPieces.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {unlockedUltraPieces.map((piece) => (
                            <div
                              key={piece.id}
                              className="rounded-xl border border-slate-900/15 dark:border-white/20 bg-white/80 dark:bg-slate-950/60 p-2.5 flex items-center gap-2.5 text-xs"
                            >
                              <ChessPieceArtwork
                                pieceId={piece.id}
                                symbol={piece.symbol}
                                side="white"
                                lightColor={piece.light}
                                darkColor={piece.dark}
                                texture={piece.texture}
                                mode="board"
                                className="w-8 h-8 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {piece.name}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                                  {piece.powers || piece.customMoves}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {unlockedUltraBoards.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1">
                          <Grid className="w-3.5 h-3.5" />
                          <span>Plateaux spéciaux débloqués ({unlockedUltraBoards.length})</span>
                        </div>
                        <div className="space-y-1.5">
                          {unlockedUltraBoards.map((item) => {
                            const applied =
                              settings.boardTexture === item.board.texture &&
                              settings.boardLight.toLowerCase() === item.board.light.toLowerCase() &&
                              settings.boardDark.toLowerCase() === item.board.dark.toLowerCase();
                            return (
                              <div
                                key={item.rewardId}
                                className="rounded-xl border border-slate-900/15 dark:border-white/20 bg-white/80 dark:bg-slate-950/60 p-2.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-slate-100">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                    {item.description}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateSettings({
                                      ...settings,
                                      boardTexture: item.board.texture,
                                      boardLight: item.board.light,
                                      boardDark: item.board.dark,
                                    });
                                    onNotify(`Plateau « ${item.name} » appliqué !`);
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                    applied
                                      ? 'border border-emerald-500/60 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                  }`}
                                >
                                  {applied ? '✓ Appliqué' : 'Appliquer'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {unlockedUltraTitles.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Titres nacrés Ultra ({unlockedUltraTitles.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {unlockedUltraTitles.map((item) => {
                            const equipped = resolveEquippedUltraTitle(profile) === item.title;
                            return (
                              <button
                                key={item.rewardId}
                                type="button"
                                onClick={() => {
                                  onUpdateProfile({
                                    ...profile,
                                    equippedUltraTitle: equipped ? '__none__' : item.title,
                                  });
                                  onNotify(
                                    equipped
                                      ? `Titre nacré retiré : « ${item.title} »`
                                      : `Titre nacré équipé : « ${item.title} »`
                                  );
                                }}
                                className={`title-nacree-rainbow px-3 py-1.5 rounded-xl text-xs font-extrabold transition-transform active:scale-95 ${
                                  equipped ? 'ring-2 ring-slate-950 dark:ring-white' : 'opacity-90 hover:opacity-100'
                                }`}
                              >
                                ✧ {item.title}
                                {equipped ? ' ✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 1. Petites récompenses : tous les 10 */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setGoldSubOpen((p) => ({ ...p, small: !p.small }))}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#0f151f] text-left"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Petits paliers (tous les 10 éclats d’or)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {unlockedEffects.length} débloqué{unlockedEffects.length > 1 ? 's' : ''} — cartes, pièces, styles et sons
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      goldSubOpen.small ? 'rotate-180 text-sky-400' : ''
                    }`}
                  />
                </button>
                {goldSubOpen.small && (
                  <div className="p-3.5 space-y-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['all', 'Toutes'],
                          ['battle_card', 'Cartes'],
                          ['piece', 'Pièces'],
                          ['variant', 'Variantes'],
                          ['design', 'Design'],
                          ['visual', 'Plateau'],
                          ['sound', 'Son'],
                          ['victory', 'Victoire'],
                          ['emblem', 'Emblèmes'],
                        ] as const
                      ).map(([cat, lbl]) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSmallFilter(cat)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                            smallFilter === cat
                              ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                              : 'border-slate-700 bg-[#0c111a] text-slate-400'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const filteredUnlocked = unlockedEffects.filter(
                        (e) => smallFilter === 'all' || e.category === smallFilter
                      );
                      const upcoming = GOLD_EFFECT_MILESTONES.filter(
                        (m) =>
                          goldCoins < m.coinsRequired &&
                          (smallFilter === 'all' || m.category === smallFilter)
                      ).slice(0, 3);
                      const catLabels: Record<GoldEffectCategory, string> = {
                        visual: 'Plateau',
                        sound: 'Son',
                        victory: 'Victoire',
                        emblem: 'Emblème',
                        battle_card: 'Carte',
                        piece: 'Pièce',
                        design: 'Design',
                        variant: 'Variante',
                      };
                      return (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {filteredUnlocked.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Aucune petite récompense débloquée dans cette catégorie (paliers tous les 10 éclats d’or).
                            </p>
                          ) : (
                            filteredUnlocked.map((eff) => {
                              const active = isGoldEffectActive(profile, eff.id);
                              const canToggle =
                                eff.category === 'visual' ||
                                eff.category === 'sound' ||
                                eff.category === 'victory' ||
                                eff.category === 'battle_card';
                              return (
                                <div
                                  key={eff.id}
                                  className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl border text-xs ${
                                    active
                                      ? 'border-amber-500/40 bg-amber-500/10'
                                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f]'
                                  }`}
                                >
                                  <label
                                    className={`flex items-start gap-2.5 flex-1 ${
                                      canToggle ? 'cursor-pointer' : ''
                                    }`}
                                  >
                                    {canToggle && (
                                      <input
                                        type="checkbox"
                                        checked={active}
                                        onChange={(e) => {
                                          const prevDisabled = Array.isArray(profile.disabledGoldEffects)
                                            ? profile.disabledGoldEffects
                                            : [];
                                          const nextDisabled = e.target.checked
                                            ? prevDisabled.filter((id) => id !== eff.id)
                                            : Array.from(new Set([...prevDisabled, eff.id]));
                                          onUpdateProfile({
                                            ...profile,
                                            disabledGoldEffects: nextDisabled,
                                            goldEffectIds: undefined,
                                          });
                                        }}
                                        className="accent-amber-400 mt-0.5"
                                      />
                                    )}
                                    <div>
                                      <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                                        <span>{eff.label}</span>
                                        <span className="px-1.5 py-0.5 rounded-md border border-slate-700 text-[10px] text-slate-300">
                                          {catLabels[eff.category]}
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 font-mono-num text-amber-400">
                                          ({eff.coinsRequired}
                                          <GoldShardIcon className="w-3 h-3 shrink-0" />)
                                        </span>
                                      </div>
                                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                                        {eff.description}
                                      </div>
                                    </div>
                                  </label>
                                  {eff.category === 'sound' && (
                                    <button
                                      type="button"
                                      onClick={() => playGoldRewardPreview(eff.id, settings.volume)}
                                      className="px-2.5 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-semibold text-[11px] shrink-0"
                                    >
                                      Tester
                                    </button>
                                  )}
                                  {eff.pieceFinish && (() => {
                                    const finishApplied =
                                      settings.pieceTexture === eff.pieceFinish.texture &&
                                      settings.pieceLight.toLowerCase() ===
                                        eff.pieceFinish.light.toLowerCase() &&
                                      settings.pieceDark.toLowerCase() ===
                                        eff.pieceFinish.dark.toLowerCase();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateSettings({
                                            ...settings,
                                            pieceTexture: eff.pieceFinish!.texture,
                                            pieceLight: eff.pieceFinish!.light,
                                            pieceDark: eff.pieceFinish!.dark,
                                          });
                                          onNotify(
                                            `Finition « ${eff.pieceFinish!.label} » appliquée aux pièces !`
                                          );
                                        }}
                                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                          finishApplied
                                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                        }`}
                                      >
                                        {finishApplied ? '✓ Appliqué' : 'Appliquer'}
                                      </button>
                                    );
                                  })()}
                                  {eff.designPreset && (() => {
                                    const dp = eff.designPreset;
                                    const designApplied =
                                      (!dp.accent ||
                                        settings.accent.toLowerCase() === dp.accent.toLowerCase()) &&
                                      (!dp.boardTexture ||
                                        settings.boardTexture === dp.boardTexture) &&
                                      (!dp.boardLight ||
                                        settings.boardLight.toLowerCase() ===
                                          dp.boardLight.toLowerCase()) &&
                                      (!dp.boardDark ||
                                        settings.boardDark.toLowerCase() ===
                                          dp.boardDark.toLowerCase());
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateSettings({
                                            ...settings,
                                            ...(dp.accent ? { accent: dp.accent } : {}),
                                            ...(dp.boardTexture
                                              ? { boardTexture: dp.boardTexture }
                                              : {}),
                                            ...(dp.boardLight ? { boardLight: dp.boardLight } : {}),
                                            ...(dp.boardDark ? { boardDark: dp.boardDark } : {}),
                                          });
                                          onNotify(`Design « ${dp.label} » appliqué !`);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                          designApplied
                                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                        }`}
                                      >
                                        {designApplied ? '✓ Appliqué' : 'Appliquer'}
                                      </button>
                                    );
                                  })()}
                                </div>
                              );
                            })
                          )}
                          {upcoming.length > 0 && (
                            <div className="pt-2 space-y-1.5">
                              <div className="text-[11px] font-semibold text-slate-400">
                                Prochains paliers (tous les 10 éclats d’or) :
                              </div>
                              {upcoming.map((up) => (
                                <div
                                  key={up.id}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-800/80 bg-[#0c111a] text-xs opacity-80"
                                >
                                  <span className="text-slate-300 truncate">{up.label}</span>
                                  <span className="inline-flex items-center gap-1 font-mono-num text-amber-400 font-semibold shrink-0">
                                    {up.coinsRequired}
                                    <GoldShardIcon className="w-3 h-3 shrink-0" />
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* 2. Grosses récompenses : tous les 100 jusqu'à 10 000 */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setGoldSubOpen((p) => ({ ...p, big: !p.big }))}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#0f151f] text-left"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Grands paliers (tous les 100 éclats d’or)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {unlockedBigRewards.length} débloqué{unlockedBigRewards.length > 1 ? 's' : ''} — pièces mythiques, plateaux et variantes
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      goldSubOpen.big ? 'rotate-180 text-sky-400' : ''
                    }`}
                  />
                </button>
                {goldSubOpen.big && (
                  <div className="p-3.5 space-y-3 border-t border-slate-200 dark:border-slate-800">
                    {goldCoins >= 100 && (
                      <div className="space-y-2 pb-2 border-b border-slate-800">
                        <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5" />
                          <span>Récompense spéciale des 100 Éclats d’or (au choix)</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {GOLD_100_OPTIONS.map((opt) => {
                            const selected = profile.gold100Choice === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  onUpdateProfile({ ...profile, gold100Choice: opt.id });
                                  onNotify(
                                    opt.id === 'board_piece'
                                      ? 'Plateau « Nuit d’Or » et pièce « L’Étincelle » activés !'
                                      : 'Animation « Échec & Mat Signature » activée !'
                                  );
                                }}
                                className={`p-2.5 rounded-xl border text-left space-y-1 ${
                                  selected
                                    ? 'border-amber-400 bg-amber-500/15'
                                    : 'border-slate-800 bg-[#0c111a] hover:border-amber-400/50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-xs font-bold text-slate-100">{opt.title}</div>
                                  {selected && (
                                    <span className="text-[10px] font-bold text-amber-300 shrink-0">
                                      ✓ Choisi
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 leading-snug">{opt.description}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['all', 'Toutes'],
                          ['piece', 'Pièces'],
                          ['variant', 'Variantes'],
                          ['battle_card', 'Cartes'],
                          ['design', 'Design'],
                          ['board', 'Plateaux'],
                          ['sound_pack', 'Audio'],
                          ['prestige', 'Prestige'],
                        ] as const
                      ).map(([cat, lbl]) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setBigFilter(cat)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                            bigFilter === cat
                              ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                              : 'border-slate-700 bg-[#0c111a] text-slate-400'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const filteredBig = unlockedBigRewards.filter(
                        (r) => bigFilter === 'all' || r.category === bigFilter
                      );
                      const upcomingBig = BIG_GOLD_REWARDS.filter(
                        (r) =>
                          goldCoins < r.coinsRequired &&
                          (bigFilter === 'all' || r.category === bigFilter)
                      ).slice(0, 3);
                      return (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {filteredBig.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Aucune grosse récompense débloquée ici (paliers tous les 100 éclats jusqu’à 10 000 éclats).
                            </p>
                          ) : (
                            filteredBig.map((big) => {
                              const boardTheme = big.boardThemeId
                                ? PRESTIGE_BOARD_THEMES.find((b) => b.id === big.boardThemeId)
                                : undefined;
                              const isCardReward = big.category === 'battle_card';
                              const cardActive = isCardReward ? isGoldEffectActive(profile, big.id) : true;
                              return (
                                <div
                                  key={big.id}
                                  className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl border border-sky-500/35 bg-sky-500/10 text-xs"
                                >
                                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                    {isCardReward && (
                                      <input
                                        type="checkbox"
                                        checked={cardActive}
                                        onChange={(e) => {
                                          const prevDisabled = Array.isArray(profile.disabledGoldEffects)
                                            ? profile.disabledGoldEffects
                                            : [];
                                          const nextDisabled = e.target.checked
                                            ? prevDisabled.filter((id) => id !== big.id)
                                            : Array.from(new Set([...prevDisabled, big.id]));
                                          onUpdateProfile({
                                            ...profile,
                                            disabledGoldEffects: nextDisabled,
                                            goldEffectIds: undefined,
                                          });
                                        }}
                                        className="accent-amber-400 mt-0.5"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-100 flex items-center gap-1.5 flex-wrap">
                                        <span>{big.label}</span>
                                        <span className="inline-flex items-center gap-0.5 font-mono-num text-amber-400">
                                          ({big.coinsRequired.toLocaleString('fr-FR')}
                                          <GoldShardIcon className="w-3 h-3 shrink-0" />)
                                        </span>
                                      </div>
                                      <div className="text-slate-400 mt-0.5">{big.description}</div>
                                    </div>
                                  </div>
                                  {boardTheme && (() => {
                                    const boardApplied =
                                      settings.boardTexture === 'plain' &&
                                      settings.boardLight.toLowerCase() ===
                                        boardTheme.light.toLowerCase() &&
                                      settings.boardDark.toLowerCase() ===
                                        boardTheme.dark.toLowerCase();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateSettings({
                                            ...settings,
                                            boardTexture: 'plain',
                                            boardLight: boardTheme.light,
                                            boardDark: boardTheme.dark,
                                          });
                                          onNotify(`Plateau « ${boardTheme.name} » appliqué !`);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                          boardApplied
                                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                        }`}
                                      >
                                        {boardApplied ? '✓ Appliqué' : 'Appliquer'}
                                      </button>
                                    );
                                  })()}
                                  {big.pieceFinish && (() => {
                                    const finishApplied =
                                      settings.pieceTexture === big.pieceFinish.texture &&
                                      settings.pieceLight.toLowerCase() ===
                                        big.pieceFinish.light.toLowerCase() &&
                                      settings.pieceDark.toLowerCase() ===
                                        big.pieceFinish.dark.toLowerCase();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateSettings({
                                            ...settings,
                                            pieceTexture: big.pieceFinish!.texture,
                                            pieceLight: big.pieceFinish!.light,
                                            pieceDark: big.pieceFinish!.dark,
                                          });
                                          onNotify(`Finition « ${big.pieceFinish!.label} » appliquée !`);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                          finishApplied
                                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                        }`}
                                      >
                                        {finishApplied ? '✓ Appliqué' : 'Appliquer'}
                                      </button>
                                    );
                                  })()}
                                  {big.designPreset && (() => {
                                    const dp = big.designPreset;
                                    const designApplied =
                                      (!dp.accent ||
                                        settings.accent.toLowerCase() === dp.accent.toLowerCase()) &&
                                      (!dp.boardTexture ||
                                        settings.boardTexture === dp.boardTexture) &&
                                      (!dp.boardLight ||
                                        settings.boardLight.toLowerCase() ===
                                          dp.boardLight.toLowerCase()) &&
                                      (!dp.boardDark ||
                                        settings.boardDark.toLowerCase() ===
                                          dp.boardDark.toLowerCase()) &&
                                      (!dp.pieceTexture ||
                                        settings.pieceTexture === dp.pieceTexture) &&
                                      (!dp.pieceLight ||
                                        settings.pieceLight.toLowerCase() ===
                                          dp.pieceLight.toLowerCase()) &&
                                      (!dp.pieceDark ||
                                        settings.pieceDark.toLowerCase() ===
                                          dp.pieceDark.toLowerCase());
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateSettings({
                                            ...settings,
                                            ...(dp.accent ? { accent: dp.accent } : {}),
                                            ...(dp.boardTexture
                                              ? { boardTexture: dp.boardTexture }
                                              : {}),
                                            ...(dp.boardLight ? { boardLight: dp.boardLight } : {}),
                                            ...(dp.boardDark ? { boardDark: dp.boardDark } : {}),
                                            ...(dp.pieceTexture
                                              ? { pieceTexture: dp.pieceTexture }
                                              : {}),
                                            ...(dp.pieceLight ? { pieceLight: dp.pieceLight } : {}),
                                            ...(dp.pieceDark ? { pieceDark: dp.pieceDark } : {}),
                                          });
                                          onNotify(`Thème complet « ${dp.label} » appliqué !`);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                                          designApplied
                                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                        }`}
                                      >
                                        {designApplied ? '✓ Appliqué' : 'Appliquer'}
                                      </button>
                                    );
                                  })()}
                                  {big.category === 'sound_pack' && (
                                    <button
                                      type="button"
                                      onClick={() => playGoldRewardPreview('sound_grand_finale', settings.volume)}
                                      className="px-2.5 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/10 text-sky-300 font-semibold text-[11px] shrink-0"
                                    >
                                      Tester
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          )}
                          {upcomingBig.length > 0 && (
                            <div className="pt-2 space-y-1.5">
                              <div className="text-[11px] font-semibold text-slate-400">
                                Prochaines grosses récompenses (tous les 100 éclats d’or) :
                              </div>
                              {upcomingBig.map((up) => (
                                <div
                                  key={up.id}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-800/80 bg-[#0c111a] text-xs opacity-80"
                                >
                                  <span className="text-slate-300 truncate">{up.label}</span>
                                  <span className="inline-flex items-center gap-1 font-mono-num text-amber-400 font-semibold shrink-0">
                                    {up.coinsRequired.toLocaleString('fr-FR')}
                                    <GoldShardIcon className="w-3 h-3 shrink-0" />
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* 3. Titres honorifiques : tous les 1 000 jusqu'à l'infini */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setGoldSubOpen((p) => ({ ...p, titles: !p.titles }))}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#0f151f] text-left"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Titres honorifiques — Tous les 1 000 (1 000 → ∞)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Prochain titre à {nextTitleInfo.threshold.toLocaleString('fr-FR')} éclats d’or : « {nextTitleInfo.title} »
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      goldSubOpen.titles ? 'rotate-180 text-sky-400' : ''
                    }`}
                  />
                </button>
                {goldSubOpen.titles && (
                  <div className="p-3.5 space-y-3 border-t border-slate-200 dark:border-slate-800">
                    {goldCoins >= 1000 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-amber-300">
                          Choix du premier titre (1 000 éclats d’or) :
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {GOLD_1000_TITLES.map((t) => {
                            const selected = (profile.gold1000Choice || GOLD_1000_TITLES[0]) === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => {
                                  onUpdateProfile({
                                    ...profile,
                                    gold1000Choice: t,
                                    equippedTitle: t,
                                  });
                                  onNotify(`Premier titre choisi et équipé : ${t}`);
                                }}
                                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                                  selected
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                                    : 'border-slate-700 bg-[#0f151f] text-slate-300'
                                }`}
                              >
                                ✦ {t}
                                {selected ? ' ✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {unlockedGoldTitles.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Atteignez 1 000 Éclats d’or (ou battez les 8 premiers bots) pour débloquer votre premier titre doré. Un nouveau titre est débloqué tous les 1 000 éclats à l’infini !
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-300">
                          Titres dorés débloqués ({unlockedGoldTitles.length}) :
                        </div>
                        <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                          {unlockedGoldTitles.map((t) => {
                            const eq = resolveEquippedTitle(profile) === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => {
                                  onUpdateProfile({
                                    ...profile,
                                    equippedTitle: eq ? '__none__' : t,
                                  });
                                  onNotify(eq ? `Titre doré retiré : ${t}` : `Titre doré équipé : ${t}`);
                                }}
                                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                                  eq
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                                    : 'border-slate-700 bg-[#0f151f] text-slate-300 hover:border-amber-400/50'
                                }`}
                              >
                                ✦ {t}
                                {eq ? ' ✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {goldCoins >= 5000 && (
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <div className="text-xs font-semibold text-amber-300">
                          Titre sur mesure (5 000 Éclats d’or)
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={customTitleInput}
                            maxLength={40}
                            onChange={(e) => setCustomTitleInput(e.target.value)}
                            placeholder="Votre titre personnalisé..."
                            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const clean = customTitleInput.trim();
                              if (!clean) {
                                onNotify('Entrez un titre.');
                                return;
                              }
                              const mod = validateFamilyFriendlyText(clean, {
                                blockLinks: true,
                                label: 'Le titre',
                              });
                              if (!mod.ok) {
                                onNotify(mod.reason || 'Titre refusé.');
                                return;
                              }
                              onUpdateProfile({
                                ...profile,
                                customGoldTitle: clean,
                                equippedTitle: clean,
                              });
                              onNotify(`Titre personnalisé équipé : ${clean}`);
                            }}
                            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0"
                          >
                            Valider
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
          </>
        )}

        {showCat('app') && (
          <>
            {settingsCategory === 'all' && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                3. Audio, classements & aide
              </div>
            )}
        {/* Dépliant Son */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('sound')}
            aria-expanded={Boolean(openSections.sound)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Son
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {settings.sound ? `Effets activés (${settings.volume}%)` : 'Effets sonores coupés'}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.sound ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.sound && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.sound}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, sound: e.target.checked })
                  }
                  className="accent-sky-500"
                />
                <span>Effets sonores activés</span>
              </label>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Volume</span>
                  <span className="font-mono-num">{settings.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.volume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, volume: Number(e.target.value) })
                  }
                  className="w-full accent-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={() => playChessSound('move', true, settings.volume)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs min-h-[38px]"
              >
                <Volume2 className="w-4 h-4" />
                <span>Tester le son</span>
              </button>
            </div>
          )}
        </section>
          </>
        )}

        {showCat('community') && (
          <>
            {settingsCategory === 'all' && !showCat('app') && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                3. Classements, tutoriel & données
              </div>
            )}
        {/* Dépliant Classement ÉOL Cloud */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('leaderboard')}
            aria-expanded={Boolean(openSections.leaderboard)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Classement ÉOL Cloud
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {leaderboard.length > 0
                    ? `Top complet · ${leaderboard.length} joueur${leaderboard.length > 1 ? 's' : ''} Firebase`
                    : 'Voir tous les joueurs synchronisés avec Firebase'}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.leaderboard ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {openSections.leaderboard && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Tous les joueurs synchronisés avec Firebase ({leaderboard.length})</span>
                <button
                  type="button"
                  onClick={loadLeaderboard}
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Actualiser</span>
                </button>
              </div>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  Aucun joueur synchronisé pour le moment. Connecte Firebase pour apparaître en tête du classement !
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto pr-1">
                  {leaderboard.map((entry, idx) => {
                    const isSelf = Boolean(firebaseUser && firebaseUser.uid === entry.uid);
                    const rankClass =
                      idx === 0
                        ? 'text-amber-400 font-bold'
                        : idx === 1
                          ? 'text-slate-300 font-bold'
                          : idx === 2
                            ? 'text-orange-400 font-bold'
                            : 'text-slate-400';
                    return (
                      <div
                        key={entry.uid}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border ${
                          isSelf
                            ? 'border-sky-500/45 bg-sky-500/10'
                            : 'border-transparent bg-slate-50 dark:bg-[#0f151f]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-mono-num w-7 shrink-0 ${rankClass}`}>#{idx + 1}</span>
                          <span
                            className="w-7 h-7 rounded-md p-1 flex items-center justify-center shrink-0"
                            style={{ backgroundColor: entry.avatarColor || '#7ebcff' }}
                          >
                            <ChessPieceArtwork
                              symbol={entry.avatarSymbol || '♔'}
                              mode="emblem"
                              bgColor={entry.avatarColor || '#7ebcff'}
                              className="w-5 h-5"
                            />
                          </span>
                          <span className="font-semibold truncate">
                            {entry.nickname}
                            {isSelf ? ' (Vous)' : ''}
                          </span>
                        </div>
                        <span className="font-mono-num font-bold text-sky-400 shrink-0 pl-2">
                          {entry.eol} ÉOL
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dépliant Classement Éclats d'or Cloud */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('goldLeaderboard')}
            aria-expanded={Boolean(openSections.goldLeaderboard)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                <GoldShardIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Classement Éclats d’or Cloud
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {goldLeaderboard.length > 0
                    ? `Top complet · ${goldLeaderboard.length} joueur${goldLeaderboard.length > 1 ? 's' : ''} Firebase`
                    : 'Voir tous les collectionneurs d’éclats d’or Firebase'}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                openSections.goldLeaderboard ? 'rotate-180 text-amber-400' : ''
              }`}
            />
          </button>

          {openSections.goldLeaderboard && (
            <div className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Tous les joueurs synchronisés avec Firebase ({goldLeaderboard.length})</span>
                <button
                  type="button"
                  onClick={loadLeaderboard}
                  className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Actualiser</span>
                </button>
              </div>
              {goldLeaderboard.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  Aucun joueur synchronisé pour le moment. Connecte Firebase pour apparaître dans le classement des éclats d’or !
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto pr-1">
                  {goldLeaderboard.map((entry, idx) => {
                    const isSelf = Boolean(firebaseUser && firebaseUser.uid === entry.uid);
                    const rankClass =
                      idx === 0
                        ? 'text-amber-400 font-bold'
                        : idx === 1
                          ? 'text-slate-300 font-bold'
                          : idx === 2
                            ? 'text-orange-400 font-bold'
                            : 'text-slate-400';
                    return (
                      <div
                        key={entry.uid}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border ${
                          isSelf
                            ? 'border-amber-400/50 bg-amber-500/10'
                            : 'border-transparent bg-slate-50 dark:bg-[#0f151f]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-mono-num w-7 shrink-0 ${rankClass}`}>#{idx + 1}</span>
                          <span
                            className="w-7 h-7 rounded-md p-1 flex items-center justify-center shrink-0"
                            style={{ backgroundColor: entry.avatarColor || '#7ebcff' }}
                          >
                            <ChessPieceArtwork
                              symbol={entry.avatarSymbol || '♔'}
                              mode="emblem"
                              bgColor={entry.avatarColor || '#7ebcff'}
                              className="w-5 h-5"
                            />
                          </span>
                          <span className="font-semibold truncate">
                            {entry.nickname}
                            {isSelf ? ' (Vous)' : ''}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-400 shrink-0 pl-2">
                          <span>{(entry.goldCoins || 0).toLocaleString('fr-FR')}</span>
                          <GoldShardIcon className="w-3.5 h-3.5 shrink-0" />
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dépliant Tutoriel */}
        <section className="rounded-2xl border border-sky-500/30 bg-sky-500/5 overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('tutorial')}
            aria-expanded={Boolean(openSections.tutorial)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-sky-500/10 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-sky-400">Tutoriel</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Guide rapide du Cavalier
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-sky-400 shrink-0 transition-transform duration-200 ${
                openSections.tutorial ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openSections.tutorial && (
            <div className="px-5 pb-5 pt-4 border-t border-sky-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Revoir les explications rapides du Cavalier guide pour utiliser toutes les fonctions de Chess Lab.
              </p>
              <button
                type="button"
                onClick={onOpenTutorial}
                className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm min-h-[44px] shrink-0"
              >
                Lancer le tutoriel
              </button>
            </div>
          )}
        </section>

        {/* Dépliant Charte Tout Public & Sécurité */}
        <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('safety')}
            aria-expanded={Boolean(openSections.safety)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-emerald-500/10 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-emerald-400">
                  Espace Tout Public (tous âges)
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Sans publicité · Modération automatique
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-emerald-400 shrink-0 transition-transform duration-200 ${
                openSections.safety ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openSections.safety && (
            <div className="px-5 pb-5 pt-4 border-t border-emerald-500/20 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Chess Lab est conçu pour tous les âges : 100 % sans publicité, sans messagerie privée ouverte entre joueurs, avec modération automatique des pseudos, variantes publiques et commentaires (blocage des insultes et liens externes) ainsi qu’un bouton « Signaler / Masquer » dans Découvrir.
              </p>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('chesslab_hidden_reports_v1');
                  } catch {
                    // ignore
                  }
                  onNotify('Liste des contenus masqués réinitialisée.');
                }}
                className="text-xs text-slate-400 hover:text-slate-200 underline"
              >
                Réafficher les contenus masqués
              </button>
            </div>
          )}
        </section>

        {/* Dépliant Réinitialisation */}
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('reset')}
            aria-expanded={Boolean(openSections.reset)}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-rose-500/10 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-400" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-rose-400">
                  Zone de réinitialisation
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Effacer les données locales de cet appareil
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-rose-400 shrink-0 transition-transform duration-200 ${
                openSections.reset ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openSections.reset && (
            <div className="px-5 pb-5 pt-4 border-t border-rose-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Efface uniquement les données locales de cet appareil (vos variantes Cloud restent en sécurité si vous êtes connecté).
              </p>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-500/40 text-rose-400 text-sm min-h-[44px] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Effacer les données locales</span>
                </button>
              ) : (
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetAllData();
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold min-h-[44px]"
                  >
                    Confirmer l’effacement
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-4 py-2 rounded-xl border border-slate-600 text-sm min-h-[44px]"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
          </>
        )}
      </div>

      {infoModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setInfoModal(null)}
          >
            <div
              className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27] p-5 sm:p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Info className="w-5 h-5 text-sky-400 shrink-0" />
                <span>
                  {infoModal === 'firebase'
                    ? 'À quoi sert la synchronisation Firebase ?'
                    : 'À quoi sert d’installer Chess Lab ?'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {infoModal === 'firebase' ? (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <ul className="space-y-2.5">
                  <li className="flex gap-2">
                    <span className="font-bold text-sky-400 shrink-0">1.</span>
                    <span>
                      <strong>Sauvegarder tes créations et ton ÉOL :</strong> retrouve ton pseudo, tes statistiques et tes variantes si tu changes d’appareil, joues sur téléphone + PC ou vides ton navigateur.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-bold text-sky-400 shrink-0">2.</span>
                    <span>
                      <strong>Partager durablement tes variantes publiques :</strong> elles restent disponibles pour tout le monde dans « Découvrir », même si le serveur redémarre.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-bold text-sky-400 shrink-0">3.</span>
                    <span>
                      <strong>Apparaître dans les classements ÉOL et Éclats d’or Cloud :</strong> affiche ton rang parmi les joueurs synchronisés.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-bold text-sky-400 shrink-0">4.</span>
                    <span>
                      <strong>Enregistrer tes notes et commentaires :</strong> garde une trace permanente de tes étoiles et avis sur les variantes publiques.
                    </span>
                  </li>
                </ul>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                  100 % optionnel : sans Firebase, tu peux quand même jouer en ligne contre de vrais joueurs et découvrir les variantes publiques.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <li className="flex gap-2">
                  <span className="font-bold text-sky-400 shrink-0">•</span>
                  <span>
                    <strong>Icône directe sur l’écran d’accueil</strong> (Android, iPhone ou PC), comme une vraie application gratuite.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-bold text-sky-400 shrink-0">•</span>
                  <span>
                    <strong>Affichage en plein écran</strong> sans la barre d’adresse du navigateur, plus confortable pour jouer.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-bold text-sky-400 shrink-0">•</span>
                  <span>
                    <strong>Mode hors ligne :</strong> joue contre l’IA et modifie tes variantes locales même sans connexion internet.
                  </span>
                </li>
              </ul>
            )}

            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm min-h-[42px]"
            >
              Compris
            </button>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
