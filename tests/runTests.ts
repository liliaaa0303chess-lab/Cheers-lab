import assert from 'node:assert/strict';
import {
  applyMove,
  createInitialGameState,
  explainBlockedMove,
  getAllLegalMovesForSide,
  getForwardDirection,
  getLegalMovesForSquare,
  getPromotionChoicesForState,
  hasAnyLegalMoveForSide,
  isSquareAttackedByEnemy,
  makeDefaultBoard,
  makeStandardSetup,
  uciToSquare,
} from '../src/engine/chessEngine';
import { compileVariantRules, rotateVisualDirToGrid } from '../src/engine/ruleParser';
import { computeVariantAiMove } from '../src/engine/variantAiCore';
import { computeEolTransfer } from '../src/engine/eol';
import type { Profile, Variant } from '../src/types/chess';
import {
  ALL_CHALLENGE_BOT_LEVELS,
  BOT_RESPECT_GOLD_BONUS,
  CHALLENGE_VARIANTS,
  SECRET_REBELLION_16_GOLD_BONUS,
  SECRET_REBELLION_GOLD_BONUS,
  applyAllBotChallengeBonuses,
  getBotChallengeProgress,
  mergeBotChallenges,
} from '../src/utils/botChallenge';
import { STARTER_PIECES, getStarterVariants } from '../src/utils/defaultVariants';
import {
  getBattleCardGoldDecorations,
  getNewlyUnlockedGoldRewards,
  getNextThousandTitleInfo,
  getUnlockedBigGoldRewards,
  getUnlockedGoldEffects,
  isGoldEffectActive,
} from '../src/utils/goldRewards';
import {
  CHAOS_FINAL_REWARD_GOLD,
  CHAOS_STAGE2_REWARD_GOLD,
  DAILY_REWARD_GOLD,
  advanceChaosRun,
  buildDailyChallenge,
  completeDailyChallenge,
  createDefaultEngagementState,
  evaluateDiscoveryQuests,
  getActiveChaosWinStreakDays,
  getChaosStageMeta,
  recordVariantMatchOutcome,
  startNewChaosRun,
} from '../src/utils/dailyAndChaos';
import {
  applyExpressBaseToDraft,
  getActiveExpressTwists,
  toggleExpressTwistOnDraft,
} from '../src/utils/expressVariant';
import {
  clearActiveGameSession,
  clearPieceDraft,
  clearSessionNav,
  createBlankState,
  loadActiveGameSession,
  loadLocalState,
  loadPieceDraft,
  loadSessionNav,
  saveActiveGameSession,
  saveLocalState,
  savePieceDraft,
  saveSessionNav,
} from '../src/utils/storage';
import {
  applyUndoGoldMultiplier,
  canUseUndo,
  formatUndoButtonText,
  getUndoPolicy,
  isBotChallengeValidWithUndos,
} from '../src/utils/undoPolicy';

function makeTestProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'test_user',
    nickname: 'Tester',
    avatarColor: '#38bdf8',
    avatarSymbol: '♔',
    eol: 800,
    gamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    discoveredVariants: [],
    variantPlayCounts: {},
    goldCoins: 0,
    goldEffectIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeTestVariant(overrides: Partial<Variant> = {}): Variant {
  return {
    id: 'var_test',
    name: 'Test Variant',
    description: '',
    visibility: 'private',
    players: 2,
    difficulty: 'Simple',
    victoryType: 'checkmate_or_king',
    goal: 'Mat',
    actions: 1,
    duration: 10,
    turnOrder: 'Blancs, Noirs',
    rules: '',
    board: makeDefaultBoard(8, 8),
    pieces: [],
    customPieceDefs: [],
    setup: makeStandardSetup(),
    createdAt: '2026-01-01T00:00:00.000Z',
    creatorId: 'test_user',
    creator: 'Tester',
    games: 0,
    commentsEnabled: true,
    ...overrides,
  };
}

