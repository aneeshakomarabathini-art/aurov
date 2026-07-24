import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const DEFAULT_COLORS = {
  navy: '#082B5F',
  text: '#24314D',
  muted: '#6B7890',
  line: '#E5EAF2',
  white: '#FFFFFF',
  green: '#149846',
  blue: '#0C65A8',
  red: '#D92D20',
  orange: '#F57C00',
  softBlue: '#EAF4FF',
  softGreen: '#EAF8F0',
  softOrange: '#FFF4E5',
  softRed: '#FDECEC',
};

function clean(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function isResolvedStatus(status) {
  const text = String(status || '').toLowerCase();
  return text.includes('resolved') || text.includes('closed');
}

function formatDateTime(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeReply(reply, index) {
  if (!reply) return null;

  const message = clean(reply.message || reply.reply || reply.note || reply.text, '');
  if (!message) return null;

  return {
    id: clean(reply.replyId || reply.id || `${index}`, `${index}`),
    senderName: clean(reply.senderName || reply.name || reply.createdBy, 'Team'),
    senderRole: clean(reply.senderRole || reply.role, 'User'),
    message,
    createdAt: reply.createdAt || reply.time || reply.date || '',
  };
}

export default function IssueChatPanel({
  issue,
  replies,
  replyText,
  onChangeReplyText,
  onSendReply,
  onResolve,
  onClose,
  colors,
  title = 'Issue Chat',
  inputPlaceholder = 'Type your message...',
  sendLabel = 'Send',
  resolveLabel = 'Resolve Issue',
  allowResolve = false,
  loading = false,
}) {
  const customColors = Object.fromEntries(
    Object.entries(colors || {}).filter(([, value]) => Boolean(value))
  );
  const C = { ...DEFAULT_COLORS, ...customColors };
  const ticketClosed = isResolvedStatus(issue?.status);
  const normalizedReplies = (Array.isArray(replies) ? replies : issue?.replies || [])
    .map(normalizeReply)
    .filter(Boolean);

  const latestReplyText = clean(
    issue?.latestReplyMessage || issue?.reply || issue?.managerNote || issue?.adminNote,
    ''
  );

  const hasLatestAlready = normalizedReplies.some(
    item => clean(item.message).toLowerCase() === latestReplyText.toLowerCase()
  );

  const finalReplies = latestReplyText && !hasLatestAlready
    ? [
        ...normalizedReplies,
        {
          id: 'latest-reply',
          senderName: clean(issue?.latestReplyBy, 'Team'),
          senderRole: clean(issue?.latestReplyRole, 'Support'),
          message: latestReplyText,
          createdAt: issue?.updatedAt || '',
        },
      ]
    : normalizedReplies;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: C.navy }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: C.muted }]} numberOfLines={1}>
            {clean(issue?.title || issue?.subject, 'Reported Issue')} • {clean(issue?.status, 'Open')}
          </Text>
        </View>

        {onClose ? (
          <TouchableOpacity activeOpacity={0.85} style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={18} color={C.navy} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={[styles.originalBox, { backgroundColor: C.softOrange, borderColor: C.line }]}>
        <View style={styles.messageHeader}>
          <Ionicons name="person-circle-outline" size={16} color={C.orange} />
          <Text style={[styles.senderText, { color: C.navy }]} numberOfLines={1}>
            {clean(issue?.reporterName || issue?.executiveName || issue?.employeeName || issue?.customerName || issue?.senderName, 'Reporter')}
          </Text>
          <Text style={[styles.timeText, { color: C.muted }]}>{formatDateTime(issue?.createdAt)}</Text>
        </View>
        <Text style={[styles.messageText, { color: C.text }]}>
          {clean(issue?.message || issue?.description || issue?.details, 'No issue message available.')}
        </Text>
      </View>

      {finalReplies.length === 0 ? (
        <View style={[styles.emptyReplyBox, { borderColor: C.line }]}> 
          <Ionicons name="chatbox-ellipses-outline" size={18} color={C.muted} />
          <Text style={[styles.emptyReplyText, { color: C.muted }]}>No replies yet. Continue the conversation here.</Text>
        </View>
      ) : (
        finalReplies.map((reply, index) => (
          <View key={`${reply.id}-${index}`} style={[styles.replyBubble, { backgroundColor: C.softBlue, borderColor: C.line }]}> 
            <View style={styles.messageHeader}>
              <Ionicons name="chatbubble-ellipses-outline" size={15} color={C.blue} />
              <Text style={[styles.senderText, { color: C.navy }]} numberOfLines={1}>
                {reply.senderName} • {reply.senderRole}
              </Text>
              <Text style={[styles.timeText, { color: C.muted }]}>{formatDateTime(reply.createdAt)}</Text>
            </View>
            <Text style={[styles.messageText, { color: C.text }]}>{reply.message}</Text>
          </View>
        ))
      )}

      {ticketClosed ? (
        <View style={[styles.closedBox, { backgroundColor: C.softGreen, borderColor: C.green }]}> 
          <Ionicons name="lock-closed-outline" size={17} color={C.green} />
          <Text style={[styles.closedText, { color: C.green }]}>This issue is resolved. Chat is closed.</Text>
        </View>
      ) : (
        <View style={styles.replyForm}>
          <TextInput
            value={replyText}
            onChangeText={onChangeReplyText}
            multiline
            editable={!loading}
            placeholder={inputPlaceholder}
            placeholderTextColor={C.muted}
            style={[styles.input, { borderColor: C.line, color: C.text, backgroundColor: C.white }]}
          />

          <View style={styles.buttonRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              style={[styles.sendButton, { backgroundColor: C.blue }, loading && { opacity: 0.65 }]}
              onPress={onSendReply}
              disabled={loading}
            >
              <Ionicons name="send-outline" size={17} color={C.white} />
              <Text style={[styles.sendText, { color: C.white }]}>{loading ? 'Sending...' : sendLabel}</Text>
            </TouchableOpacity>

            {allowResolve && onResolve ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={[styles.resolveButton, { borderColor: C.green, backgroundColor: C.softGreen }]}
                onPress={onResolve}
                disabled={loading}
              >
                <Ionicons name="checkmark-circle-outline" size={17} color={C.green} />
                <Text style={[styles.resolveText, { color: C.green }]}>{resolveLabel}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: '#E5EAF2',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: 14,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F6FA',
  },
  originalBox: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
    marginBottom: 10,
  },
  replyBubble: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
    marginBottom: 10,
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  senderText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '900',
  },
  timeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  messageText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  emptyReplyBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 15,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  emptyReplyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
  },
  replyForm: {
    marginTop: 2,
  },
  input: {
    minHeight: 82,
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
    fontSize: 13,
    fontWeight: '700',
    textAlignVertical: 'top',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  sendButton: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 14,
  },
  sendText: {
    fontSize: 13,
    fontWeight: '900',
  },
  resolveButton: {
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 13,
    borderWidth: 1,
  },
  resolveText: {
    fontSize: 13,
    fontWeight: '900',
  },
  closedBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '900',
  },
});
