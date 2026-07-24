import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ChangePasswordProfileButton({ navigation, compact = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.card, compact && styles.compactCard]}
      onPress={() => navigation?.navigate?.('ChangePassword')}
    >
      <View style={styles.iconBox}>
        <Ionicons name="key-outline" size={21} color="#008D95" />
      </View>
      <View style={styles.textBox}>
        <Text style={styles.title}>Change Password</Text>
        <Text style={styles.subtitle}>Verify current password and set a new password</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#7D879A" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 4,
    shadowColor: '#0B1F3D',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  compactCard: { minHeight: 64 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EAF9F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textBox: { flex: 1, minWidth: 0 },
  title: { color: '#082B5F', fontSize: 14, fontWeight: '900' },
  subtitle: { color: '#667085', fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 4 },
});
