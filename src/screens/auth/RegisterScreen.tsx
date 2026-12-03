import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  SafeAreaView,
  StatusBar,
  Platform,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { errorMessage } from '../../utils/notify';
import { cpfError } from '../../utils/cpf';
import { Icon } from '../../components/AppIcon';

import { t } from '../../i18n';
import { criarEstilos, cor } from '../../preferencias/tema';
interface RegisterScreenProps {
  onRegisterSuccess?: () => void;
  onNavigateToLogin?: () => void;
  onNavigateToTerms?: () => void;
  onNavigateToPrivacy?: () => void;
  onBack?: () => void;
  registeredEmails?: string[];
  onRegisterUser?: (email: string) => void;
  onSubmit?: (data: RegisterData) => Promise<void>;
}

export interface RegisterData {
  fullName: string;
  email: string;
  cpf: string;
  phone: string;
  birthDate: Date;
  password: string;
}

interface Country {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
  mask: string;
}

const COUNTRIES: Country[] = [
  { code: 'BR', name: 'Brasil', flag: '🇧🇷', dialCode: '+55', mask: '(99) 99999-9999' },
  { code: 'US', name: 'Estados Unidos', flag: '🇺🇸', dialCode: '+1', mask: '(999) 999-9999' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹', dialCode: '+351', mask: '999 999 999' },
  { code: 'ES', name: 'Espanha', flag: '🇪🇸', dialCode: '+34', mask: '999 99 99 99' },
];

export default function RegisterScreen({
  onRegisterSuccess,
  onNavigateToLogin,
  onNavigateToTerms,
  onNavigateToPrivacy,
  onBack,
  registeredEmails = [],
  onRegisterUser,
  onSubmit,
}: RegisterScreenProps) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [cpf, setCpf] = useState('');
  const [loading, setLoading] = useState(false);

  // Data de nascimento e Calendário
  const [dataNascimento, setDataNascimento] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Telefone e País
  const [selectedCountry, setSelectedCountry] = useState<Country>(COUNTRIES[0]);
  const [celular, setCelular] = useState('');
  const [showCountryModal, setShowCountryModal] = useState(false);

  // Senha
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mensagem de erro geral
  const [generalError, setGeneralError] = useState('');

  // Validação de e-mail em tempo real
  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (generalError) setGeneralError('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (text.length > 0 && !emailRegex.test(text)) {
      setEmailError('Insira um e-mail válido (ex: voce@email.com)');
    } else {
      setEmailError('');
    }
  };

  // Regras de validação de senha
  const isMinMaxValid = senha.length >= 8 && senha.length <= 20;
  const hasUpper = /[A-Z]/.test(senha);
  const hasLower = /[a-z]/.test(senha);
  const hasNumber = /[0-9]/.test(senha);
  const isPasswordValid = isMinMaxValid && hasUpper && hasLower && hasNumber;

  // Formatação de telefone
  const formatPhone = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    let formatted = cleaned;

    if (selectedCountry.code === 'BR') {
      if (cleaned.length <= 11) {
        formatted = cleaned
          .replace(/^(\d{2})(\d)/, '($1) $2')
          .replace(/(\d{5})(\d)/, '$1-$2');
      }
    }
    setCelular(formatted);
  };

  const formatCpf = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 11);
    setCpf(
      digits
        .replace(/^(\d{3})(\d)/, '$1.$2')
        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1-$2'),
    );
  };

  const handleRegister = async () => {
    setGeneralError('');

    if (!nome.trim() || !email.trim() || !cpf.trim() || !dataNascimento || !celular.trim() || !senha) {
      setGeneralError('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    if (emailError) {
      setGeneralError('Corrija o formato do e-mail antes de continuar.');
      return;
    }

    const invalidCpf = cpfError(cpf);
    if (invalidCpf) {
      setGeneralError(invalidCpf);
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (registeredEmails.includes(cleanEmail)) {
      setGeneralError('Este e-mail já está cadastrado em nossa plataforma.');
      return;
    }

    if (!isPasswordValid) {
      setGeneralError('A senha não atende a todos os requisitos de segurança.');
      return;
    }

    if (onSubmit) {
      const nameParts = nome.trim().split(/\s+/);
      if (nameParts.length < 2 || nameParts.slice(1).join(' ').length < 3) {
        setGeneralError('Informe seu nome completo (nome e sobrenome).');
        return;
      }
      if (celular.replace(/\D/g, '').length !== 11) {
        setGeneralError('Informe um celular com DDD (11 dígitos).');
        return;
      }

      setLoading(true);
      try {
        await onSubmit({
          fullName: nome.trim(),
          email: cleanEmail,
          cpf: cpf.replace(/\D/g, ''),
          phone: celular.replace(/\D/g, ''),
          birthDate: dataNascimento,
          password: senha,
        });
      } catch (error) {
        setLoading(false);
        setGeneralError(errorMessage(error, 'Não foi possível criar a conta. Tente novamente.'));
      }
      return;
    }

    // Registra o e-mail na lista global
    if (onRegisterUser) {
      onRegisterUser(cleanEmail);
    }

    const navigateToNextScreen = () => {
      if (onRegisterSuccess) {
        onRegisterSuccess();
      } else if (onNavigateToLogin) {
        onNavigateToLogin();
      }
    };

    if (Platform.OS === 'web') {
      alert('Conta criada com sucesso!');
      navigateToNextScreen();
    } else {
      Alert.alert(
        t('Sucesso'),
        t('Conta criada com sucesso!'),
        [
          {
            text: t('OK'),
            onPress: navigateToNextScreen,
          },
        ],
        { cancelable: false }
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Cabeçalho Azul Superior */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack || onNavigateToLogin}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Icon name="chevron-back" size={26} color={cor('#FFFFFF')} />
        </TouchableOpacity>

        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoIcon}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.title}>{t('Cadastre-se')}</Text>
        <View style={styles.subtitleRow}>
          <Text style={styles.subtitle}>{t('Já tem uma conta?')} </Text>
          <TouchableOpacity onPress={onNavigateToLogin} activeOpacity={0.7}>
            <Text style={styles.loginLink}>{t('Login')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Card Branco com Formulário */}
      <View style={styles.card}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {generalError ? (
            <View style={styles.errorBox}>
              <Icon name="alert-circle-outline" size={18} color={cor('#DC2626')} />
              <Text style={styles.errorBoxText}>{t(generalError)}</Text>
            </View>
          ) : null}

          {/* Nome completo */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('Nome completo')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('Como podemos chamar você?')}
              placeholderTextColor={cor('#AAB1BF')}
              value={nome}
              onChangeText={setNome}
            />
          </View>

          {/* E-mail */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('E-mail')}</Text>
            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder={t('voce@email.com')}
              placeholderTextColor={cor('#AAB1BF')}
              value={email}
              onChangeText={handleEmailChange}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {!!emailError && <Text style={styles.errorText}>{t(emailError)}</Text>}
          </View>

          {/* CPF */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('CPF')}</Text>
            <TextInput
              style={[styles.input, cpf.length === 14 && cpfError(cpf) ? styles.inputError : null]}
              placeholder="000.000.000-00"
              placeholderTextColor={cor('#AAB1BF')}
              value={cpf}
              onChangeText={formatCpf}
              keyboardType="number-pad"
              maxLength={14}
            />
            {cpf.length === 14 && !!cpfError(cpf) && <Text style={styles.errorText}>{cpfError(cpf)}</Text>}
          </View>

          {/* Data de nascimento */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('Data de nascimento')}</Text>
            <TouchableOpacity
              style={styles.iconInputContainer}
              onPress={() => setShowDatePicker(true)}
              activeOpacity={0.8}
            >
              <Text style={dataNascimento ? styles.dateText : styles.placeholderText}>
                {t(dataNascimento
                  ? dataNascimento.toLocaleDateString('pt-BR')
                  : 'DD/MM/AAAA')}
              </Text>
              <Icon name="calendar-outline" size={20} color={cor('#7B8497')} />
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={dataNascimento || new Date(2000, 0, 1)}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={new Date()}
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) setDataNascimento(selectedDate);
              }}
            />
          )}

          {/* Celular com Seletor de País */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('Celular')}</Text>
            <View style={styles.phoneInputContainer}>
              <TouchableOpacity
                style={styles.countryPicker}
                onPress={() => setShowCountryModal(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.flagEmoji}>{t(selectedCountry.flag)}</Text>
                <Icon name="chevron-down" size={14} color={cor('#7B8497')} />
              </TouchableOpacity>
              <TextInput
                style={styles.phoneInput}
                placeholder={t(selectedCountry.mask)}
                placeholderTextColor={cor('#AAB1BF')}
                value={celular}
                onChangeText={formatPhone}
                keyboardType="phone-pad"
                maxLength={15}
              />
            </View>
          </View>

          {/* Senha */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('Senha')}</Text>
            <View style={styles.iconInputContainer}>
              <TextInput
                style={styles.iconInput}
                placeholder={t('Crie uma senha segura')}
                placeholderTextColor={cor('#AAB1BF')}
                value={senha}
                onChangeText={setSenha}
                secureTextEntry={!showPassword}
                maxLength={20}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                activeOpacity={0.7}
              >
                <Icon
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={cor('#7B8497')}
                />
              </TouchableOpacity>
            </View>

            {/* Checklist de Requisitos de Senha */}
            {senha.length > 0 && (
              <View style={styles.requirementsContainer}>
                <Text style={[styles.reqText, isMinMaxValid ? styles.reqValid : styles.reqInvalid]}>
                  
                  {t('• Entre 8 e 20 caracteres')}
                </Text>
                <Text style={[styles.reqText, hasUpper ? styles.reqValid : styles.reqInvalid]}>
                  
                  {t('• Pelo menos 1 letra maiúscula')}
                </Text>
                <Text style={[styles.reqText, hasLower ? styles.reqValid : styles.reqInvalid]}>
                  
                  {t('• Pelo menos 1 letra minúscula')}
                </Text>
                <Text style={[styles.reqText, hasNumber ? styles.reqValid : styles.reqInvalid]}>
                  
                  {t('• Pelo menos 1 número')}
                </Text>
              </View>
            )}
          </View>

          {/* Botão Principal */}
          <TouchableOpacity
            style={[
              styles.primaryButton,
              !isPasswordValid && senha.length > 0 ? styles.buttonDisabled : null,
            ]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>{t('Criar conta')}</Text>
          </TouchableOpacity>

          {/* Divisor */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('ou continue com')}</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Botão Continuar com Google */}
          <TouchableOpacity style={styles.googleButton} activeOpacity={0.85}>
            <Image
              source={require('../../assets/iconGoogle.png')}
              style={styles.googleIcon}
              resizeMode="contain"
            />
            <Text style={styles.googleButtonText}>{t('Continuar com Google')}</Text>
          </TouchableOpacity>

          {/* Termos Legais */}
          <Text style={styles.legalNotice}>
            
            {t('Ao continuar, você concorda com os')}{t(' ')}
            <Text style={styles.legalLink} onPress={onNavigateToTerms}>
              
              {t('Termos de Uso')}
            </Text>{t(' ')}
            
            {t('e a')}{t(' ')}
            <Text style={styles.legalLink} onPress={onNavigateToPrivacy}>
              
              {t('Política de Privacidade')}
            </Text>
            .
          </Text>
        </ScrollView>
      </View>

      {/* Modal de Seleção de País */}
      <Modal visible={showCountryModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('Selecione o País')}</Text>
              <TouchableOpacity onPress={() => setShowCountryModal(false)}>
                <Icon name="close" size={24} color={cor('#2A3342')} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={COUNTRIES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.countryOption}
                  onPress={() => {
                    setSelectedCountry(item);
                    setCelular('');
                    setShowCountryModal(false);
                  }}
                >
                  <Text style={styles.countryFlag}>{t(item.flag)}</Text>
                  <Text style={styles.countryName}>{t(item.name)}</Text>
                  <Text style={styles.countryDial}>{t(item.dialCode)}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = criarEstilos({
  container: { flex: 1, backgroundColor: '#21479B' },
  header: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 24,
    paddingHorizontal: 20,
    paddingBottom: 24,
    alignItems: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 10 : 20,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  logoContainer: { marginBottom: 8, alignItems: 'center' },
  logoIcon: { width: 54, height: 54, tintColor: '#FFFFFF' },
  title: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginBottom: 2 },
  subtitleRow: { flexDirection: 'row', alignItems: 'center' },
  subtitle: { fontSize: 13, color: '#DCE4F7' },
  loginLink: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', textDecorationLine: 'underline' },
  card: { flex: 1, backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 24 },
  scrollContent: { paddingBottom: 30 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 8,
  },
  errorBoxText: { fontSize: 12, color: '#DC2626', fontWeight: '600', flex: 1 },
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#2A3342', marginBottom: 6 },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E1E6F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#2A3342',
    backgroundColor: '#FFFFFF',
  },
  inputError: { borderColor: '#E53935' },
  errorText: { color: '#E53935', fontSize: 11, marginTop: 4, fontWeight: '600' },
  iconInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    borderWidth: 1,
    borderColor: '#E1E6F0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
  },
  iconInput: { flex: 1, height: '100%', fontSize: 14, color: '#2A3342' },
  placeholderText: { fontSize: 14, color: '#AAB1BF' },
  dateText: { fontSize: 14, color: '#2A3342' },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderColor: '#E1E6F0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  countryPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRightWidth: 1,
    borderRightColor: '#E1E6F0',
    gap: 6,
    height: '100%',
  },
  flagEmoji: { fontSize: 18 },
  phoneInput: { flex: 1, height: '100%', paddingHorizontal: 14, fontSize: 14, color: '#2A3342' },
  requirementsContainer: { marginTop: 8, gap: 2 },
  reqText: { fontSize: 11, fontWeight: '600' },
  reqValid: { color: '#2E7D32' },
  reqInvalid: { color: '#D32F2F' },
  primaryButton: {
    height: 50,
    borderRadius: 12,
    backgroundColor: '#1B4298',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E1E6F0' },
  dividerText: { marginHorizontal: 10, fontSize: 11, color: '#7B8497' },
  googleButton: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E6F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  googleButtonText: { fontSize: 13, fontWeight: '700', color: '#2A3342' },
  legalNotice: { textAlign: 'center', fontSize: 11, color: '#7B8497', marginTop: 8, lineHeight: 16 },
  legalLink: { fontWeight: '700', color: '#21479B' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '50%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#2A3342' },
  countryOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F3F8', gap: 12 },
  countryFlag: { fontSize: 20 },
  countryName: { flex: 1, fontSize: 14, color: '#2A3342', fontWeight: '600' },
  countryDial: { fontSize: 13, color: '#7B8497' },
});