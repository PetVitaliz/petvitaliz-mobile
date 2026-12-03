import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  Alert,
  Modal,
  Animated,
  Easing,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import PrivateBottomNav from '../../components/PrivateBottomNav';
import PrivateHeader from '../../components/PrivateHeader';
import PetAvatar, { getSpeciesIcon } from '../../components/PetAvatar';
import Paginacao, { ITENS_POR_PAGINA } from '../../components/Paginacao';
import AbasMeusPets from '../../components/AbasMeusPets';
import { theme } from '../../theme/privateTheme';
import { PLAN_NAMES, PLAN_COVERAGE, SERVICES, getPlanId } from '../../data/planCoverage';
import type { ConsultationAppointment } from './PrivateConsultationsScreen';
import { Icon, IconMC } from '../../components/AppIcon';
import ProntuarioModal from '../../components/ProntuarioModal';

import { t } from '../../i18n';
import { criarEstilos, cor, ajustarEstilo } from '../../preferencias/tema';
export interface Pet {
  id: string;
  name: string;
  species: string;
  breed: string;
  age: string;
  gender: string;
  weight: string;
  plan: string | null;
  hasActivePlan: boolean;
  bio: string;
  avatar: string | null;
  traits?: string[]; // ids de PET_TRAITS
  loves?: string[]; // ids de PET_LOVES
  source?: {
    birthDate: string;
    age: string;
    species: string;
    otherSpecies: string | null;
  };
}

interface PrivatePetsFlowScreenProps {
  onBack?: () => void;
  onNavigateToHome?: () => void;
  onNavigateToExplore?: () => void;
  onNavigateToPlans?: () => void;
  onNavigateToBenefits?: () => void;
  onNavigateToProfile?: () => void;
  onContractPlan?: (petId: string) => void;

  pets: Pet[];
  onPetsChange: React.Dispatch<React.SetStateAction<Pet[]>>;
  appointments?: ConsultationAppointment[]; // para o Histórico do perfil
  onOpenConsultations?: (petId?: string) => void; // abre Consultas (agendar ou ver todos)
}

// "2026-11-26" -> "26/11/2026"
const brDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
};

const APPOINTMENT_STATUS = {
  scheduled: { label: 'Agendada', bg: '#E7F6EF', color: theme.colors.success },
  completed: { label: 'Concluída', bg: theme.colors.primarySoft, color: theme.colors.primary },
  cancelled: { label: 'Cancelada', bg: '#FDECEC', color: theme.colors.danger },
} as const;

type FlowMode = 'list' | 'empty' | 'step1' | 'step2' | 'step3' | 'profile';
type ProfileTab = 'sobre' | 'saude' | 'historico';

const speciesList = ['Cachorro', 'Gato', 'Ave', 'Outro'];
const genderList = ['Fêmea', 'Macho'];

// Etiquetas do "Sobre o pet". O texto muda conforme o sexo.
export const PET_TRAITS = [
  { id: 'brincalhao', icon: 'smile', male: 'Brincalhão', female: 'Brincalhona' },
  { id: 'carinhoso', icon: 'heart', male: 'Carinhoso', female: 'Carinhosa' },
  { id: 'dorminhoco', icon: 'moon', male: 'Dorminhoco', female: 'Dorminhoca' },
  { id: 'sociavel', icon: 'users', male: 'Sociável', female: 'Sociável' },
  { id: 'agitado', icon: 'zap', male: 'Agitado', female: 'Agitada' },
  { id: 'medroso', icon: 'cloud-lightning', male: 'Medroso', female: 'Medrosa' },
] as const;

export const PET_LOVES = [
  { id: 'passear', icon: 'map', label: 'Passear' },
  { id: 'petiscos', icon: 'gift', label: 'Petiscos' },
  { id: 'bolinha', icon: 'circle', label: 'Bolinha' },
  { id: 'agua', icon: 'droplet', label: 'Água' },
  { id: 'sofa', icon: 'home', label: 'Sofá' },
] as const;

const BIO_LIMIT = 200;

export const traitLabel = (id: string, gender: string) => {
  const trait = PET_TRAITS.find((item) => item.id === id);
  if (!trait) return id;
  return gender === 'Macho' ? trait.male : trait.female;
};

export const loveLabel = (id: string) => PET_LOVES.find((item) => item.id === id)?.label ?? id;

// Idade: guarda "4 anos" / "1 ano" / "3 meses" / "1 mês".
const formatAge = (value: string, unit: 'anos' | 'meses') => {
  const n = Number(value);
  if (unit === 'meses') return `${n} ${n === 1 ? 'mês' : 'meses'}`;
  return `${n} ${n === 1 ? 'ano' : 'anos'}`;
};

const parseAge = (age: string): { value: string; unit: 'anos' | 'meses' } => {
  const value = (age.match(/\d+/) ?? [''])[0];
  return { value, unit: /m[eê]s/i.test(age) ? 'meses' : 'anos' };
};

// Peso: só números e uma vírgula, até 2 casas decimais.
const sanitizeWeight = (text: string) => {
  const cleaned = text.replace(/\./g, ',').replace(/[^0-9,]/g, '');
  const [whole, ...rest] = cleaned.split(',');
  if (rest.length === 0) return whole.slice(0, 3);
  return `${whole.slice(0, 3)},${rest.join('').slice(0, 2)}`;
};

// Etiqueta que dá um pulinho ao ser tocada.
function BounceChip({
  label,
  icon,
  selected,
  tone = 'blue',
  onPress,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  selected: boolean;
  tone?: 'blue' | 'orange';
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.15, useNativeDriver: true, speed: 50, bounciness: 12 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 10 }),
    ]).start();
    onPress();
  };

  const activeStyle = tone === 'blue' ? styles.chipBlue : styles.chipOrange;
  const activeText = tone === 'blue' ? '#FFFFFF' : theme.colors.warning;

  return (
    <Animated.View style={ajustarEstilo({ transform: [{ scale }] })}>
      <TouchableOpacity
        style={[styles.chip, selected && activeStyle]}
        onPress={handlePress}
        activeOpacity={0.85}
      >
        <Feather name={icon} size={13} color={cor(selected ? activeText : theme.colors.textSecondary)} />
        <Text style={[styles.chipText, selected && ajustarEstilo({ color: activeText, fontFamily: theme.fonts.bold })]}>
          {t(label)}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// Linha com ícone do perfil do pet
function InfoRow({ icon, label, value, last }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowDivider]}>
      <View style={styles.infoRowIcon}>
        <Icon name={icon} size={15} color={cor(theme.colors.primary)} />
      </View>
      <Text style={styles.infoRowLabel}>{t(label)}</Text>
      <Text style={styles.infoRowValue} numberOfLines={2}>{t(value)}</Text>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{t(label)}</Text>
      <Text style={styles.detailValue}>{t(value)}</Text>
    </View>
  );
}

