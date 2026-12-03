import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  ImageSourcePropType,
  Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import PrivateBottomNav from '../../components/PrivateBottomNav';
import PrivateHeader from '../../components/PrivateHeader';
import PetAvatar from '../../components/PetAvatar';
import AbasMeusPets from '../../components/AbasMeusPets';
import { theme } from '../../theme/privateTheme';
import type { Pet } from './PrivatePetsFlowScreen';
import type { ConsultationAppointment } from './PrivateConsultationsScreen';
import {
  SERVICES,
  PLAN_ORDER,
  PLAN_NAMES,
  PLAN_COVERAGE,
  PLAN_FEATURES,
  PLAN_MEDICINE_DISCOUNT,
  getPlanId,
  type PlanId,
} from '../../data/planCoverage';
import { IconMC } from '../../components/AppIcon';

import { t } from '../../i18n';
import { criarEstilos, cor, ajustarEstilo } from '../../preferencias/tema';
interface PrivateBenefitsScreenProps {
  onBack?: () => void;
  onNavigateToHome?: () => void;
  onNavigateToExplore?: () => void;
  onNavigateToPlans?: () => void;
  onNavigateToBenefits?: () => void;
  onNavigateToProfile?: () => void;
  onNavigateToAddPet?: () => void;
  onSchedule?: (petId: string) => void;
  onContractPlan?: (petId: string | null, planId: PlanId) => void;
  onChangePlan?: (petId: string, planId: PlanId) => void;
  pets?: Pet[];
  appointments?: ConsultationAppointment[];
}

// Largura do banner: a tela menos as margens laterais (18 + 18).
const BANNER_WIDTH = Dimensions.get('window').width - 36;

const C = theme.colors;
const F = theme.fonts;

const BANNERS: Record<PlanId, ImageSourcePropType> = {
  bronze: require('../../assets/Plano-Bronze.png'),
  prata: require('../../assets/Plano-Prata.png'),
  ouro: require('../../assets/Plano-Ouro.png'),
  diamante: require('../../assets/Plano-Diamante.png'),
};

