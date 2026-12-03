import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import BottomNavigation from '../../components/BottomNavigation';
import { Icon } from '../../components/AppIcon';

import { t } from '../../i18n';
import { temaEscuro } from '../../preferencias';
import { criarEstilos, cor, ajustarEstilo } from '../../preferencias/tema';
interface PrivacyScreenProps {
  onBack?: () => void;
  onNavigateToHome?: () => void;
  onNavigateToExplore?: () => void;
  onNavigateToPlans?: () => void;
  onNavigateToBenefits?: () => void;
  onNavigateToProfile?: () => void;
}

export default function PrivacyScreen({
  onBack,
  onNavigateToHome,
  onNavigateToExplore,
  onNavigateToPlans,
  onNavigateToBenefits,
  onNavigateToProfile,
}: PrivacyScreenProps) {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={temaEscuro() ? 'light-content' : 'dark-content'} />

      {/* Topo / Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack || onNavigateToProfile}
          activeOpacity={0.7}
        >
          <Icon name="chevron-back" size={24} color={cor('#21479B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('Política e Privacidade')}</Text>
        <View style={ajustarEstilo({ width: 24 })} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.updateDate}>{t('Última atualização: 24 de maio de 2024')}</Text>
        <Text style={styles.introText}>
          
          {t('A sua privacidade é muito importante para nós. Esta Política explica como coletamos, usamos, compartilhamos e protegemos seus dados.')}
        </Text>

        <Text style={styles.sectionTitle}>{t('Tópicos desta política')}</Text>

        <View style={styles.topicsContainer}>
          {[
            { title: 'Dados coletados', desc: 'Quais dados coletamos e como coletamos', icon: 'cloud-upload-outline' },
            { title: 'Como usamos seus dados', desc: 'Finalidades e bases legais', icon: 'link-outline' },
            { title: 'Compartilhamento de dados', desc: 'Com quem e quando compartilhamos', icon: 'share-social-outline' },
            { title: 'Segurança da informação', desc: 'Como protegemos seus dados', icon: 'shield-checkmark-outline' },
            { title: 'Contato', desc: 'Como falar com nosso time', icon: 'headset-outline' },
          ].map((topic, index) => (
            <TouchableOpacity key={index} style={styles.topicCard} activeOpacity={0.7}>
              <View style={styles.topicIconBadge}>
                <Icon name={topic.icon as any} size={20} color={cor('#21479B')} />
              </View>
              <View style={styles.topicInfo}>
                <Text style={styles.topicTitle}>{t(topic.title)}</Text>
                <Text style={styles.topicDesc}>{t(topic.desc)}</Text>
              </View>
              <Icon name="chevron-forward" size={18} color={cor('#94A3B8')} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.fullButton} activeOpacity={0.8}>
          <Text style={styles.fullButtonText}>{t('Ler política completa')}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Componente Global de Navegação */}
      <BottomNavigation
        currentRoute="Profile"
        onNavigateToHome={onNavigateToHome}
        onNavigateToExplore={onNavigateToExplore}
        onNavigateToPlans={onNavigateToPlans}
        onNavigateToBenefits={onNavigateToBenefits}
        onNavigateToProfile={onNavigateToProfile}
      />
    </SafeAreaView>
  );
}

const styles = criarEstilos({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#21479B' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 130 },
  updateDate: { fontSize: 11, color: '#94A3B8', marginBottom: 6 },
  introText: { fontSize: 12, color: '#64748B', lineHeight: 18, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B', marginBottom: 12 },
  topicsContainer: { gap: 10, marginBottom: 20 },
  topicCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 14,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  topicIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0F4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicInfo: { flex: 1 },
  topicTitle: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  topicDesc: { fontSize: 11, color: '#64748B', marginTop: 2 },
  fullButton: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  fullButtonText: { fontSize: 13, fontWeight: '700', color: '#21479B' },
});