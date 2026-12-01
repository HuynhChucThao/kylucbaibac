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
  DEFAULT_PENALTY_RULES,
  DEFAULT_RANK_POINTS,
  PenaltyMode,
  PenaltyRule,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

const MODE_OPTIONS: { key: PenaltyMode; label: string; desc: string }[] = [
  { key: 'solo', label: '1 người', desc: 'Cộng hoặc trừ thẳng 1 người' },
  { key: 'transfer', label: 'Chặt (A → B)', desc: 'Chuyển điểm từ người bị sang người thắng' },
  { key: 'rotten', label: 'Thối (→ Kế Bét)', desc: 'Trừ người thối, cộng người về trước Bét' },
  { key: 'toi_trang_all_lose', label: 'Tới trắng (Cả bàn thua)', desc: '1 người Nhất, tất cả người còn lại thua hết' },
  { key: 'toi_trang', label: 'Tới trắng (Đánh tiếp)', desc: '1 người Nhất, còn lại trừ điểm & đánh tiếp Nhì/Ba' },
];

export function SettingsScreen() {
  const { savedSetup, saveSetupPreferences, closeSettings } = useGameStore();

  const [rules, setRules] = useState<PenaltyRule[]>(() =>
    savedSetup?.penaltyRules?.length
      ? savedSetup.penaltyRules.map((r) => ({ ...r }))
      : DEFAULT_PENALTY_RULES.map((r) => ({ ...r })),
  );

  // Add new rule form
  const [newLabel, setNewLabel] = useState<string>('');
  const [newPoints, setNewPoints] = useState<string>('-2');
  const [newMode, setNewMode] = useState<PenaltyMode>('solo');
  const [openNewModeDropdown, setOpenNewModeDropdown] = useState<boolean>(false);

  // Per-rule mode dropdown
  const [openRuleDropdownId, setOpenRuleDropdownId] = useState<string | null>(
    null,
  );
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);

  const handleAddRule = () => {
    const label = newLabel.trim();
    if (!label) return;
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
    setNewPoints('-2');
    setOpenNewModeDropdown(false);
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
  };

  const handleBackPress = () => {
    if (isDirty) {
      setShowExitConfirm(true);
    } else {
      closeSettings();
    }
  };

  const getModeLabel = (mode: PenaltyMode) =>
    MODE_OPTIONS.find((m) => m.key === mode)?.label ?? mode;

  return (
    <KeyboardAvoidingView
      style={styles.keyboardWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topNav}>
          <TouchableOpacity style={styles.backBtn} onPress={handleBackPress}>
            <Text style={styles.backBtnText}>← Quay lại</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleResetDefaults}
          >
            <Text style={styles.resetText}>Khôi phục mặc định</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>Cài Đặt Luật Phạt / Thưởng.</Text>
        <Text style={styles.subtitle}>
          Thêm mới, sửa tên, đổi kiểu tính điểm hoặc xóa bất kỳ luật nào.
        </Text>

        {/* Form thêm luật mới */}
        <View style={styles.addCard}>
          <Text style={styles.cardHeading}>+ Thêm luật mới</Text>
          <TextInput
            style={styles.input}
            value={newLabel}
            onChangeText={setNewLabel}
            placeholder="Tên luật (VD: Thối tứ quý, Đền làng...)"
            placeholderTextColor={THEME.subtle}
          />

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

        {/* Danh sách luật hiện có */}
        <Text style={styles.sectionLabel}>
          Danh sách luật ({rules.length})
        </Text>
        {rules.map((rule) => {
          const isDropdownOpen = openRuleDropdownId === rule.id;
          return (
            <View key={rule.id} style={styles.ruleCard}>
              <View style={styles.ruleTopRow}>
                <Switch
                  value={rule.enabled}
                  onValueChange={(val) =>
                    handleUpdateRule(rule.id, { enabled: val })
                  }
                  trackColor={{ false: '#D4D4D8', true: THEME.sage }}
                  thumbColor={THEME.surface}
                />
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
          );
        })}

        <TouchableOpacity style={styles.saveAllBtn} onPress={handleSave}>
          <Text style={styles.saveAllText}>
            {savedNotice ? '✓ Đã lưu cài đặt!' : 'Lưu cài đặt'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {showExitConfirm && (
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Chưa lưu thay đổi</Text>
            <Text style={styles.confirmDesc}>
              Bạn đã chỉnh sửa luật phạt/thưởng nhưng chưa lưu. Bạn muốn làm gì?
            </Text>
            <TouchableOpacity
              style={styles.confirmSaveBtn}
              onPress={async () => {
                await handleSave();
                setShowExitConfirm(false);
                closeSettings();
              }}
            >
              <Text style={styles.confirmSaveText}>Lưu & Quay lại</Text>
            </TouchableOpacity>
            <View style={styles.confirmRow}>
              <TouchableOpacity
                style={styles.confirmDiscardBtn}
                onPress={() => {
                  setShowExitConfirm(false);
                  closeSettings();
                }}
              >
                <Text style={styles.confirmDiscardText}>Bỏ thay đổi</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmStayBtn}
                onPress={() => setShowExitConfirm(false)}
              >
                <Text style={styles.confirmStayText}>Ở lại</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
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