export default function PrivateBenefitsScreen({
  onBack,
  onNavigateToHome,
  onNavigateToPlans,
  onNavigateToProfile,
  onNavigateToAddPet,
  onSchedule,
  onContractPlan,
  onChangePlan,
  pets = [],
  appointments = [],
}: PrivateBenefitsScreenProps) {
  const [selectedPetId, setSelectedPetId] = useState<string | null>(pets[0]?.id ?? null);
  const selectedPet = pets.find((pet) => pet.id === selectedPetId) ?? pets[0] ?? null;
  const petPlan = selectedPet?.hasActivePlan ? getPlanId(selectedPet.plan) : null;

  const [tabPlan, setTabPlan] = useState<PlanId>(petPlan ?? 'ouro');

  // Uso do mês de cada serviço coberto pelo plano do pet.
  const usage = useMemo(() => {
    if (!selectedPet || !petPlan) return [];
    const now = new Date();
    const coverage = PLAN_COVERAGE[petPlan];
    return SERVICES.filter((service) => coverage[service.id] !== undefined).map((service) => {
      const quota = coverage[service.id]!;
      const used = appointments.filter((item) => {
        if (item.petId !== selectedPet.id || item.status === 'cancelled') return false;
        const [year, month] = item.date.split('-').map(Number);
        return (
          (item.serviceId ?? 'consulta') === service.id &&
          year === now.getFullYear() &&
          month === now.getMonth() + 1
        );
      }).length;
      return { id: service.id, name: service.name, quota, used };
    });
  }, [selectedPet, petPlan, appointments]);

  // Botão de cada plano na vitrine, conforme o pet escolhido.
  const planAction = (() => {
    if (!selectedPet) return { label: `Conhecer o ${PLAN_NAMES[tabPlan]}`, kind: 'contract' as const };
    if (petPlan === tabPlan) return { label: `Plano atual ${selectedPet.gender === 'Macho' ? 'do' : 'da'} ${selectedPet.name}`, kind: 'current' as const };
    if (petPlan) return { label: 'Mudar para este plano', kind: 'change' as const };
    return { label: `Contratar para ${selectedPet.gender === 'Macho' ? 'o' : 'a'} ${selectedPet.name}`, kind: 'contract' as const };
  })();

  const runPlanAction = () => {
    if (planAction.kind === 'current') return;
    if (planAction.kind === 'change' && selectedPet) onChangePlan?.(selectedPet.id, tabPlan);
    else onContractPlan?.(selectedPet?.id ?? null, tabPlan);
  };

  return (
    <SafeAreaView style={styles.container}>
      <PrivateHeader title={t('Meus pets')} onBack={onBack ?? onNavigateToHome} />
      <AbasMeusPets atual="beneficios" />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* ---------- USO DO MÊS ---------- */}
        {pets.length === 0 ? (
          <View style={[styles.card, styles.emptyCard]}>
            <PetAvatar size={60} />
            <Text style={styles.emptyTitle}>{t('Cadastre seu pet')}</Text>
            <Text style={styles.emptyText}>{t('Os benefícios do plano aparecem aqui assim que seu pet tiver um.')}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={onNavigateToAddPet} activeOpacity={0.85}>
              <Text style={styles.primaryButtonText}>{t('Adicionar pet')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{t('Seus pets')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.petList}>
              {pets.map((pet) => {
                const isSelected = pet.id === selectedPet?.id;
                const plan = pet.hasActivePlan ? getPlanId(pet.plan) : null;
                return (
                  <TouchableOpacity
                    key={pet.id}
                    style={[styles.petPill, isSelected && styles.petPillActive]}
                    onPress={() => {
                      setSelectedPetId(pet.id);
                      if (plan) setTabPlan(plan);
                    }}
                    activeOpacity={0.8}
                  >
                    <PetAvatar
                      species={pet.species}
                      avatar={pet.avatar}
                      size={32}
                      background={isSelected ? C.card : C.primarySoft}
                    />
                    <View>
                      <Text style={styles.petPillName} numberOfLines={1}>{t(pet.name)}</Text>
                      <Text style={[styles.petPillPlan, ajustarEstilo({ color: plan ? C.success : C.warning })]}>
                        {t(plan ? PLAN_NAMES[plan].replace('Plano ', '') : 'Sem plano')}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {petPlan && selectedPet ? (
              <View style={styles.usageCard}>
                <View style={styles.usageHeader}>
                  <View style={styles.usageCrown}>
                    <IconMC name="crown" size={22} color="#FECA3E" />
                  </View>
                  <View style={ajustarEstilo({ flex: 1 })}>
                    <Text style={styles.usageTitle}>{t(PLAN_NAMES[petPlan])}</Text>
                    <Text style={styles.usageEyebrow}>{t('Uso do mês ·')} {selectedPet.name}</Text>
                  </View>
                </View>

                <View style={styles.usageList}>
                  {usage.map((item, index) => {
                    const ilimitado = item.quota === 'ilimitado';
                    const total = ilimitado ? 0 : Number(item.quota) || 0;
                    const usado = ilimitado ? 0 : Math.min(item.used, total);
                    const esgotado = !ilimitado && total > 0 && usado >= total;
                    return (
                      <View key={item.id} style={[styles.usageRow, index > 0 && styles.usageRowDivider]}>
                        <View style={styles.usageRowTop}>
                          <Text style={styles.usageTileLabel} numberOfLines={1}>{t(item.name)}</Text>
                          {esgotado ? (
                            <Text style={styles.usageTileWarning}>{t('Cota esgotada')}</Text>
                          ) : (
                            <Text style={styles.usageTileValue}>
                              {ilimitado ? t('Ilimitado') : t('{0} de {1}', { 0: usado, 1: total })}
                            </Text>
                          )}
                        </View>
                        {!ilimitado && total > 0 && (
                          <View style={styles.usageBar}>
                            <View
                              style={[
                                styles.usageBarFill,
                                esgotado && styles.usageBarFillFull,
                                ajustarEstilo({ width: `${Math.max(4, (usado / total) * 100)}%` }),
                              ]}
                            />
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={styles.scheduleButton}
                  onPress={() => onSchedule?.(selectedPet.id)}
                  activeOpacity={0.85}
                >
                  <Feather name="calendar" size={16} color="#183B72" />
                  <Text style={styles.scheduleText}>{t('Agendar serviço')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={[styles.card, styles.noPlanCard]}>
                <Text style={styles.noPlanTitle}>{t(selectedPet?.name)} {t('ainda não tem plano')}</Text>
                <Text style={styles.noPlanText}>{t('Escolha um plano abaixo para liberar consultas, banho e tosa e mais.')}</Text>
              </View>
            )}

            {petPlan && (
              <Text style={styles.discountNote}>
                + {t(PLAN_MEDICINE_DISCOUNT[petPlan])}{t('% de desconto em medicamentos na rede credenciada')}
              </Text>
            )}
          </>
        )}

        {/* ---------- CONHEÇA OS PLANOS ---------- */}
        <Text style={[styles.sectionTitle, ajustarEstilo({ marginTop: 24 })]}>{t('Conheça os planos')}</Text>
        <View style={styles.tabs}>
          {PLAN_ORDER.map((id) => (
            <TouchableOpacity
              key={id}
              style={[styles.tab, tabPlan === id && styles.tabActive]}
              onPress={() => setTabPlan(id)}
            >
              <Text style={[styles.tabText, tabPlan === id && styles.tabTextActive]}>
                {t(PLAN_NAMES[id].replace('Plano ', ''))}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity activeOpacity={0.92} onPress={runPlanAction} disabled={planAction.kind === 'current'}>
          <Image source={BANNERS[tabPlan]} style={styles.banner} resizeMode="cover" />
        </TouchableOpacity>

        <View style={[styles.card, styles.featureCard]}>
          {PLAN_FEATURES[tabPlan].map((feature, index) => (
            <View
              key={feature.text}
              style={[styles.featureRow, index < PLAN_FEATURES[tabPlan].length - 1 && styles.divider]}
            >
              <Feather name="check-circle" size={16} color={cor(C.success)} />
              <Text style={styles.featureText}>{t(feature.text)}</Text>
              <Text style={styles.featureCount}>{t(feature.count)}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.planButton, planAction.kind === 'current' && styles.planButtonCurrent]}
          onPress={runPlanAction}
          disabled={planAction.kind === 'current'}
          activeOpacity={0.85}
        >
          {planAction.kind === 'current' && <Feather name="check-circle" size={16} color={cor(C.primary)} />}
          <Text style={[styles.planButtonText, planAction.kind === 'current' && ajustarEstilo({ color: C.primary })]}>
            {t(planAction.label)}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <PrivateBottomNav
        currentRoute="PrivateBenefits"
        onNavigateToHome={onNavigateToHome}
        onNavigateToPlans={onNavigateToPlans}
        onNavigateToBenefits={() => {}}
        onNavigateToProfile={onNavigateToProfile}
      />
    </SafeAreaView>
  );
}

const styles = criarEstilos({
  container: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 130 },
  sectionTitle: { fontSize: 16, fontFamily: F.bold, color: C.navy },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: theme.radius.card },
  divider: { borderBottomWidth: 1, borderBottomColor: C.divider },

  // Pets
  petList: { gap: 8, paddingTop: 10, paddingBottom: 14 },
  petPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 24,
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 14,
  },
  petPillActive: { backgroundColor: C.primarySoft, borderColor: C.primary, borderWidth: 1.5 },
  petPillName: { fontSize: 13, fontFamily: F.bold, color: C.navy, maxWidth: 110 },
  petPillPlan: { fontSize: 11, fontFamily: F.semibold, marginTop: 1 },

  // Uso do mês
  usageCard: { backgroundColor: C.primary, borderRadius: 20, padding: 16 },
  usageHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  usageCrown: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(254, 202, 62, 0.16)',
  },
  usageTitle: { fontSize: 18, fontFamily: F.bold, color: '#FFFFFF' },
  usageEyebrow: { fontSize: 12, fontFamily: F.medium, color: '#C9D6EE', marginTop: 1 },
  usageList: { marginTop: 14, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  usageRow: { paddingVertical: 11 },
  usageRowDivider: { borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.1)' },
  usageRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  usageTileLabel: { flex: 1, fontSize: 14, fontFamily: F.medium, color: '#E8EEFA' },
  usageTileValue: { fontSize: 14, fontFamily: F.bold, color: '#FFFFFF' },
  usageTileWarning: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    fontSize: 11,
    fontFamily: F.bold,
    color: '#183B72',
    backgroundColor: '#FECA3E',
  },
  usageBar: { height: 6, marginTop: 8, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.15)' },
  usageBarFill: { height: 6, borderRadius: 3, backgroundColor: '#7BB9B2' },
  usageBarFillFull: { backgroundColor: '#FECA3E' },
  scheduleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.brandYellow,
    borderRadius: 12,
    minHeight: 44,
    marginTop: 12,
  },
  scheduleText: { fontSize: 14, fontFamily: F.bold, color: C.navy },
  discountNote: { fontSize: 11, fontFamily: F.medium, color: C.muted, textAlign: 'center', marginTop: 9 },

  noPlanCard: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', padding: 14 },
  noPlanTitle: { fontSize: 14, fontFamily: F.bold, color: C.navy },
  noPlanText: { fontSize: 12, fontFamily: F.regular, color: C.textSecondary, marginTop: 4, lineHeight: 18 },

  emptyCard: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 16, fontFamily: F.bold, color: C.navy, marginTop: 12 },
  emptyText: { fontSize: 12, fontFamily: F.regular, color: C.muted, textAlign: 'center', marginTop: 5, lineHeight: 18 },
  primaryButton: {
    alignSelf: 'stretch',
    minHeight: 46,
    borderRadius: theme.radius.button,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: F.bold },

  // Vitrine dos planos
  tabs: { flexDirection: 'row', backgroundColor: C.divider, borderRadius: 12, padding: 4, marginTop: 10, marginBottom: 12 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  tabActive: { backgroundColor: C.card },
  tabText: { fontSize: 12, fontFamily: F.semibold, color: C.muted },
  tabTextActive: { color: C.navy, fontFamily: F.bold },
  banner: { width: BANNER_WIDTH, height: BANNER_WIDTH / 2, borderRadius: 16 },
  featureCard: { paddingHorizontal: 14, marginTop: 12 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 11 },
  featureText: { flex: 1, fontSize: 13, fontFamily: F.medium, color: C.navy },
  featureCount: { fontSize: 12, fontFamily: F.semibold, color: C.muted },
  planButton: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 48,
    borderRadius: theme.radius.button,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  planButtonCurrent: { backgroundColor: C.primarySoft },
  planButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: F.bold },
}, ['scheduleText', 'usageTileWarning']);