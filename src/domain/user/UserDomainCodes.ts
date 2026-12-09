// Domain-level codes for User entity
export const UserDomainCodes = {
  USER_NOT_FOUND: 'domain.user.userNotFound',
  NICKNAME_TAKEN: 'domain.user.nicknameTaken',
  NICKNAME_INVALID: 'domain.user.nicknameInvalid',
  PRIVACY_SETUP_REQUIRED: 'domain.user.privacySetupRequired',
  FIRST_NAME_REQUIRED: 'domain.user.firstNameRequired',
  FIRST_NAME_INVALID: 'domain.user.firstNameInvalid',
  LAST_NAME_REQUIRED: 'domain.user.lastNameRequired',
  LAST_NAME_INVALID: 'domain.user.lastNameInvalid',
  MIDDLE_NAME_INVALID: 'domain.user.middleNameInvalid',
  PHONE_NUMBER_INVALID: 'domain.user.phoneNumberInvalid',
  PASSWORD_REQUIRED: 'domain.user.passwordRequired',
  LANGUAGE_INVALID: 'domain.user.languageInvalid',
  PASSWORD_TOO_SHORT: 'domain.user.passwordTooShort',
  CONSENT_REQUIRED: 'domain.user.consentRequired',
  PASSWORDS_MISMATCH: 'domain.user.passwordsMismatch',
  PASSWORD_MATCHES_PERSONAL_INFO: 'domain.user.passwordMatchesPersonalInfo',
  EMAIL_INVALID: 'domain.user.emailInvalid',
  EMAIL_TAKEN: 'domain.user.emailTaken',
  EMAIL_NOT_SET: 'domain.user.emailNotSet',
  EMAIL_NOT_CONFIRMED: 'domain.user.emailNotConfirmed',
  EMAIL_ALREADY_CONFIRMED: 'domain.user.emailAlreadyConfirmed',
  EMAIL_CONFIRMATION_CONFLICT: 'domain.user.emailConfirmationConflict',
} as const;

export type UserDomainCode =
  (typeof UserDomainCodes)[keyof typeof UserDomainCodes];
