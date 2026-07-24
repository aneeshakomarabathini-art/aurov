import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { listManagerTeamSubmissions } from '../api/salesWorkApi';
import { openAuthenticatedPdf } from '../utils/openAuthenticatedPdf';

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function formatDate(value) {
  const date = safeDate(value);
  if (!date) return 'Date unavailable';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatFileSize(value) {
  const size = Number(value || 0);
  if (!Number.isFinite(size) || size <= 0) return 'PDF';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isApprovedCompletedWork(item = {}) {
  const review = cleanText(item.reviewStatus || item.managerStatus).toLowerCase();
  const status = cleanText(item.status).toLowerCase();
  return review.includes('approved') || status.includes('approved');
}

function getSortTime(item = {}) {
  return (
    safeDate(item.reviewedAt || item.updatedAt || item.submittedAt || item.uploadedAt || item.createdAt)?.getTime() ||
    0
  );
}

export default function ApprovedCompletedWorksCard({
  colors = {},
  departmentLabel = 'Department',
  maxItems = 10,
}) {
  const palette = useMemo(
    () => ({
      white: colors.white || '#FFFFFF',
      navy: colors.navy || '#12233F',
      muted: colors.muted || '#667085',
      green: colors.green || '#178C55',
      softGreen: colors.softGreen || '#EAF8F0',
      blue: colors.blue || '#2563EB',
      softBlue: colors.softBlue || '#EAF2FF',
      red: colors.red || '#D92D20',
      softRed: colors.softRed || '#FDECEC',
      line: colors.line || '#E5E7EB',
    }),
    [colors]
  );

  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openingId, setOpeningId] = useState('');

  const loadApprovedWorks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listManagerTeamSubmissions();
      if (!result.ok) {
        setWorks([]);
        setError(result.message || 'Unable to load approved completed works.');
        return;
      }

      const rows = Array.isArray(result.data) ? result.data : [];
      setWorks(
        rows
          .filter(isApprovedCompletedWork)
          .sort((a, b) => getSortTime(b) - getSortTime(a))
      );
    } catch (loadError) {
      setWorks([]);
      setError(loadError?.message || 'Unable to load approved completed works.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadApprovedWorks();
    }, [loadApprovedWorks])
  );

  async function openWork(item) {
    const id = cleanText(item.submissionId || item.id, String(Date.now()));
    setOpeningId(id);
    setError('');
    try {
      await openAuthenticatedPdf(item);
    } catch (openError) {
      setError(openError?.message || 'Unable to open this completed-work PDF.');
    } finally {
      setOpeningId('');
    }
  }

  const visibleWorks = works.slice(0, maxItems);

  return (
    <View style={[styles.card, { backgroundColor: palette.white, borderColor: palette.line }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.title, { color: palette.navy }]}>Approved Completed Works</Text>
          <Text style={[styles.subtitle, { color: palette.muted }]}>
            Approved PDFs submitted by your {departmentLabel} executives.
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.refreshButton, { backgroundColor: palette.softGreen }]}
          onPress={loadApprovedWorks}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color={palette.green} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={palette.green} />
          )}
        </TouchableOpacity>
      </View>

      <View style={[styles.countBox, { backgroundColor: palette.softGreen }]}>
        <Ionicons name="checkmark-done-circle-outline" size={20} color={palette.green} />
        <Text style={[styles.countText, { color: palette.green }]}>
          {works.length} approved completed {works.length === 1 ? 'work' : 'works'}
        </Text>
      </View>

      {!!error ? (
        <View style={[styles.errorBox, { backgroundColor: palette.softRed, borderColor: palette.red }]}>
          <Ionicons name="alert-circle-outline" size={18} color={palette.red} />
          <Text style={[styles.errorText, { color: palette.red }]}>{error}</Text>
        </View>
      ) : null}

      {!loading && visibleWorks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-checkmark-outline" size={32} color={palette.muted} />
          <Text style={[styles.emptyTitle, { color: palette.navy }]}>No approved work yet</Text>
          <Text style={[styles.emptyText, { color: palette.muted }]}>
            Work appears here after you approve an executive submission.
          </Text>
        </View>
      ) : (
        visibleWorks.map((item, index) => {
          const id = cleanText(item.submissionId || item.id, `WORK-${index}`);
          const isOpening = openingId === id;
          return (
            <View
              key={id}
              style={[
                styles.workRow,
                index !== visibleWorks.length - 1 && { borderBottomColor: palette.line, borderBottomWidth: 1 },
              ]}
            >
              <View style={[styles.fileIcon, { backgroundColor: palette.softBlue }]}>
                <Ionicons name="document-text-outline" size={22} color={palette.blue} />
              </View>

              <View style={styles.workInfo}>
                <Text style={[styles.workTitle, { color: palette.navy }]} numberOfLines={1}>
                  {cleanText(item.title || item.taskTitle, 'Completed Work')}
                </Text>
                <Text style={[styles.executiveName, { color: palette.navy }]} numberOfLines={1}>
                  {cleanText(item.executiveName || item.employeeName, 'Executive')}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]} numberOfLines={1}>
                  {formatDate(item.reviewedAt || item.submittedAt || item.createdAt)} • {formatFileSize(item.fileSize || item.size)}
                </Text>
                {!!cleanText(item.reviewNote) ? (
                  <Text style={[styles.note, { color: palette.muted }]} numberOfLines={2}>
                    Review: {cleanText(item.reviewNote)}
                  </Text>
                ) : null}
              </View>

              <View style={styles.actions}>
                <View style={[styles.approvedPill, { backgroundColor: palette.softGreen }]}>
                  <Ionicons name="checkmark-circle" size={14} color={palette.green} />
                  <Text style={[styles.approvedText, { color: palette.green }]}>Approved</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.82}
                  style={[styles.openButton, { backgroundColor: palette.softBlue }]}
                  onPress={() => openWork(item)}
                  disabled={isOpening}
                >
                  {isOpening ? (
                    <ActivityIndicator size="small" color={palette.blue} />
                  ) : (
                    <Ionicons name="open-outline" size={15} color={palette.blue} />
                  )}
                  <Text style={[styles.openText, { color: palette.blue }]}>
                    {isOpening ? 'Opening' : 'Open'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 4,
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBox: {
    marginTop: 12,
    borderRadius: 13,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },
  countText: {
    marginLeft: 7,
    fontSize: 12,
    fontWeight: '900',
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorText: {
    flex: 1,
    marginLeft: 7,
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 17,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 22,
  },
  emptyTitle: {
    fontWeight: '900',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  workRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  fileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  workInfo: {
    flex: 1,
    paddingRight: 8,
  },
  workTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  executiveName: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 3,
  },
  meta: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
  note: {
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 15,
    marginTop: 3,
  },
  actions: {
    alignItems: 'flex-end',
    marginLeft: 4,
  },
  approvedPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  approvedText: {
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 3,
  },
  openButton: {
    minWidth: 72,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openText: {
    fontSize: 10.5,
    fontWeight: '900',
    marginLeft: 3,
  },
});
