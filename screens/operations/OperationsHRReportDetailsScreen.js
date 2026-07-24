

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Platform, useWindowDimensions, Linking, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  COLORS,
  OperationsShell,
  PageTitle,
  SHADOW,
  styles as sharedStyles,
} from './OperationsShared';

const REPORT_SHEETS = {};

const formatChipDate = (date) => {
  if (!date) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
};

export default function OperationsHRReportDetailsScreen({ navigation, route }) {
  const { width } = useWindowDimensions();
  const report = route?.params?.report || {
    label: 'HR Report',
    icon: 'calendar-outline',
    color: '#1A79C6',
    bg: '#E6F1FA',
  };

  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedDate, setSelectedDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const sheetData = REPORT_SHEETS[report.label] || {
    fileName: report.fileName || 'No_Backend_Report.xls',
    sheetName: report.sheetName || 'Backend_Data',
    columns: Array.isArray(report.columns) ? report.columns : [],
    rows: Array.isArray(report.rows) ? report.rows : [],
  };

  const getDept = (row) => {
    return (
      row.dept ||
      row.Dept ||
      row.department ||
      row.Department ||
      row['Department (C)'] ||
      row['DEPARTMENT'] ||
      ''
    );
  };

  const filteredRows = sheetData.rows.filter(row => {
    const matchesSearch = Object.values(row).some(val =>
      val.toString().toLowerCase().includes(search.toLowerCase())
    );
    const matchesDept = selectedDept === 'All' || getDept(row) === selectedDept;

    const isAttendance = report.label === 'Attendance Report';
    let matchesDate = true;
    if (isAttendance) {
      const rowDateVal = row.date || row.Date || row['Date'] || row['Attendance Date'];
      matchesDate = !selectedDate || (
        rowDateVal &&
        new Date(rowDateVal).getMonth() === selectedDate.getMonth() &&
        new Date(rowDateVal).getDate() === selectedDate.getDate() &&
        new Date(rowDateVal).getFullYear() === selectedDate.getFullYear()
      );
    }
    return matchesSearch && matchesDept && matchesDate;
  });

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1500);
  };

  const getStatusStyle = (status) => {
    const s = status.toLowerCase();
    if (s === 'present' || s === 'approved' || s === 'processed') {
      return { bg: '#E7F8EE', color: '#0BA16D' };
    }
    if (s === 'absent' || s === 'rejected') {
      return { bg: '#FBECEE', color: '#E54555' };
    }
    if (s === 'on leave' || s === 'pending') {
      return { bg: '#FEF4EA', color: '#F18F35' };
    }
    return { bg: '#E6F1FA', color: '#1A79C6' };
  };

  const escapeExcelCell = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const buildExcelHtml = () => {
    const dataColumns = sheetData.columns.filter(col => col.key !== 'rowNum');
    const headers = dataColumns
      .map(col => `<th style="width:${col.width}px;">${escapeExcelCell(col.label.replace(/\s*\(.*\)/, ''))}</th>`)
      .join('');
    const rows = filteredRows
      .map((row, index) => {
        const cells = dataColumns
          .map(col => {
            const value = row[col.key] || '';
            if (col.key === 'status') {
              const statusStyle = getStatusStyle(value);
              return `<td><span style="display:inline-block;padding:3px 8px;border-radius:6px;font-weight:700;background:${statusStyle.bg};color:${statusStyle.color};">${escapeExcelCell(value)}</span></td>`;
            }
            return `<td>${escapeExcelCell(value)}</td>`;
          })
          .join('');
        return `<tr><td style="text-align:center;color:#605E5C;">${index + 1}</td>${cells}</tr>`;
      })
      .join('');

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="ProgId" content="Excel.Sheet"><title>${escapeExcelCell(report.label)}</title>
      <style>
        table{border-collapse:collapse;font-family:Arial,sans-serif;color:#323130;}
        th{background:#F3F2F1;border:1px solid #D3D3D3;padding:8px;font-size:11px;font-weight:700;text-align:center;white-space:nowrap;}
        td{border:1px solid #E1DFDD;padding:8px;font-size:11px;white-space:nowrap;}
        .title{background:#051945;color:#FFFFFF;font-size:18px;font-weight:800;text-align:left;}
        .sheet{background:#107C41;color:#FFFFFF;font-weight:700;}
      </style></head><body>
      <table>
        <tr><td class="title" colspan="${dataColumns.length + 1}">AUROV REALITY - ${escapeExcelCell(report.label)}</td></tr>
        <tr><td class="sheet" colspan="${dataColumns.length + 1}">${escapeExcelCell(sheetData.sheetName)}</td></tr>
        <tr><th style="width:40px;">#</th>${headers}</tr>
        ${rows}
      </table>
      </body></html>`;
  };

  const handleDownloadExcel = () => {
    const html = buildExcelHtml();
    const downloadName = sheetData.fileName.replace(/\.xlsx$/i, '.xls');

    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        return;
      }

      const encoded = encodeURIComponent(html);
      Linking.openURL(`data:application/vnd.ms-excel;charset=utf-8,${encoded}`).catch(() => {
        showToast(`Unable to open ${downloadName}`);
      });
    } catch (error) {
      showToast(`Unable to open ${downloadName}`);
    }
  };

  return (
    <OperationsShell navigation={navigation} active="Systems" hideProfile={true} showBack={true}>
      {report.label === 'Attendance Report' ? (
        <View style={sharedStyles.titleWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={sharedStyles.titleLeft}>
              <Text style={[sharedStyles.title, { marginBottom: 0 }]}>Attendance Report</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowDatePicker(true)}
              style={{ padding: 4 }}
            >
              <Ionicons name="calendar-outline" size={22} color="#0C2E78" />
            </TouchableOpacity>
          </View>
          <Text style={sharedStyles.subtitle}>
            Live spreadsheet viewer of human resource records.
          </Text>
        </View>
      ) : (
        <PageTitle
          title={report.label}
          subtitle="Live spreadsheet viewer of human resource records."
        />
      )}

      {/* Department Filter Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={localStyles.deptFilterScroll}
        contentContainerStyle={localStyles.deptFilterContent}
      >
        {['All', 'Sales', 'Marketing', 'Telecaller'].map(dept => (
          <TouchableOpacity
            key={dept}
            activeOpacity={0.8}
            style={[
              localStyles.deptFilterBtn,
              selectedDept === dept && localStyles.deptFilterBtnActive,
            ]}
            onPress={() => setSelectedDept(dept)}
          >
            <Text
              style={[
                localStyles.deptFilterBtnText,
                selectedDept === dept && localStyles.deptFilterBtnTextActive,
              ]}
            >
              {dept}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Date Chip */}
      {report.label === 'Attendance Report' && selectedDate && (
        <View style={localStyles.dateChipContainer}>
          <View style={localStyles.dateChip}>
            <Text style={localStyles.dateChipText}>
              📅 {formatChipDate(selectedDate)}
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setSelectedDate(null)}
              style={localStyles.dateChipClose}
            >
              <Text style={localStyles.dateChipCloseText}>  ✕</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Date Pickers */}
      {showDatePicker && (
        Platform.OS === 'web' ? (
          <Modal
            transparent
            visible={showDatePicker}
            onRequestClose={() => setShowDatePicker(false)}
            animationType="fade"
          >
            <View style={localStyles.modalOverlay}>
              <View style={localStyles.modalContent}>
                <Text style={localStyles.modalTitle}>Select Date</Text>
                <input
                  type="date"
                  style={{
                    padding: '10px',
                    fontSize: '16px',
                    borderRadius: '6px',
                    border: '1px solid #D3D3D3',
                    width: '100%',
                    marginBottom: '15px',
                    outline: 'none',
                    fontFamily: 'sans-serif',
                  }}
                  value={selectedDate ? selectedDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(new Date(e.target.value));
                    }
                  }}
                />
                <TouchableOpacity
                  style={localStyles.modalCloseBtn}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={localStyles.modalCloseBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        ) : Platform.OS === 'ios' ? (
          <Modal
            transparent
            visible={showDatePicker}
            onRequestClose={() => setShowDatePicker(false)}
            animationType="fade"
          >
            <View style={localStyles.modalOverlay}>
              <View style={localStyles.modalContentIOS}>
                <DateTimePicker
                  value={selectedDate || new Date()}
                  mode="date"
                  display="inline"
                  onChange={(event, date) => {
                    if (date) {
                      setSelectedDate(date);
                    }
                  }}
                />
                <TouchableOpacity
                  style={localStyles.modalCloseBtn}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={localStyles.modalCloseBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        ) : (
          <DateTimePicker
            value={selectedDate || new Date()}
            mode="date"
            display="default"
            onChange={(event, date) => {
              setShowDatePicker(false);
              if (event.type === 'set' && date) {
                setSelectedDate(date);
              }
            }}
          />
        )
      )}

      <View style={localStyles.container}>
        {/* Excel Toolbar */}
        <View style={localStyles.excelToolbar}>
          <View style={localStyles.fileInfoRow}>
            <View style={localStyles.excelIconWrap}>
              <Ionicons name="document-text" size={20} color="#107C41" />
            </View>
            <View style={localStyles.fileMeta}>
              <Text style={localStyles.fileName}>{sheetData.fileName}</Text>
              <Text style={localStyles.fileSize}>Microsoft Excel Worksheet • 24 KB</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              style={localStyles.exportBtn}
              onPress={handleDownloadExcel}
            >
              <Ionicons name="download" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={localStyles.exportBtnText}>Download</Text>
            </TouchableOpacity>
          </View>

          {/* Search bar inside sheet toolbar */}
          <View style={localStyles.searchRow}>
            <View style={localStyles.searchBarWrap}>
              <Ionicons name="search" size={16} color={COLORS.muted} style={{ marginLeft: 10 }} />
              <TextInput
                placeholder="Search cell data..."
                value={search}
                onChangeText={setSearch}
                style={localStyles.searchInput}
                placeholderTextColor={COLORS.muted}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')} style={{ marginRight: 10 }}>
                  <Ionicons name="close-circle" size={16} color={COLORS.muted} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Excel Grid container */}
        <View style={localStyles.gridOuter}>
          {/* Column letters headers indicator bar */}
          <View style={localStyles.formulaBar}>
            <View style={localStyles.formulaIndicator}>
              <Text style={localStyles.formulaIndicatorText}>fx</Text>
            </View>
            <View style={localStyles.formulaInputWrap}>
              <Text style={localStyles.formulaText}>
                {search ? `=FILTER(${sheetData.sheetName}, search_query="${search}")` : `=SELECT(*, FROM: ${sheetData.sheetName})`}
              </Text>
            </View>
          </View>

          {/* Main Grid Horizontal and Vertical Scroll */}
          <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false}>
            <View style={localStyles.sheetTable}>
              {/* Header Row */}
              <View style={localStyles.tableHeaderRow}>
                {sheetData.columns.map((col, idx) => (
                  <View
                    key={col.key}
                    style={[
                      localStyles.th,
                      { width: col.width },
                      idx === 0 && localStyles.rowNumHeader
                    ]}
                  >
                    <Text style={localStyles.thText}>
                      {col.label}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Data Rows */}
              {filteredRows.length === 0 ? (
                <View style={[localStyles.emptyStateRow, { width: sheetData.columns.reduce((sum, c) => sum + c.width, 0) }]}>
                  <Ionicons name="alert-circle-outline" size={24} color={COLORS.muted} style={{ marginBottom: 6 }} />
                  <Text style={localStyles.emptyStateText}>No matching cells found</Text>
                </View>
              ) : (
                filteredRows.map((row, rowIdx) => (
                  <View key={rowIdx} style={localStyles.tableDataRow}>
                    {sheetData.columns.map((col, colIdx) => {
                      if (col.key === 'rowNum') {
                        return (
                          <View key={col.key} style={[localStyles.td, localStyles.rowNumCell, { width: col.width }]}>
                            <Text style={localStyles.rowNumText}>{rowIdx + 1}</Text>
                          </View>
                        );
                      }

                      const val = row[col.key];

                      return (
                        <View key={col.key} style={[localStyles.td, { width: col.width }]}>
                          {col.key === 'status' ? (
                            <View style={[localStyles.cellStatusTag, { backgroundColor: getStatusStyle(val).bg }]}>
                              <Text style={[localStyles.cellStatusText, { color: getStatusStyle(val).color }]}>{val}</Text>
                            </View>
                          ) : (
                            <Text style={localStyles.tdText} numberOfLines={1}>
                              {val}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>

        {/* Excel Tab Sheet Indicators at bottom of grid */}
        <View style={localStyles.excelSheetTabBar}>
          <View style={localStyles.activeSheetTab}>
            <Ionicons name="grid-outline" size={12} color="#107C41" style={{ marginRight: 4 }} />
            <Text style={localStyles.activeSheetTabText}>{sheetData.sheetName}</Text>
          </View>
          <View style={localStyles.inactiveSheetTab}>
            <Text style={localStyles.inactiveSheetTabText}>Sheet2</Text>
          </View>
          <View style={localStyles.inactiveSheetTab}>
            <Text style={localStyles.inactiveSheetTabText}>Sheet3</Text>
          </View>
          <TouchableOpacity style={localStyles.addSheetTabBtn}>
            <Ionicons name="add" size={14} color={COLORS.text} />
          </TouchableOpacity>
        </View>
      </View>

      {toast ? (
        <View style={localStyles.toast}>
          <Text style={localStyles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </OperationsShell>
  );
}

const localStyles = StyleSheet.create({
  container: {
    marginTop: 10,
    paddingBottom: 20,
  },
  excelToolbar: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    marginBottom: 16,
    ...SHADOW,
  },
  fileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  excelIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#E7F2EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMeta: {
    flex: 1,
    marginLeft: 10,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  fileSize: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 1.5,
  },
  exportBtn: {
    backgroundColor: '#107C41',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  searchRow: {
    borderTopWidth: 1,
    borderTopColor: '#F0F3F8',
    paddingTop: 10,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F5F9',
    borderRadius: 8,
    height: 36,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.navy,
    paddingHorizontal: 8,
    fontWeight: '600',
  },
  gridOuter: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOW,
  },
  formulaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D3D3D3',
    backgroundColor: '#FAF9F8',
    height: 32,
  },
  formulaIndicator: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#D3D3D3',
    height: '100%',
    backgroundColor: '#F3F2F1',
  },
  formulaIndicatorText: {
    fontSize: 12,
    fontStyle: 'italic',
    fontWeight: 'bold',
    color: '#107C41',
  },
  formulaInputWrap: {
    flex: 1,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  formulaText: {
    fontSize: 11,
    color: COLORS.navy,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontWeight: '600',
  },
  sheetTable: {
    flexDirection: 'column',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F2F1',
    borderBottomWidth: 1,
    borderBottomColor: '#D3D3D3',
  },
  th: {
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#D3D3D3',
    backgroundColor: '#F3F2F1',
  },
  rowNumHeader: {
    borderRightColor: '#D3D3D3',
    backgroundColor: '#E1DFDD',
  },
  thText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#323130',
  },
  tableDataRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E1DFDD',
  },
  td: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderRightColor: '#E1DFDD',
  },
  rowNumCell: {
    backgroundColor: '#F3F2F1',
    alignItems: 'center',
    paddingHorizontal: 0,
    borderRightColor: '#D3D3D3',
  },
  rowNumText: {
    fontSize: 10,
    color: '#605E5C',
    fontWeight: '600',
  },
  tdText: {
    fontSize: 12,
    color: '#323130',
    fontWeight: '500',
  },
  cellStatusTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cellStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  excelSheetTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F2F1',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    height: 32,
    paddingHorizontal: 10,
  },
  activeSheetTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 2,
    borderTopColor: '#107C41',
    borderColor: '#D3D3D3',
    height: '100%',
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  activeSheetTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#107C41',
  },
  inactiveSheetTab: {
    height: '100%',
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#E1DFDD',
  },
  inactiveSheetTabText: {
    fontSize: 11,
    color: '#605E5C',
    fontWeight: '600',
  },
  addSheetTabBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  emptyStateRow: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  emptyStateText: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },
  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 20,
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  deptFilterScroll: {
    marginBottom: 14,
  },
  deptFilterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    gap: 8,
  },
  deptFilterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
  },
  deptFilterBtnActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  deptFilterBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  deptFilterBtnTextActive: {
    color: COLORS.white,
  },
  dateChipContainer: {
    flexDirection: 'row',
    paddingHorizontal: 2,
    marginBottom: 10,
    marginTop: 2,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F1FA',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#1A79C6',
  },
  dateChipText: {
    fontSize: 12,
    color: '#0C2E78',
    fontWeight: '700',
  },
  dateChipClose: {
    paddingLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateChipCloseText: {
    fontSize: 12,
    color: '#0C2E78',
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 20,
    width: 280,
    ...SHADOW,
  },
  modalContentIOS: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    width: 320,
    alignItems: 'center',
    ...SHADOW,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 12,
  },
  modalCloseBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    alignSelf: 'flex-end',
  },
  modalCloseBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