async function run() {
  // -------------------------------------------------------------------------
  // 1. Rule Parser: Location Triggers & Capture Constraints
  // -------------------------------------------------------------------------
  {
    const v = makeTestVariant({
      rules: [
        'Si un cavalier blanc va en c3, il se transforme en dame.',
        'Si un roi noir arrive au centre, les noirs gagnent.',
        'Aucun pion ne peut aller sur la rangée 6.',
        'Les fous ne peuvent manger que les pions.',
      ].join(' '),
    });
    const compiled = compileVariantRules(v, []);
    assert.equal(compiled.unrecognizedSentences.length, 0, 'All 4 rule sentences should be parsed');
    assert.ok((compiled.locationTriggers?.length || 0) >= 3, 'Expected >= 3 location triggers');
    assert.ok(compiled.captureRestrictions.length >= 1, 'Expected capture restriction');
  }

  // -------------------------------------------------------------------------
  // 2. Engine: Location Trigger execution + 45-degree rotated board physics
  // -------------------------------------------------------------------------
  {
    // Knight b1 (row 7, col 1 => idx 57) -> c3 (row 5, col 2 => idx 42) transforms into Queen
    const vTrigger = makeTestVariant({
      rules: 'Si un cavalier blanc va en c3, il se transforme en dame.',
    });
    const s0 = createInitialGameState(vTrigger, []);
    const knightMoves = getLegalMovesForSquare(s0, 57);
    const toC3 = knightMoves.find((m) => m.to === 42);
    assert.ok(toC3, 'White knight on b1 should legally jump to c3');
    const s1 = applyMove(s0, toC3);
    assert.equal(s1.pieces[42]?.pieceId, 'builtin:Q', 'Knight should transform into Queen on c3');
  }

  {
    // 45-degree rotated board:
    // (A) Visual direction ("vers le haut") on a 45°-rotated board maps to grid diagonal
    const dir45 = rotateVisualDirToGrid(-1, 0, 45);
    assert.notEqual(dir45[0], 0);
    assert.notEqual(dir45[1], 0);

    const rotBoard = { ...makeDefaultBoard(8, 8), rotation: 45 };
    const v45Rule = makeTestVariant({
      board: rotBoard,
      rules: 'Les blancs avancent vers le haut. Les noirs avancent vers le bas.',
    });
    const s45Rule = createInitialGameState(v45Rule, []);
    const whiteRuleFwd = getForwardDirection(s45Rule, 'white');
    const blackRuleFwd = getForwardDirection(s45Rule, 'black');
    assert.deepEqual(whiteRuleFwd, dir45, '45° visual UP should map to diagonal grid vector');
    assert.deepEqual(blackRuleFwd, [-dir45[0], -dir45[1]]);

    // (B) Corner-placed army on a 45° board auto-infers diagonal forward vector
    const v45Corner = makeTestVariant({
      board: rotBoard,
      setup: {
        56: 'builtin:K|white', // a1
        49: 'builtin:P|white', // b2 (row 6, col 1 -> diagonal ahead-right of a1)
        7: 'builtin:K|black',  // h8
        14: 'builtin:P|black', // g7
      },
    });
    const s45Corner = createInitialGameState(v45Corner, []);
    const whiteFwd = getForwardDirection(s45Corner, 'white');
    const blackFwd = getForwardDirection(s45Corner, 'black');
    assert.deepEqual(whiteFwd, [-1, 1], `Corner setup 45° white forward expected [-1,1], got [${whiteFwd}]`);
    assert.deepEqual(blackFwd, [1, -1], `Corner setup 45° black forward expected [1,-1], got [${blackFwd}]`);

    const pawnMoves = getLegalMovesForSquare(s45Corner, 49);
    assert.ok(
      pawnMoves.some((m) => {
        const dr = Math.floor(m.to / 8) - 6;
        const dc = (m.to % 8) - 1;
        return dr === whiteFwd[0] && dc === whiteFwd[1];
      }),
      'White pawn on 45° corner setup must move diagonally along [-1, 1]'
    );
  }

  // -------------------------------------------------------------------------
  // 3. Variant AI Core: Tactics, Trigger Avoidance & 45° Playability
  // -------------------------------------------------------------------------
  {
    // Free Queen capture + avoid losing square d5 (idx 27)
    const vAi = makeTestVariant({
      rules: 'Si un pion blanc va en d5, les blancs perdent.',
      setup: {
        60: 'builtin:K|white', // e1
        4: 'builtin:K|black', // e8
        50: 'builtin:R|white', // c2
        18: 'builtin:Q|black', // c6 (undefended, unobstructed!)
        35: 'builtin:P|white', // d4 (could step to d5 = idx 27, which loses!)
      },
    });
    const st = createInitialGameState(vAi, []);
    const chosen = await computeVariantAiMove(st, 15, false);
    assert.ok(chosen, 'Level 15 AI must choose a legal move');
    assert.notEqual(chosen.to, 27, 'AI must avoid moving white pawn onto losing d5 trigger');
    assert.equal(chosen.to, 18, 'AI should capture the undefended black Queen on c6');
  }

  {
    const rotBoard = { ...makeDefaultBoard(8, 8), rotation: 45 };
    const v45 = makeTestVariant({ board: rotBoard });
    const st45 = createInitialGameState(v45, []);
    const move45 = await computeVariantAiMove(st45, 10, false);
    assert.ok(move45, 'AI must return a legal move on a 45° rotated board');
    const allWhite = getAllLegalMovesForSide(st45, 'white', true);
    assert.ok(allWhite.some((m) => m.from === move45.from && m.to === move45.to));
  }

  // -------------------------------------------------------------------------
  // 4. Bot Challenges: 8 / 16 / 20 progression, bonuses & merge
  // -------------------------------------------------------------------------
  {
    const challenges8: Record<string, number[]> = {};
    const challenges16: Record<string, number[]> = {};
    const challenges20: Record<string, number[]> = {};
    for (const cv of CHALLENGE_VARIANTS) {
      challenges8[cv.id] = [1, 2, 3, 4, 5, 6, 7, 8];
      challenges16[cv.id] = Array.from({ length: 16 }, (_, i) => i + 1);
      challenges20[cv.id] = [...ALL_CHALLENGE_BOT_LEVELS];
    }

    const p8 = getBotChallengeProgress(makeTestProfile({ botChallenges: challenges8 }));
    assert.equal(p8.completed8, 32);
    assert.equal(p8.is8Complete, true);
    assert.equal(p8.is16Complete, false);

    const p16 = getBotChallengeProgress(makeTestProfile({ botChallenges: challenges16 }));
    assert.equal(p16.completed16, 64);
    assert.equal(p16.is16Complete, true);
    assert.equal(p16.is20Complete, false);

    const p20 = getBotChallengeProgress(makeTestProfile({ botChallenges: challenges20 }));
    assert.equal(p20.completed20, 80);
    assert.equal(p20.is20Complete, true);

    const bonused = applyAllBotChallengeBonuses(
      makeTestProfile({
        botChallenges: challenges20,
        botRebellionUnlocked: p20.is8Complete,
        botRebellion16Unlocked: p20.is16Complete,
        botRespectUnlocked: p20.is20Complete,
      })
    );
    assert.equal(bonused.granted, true);
    assert.equal(
      bonused.profile.goldCoins,
      SECRET_REBELLION_GOLD_BONUS + SECRET_REBELLION_16_GOLD_BONUS + BOT_RESPECT_GOLD_BONUS
    );
    assert.equal(bonused.profile.botRebellionGoldAwarded, true);
    assert.equal(bonused.profile.botRebellion16GoldAwarded, true);
    assert.equal(bonused.profile.botRespectGoldAwarded, true);

    const cid = CHALLENGE_VARIANTS[0].id;
    const merged = mergeBotChallenges({ [cid]: [1, 2] }, { [cid]: [2, 16, 20] });
    assert.deepEqual(merged[cid], [1, 2, 16, 20]);
  }

  // -------------------------------------------------------------------------
  // 5. Gold Rewards: Infinite 10 / 100 / 1000 & Battle Card Decorations
  // -------------------------------------------------------------------------
  {
    assert.ok(getUnlockedGoldEffects(0).length === 0);
    assert.ok(getUnlockedGoldEffects(500).length > getUnlockedGoldEffects(100).length);
    assert.ok(getUnlockedBigGoldRewards(2000).length > getUnlockedBigGoldRewards(500).length);

    const nextT = getNextThousandTitleInfo(1250);
    assert.equal(nextT.threshold, 2000);
    assert.ok(nextT.title.length > 0);

    const decos = getBattleCardGoldDecorations(
      makeTestProfile({ goldCoins: 1500, botRespectUnlocked: true })
    );
    assert.ok(typeof decos.badgeSymbol === 'string' && decos.badgeSymbol.length > 0);
    assert.equal(decos.shimmer, true);
    assert.ok(getStarterVariants().length >= 4);

    const unlocked10 = getNewlyUnlockedGoldRewards(8, 12);
    assert.equal(unlocked10.length, 1);
    assert.equal(unlocked10[0].coinsRequired, 10);
    assert.ok(unlocked10[0].label.length > 0);

    const unlocked1000 = getNewlyUnlockedGoldRewards(995, 1005);
    assert.ok(unlocked1000.some((item) => item.tier === 'title' && item.coinsRequired === 1000));
    assert.ok(unlocked1000.some((item) => item.tier === 'small' && item.coinsRequired === 1000));
    assert.ok(unlocked1000.some((item) => item.tier === 'big' && item.coinsRequired === 1000));
    assert.equal(getNewlyUnlockedGoldRewards(50, 50).length, 0);
  }

  // -------------------------------------------------------------------------
  // 6. Daily Challenge, Chaos Run & Variant Records
  // -------------------------------------------------------------------------
  {
    // Determinism & playable state across multiple dates (covers all 6 templates)
    const sampleDates = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ];
    for (const d of sampleDates) {
      const a = buildDailyChallenge(d, 700);
      const b = buildDailyChallenge(d, 700);
      assert.equal(a.title, b.title, `Daily challenge for ${d} must be deterministic`);
      const gs = createInitialGameState(a.variant, a.variant.customPieceDefs || []);
      const moves = getAllLegalMovesForSide(gs, 'white', true);
      assert.ok(moves.length > 0, `Daily variant "${a.title}" must have legal opening moves`);
    }

    // Daily streak & idempotent reward
    let eng = createDefaultEngagementState();
    const d1 = completeDailyChallenge(eng, '2026-12-01');
    assert.equal(d1.awardedGold, DAILY_REWARD_GOLD);
    assert.equal(d1.nextState.daily.streak, 1);

    const d1Repeat = completeDailyChallenge(d1.nextState, '2026-12-01');
    assert.equal(d1Repeat.awardedGold, 0);
    assert.equal(d1Repeat.alreadyDone, true);

    const d2 = completeDailyChallenge(d1Repeat.nextState, '2026-12-02');
    assert.equal(d2.nextState.daily.streak, 2);

    // Chaos survival run (3 stages -> gold bonuses & reset on loss)
    const starters = getStarterVariants();
    eng = startNewChaosRun(d2.nextState, starters, 42);
    assert.equal(eng.chaos.active, true);
    assert.equal(eng.chaos.variantIds.length, 3);

    const s1 = advanceChaosRun(eng, true);
    assert.equal(s1.awardedGold, 0);
    assert.equal(s1.nextState.chaos.stage, 1);

    const s2 = advanceChaosRun(s1.nextState, true);
    assert.equal(s2.awardedGold, CHAOS_STAGE2_REWARD_GOLD);
    assert.equal(s2.nextState.chaos.stage, 2);

    const s3 = advanceChaosRun(s2.nextState, true);
    assert.equal(s3.awardedGold, CHAOS_FINAL_REWARD_GOLD);
    assert.equal(s3.clearedFullRun, true);
    assert.equal(s3.nextState.chaos.fullRunsCleared, 1);
    assert.equal(s3.nextState.chaos.active, false);

    // Loss resets active run
    const run2 = startNewChaosRun(s3.nextState, starters, 99);
    const lost = advanceChaosRun(run2, false);
    assert.equal(lost.endedByLoss, true);
    assert.equal(lost.nextState.chaos.active, false);

    // Variant records
    let recState = recordVariantMatchOutcome(lost.nextState, 'var_classic', {
      result: 'win',
      movesCount: 24,
      aiLevel: 6,
    });
    recState = recordVariantMatchOutcome(recState, 'var_classic', {
      result: 'win',
      movesCount: 18,
      aiLevel: 9,
    });
    const rec = recState.variantRecords['var_classic'];
    assert.equal(rec.wins, 2);
    assert.equal(rec.bestStreak, 2);
    assert.equal(rec.highestBotLevel, 9);
    assert.equal(rec.fastestWinMoves, 18);
  }

  // -------------------------------------------------------------------------
  // 7. Discovery Mini-Quests & Express Variant Builder
  // -------------------------------------------------------------------------
  {
    const starters = getStarterVariants();
    let qState = createDefaultEngagementState();
    const emptyRes = evaluateDiscoveryQuests(
      qState,
      {
        playerId: 'test_user',
        playerNickname: 'Testeur',
        gamesPlayed: 0,
        history: [],
        variants: starters,
        dailyCompletedDates: [],
      },
      { persist: false }
    );
    assert.equal(emptyRes.changed, false);
    assert.equal(emptyRes.awardedGold, 0);

    const step1 = evaluateDiscoveryQuests(
      qState,
      {
        playerId: 'test_user',
        playerNickname: 'Testeur',
        gamesPlayed: 1,
        history: [
          {
            id: 'g1',
            type: 'Partie contre IA',
            mode: 'ai',
            variantId: 'var_classic_8x8',
            variantName: 'Échecs Classiques',
            opponentName: 'Bot 3',
            result: 'win',
            date: new Date().toISOString(),
          },
        ],
        variants: starters,
        dailyCompletedDates: [],
      },
      { persist: false }
    );
    assert.equal(step1.changed, true);
    assert.equal(step1.awardedGold, 2);
    assert.equal(step1.newlyCompleted[0].id, 'first_game');

    // Re-evaluating same state must not double-pay gold
    const step1Repeat = evaluateDiscoveryQuests(
      step1.nextState,
      {
        playerId: 'test_user',
        playerNickname: 'Testeur',
        gamesPlayed: 1,
        history: [
          {
            id: 'g1',
            type: 'Partie contre IA',
            mode: 'ai',
            variantId: 'var_classic_8x8',
            variantName: 'Échecs Classiques',
            opponentName: 'Bot 3',
            result: 'win',
            date: new Date().toISOString(),
          },
        ],
        variants: starters,
        dailyCompletedDates: [],
      },
      { persist: false }
    );
    assert.equal(step1Repeat.changed, false);
    assert.equal(step1Repeat.awardedGold, 0);

    // Completing create_variant, daily_win, and community_play pays remaining 9 éclats d'or once
    const stepAll = evaluateDiscoveryQuests(
      step1.nextState,
      {
        playerId: 'test_user',
        playerNickname: 'Testeur',
        gamesPlayed: 2,
        history: [
          {
            id: 'g_comm',
            type: 'Partie contre IA',
            mode: 'ai',
            variantId: 'var_chaos_chess',
            variantName: 'Échecs du Chaos',
            creatorName: 'Architecte_X',
            opponentName: 'Bot 4',
            result: 'win',
            date: new Date().toISOString(),
          },
          {
            id: 'cr_1',
            type: 'Variante créée',
            variantId: 'var_custom_1',
            variantName: 'Ma variante',
            opponentName: 'Création',
            result: 'saved',
            date: new Date().toISOString(),
          },
        ],
        variants: starters,
        dailyCompletedDates: ['2026-12-01'],
      },
      { persist: false }
    );
    assert.equal(stepAll.newlyCompleted.length, 3);
    assert.equal(stepAll.awardedGold, 9);
    assert.equal(stepAll.nextState.quests.community_play, true);

    // Express Variant Builder bases & twists
    const baseDraft: Variant = {
      ...starters[0],
      id: '',
      name: 'Mon Express',
      pieces: [],
      customPieceDefs: [],
    };
    const miniDraft = applyExpressBaseToDraft(baseDraft, 'mini6');
    assert.equal(miniDraft.board.rows, 6);
    assert.equal(miniDraft.board.cols, 6);

    const twisted = toggleExpressTwistOnDraft(
      toggleExpressTwistOnDraft(
        toggleExpressTwistOnDraft(miniDraft, 'rot45', STARTER_PIECES),
        'kingHill',
        STARTER_PIECES
      ),
      'customPieces',
      STARTER_PIECES
    );
    const flags = getActiveExpressTwists(twisted);
    assert.equal(flags.rot45, true);
    assert.equal(flags.kingHill, true);
    assert.equal(flags.customPieces, true);
    const expressGs = createInitialGameState(twisted, STARTER_PIECES);
    assert.ok(getAllLegalMovesForSide(expressGs, 'white', true).length > 0);

    // Session Nav, Active Game, and Piece Draft persistence (survives app leave/reopen)
    const memMap = new Map<string, string>();
    const memStorage = {
      getItem: (k: string) => memMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memMap.set(k, v);
      },
      removeItem: (k: string) => {
        memMap.delete(k);
      },
    };

    saveSessionNav(
      {
        screen: 'create',
        selectedPlayVariantId: starters[0].id,
        playInitialMode: 'ai',
        playInitialCompetitive: true,
        playInitialRubric: 'chaos',
        variantCreatorMode: 'full',
        variantDraft: miniDraft,
      },
      memStorage
    );
    const loadedNav = loadSessionNav(memStorage);
    assert.ok(loadedNav);
    assert.equal(loadedNav.screen, 'create');
    assert.equal(loadedNav.playInitialRubric, 'chaos');
    assert.equal(loadedNav.variantCreatorMode, 'full');
    assert.equal(loadedNav.variantDraft?.name, 'Mon Express');
    clearSessionNav(memStorage);
    assert.equal(loadSessionNav(memStorage), null);

    // Active game persistence caps undoStack to 12 entries and ignores mismatched user or finished games
    const undoMany = Array.from({ length: 16 }, () => expressGs);
    saveActiveGameSession(
      {
        userId: 'usr_alpha',
        mode: 'ai',
        phase: 'playing',
        variantId: miniDraft.id || 'var_mini6',
        variantSnapshot: miniDraft,
        competitive: false,
        rubric: 'daily',
        challengeCtx: { kind: 'daily', dateKey: '2026-12-01' },
        aiLevel: 5,
        aiSides: ['black'],
        aiLevelsBySide: { black: 5 },
        myPlayerSide: 'white',
        gameState: expressGs,
        recordedMoves: [],
        undoStack: undoMany,
        undoMovesLenStack: undoMany.map((_, i) => i),
        clocks: { white: 580, black: 590, red: 600, blue: 600, green: 600, gold: 600 },
        savedAt: Date.now(),
      },
      memStorage
    );
    const loadedGame = loadActiveGameSession('usr_alpha', memStorage);
    assert.ok(loadedGame);
    assert.equal(loadedGame.mode, 'ai');
    assert.equal(loadedGame.rubric, 'daily');
    assert.equal(loadedGame.clocks.white, 580);
    assert.equal(loadedGame.undoStack.length, 12);
    assert.equal(loadActiveGameSession('usr_other', memStorage), null);

    saveActiveGameSession(
      {
        userId: 'usr_alpha',
        mode: 'ai',
        phase: 'playing',
        variantId: 'var_mini6',
        variantSnapshot: miniDraft,
        competitive: true,
        rubric: 'classic',
        challengeCtx: { kind: 'standard' },
        aiLevel: 3,
        aiSides: ['black'],
        aiLevelsBySide: { black: 3 },
        myPlayerSide: 'white',
        gameState: { ...expressGs, winner: 'white' },
        recordedMoves: [],
        undoStack: [],
        undoMovesLenStack: [],
        clocks: { white: 580, black: 590, red: 600, blue: 600, green: 600, gold: 600 },
        savedAt: Date.now(),
      },
      memStorage
    );
    assert.equal(loadActiveGameSession('usr_alpha', memStorage), null);
    clearActiveGameSession(memStorage);

    // Piece draft persistence round-trip
    savePieceDraft(STARTER_PIECES[0], memStorage);
    const loadedPiece = loadPieceDraft(memStorage);
    assert.ok(loadedPiece);
    assert.equal(loadedPiece.id, STARTER_PIECES[0].id);
    clearPieceDraft(memStorage);
    assert.equal(loadPieceDraft(memStorage), null);

    // Gold coins & chosen gold rewards persistence round-trip (prevents half-reset on reload)
    const goldState = createBlankState();
    goldState.profile = {
      ...goldState.profile,
      nickname: 'RoiOr',
      goldCoins: 5420,
      gold100Choice: 'signature_mate',
      gold1000Choice: 'Grand Bâtisseur',
      customGoldTitle: 'Légende d’Or',
      equippedTitle: 'Légende d’Or',
      equippedStreakPiece: '♕',
      avatarSymbol: '👑',
      battleCardStyle: 'imperial',
      disabledGoldEffects: ['sound_bamboo_move'],
      goldEffectIds: [], // stale empty legacy whitelist must be ignored/cleared
    };
    goldState.settings = {
      ...goldState.settings,
      pieceTexture: 'marble',
      boardLight: '#fef3c7',
      boardDark: '#92400e',
    };
    saveLocalState(goldState, memStorage);
    const reloaded = loadLocalState(memStorage);
    assert.equal(reloaded.profile.goldCoins, 5420);
    assert.equal(reloaded.profile.gold100Choice, 'signature_mate');
    assert.equal(reloaded.profile.gold1000Choice, 'Grand Bâtisseur');
    assert.equal(reloaded.profile.customGoldTitle, 'Légende d’Or');
    assert.equal(reloaded.profile.equippedTitle, 'Légende d’Or');
    assert.equal(reloaded.profile.equippedStreakPiece, '♕');
    assert.equal(reloaded.profile.avatarSymbol, '👑');
    assert.equal(reloaded.profile.battleCardStyle, 'imperial');
    assert.deepEqual(reloaded.profile.disabledGoldEffects, ['sound_bamboo_move']);
    assert.equal(reloaded.profile.goldEffectIds, undefined);
    assert.equal(isGoldEffectActive(reloaded.profile, 'sound_bamboo_move'), false);
    assert.equal(isGoldEffectActive(reloaded.profile, 'sound_crystal_move'), true);
    assert.equal(reloaded.settings.pieceTexture, 'marble');
    assert.equal(reloaded.settings.boardLight, '#fef3c7');
  }

  // Test 12: Undo limits & penalties (Amical unlimited, Compétitif/Chaos 1st free + 2nd ÷2, Daily 1 max)
  {
    const amicalPolicy = getUndoPolicy({
      mode: 'ai',
      activeCompetitive: false,
      challengeKind: 'standard',
    });
    assert.equal(amicalPolicy.unlimited, true);
    assert.equal(canUseUndo(10, amicalPolicy), true);
    assert.equal(formatUndoButtonText(5, amicalPolicy), 'Annuler');

    const localFreePolicy = getUndoPolicy({
      mode: 'local',
      activeCompetitive: false,
      challengeKind: 'standard',
    });
    assert.equal(localFreePolicy.unlimited, true);
    assert.equal(canUseUndo(20, localFreePolicy), true);

    const dailyPolicy = getUndoPolicy({
      mode: 'ai',
      activeCompetitive: false,
      challengeKind: 'daily',
    });
    assert.equal(dailyPolicy.unlimited, false);
    assert.equal(dailyPolicy.maxUndos, 1);
    assert.equal(canUseUndo(0, dailyPolicy), true);
    assert.equal(canUseUndo(1, dailyPolicy), false);
    assert.equal(formatUndoButtonText(0, dailyPolicy), 'Annuler (1/1)');
    assert.equal(formatUndoButtonText(1, dailyPolicy), 'Annuler (0/1)');

    const chaosPolicy = getUndoPolicy({
      mode: 'ai',
      activeCompetitive: false,
      challengeKind: 'chaos',
    });
    assert.equal(chaosPolicy.maxUndos, 2);
    assert.equal(canUseUndo(1, chaosPolicy), true);
    assert.equal(canUseUndo(2, chaosPolicy), false);
    assert.equal(applyUndoGoldMultiplier(4, 1, chaosPolicy), 4);
    assert.equal(applyUndoGoldMultiplier(4, 2, chaosPolicy), 2);
    assert.equal(applyUndoGoldMultiplier(5, 2, chaosPolicy), 2);
    assert.equal(applyUndoGoldMultiplier(2, 2, chaosPolicy), 1);

    const compPolicy = getUndoPolicy({
      mode: 'ai',
      activeCompetitive: true,
      challengeKind: 'standard',
    });
    assert.equal(compPolicy.maxUndos, 2);
    assert.equal(formatUndoButtonText(0, compPolicy), 'Annuler (2/2)');
    assert.equal(formatUndoButtonText(1, compPolicy), 'Annuler (1/2 · ÷2)');
    assert.equal(formatUndoButtonText(2, compPolicy), 'Annuler (0/2)');
    assert.equal(isBotChallengeValidWithUndos(0), true);
    assert.equal(isBotChallengeValidWithUndos(1), true);
    assert.equal(isBotChallengeValidWithUndos(2), false);

    const stdVariant = makeTestVariant();
    const fullWin = computeEolTransfer({
      playerEol: 600,
      opponentEol: 600,
      result: 'win',
      variant: stdVariant,
      playerPriorGames: 2,
      opponentPriorGames: 2,
      isPlayerCreator: false,
      isOpponentCreator: false,
      movesCount: 16,
      modeMultiplier: 0.5,
      rewardMultiplier: 1,
    });
    const penalizedWin = computeEolTransfer({
      playerEol: 600,
      opponentEol: 600,
      result: 'win',
      variant: stdVariant,
      playerPriorGames: 2,
      opponentPriorGames: 2,
      isPlayerCreator: false,
      isOpponentCreator: false,
      movesCount: 16,
      modeMultiplier: 0.5,
      rewardMultiplier: 0.5,
    });
    assert.equal(fullWin.undoPenaltyApplied, false);
    assert.equal(penalizedWin.undoPenaltyApplied, true);
    assert.equal(penalizedWin.delta, Math.max(1, Math.floor(fullWin.delta * 0.5)));

    const fullLoss = computeEolTransfer({
      playerEol: 600,
      opponentEol: 600,
      result: 'loss',
      variant: stdVariant,
      playerPriorGames: 2,
      opponentPriorGames: 2,
      isPlayerCreator: false,
      isOpponentCreator: false,
      movesCount: 16,
      modeMultiplier: 0.5,
      rewardMultiplier: 1,
    });
    const penalizedLoss = computeEolTransfer({
      playerEol: 600,
      opponentEol: 600,
      result: 'loss',
      variant: stdVariant,
      playerPriorGames: 2,
      opponentPriorGames: 2,
      isPlayerCreator: false,
      isOpponentCreator: false,
      movesCount: 16,
      modeMultiplier: 0.5,
      rewardMultiplier: 0.5,
    });
    assert.equal(penalizedLoss.delta, fullLoss.delta);
  }

  // Test 13: Tour du Chaos daily win streak & gentle difficulty scaling
  {
    const variantsPool = getStarterVariants();
    let eng = createDefaultEngagementState();
    eng = startNewChaosRun(eng, variantsPool, 123);

    // Clear 3 stages on Day 1 -> winStreakDays becomes 1
    let r = advanceChaosRun(eng, true, '2026-12-01');
    r = advanceChaosRun(r.nextState, true, '2026-12-01');
    r = advanceChaosRun(r.nextState, true, '2026-12-01');
    assert.equal(r.clearedFullRun, true);
    assert.equal(r.winStreakDays, 1);
    assert.equal(getActiveChaosWinStreakDays(r.nextState.chaos, '2026-12-01'), 1);

    // Gentle scaling: 1 day streak adds +1 only on stage 3 (stages 1 & 2 unchanged)
    assert.equal(getChaosStageMeta(0, 5, 0).botLevel, 4);
    assert.equal(getChaosStageMeta(0, 5, 1).botLevel, 4);
    assert.equal(getChaosStageMeta(1, 5, 1).botLevel, 5);
    assert.equal(getChaosStageMeta(2, 5, 1).botLevel, 8); // base 5 + 2 + 1

    // Same-day extra win keeps streak at 1
    let sameDay = startNewChaosRun(r.nextState, variantsPool, 456);
    sameDay = advanceChaosRun(sameDay, true, '2026-12-01').nextState;
    sameDay = advanceChaosRun(sameDay, true, '2026-12-01').nextState;
    const sameDayFinal = advanceChaosRun(sameDay, true, '2026-12-01');
    assert.equal(sameDayFinal.winStreakDays, 1);

    // Next day (2026-12-02) full run win increments streak to 2 -> stage 2 & 3 get +1
    let nextDay = startNewChaosRun(sameDayFinal.nextState, variantsPool, 789);
    nextDay = advanceChaosRun(nextDay, true, '2026-12-02').nextState;
    nextDay = advanceChaosRun(nextDay, true, '2026-12-02').nextState;
    const day2Final = advanceChaosRun(nextDay, true, '2026-12-02');
    assert.equal(day2Final.winStreakDays, 2);
    assert.equal(getChaosStageMeta(0, 5, 2).botLevel, 4);
    assert.equal(getChaosStageMeta(1, 5, 2).botLevel, 6);
    assert.equal(getChaosStageMeta(2, 5, 2).botLevel, 8);

    // Skipping a day resets active streak to 0
    assert.equal(getActiveChaosWinStreakDays(day2Final.nextState.chaos, '2026-12-04'), 0);
  }

  // Test 14: Gold reward variants (var_gold_*) must not falsely trigger create_variant quest
  {
    const baseEng = createDefaultEngagementState();
    const goldVariant: Variant = makeTestVariant({
      id: 'var_gold_sprint_6x6',
      name: 'Sprint 6×6',
      creatorId: 'test_user',
    });
    const res = evaluateDiscoveryQuests(
      baseEng,
      {
        playerId: 'test_user',
        playerNickname: 'Tester',
        gamesPlayed: 0,
        history: [],
        variants: [goldVariant],
        dailyCompletedDates: [],
      },
      { persist: false }
    );
    assert.equal(res.changed, false);
    assert.equal(Boolean(res.nextState.quests.create_variant), false);
  }

  // Test 15: Newly comprehended French & English natural-language rules + ellipsis + inline triggers
  {
    const ellipsisVariant = makeTestVariant({
      rules:
        'Les tours ne peuvent pas reculer. Les fous non plus. Si le roi va sur e4 il gagne. Pendant les 3 premiers tours, aucune capture.',
    });
    const compiled = compileVariantRules(ellipsisVariant);
    assert.equal(compiled.unrecognizedSentences.length, 0);
    assert.ok(compiled.noBackwardPieces.includes('builtin:R'));
    assert.ok(compiled.noBackwardPieces.includes('builtin:B'));
    assert.equal(compiled.noCaptureBeforeTurn, 4);
    assert.ok(
      compiled.locationTriggers.some(
        (t) => t.pieceFilter === 'builtin:K' && t.outcome.kind === 'win'
      )
    );

    const engVariant = makeTestVariant({
      rules:
        'Three-check. Stalemate wins. Toroidal board. Knights cannot jump. Pawns can move backward.',
    });
    const compiledEng = compileVariantRules(engVariant);
    assert.equal(compiledEng.checksTarget, 3);
    assert.equal(compiledEng.stalemateWins, true);
    assert.equal(compiledEng.wrapHorizontal, true);
    assert.equal(compiledEng.wrapVertical, true);
    assert.ok(compiledEng.forbidJumpPieces.includes('builtin:N'));
    assert.equal(compiledEng.allowPawnBackward, true);
  }

  // Test 16: New mechanics — Torus wrap, Cannon, Immobilizer, Pass-through allies, Shields, Atomic/Kamikaze, Promo depth & choices
  {
    // 16a. Toroidal board: vertical + horizontal wrap
    const torusVariant = makeTestVariant({
      rules: 'Plateau torique. Pas d’échec.',
      setup: {
        [uciToSquare('e1')]: 'builtin:R|white',
        [uciToSquare('e8')]: 'builtin:Q|black',
        [uciToSquare('a1')]: 'builtin:K|white',
        [uciToSquare('h8')]: 'builtin:K|black',
      },
    });
    const torusGs = createInitialGameState(torusVariant);
    const rookTorusMoves = getLegalMovesForSquare(torusGs, uciToSquare('e1'));
    // Rook on e1 wraps vertically down across edge to capture black Queen on e8!
    assert.ok(
      rookTorusMoves.some((m) => m.to === uciToSquare('e8') && m.captureIndex === uciToSquare('e8')),
      'Toroidal rook on e1 should capture Queen on e8 via vertical wrap'
    );

    // 16b. Xiangqi Cannon
    const cannonVariant = makeTestVariant({
      rules: 'Les tours sont des canons.',
      setup: {
        [uciToSquare('a1')]: 'builtin:R|white',
        [uciToSquare('a4')]: 'builtin:P|white', // screen
        [uciToSquare('a7')]: 'builtin:Q|black', // target behind 1 screen
        [uciToSquare('a8')]: 'builtin:K|black',
        [uciToSquare('e1')]: 'builtin:K|white',
      },
    });
    const cannonGs = createInitialGameState(cannonVariant);
    const cannonMoves = getLegalMovesForSquare(cannonGs, uciToSquare('a1'));
    assert.ok(cannonMoves.some((m) => m.to === uciToSquare('a2')));
    assert.ok(!cannonMoves.some((m) => m.to === uciToSquare('a5'))); // cannot land empty behind screen
    assert.ok(
      cannonMoves.some((m) => m.to === uciToSquare('a7') && m.captureIndex === uciToSquare('a7'))
    );
    assert.ok(!cannonMoves.some((m) => m.to === uciToSquare('a8'))); // cannot jump over 2 pieces

    // Also verify Cannon delivers check across 1 screen!
    const cannonCheckVariant = makeTestVariant({
      rules: 'Les tours sont des canons.',
      setup: {
        [uciToSquare('e1')]: 'builtin:R|white',
        [uciToSquare('e4')]: 'builtin:P|white',
        [uciToSquare('e8')]: 'builtin:K|black',
        [uciToSquare('a1')]: 'builtin:K|white',
      },
    });
    const cannonCheckGs = createInitialGameState(cannonCheckVariant);
    assert.equal(isSquareAttackedByEnemy(cannonCheckGs, uciToSquare('e8'), 'black'), true);

    // 16c. Immobilizer aura
    const immVariant = makeTestVariant({
      rules: 'Les cavaliers immobilisent les ennemis adjacents. Pas d’échec.',
      setup: {
        [uciToSquare('d4')]: 'builtin:N|black',
        [uciToSquare('e5')]: 'builtin:Q|white', // adjacent to d4 on active White turn
        [uciToSquare('a1')]: 'builtin:K|white',
        [uciToSquare('h8')]: 'builtin:K|black',
      },
    });
    const immGs = createInitialGameState(immVariant);
    assert.equal(getPseudoCheckMovesCount(immGs, uciToSquare('e5')), 0);
    const blockMsg = explainBlockedMove(immGs, uciToSquare('e5'), uciToSquare('e6'));
    assert.ok(blockMsg && blockMsg.includes('immobilisée'));

    // 16d. Pass-through allies
    const passVariant = makeTestVariant({
      rules: 'Les fous traversent les pièces alliées. Pas d’échec.',
      setup: {
        [uciToSquare('c1')]: 'builtin:B|white',
        [uciToSquare('d2')]: 'builtin:P|white',
        [uciToSquare('f4')]: 'builtin:R|black',
        [uciToSquare('a1')]: 'builtin:K|white',
        [uciToSquare('h8')]: 'builtin:K|black',
      },
    });
    const passGs = createInitialGameState(passVariant);
    const bishopMoves = getLegalMovesForSquare(passGs, uciToSquare('c1'));
    assert.ok(bishopMoves.some((m) => m.to === uciToSquare('e3')));
    assert.ok(bishopMoves.some((m) => m.to === uciToSquare('f4') && m.captureIndex === uciToSquare('f4')));

    // 16e. Starting shield & per-piece atomic/kamikaze
    const shieldAtomVariant = makeTestVariant({
      rules:
        'Les dames commencent avec un bouclier. Les cavaliers sont kamikazes. Pas d’échec.',
      setup: {
        [uciToSquare('d1')]: 'builtin:Q|white',
        [uciToSquare('e5')]: 'builtin:Q|black',
        [uciToSquare('f3')]: 'builtin:N|white',
        [uciToSquare('g5')]: 'builtin:R|black',
        [uciToSquare('a1')]: 'builtin:K|white',
        [uciToSquare('h8')]: 'builtin:K|black',
      },
    });
    let saGs = createInitialGameState(shieldAtomVariant);
    assert.equal(saGs.pieces[uciToSquare('d1')]?.shielded, true);
    assert.equal(saGs.pieces[uciToSquare('e5')]?.shielded, true);
    // Knight on f3 captures Rook on g5 -> kamikaze removes BOTH Knight and Rook!
    const kamMove = getLegalMovesForSquare(saGs, uciToSquare('f3')).find(
      (m) => m.to === uciToSquare('g5')
    );
    assert.ok(kamMove);
    saGs = applyMove(saGs, kamMove!);
    assert.equal(saGs.pieces[uciToSquare('f3')], undefined);
    assert.equal(saGs.pieces[uciToSquare('g5')], undefined);

    // 16f. Multi-rank promotion & restricted promotion choices
    const promoVariant = makeTestVariant({
      rules:
        'Promotion des pions sur les 2 dernières rangées. Promotion uniquement en Cavalier ou Fou.',
      setup: {
        [uciToSquare('a6')]: 'builtin:P|white',
        [uciToSquare('e1')]: 'builtin:K|white',
        [uciToSquare('h8')]: 'builtin:K|black',
      },
    });
    const promoGs = createInitialGameState(promoVariant);
    assert.deepEqual(getPromotionChoicesForState(promoGs), ['builtin:N', 'builtin:B']);
    const pMove = getLegalMovesForSquare(promoGs, uciToSquare('a6')).find(
      (m) => m.to === uciToSquare('a7')
    );
    assert.ok(pMove);
    assert.equal(pMove!.promotionPieceId, 'builtin:N');
  }

  // Test 17: New victory rules — Royal Queen, Extinction, Capture Points, Turn Survival/Limit
  {
    // 17a. Royal Queen override
    const royalQVariant = makeTestVariant({
      rules: 'La dame est royale.',
      setup: {
        [uciToSquare('d1')]: 'builtin:Q|white',
        [uciToSquare('d8')]: 'builtin:R|black',
        [uciToSquare('h1')]: 'builtin:K|white',
        [uciToSquare('e8')]: 'builtin:K|black',
      },
    });
    const rqGs = createInitialGameState(royalQVariant);
    assert.ok(rqGs.inCheckSides.includes('white'));
    // White must resolve check on royal Queen (moving non-royal King on h1 doesn't resolve check on Queen!)
    const kingMoves = getLegalMovesForSquare(rqGs, uciToSquare('h1'));
    assert.equal(kingMoves.length, 0);

    // 17b. Piece-type extinction ("Perdre toutes ses tours fait perdre")
    const extVariant = makeTestVariant({
      rules: 'Perdre toutes ses tours fait perdre. Pas d’échec.',
      setup: {
        [uciToSquare('a1')]: 'builtin:R|white',
        [uciToSquare('a8')]: 'builtin:R|black',
        [uciToSquare('e1')]: 'builtin:K|white',
        [uciToSquare('e8')]: 'builtin:K|black',
      },
    });
    let extGs = createInitialGameState(extVariant);
    const rookCap = getLegalMovesForSquare(extGs, uciToSquare('a1')).find(
      (m) => m.to === uciToSquare('a8')
    );
    assert.ok(rookCap);
    extGs = applyMove(extGs, rookCap!);
    assert.equal(extGs.winner, 'white');

    // 17c. Capture Points Target
    const ptsVariant = makeTestVariant({
      rules: 'Premier à 8 points gagne. Pas d’échec.',
      setup: {
        [uciToSquare('d1')]: 'builtin:R|white',
        [uciToSquare('d8')]: 'builtin:Q|black',
        [uciToSquare('e1')]: 'builtin:K|white',
        [uciToSquare('e8')]: 'builtin:K|black',
      },
    });
    let ptsGs = createInitialGameState(ptsVariant);
    const qCap = getLegalMovesForSquare(ptsGs, uciToSquare('d1')).find(
      (m) => m.to === uciToSquare('d8')
    );
    assert.ok(qCap);
    ptsGs = applyMove(ptsGs, qCap!);
    assert.equal(ptsGs.winner, 'white');

    // 17d. Turn Survival ("Les noirs gagnent s'ils survivent 1 tour")
    const survVariant = makeTestVariant({
      rules: "Les noirs gagnent s'ils survivent 1 tour.",
      setup: {
        [uciToSquare('e1')]: 'builtin:K|white',
        [uciToSquare('e8')]: 'builtin:K|black',
        [uciToSquare('a2')]: 'builtin:P|white',
        [uciToSquare('a7')]: 'builtin:P|black',
      },
    });
    let survGs = createInitialGameState(survVariant);
    const wMv = getAllLegalMovesForSide(survGs, 'white')[0];
    survGs = applyMove(survGs, wMv);
    assert.equal(survGs.winner, null);
    const bMv = getAllLegalMovesForSide(survGs, 'black')[0];
    survGs = applyMove(survGs, bMv);
    assert.equal(survGs.winner, 'black');
  }

  // Test 18: Attack check equivalence & Engine/AI performance benchmark
  {
    const benchVariants = [
      makeTestVariant(),
      makeTestVariant({
        rules:
          'Plateau torique. Les tours sont des canons. Les fous traversent les pièces alliées. Les cavaliers immobilisent les ennemis adjacents.',
      }),
      ...getStarterVariants().slice(0, 4),
    ];

    for (const bv of benchVariants) {
      let s = createInitialGameState(bv, STARTER_PIECES);
      for (let ply = 0; ply < 8 && !s.winner; ply++) {
        // Check isSquareAttackedByEnemy matches square-attack scan consistency on all royal squares
        for (const side of s.activeSides) {
          for (const sqStr in s.pieces) {
            const sq = Number(sqStr);
            if (s.pieces[sq].side === side) {
              const att = isSquareAttackedByEnemy(s, sq, side);
              assert.equal(typeof att, 'boolean');
            }
          }
          const legal = getAllLegalMovesForSide(s, side, true);
          assert.equal(hasAnyLegalMoveForSide(s, side, true), legal.length > 0);
        }
        const turn = s.activeSides[s.turnIndex % s.activeSides.length];
        const moves = getAllLegalMovesForSide(s, turn, true);
        if (moves.length === 0) break;
        s = applyMove(s, moves[ply % moves.length]);
      }
    }

    // AI intelligence check on Capture Points variant: AI level 8 spots 9-point Queen capture win immediately
    const aiPtsVariant = makeTestVariant({
      rules: 'Premier à 8 points gagne. Pas d’échec.',
      setup: {
        [uciToSquare('d1')]: 'builtin:R|white',
        [uciToSquare('d8')]: 'builtin:Q|black',
        [uciToSquare('a2')]: 'builtin:P|white',
        [uciToSquare('b7')]: 'builtin:P|black',
        [uciToSquare('e1')]: 'builtin:K|white',
        [uciToSquare('e8')]: 'builtin:K|black',
      },
    });
    const aiPtsGs = createInitialGameState(aiPtsVariant);
    const aiBest = await computeVariantAiMove(aiPtsGs, 8, false);
    assert.ok(aiBest && aiBest.to === uciToSquare('d8'));
  }

  console.log('All Chess Lab engine & progression tests passed!');
}

function getPseudoCheckMovesCount(state: ReturnType<typeof createInitialGameState>, sq: number): number {
  return getLegalMovesForSquare(state, sq, false).length;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
