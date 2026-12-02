import React, { useState } from 'react';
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
import {
  DEFAULT_PENALTY_RULES,
  DEFAULT_RANK_POINTS,
  PenaltyMode,
  PenaltyRule,
} from '../types/game';
import {
  AppTouchable as TouchableOpacity,
  ConfirmModal,
  ScreenHeader,
} from '../components';
import { useRouter } from 'expo-router';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';
import Ionicons from '@expo/vector-icons/build/Ionicons';

const MODE_OPTIONS: { key: PenaltyMode; label: string; desc: string }[] = [
  { key: 'solo', label: '1 người', desc: 'Cộng hoặc trừ thẳng 1 người' },
  { key: 'transfer', label: 'Chặt (A → B)', desc: 'Chuyển điểm từ người bị sang người thắng' },
  { key: 'rotten', label: 'Thối (→ Kế Bét)', desc: 'Trừ người thối, cộng người về trước Bét' },
  { key: 'toi_trang_all_lose', label: 'Tới trắng (Cả bàn thua)', desc: '1 người Nhất, tất cả người còn lại thua hết' },
  { key: 'toi_trang', label: 'Tới trắng (Đánh tiếp)', desc: '1 người Nhất, còn lại trừ điểm & đánh tiếp Nhì/Ba' },
];

const getModeLabelStatic = (mode: PenaltyMode) =>
  MODE_OPTIONS.find((m) => m.key === mode)?.label ?? mode;

function stripVietnameseAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function SettingsScreen() {
  const router = useRouter();
  const { savedSetup, saveSetupPreferences, closeSettings, showToast } =
    useGameStore();

  const [rules, setRules] = useState<PenaltyRule[]>(() =>
    savedSetup?.penaltyRules?.length
      ? savedSetup.penaltyRules.map((r) => ({ ...r }))
      : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
  );

  // Add new rule form
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newLabel, setNewLabel] = useState<string>('');
  const [newLabelError, setNewLabelError] = useState<string | null>(null);
  const [newPoints, setNewPoints] = useState<string>('-2');
  const [newMode, setNewMode] = useState<PenaltyMode>('solo');
  const [openNewModeDropdown, setOpenNewModeDropdown] = useState<boolean>(false);

  // Per-rule expand & mode dropdown
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [openRuleDropdownId, setOpenRuleDropdownId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'enabled' | 'disabled'
  >('all');
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);

  const handleAddRule = () => {
    const label = newLabel.trim();
    if (!label) {
      setNewLabelError('Vui lòng nhập tên luật.');
      return;
    }
    const isDup = rules.some(
      (r) => r.label.trim().toLowerCase() === label.toLowerCase(),
    );
    if (isDup) {
      setNewLabelError('Tên luật này đã tồn tại.');
      return;
    }
    const pts = parseInt(newPoints, 10);
    setRules((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        label,
        points: Number.isNaN(pts) ? 0 : pts,
        mode: newMode,
        enabled: true,
        isCustom: true,
      },
    ]);
    setNewLabel('');
    setNewLabelError(null);
    setNewPoints('-2');
    setOpenNewModeDropdown(false);
    setShowAddForm(false);
    setIsDirty(true);
  };

  const handleUpdateRule = (
    id: string,
    patch: Partial<PenaltyRule>,
  ) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
    setIsDirty(true);
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
    setIsDirty(true);
  };

  const handleResetDefaults = () => {
    setRules(DEFAULT_PENALTY_RULES.map((r) => ({ ...r })));
    setIsDirty(true);
  };

  const handleSave = async () => {
    const emptyRule = rules.find((r) => !r.label.trim());
    if (emptyRule) {
      setExpandedRuleId(emptyRule.id);
      showToast('Tên luật không được để trống!');
      return;
    }
    await saveSetupPreferences({
      playerCount: savedSetup?.playerCount ?? 4,
      playerNames: savedSetup?.playerNames ?? [
        'Người 1',
        'Người 2',
        'Người 3',
        'Người 4',
      ],
      rankPoints: savedSetup?.rankPoints ?? DEFAULT_RANK_POINTS[4],
      targetOption: savedSetup?.targetOption ?? 'unlimited',
      customTarget: savedSetup?.customTarget ?? '15',
      penaltyRules: rules,
      preventNegativeScore: savedSetup?.preventNegativeScore ?? false,
      showRoundDelta: savedSetup?.showRoundDelta ?? false,
    });
    setIsDirty(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
    showToast('Đã lưu cài đặt luật!');
  };

  const handleBackPress = () => {
    if (isDirty) {
      setShowExitConfirm(true);
    } else {
      closeSettings();
      router.back();
    }
  };

  const getModeLabel = getModeLabelStatic;

  const normalizedSearch = stripVietnameseAccents(searchQuery.trim());
  const filteredRules = rules.filter((r) => {
    if (filterStatus === 'enabled' && !r.enabled) return false;
    if (filterStatus === 'disabled' && r.enabled) return false;
    if (
      normalizedSearch &&
      !stripVietnameseAccents(r.label).includes(normalizedSearch)
    ) {
      return false;
    }
    return true;
  });

  return (
    <KeyboardAvoidingView
      style={styles.keyboardWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Cài Đặt Luật"
          backLabel="Quay lại"
          onBack={handleBackPress}
          rightLabel="Khôi phục mặc định"
          onRightPress={handleResetDefaults}
        />

        <Text style={styles.subtitle}>
          Thêm mới, sửa tên, đổi kiểu tính điểm hoặc xóa bất kỳ luật nào.
        </Text>

        {/* Danh sách luật hiện có + nút mở form thêm luật */}
        <View style={styles.listHeaderRow}>
          <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>
            Danh sách luật ({filteredRules.length}/{rules.length})
          </Text>
          <TouchableOpacity
            style={[
              styles.addIconBtn,
              showAddForm && styles.addIconBtnActive,
            ]}
            onPress={() => setShowAddForm((v) => !v)}
            accessibilityLabel="Thêm luật mới"
          >
            <Text
              style={[
                styles.addIconBtnText,
                showAddForm && { color: THEME.surface },
              ]}
            >
              {showAddForm ? '✕ Đóng' : '+ Thêm luật'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form thêm luật mới (ẩn mặc định, mở khi bấm +) */}
        {showAddForm && (
          <View style={styles.addCard}>
            <Text style={styles.cardHeading}>+ Thêm luật mới</Text>
            <TextInput
              style={[styles.input, newLabelError && styles.inputError]}
              value={newLabel}
              onChangeText={(txt) => {
                setNewLabel(txt);
                if (newLabelError && txt.trim()) setNewLabelError(null);
              }}
              placeholder="Tên luật (VD: Thối tứ quý, Đền làng...)"
              placeholderTextColor={THEME.subtle}
            />
            {newLabelError && (
              <Text style={styles.errorText}>{newLabelError}</Text>
            )}

            <View style={styles.row}>
              <View style={styles.pointCol}>
                <Text style={styles.smallLabel}>Số điểm</Text>
                <TextInput
                  style={styles.pointInput}
                  selectTextOnFocus
                  keyboardType="numbers-and-punctuation"
                  value={newPoints}
                  onChangeText={setNewPoints}
                />
              </View>

              <View style={styles.modeCol}>
                <Text style={styles.smallLabel}>Kiểu tính</Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  onPress={() => setOpenNewModeDropdown((v) => !v)}
                >
                  <Text style={styles.dropdownText} numberOfLines={1}>
                    {getModeLabel(newMode)}
                  </Text>
                  <Text style={styles.dropdownArrow}>
                    {openNewModeDropdown ? '▲' : '▼'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {openNewModeDropdown && (
              <View style={styles.dropdownMenu}>
                {MODE_OPTIONS.map((opt) => {
                  const active = newMode === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[
                        styles.dropdownItem,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setNewMode(opt.key);
                        setOpenNewModeDropdown(false);
                      }}
                    >
                      <View style={styles.dropdownItemInfo}>
                        <Text style={styles.dropdownItemTitle}>{opt.label}</Text>
                        <Text style={styles.dropdownItemDesc}>{opt.desc}</Text>
                      </View>
                      {active && <Text style={styles.checkMark}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity style={styles.addBtn} onPress={handleAddRule}>
              <Text style={styles.addBtnText}>Thêm vào danh sách</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Thanh tìm kiếm & lọc nhanh */}
        <View style={styles.searchWrap}>
          <Ionicons
            name="search-outline"
            size={18}
            color={THEME.subtle}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Tìm luật theo tên..."
            placeholderTextColor={THEME.subtle}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearSearchBtn}
              onPress={() => setSearchQuery('')}
            >
              <Text style={styles.clearSearchText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: `Tất cả (${rules.length})` },
              {
                key: 'enabled',
                label: `Đang bật (${rules.filter((r) => r.enabled).length})`,
              },
              {
                key: 'disabled',
                label: `Đã tắt (${rules.filter((r) => !r.enabled).length})`,
              },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilterStatus(tab.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {filteredRules.length === 0 ? (
          <View style={styles.emptySearchBox}>
            <Text style={styles.emptySearchText}>
              Không tìm thấy luật nào phù hợp.
            </Text>
          </View>
        ) : (
          filteredRules.map((rule) => {
            const isExpanded = expandedRuleId === rule.id;
            const isDropdownOpen = openRuleDropdownId === rule.id;
            return (
              <View key={rule.id} style={styles.ruleCard}>
                {/* Hàng thu gọn 1 dòng */}
                <View style={styles.ruleCompactRow}>
                  <Switch
                    value={rule.enabled}
                    onValueChange={(val) =>
                      handleUpdateRule(rule.id, { enabled: val })
                    }
                    trackColor={{ false: '#D4D4D8', true: THEME.sage }}
                    thumbColor={THEME.surface}
                  />
                  <TouchableOpacity
                    style={styles.ruleCompactInfo}
                    activeOpacity={0.7}
                    onPress={() => {
                      setExpandedRuleId(isExpanded ? null : rule.id);
                      if (isExpanded) setOpenRuleDropdownId(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.ruleCompactTitle,
                        !rule.enabled && { opacity: 0.45 },
                      ]}
                      numberOfLines={1}
                    >
                      {rule.label}
                    </Text>
                    <Text style={styles.ruleCompactSub} numberOfLines={1}>
                      {getModeLabel(rule.mode)}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.ruleCompactPtPill}>
                    <Text style={styles.ruleCompactPtText}>
                      {rule.points > 0 ? `+${rule.points}` : rule.points}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.expandBtn,
                      isExpanded && styles.expandBtnActive,
                    ]}
                    onPress={() => {
                      setExpandedRuleId(isExpanded ? null : rule.id);
                      if (isExpanded) setOpenRuleDropdownId(null);
                    }}
                  >
                    <Text style={styles.expandBtnText}>
                      {isExpanded ? '▲' : '✎'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Chi tiết chỉnh sửa khi bấm mở rộng */}
                {isExpanded && (
                  <View style={styles.ruleExpandedBody}>
                    <View style={styles.ruleTopRow}>
                      <TextInput
                        style={styles.ruleNameInput}
                        value={rule.label}
                        onChangeText={(text) =>
                          handleUpdateRule(rule.id, { label: text })
                        }
                      />
                      <TextInput
                        style={styles.rulePtInput}
                        selectTextOnFocus
                        keyboardType="numbers-and-punctuation"
                        value={String(rule.points)}
                        onChangeText={(raw) => {
                          const parsed = parseInt(raw, 10);
                          handleUpdateRule(rule.id, {
                            points: Number.isNaN(parsed) ? 0 : parsed,
                          });
                        }}
                      />
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteRule(rule.id)}
                      >
                        <Text style={styles.deleteText}>✕</Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={styles.ruleModeDropdown}
                      onPress={() =>
                        setOpenRuleDropdownId(isDropdownOpen ? null : rule.id)
                      }
                    >
                      <Text style={styles.ruleModeText}>
                        Kiểu: {getModeLabel(rule.mode)}
                      </Text>
                      <Text style={styles.dropdownArrow}>
                        {isDropdownOpen ? '▲' : '▼'}
                      </Text>
                    </TouchableOpacity>

                    {isDropdownOpen && (
                      <View style={styles.dropdownMenu}>
                        {MODE_OPTIONS.map((opt) => {
                          const active = rule.mode === opt.key;
                          return (
                            <TouchableOpacity
                              key={opt.key}
                              style={[
                                styles.dropdownItem,
                                active && styles.dropdownItemActive,
                              ]}
                              onPress={() => {
                                handleUpdateRule(rule.id, { mode: opt.key });
                                setOpenRuleDropdownId(null);
                              }}
                            >
                              <View style={styles.dropdownItemInfo}>
                                <Text style={styles.dropdownItemTitle}>
                                  {opt.label}
                                </Text>
                                <Text style={styles.dropdownItemDesc}>
                                  {opt.desc}
                                </Text>
                              </View>
                              {active && <Text style={styles.checkMark}>✓</Text>}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}

        <TouchableOpacity style={styles.saveAllBtn} onPress={handleSave}>
          <Text style={styles.saveAllText}>
            {savedNotice ? '✓ Đã lưu cài đặt!' : 'Lưu cài đặt'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <ConfirmModal
        visible={showExitConfirm}
        title="Chưa lưu thay đổi"
        description="Bạn đã chỉnh sửa luật phạt/thưởng nhưng chưa lưu. Bạn muốn làm gì?"
        primaryActionLabel="Lưu & Quay lại"
        onPrimaryAction={async () => {
          await handleSave();
          setShowExitConfirm(false);
          closeSettings();
          router.back();
        }}
        cancelLabel="Ở lại"
        confirmLabel="Bỏ thay đổi"
        confirmVariant="danger"
        onCancel={() => setShowExitConfirm(false)}
        onConfirm={() => {
          setShowExitConfirm(false);
          closeSettings();
          router.back();
        }}
      />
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
    paddingBottom: 100,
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  backBtnText: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  resetBtn: {
    backgroundColor: THEME.cream,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  resetText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: THEME.ink,
  },
  subtitle: {
    fontSize: 13,
    color: THEME.muted,
    marginTop: 4,
    marginBottom: 16,
  },
  addCard: {
    backgroundColor: THEME.cream,
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    ...BRUTAL_BORDER,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
    marginBottom: 10,
  },
  input: {
    backgroundColor: THEME.surface,
    color: THEME.ink,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: '600',
    ...BRUTAL_BORDER,
  },
  inputError: {
    borderColor: THEME.loseText,
  },
  errorText: {
    color: THEME.loseText,
    fontSize: 12,
    fontWeight: '700',
    marginTop: -6,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  pointCol: {
    width: 86,
  },
  modeCol: {
    flex: 1,
  },
  smallLabel: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  pointInput: {
    backgroundColor: THEME.surface,
    color: THEME.ink,
    borderRadius: 10,
    paddingVertical: 10,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    ...BRUTAL_BORDER,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    ...BRUTAL_BORDER,
  },
  dropdownText: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  dropdownArrow: {
    color: THEME.ink,
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 6,
  },
  dropdownMenu: {
    marginTop: 8,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 6,
    ...BRUTAL_BORDER,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  dropdownItemActive: {
    backgroundColor: THEME.cream,
  },
  dropdownItemInfo: {
    flex: 1,
    marginRight: 8,
  },
  dropdownItemTitle: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownItemDesc: {
    color: THEME.muted,
    fontSize: 11,
  },
  checkMark: {
    color: THEME.sage,
    fontWeight: '900',
    fontSize: 15,
  },
  addBtn: {
    marginTop: 12,
    backgroundColor: THEME.amber,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  addBtnText: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
    marginBottom: 8,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  addIconBtn: {
    backgroundColor: THEME.amber,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...BRUTAL_BUTTON,
  },
  addIconBtnActive: {
    backgroundColor: THEME.slateBlue,
  },
  addIconBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    marginBottom: 8,
    ...BRUTAL_BORDER,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 8,
  },
  clearSearchBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  clearSearchText: {
    color: THEME.muted,
    fontWeight: '900',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  filterChip: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 9,
    paddingVertical: 6,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  filterChipActive: {
    backgroundColor: THEME.slateBlue,
  },
  filterChipText: {
    color: THEME.ink,
    fontSize: 11,
    fontWeight: '800',
  },
  filterChipTextActive: {
    color: THEME.surface,
  },
  emptySearchBox: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  emptySearchText: {
    color: THEME.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  ruleCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleCompactInfo: {
    flex: 1,
  },
  ruleCompactTitle: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  ruleCompactSub: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  ruleCompactPtPill: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 36,
    alignItems: 'center',
  },
  ruleCompactPtText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  expandBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.bg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandBtnActive: {
    backgroundColor: THEME.cream,
  },
  expandBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  ruleExpandedBody: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E4E4E7',
    gap: 8,
  },
  ruleCard: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    ...BRUTAL_BORDER,
  },
  ruleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleNameInput: {
    flex: 1,
    backgroundColor: THEME.bg,
    color: THEME.ink,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '700',
  },
  rulePtInput: {
    backgroundColor: THEME.bg,
    color: THEME.ink,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    width: 50,
    paddingVertical: 6,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
  },
  deleteBtn: {
    backgroundColor: THEME.loseBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: THEME.loseText,
    fontWeight: '900',
    fontSize: 13,
  },
  ruleModeDropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
    borderWidth: 1,
    borderColor: THEME.ink,
  },
  ruleModeText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  saveAllBtn: {
    marginTop: 14,
    backgroundColor: THEME.sage,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  saveAllText: {
    color: THEME.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 24, 27, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    backgroundColor: THEME.bg,
    borderRadius: 18,
    padding: 18,
    ...BRUTAL_BORDER,
  },
  confirmTitle: {
    color: THEME.ink,
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  confirmDesc: {
    color: THEME.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  confirmSaveBtn: {
    backgroundColor: THEME.sage,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
    ...BRUTAL_BUTTON,
  },
  confirmSaveText: {
    color: THEME.surface,
    fontWeight: '800',
    fontSize: 14,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmDiscardBtn: {
    flex: 1,
    backgroundColor: THEME.loseBg,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmDiscardText: {
    color: THEME.loseText,
    fontWeight: '800',
    fontSize: 13,
  },
  confirmStayBtn: {
    flex: 1,
    backgroundColor: THEME.surface,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmStayText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
});
