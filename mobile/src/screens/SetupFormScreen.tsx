import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AppTouchable as TouchableOpacity,
  ScreenHeader,
} from '../components';
import {
  DEFAULT_PENALTY_RULES,
  DEFAULT_RANK_POINTS,
  HighlightMode,
  PenaltyMode,
  PenaltyRule,
  PlayerCount,
  RANK_LABELS,
  RankPointsConfig,
  TargetOption,
  WinCondition,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';
import {
  TARGET_LABELS,
  formatRankSummary,
  formatTargetSummary,
  resolveTargetScoreValue,
} from './SetupScreen';

export function SetupFormScreen() {
  const router = useRouter();
  const { setupId } = useLocalSearchParams<{ setupId?: string }>();
  const {
    selectedGame,
    savedSetup,
    savedSetups,
    customGames,
    startGame,
    saveTableSetup,
    openSettings,
    showToast,
  } = useGameStore();

  const currentGameType = selectedGame ?? 'tien_len';
  const customGameDef = customGames.find((g) => g.id === currentGameType);
  const isFreeMode =
    currentGameType === 'custom' ||
    customGameDef?.inputMode === 'direct_points';

  const initialSetup = setupId
    ? savedSetups.find((s) => s.id === setupId)
    : undefined;

  const [editingSetupId, setEditingSetupId] = useState<string | null>(
    initialSetup?.id ?? null,
  );
  const [setupName, setSetupName] = useState<string>(initialSetup?.name ?? '');
  const [playerCount, setPlayerCount] = useState<PlayerCount>(
    initialSetup?.playerCount ?? 4,
  );
  const [names, setNames] = useState<string[]>(
    initialSetup?.playerNames
      ? [...initialSetup.playerNames]
      : ['Người 1', 'Người 2', 'Người 3', 'Người 4'],
  );
  const [rankPoints, setRankPoints] = useState<RankPointsConfig>(
    initialSetup?.rankPoints
      ? { ...initialSetup.rankPoints }
      : { ...DEFAULT_RANK_POINTS[4] },
  );
  const [targetOption, setTargetOption] = useState<TargetOption>(
    initialSetup?.targetOption ?? 'unlimited',
  );
  const [customTarget, setCustomTarget] = useState<string>(
    initialSetup?.customTarget ?? '15',
  );
  const [penaltyRules, setPenaltyRules] = useState<PenaltyRule[]>(
    initialSetup?.penaltyRules?.length
      ? initialSetup.penaltyRules.map((r) => ({ ...r }))
      : savedSetup?.penaltyRules?.length
        ? savedSetup.penaltyRules.map((r) => ({ ...r }))
        : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
  );
  const [preventNegativeScore, setPreventNegativeScore] = useState<boolean>(
    initialSetup?.preventNegativeScore ?? false,
  );
  const [showRoundDelta] = useState<boolean>(
    initialSetup?.showRoundDelta ?? false,
  );
  const [usePenaltyRules, setUsePenaltyRules] = useState<boolean>(
    initialSetup
      ? (initialSetup.usePenaltyRules ??
          (initialSetup.penaltyRules?.some((r) => r.enabled) ?? true))
      : !isFreeMode,
  );
  const [winCondition, setWinCondition] = useState<WinCondition>(
    initialSetup?.winCondition ??
      customGameDef?.winCondition ??
      'highest_score',
  );
  const [highlightMode, setHighlightMode] = useState<HighlightMode>(
    initialSetup?.highlightMode ??
      customGameDef?.highlightMode ??
      'highest_green_lowest_red',
  );

  const [openRankDropdown, setOpenRankDropdown] = useState<boolean>(false);
  const [openTargetDropdown, setOpenTargetDropdown] = useState<boolean>(false);
  const [openPenaltyDropdown, setOpenPenaltyDropdown] =
    useState<boolean>(false);
  const [showAllPenaltyRules, setShowAllPenaltyRules] =
    useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);
  const [emptyPlayerIndices, setEmptyPlayerIndices] = useState<number[]>([]);
  const [duplicatePlayerIndices, setDuplicatePlayerIndices] = useState<
    number[]
  >([]);
  const [customTargetError, setCustomTargetError] = useState<string | null>(
    null,
  );
  const prevSavedRulesRef = useRef(savedSetup?.penaltyRules);

  useEffect(() => {
    if (
      savedSetup?.penaltyRules &&
      savedSetup.penaltyRules !== prevSavedRulesRef.current
    ) {
      prevSavedRulesRef.current = savedSetup.penaltyRules;
      setPenaltyRules(savedSetup.penaltyRules.map((r) => ({ ...r })));
    }
  }, [savedSetup?.penaltyRules]);

  const handleSelectCount = (count: PlayerCount) => {
    setPlayerCount(count);
    setRankPoints({ ...DEFAULT_RANK_POINTS[count] });
  };

  const handleUpdateRankPoint = (rank: number, raw: string) => {
    const parsed = parseInt(raw, 10);
    setRankPoints((prev) => ({
      ...prev,
      [rank]: Number.isNaN(parsed) ? 0 : parsed,
    }));
  };

  const handleToggleRule = (id: string, enabled: boolean) => {
    setPenaltyRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled } : r)),
    );
  };

  const handleUpdateRulePoints = (id: string, raw: string) => {
    const parsed = parseInt(raw, 10);
    setPenaltyRules((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, points: Number.isNaN(parsed) ? 0 : parsed } : r,
      ),
    );
  };

  const MODE_DESCRIPTIONS: Record<PenaltyMode, string> = {
    solo: 'Cộng/trừ 1 người',
    transfer: 'Chặt (A → B)',
    rotten: 'Thối (Trừ → Cộng kế Bét)',
    toi_trang: 'Tới trắng (Đánh tiếp Nhì/Ba)',
    toi_trang_all_lose: 'Tới trắng (Cả bàn thua hết)',
  };

  const validateForm = (): boolean => {
    const missingIdx: number[] = [];
    const seen = new Map<string, number[]>();
    for (let i = 0; i < playerCount; i++) {
      const trimmed = names[i]?.trim() ?? '';
      if (!trimmed) {
        missingIdx.push(i);
      } else {
        const key = trimmed.toLowerCase();
        seen.set(key, [...(seen.get(key) ?? []), i]);
      }
    }
    const dupIdx: number[] = [];
    seen.forEach((indices) => {
      if (indices.length > 1) dupIdx.push(...indices);
    });
    setEmptyPlayerIndices(missingIdx);
    setDuplicatePlayerIndices(dupIdx);

    let targetErr: string | null = null;
    if (targetOption === 'custom') {
      const parsed = parseInt(customTarget, 10);
      if (!customTarget.trim() || Number.isNaN(parsed) || parsed <= 0) {
        targetErr = 'Vui lòng nhập số điểm lớn hơn 0.';
      }
    }
    setCustomTargetError(targetErr);

    if (missingIdx.length > 0 || dupIdx.length > 0 || targetErr) {
      showToast(
        dupIdx.length > 0
          ? 'Tên người chơi không được trùng nhau!'
          : 'Vui lòng điền đầy đủ thông tin bắt buộc!',
      );
      return false;
    }
    return true;
  };

  const handleSaveSetup = async () => {
    if (!validateForm()) return;
    const isEditing = Boolean(editingSetupId);
    const trimmedNames = names.map((n) => n.trim());
    const resolvedName =
      setupName.trim() ||
      `Bàn ${isFreeMode ? 'Tự Do' : `${playerCount} người`} • ${formatTargetSummary(targetOption, customTarget)}`;
    const saved = await saveTableSetup({
      id: editingSetupId ?? undefined,
      name: resolvedName,
      gameType: currentGameType,
      playerCount,
      playerNames: trimmedNames,
      rankPoints,
      targetOption,
      customTarget,
      penaltyRules,
      preventNegativeScore,
      showRoundDelta,
      usePenaltyRules,
      winCondition,
      highlightMode,
    });
    setEditingSetupId(saved.id);
    setSetupName(saved.name);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
    showToast(isEditing ? 'Đã cập nhật thiết lập!' : 'Đã lưu thiết lập mới!');
  };

  const handleStart = () => {
    if (!validateForm()) return;
    startGame(
      playerCount,
      names.slice(0, playerCount).map((n) => n.trim()),
      rankPoints,
      resolveTargetScoreValue(targetOption, customTarget),
      usePenaltyRules ? penaltyRules : [],
      preventNegativeScore,
      showRoundDelta,
      currentGameType,
      winCondition,
      highlightMode,
    );
    router.push('/game');
  };

  const countColors: Record<PlayerCount, string> = {
    2: THEME.amber,
    3: THEME.sage,
    4: THEME.slateBlue,
  };

  const rankSummary = formatRankSummary(playerCount, rankPoints);
  const targetSummary =
    targetOption === 'custom'
      ? `${customTarget || '10'} điểm (Tùy chỉnh)`
      : TARGET_LABELS[targetOption];
  const enabledCount = penaltyRules.filter((r) => r.enabled).length;

  return (
    <KeyboardAvoidingView
      style={styles.keyboardWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 16 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={editingSetupId ? 'Chỉnh Sửa Thiết Lập' : 'Thêm Thiết Lập Mới'}
          backLabel="Danh sách"
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/setup');
            }
          }}
          // rightNode={
          //   <TouchableOpacity
          //     style={styles.topSaveBtn}
          //     onPress={handleSaveSetup}
          //   >
          //     <Text style={styles.topSaveBtnText}>
          //       {savedFeedback
          //         ? '✓ Đã lưu'
          //         : editingSetupId
          //           ? 'Lưu thay đổi'
          //           : 'Lưu thiết lập'}
          //     </Text>
          //   </TouchableOpacity>
          // }
        />

        <Text style={styles.sectionLabel}>Tên thiết lập (tùy chọn)</Text>
        <TextInput
          style={styles.input}
          value={setupName}
          onChangeText={setSetupName}
          placeholder={`VD: Bàn ${playerCount} người tối thứ 7...`}
          placeholderTextColor={THEME.subtle}
        />

        <Text style={styles.sectionLabel}>1. Số người chơi</Text>
        <View style={styles.row}>
          {([2, 3, 4] as PlayerCount[]).map((count) => {
            const active = playerCount === count;
            return (
              <TouchableOpacity
                key={count}
                style={[
                  styles.chip,
                  active && { backgroundColor: countColors[count] },
                ]}
                onPress={() => handleSelectCount(count)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {count} người
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>2. Người chơi trên bàn</Text>
        <View style={styles.playerGrid}>
          {Array.from({ length: playerCount }).map((_, idx) => {
            const hasEmptyError = emptyPlayerIndices.includes(idx);
            const hasDupError = duplicatePlayerIndices.includes(idx);
            const suitMeta = [
              { symbol: '♠', color: THEME.ink },
              { symbol: '♥', color: '#DC2626' },
              { symbol: '♦', color: '#DC2626' },
              { symbol: '♣', color: THEME.ink },
            ][idx % 4];
            return (
              <View
                key={idx}
                style={[
                  styles.playerCard,
                  { backgroundColor: THEME.pastels[idx % THEME.pastels.length] },
                ]}
              >
                <View
                  style={[
                    styles.playerInputWrap,
                    (hasEmptyError || hasDupError) && styles.inputErrorBorder,
                  ]}
                >
                  <Text
                    style={[
                      styles.playerBgWatermark,
                      { color: suitMeta.color },
                    ]}
                    pointerEvents="none"
                  >
                    {suitMeta.symbol}
                  </Text>
                  <TextInput
                    style={styles.playerInput}
                    value={names[idx]}
                    onChangeText={(text) => {
                      const next = [...names];
                      next[idx] = text;
                      setNames(next);
                      if (text.trim() && emptyPlayerIndices.includes(idx)) {
                        setEmptyPlayerIndices((prev) =>
                          prev.filter((i) => i !== idx),
                        );
                      }
                      if (duplicatePlayerIndices.length > 0) {
                        setDuplicatePlayerIndices([]);
                      }
                    }}
                    placeholder={`Người ${idx + 1}`}
                    placeholderTextColor={THEME.subtle}
                  />
                </View>
              </View>
            );
          })}
        </View>
        {emptyPlayerIndices.length > 0 && (
          <Text style={styles.errorText}>
            Vui lòng không để trống tên người chơi.
          </Text>
        )}
        {duplicatePlayerIndices.length > 0 && (
          <Text style={styles.errorText}>
            Tên người chơi trên cùng bàn không được trùng nhau.
          </Text>
        )}

        {!isFreeMode && (
          <>
            <Text style={styles.sectionLabel}>3. Điểm thứ hạng</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setOpenRankDropdown((v) => !v)}
            >
              <Text style={styles.dropdownValue} numberOfLines={1}>
                {rankSummary}
              </Text>
              <Text style={styles.dropdownArrow}>
                {openRankDropdown ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>

            {openRankDropdown && (
              <View style={styles.dropdownBody}>
                <View style={styles.row}>
                  {Array.from({ length: playerCount }).map((_, idx) => {
                    const rank = idx + 1;
                    const label =
                      rank === playerCount
                        ? 'Bét'
                        : RANK_LABELS[rank] ?? `Hạng ${rank}`;
                    return (
                      <View
                        key={rank}
                        style={[
                          styles.rankBox,
                          {
                            backgroundColor:
                              THEME.pastels[idx % THEME.pastels.length],
                          },
                        ]}
                      >
                        <Text style={styles.rankLabel}>{label}</Text>
                        <TextInput
                          style={styles.rankInput}
                          selectTextOnFocus
                          keyboardType="numbers-and-punctuation"
                          value={String(rankPoints[rank] ?? 0)}
                          onChangeText={(val) =>
                            handleUpdateRankPoint(rank, val)
                          }
                        />
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}

        <Text style={styles.sectionLabel}>
          {isFreeMode ? '3. ' : '4. '}
          {winCondition === 'lowest_score'
            ? 'Tổng điểm thua'
            : 'Tổng điểm thắng'}
        </Text>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() => setOpenTargetDropdown((v) => !v)}
        >
          <Text style={styles.dropdownValue}>{targetSummary}</Text>
          <Text style={styles.dropdownArrow}>
            {openTargetDropdown ? '▲' : '▼'}
          </Text>
        </TouchableOpacity>

        {openTargetDropdown && (
          <View style={styles.dropdownMenu}>
            {(Object.keys(TARGET_LABELS) as TargetOption[]).map((opt) => {
              const active = targetOption === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[
                    styles.dropdownItem,
                    active && styles.dropdownItemActive,
                  ]}
                  onPress={() => {
                    setTargetOption(opt);
                    if (opt !== 'custom') setOpenTargetDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      active && styles.dropdownItemTextActive,
                    ]}
                  >
                    {TARGET_LABELS[opt]}
                  </Text>
                  {active && <Text style={styles.checkMark}>✓</Text>}
                </TouchableOpacity>
              );
            })}
            {targetOption === 'custom' && (
              <>
                <TextInput
                  style={[
                    styles.input,
                    { marginTop: 8, marginBottom: 0 },
                    customTargetError && styles.inputErrorBorder,
                  ]}
                  keyboardType="number-pad"
                  value={customTarget}
                  onChangeText={(val) => {
                    setCustomTarget(val);
                    if (customTargetError) setCustomTargetError(null);
                  }}
                  placeholder={
                    winCondition === 'lowest_score'
                      ? 'Nhập tổng điểm thua (VD: 50)'
                      : 'Nhập tổng điểm thắng (VD: 15)'
                  }
                  placeholderTextColor={THEME.subtle}
                />
                {customTargetError && (
                  <Text style={styles.errorText}>{customTargetError}</Text>
                )}
              </>
            )}
          </View>
        )}

        <View style={styles.penaltyUnifiedCard}>
          <View style={styles.penaltyTopSwitchRow}>
            <Switch
              value={usePenaltyRules}
              onValueChange={(val) => {
                setUsePenaltyRules(val);
                if (!val) setOpenPenaltyDropdown(false);
              }}
              trackColor={{ false: '#D4D4D8', true: THEME.sage }}
              thumbColor={THEME.surface}
            />
            <View style={styles.ruleInfo}>
              <Text style={styles.ruleLabel}>Điểm phạt / thưởng</Text>
              <Text style={styles.ruleSub}>
                {usePenaltyRules
                  ? `Đang bật ${enabledCount}/${penaltyRules.length} luật`
                  : 'Tắt nếu chỉ tính điểm ván cơ bản'}
              </Text>
            </View>
            {usePenaltyRules && (
              <TouchableOpacity
                style={styles.penaltyInlineTrigger}
                onPress={() => setOpenPenaltyDropdown((v) => !v)}
              >
                <Text style={styles.penaltyInlineTriggerText}>
                  {openPenaltyDropdown ? 'Thu gọn ▲' : 'Chọn luật ▼'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {usePenaltyRules && openPenaltyDropdown && (
            <View style={styles.penaltyInlineBody}>
              <View style={styles.penaltyHeaderRow}>
                <TouchableOpacity
                  style={styles.addBadgeBtn}
                  onPress={() => setShowAllPenaltyRules((v) => !v)}
                >
                  <Text style={styles.addLink}>
                    {showAllPenaltyRules
                      ? `Chỉ hiện đã chọn (${enabledCount})`
                      : `Hiện tất cả (${penaltyRules.length})`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addBadgeBtn}
                  onPress={() => {
                    openSettings();
                    router.push('/settings');
                  }}
                >
                  <Text style={styles.addLink}>+ Thêm / Sửa luật</Text>
                </TouchableOpacity>
              </View>

              {(showAllPenaltyRules
                ? penaltyRules
                : penaltyRules.filter((r) => r.enabled)
              ).length === 0 ? (
                <Text style={styles.penaltySubHint}>
                  Chưa có luật nào được bật. Bấm "Hiện tất cả" để chọn.
                </Text>
              ) : (
                (showAllPenaltyRules
                  ? penaltyRules
                  : penaltyRules.filter((r) => r.enabled)
                ).map((rule) => (
                  <View key={rule.id} style={styles.ruleRow}>
                    <Switch
                      value={rule.enabled}
                      onValueChange={(val) => handleToggleRule(rule.id, val)}
                      trackColor={{ false: '#D4D4D8', true: THEME.sage }}
                      thumbColor={THEME.surface}
                    />
                    <View style={styles.ruleInfo}>
                      <Text
                        style={[
                          styles.ruleLabel,
                          !rule.enabled && styles.ruleDisabled,
                        ]}
                      >
                        {rule.label}
                      </Text>
                      <Text style={styles.ruleSub}>
                        {MODE_DESCRIPTIONS[rule.mode]}
                      </Text>
                    </View>
                    <TextInput
                      style={styles.rulePointInput}
                      editable={true}
                      selectTextOnFocus
                      keyboardType="numbers-and-punctuation"
                      value={String(rule.points)}
                      onChangeText={(val) =>
                        handleUpdateRulePoints(rule.id, val)
                      }
                    />
                  </View>
                ))
              )}
            </View>
          )}
        </View>

        {(isFreeMode || customGameDef) && (
          <View style={styles.inlineSettingRow}>
            <Text style={styles.inlineSettingLabel}>Cách thắng</Text>
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[
                  styles.segmentedBtn,
                  winCondition === 'highest_score' && {
                    backgroundColor: THEME.sage,
                  },
                ]}
                onPress={() => {
                  setWinCondition('highest_score');
                  setHighlightMode('highest_green_lowest_red');
                }}
              >
                <Text
                  style={[
                    styles.segmentedBtnText,
                    winCondition === 'highest_score' &&
                      styles.segmentedBtnTextActive,
                  ]}
                >
                  Cao nhất
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segmentedBtn,
                  winCondition === 'lowest_score' && {
                    backgroundColor: THEME.slateBlue,
                  },
                ]}
                onPress={() => {
                  setWinCondition('lowest_score');
                  setHighlightMode('lowest_green_highest_red');
                }}
              >
                <Text
                  style={[
                    styles.segmentedBtnText,
                    winCondition === 'lowest_score' &&
                      styles.segmentedBtnTextActive,
                  ]}
                >
                  Nhỏ nhất
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={[styles.ruleRow, { marginTop: 8 }]}>
          <Switch
            value={preventNegativeScore}
            onValueChange={setPreventNegativeScore}
            trackColor={{ false: '#D4D4D8', true: THEME.sage }}
            thumbColor={THEME.surface}
          />
          <View style={styles.ruleInfo}>
            <Text style={styles.ruleLabel}>Không để điểm âm</Text>
            <Text style={styles.ruleSub}>
              Nếu điểm hiện tại không đủ trừ, giữ nguyên số điểm đang có
            </Text>
          </View>
        </View>

        <View style={styles.footerActions}>
          <TouchableOpacity
            style={styles.saveDefaultBtn}
            onPress={handleSaveSetup}
          >
            <Text style={styles.saveDefaultText}>
              {savedFeedback
                ? '✓ Đã lưu'
                : editingSetupId
                  ? 'Lưu thay đổi'
                  : 'Lưu thiết lập'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startButtonText}>Bắt đầu bàn chơi →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardWrap: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  container: {
    padding: 20,
    paddingTop: 46,
    paddingBottom: 120,
    backgroundColor: THEME.bg,
    flexGrow: 1,
  },
  topSaveBtn: {
    backgroundColor: THEME.cream,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...BRUTAL_BUTTON,
  },
  topSaveBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.ink,
    marginTop: 14,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: THEME.surface,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  chipText: {
    color: THEME.ink,
    fontWeight: '700',
    fontSize: 13,
  },
  chipTextActive: {
    color: THEME.surface,
  },
  playerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  playerCard: {
    width: '48%',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BORDER,
  },
  playerInputWrap: {
    width: '100%',
    backgroundColor: THEME.surface,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  playerBgWatermark: {
    position: 'absolute',
    right: 8,
    fontSize: 20,
    fontWeight: '900',
    opacity: 0.65,
  },
  playerInput: {
    backgroundColor: 'transparent',
    color: THEME.ink,
    paddingHorizontal: 26,
    paddingVertical: 6,
    width: '100%',
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 13,
    zIndex: 1,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...BRUTAL_BUTTON,
  },
  dropdownValue: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  dropdownArrow: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  dropdownBody: {
    marginTop: 8,
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 14,
    padding: 10,
    ...BRUTAL_BORDER,
  },
  dropdownMenu: {
    marginTop: 8,
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 8,
    ...BRUTAL_BORDER,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dropdownItemActive: {
    backgroundColor: THEME.cream,
  },
  dropdownItemText: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  dropdownItemTextActive: {
    fontWeight: '800',
  },
  checkMark: {
    color: THEME.sage,
    fontWeight: '900',
    fontSize: 15,
  },
  rankBox: {
    flex: 1,
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  rankLabel: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  rankInput: {
    backgroundColor: THEME.surface,
    color: THEME.ink,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    width: '100%',
    paddingVertical: 4,
  },
  penaltyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  penaltySubHint: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  addBadgeBtn: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  addLink: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    backgroundColor: THEME.surface,
    color: THEME.ink,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '600',
    ...BRUTAL_BORDER,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    gap: 8,
    ...BRUTAL_BORDER,
  },
  ruleInfo: {
    flex: 1,
  },
  ruleLabel: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  ruleSub: {
    color: THEME.muted,
    fontSize: 11,
  },
  ruleDisabled: {
    opacity: 0.4,
  },
  rulePointInput: {
    backgroundColor: THEME.bg,
    color: THEME.ink,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    width: 48,
    paddingVertical: 4,
    textAlign: 'center',
    fontWeight: '800',
    fontSize: 14,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  saveDefaultBtn: {
    flex: 1,
    backgroundColor: THEME.cream,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  saveDefaultText: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  startButton: {
    flex: 1.5,
    backgroundColor: THEME.sage,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  startButtonText: {
    color: THEME.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  penaltyUnifiedCard: {
    marginTop: 14,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    ...BRUTAL_BORDER,
  },
  penaltyTopSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  penaltyInlineTrigger: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  penaltyInlineTriggerText: {
    color: THEME.ink,
    fontSize: 11,
    fontWeight: '800',
  },
  penaltyInlineBody: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E4E4E7',
  },
  inlineSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
    gap: 8,
    ...BRUTAL_BORDER,
  },
  inlineSettingLabel: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  segmentedGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.bg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
  },
  segmentedBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  segmentedBtnTextActive: {
    color: THEME.surface,
  },
  inputErrorBorder: {
    borderColor: THEME.loseText,
    borderWidth: 2,
  },
  errorText: {
    color: THEME.loseText,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
});
