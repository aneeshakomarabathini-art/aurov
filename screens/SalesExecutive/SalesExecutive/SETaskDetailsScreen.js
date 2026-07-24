import React from 'react';
import { View, Text, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  ExecutiveScreen,
  Card,
  Pill,
  FileRow,
  InfoLine,
  COLORS,
  styles,
  assignedTasksSeed,
  priorityType,
} from './SECommon';

function value(item, keys, fallback = '-') {
  for (const key of keys) {
    const text = String(item?.[key] ?? '').trim();
    if (text) return text;
  }
  return fallback;
}

export default function SETaskDetailsScreen({ navigation, route }) {
  const taskId = route?.params?.taskId || route?.params?.assignmentId || route?.params?.id;
  const routeTask = route?.params?.task || route?.params;
  const seedTask = assignedTasksSeed.find(item => item.id === taskId || item.taskId === taskId || item.assignmentId === taskId);
  const task = routeTask && Object.keys(routeTask).length > 0 ? routeTask : seedTask || {};

  const pdfName = value(task, ['pdf', 'pdfName', 'fileName', 'assignedPdfName'], 'Assigned work PDF');
  const pdfUri = value(task, ['pdfUri', 'downloadUrl', 'fileUrl', 'uri'], '');
  const title = value(task, ['title', 'taskTitle'], 'Assigned PDF Work');
  const priority = value(task, ['priority'], 'Medium');
  const taskKey = value(task, ['assignmentId', 'taskId', 'id'], taskId || '');

  async function openPdf() {
    if (!pdfUri) return;
    try {
      await Linking.openURL(pdfUri);
    } catch (error) {}
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="Task Details"
      subtitle="Open assigned PDF, complete the work and submit before end of day."
      active="Tasks"
    >
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={[styles.iconCircle, { backgroundColor: COLORS.softPurple }]}>
            <Ionicons name="document-text" size={24} color={COLORS.purple} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.navy, fontWeight: '900', fontSize: 17 }}>{title}</Text>
            <Text style={{ color: COLORS.red, fontWeight: '900', marginTop: 4 }}>{priority} Priority</Text>
          </View>

          <Pill label={priority} type={priorityType(priority)} />
        </View>

        <View style={{ height: 1, backgroundColor: COLORS.line, marginVertical: 14 }} />

        <InfoLine icon="person-outline" label="Assigned By" value={value(task, ['assignedBy', 'managerName'], 'Manager')} />
        <InfoLine icon="calendar-outline" label="Due Date" value={value(task, ['dueDate', 'due'], '-')} color={COLORS.green} />
        <InfoLine icon="checkmark-circle-outline" label="Status" value={value(task, ['status'], 'Assigned')} color={COLORS.green} />

        <View style={{ marginTop: 12 }}>
          <Text style={{ color: COLORS.muted, fontWeight: '700', marginBottom: 5 }}>Description</Text>
          <Text style={{ color: COLORS.text, fontWeight: '700', lineHeight: 20 }}>
            {value(task, ['description', 'notes'], 'Open the assigned PDF and complete the work.')}
          </Text>
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Attached PDF</Text>
        <FileRow file={pdfName} size={value(task, ['size', 'fileSize'], 'PDF')} buttonLabel="Open PDF" onPress={openPdf} />
      </Card>

      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.primaryButton, { backgroundColor: COLORS.green }]}
        onPress={() => navigation.navigate('SESubmitCompletedWork', { task, taskId: taskKey, assignmentId: taskKey })}
      >
        <Ionicons name="cloud-upload-outline" size={20} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Complete & Submit Work</Text>
      </TouchableOpacity>
    </ExecutiveScreen>
  );
}
