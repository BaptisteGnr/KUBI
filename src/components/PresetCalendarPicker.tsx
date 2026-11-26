import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PRESET_CALENDARS, PresetCalendar } from '../constants/presetCalendars';

interface Props {
  selectedUrls: string[];
  onToggleCalendar: (preset: PresetCalendar) => void;
  onRemoveCalendar: (url: string) => void;
}

const MAX_VISIBLE_PER_SUBCATEGORY = 30;

export default function PresetCalendarPicker({ selectedUrls, onToggleCalendar, onRemoveCalendar }: Props) {
  const isDark = useColorScheme() === 'dark';
  const [query, setQuery] = useState('');
  const [expandedDepartments, setExpandedDepartments] = useState<Record<string, boolean>>({});
  const [expandedSubcategories, setExpandedSubcategories] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PRESET_CALENDARS.map((preset) => [preset.department + '::' + preset.subcategory, true]))
  );
  const [visibleCounts, setVisibleCounts] = useState<Record<string, number>>({});

  const colors = {
    card: isDark ? '#111111' : '#FFFFFF',
    border: isDark ? '#27272A' : '#E2E8F0',
    text: isDark ? '#F8FAFC' : '#0F172A',
    subtext: isDark ? '#A1A1AA' : '#64748B',
    accent: '#7C3AED',
    selectedBg: isDark ? '#1E1B4B' : '#F5F3FF',
    inputBg: isDark ? '#1C1C1E' : '#F8FAFC',
    subcategoryBg: isDark ? '#18181B' : '#F8FAFC',
  };

  const selectedSet = useMemo(() => new Set(selectedUrls.map((url) => url.trim())), [selectedUrls]);
  const selectedPresets = useMemo(
    () => PRESET_CALENDARS.filter((preset) => selectedSet.has(preset.icsUrl.trim())),
    [selectedSet]
  );
  const selectedCustomUrls = selectedUrls.filter(
    (url) => !PRESET_CALENDARS.some((preset) => preset.icsUrl.trim() === url.trim())
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const departments = useMemo(() => {
    const grouped = new Map<string, Map<string, PresetCalendar[]>>();
    PRESET_CALENDARS.forEach((preset) => {
      const subcategories = grouped.get(preset.department) ?? new Map<string, PresetCalendar[]>();
      const entries = subcategories.get(preset.subcategory) ?? [];
      entries.push(preset);
      subcategories.set(preset.subcategory, entries);
      grouped.set(preset.department, subcategories);
    });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'fr'))
      .map(([department, subcategories]) => {
        const departmentMatches = department.toLocaleLowerCase().includes(normalizedQuery);
        const filteredSubcategories = Array.from(subcategories.entries())
          .sort(([a], [b]) => a.localeCompare(b, 'fr'))
          .map(([subcategory, presets]) => {
            const subcategoryMatches = subcategory.toLocaleLowerCase().includes(normalizedQuery);
            const filteredPresets = normalizedQuery && !departmentMatches && !subcategoryMatches
              ? presets.filter((preset) => preset.label.toLocaleLowerCase().includes(normalizedQuery))
              : presets;
            return { subcategory, presets: filteredPresets };
          })
          .filter(({ presets }) => presets.length > 0);

        return {
          department,
          subcategories: filteredSubcategories,
          count: filteredSubcategories.reduce((total, group) => total + group.presets.length, 0),
        };
      })
      .filter(({ count }) => count > 0);
  }, [normalizedQuery]);

  const toggleDepartment = (department: string) => {
    setExpandedDepartments((current) => ({ ...current, [department]: !current[department] }));
  };

  const toggleSubcategory = (key: string) => {
    setExpandedSubcategories((current) => ({ ...current, [key]: !current[key] }));
  };

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={[styles.title, { color: colors.text }]}>Tes calendriers</Text>
          <Text style={[styles.subtitle, { color: colors.subtext }]}>Sélectionne les classes à afficher</Text>
        </View>
        <View style={[styles.countBadge, { backgroundColor: colors.selectedBg }]}>
          <Text style={[styles.countText, { color: colors.accent }]}>{selectedUrls.length}</Text>
        </View>
      </View>

      {selectedUrls.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {selectedPresets.map((preset) => (
            <View key={preset.id} style={[styles.chip, { backgroundColor: colors.selectedBg, borderColor: colors.accent }]}>
              <Text numberOfLines={1} style={[styles.chipText, { color: colors.text }]}>{preset.label}</Text>
              <TouchableOpacity accessibilityLabel={'Retirer ' + preset.label} onPress={() => onRemoveCalendar(preset.icsUrl)}>
                <Ionicons name="close-circle" size={17} color={colors.accent} />
              </TouchableOpacity>
            </View>
          ))}
          {selectedCustomUrls.map((url, index) => (
            <View key={url} style={[styles.chip, { backgroundColor: colors.selectedBg, borderColor: colors.accent }]}>
              <Text numberOfLines={1} style={[styles.chipText, { color: colors.text }]}>Lien personnalisé {index + 1}</Text>
              <TouchableOpacity accessibilityLabel="Retirer le lien personnalisé" onPress={() => onRemoveCalendar(url)}>
                <Ionicons name="close-circle" size={17} color={colors.accent} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      ) : (
        <Text style={[styles.emptySelection, { color: colors.subtext }]}>Aucun calendrier sélectionné</Text>
      )}

      <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.subtext} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher une classe, formation..."
          placeholderTextColor={colors.subtext}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query.length > 0 && (
          <TouchableOpacity accessibilityLabel="Effacer la recherche" onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.subtext} />
          </TouchableOpacity>
        )}
      </View>

      {departments.length === 0 ? (
        <Text style={[styles.noResults, { color: colors.subtext }]}>Aucun calendrier ne correspond à cette recherche.</Text>
      ) : (
        departments.map(({ department, subcategories, count }) => {
          const isDepartmentExpanded = Boolean(normalizedQuery) || Boolean(expandedDepartments[department]);

          return (
            <View key={department} style={[styles.departmentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded: isDepartmentExpanded }}
                onPress={() => toggleDepartment(department)}
                style={styles.departmentHeader}
              >
                <View style={styles.departmentTitleRow}>
                  <Text style={[styles.departmentTitle, { color: colors.text }]}>{department}</Text>
                  <Text style={[styles.departmentCount, { color: colors.subtext }]}>{count}</Text>
                </View>
                <Ionicons name={isDepartmentExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.subtext} />
              </TouchableOpacity>

              {isDepartmentExpanded && subcategories.map(({ subcategory, presets }) => {
                const key = department + '::' + subcategory;
                const isSubcategoryExpanded = Boolean(normalizedQuery) || Boolean(expandedSubcategories[key]);
                const visibleCount = visibleCounts[key] ?? MAX_VISIBLE_PER_SUBCATEGORY;
                const visiblePresets = presets.slice(0, visibleCount);
                const remaining = presets.length - visiblePresets.length;

                return (
                  <View key={key} style={[styles.subcategoryCard, { backgroundColor: colors.subcategoryBg, borderColor: colors.border }]}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isSubcategoryExpanded }}
                      onPress={() => toggleSubcategory(key)}
                      style={styles.subcategoryHeader}
                    >
                      <View style={styles.departmentTitleRow}>
                        <Text style={[styles.subcategoryTitle, { color: colors.text }]}>{subcategory}</Text>
                        <Text style={[styles.departmentCount, { color: colors.subtext }]}>{presets.length}</Text>
                      </View>
                      <Ionicons name={isSubcategoryExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.subtext} />
                    </TouchableOpacity>

                    {isSubcategoryExpanded && visiblePresets.map((preset) => {
                      const isSelected = selectedSet.has(preset.icsUrl.trim());
                      return (
                        <TouchableOpacity
                          key={preset.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected }}
                          activeOpacity={0.75}
                          onPress={() => onToggleCalendar(preset)}
                          style={[styles.calendarRow, { borderTopColor: colors.border }]}
                        >
                          <View style={styles.calendarCopy}>
                            <Text style={[styles.itemTitle, { color: colors.text }]}>{preset.label}</Text>
                          </View>
                          <Ionicons
                            name={isSelected ? 'checkbox' : 'square-outline'}
                            size={21}
                            color={isSelected ? colors.accent : colors.subtext}
                          />
                        </TouchableOpacity>
                      );
                    })}

                    {isSubcategoryExpanded && remaining > 0 && (
                      <TouchableOpacity
                        onPress={() => setVisibleCounts((current) => ({
                          ...current,
                          [key]: visibleCount + MAX_VISIBLE_PER_SUBCATEGORY,
                        }))}
                        style={styles.showMoreButton}
                      >
                        <Text style={[styles.showMoreText, { color: colors.accent }]}>Afficher {remaining} autres classes</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 18 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headingCopy: { flex: 1 },
  title: { fontSize: 17, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 2 },
  countBadge: { minWidth: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginLeft: 10, paddingHorizontal: 8 },
  countText: { fontSize: 13, fontWeight: '800' },
  chipsRow: { paddingBottom: 10, gap: 7 },
  chip: { maxWidth: 230, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { flexShrink: 1, fontSize: 11, fontWeight: '600' },
  emptySelection: { fontSize: 12, marginBottom: 10 },
  searchBox: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, marginBottom: 10 },
  searchInput: { flex: 1, minHeight: 42, fontSize: 13 },
  noResults: { fontSize: 13, textAlign: 'center', paddingVertical: 18 },
  departmentCard: { borderWidth: 1, borderRadius: 14, marginBottom: 9, overflow: 'hidden' },
  departmentHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, paddingVertical: 10 },
  departmentTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  departmentTitle: { fontSize: 13, fontWeight: '700' },
  departmentCount: { fontSize: 11 },
  subcategoryCard: { borderTopWidth: StyleSheet.hairlineWidth },
  subcategoryHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, paddingVertical: 8 },
  subcategoryTitle: { fontSize: 12, fontWeight: '700' },
  calendarRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 15, paddingVertical: 8 },
  calendarCopy: { flex: 1, paddingRight: 10 },
  itemTitle: { fontSize: 13, fontWeight: '600' },
  showMoreButton: { alignItems: 'center', padding: 11 },
  showMoreText: { fontSize: 12, fontWeight: '700' },
});
