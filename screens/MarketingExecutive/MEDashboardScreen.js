import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { listMyMarketingAssignments, listMyMarketingSubmissions } from '../../api/marketingWorkApi';
import {
  readStoredAuthProfile,
  EMPLOYEE_PROFILE_KEYS,
  getDisplayName,
  getRoleLabel,
  normalizeProfile,
} from '../../utils/authProfile';

import {
  ExecutiveScreen,
  Card,
  StatCard,
  ActionTile,
  Avatar,
  ProgressBar,
  SectionTitle,
  COLORS,
  styles,
} from './MECommon';

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeStatus(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('complete') || text.includes('submit') || text.includes('upload')) return 'Completed';
  return 'Open';
}

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

export default function MEDashboardScreen({ navigation }) {
  const [profile, setProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  const loadDashboard = useCallback(async () => {
    const storedProfile = await readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS);
    setProfile(normalizeProfile(storedProfile || {}));

    const [assignmentResult, submissionResult] = await Promise.all([
      listMyMarketingAssignments(),
      listMyMarketingSubmissions(),
    ]);

    if (assignmentResult.ok) setAssignments(asArray(assignmentResult.data));
    if (submissionResult.ok) setSubmissions(asArray(submissionResult.data));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const employeeName = getDisplayName(profile || {}, 'Marketing Executive');
  const employeeRole = getRoleLabel(profile?.role || profile?.designation, 'Marketing Executive');
  const todayKey = getTodayKey();
  const todayAssignments = assignments.filter(item => String(item.dateKey || item.workDate || '').slice(0, 10) === todayKey);
  const openTasks = assignments.filter(item => normalizeStatus(item.status) === 'Open');
  const completedTasks = assignments.filter(item => normalizeStatus(item.status) === 'Completed');
  const latestTasks = (todayAssignments.length > 0 ? todayAssignments : assignments).slice(0, 3);
  const progressTotal = assignments.length || 1;
  const progressPercent = Math.min(100, Math.round((completedTasks.length / progressTotal) * 100));

  function openTask(task) {
    if (!task) return;
    navigation.navigate('MEAssignedTasks', {
      openTaskId: task.assignmentId || task.taskId || task.id,
      task,
    });
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="Marketing Executive Dashboard"
      subtitle="Open assigned PDF work and track daily submission status."
      active="Dashboard"
      showBack={false}
    >
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Avatar label={employeeName} size={58} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.navy, fontSize: 18, fontWeight: '900' }}>
              Hello, {employeeName}
            </Text>
            <Text style={{ color: COLORS.muted, fontWeight: '700', marginTop: 3 }}>
              {employeeRole}
            </Text>
          </View>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', marginBottom: 14 }}>
        <TouchableOpacity activeOpacity={0.86} style={{ flex: 1 }} onPress={() => navigation.navigate('MEAssignedTasks')}>
          <StatCard icon="clipboard-outline" label="Assigned Today" value={String(todayAssignments.length)} bg={COLORS.softBlue} color={COLORS.blue} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.86} style={{ flex: 1 }} onPress={() => navigation.navigate('MEAssignedTasks')}>
          <StatCard icon="document-text-outline" label="Open PDFs" value={String(openTasks.length)} bg={COLORS.softPurple} color={COLORS.purple} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.86} style={{ flex: 1 }} onPress={() => navigation.navigate('MESubmissionHistory')}>
          <StatCard icon="checkmark-circle-outline" label="Submitted" value={String(submissions.length)} bg={COLORS.softGreen} color={COLORS.green} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.86} style={{ flex: 1 }} onPress={() => navigation.navigate('MEAssignedTasks')}>
          <StatCard icon="time-outline" label="Pending" value={String(openTasks.length)} bg={COLORS.softOrange} color={COLORS.orange} />
        </TouchableOpacity>
      </View>

      <Card>
        <SectionTitle title="Current Tasks" />
        {latestTasks.length === 0 ? (
          <Text style={{ color: COLORS.muted, fontWeight: '800', lineHeight: 20 }}>
            No assigned PDF work yet. Marketing Manager assigned work will appear here.
          </Text>
        ) : (
          latestTasks.map(task => (
            <TaskRow
              key={task.assignmentId || task.taskId || task.id}
              icon="document-text"
              title={displayText(task.title || task.taskTitle, 'Assigned PDF Work')}
              sub="Open PDF"
              priority={displayText(task.priority, 'Medium Priority')}
              color={String(task.priority || '').toLowerCase().includes('high') ? COLORS.red : COLORS.orange}
              onPress={() => openTask(task)}
            />
          ))
        )}
      </Card>

      <Card>
        <SectionTitle title="Today’s Status" />
        <StatusRow icon="refresh-outline" label="In Progress" value={String(openTasks.length)} percent={Math.max(5, 100 - progressPercent)} color={COLORS.blue} />
        <StatusRow icon="checkmark-circle-outline" label="Completed" value={String(completedTasks.length)} percent={progressPercent} color={COLORS.green} />
      </Card>

      <Card>
        <SectionTitle title="Quick Actions" />
        <View style={{ flexDirection: 'row' }}>
          <ActionTile
            icon="document-text-outline"
            label="Open Assigned PDF"
            bg={COLORS.softBlue}
            color={COLORS.blue}
            onPress={() => navigation.navigate('MEAssignedTasks')}
          />
          <ActionTile
            icon="cloud-upload-outline"
            label="Submit Work"
            bg={COLORS.softGreen}
            color={COLORS.green}
            onPress={() => navigation.navigate('MESubmitCompletedWork')}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ActionTile
            icon="calendar-outline"
            label="Apply Leave"
            bg={COLORS.softPurple}
            color={COLORS.purple}
            onPress={() => navigation.navigate('MELeaveIssue', { openSection: 'leave' })}
          />
          <ActionTile
            icon="alert-circle-outline"
            label="Raise Issue"
            bg={COLORS.softOrange}
            color={COLORS.orange}
            onPress={() => navigation.navigate('MELeaveIssue', { openSection: 'issue' })}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ActionTile
            icon="list-outline"
            label="Task Calendar"
            bg={COLORS.softBlue}
            color={COLORS.blue}
            onPress={() => navigation.navigate('MEAssignedTasks', { showCalendar: true })}
          />
          <ActionTile
            icon="folder-open-outline"
            label="History"
            bg={COLORS.softGreen}
            color={COLORS.green}
            onPress={() => navigation.navigate('MESubmissionHistory')}
          />
        </View>
      </Card>
    </ExecutiveScreen>
  );
}

function TaskRow({ icon, title, sub, priority, color, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.line,
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
      }}
    >
      <View style={[styles.smallIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.navy, fontWeight: '900', fontSize: 15 }}>{title}</Text>
        <Text style={{ color: COLORS.blue, fontWeight: '900', marginTop: 4 }}>
          <Ionicons name="document-outline" size={13} /> {sub}
        </Text>
      </View>

      <View style={{ backgroundColor: `${color}15`, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
        <Text style={{ color, fontWeight: '900', fontSize: 11 }}>{priority}</Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
    </TouchableOpacity>
  );
}

function StatusRow({ icon, label, value, percent, color }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
      <View style={[styles.smallIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={{ width: 100, color: COLORS.navy, fontWeight: '900' }}>{label}</Text>
      <ProgressBar value={percent} color={color} />
      <Text style={{ color: COLORS.navy, fontWeight: '900', fontSize: 18, marginLeft: 12 }}>{value}</Text>
    </View>
  );
}
