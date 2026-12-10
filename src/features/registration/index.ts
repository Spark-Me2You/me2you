/**
 * Registration Feature Module
 * Public user registration flow for mobile
 */

export { RegistrationPage } from './components/RegistrationPage';

// Individual step components (for testing/customization)
export { SignUpStep } from './components/SignUpStep';
export { ProfileStep } from './components/ProfileStep';
export { PhotoStep } from './components/PhotoStep';
export type { GestureCategory } from './components/PhotoStep';
export { SuccessStep } from './components/SuccessStep';

export { useRegistration } from './hooks/useRegistration';
export type { RegistrationStep, UseRegistrationReturn } from './hooks/useRegistration';

export { registrationService } from './services/registrationService';
export type { RegistrationFormData, RegistrationResult } from './services/registrationService';