export default function PrivatePetsFlowScreen({
  onBack,
  onNavigateToHome,
  onNavigateToExplore,
  onNavigateToPlans,
  onNavigateToBenefits,
  onNavigateToProfile,
  onContractPlan,
  pets,
  onPetsChange,
  appointments = [],
  onOpenConsultations,
}: PrivatePetsFlowScreenProps) {
  const [mode, setMode] = useState<FlowMode>(
    pets.length > 0 ? 'list' : 'empty',
  );

  const [profileTab, setProfileTab] = useState<ProfileTab>('sobre');
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [paginaPets, setPaginaPets] = useState(1);
  const [paginaHist, setPaginaHist] = useState(1);
  const [editingPetId, setEditingPetId] = useState<string | null>(null);

  const [petImage, setPetImage] = useState<string | null>(null);
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState('Cachorro');
  const [petBreed, setPetBreed] = useState('');
  const [petGender, setPetGender] = useState('Fêmea');
  const [petAge, setPetAge] = useState('');
  const [petWeight, setPetWeight] = useState('');
  const [petBio, setPetBio] = useState('');
  const [ageUnit, setAgeUnit] = useState<'anos' | 'meses'>('anos');
  const [petTraits, setPetTraits] = useState<string[]>([]);
  const [petLoves, setPetLoves] = useState<string[]>([]);
  const [choosePlanNow, setChoosePlanNow] = useState(false);

  // Animações da etapa 3
  const avatarWiggle = useRef(new Animated.Value(0)).current;
  const pawWiggle = useRef(new Animated.Value(0)).current;

  const [isSpeciesModalVisible, setIsSpeciesModalVisible] = useState(false);
  const [menuPetAberto, setMenuPetAberto] = useState(false); // ⋮ do perfil
  const [prontuarioAberto, setProntuarioAberto] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Mantém a tela sincronizada com a lista compartilhada.
  useEffect(() => {
    if (mode === 'empty' || mode === 'list') {
      setMode(pets.length > 0 ? 'list' : 'empty');
    }
  }, [pets.length]);

  useEffect(() => {
    if (!successMessage) return;

    const timer = setTimeout(() => setSuccessMessage(''), 2500);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const resetForm = () => {
    setEditingPetId(null);
    setPetImage(null);
    setPetName('');
    setPetSpecies('Cachorro');
    setPetBreed('');
    setPetGender('Fêmea');
    setPetAge('');
    setPetWeight('');
    setPetBio('');
    setAgeUnit('anos');
    setPetTraits([]);
    setPetLoves([]);
    setChoosePlanNow(false);
  };

  const startNewPet = () => {
    resetForm();
    setMode('step1');
  };

  const startEditingPet = (pet: Pet) => {
    setEditingPetId(pet.id);
    setSelectedPet(pet);
    setPaginaHist(1);
    setPetImage(pet.avatar);
    setPetName(pet.name);
    setPetSpecies(pet.species);
    setPetBreed(pet.breed);
    setPetGender(pet.gender);
    const parsedAge = parseAge(pet.age);
    setPetAge(parsedAge.value);
    setAgeUnit(parsedAge.unit);
    setPetWeight(sanitizeWeight(pet.weight.replace(/kg/i, '').trim()));
    setPetBio(pet.bio);
    setPetTraits(pet.traits ?? []);
    setPetLoves(pet.loves ?? []);
    setMode('step1');
  };

  const handlePickPetImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          t('Permissão necessária'),
          t('Precisamos de acesso à galeria para selecionar a foto do pet.'),
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setPetImage(result.assets[0].uri);
      }
    } catch {
      Alert.alert(t('Erro'), t('Não foi possível abrir a galeria.'));
    }
  };

  const handleBack = () => {
    if (mode === 'step1') {
      resetForm();
      setMode(pets.length > 0 ? 'list' : 'empty');
      return;
    }

    if (mode === 'step2') {
      setMode('step1');
      return;
    }

    if (mode === 'step3') {
      setMode('step2');
      return;
    }

    if (mode === 'profile') {
      setMode('list');
      setSelectedPet(null);
      return;
    }

    onBack?.();
  };

  const validateStep1 = () => {
    if (!petName.trim()) {
      Alert.alert(t('Campo obrigatório'), t('Informe o nome do seu pet.'));
      return false;
    }

    return true;
  };

  const validateStep2 = () => {
    if (!petAge.trim() || Number(petAge) === 0) {
      Alert.alert(t('Campo obrigatório'), t('Informe a idade aproximada do pet.'));
      return false;
    }

    return true;
  };

  const savePet = () => {
    const existingPet = pets.find((pet) => pet.id === editingPetId);

    const petData: Pet = {
      id: editingPetId || String(Date.now()),
      name: petName.trim(),
      species: petSpecies,
      breed: petBreed.trim() || 'SRD (Sem Raça Definida)',
      age: formatAge(petAge, ageUnit),
      gender: petGender,
      weight: petWeight.replace(/,$/, '') ? `${petWeight.replace(/,$/, '')} kg` : '',
      plan: existingPet?.plan ?? null,
      hasActivePlan: existingPet?.hasActivePlan ?? false,
      bio: petBio.trim(),
      avatar: petImage,
      traits: petTraits,
      loves: petLoves,
    };
    const wantsPlan = !editingPetId && choosePlanNow;

    if (editingPetId) {
      onPetsChange((previous) =>
        previous.map((pet) =>
          pet.id === editingPetId ? petData : pet,
        ),
      );
      setSuccessMessage('Dados do pet atualizados!');
    } else {
      onPetsChange((previous) => [...previous, petData]);
      setSuccessMessage('Pet cadastrado com sucesso!');
    }

    resetForm();
    setMode('list');

    // "Escolher um plano agora": abre o checkout com este pet.
    if (wantsPlan) {
      if (onContractPlan) onContractPlan(petData.id);
      else onNavigateToPlans?.();
    }
  };

  // A patinha do botão balança e depois conclui.
  const finishWithWiggle = () => {
    pawWiggle.setValue(0);
    Animated.timing(pawWiggle, {
      toValue: 1,
      duration: 450,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(() => savePet());
  };

  // O avatar balança ao entrar na etapa 3.
  useEffect(() => {
    if (mode !== 'step3') return;
    avatarWiggle.setValue(0);
    Animated.timing(avatarWiggle, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [mode]);

  const wiggle = (value: Animated.Value) =>
    value.interpolate({
      inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
      outputRange: ['0deg', '-14deg', '12deg', '-8deg', '4deg', '0deg'],
    });

  const toggleItem = (list: string[], setList: (items: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  };

  const requestDeletePet = (pet: Pet) => {
    if (pet.hasActivePlan) {
      Alert.alert(
        t('Não é possível excluir'),
        t('Este pet possui um plano ativo. Para excluí-lo, solicite o cancelamento do plano primeiro.'),
        [{ text: t('Entendi'), style: 'cancel' }],
      );
      return;
    }

    Alert.alert(
      t('Excluir pet'),
      t(`Tem certeza de que deseja excluir ${pet.name}? Essa ação não poderá ser desfeita.`),
      [
        {
          text: t('Cancelar'),
          style: 'cancel',
        },
        {
          text: t('Excluir'),
          style: 'destructive',
          onPress: () => {
            onPetsChange((previous) =>
              previous.filter((item) => item.id !== pet.id),
            );

            setSelectedPet(null);
            setSuccessMessage('Pet excluído.');
          },
        },
      ],
    );
  };

  const openPetProfile = (pet: Pet) => {
    setSelectedPet(pet);
    setProfileTab('sobre');
    setMode('profile');
  };

  const renderPetAvatar = (pet: Pet, size: number) => {
    if (pet.avatar) {
      return (
        <Image
          source={{ uri: pet.avatar }}
          style={ajustarEstilo({
            width: size,
            height: size,
            borderRadius: size / 4,
          })}
        />
      );
    }

    return (
      <View
        style={[
          styles.petAvatarFallback,
          ajustarEstilo({
            width: size,
            height: size,
            borderRadius: size / 4,
          }),
        ]}
      >
        <IconMC name={getSpeciesIcon(pet.species)} size={size * 0.48} color={cor('#183C98')} />
      </View>
    );
  };

  const renderMenuButton = (
    title: string,
    onPress: () => void,
    icon: keyof typeof Ionicons.glyphMap,
  ) => (
    <TouchableOpacity
      style={styles.menuButton}
      activeOpacity={0.75}
      onPress={onPress}
    >
      <Icon name={icon} size={19} color={cor('#183C98')} />
      <Text style={styles.menuButtonText}>{t(title)}</Text>
      <Icon name="chevron-forward" size={18} color={cor('#94A3B8')} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <PrivateHeader
        title={
          t(mode === 'profile'
            ? 'Perfil Pet'
            : mode === 'step1' || mode === 'step2' || mode === 'step3'
              ? editingPetId
                ? 'Editar pet'
                : 'Adicionar pet'
              : 'Meus Pets')
        }
        onBack={handleBack}
        right={
          mode === 'list' ? (
            <TouchableOpacity onPress={startNewPet} activeOpacity={0.7}>
              <Feather name="plus" size={23} color={cor(theme.colors.primary)} />
            </TouchableOpacity>
          ) : mode === 'profile' && selectedPet ? (
            <TouchableOpacity
              onPress={() => setMenuPetAberto(true)}
              activeOpacity={0.7}
              style={styles.maisBotao}
              accessibilityLabel={t('Mais opções')}
            >
              <Feather name="more-vertical" size={21} color={cor(theme.colors.primary)} />
            </TouchableOpacity>
          ) : undefined
        }
      />
      {(mode === 'list' || mode === 'empty') && <AbasMeusPets atual="pets" />}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {mode === 'empty' && (
          <View style={[styles.v2Card, styles.v2EmptyCard]}>
            <PetAvatar size={72} />
            <Text style={styles.v2EmptyTitle}>{t('Cadastre seu primeiro pet')}</Text>
            <Text style={styles.v2EmptyText}>
              
              {t('Leva menos de 1 minuto. Depois você escolhe um plano para ele.')}
            </Text>
            <TouchableOpacity style={styles.v2PrimaryButton} onPress={startNewPet} activeOpacity={0.85}>
              <Feather name="plus" size={17} color={cor('#FFFFFF')} />
              <Text style={styles.v2PrimaryButtonText}>{t('Adicionar pet')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'empty' && (
          <>
            <Text style={styles.v2SectionTitle}>{t('Por que cadastrar?')}</Text>
            <View style={[styles.v2Card, styles.v2ListCard]}>
              {[
                { icon: 'award' as const, text: 'Contratar um plano para ele' },
                { icon: 'calendar' as const, text: 'Agendar consultas e banho' },
                { icon: 'shield' as const, text: 'Carteira de vacinação digital' },
              ].map((item, index) => (
                <View key={item.text} style={[styles.v2ReasonRow, index < 2 && styles.v2Divider]}>
                  <Feather name={item.icon} size={17} color={cor(theme.colors.primary)} />
                  <Text style={styles.v2ReasonText}>{t(item.text)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {mode === 'list' && (
          <>
            <Text style={styles.v2Count}>
              {t(pets.length)} {t(pets.length === 1 ? 'pet cadastrado' : 'pets cadastrados')}
            </Text>

            {pets.slice((Math.min(paginaPets, Math.ceil(pets.length / ITENS_POR_PAGINA) || 1) - 1) * ITENS_POR_PAGINA, Math.min(paginaPets, Math.ceil(pets.length / ITENS_POR_PAGINA) || 1) * ITENS_POR_PAGINA).map((pet) => {
              const planId = pet.hasActivePlan ? getPlanId(pet.plan) : null;
              const details = [pet.breed, pet.age, pet.gender].filter(Boolean).join(' · ');

              return (
                <View key={pet.id} style={[styles.v2Card, styles.v2PetCard]}>
                  <View style={styles.v2PetTop}>
                    <PetAvatar species={pet.species} avatar={pet.avatar} size={50} />
                    <View style={styles.v2PetInfo}>
                      <Text style={styles.v2PetName}>{t(pet.name)}</Text>
                      <Text style={styles.v2PetDetails} numberOfLines={1}>
                        {t(details || pet.species)}
                      </Text>
                    </View>
                    <View style={[styles.v2Badge, planId ? styles.v2BadgeActive : styles.v2BadgeNoPlan]}>
                      <Text style={[styles.v2BadgeText, ajustarEstilo({ color: planId ? theme.colors.success : theme.colors.warning })]}>
                        {t(planId ? PLAN_NAMES[planId].replace('Plano ', '') : 'Sem plano')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.v2Actions}>
                    {planId ? (
                      <TouchableOpacity
                        style={[styles.v2MainAction, styles.v2MainActionSoft]}
                        onPress={() => openPetProfile(pet)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.v2MainActionText, ajustarEstilo({ color: theme.colors.primary })]}>{t('Ver perfil')}</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.v2MainAction}
                        onPress={() => (onContractPlan ? onContractPlan(pet.id) : onNavigateToPlans?.())}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.v2MainActionText}>{t('Contratar plano')}</Text>
                      </TouchableOpacity>
                    )}

                    {!planId && (
                      <TouchableOpacity style={styles.v2IconButton} onPress={() => openPetProfile(pet)}>
                        <Feather name="eye" size={17} color={cor(theme.colors.primary)} />
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity style={styles.v2IconButton} onPress={() => startEditingPet(pet)}>
                      <Feather name="edit-2" size={16} color={cor(theme.colors.primary)} />
                    </TouchableOpacity>

                    {/* Pet com plano ativo não pode ser excluído (N10) */}
                    {planId ? (
                      <TouchableOpacity style={styles.v2IconButton} onPress={() => requestDeletePet(pet)}>
                        <Feather name="trash-2" size={16} color={cor('#A7B1C2')} />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={styles.v2IconButton} onPress={() => requestDeletePet(pet)}>
                        <Feather name="trash-2" size={16} color={cor(theme.colors.danger)} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
            <Paginacao pagina={Math.min(paginaPets, Math.ceil(pets.length / ITENS_POR_PAGINA) || 1)} total={Math.ceil(pets.length / ITENS_POR_PAGINA)} onChange={setPaginaPets} />

            <TouchableOpacity style={styles.v2AddCard} onPress={startNewPet} activeOpacity={0.8}>
              <Feather name="plus" size={17} color={cor(theme.colors.primary)} />
              <Text style={styles.v2AddText}>{t('Adicionar outro pet')}</Text>
            </TouchableOpacity>
          </>
        )}

        {(mode === 'step1' || mode === 'step2' || mode === 'step3') && (
          <View style={styles.stepHeader}>
            <View style={styles.stepLabelRow}>
              <Text style={styles.stepLabel}>
                
                {t('Etapa')} {t(mode === 'step1' ? 1 : mode === 'step2' ? 2 : 3)} {t('de 3')}
              </Text>
              <Text style={styles.stepLabel}>
                {t(mode === 'step1' ? 'Identificação' : mode === 'step2' ? 'Características' : 'Sobre o pet')}
              </Text>
            </View>
            <View style={styles.stepBars}>
              {[1, 2, 3].map((n) => (
                <View
                  key={n}
                  style={[
                    styles.stepBar,
                    n <= (mode === 'step1' ? 1 : mode === 'step2' ? 2 : 3) && styles.stepBarActive,
                  ]}
                />
              ))}
            </View>
          </View>
        )}

        {mode === 'step1' && (
          <>
            <View style={styles.photoSection}>
              <TouchableOpacity activeOpacity={0.85} onPress={handlePickPetImage}>
                <PetAvatar species={petSpecies} avatar={petImage} size={84} />
                <View style={styles.cameraBadge}>
                  <Feather name="camera" size={13} color={cor('#FFFFFF')} />
                </View>
              </TouchableOpacity>
              <Text style={styles.photoText}>
                {t(petImage ? 'Toque para trocar a foto' : 'Adicionar foto (opcional)')}
              </Text>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>{t('Nome')}</Text>
              <TextInput
                style={styles.field}
                placeholder={t('Ex.: Lua')}
                placeholderTextColor={cor('#9AA6B8')}
                value={petName}
                onChangeText={setPetName}
                maxLength={30}
              />

              <Text style={styles.fieldLabel}>{t('Espécie')}</Text>
              <TouchableOpacity
                style={[styles.field, styles.selectField]}
                onPress={() => setIsSpeciesModalVisible(true)}
                activeOpacity={0.8}
              >
                <IconMC
                  name={getSpeciesIcon(petSpecies)}
                  size={18}
                  color={cor(theme.colors.primary)}
                />
                <Text style={styles.selectFieldText}>{t(petSpecies)}</Text>
                <Feather name="chevron-down" size={18} color={cor(theme.colors.muted)} />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>
                
                {t('Raça')} <Text style={styles.fieldOptional}>{t('(opcional)')}</Text>
              </Text>
              <TextInput
                style={[styles.field, ajustarEstilo({ marginBottom: 0 })]}
                placeholder={t('Ex.: Golden Retriever ou SRD')}
                placeholderTextColor={cor('#9AA6B8')}
                value={petBreed}
                onChangeText={setPetBreed}
              />
            </View>

            <TouchableOpacity
              style={styles.v2PrimaryButton}
              onPress={() => {
                if (validateStep1()) setMode('step2');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.v2PrimaryButtonText}>{t('Continuar')}</Text>
            </TouchableOpacity>
          </>
        )}

        {mode === 'step2' && (
          <>
            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>{t('Sexo')}</Text>
              <View style={styles.optionRow}>
                {genderList.map((gender) => {
                  const selected = petGender === gender;
                  return (
                    <TouchableOpacity
                      key={gender}
                      style={[styles.optionButton, selected && styles.optionButtonActive]}
                      onPress={() => setPetGender(gender)}
                      activeOpacity={0.8}
                    >
                      <IconMC
                        name={gender === 'Fêmea' ? 'gender-female' : 'gender-male'}
                        size={16}
                        color={cor(selected ? theme.colors.primary : theme.colors.textSecondary)}
                      />
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>{t(gender)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>{t('Idade aproximada')}</Text>
              <View style={styles.ageRow}>
                <TextInput
                  style={[styles.field, styles.ageInput]}
                  placeholder={t(ageUnit === 'anos' ? 'Ex.: 4' : 'Ex.: 6')}
                  placeholderTextColor={cor('#9AA6B8')}
                  keyboardType="number-pad"
                  value={petAge}
                  onChangeText={(text) => setPetAge(text.replace(/[^0-9]/g, '').slice(0, 2))}
                  maxLength={2}
                />
                <View style={styles.unitToggle}>
                  {(['anos', 'meses'] as const).map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      style={[styles.unitOption, ageUnit === unit && styles.unitOptionActive]}
                      onPress={() => setAgeUnit(unit)}
                    >
                      <Text style={[styles.unitText, ageUnit === unit && styles.unitTextActive]}>{t(unit)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <Text style={styles.fieldLabel}>
                
                {t('Peso')} <Text style={styles.fieldOptional}>{t('(opcional)')}</Text>
              </Text>
              <View style={[styles.field, styles.weightField]}>
                <TextInput
                  style={styles.weightInput}
                  placeholder={t('Ex.: 28,5')}
                  placeholderTextColor={cor('#9AA6B8')}
                  keyboardType="decimal-pad"
                  value={petWeight}
                  onChangeText={(text) => setPetWeight(sanitizeWeight(text))}
                />
                <Text style={styles.weightUnit}>{t('kg')}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.v2PrimaryButton}
              onPress={() => {
                if (validateStep2()) setMode('step3');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.v2PrimaryButtonText}>{t('Continuar')}</Text>
            </TouchableOpacity>
          </>
        )}

        {mode === 'step3' && (
          <>
            <View style={styles.aboutHeader}>
              <Animated.View style={ajustarEstilo({ transform: [{ rotate: wiggle(avatarWiggle) }] })}>
                <PetAvatar species={petSpecies} avatar={petImage} size={50} />
              </Animated.View>
              <View style={ajustarEstilo({ flex: 1 })}>
                <Text style={styles.aboutTitle}>
                  
                  {t('Conta pra gente sobre')} {t(petGender === 'Macho' ? 'o' : 'a')} {t(petName.trim() || 'seu pet')}
                </Text>
                <Text style={styles.aboutSubtitle}>{t('Tudo opcional, toque para marcar')}</Text>
              </View>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>{t(petGender === 'Macho' ? 'Jeitinho dele' : 'Jeitinho dela')}</Text>
              <View style={styles.chipWrap}>
                {PET_TRAITS.map((trait) => (
                  <BounceChip
                    key={trait.id}
                    label={t(petGender === 'Macho' ? trait.male : trait.female)}
                    icon={trait.icon}
                    selected={petTraits.includes(trait.id)}
                    onPress={() => toggleItem(petTraits, setPetTraits, trait.id)}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>{t(petGender === 'Macho' ? 'Ele adora' : 'Ela adora')}</Text>
              <View style={styles.chipWrap}>
                {PET_LOVES.map((love) => (
                  <BounceChip
                    key={love.id}
                    label={t(love.label)}
                    icon={love.icon}
                    tone="orange"
                    selected={petLoves.includes(love.id)}
                    onPress={() => toggleItem(petLoves, setPetLoves, love.id)}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>{t('Algo mais?')}</Text>
              <TextInput
                style={[styles.field, styles.bioField]}
                placeholder={t('Ex.: tem medo de trovão, não gosta de banho...')}
                placeholderTextColor={cor('#9AA6B8')}
                multiline
                maxLength={BIO_LIMIT}
                value={petBio}
                onChangeText={setPetBio}
              />
              <Text style={styles.bioCounter}>
                {t(petBio.length)}/{t(BIO_LIMIT)}
              </Text>
            </View>

            {!editingPetId && (
              <TouchableOpacity
                style={styles.planCheck}
                onPress={() => setChoosePlanNow((value) => !value)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, choosePlanNow && styles.checkboxActive]}>
                  {choosePlanNow && <Feather name="check" size={14} color={cor('#FFFFFF')} />}
                </View>
                <View style={ajustarEstilo({ flex: 1 })}>
                  <Text style={styles.planCheckTitle}>{t('Escolher um plano agora')}</Text>
                  <Text style={styles.planCheckText}>{t('Opcional. Dá para contratar depois.')}</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.v2PrimaryButton} onPress={finishWithWiggle} activeOpacity={0.85}>
              <Animated.View style={ajustarEstilo({ transform: [{ rotate: wiggle(pawWiggle) }] })}>
                <IconMC name="paw" size={18} color={cor('#FFFFFF')} />
              </Animated.View>
              <Text style={styles.v2PrimaryButtonText}>
                {t(editingPetId
                  ? 'Salvar alterações'
                  : choosePlanNow
                    ? 'Concluir e ver planos'
                    : 'Concluir cadastro')}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {mode === 'profile' && selectedPet && (() => {
          const petPlanId = selectedPet.hasActivePlan ? getPlanId(selectedPet.plan) : null;
          const petAppointments = appointments
            .filter((item) => item.petId === selectedPet.id)
            .sort((x, y) => (x.date + x.time < y.date + y.time ? 1 : -1));
          const chips = (selectedPet.traits?.length ?? 0) + (selectedPet.loves?.length ?? 0) > 0;
          return (
          <>
            {/* Cabeçalho */}
            <View style={styles.profilePetHeader}>
              {renderPetAvatar(selectedPet, 92)}
              <Text style={styles.profilePetName}>{t(selectedPet.name)}</Text>
              <Text style={styles.profilePetSubtitle}>
                {t(selectedPet.species)} · {t(selectedPet.breed)}
              </Text>
              {petPlanId ? (
                <View style={styles.planPill}>
                  <IconMC name="crown" size={13} color={cor('#B7791F')} />
                  <Text style={styles.planPillText}>{t(PLAN_NAMES[petPlanId])}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.planPill, styles.planPillEmpty]}
                  onPress={() => onContractPlan?.(selectedPet.id)}
                  activeOpacity={0.8}
                >
                  <IconMC name="crown-outline" size={13} color={cor(T.primary)} />
                  <Text style={[styles.planPillText, ajustarEstilo({ color: T.primary })]}>{t('Sem plano · Contratar')}</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Resumo rápido */}
            <View style={styles.statsRow}>
              {[
                { icon: 'calendar-outline' as const, label: 'Idade', value: selectedPet.age || '—' },
                { icon: (selectedPet.gender === 'Fêmea' ? 'female' : 'male') as 'female' | 'male', label: 'Sexo', value: selectedPet.gender || '—' },
                { icon: 'barbell-outline' as const, label: 'Peso', value: selectedPet.weight || '—' },
              ].map((stat) => (
                <View key={stat.label} style={styles.statTile}>
                  <Icon name={stat.icon} size={17} color={cor(T.primary)} />
                  <Text style={styles.statValue} numberOfLines={1}>{t(stat.value)}</Text>
                  <Text style={styles.statLabel}>{t(stat.label)}</Text>
                </View>
              ))}
            </View>

            {/* Abas */}
            <View style={styles.profileTabs}>
              {(['sobre', 'saude', 'historico'] as ProfileTab[]).map((tab) => (
                <TouchableOpacity
                  key={tab}
                  style={[styles.profileTab, profileTab === tab && styles.profileTabActive]}
                  onPress={() => setProfileTab(tab)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.profileTabText, profileTab === tab && styles.profileTabTextActive]}>
                    {t(tab === 'sobre' ? 'Sobre' : tab === 'saude' ? 'Saúde' : 'Histórico')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {profileTab === 'sobre' && (
              <>
                <View style={styles.detailCard}>
                  <Text style={styles.detailTitle}>{t('Sobre')} {t(selectedPet.name)}</Text>
                  <Text style={styles.bioText}>
                    {t(selectedPet.bio || 'Nenhuma descrição adicionada ainda. Toque em "Editar informações" para contar mais sobre o seu pet.')}
                  </Text>
                  {chips && (
                    <View style={[styles.chipWrap, ajustarEstilo({ marginTop: 12, marginBottom: 0 })]}>
                      {(selectedPet.traits ?? []).map((id) => (
                        <View key={id} style={[styles.chip, styles.chipBlue]}>
                          <Text style={[styles.chipText, ajustarEstilo({ color: '#FFFFFF' })]}>{t(traitLabel(id, selectedPet.gender))}</Text>
                        </View>
                      ))}
                      {(selectedPet.loves ?? []).map((id) => (
                        <View key={id} style={[styles.chip, styles.chipOrange]}>
                          <Text style={[styles.chipText, ajustarEstilo({ color: theme.colors.warning })]}>{t('Adora')} {t(loveLabel(id).toLowerCase())}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={[styles.detailCard, ajustarEstilo({ marginTop: 12 })]}>
                  <Text style={styles.detailTitle}>{t('Informações')}</Text>
                  <InfoRow icon="paw-outline" label={t('Espécie')} value={selectedPet.species} />
                  <InfoRow icon="ribbon-outline" label={t('Raça')} value={selectedPet.breed} />
                  <InfoRow icon="calendar-outline" label={t('Idade')} value={selectedPet.age || 'Não informada'} />
                  <InfoRow icon={selectedPet.gender === 'Fêmea' ? 'female' : 'male'} label={t('Sexo')} value={selectedPet.gender || 'Não informado'} />
                  <InfoRow icon="barbell-outline" label={t('Peso')} value={selectedPet.weight || 'Não informado'} last />
                </View>

              </>
            )}

            {profileTab === 'saude' && (
              petPlanId ? (
                <View style={styles.detailCard}>
                  <Text style={styles.detailTitle}>{t('Cobertura do')} {t(PLAN_NAMES[petPlanId])}</Text>
                  {SERVICES.map((service, index) => {
                    const quota = PLAN_COVERAGE[petPlanId][service.id];
                    return (
                      <View key={service.id} style={[styles.infoRow, index < SERVICES.length - 1 && styles.infoRowDivider]}>
                        <View style={[styles.infoRowIcon, !quota && ajustarEstilo({ backgroundColor: '#F1F4F9' })]}>
                          <Icon name={service.icon as any} size={15} color={cor(quota ? T.primary : '#A7B1C2')} />
                        </View>
                        <Text style={[styles.infoRowValue, ajustarEstilo({ textAlign: 'left' }), !quota && ajustarEstilo({ color: '#A7B1C2' })]}>{t(service.name)}</Text>
                        <Text style={[styles.quotaText, !quota && ajustarEstilo({ color: '#A7B1C2' })]}>
                          {t(!quota ? 'Não incluso' : quota === 'ilimitado' ? 'Ilimitado' : `${quota}x por mês`)}
                        </Text>
                      </View>
                    );
                  })}
                  <TouchableOpacity style={styles.inlineButton} onPress={() => onOpenConsultations?.(selectedPet.id)} activeOpacity={0.85}>
                    <Icon name="calendar-outline" size={16} color={cor('#FFFFFF')} />
                    <Text style={styles.inlineButtonText}>{t('Agendar para')} {t(selectedPet.name)}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.emptyDetailCard}>
                  <View style={styles.emptyIcon}>
                    <Icon name="heart-outline" size={24} color={cor(T.primary)} />
                  </View>
                  <Text style={styles.emptyDetailTitle}>{t('Sem cobertura de saúde')}</Text>
                  <Text style={styles.emptyDetailText}>
                    
                    {t('Com um plano,')} {t(selectedPet.name)} {t('tem consultas, vacinas e emergência 24h.')}
                  </Text>
                  <TouchableOpacity style={styles.inlineButton} onPress={() => onContractPlan?.(selectedPet.id)} activeOpacity={0.85}>
                    <IconMC name="crown-outline" size={16} color={cor('#FFFFFF')} />
                    <Text style={styles.inlineButtonText}>{t('Ver planos')}</Text>
                  </TouchableOpacity>
                </View>
              )
            )}

            {profileTab === 'historico' && (
              petAppointments.length > 0 ? (
                <View style={styles.detailCard}>
                  <Text style={styles.detailTitle}>{t('Agendamentos de')} {t(selectedPet.name)}</Text>
                  {petAppointments.slice((paginaHist - 1) * ITENS_POR_PAGINA, paginaHist * ITENS_POR_PAGINA).map((item, index, list) => {
                    const status = APPOINTMENT_STATUS[item.status];
                    return (
                      <View key={item.id} style={[styles.infoRow, index < list.length - 1 && styles.infoRowDivider]}>
                        <View style={styles.infoRowIcon}>
                          <Icon name="calendar-outline" size={15} color={cor(T.primary)} />
                        </View>
                        <View style={ajustarEstilo({ flex: 1 })}>
                          <Text style={[styles.infoRowValue, ajustarEstilo({ textAlign: 'left' })]} numberOfLines={1}>{t(item.service)}</Text>
                          <Text style={styles.infoRowLabel}>{t(brDate(item.date))} {t('às')} {t(item.time)}</Text>
                        </View>
                        <View style={[styles.statusPill, ajustarEstilo({ backgroundColor: status.bg })]}>
                          <Text style={[styles.statusPillText, ajustarEstilo({ color: status.color })]}>{t(status.label)}</Text>
                        </View>
                      </View>
                    );
                  })}
                  <Paginacao pagina={paginaHist} total={Math.ceil(petAppointments.length / ITENS_POR_PAGINA)} onChange={setPaginaHist} />
                  <TouchableOpacity style={styles.linkButton} onPress={() => onOpenConsultations?.()} activeOpacity={0.7}>
                    <Text style={styles.linkButtonText}>{t('Ver todos os agendamentos')}</Text>
                    <Icon name="chevron-forward" size={15} color={cor(T.primary)} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.emptyDetailCard}>
                  <View style={styles.emptyIcon}>
                    <Icon name="document-text-outline" size={24} color={cor(T.primary)} />
                  </View>
                  <Text style={styles.emptyDetailTitle}>{t('Nenhum agendamento ainda')}</Text>
                  <Text style={styles.emptyDetailText}>
                    
                    {t('As consultas e serviços de')} {t(selectedPet.name)} {t('vão aparecer aqui.')}
                  </Text>
                  <TouchableOpacity style={styles.inlineButton} onPress={() => onOpenConsultations?.(selectedPet.id)} activeOpacity={0.85}>
                    <Icon name="calendar-outline" size={16} color={cor('#FFFFFF')} />
                    <Text style={styles.inlineButtonText}>{t('Agendar agora')}</Text>
                  </TouchableOpacity>
                </View>
              )
            )}

          </>
          );
        })()}
      </ScrollView>

      {/* Menu ⋮ do perfil do pet */}
      <Modal visible={menuPetAberto} transparent animationType="slide" onRequestClose={() => setMenuPetAberto(false)}>
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setMenuPetAberto(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t(selectedPet?.name)}</Text>
            <TouchableOpacity
              style={styles.menuOpcao}
              activeOpacity={0.8}
              onPress={() => {
                setMenuPetAberto(false);
                setProntuarioAberto(true);
              }}
            >
              <View style={[styles.menuOpcaoIcone, ajustarEstilo({ backgroundColor: T.primarySoft })]}>
                <Feather name="file-text" size={19} color={cor(T.primary)} />
              </View>
              <View style={ajustarEstilo({ flex: 1 })}>
                <Text style={styles.menuOpcaoTitulo}>{t('Ver prontuário completo')}</Text>
                <Text style={styles.menuOpcaoTexto}>{t('Anotações do veterinário e PDF')}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={cor('#94A3B8')} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuOpcao}
              activeOpacity={0.8}
              onPress={() => {
                setMenuPetAberto(false);
                if (selectedPet) startEditingPet(selectedPet);
              }}
            >
              <View style={[styles.menuOpcaoIcone, ajustarEstilo({ backgroundColor: '#F1ECFD' })]}>
                <Feather name="edit-2" size={18} color={cor('#6B46C1')} />
              </View>
              <View style={ajustarEstilo({ flex: 1 })}>
                <Text style={styles.menuOpcaoTitulo}>{t('Editar perfil do pet')}</Text>
                <Text style={styles.menuOpcaoTexto}>{t('Nome, foto, peso e mais')}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={cor('#94A3B8')} />
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {selectedPet && (
        <ProntuarioModal
          visible={prontuarioAberto}
          onClose={() => setProntuarioAberto(false)}
          pet={{
            id: selectedPet.id,
            nome: selectedPet.name,
            especie: selectedPet.species,
            sexo: selectedPet.gender,
            idade: selectedPet.age,
            peso: selectedPet.weight,
            avatar: selectedPet.avatar,
          }}
        />
      )}

      {/* Lista de espécies (abre de baixo para cima) */}
      <Modal
        visible={isSpeciesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSpeciesModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setIsSpeciesModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t('Qual é a espécie?')}</Text>
            {speciesList.map((species) => {
              const selected = petSpecies === species;
              return (
                <TouchableOpacity
                  key={species}
                  style={[styles.sheetOption, selected && styles.sheetOptionActive]}
                  onPress={() => {
                    setPetSpecies(species);
                    setIsSpeciesModalVisible(false);
                  }}
                  activeOpacity={0.8}
                >
                  <PetAvatar species={species} size={36} background={selected ? '#FFFFFF' : theme.colors.primarySoft} />
                  <Text style={[styles.sheetOptionText, selected && ajustarEstilo({ fontFamily: theme.fonts.bold })]}>{t(species)}</Text>
                  {selected && <Feather name="check-circle" size={20} color={cor(theme.colors.primary)} />}
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {!!successMessage && (
        <View style={styles.toastCard}>
          <Icon name="checkmark-circle" size={19} color={cor('#10B981')} />
          <Text style={styles.toastText}>{t(successMessage)}</Text>
        </View>
      )}

      {/* A barra some durante o cadastro, para focar em concluir */}
      {(mode === 'list' || mode === 'empty' || mode === 'profile') && (
      <PrivateBottomNav
        currentRoute="PrivatePetsFlow"
        onNavigateToHome={onNavigateToHome}
        onNavigateToExplore={onNavigateToExplore}
        onNavigateToPlans={onNavigateToPlans}
        onNavigateToBenefits={onNavigateToBenefits}
        onNavigateToProfile={onNavigateToProfile}
      />
      )}
    </SafeAreaView>
  );
}

const T = theme.colors;
const TF = theme.fonts;

const styles = criarEstilos({
  // ---- Cadastro de pet ----
  stepHeader: { marginBottom: 16 },
  stepLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  stepLabel: { fontSize: 11, fontFamily: TF.medium, color: T.muted },
  stepBars: { flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E1E7F0' },
  stepBarActive: { backgroundColor: T.primary },
  photoSection: { alignItems: 'center', marginBottom: 16 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: T.primary,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoText: { fontSize: 12, fontFamily: TF.medium, color: T.muted, marginTop: 8 },
  formCard: {
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: theme.radius.card,
    padding: 14,
  },
  fieldLabel: { fontSize: 13, fontFamily: TF.bold, color: T.navy, marginBottom: 7 },
  fieldOptional: { fontSize: 12, fontFamily: TF.regular, color: T.muted },
  field: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: TF.medium,
    color: T.navy,
    backgroundColor: '#FFFFFF',
    marginBottom: 14,
  },
  selectField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectFieldText: { flex: 1, fontSize: 14, fontFamily: TF.semibold, color: T.navy },
  optionRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  optionButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: T.border,
  },
  optionButtonActive: { borderColor: T.primary, borderWidth: 1.5, backgroundColor: T.primarySoft },
  optionText: { fontSize: 13, fontFamily: TF.medium, color: T.textSecondary },
  optionTextActive: { fontFamily: TF.bold, color: T.navy },
  ageRow: { flexDirection: 'row', gap: 8 },
  ageInput: { flex: 1 },
  unitToggle: { flexDirection: 'row', backgroundColor: T.divider, borderRadius: 10, padding: 3, height: 46 },
  unitOption: { paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  unitOptionActive: { backgroundColor: '#FFFFFF' },
  unitText: { fontSize: 12, fontFamily: TF.medium, color: T.muted },
  unitTextActive: { fontFamily: TF.bold, color: T.navy },
  weightField: { flexDirection: 'row', alignItems: 'center', marginBottom: 0 },
  weightInput: { flex: 1, fontSize: 14, fontFamily: TF.medium, color: T.navy, paddingVertical: 10 },
  weightUnit: { fontSize: 13, fontFamily: TF.semibold, color: T.muted },

  aboutHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  aboutTitle: { fontSize: 16, fontFamily: TF.bold, color: T.navy },
  aboutSubtitle: { fontSize: 12, fontFamily: TF.regular, color: T.muted, marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  chipBlue: { backgroundColor: T.primary, borderColor: T.primary },
  chipOrange: { backgroundColor: '#FFF4DE', borderColor: '#FFE2AE' },
  chipText: { fontSize: 12, fontFamily: TF.medium, color: T.textSecondary },
  bioField: { minHeight: 80, paddingTop: 10, textAlignVertical: 'top', marginBottom: 4 },
  bioCounter: { fontSize: 10, fontFamily: TF.regular, color: '#9AA6B8', textAlign: 'right' },
  planCheck: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: 14,
    padding: 13,
    marginTop: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: T.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: T.primary },
  planCheckTitle: { fontSize: 13, fontFamily: TF.bold, color: T.navy },
  planCheckText: { fontSize: 11, fontFamily: TF.regular, color: T.muted, marginTop: 1 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' },
  // menu ⋮ do perfil
  maisBotao: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: T.primarySoft },
  menuOpcao: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 6, borderRadius: 14 },
  menuOpcaoIcone: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  menuOpcaoTitulo: { fontSize: 15, fontFamily: TF.bold, color: T.navy },
  menuOpcaoTexto: { marginTop: 1, fontSize: 12.5, fontFamily: TF.medium, color: T.muted },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 30,
  },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#D5DCE7', alignSelf: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontFamily: TF.bold, color: T.navy, marginBottom: 10 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: 4,
  },
  sheetOptionActive: { backgroundColor: T.primarySoft, borderColor: T.primary },
  sheetOptionText: { flex: 1, fontSize: 14, fontFamily: TF.medium, color: T.navy },

  // ---- Padrão novo (Meus Pets) ----
  v2Card: {
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: theme.radius.bigCard,
  },
  v2EmptyCard: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 18 },
  v2EmptyTitle: { fontSize: 17, fontFamily: TF.bold, color: T.navy, marginTop: 14, textAlign: 'center' },
  v2EmptyText: { fontSize: 12, fontFamily: TF.regular, color: T.muted, textAlign: 'center', lineHeight: 18, marginTop: 6 },
  v2PrimaryButton: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 8,
    minHeight: 48,
    borderRadius: theme.radius.button,
    backgroundColor: T.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  v2PrimaryButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: TF.bold },
  v2SectionTitle: { fontSize: 15, fontFamily: TF.bold, color: T.navy, marginTop: 24, marginBottom: 10 },
  v2ListCard: { paddingHorizontal: 15, borderRadius: theme.radius.card },
  v2ReasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  v2ReasonText: { fontSize: 13, fontFamily: TF.medium, color: T.navy },
  v2Divider: { borderBottomWidth: 1, borderBottomColor: T.divider },

  v2Count: { fontSize: 12, fontFamily: TF.medium, color: T.muted, marginBottom: 10 },
  v2PetCard: { padding: 14, marginBottom: 12 },
  v2PetTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  v2PetInfo: { flex: 1 },
  v2PetName: { fontSize: 16, fontFamily: TF.bold, color: T.navy },
  v2PetDetails: { fontSize: 12, fontFamily: TF.regular, color: T.muted, marginTop: 2 },
  v2Badge: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 },
  v2BadgeActive: { backgroundColor: '#E7F6EF' },
  v2BadgeNoPlan: { backgroundColor: '#FFF4DE' },
  v2BadgeText: { fontSize: 11, fontFamily: TF.bold },
  v2Actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  v2MainAction: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: T.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2MainActionSoft: { backgroundColor: T.primarySoft },
  v2MainActionText: { fontSize: 13, fontFamily: TF.bold, color: '#FFFFFF' },
  v2IconButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: T.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2AddCard: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C9D3E3',
    borderRadius: theme.radius.card,
    paddingVertical: 14,
    marginTop: 2,
  },
  v2AddText: { fontSize: 13, fontFamily: TF.bold, color: T.primary },


  container: {
    flex: 1,
    backgroundColor: T.background,
  },
  header: {
    paddingTop:
      Platform.OS === 'android'
        ? (StatusBar.currentHeight || 24) + 8
        : 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#183C98',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 130,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionMainTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 38,
    paddingHorizontal: 10,
  },
  illustrationCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 28,
  },
  petCardItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  petCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  petAvatarFallback: {
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  petCardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  petCardName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  petCardDetails: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  petCardSubDetails: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  planBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 7,
  },
  activePlanBadge: {
    backgroundColor: '#DCFCE7',
  },
  noPlanBadge: {
    backgroundColor: '#F1F5F9',
  },
  planBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activePlanText: {
    color: '#15803D',
  },
  noPlanText: {
    color: '#64748B',
  },
  petCardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  petCardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  seeProfileLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#183C98',
  },
  actionIconsRight: {
    flexDirection: 'row',
    gap: 10,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addPetButton: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  addPetButtonText: {
    color: '#183C98',
    fontWeight: '800',
    fontSize: 13,
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 24,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
  },
  activeSegment: {
    backgroundColor: '#183C98',
  },
  avatarUploadSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainerMain: {
    position: 'relative',
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  avatarPlaceholderInner: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarImageStyle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cameraBadgeFixed: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#183C98',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  avatarUploadText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginBottom: 10,
    marginTop: 10,
    letterSpacing: 0.5,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 6,
  },
  optionalText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '400',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    fontSize: 13,
    color: '#0F172A',
  },
  selectBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  selectText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  textArea: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    height: 120,
    fontSize: 13,
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  primaryBtn: {
    backgroundColor: '#183C98',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    width: '100%',
    elevation: 2,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    marginTop: 8,
  },
  infoText: {
    flex: 1,
    color: '#475569',
    fontSize: 12,
    lineHeight: 18,
  },
  // ---- Perfil do pet ----
  profilePetHeader: { alignItems: 'center', paddingTop: 12, paddingBottom: 16 },
  profilePetName: { fontSize: 21, fontFamily: TF.bold, color: T.navy, marginTop: 12 },
  profilePetSubtitle: { fontSize: 12, fontFamily: TF.regular, color: T.muted, marginTop: 4 },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF4DE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 10,
  },
  planPillEmpty: { backgroundColor: T.primarySoft },
  planPillText: { fontSize: 12, fontFamily: TF.bold, color: '#B7791F' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statTile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: theme.radius.card,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  statValue: { fontSize: 14, fontFamily: TF.bold, color: T.navy, marginTop: 6 },
  statLabel: { fontSize: 11, fontFamily: TF.regular, color: T.muted, marginTop: 1 },
  profileTabs: {
    flexDirection: 'row',
    backgroundColor: '#EAEFF7',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  profileTab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
  profileTabActive: {
    backgroundColor: T.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  profileTabText: { fontSize: 13, fontFamily: TF.medium, color: T.muted },
  profileTabTextActive: { fontFamily: TF.bold, color: T.primary },
  detailCard: {
    backgroundColor: T.card,
    borderRadius: theme.radius.bigCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: T.border,
  },
  detailTitle: { fontSize: 15, fontFamily: TF.bold, color: T.navy, marginBottom: 8 },
  bioText: { fontSize: 13, fontFamily: TF.regular, color: T.textSecondary, lineHeight: 20 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  infoRowDivider: { borderBottomWidth: 1, borderBottomColor: T.divider },
  infoRowIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: T.primarySoft, alignItems: 'center', justifyContent: 'center' },
  infoRowLabel: { fontSize: 12, fontFamily: TF.regular, color: T.muted },
  infoRowValue: { flex: 1, textAlign: 'right', fontSize: 13, fontFamily: TF.semibold, color: T.navy },
  quotaText: { fontSize: 12, fontFamily: TF.bold, color: T.success },
  statusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  statusPillText: { fontSize: 11, fontFamily: TF.bold },
  linkButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 12 },
  linkButtonText: { fontSize: 13, fontFamily: TF.bold, color: T.primary },
  inlineButton: {
    alignSelf: 'stretch',
    minHeight: 44,
    flexDirection: 'row',
    gap: 8,
    borderRadius: theme.radius.button,
    backgroundColor: T.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  inlineButtonText: { fontSize: 13, fontFamily: TF.bold, color: '#FFFFFF' },
  // Usados por DetailRow (outras telas do fluxo)
  detailRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.divider },
  detailLabel: { fontSize: 11, fontFamily: TF.regular, color: T.muted, marginBottom: 3 },
  detailValue: { fontSize: 13, fontFamily: TF.semibold, color: T.navy },
  emptyDetailCard: {
    backgroundColor: T.card,
    borderRadius: theme.radius.bigCard,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: T.border,
  },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: T.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyDetailTitle: { fontSize: 15, fontFamily: TF.bold, color: T.navy, marginTop: 10 },
  emptyDetailText: { fontSize: 12, fontFamily: TF.regular, color: T.muted, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  secondaryBtn: {
    height: 48,
    borderRadius: theme.radius.button,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    marginBottom: 8,
  },
  secondaryBtnText: { fontSize: 14, fontFamily: TF.bold, color: T.primary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 16,
  },
  modalOption: {
    width: '100%',
    paddingVertical: 13,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#183C98',
  },
  modalCancel: {
    marginTop: 16,
    padding: 8,
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  toastCard: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    elevation: 5,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  menuButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  menuButtonText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
});