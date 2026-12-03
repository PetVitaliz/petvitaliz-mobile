import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Icon, IconMC } from './AppIcon';

import { t } from '../i18n';
import { irPara } from '../navigation/atalhos';
import { criarEstilos, cor } from '../preferencias/tema';
type PrivateRoute =
  | 'PrivateHome'
  | 'PrivateExplore'
  | 'PrivatePlans'
  | 'PrivateMyPlan'
  | 'PrivateManagePlan'
  | 'PrivateInvoices'
  | 'PrivateBenefits'
  | 'PrivatePetsFlow'
  | 'PrivateProfile';

interface PrivateBottomNavProps {
  currentRoute: PrivateRoute;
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

export default function PrivateBottomNav({
  currentRoute,
  onNavigateToHome,
  onNavigateToExplore,
  onNavigateToPlans,
  onNavigateToBenefits,
  onNavigateToProfile,
}: PrivateBottomNavProps) {
  const isHomeActive = currentRoute === 'PrivateHome';

  const isPlanActive = [
    'PrivatePlans',
    'PrivateMyPlan',
    'PrivateManagePlan',
    'PrivateInvoices',
  ].includes(currentRoute);

  // "Meus pets" fica ativo na lista de pets e na aba de benefícios
  const isPetsActive = currentRoute === 'PrivatePetsFlow' || currentRoute === 'PrivateBenefits';
  const isProfileActive = currentRoute === 'PrivateProfile';

  return (
    <View style={styles.bottomBarWrapper}>
      <View style={styles.bottomBar}>
        {/* Início */}
        <Tab
          active={isHomeActive}
          label={t('Início')}
          onPress={onNavigateToHome}
        >
          <Icon
            name={isHomeActive ? 'home' : 'home-outline'}
            size={20}
            color={cor(isHomeActive ? ACTIVE_ICON_COLOR : INACTIVE_ICON_COLOR)}
          />
        </Tab>

        {/* Plano */}
        <Tab
          active={isPlanActive}
          label={t('Plano')}
          onPress={onNavigateToPlans}
        >
          <IconMC
            name={isPlanActive ? 'crown' : 'crown-outline'}
            size={24} // a coroa é um desenho menor; 24 fica do tamanho visual dos outros ícones de 20
            color={cor(isPlanActive ? ACTIVE_ICON_COLOR : INACTIVE_ICON_COLOR)}
          />
        </Tab>

        {/* Meus pets (benefícios ficam numa aba dentro dele) */}
        <Tab
          active={isPetsActive}
          label={t('Meus pets')}
          onPress={() => irPara('pets')}
        >
          <IconMC
            name={isPetsActive ? 'paw' : 'paw-outline'}
            size={21}
            color={cor(isPetsActive ? ACTIVE_ICON_COLOR : INACTIVE_ICON_COLOR)}
          />
        </Tab>

        {/* Perfil */}
        <Tab
          active={isProfileActive}
          label={t('Perfil')}
          onPress={onNavigateToProfile}
        >
          <Icon
            name={isProfileActive ? 'person' : 'person-outline'}
            size={20}
            color={cor(isProfileActive ? ACTIVE_ICON_COLOR : INACTIVE_ICON_COLOR)}
          />
        </Tab>
      </View>
    </View>
  );
}

const styles = criarEstilos({
  bottomBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },

  bottomBar: {
    flexDirection: 'row',
    height: 72,
    backgroundColor: '#FFFFFF',
    width: '92%',
    alignSelf: 'center',
    marginBottom: 28, // folga da barrinha de gestos do celular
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