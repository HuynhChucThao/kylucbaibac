import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ConfirmModal,
  SavedSetupCard,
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
  SavedTableSetup,
  TargetOption,
  WinCondition,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

const TARGET_LABELS: Record<TargetOption, string> = {
  unlimited: 'Không giới hạn',
  '50': '50 điểm',
  '100': '100 điểm',
  custom: 'Tùy chỉnh',
};

function resolveTargetScoreValue(
  targetOption: TargetOption,
  customTarget: string,
): number | null {
  if (targetOption === 'unlimited') return null;
  if (targetOption === 'custom') {
    const parsed = parseInt(customTarget, 10);
    return Number.isNaN(parsed) || parsed <= 0 ? 10 : parsed;
  }
  return parseInt(targetOption, 10);
}

function formatRankSummary(
  playerCount: PlayerCount,
  rankPoints: RankPointsConfig,
): string {
  return Array.from({ length: playerCount })
    .map((_, idx) => {
      const rank = idx + 1;
      const lbl = rank === playerCount ? 'Bét' : RANK_LABELS[rank];
      return `${lbl} ${rankPoints[rank] ?? 0}`;
    })
    .join(' / ');
}

function formatTargetSummary(
  targetOption: TargetOption,
  customTarget: string,
): string {
  return targetOption === 'custom'
    ? `${customTarget || '10'} điểm`
    : TARGET_LABELS[targetOption];
}

