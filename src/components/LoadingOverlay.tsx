import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

import { t } from '../i18n';
import { criarEstilos, cor } from '../preferencias/tema';
interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
}

export default function LoadingOverlay({ visible, message }: LoadingOverlayProps) {
  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <ActivityIndicator size="large" color={cor('#183C98')} style={styles.indicator} />
          {message ? <Text style={styles.message}>{t(message)}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = criarEstilos({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    elevation: 5,
    minWidth: 160,
  },
  indicator: {
    marginVertical: 8,
  },
  message: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '700',
    color: '#183C98',
    textAlign: 'center',
  },
});
