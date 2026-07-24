import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import ApprovedCompletedWorksCard from '../../../components/ApprovedCompletedWorksCard';

import {
  ManagerScreen,
  Card,
  Pill,
  COLORS,
  styles,
} from './SMCommon';

import {
  REPORT_PERIODS,
  getReportPeriodLabel,
  loadManagerPdfReports,
  openManagerPdfReport,
  saveSelectedManagerPdfReport,
} from '../../../utils/managerPdfReports';

const DEPARTMENT_TYPE = 'SALES';
const MANAGER_NAME = 'Sales Manager';

function getPickedAsset(result) {
  if (!result || result.canceled) return null;
  if (Array.isArray(result.assets) && result.assets.length > 0) return result.assets[0];
  return result;
}

function trimFileName(value) {
  const text = String(value || '').trim();
  if (!text) return 'No PDF selected';
  return text.length > 34 ? `${text.slice(0, 16)}...${text.slice(-14)}` : text;
}

export default function SMMonthlyReportToAdminScreen({ navigation }) {
  const [periodType, setPeriodType] = useState('monthly');
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [sentReports, setSentReports] = useState([]);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  const loadReports = useCallback(async () => {
    const rows = await loadManagerPdfReports(DEPARTMENT_TYPE);
    setSentReports(rows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports])
  );

  function showMessage(text) {
    setMessage(text);
    setTimeout(() => setMessage(''), 2200);
  }

  async function pickPdf() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      const asset = getPickedAsset(result);
      if (!asset) return;

      setSelectedPdf(asset);
      showMessage(`${asset.name || 'PDF'} selected.`);
    } catch (error) {
      showMessage('Unable to select PDF. Please try again.');
    }
  }

  async function openSentReport(item) {
    try {
      await openManagerPdfReport(item);
    } catch (error) {
      showMessage(error?.message || 'Unable to open this PDF. Please select and send it again.');
    }
  }

  async function sendReport() {
    if (!selectedPdf) {
      showMessage('Please select a PDF before sending.');
      return;
    }

    setSending(true);

    try {
      const report = await saveSelectedManagerPdfReport({
        departmentType: DEPARTMENT_TYPE,
        periodType,
        file: selectedPdf,
        managerName: MANAGER_NAME,
      });

      setSelectedPdf(null);
      await loadReports();
      showMessage(`${getReportPeriodLabel(report.periodType)} PDF report sent to Operation Head.`);
    } catch (error) {
      showMessage('Unable to send PDF report right now.');
    } finally {
      setSending(false);
    }
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Send Report to Operation Head"
      subtitle="Select a PDF and send it as a daily, weekly, or monthly manager report."
      active="Reports"
    >
      {!!message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <Card>
        <Text style={styles.sectionTitle}>Report Type</Text>
        <Text style={localStyles.helpText}>
          Choose whether this PDF should reflect as a daily, weekly, or monthly Sales report in Operation Head and MD screens.
        </Text>

        <View style={localStyles.periodRow}>
          {REPORT_PERIODS.map(item => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.85}
              style={[
                localStyles.periodBtn,
                periodType === item.key && localStyles.periodBtnActive,
              ]}
              onPress={() => setPeriodType(item.key)}
            >
              <Text
                style={[
                  localStyles.periodText,
                  periodType === item.key && localStyles.periodTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Select PDF</Text>
        <TouchableOpacity activeOpacity={0.85} style={localStyles.pdfPicker} onPress={pickPdf}>
          <View style={localStyles.pdfIcon}>
            <Ionicons name="document-text-outline" size={26} color={COLORS.red} />
            <Text style={localStyles.pdfMiniText}>PDF</Text>
          </View>

          <View style={localStyles.pdfInfo}>
            <Text style={localStyles.pdfTitle}>{trimFileName(selectedPdf?.name)}</Text>
            <Text style={localStyles.pdfSub}>
              {selectedPdf ? 'Tap to change selected PDF' : 'Tap here to choose the report PDF'}
            </Text>
          </View>

          <Ionicons name="cloud-upload-outline" size={24} color={COLORS.blue} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            localStyles.sendBtn,
            (!selectedPdf || sending) && localStyles.disabledBtn,
          ]}
          onPress={sendReport}
          disabled={!selectedPdf || sending}
        >
          <Ionicons name={sending ? 'hourglass-outline' : 'paper-plane-outline'} size={20} color={COLORS.white} />
          <Text style={styles.primaryButtonText}>
            {sending ? 'Sending...' : `Send ${getReportPeriodLabel(periodType)} Report`}
          </Text>
        </TouchableOpacity>
      </Card>

      <ApprovedCompletedWorksCard
        colors={COLORS}
        departmentLabel="Sales"
      />

      <Card>
        <View style={localStyles.historyHeader}>
          <Text style={styles.sectionTitle}>Sent PDF Reports</Text>
          <TouchableOpacity activeOpacity={0.8} style={localStyles.refreshBtn} onPress={loadReports}>
            <Ionicons name="refresh-outline" size={18} color={COLORS.green} />
          </TouchableOpacity>
        </View>

        {sentReports.length === 0 ? (
          <View style={localStyles.emptyBox}>
            <Ionicons name="document-text-outline" size={30} color={COLORS.muted} />
            <Text style={localStyles.emptyTitle}>No PDF report sent yet</Text>
            <Text style={localStyles.emptyText}>After you send a PDF, Operation Head and MD can view it in the Sales system.</Text>
          </View>
        ) : (
          sentReports.slice(0, 8).map((item, index) => (
            <View key={item.id || `${item.fileName}-${index}`} style={[localStyles.reportRow, index !== sentReports.length - 1 && localStyles.divider]}>
              <View style={localStyles.reportIcon}>
                <Ionicons name="document-text-outline" size={21} color={COLORS.red} />
              </View>
              <View style={localStyles.reportInfo}>
                <Text style={localStyles.reportName} numberOfLines={1}>{item.fileName || item.title}</Text>
                <Text style={localStyles.reportMeta} numberOfLines={1}>{item.date} • {item.size || 'PDF file'}</Text>
              </View>
              <View style={localStyles.reportActions}>
                <Pill label={getReportPeriodLabel(item.periodType)} type={item.periodType === 'daily' ? 'blue' : item.periodType === 'weekly' ? 'orange' : 'green'} />
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={localStyles.openPdfBtn}
                  onPress={() => openSentReport(item)}
                >
                  <Ionicons name="open-outline" size={15} color={COLORS.blue} />
                  <Text style={localStyles.openPdfText}>Open</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </Card>
    </ManagerScreen>
  );
}

const localStyles = StyleSheet.create({
  messageBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    backgroundColor: COLORS.softGreen,
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  messageText: {
    flex: 1,
    color: COLORS.navy,
    fontWeight: '800',
    fontSize: 12,
    marginLeft: 8,
  },
  helpText: {
    color: COLORS.muted,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 5,
  },
  periodRow: {
    flexDirection: 'row',
    marginTop: 14,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    marginRight: 8,
  },
  periodBtnActive: {
    backgroundColor: COLORS.softGreen,
    borderColor: COLORS.green,
  },
  periodText: {
    color: COLORS.muted,
    fontWeight: '900',
    fontSize: 12,
  },
  periodTextActive: {
    color: COLORS.green,
  },
  pdfPicker: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#F8FAFC',
  },
  pdfIcon: {
    width: 48,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pdfMiniText: {
    color: COLORS.red,
    fontSize: 9,
    fontWeight: '900',
    marginTop: 1,
  },
  pdfInfo: {
    flex: 1,
  },
  pdfTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 14,
  },
  pdfSub: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12,
    marginTop: 4,
  },
  sendBtn: {
    marginTop: 14,
    width: '100%',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  emptyTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    marginTop: 8,
  },
  emptyText: {
    color: COLORS.muted,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  reportIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: COLORS.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  reportInfo: {
    flex: 1,
    paddingRight: 8,
  },
  reportName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12.5,
  },
  reportMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },
  reportActions: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 6,
  },
  openPdfBtn: {
    marginTop: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: COLORS.softBlue,
    flexDirection: 'row',
    alignItems: 'center',
  },
  openPdfText: {
    color: COLORS.blue,
    fontWeight: '900',
    fontSize: 11,
    marginLeft: 3,
  },
});