export function SetupScreen() {
  const {
    selectedGame,
    savedSetup,
    savedSetups,
    customGames,
    startGame,
    saveTableSetup,
    deleteTableSetup,
    goHome,
    openSettings,
    showToast,
  } = useGameStore();

  const currentGameType = selectedGame ?? 'tien_len';
  const customGameDef = customGames.find((g) => g.id === currentGameType);
  const isFreeMode =
    currentGameType === 'custom' ||
    customGameDef?.inputMode === 'direct_points';
  const filteredSetups = savedSetups.filter(
    (s) => (s.gameType ?? 'tien_len') === currentGameType,
  );

  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [selectedSetupId, setSelectedSetupId] = useState<string | null>(
    savedSetups[0]?.id ?? null,
  );
  const [editingSetupId, setEditingSetupId] = useState<string | null>(null);
  const [deletingSetup, setDeletingSetup] = useState<SavedTableSetup | null>(
    null,
  );

  const [setupName, setSetupName] = useState<string>('');
  const [playerCount, setPlayerCount] = useState<PlayerCount>(4);
  const [names, setNames] = useState<string[]>([
    'Người 1',
    'Người 2',
    'Người 3',
    'Người 4',
  ]);
  const [rankPoints, setRankPoints] = useState<RankPointsConfig>({
    ...DEFAULT_RANK_POINTS[4],
  });
  const [targetOption, setTargetOption] = useState<TargetOption>('unlimited');
  const [customTarget, setCustomTarget] = useState<string>('15');
  const [penaltyRules, setPenaltyRules] = useState<PenaltyRule[]>(
    savedSetup?.penaltyRules?.length
      ? savedSetup.penaltyRules.map((r) => ({ ...r }))
      : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
  );
  const [preventNegativeScore, setPreventNegativeScore] =
    useState<boolean>(false);
  const [showRoundDelta, setShowRoundDelta] = useState<boolean>(false);
  const [usePenaltyRules, setUsePenaltyRules] = useState<boolean>(true);
  const [winCondition, setWinCondition] = useState<WinCondition>(
    customGameDef?.winCondition ?? 'highest_score',
  );
  const [highlightMode, setHighlightMode] = useState<HighlightMode>(
    customGameDef?.highlightMode ?? 'highest_green_lowest_red',
  );

  // Dropdown states for compact UI
  const [openRankDropdown, setOpenRankDropdown] = useState<boolean>(false);
  const [openTargetDropdown, setOpenTargetDropdown] = useState<boolean>(false);
  const [openPenaltyDropdown, setOpenPenaltyDropdown] =
    useState<boolean>(false);

  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  const openNewSetupForm = () => {
    setEditingSetupId(null);
    setSetupName('');
    setPlayerCount(4);
    setNames(['Người 1', 'Người 2', 'Người 3', 'Người 4']);
    setRankPoints({ ...DEFAULT_RANK_POINTS[4] });
    setTargetOption('unlimited');
    setCustomTarget('15');
    setPenaltyRules(
      savedSetup?.penaltyRules?.length
        ? savedSetup.penaltyRules.map((r) => ({ ...r }))
        : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
    );
    setPreventNegativeScore(false);
    setShowRoundDelta(false);
    setUsePenaltyRules(!isFreeMode);
    setWinCondition(customGameDef?.winCondition ?? 'highest_score');
    setHighlightMode(
      customGameDef?.highlightMode ?? 'highest_green_lowest_red',
    );
    setOpenRankDropdown(false);
    setOpenTargetDropdown(false);
    setOpenPenaltyDropdown(false);
    setSavedFeedback(false);
    setViewMode('form');
  };

  const openEditSetupForm = (setup: SavedTableSetup) => {
    setEditingSetupId(setup.id);
    setSetupName(setup.name);
    setPlayerCount(setup.playerCount);
    setNames([...setup.playerNames]);
    setRankPoints({ ...setup.rankPoints });
    setTargetOption(setup.targetOption);
    setCustomTarget(setup.customTarget);
    setPenaltyRules(
      setup.penaltyRules?.length
        ? setup.penaltyRules.map((r) => ({ ...r }))
        : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
    );
    setPreventNegativeScore(setup.preventNegativeScore ?? false);
    setShowRoundDelta(setup.showRoundDelta ?? false);
    setUsePenaltyRules(
      setup.usePenaltyRules ??
        (setup.penaltyRules?.some((r) => r.enabled) ?? true),
    );
    setWinCondition(
      setup.winCondition ?? customGameDef?.winCondition ?? 'highest_score',
    );
    setHighlightMode(
      setup.highlightMode ??
        customGameDef?.highlightMode ??
        'highest_green_lowest_red',
    );
    setOpenRankDropdown(false);
    setOpenTargetDropdown(false);
    setOpenPenaltyDropdown(false);
    setSavedFeedback(false);
    setViewMode('form');
  };

  const handleQuickPlay = (setup: SavedTableSetup) => {
    const useRules =
      setup.usePenaltyRules ??
      (setup.penaltyRules?.some((r) => r.enabled) ?? true);
    const rules = !useRules
      ? []
      : setup.penaltyRules?.length
        ? setup.penaltyRules
        : DEFAULT_PENALTY_RULES.map((r) => ({ ...r }));
    startGame(
      setup.playerCount,
      setup.playerNames.slice(0, setup.playerCount),
      setup.rankPoints,
      resolveTargetScoreValue(setup.targetOption, setup.customTarget),
      rules,
      setup.preventNegativeScore ?? false,
      setup.showRoundDelta ?? false,
      setup.gameType ?? currentGameType,
      setup.winCondition ?? customGameDef?.winCondition,
      setup.highlightMode ?? customGameDef?.highlightMode,
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingSetup) return;
    const id = deletingSetup.id;
    setDeletingSetup(null);
    await deleteTableSetup(id);
    if (selectedSetupId === id) {
      setSelectedSetupId(null);
    }
    showToast('Đã xóa thiết lập!');
  };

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

  const resolveTargetScore = (): number | null =>
    resolveTargetScoreValue(targetOption, customTarget);

  const handleSaveSetup = async () => {
    const isEditing = Boolean(editingSetupId);
    const resolvedName =
      setupName.trim() ||
      `Bàn ${isFreeMode ? 'Tự Do' : `${playerCount} người`} • ${formatTargetSummary(targetOption, customTarget)}`;
    const saved = await saveTableSetup({
      id: editingSetupId ?? undefined,
      name: resolvedName,
      gameType: currentGameType,
      playerCount,
      playerNames: names,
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
    setSelectedSetupId(saved.id);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
    showToast(isEditing ? 'Đã cập nhật thiết lập!' : 'Đã lưu thiết lập mới!');
  };

  const handleStart = () => {
    startGame(
      playerCount,
      names.slice(0, playerCount),
      rankPoints,
      resolveTargetScore(),
      usePenaltyRules ? penaltyRules : [],
      preventNegativeScore,
      showRoundDelta,
      currentGameType,
      winCondition,
      highlightMode,
    );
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

  if (viewMode === 'list') {
    return (
      <View style={styles.keyboardWrap}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader backLabel="Trang chủ" onBack={goHome} />

          <Text style={styles.title}>
            {customGameDef
              ? `Thiết Lập ${customGameDef.name}.`
              : isFreeMode
                ? 'Thiết Lập Bàn Tự Do.'
                : 'Thiết Lập Bàn Chơi.'}
          </Text>
          <Text style={styles.listSubtitle}>
            Chạm vào thẻ thiết lập cũ để chơi nhanh, chỉnh sửa hoặc xóa, hoặc tạo
            thiết lập mới.
          </Text>

          <TouchableOpacity
            style={styles.addSetupBtn}
            onPress={openNewSetupForm}
          >
            <Text style={styles.addSetupBtnText}>
              + Thêm thiết lập bàn chơi mới
            </Text>
          </TouchableOpacity>

          {filteredSetups.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>♠ ♥ ♦ ♣</Text>
              <Text style={styles.emptyTitle}>
                Chưa có thiết lập bàn chơi nào
              </Text>
              <Text style={styles.emptyDesc}>
                Nhấn nút phía trên để tạo và lưu thiết lập bàn chơi đầu tiên của
                bạn.
              </Text>
            </View>
          ) : (
            <View style={styles.setupList}>
              {filteredSetups.map((setup, idx) => (
                <SavedSetupCard
                  key={setup.id}
                  setup={setup}
                  backgroundColor={THEME.pastels[idx % THEME.pastels.length]}
                  selected={selectedSetupId === setup.id}
                  rankSummary={
                    isFreeMode
                      ? 'Nhập điểm +/- trực tiếp'
                      : formatRankSummary(setup.playerCount, setup.rankPoints)
                  }
                  targetSummary={formatTargetSummary(
                    setup.targetOption,
                    setup.customTarget,
                  )}
                  onSelect={() => setSelectedSetupId(setup.id)}
                  onQuickPlay={() => handleQuickPlay(setup)}
                  onEdit={() => openEditSetupForm(setup)}
                  onDelete={() => setDeletingSetup(setup)}
                />
              ))}
            </View>
          )}
        </ScrollView>

        <ConfirmModal
          visible={deletingSetup !== null}
          title="Xóa thiết lập?"
          description={`Bạn có chắc muốn xóa thiết lập "${deletingSetup?.name ?? ''}" không?`}
          confirmLabel="Xóa"
          confirmVariant="danger"
          onCancel={() => setDeletingSetup(null)}
          onConfirm={handleConfirmDelete}
        />
      </View>
    );
  }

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
        backLabel="Danh sách"
        onBack={() => setViewMode('form')}
        rightLabel="⚙️ Cài đặt luật"
        onRightPress={openSettings}
      />

      <View style={styles.formTitleRow}>
        <Text style={[styles.title, { flex: 1 }]}>
          {editingSetupId ? 'Chỉnh Sửa Thiết Lập.' : 'Thêm Thiết Lập Mới.'}
        </Text>
        <TouchableOpacity
          style={styles.topSaveBtn}
          onPress={handleSaveSetup}
        >
          <Text style={styles.topSaveBtnText}>
            {savedFeedback
              ? '✓ Đã lưu'
              : editingSetupId
                ? 'Lưu thay đổi'
                : 'Lưu thiết lập'}
          </Text>
        </TouchableOpacity>
      </View>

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
        {Array.from({ length: playerCount }).map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.playerCard,
              { backgroundColor: THEME.pastels[idx % THEME.pastels.length] },
            ]}
          >
            <Text style={styles.playerIcon}>
              {THEME.playerIcons[idx % THEME.playerIcons.length]}
            </Text>
            <TextInput
              style={styles.playerInput}
              value={names[idx]}
              onChangeText={(text) => {
                const next = [...names];
                next[idx] = text;
                setNames(next);
              }}
              placeholder={`Người ${idx + 1}`}
              placeholderTextColor={THEME.subtle}
            />
          </View>
        ))}
      </View>

      {/* 3. Dropdown Điểm thứ hạng (chỉ hiện với Tiến Lên) */}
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

      {/* 4. Dropdown Tổng điểm thắng / thua */}
      <Text style={styles.sectionLabel}>
        {isFreeMode ? '3. ' : '4. '}
        {winCondition === 'lowest_score' ? 'Tổng điểm thua' : 'Tổng điểm thắng'}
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
          {(Object.keys(TARGET_LABELS) as TargetOption[]).map(
            (opt) => {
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
            },
          )}
          {targetOption === 'custom' && (
            <TextInput
              style={[styles.input, { marginTop: 8, marginBottom: 0 }]}
              keyboardType="number-pad"
              value={customTarget}
              onChangeText={setCustomTarget}
              placeholder={
                winCondition === 'lowest_score'
                  ? 'Nhập tổng điểm thua (VD: 50)'
                  : 'Nhập tổng điểm thắng (VD: 15)'
              }
              placeholderTextColor={THEME.subtle}
            />
          )}
        </View>
      )}

      {/* Tùy chọn có dùng điểm phạt / thưởng hay không */}
      <View style={[styles.ruleRow, { marginTop: 14 }]}>
        <Switch
          value={usePenaltyRules}
          onValueChange={setUsePenaltyRules}
          trackColor={{ false: '#D4D4D8', true: THEME.sage }}
          thumbColor={THEME.surface}
        />
        <View style={styles.ruleInfo}>
          <Text style={styles.ruleLabel}>Sử dụng điểm phạt / thưởng</Text>
          <Text style={styles.ruleSub}>
            Tắt nếu bàn chơi chỉ tính điểm ván cơ bản
          </Text>
        </View>
      </View>

      {/* 5. Dropdown Điểm phạt / Thưởng (chỉ hiện khi bật) */}
      {usePenaltyRules && (
        <>
          <Text style={styles.sectionLabel}>
            {isFreeMode ? '4. Điểm phạt / Thưởng' : '5. Điểm phạt / Thưởng'}
          </Text>
          <TouchableOpacity
            style={styles.dropdownTrigger}
            onPress={() => setOpenPenaltyDropdown((v) => !v)}
          >
            <Text style={styles.dropdownValue}>
              Đang bật {enabledCount}/{penaltyRules.length} luật
            </Text>
            <Text style={styles.dropdownArrow}>
              {openPenaltyDropdown ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>

          {openPenaltyDropdown && (
            <View style={styles.dropdownBody}>
              <View style={styles.penaltyHeaderRow}>
                <Text style={[styles.penaltySubHint, { flex: 1 }]}>
                  Bật/tắt hoặc sửa nhanh điểm phạt
                </Text>
                <TouchableOpacity
                  style={styles.addBadgeBtn}
                  onPress={openSettings}
                >
                  <Text style={styles.addLink}>+ Thêm / Sửa luật</Text>
                </TouchableOpacity>
              </View>

              {penaltyRules.map((rule) => (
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
                    onChangeText={(val) => handleUpdateRulePoints(rule.id, val)}
                  />
                </View>
              ))}
            </View>
          )}
        </>
      )}

      {/* Cách thắng & Khung Xanh/Đỏ (cho Tự Do / Game tự tạo) */}
      {(isFreeMode || customGameDef) && (
        <>
          <Text style={styles.sectionLabel}>Cách thắng chung cuộc</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={[
                styles.chip,
                winCondition === 'highest_score' && {
                  backgroundColor: THEME.sage,
                },
              ]}
              onPress={() => setWinCondition('highest_score')}
            >
              <Text
                style={[
                  styles.chipText,
                  winCondition === 'highest_score' && styles.chipTextActive,
                ]}
              >
                Cao điểm thắng
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.chip,
                winCondition === 'lowest_score' && {
                  backgroundColor: THEME.slateBlue,
                },
              ]}
              onPress={() => setWinCondition('lowest_score')}
            >
              <Text
                style={[
                  styles.chipText,
                  winCondition === 'lowest_score' && styles.chipTextActive,
                ]}
              >
                Nhỏ điểm thắng
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Khung Xanh / Đỏ mỗi ván</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={[
                styles.chip,
                highlightMode === 'highest_green_lowest_red' && {
                  backgroundColor: THEME.sage,
                },
              ]}
              onPress={() => setHighlightMode('highest_green_lowest_red')}
            >
              <Text
                style={[
                  styles.chipText,
                  highlightMode === 'highest_green_lowest_red' &&
                    styles.chipTextActive,
                ]}
              >
                Cao Xanh • Thấp Đỏ
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.chip,
                highlightMode === 'lowest_green_highest_red' && {
                  backgroundColor: THEME.slateBlue,
                },
              ]}
              onPress={() => setHighlightMode('lowest_green_highest_red')}
            >
              <Text
                style={[
                  styles.chipText,
                  highlightMode === 'lowest_green_highest_red' &&
                    styles.chipTextActive,
                ]}
              >
                Nhỏ (0) Xanh • Cao Đỏ
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Tùy chọn không bị âm điểm */}
      <View style={[styles.ruleRow, { marginTop: 14 }]}>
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

      {/* Tùy chọn hiển thị biến động từng ván */}
      <View style={[styles.ruleRow, { marginTop: 6 }]}>
        <Switch
          value={showRoundDelta}
          onValueChange={setShowRoundDelta}
          trackColor={{ false: '#D4D4D8', true: THEME.sage }}
          thumbColor={THEME.surface}
        />
        <View style={styles.ruleInfo}>
          <Text style={styles.ruleLabel}>Hiện điểm biến động từng ván</Text>
          <Text style={styles.ruleSub}>
            Tắt để bảng tối giản, chỉ hiện tổng điểm và ___
          </Text>
        </View>
      </View>

      {/* Bottom Action Buttons */}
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
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  backBtn: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  settingsNavBtn: {
    backgroundColor: THEME.cream,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  backBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  heroPill: {
    backgroundColor: THEME.badgeBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroPillText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '800',
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: THEME.ink,
    marginBottom: 4,
  },
  formTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 4,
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
    ...BRUTAL_BORDER,
  },
  playerIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  playerInput: {
    backgroundColor: THEME.surface,
    color: THEME.ink,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    paddingHorizontal: 8,
    paddingVertical: 5,
    width: '100%',
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 13,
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
  addRuleBox: {
    backgroundColor: THEME.cream,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    ...BRUTAL_BORDER,
  },
  modeChip: {
    backgroundColor: THEME.surface,
    borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: 'center',
    ...BRUTAL_BORDER,
  },
  modeChipText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  saveRuleBtn: {
    marginTop: 8,
    backgroundColor: THEME.amber,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  saveRuleText: {
    color: THEME.ink,
    fontWeight: '800',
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
  modePillBtn: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.cream,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 3,
  },
  modePillText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '700',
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
  deleteRuleBtn: {
    backgroundColor: THEME.loseBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteRuleText: {
    color: THEME.loseText,
    fontWeight: '900',
    fontSize: 12,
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
  listSubtitle: {
    fontSize: 13,
    color: THEME.muted,
    marginBottom: 14,
    lineHeight: 19,
  },
  addSetupBtn: {
    backgroundColor: THEME.slateBlue,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 16,
    ...BRUTAL_BUTTON,
  },
  addSetupBtnText: {
    color: THEME.surface,
    fontSize: 15,
    fontWeight: '900',
  },
  emptyCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 6,
    color: THEME.ink,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  setupList: {
    gap: 12,
  },
});
