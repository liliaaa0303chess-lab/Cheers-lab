import assert from 'node:assert/strict';
import {
  applyMove,
  createInitialGameState,
  getAllLegalMovesForSide,
  getForwardDirection,
  getLegalMovesForSquare,
  makeDefaultBoard,
  makeStandardSetup,
} from '../src/engine/chessEngine';
import { compileVariantRules, rotateVisualDirToGrid } from '../src/engine/ruleParser';
import { computeVariantAiMove } from '../src/engine/variantAiCore';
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
  loadActiveGameSession,
  loadPieceDraft,
  loadSessionNav,
  saveActiveGameSession,
  savePieceDraft,
  saveSessionNav,
} from '../src/utils/storage';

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
    assert.equal(step1.awardedGold, 3);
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

    // Completing create_variant, daily_win, and community_play pays remaining 12 gold once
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
    assert.equal(stepAll.awardedGold, 12);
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
  }

  console.log('All Chess Lab engine & progression tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
