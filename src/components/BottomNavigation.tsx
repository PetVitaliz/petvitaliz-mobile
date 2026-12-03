import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Icon, IconMC } from './AppIcon';

import { t } from '../i18n';
import { criarEstilos, cor } from '../preferencias/tema';
interface BottomNavigationProps {
  currentRoute: 'Home' | 'Explore' | 'Plans' | 'Benefits' | 'Profile';
  onNavigateToHome?: () => void;
  onNavigateToExplore?: () => void;
  onNavigateToPlans?: () => void;
  onNavigateToBenefits?: () => void;
  onNavigateToProfile?: () => void;
}

const ACTIVE_ICON_COLOR = '#FFFFFF';
const INACTIVE_ICON_COLOR = '#1E293B';

function Tab({
  active,
  label,
  onPress,
  children,
}: {
  active: boolean;
  label: string;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      style={styles.tabItem}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Aba ativa: bloco azul com ícone e nome dentro */}
      <View style={active ? styles.activePill : styles.tabContent}>
        {children}
        <Text
          style={active ? styles.activeTabText : styles.tabText}
          numberOfLines={1}
        >
          {t(label)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function BottomNavigation({
  currentRoute,
  onNavigateToHome,
  onNavigateToPlans,
  onNavigateToBenefits,
  onNavigateToProfile,
}: BottomNavigationProps) {
  const color = (
    route: BottomNavigationProps['currentRoute']
  ) =>
    currentRoute === route
      ? ACTIVE_ICON_COLOR
      : INACTIVE_ICON_COLOR;

  return (
    <View style={styles.bottomBar}>
      {/* INÍCIO */}
      <Tab
        active={currentRoute === 'Home'}
        label={t('Início')}
        onPress={onNavigateToHome}
      >
        <Icon
          name={currentRoute === 'Home' ? 'home' : 'home-outline'}
          size={20}
          color={cor(color('Home'))}
        />
      </Tab>

      {/* PLANO */}
      <Tab
        active={currentRoute === 'Plans'}
        label={t('Plano')}
        onPress={onNavigateToPlans}
      >
        <IconMC
          name={currentRoute === 'Plans' ? 'crown' : 'crown-outline'}
          size={24}
          color={cor(color('Plans'))}
        />
      </Tab>

      {/* BENEFÍCIOS */}
      <Tab
        active={currentRoute === 'Benefits'}
        label={t('Benefícios')}
        onPress={onNavigateToBenefits}
      >
        <Icon
          name={currentRoute === 'Benefits' ? 'gift' : 'gift-outline'}
          size={20}
          color={cor(color('Benefits'))}
        />
      </Tab>

      {/* PERFIL */}
      <Tab
        active={currentRoute === 'Profile'}
        label={t('Perfil')}
        onPress={onNavigateToProfile}
      >
        <Icon
          name={currentRoute === 'Profile' ? 'person' : 'person-outline'}
          size={20}
          color={cor(color('Profile'))}
        />
      </Tab>
    </View>
  );
}

const styles = criarEstilos({
  bottomBar: {
    flexDirection: 'row',
    height: 72,
    backgroundColor: '#FFFFFF',
    // flutua sobre o conteúdo (sem faixa de fundo atrás, igual à barra da área logada)
    position: 'absolute',
    left: '4%',
    right: '4%',
    bottom: 28, // folga da barrinha de gestos do celular
    borderRadius: 28,
    alignItems: 'center',
    paddingHorizontal: 10,
    overflow: 'visible',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },

  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },

  tabContent: {
    width: 64,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Bloco azul da aba ativa, com ícone e nome dentro
  activePill: {
    width: 64,
    height: 52,
    borderRadius: 20,
    backgroundColor: '#183C98',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
    fontFamily: 'PlusJakartaSans_400Regular',
  },

  activeTabText: {
    fontSize: 11,
    color: '#FFFFFF',
    marginTop: 3,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
});